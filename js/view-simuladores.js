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
    const dedicatedHost = document.getElementById('dian-accountant-host');
    const anchor = document.getElementById('interannual-tax-comp-box') || document.getElementById('renta-proj-details');
    if (!dedicatedHost && !anchor) return;

    let card = document.getElementById('accountant-export-card');
    if (!card) {
        card = document.createElement('div');
        card.id = 'accountant-export-card';
        card.className = 'pe-section';
    }
    if (dedicatedHost && card.parentElement !== dedicatedHost) {
        card.style.cssText = 'margin-top:0;';
        dedicatedHost.appendChild(card);
    } else if (!dedicatedHost && anchor && !card.parentElement) {
        card.style.cssText = 'margin-top:14px;';
        anchor.insertAdjacentElement('afterend', card);
    }

    const _safeCurrYear = (typeof currentDate !== 'undefined' && currentDate instanceof Date) ? currentDate.getFullYear() : new Date().getFullYear();
    const activeYear = parseInt(document.getElementById('param-tax-year')?.value, 10) || _safeCurrYear;
    card.innerHTML = `
        <div class="pe-section-head">
            <span class="pe-section-label">
                <span class="pe-sec-icon" style="background:rgba(13,148,136,0.14); color:#0F766E;">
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
        <div class="lumen-notice" role="note">
            <svg class="lumen-notice-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
            <div><b>Aviso referencial:</b> Datos construidos según tus registros manuales en Lumen. No reemplazan la información exógena oficial con la que la DIAN valida tu obligación de declarar.</div>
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

window.injectAccountantPackageCard = injectAccountantPackageCard;
const rentaAnchorObsTarget = document.getElementById('renta-proj-details');
if (rentaAnchorObsTarget) {
    new MutationObserver(() => setTimeout(injectAccountantPackageCard, 30)).observe(rentaAnchorObsTarget, { childList: true });
    setTimeout(injectAccountantPackageCard, 120);
}

// 1. ASESORES HERMANOS: COMPRA DE CARTERA (PRÉSTAMO O TARJETA) Y REFINANCIACIÓN / REDIFERIDO
const _buildSfcModalityOptionsHtml = (selectedKey = 'consumo_ordinario') => {
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const mods = Array.isArray(window.SFC_USURY_MODALITIES) ? window.SFC_USURY_MODALITIES : [];
    return mods.map(m => `<option value="${escA(m.key)}" ${m.key === selectedKey ? 'selected' : ''}>${esc(m.label)}</option>`).join('');
};

const _formatIsoDateShortCO = (isoStr) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoStr || ''))) return '';
    const [y, m, d] = isoStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    return dt.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
};

const renderRateUsuryLiveHint = (containerEl, rawRateStr, rateType = 'annual', modalityKey = 'consumo_ordinario', onUpdatedCb = null) => {
    if (!containerEl || typeof convertInterestRatePair !== 'function') return;
    const cleaned = String(rawRateStr || '').trim().replace(',', '.');
    if (cleaned === '') {
        containerEl.innerHTML = '';
        containerEl.classList.add('hidden');
        return;
    }
    const numVal = parseFloat(cleaned);
    if (!Number.isFinite(numVal) || numVal < 0) {
        containerEl.innerHTML = '';
        containerEl.classList.add('hidden');
        return;
    }

    const ev = typeof evaluateRateAgainstSfcUsury === 'function'
        ? evaluateRateAgainstSfcUsury(numVal, rateType, modalityKey)
        : { ...convertInterestRatePair(numVal, rateType), status: 'unconfigured' };

    if (!ev.valid) {
        containerEl.innerHTML = '';
        containerEl.classList.add('hidden');
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const equivLine = rateType === 'monthly'
        ? `Equivale a <b>${ev.eaStr}% E.A.</b>`
        : `Equivale a <b>${ev.mvStr}% M.V.</b>`;

    let statusHtml = '';
    if (numVal === 0) {
        statusHtml = `<span class="sfc-rate-tag is-ok">Sin intereses (0%)</span>`;
    } else if (ev.status === 'not_applicable') {
        statusHtml = `<span class="sfc-rate-tag is-muted">Vivienda / Hipotecario: no usa tabla TIBC de la SFC (topes Banco de la República).</span>`;
    } else if (ev.status === 'unconfigured') {
        statusHtml = `<button type="button" class="sfc-inline-sync-btn" data-sfc-inline-sync="1">Consultar ref. SFC (opcional)</button>`;
    } else if (ev.status === 'expired') {
        const expDateTxt = _formatIsoDateShortCO(ev.validTo);
        statusHtml = `<span class="sfc-rate-tag is-muted">Ref. SFC vencida (${esc(expDateTxt)}) · Alerta pausada · <button type="button" class="sfc-inline-sync-btn" data-sfc-inline-sync="1">Actualizar</button></span>`;
    } else if (ev.status === 'exceeds') {
        const vigTxt = ev.validTo ? ` · vig. ${esc(_formatIsoDateShortCO(ev.validTo))}` : '';
        statusHtml = `<div class="sfc-usury-callout is-warn"><strong>Supera la referencia de usura SFC (${String(ev.usuryPct).replace('.', ',')}% E.A.)</strong><span>Modalidad: <b>${esc(ev.modalityLabel)}</b>${vigTxt}. Referencia informativa; si tu crédito pertenece a otra modalidad (ej. bajo monto o productivo), cámbiala en ajustes.</span></div>`;
    } else if (ev.status === 'near') {
        statusHtml = `<span class="sfc-rate-tag is-near">Cerca del tope ref. SFC (${String(ev.usuryPct).replace('.', ',')}% E.A. · ${esc(ev.modalityLabel)})</span>`;
    } else if (ev.status === 'within') {
        statusHtml = `<span class="sfc-rate-tag is-ok">Dentro de ref. SFC (tope ${String(ev.usuryPct).replace('.', ',')}% E.A. · ${esc(ev.modalityLabel)})</span>`;
    }

    containerEl.classList.remove('hidden');
    containerEl.innerHTML = `
        <div class="sfc-rate-live-row">
            <span class="sfc-equiv-pill">${equivLine}</span>
            ${ev.status !== 'exceeds' ? statusHtml : ''}
        </div>
        ${ev.status === 'exceeds' ? statusHtml : ''}
    `;

    const syncBtn = containerEl.querySelector('[data-sfc-inline-sync]');
    if (syncBtn && typeof fetchSfcTibcFromDatosGov === 'function') {
        syncBtn.onclick = async (e) => {
            e.preventDefault();
            const prevTxt = syncBtn.textContent;
            syncBtn.textContent = 'Consultando SFC...';
            syncBtn.disabled = true;
            const res = await fetchSfcTibcFromDatosGov();
            if (res.ok) {
                if (typeof window.renderSfcTibcParamsUI === 'function') window.renderSfcTibcParamsUI();
                _showRestructureToast(`Referencia SFC actualizada (${res.modalityCount} modalidades)`);
                if (typeof onUpdatedCb === 'function') onUpdatedCb();
            } else {
                syncBtn.textContent = prevTxt;
                syncBtn.disabled = false;
                _showRestructureToast(esc(res.reason || 'No se pudo consultar la referencia SFC.'), 'info');
            }
        };
    }
};

window.renderSfcTibcParamsUI = () => {
    const statusStrip = document.getElementById('sfc-tibc-status-strip');
    const inpCons = document.getElementById('sfc-ibc-consumo');
    const inpBajo = document.getElementById('sfc-ibc-bajo-monto');
    const inpProd = document.getElementById('sfc-ibc-prod-mayor');
    const inpValidTo = document.getElementById('sfc-valid-to');
    const extraBox = document.getElementById('sfc-extra-modalities-box');
    if (!statusStrip) return;

    const stored = typeof getStoredSfcTibcReference === 'function' ? getStoredSfcTibcReference() : null;
    const esc = window.escapeHtml || ((s) => String(s ?? ''));

    const paintUsuraHint = (hintId, rawIbc) => {
        const hEl = document.getElementById(hintId);
        if (!hEl) return;
        const v = parseFloat(String(rawIbc || '').replace(',', '.'));
        if (Number.isFinite(v) && v > 0) {
            hEl.textContent = `Usura ref. (1,5×): ${String(round2(v * 1.5)).replace('.', ',')}% E.A.`;
        } else {
            hEl.textContent = '';
        }
    };

    if (!stored) {
        statusStrip.className = 'sfc-status-strip';
        statusStrip.innerHTML = 'Sin consultar · Los simuladores muestran equivalencia <b>% E.A. ↔ % M.V.</b> sin alerta de usura hasta que consultes o ingreses la referencia vigente.';
        if (inpCons) inpCons.value = '';
        if (inpBajo) inpBajo.value = '';
        if (inpProd) inpProd.value = '';
        if (inpValidTo) inpValidTo.value = '';
        paintUsuraHint('sfc-usura-consumo-hint', '');
        paintUsuraHint('sfc-usura-bajo-monto-hint', '');
        paintUsuraHint('sfc-usura-prod-mayor-hint', '');
        if (extraBox) { extraBox.innerHTML = ''; extraBox.classList.add('hidden'); }
        return;
    }

    const m = stored.modalities || {};
    if (inpCons) inpCons.value = m.consumo_ordinario?.ibcPct ? String(m.consumo_ordinario.ibcPct).replace('.', ',') : '';
    if (inpBajo) inpBajo.value = m.consumo_bajo_monto?.ibcPct ? String(m.consumo_bajo_monto.ibcPct).replace('.', ',') : '';
    if (inpProd) inpProd.value = m.productivo_mayor_monto?.ibcPct ? String(m.productivo_mayor_monto.ibcPct).replace('.', ',') : '';
    const vTo = stored.validTo || m.consumo_ordinario?.validTo || '';
    if (inpValidTo) inpValidTo.value = vTo;

    paintUsuraHint('sfc-usura-consumo-hint', m.consumo_ordinario?.ibcPct);
    paintUsuraHint('sfc-usura-bajo-monto-hint', m.consumo_bajo_monto?.ibcPct);
    paintUsuraHint('sfc-usura-prod-mayor-hint', m.productivo_mayor_monto?.ibcPct);

    const todayDt = new Date();
    const todayIso = `${todayDt.getFullYear()}-${String(todayDt.getMonth() + 1).padStart(2, '0')}-${String(todayDt.getDate()).padStart(2, '0')}`;
    const isExpired = Boolean(vTo && todayIso > vTo);
    const vToLbl = _formatIsoDateShortCO(vTo);
    const resTxt = stored.resolution ? ` · Res. ${esc(stored.resolution)}` : '';
    const srcLbl = stored.mode === 'sfc_official' ? 'Datos Abiertos (SFC)' : 'Ingreso manual';

    if (isExpired) {
        statusStrip.className = 'sfc-status-strip is-expired';
        statusStrip.innerHTML = `<strong>Referencia vencida (${esc(vToLbl)})</strong> · Alertas de usura pausadas automáticamente hasta actualizar (${srcLbl}${resTxt}).`;
    } else {
        statusStrip.className = 'sfc-status-strip is-active';
        statusStrip.innerHTML = `<strong>Referencia activa (${srcLbl})</strong>${vToLbl ? ` · Vigente hasta <b>${esc(vToLbl)}</b>` : ''}${resTxt}.`;
    }

    if (extraBox) {
        const extraKeys = ['productivo_urbano', 'productivo_rural', 'popular_urbano', 'popular_rural'];
        const rows = extraKeys
            .filter(k => m[k]?.ibcPct > 0)
            .map(k => {
                const meta = (window.SFC_USURY_MODALITIES || []).find(x => x.key === k);
                return `<div class="sfc-extra-row"><span>${esc(meta?.shortLabel || k)}</span><strong>IBC ${String(m[k].ibcPct).replace('.', ',')}% · Usura ${String(m[k].usuryPct).replace('.', ',')}% E.A.</strong></div>`;
            });
        if (rows.length > 0) {
            extraBox.classList.remove('hidden');
            extraBox.innerHTML = rows.join('');
        } else {
            extraBox.classList.add('hidden');
            extraBox.innerHTML = '';
        }
    }
};

const _bindSfcTibcParamsEvents = () => {
    const syncBtn = document.getElementById('btn-sync-sfc-tibc');
    if (syncBtn && !syncBtn.dataset.sfcBound) {
        syncBtn.dataset.sfcBound = '1';
        syncBtn.addEventListener('click', async () => {
            if (typeof fetchSfcTibcFromDatosGov !== 'function') return;
            const prevTxt = syncBtn.textContent;
            syncBtn.textContent = 'Consultando Datos Abiertos...';
            syncBtn.disabled = true;
            try {
                const res = await fetchSfcTibcFromDatosGov();
                if (res.ok) {
                    window.renderSfcTibcParamsUI?.();
                    _showRestructureToast(`TIBC SFC actualizada (${res.modalityCount} modalidades)`);
                } else {
                    _showRestructureToast((window.escapeHtml || String)(res.reason || 'No se pudo consultar.'), 'info');
                }
            } finally {
                syncBtn.textContent = prevTxt;
                syncBtn.disabled = false;
            }
        });
    }

    const clearBtn = document.getElementById('btn-clear-sfc-tibc');
    if (clearBtn && !clearBtn.dataset.sfcBound) {
        clearBtn.dataset.sfcBound = '1';
        clearBtn.addEventListener('click', () => {
            if (typeof clearSfcTibcReference === 'function') clearSfcTibcReference();
            window.renderSfcTibcParamsUI?.();
            _showRestructureToast('Referencia SFC eliminada · Alertas de usura desactivadas', 'info');
        });
    }

    const saveBtn = document.getElementById('btn-save-sfc-tibc-manual');
    if (saveBtn && !saveBtn.dataset.sfcBound) {
        saveBtn.dataset.sfcBound = '1';
        saveBtn.addEventListener('click', () => {
            if (typeof saveSfcTibcReference !== 'function') return;
            const prevStored = typeof getStoredSfcTibcReference === 'function' ? getStoredSfcTibcReference() : null;
            const nextMods = prevStored?.modalities ? JSON.parse(JSON.stringify(prevStored.modalities)) : {};
            const validTo = String(document.getElementById('sfc-valid-to')?.value || '').trim();

            const putOrRemove = (key, inputId) => {
                const raw = String(document.getElementById(inputId)?.value || '').trim().replace(',', '.');
                const val = parseFloat(raw);
                if (Number.isFinite(val) && val > 0 && val <= 150) {
                    nextMods[key] = { ibcPct: round2(val), usuryPct: round2(val * 1.5), validTo, resolution: prevStored?.resolution || '' };
                } else {
                    delete nextMods[key];
                }
            };
            putOrRemove('consumo_ordinario', 'sfc-ibc-consumo');
            putOrRemove('consumo_bajo_monto', 'sfc-ibc-bajo-monto');
            putOrRemove('productivo_mayor_monto', 'sfc-ibc-prod-mayor');

            if (Object.keys(nextMods).length === 0) {
                clearSfcTibcReference();
                window.renderSfcTibcParamsUI?.();
                _showRestructureToast('Referencia SFC limpiada', 'info');
                return;
            }
            saveSfcTibcReference({
                source: 'manual',
                mode: 'manual',
                validTo,
                resolution: prevStored?.resolution || '',
                modalities: nextMods
            });
            window.renderSfcTibcParamsUI?.();
            _showRestructureToast('Referencia SFC guardada localmente');
        });
    }

    const accEl = document.getElementById('sfc-tibc-accordion');
    if (accEl && !accEl.dataset.sfcBound) {
        accEl.dataset.sfcBound = '1';
        accEl.addEventListener('toggle', () => {
            if (accEl.open) window.renderSfcTibcParamsUI?.();
        });
    }
};

const _renderRescueInsightsCardHtml = (sim) => {
    if (!sim || !sim.valid || typeof computeRestructureRescueInsights !== 'function') return '';
    const ins = computeRestructureRescueInsights(sim);
    if (!ins) return '';

    const lines = [];
    if (Math.abs(ins.dailySafeRelief) >= 100) {
        const sign = ins.dailySafeRelief > 0 ? '+' : '-';
        const tone = ins.dailySafeRelief > 0 ? 'var(--sem-income, var(--positive))' : 'var(--sem-danger, var(--negative))';
        lines.push(`<div>• <b>Impacto en tu Libre Seguro Diario:</b> <b class="privacy-sensitive" style="color:${tone};">${sign}${formatMoney(Math.abs(ins.dailySafeRelief))}/día</b> en tu flujo proyectado.</div>`);
    }

    if (ins.extraCostTotal > 100) {
        if (ins.breakEvenEA !== null) {
            lines.push(`<div>• <b>Tasa de empate para negociar:</b> a ${sim.newMonths} meses necesitarías una tasa máxima de <b>${String(ins.breakEvenEA).replace('.', ',')}% E.A.</b> para no pagar intereses adicionales frente a tu situación actual.</div>`);
        }
        if (ins.extraMonthlyToBreakEven > 0) {
            const lumpTxt = ins.lumpSumToBreakEven > 0
                ? ` o un abono único de <b class="privacy-sensitive">${formatCompact(ins.lumpSumToBreakEven)}</b> (ej. con prima)`
                : '';
            const lawScope = ins.eligibleUnder880 === false
                ? 'Nota: este capital supera 880 SMMLV; valida en tu contrato si existen condiciones de prepago.'
                : 'Referencia Ley 1555 de 2012 (créditos de consumo en pesos ≤ 880 SMMLV en entidades vigiladas SFC permiten abonos extraordinarios sin penalidad; verifica tu contrato).';
            lines.push(`<div>• <b>Ruta de prepago para anular sobrecosto:</b> abonando <b class="privacy-sensitive">${formatMoney(ins.extraMonthlyToBreakEven)}/mes</b> extra a capital${lumpTxt} neutralizas los ${formatCompact(ins.extraCostTotal)} adicionales${ins.monthsSavedWithExtra > 0 ? ` y acortas ${ins.monthsSavedWithExtra} mes(es)` : ''}.<br><span style="font-size:0.625rem; color:var(--text-muted);">${lawScope}</span></div>`);
        }
    }

    if (lines.length === 0) return '';
    return `
        <div class="rst-strategy-card">
            <strong class="rst-strategy-title">Estrategia y negociación (referencial)</strong>
            <div class="rst-strategy-list">${lines.join('')}</div>
        </div>
    `;
};

const _showRestructureToast = (msgHtml, iconName = 'check') => {
    const toast = document.createElement('div');
    toast.className = 'sw-toast';
    toast.style.gap = '7px';
    toast.innerHTML = `${typeof renderIcon === 'function' ? renderIcon(iconName, 15) : ''}<span>${msgHtml}</span>`;
    document.body.appendChild(toast);
    setTimeout(() => { try { toast.remove(); } catch (_) {} }, 3400);
};

const _buildLiquidAssetOptionsHtml = (selectedId = '') => {
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const rawList = (financeData.customAccounts || []).filter(a => a && a.category === 'asset' && !a.isArchived && !String(a.id || '').startsWith('CxC_'));
    const list = typeof sortAlphabeticallyWithDefault === 'function' ? sortAlphabeticallyWithDefault(rawList) : rawList;
    if (list.length === 0) {
        return `<option value="">Sin cuentas líquidas disponibles</option>`;
    }
    return list.map(a => {
        const bal = round2(currentBalances?.[a.id] || 0);
        const sel = (selectedId && String(a.id) === String(selectedId)) || (!selectedId && a.isDefault) ? 'selected' : '';
        return `<option value="${escA(a.id)}" ${sel}>${esc(stripLeadingEmoji(a.name))} (${formatCompact(bal)})</option>`;
    }).join('');
};

const _navigateAfterRestructureExecution = (modalEl, res) => {
    if (modalEl) modalEl.classList.add('hidden');
    if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = false;
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    _showRestructureToast(`Acuerdo aplicado en <b>${esc(res.targetAccountName)}</b> · Historial intacto`);
    if (res.targetAccountId && typeof openAccountDetail === 'function') {
        const targetObj = (financeData.customAccounts || []).find(a => String(a.id) === String(res.targetAccountId));
        const originType = targetObj?.category === 'credit_card' ? 'card' : 'debt';
        openAccountDetail(res.targetAccountId, originType);
    }
};

// 1A. COMPRA DE CARTERA EVOLUCIONADA (DESTINO PRÉSTAMO O TARJETA DE CRÉDITO)
window.openPortfolioBuyoutModal = (presetConfig = null) => {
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
                        <small>Traslada deudas a otro préstamo o tarjeta de crédito y salda el origen</small>
                    </div>
                    <button type="button" id="close-portfolio-buyout-btn" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                </div>

                <div id="pbo-scroll-body" class="sim-sheet-body">
                    <details class="pe-ia-guide">
                        <summary>
                            <span style="display:inline-flex; align-items:center; gap:6px;">
                                ${renderIcon('help', 14)}
                                <span>¿Compra de cartera vs. Refinanciación?</span>
                            </span>
                            <span style="color:var(--text-muted);">▾</span>
                        </summary>
                        <div style="margin-top:9px; padding-top:9px; border-top:1px solid var(--border-color); font-size:0.7188rem; color:var(--text-muted); line-height:1.45; display:flex; flex-direction:column; gap:6px;">
                            <span>• Usa <b style="color:var(--text-main);">Compra de Cartera</b> cuando <b style="color:var(--text-main);">otro banco u otra tarjeta</b> recoge una o varias deudas tuyas con tasa preferencial.</span>
                            <span>• Si vas a rediferir compras o renegociar plazo <b style="color:var(--text-main);">dentro de la misma tarjeta o crédito</b>, toca <button type="button" id="btn-pbo-switch-to-refi" class="rst-inline-link">Refinanciación y Rediferido ›</button></span>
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

                    <section class="pe-section" aria-label="Medio y oferta del banco">
                        <div class="pe-section-head">
                            <span class="pe-section-label">2. Medio y oferta del banco</span>
                        </div>

                        <div class="form-group">
                            <label>¿Sobre qué medio te hacen la compra de cartera?</label>
                            <div id="pbo-dest-type-seg" class="segmented-control rst-seg-2col" role="radiogroup">
                                <button type="button" class="segmented-btn active" data-pbo-dest="loan">${renderIcon('scale', 13)}<span>Préstamo / Crédito</span></button>
                                <button type="button" class="segmented-btn" data-pbo-dest="credit_card">${renderIcon('card', 13)}<span>Tarjeta de Crédito</span></button>
                            </div>
                            <input type="hidden" id="pbo-dest-type" value="loan">
                        </div>

                        <div id="pbo-dest-loan-box" class="rst-subpanel">
                            <div class="form-group" style="margin-bottom:8px;">
                                <label for="pbo-dest-loan-select">Obligación destino</label>
                                <select id="pbo-dest-loan-select" class="rst-native-select"></select>
                            </div>
                            <div id="pbo-new-loan-fields">
                                <div class="form-row" style="gap:10px;">
                                    <div class="form-group" style="flex:1.4;">
                                        <label for="pbo-new-loan-name">Nombre del nuevo crédito</label>
                                        <input type="text" id="pbo-new-loan-name" placeholder="Ej. Compra de Cartera">
                                    </div>
                                    <div class="form-group" style="flex:0.8;">
                                        <label for="pbo-new-loan-payday">Día pago (opc.)</label>
                                        <input type="number" id="pbo-new-loan-payday" min="1" max="31" placeholder="Ej. 15">
                                    </div>
                                </div>
                                <label class="rst-inline-check">
                                    <input type="checkbox" id="pbo-new-loan-payroll">
                                    <span>Se descuenta por libranza (Nómina)</span>
                                </label>
                            </div>
                        </div>

                        <div id="pbo-dest-card-box" class="rst-subpanel hidden">
                            <div class="form-group" style="margin-bottom:8px;">
                                <label for="pbo-dest-card-select">Tarjeta de crédito que compra la deuda</label>
                                <select id="pbo-dest-card-select" class="rst-native-select"></select>
                            </div>
                            <div id="pbo-new-card-fields" class="hidden">
                                <div class="form-row" style="gap:10px;">
                                    <div class="form-group">
                                        <label for="pbo-new-card-name">Nombre de la tarjeta</label>
                                        <input type="text" id="pbo-new-card-name" placeholder="Ej. TC Compra Cartera">
                                    </div>
                                    <div class="form-group">
                                        <label for="pbo-new-card-limit">Cupo Total ($)</label>
                                        <input type="text" id="pbo-new-card-limit" class="money-input" inputmode="decimal" placeholder="Ej. 10.000.000">
                                    </div>
                                </div>
                                <div class="form-row" style="gap:10px;">
                                    <div class="form-group">
                                        <label for="pbo-new-card-cutoff">Día de Corte</label>
                                        <input type="number" id="pbo-new-card-cutoff" min="1" max="31" placeholder="Ej. 15">
                                    </div>
                                    <div class="form-group">
                                        <label for="pbo-new-card-payment">Día de Pago</label>
                                        <input type="number" id="pbo-new-card-payment" min="1" max="31" placeholder="Ej. 30">
                                    </div>
                                </div>
                            </div>
                            <div id="pbo-card-limit-feedback"></div>
                        </div>

                        <div class="form-row" style="gap:10px; margin-top:8px;">
                            <div class="form-group">
                                <label for="pbo-months">Plazo (meses)</label>
                                <input type="number" id="pbo-months" min="1" max="180" placeholder="Ej. 24">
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
                                <input type="text" id="pbo-rate" inputmode="decimal" placeholder="Ej. 15,9">
                            </div>
                            <div class="form-group">
                                <label for="pbo-insurance">Seguro / Cargo fijo mes ($)</label>
                                <input type="text" id="pbo-insurance" class="money-input" inputmode="decimal" placeholder="0,00">
                            </div>
                        </div>
                        <div id="pbo-rate-live-hint" class="sfc-rate-live-wrap hidden"></div>

                        <details id="pbo-advanced-details" class="rst-adv-details">
                            <summary>Opciones avanzadas (compra parcial, amortización, estudio, gracia)</summary>
                            <div class="rst-adv-body">
                                <div class="form-row" style="gap:10px;">
                                    <div class="form-group">
                                        <label for="pbo-custom-amount">Compra parcial ($, vacío = total)</label>
                                        <input type="text" id="pbo-custom-amount" class="money-input" inputmode="decimal" placeholder="Comprar todo lo marcado">
                                    </div>
                                    <div class="form-group">
                                        <label for="pbo-amort-method">Sistema de cuota</label>
                                        <select id="pbo-amort-method" class="rst-native-select">
                                            <option value="auto" selected>Automático según medio</option>
                                            <option value="french">Cuota fija (Francés)</option>
                                            <option value="german">Abono fijo capital (Alemán)</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="form-row" style="gap:10px;">
                                    <div class="form-group">
                                        <label for="pbo-fee">Comisión / Estudio inicial ($)</label>
                                        <input type="text" id="pbo-fee" class="money-input" inputmode="decimal" placeholder="0,00">
                                    </div>
                                    <div class="form-group">
                                        <label for="pbo-grace">Primera cuota en</label>
                                        <select id="pbo-grace" class="rst-native-select">
                                            <option value="0" selected>Próximo extracto / mes</option>
                                            <option value="1">Siguiente ciclo (1 mes gracia)</option>
                                        </select>
                                    </div>
                                </div>
                                <div id="pbo-fee-handling-box" class="hidden" style="margin-top:4px;">
                                    <label class="rst-inline-check" style="margin-bottom:6px;">
                                        <input type="checkbox" id="pbo-capitalize-fee">
                                        <span>El banco suma la comisión al capital financiado</span>
                                    </label>
                                    <div id="pbo-fee-account-wrap" class="form-group" style="margin-bottom:0;">
                                        <label for="pbo-fee-account">Cuenta para pagar comisión hoy</label>
                                        <select id="pbo-fee-account" class="rst-native-select"></select>
                                    </div>
                                </div>
                                <label id="pbo-overlimit-check-wrap" class="rst-inline-check hidden" style="margin-top:6px;">
                                    <input type="checkbox" id="pbo-allow-overlimit">
                                    <span>El banco autorizó sobrecupo en la tarjeta para esta compra</span>
                                </label>
                                <div class="form-group" style="margin-top:6px; margin-bottom:6px;">
                                    <label for="pbo-sfc-modality">Modalidad crédito (Referencia SFC opcional)</label>
                                    <select id="pbo-sfc-modality" class="rst-native-select">${_buildSfcModalityOptionsHtml('consumo_ordinario')}</select>
                                </div>
                                <label class="rst-inline-check" style="margin-top:6px;">
                                    <input type="checkbox" id="pbo-archive-paid-loans">
                                    <span>Archivar préstamos origen que queden totalmente saldados en $0</span>
                                </label>
                            </div>
                        </details>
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

        modalEl._syncPboDestSeg = (val) => {
            const next = val === 'credit_card' ? 'credit_card' : 'loan';
            const inp = modalEl.querySelector('#pbo-dest-type');
            if (inp) inp.value = next;
            modalEl.querySelectorAll('#pbo-dest-type-seg [data-pbo-dest]').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-pbo-dest') === next);
            });
            modalEl.querySelector('#pbo-dest-loan-box')?.classList.toggle('hidden', next !== 'loan');
            modalEl.querySelector('#pbo-dest-card-box')?.classList.toggle('hidden', next !== 'credit_card');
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
        modalEl.querySelector('#btn-pbo-switch-to-refi')?.addEventListener('click', () => {
            modalEl.classList.add('hidden');
            window.openDebtRefinanceModal?.();
        });
    }

    let eligibleDebtsMap = new Map();
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;

    const populateDestinationSelectors = () => {
        const cards = (financeData.customAccounts || []).filter(a => a && a.category === 'credit_card' && !a.isArchived);
        const cardSel = modalEl.querySelector('#pbo-dest-card-select');
        if (cardSel) {
            const prevVal = cardSel.value;
            const opts = cards.map(c => {
                const debt = Math.max(0, round2(currentBalances?.[c.id] || 0));
                const lim = round2(c.creditLimit || 0);
                const avail = lim > 0 ? round2(lim - debt) : 0;
                const availTxt = lim > 0 ? `Disp. ${formatCompact(avail)}` : 'Sin tope fijado';
                return `<option value="${escA(c.id)}">${esc(stripLeadingEmoji(c.name))} · ${availTxt}</option>`;
            });
            opts.push(`<option value="__NEW_CARD__">+ Nueva tarjeta aprobada para esta compra...</option>`);
            cardSel.innerHTML = opts.join('');
            if (prevVal && Array.from(cardSel.options).some(o => o.value === prevVal)) {
                cardSel.value = prevVal;
            } else if (cards.length === 0) {
                cardSel.value = '__NEW_CARD__';
            }
        }

        const fixedLoans = (financeData.customAccounts || []).filter(a => a && a.category === 'debt' && a.debtType !== 'revolving' && !a.isArchived);
        const loanSel = modalEl.querySelector('#pbo-dest-loan-select');
        if (loanSel) {
            const opts = [`<option value="__NEW_LOAN__" selected>+ Crear nuevo préstamo con esta compra</option>`];
            fixedLoans.forEach(l => {
                const bal = Math.max(0, round2(currentBalances?.[l.id] || 0));
                opts.push(`<option value="${escA(l.id)}">Sumar a préstamo existente: ${esc(stripLeadingEmoji(l.name))} (${formatCompact(bal)})</option>`);
            });
            loanSel.innerHTML = opts.join('');
        }

        const feeAccSel = modalEl.querySelector('#pbo-fee-account');
        if (feeAccSel) feeAccSel.innerHTML = _buildLiquidAssetOptionsHtml();
    };

    const syncDestSubfieldsAndSourceLocks = () => {
        const destType = modalEl.querySelector('#pbo-dest-type')?.value || 'loan';
        const cardId = modalEl.querySelector('#pbo-dest-card-select')?.value || '';
        const loanId = modalEl.querySelector('#pbo-dest-loan-select')?.value || '__NEW_LOAN__';

        modalEl.querySelector('#pbo-new-card-fields')?.classList.toggle('hidden', !(destType === 'credit_card' && cardId === '__NEW_CARD__'));
        modalEl.querySelector('#pbo-new-loan-fields')?.classList.toggle('hidden', !(destType === 'loan' && loanId === '__NEW_LOAN__'));

        const lockedOriginId = destType === 'credit_card' && cardId && cardId !== '__NEW_CARD__'
            ? String(cardId)
            : (destType === 'loan' && loanId && loanId !== '__NEW_LOAN__' ? String(loanId) : '');

        modalEl.querySelectorAll('#pbo-debts-checklist .sim-check-row').forEach(row => {
            const chk = row.querySelector('.pbo-debt-check');
            const badge = row.querySelector('.rst-dest-lock-pill');
            if (!chk) return;
            const isSameAsDest = lockedOriginId && String(chk.value) === lockedOriginId;
            if (isSameAsDest) {
                chk.checked = false;
                chk.disabled = true;
                row.classList.add('is-disabled-dest');
                badge?.classList.remove('hidden');
            } else {
                chk.disabled = false;
                row.classList.remove('is-disabled-dest');
                badge?.classList.add('hidden');
            }
        });

        const feeVal = parseMoneyInput(modalEl.querySelector('#pbo-fee')?.value);
        const capFee = !!modalEl.querySelector('#pbo-capitalize-fee')?.checked;
        modalEl.querySelector('#pbo-fee-handling-box')?.classList.toggle('hidden', !(feeVal > 0));
        modalEl.querySelector('#pbo-fee-account-wrap')?.classList.toggle('hidden', capFee);
    };

    const renderPortfolioBuyoutSelectionSummary = (selectedIds) => {
        const sumBox = document.getElementById('pbo-selection-summary');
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
        syncDestSubfieldsAndSourceLocks();

        const slot = document.getElementById('pbo-results-slot');
        const limitFeedback = document.getElementById('pbo-card-limit-feedback');
        const overlimitWrap = document.getElementById('pbo-overlimit-check-wrap');
        const allChecks = Array.from(document.querySelectorAll('#pbo-debts-checklist .pbo-debt-check')).filter(c => !c.disabled);
        const selectedIds = allChecks.filter(c => c.checked).map(c => c.value);
        const selectAllBtnRef = document.getElementById('btn-pbo-select-all');
        if (selectAllBtnRef && allChecks.length > 0) {
            selectAllBtnRef.textContent = selectedIds.length === allChecks.length ? 'Desmarcar' : 'Marcar todas';
        }

        renderPortfolioBuyoutSelectionSummary(selectedIds);
        if (limitFeedback) limitFeedback.innerHTML = '';
        overlimitWrap?.classList.add('hidden');

        if (!slot || typeof simulatePortfolioBuyout !== 'function') return;

        const destType = modalEl.querySelector('#pbo-dest-type')?.value || 'loan';
        const destAccId = destType === 'credit_card'
            ? (modalEl.querySelector('#pbo-dest-card-select')?.value || '__NEW_CARD__')
            : (modalEl.querySelector('#pbo-dest-loan-select')?.value || '__NEW_LOAN__');
        const newCardLimit = destType === 'credit_card' && destAccId === '__NEW_CARD__'
            ? parseMoneyInput(modalEl.querySelector('#pbo-new-card-limit')?.value)
            : 0;

        if (selectedIds.length === 0) {
            const hasOnlyDestCard = destType === 'credit_card' && eligibleDebtsMap.size === 1 && eligibleDebtsMap.has(String(destAccId));
            slot.innerHTML = hasOnlyDestCard
                ? `<div class="sim-empty-state"><small>Elegiste tu única tarjeta con deuda como destino. Si quieres rediferir compras dentro de esa misma tarjeta, abre <button type="button" id="btn-pbo-empty-go-refi" class="rst-inline-link">Refinanciación y Rediferido ›</button></small></div>`
                : `<div class="sim-empty-state"><small>Selecciona al menos una tarjeta o préstamo con saldo para recoger.</small></div>`;
            slot.querySelector('#btn-pbo-empty-go-refi')?.addEventListener('click', () => {
                modalEl.classList.add('hidden');
                window.openDebtRefinanceModal?.(destAccId);
            });
            return;
        }

        const rawMonthsText = String(document.getElementById('pbo-months')?.value || '').trim();
        const parsedMonths = parseInt(rawMonthsText, 10);
        const rateType = document.getElementById('pbo-rate-type')?.value || 'annual';
        const rawRateText = String(document.getElementById('pbo-rate')?.value || '').trim().replace(',', '.');
        const pboModality = document.getElementById('pbo-sfc-modality')?.value || 'consumo_ordinario';
        renderRateUsuryLiveHint(document.getElementById('pbo-rate-live-hint'), rawRateText, rateType, pboModality, renderPortfolioBuyoutResults);
        if (rawMonthsText === '' || !Number.isFinite(parsedMonths) || parsedMonths < 1 || rawRateText === '') {
            slot.innerHTML = `<div class="sim-empty-state"><small>Ingresa el <b>plazo en meses</b> y la <b>tasa ofrecida</b> para calcular tu nueva cuota, cupo y ahorro real.</small></div>`;
            return;
        }
        const months = Math.min(180, parsedMonths);

        const rate = Math.max(0, Math.min(150, parseFloat(rawRateText) || 0));
        const ins = parseMoneyInput(document.getElementById('pbo-insurance')?.value);
        const fee = parseMoneyInput(document.getElementById('pbo-fee')?.value);
        const capFee = !!document.getElementById('pbo-capitalize-fee')?.checked;
        const customAmtRaw = parseMoneyInput(document.getElementById('pbo-custom-amount')?.value);
        const customBuyoutAmount = customAmtRaw > 0 ? customAmtRaw : null;
        const amortMethod = document.getElementById('pbo-amort-method')?.value || 'auto';
        const graceCycles = parseInt(document.getElementById('pbo-grace')?.value, 10) || 0;
        const allowOverlimit = !!document.getElementById('pbo-allow-overlimit')?.checked;

        const sim = simulatePortfolioBuyout({
            selectedIds,
            newRate: rate,
            newRateType: rateType,
            newMonths: months,
            monthlyInsurance: ins,
            originationFee: fee,
            capitalizeFee: capFee,
            destinationType: destType,
            destinationAccountId: destAccId,
            newCardLimit,
            customBuyoutAmount,
            amortMethod,
            graceCycles
        });

        if (!sim.valid) {
            slot.innerHTML = `<div class="sim-empty-state"><small>${esc(sim.reason)}</small></div>`;
            return;
        }

        if (destType === 'credit_card' && sim.cardLimitCheck && limitFeedback) {
            const lc = sim.cardLimitCheck;
            if (lc.exceedsLimit) {
                overlimitWrap?.classList.remove('hidden');
                const canPartial = lc.maxPartialBuyoutAmount > 1000;
                limitFeedback.innerHTML = `
                    <div class="rst-alert-box is-warn" style="margin-top:6px;">
                        <div>
                            <strong>Supera el cupo disponible por ${formatMoney(lc.overLimitAmount)}</strong>
                            <span>${esc(lc.cardName)} tiene <b>${formatMoney(Math.max(0, lc.availableBefore))}</b> disponibles frente a <b>${formatMoney(sim.financedPrincipal)}</b> a cargar.</span>
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:7px;">
                            ${canPartial ? `<button type="button" id="btn-pbo-fit-available" class="mini-action-btn" style="font-size:0.6875rem; font-weight:800; color:var(--accent); border-color:var(--accent-border);">Ajustar a compra parcial (${formatCompact(lc.maxPartialBuyoutAmount)})</button>` : ''}
                            <button type="button" id="btn-pbo-toggle-overlimit" class="mini-action-btn" style="font-size:0.6875rem; font-weight:700;">${allowOverlimit ? '✓ Sobrecupo autorizado' : 'Autorizar sobrecupo'}</button>
                        </div>
                    </div>
                `;
                limitFeedback.querySelector('#btn-pbo-fit-available')?.addEventListener('click', () => {
                    const cInp = modalEl.querySelector('#pbo-custom-amount');
                    const adv = modalEl.querySelector('#pbo-advanced-details');
                    if (adv) adv.open = true;
                    if (cInp) {
                        cInp.value = formatNumberInput(lc.maxPartialBuyoutAmount);
                        renderPortfolioBuyoutResults();
                    }
                });
                limitFeedback.querySelector('#btn-pbo-toggle-overlimit')?.addEventListener('click', () => {
                    const chk = modalEl.querySelector('#pbo-allow-overlimit');
                    const adv = modalEl.querySelector('#pbo-advanced-details');
                    if (adv) adv.open = true;
                    if (chk) {
                        chk.checked = !chk.checked;
                        renderPortfolioBuyoutResults();
                    }
                });
            } else if (lc.hasLimitConfigured) {
                limitFeedback.innerHTML = `
                    <div class="rst-pill-ok" style="margin-top:6px;">
                        ✓ Cupo suficiente · Quedarán <b>${formatMoney(lc.availableAfter)}</b> disponibles en ${esc(lc.cardName)}
                    </div>
                `;
            }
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
            verdictDesc = `Liberas <b>${formatMoney(sim.monthlyCashflowSavings)}/mes</b> en caja, pero al extender a ${sim.newMonths} meses pagarías <b>${formatMoney(Math.abs(sim.totalCostSavings))}</b> extra en intereses y cargos.`;
        }

        const extraWarnings = [];
        if (sim.activatedMgmtFeeMonthly > 0 || sim.activatedCardInsMonthly > 0) {
            const sumAct = round2(sim.activatedMgmtFeeMonthly + sim.activatedCardInsMonthly);
            extraWarnings.push(`Al cargar saldo en esta tarjeta se activarán <b>+${formatMoney(sumAct)}/mes</b> de cuota de manejo/seguro configurados en el plástico (ya incluidos en el cálculo).`);
        }
        if (Array.isArray(sim.preferentialWarnings) && sim.preferentialWarnings.length > 0) {
            const zeroCnt = sim.preferentialWarnings.filter(w => w.zeroInterest).length;
            extraWarnings.push(zeroCnt > 0
                ? `Ojo: dentro de las deudas marcadas hay <b>${zeroCnt} compra(s) al 0% de interés</b> que pasarían a pagar ${String(sim.newEA).replace('.', ',')}% E.A.`
                : `Hay <b>${sim.preferentialWarnings.length} ítem(s)</b> con tasa actual menor a la nueva oferta.`);
        }
        if (sim.remainingUnabsorbedBalance > 0.5) {
            extraWarnings.push(`Compra parcial: se recogen <b>${formatMoney(sim.absorbedBalance)}</b> y quedan <b>${formatMoney(sim.remainingUnabsorbedBalance)}</b> activos en origen (cuota combinada total: <b>${formatMoney(sim.combinedQuotaAfter)}/mes</b>).`);
        }

        const quotaSubNote = sim.amortMethod === 'german'
            ? `<small style="font-size:0.625rem; color:var(--text-muted); margin-top:2px;">Alemán: baja hasta <b class="privacy-sensitive">${formatCompact(sim.lastMonthQuota)}</b> (capital base ${formatCompact(sim.purePrincipalQuota)}/m)</small>`
            : `<small style="font-size:0.625rem; color:var(--text-muted); margin-top:2px;">Cuota fija · Capital base ${formatCompact(sim.purePrincipalQuota)}/m</small>`;

        const destTargetLabel = destType === 'credit_card'
            ? (destAccId === '__NEW_CARD__'
                ? ((modalEl.querySelector('#pbo-new-card-name')?.value || '').trim() || 'Nueva Tarjeta')
                : stripLeadingEmoji(((financeData.customAccounts || []).find(a => String(a.id) === String(destAccId))?.name) || 'Tarjeta'))
            : (destAccId === '__NEW_LOAN__'
                ? ((modalEl.querySelector('#pbo-new-loan-name')?.value || '').trim() || 'Nuevo Préstamo')
                : stripLeadingEmoji(((financeData.customAccounts || []).find(a => String(a.id) === String(destAccId))?.name) || 'Préstamo'));

        const blockedByOverlimit = Boolean(destType === 'credit_card' && sim.cardLimitCheck?.exceedsLimit && !allowOverlimit);

        slot.innerHTML = `
            <div class="pe-callout ${verdictTone}">
                <div style="min-width:0; flex:1;">
                    <strong style="display:block; font-size:0.8438rem; color:var(--text-main); margin-bottom:3px;">${verdictTitle}</strong>
                    <span style="font-size:0.7188rem; color:var(--text-muted); line-height:1.42;">${verdictDesc}</span>
                </div>
            </div>

            ${extraWarnings.length > 0 ? `
                <div class="rst-alert-box is-info">
                    ${extraWarnings.map(w => `<div style="font-size:0.7031rem; line-height:1.4;">• ${w}</div>`).join('')}
                </div>
            ` : ''}

            <div class="sim-compare-grid">
                <div class="sim-compare-col">
                    <span class="extra-sim-tag neutral">Actual (${sim.selectedCount} · ~${sim.currentMaxMonths}m)</span>
                    <small style="font-size:0.625rem; color:var(--text-muted); margin-top:5px;">Cuota deuda recogida</small>
                    <strong class="privacy-sensitive" style="font-size:0.9062rem; color:var(--text-main);">${formatMoney(sim.currentMonthlyQuota)}</strong>
                    <small style="font-size:0.6562rem; color:var(--text-muted); margin-top:2px;">Tasa prom.: <b style="color:var(--text-main);">${String(sim.weightedCurrentEA).replace('.', ',')}% E.A.</b></small>
                    <div class="sim-compare-foot">
                        <span style="color:var(--text-muted); display:block;">Total futuro est.</span>
                        <strong class="privacy-sensitive" style="color:var(--text-main);">${formatMoney(sim.currentTotalCost)}</strong>
                    </div>
                </div>

                <div class="sim-compare-col ${sim.totalCostSavings > 0 ? 'is-recommended' : ''}">
                    <span class="extra-sim-tag">${destType === 'credit_card' ? 'En Tarjeta' : 'En Préstamo'} (${sim.newMonths}m)</span>
                    <small style="font-size:0.625rem; color:var(--text-muted); margin-top:5px;">${sim.amortMethod === 'german' ? 'Primera cuota real' : 'Nueva cuota'}</small>
                    <strong class="${sim.monthlyCashflowSavings >= 0 ? 'positive' : 'negative'} privacy-sensitive" style="font-size:0.9062rem;">${formatMoney(sim.newMonthlyQuota)}</strong>
                    <small style="font-size:0.6562rem; color:var(--text-muted); margin-top:2px;">Tasa: <b style="color:var(--text-main);">${String(sim.newEA).replace('.', ',')}% E.A.</b></small>
                    ${quotaSubNote}
                    <div class="sim-compare-foot">
                        <span style="color:var(--text-muted); display:block;">Total con cargos</span>
                        <strong class="${sim.totalCostSavings >= 0 ? 'positive' : 'negative'} privacy-sensitive">${formatMoney(sim.newTotalCost)}</strong>
                    </div>
                </div>
            </div>

            ${_renderRescueInsightsCardHtml(sim)}

            <button type="button" id="btn-pbo-execute-atomic" class="btn btn-primary" style="width:100%;" ${blockedByOverlimit ? 'disabled title="Ajusta a compra parcial o autoriza sobrecupo arriba"' : ''}>
                Aplicar compra en ${esc(destTargetLabel)} y saldar origen (${formatCompact(sim.financedPrincipal)})
            </button>
            ${destType === 'loan' && destAccId === '__NEW_LOAN__' ? `
                <button type="button" id="btn-pbo-preset-only" class="rst-subtle-btn">
                    Solo prellenar formulario de préstamo (sin saldar deudas actuales)
                </button>
            ` : ''}
            <div class="lumen-notice is-compact" role="note"><svg class="lumen-notice-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg><div><b>Aviso referencial:</b> Proyección matemática basada únicamente en los saldos y condiciones que ingresaste manualmente en Lumen. Verifica el plan de pagos oficial con tu entidad.</div></div>
        `;

        slot.querySelector('#btn-pbo-preset-only')?.addEventListener('click', () => {
            modalEl.classList.add('hidden');
            if (typeof openCreateDebtWithPreset === 'function') {
                openCreateDebtWithPreset({
                    name: (modalEl.querySelector('#pbo-new-loan-name')?.value || '').trim() || 'Compra de Cartera',
                    principal: sim.financedPrincipal,
                    periods: sim.newMonths,
                    rate,
                    rateType,
                    monthlyQuota: sim.newMonthlyQuota
                });
            }
        });

        slot.querySelector('#btn-pbo-execute-atomic')?.addEventListener('click', () => {
            if (typeof executeDebtRestructure !== 'function') return;

            if (destType === 'credit_card' && destAccId === '__NEW_CARD__') {
                const cDayVal = parseInt(modalEl.querySelector('#pbo-new-card-cutoff')?.value, 10);
                const pDayVal = parseInt(modalEl.querySelector('#pbo-new-card-payment')?.value, 10);
                if (!(cDayVal >= 1 && cDayVal <= 31) || !(pDayVal >= 1 && pDayVal <= 31)) {
                    alert('Ingresa el día de corte y el día de pago (1 al 31) de la nueva tarjeta.');
                    return;
                }
            }

            const newDestCfg = destType === 'credit_card' && destAccId === '__NEW_CARD__'
                ? {
                    name: (modalEl.querySelector('#pbo-new-card-name')?.value || '').trim() || 'TC Compra de Cartera',
                    creditLimit: Math.max(sim.financedPrincipal, parseMoneyInput(modalEl.querySelector('#pbo-new-card-limit')?.value)),
                    cutoffDay: parseInt(modalEl.querySelector('#pbo-new-card-cutoff')?.value, 10),
                    paymentDay: parseInt(modalEl.querySelector('#pbo-new-card-payment')?.value, 10)
                }
                : (destType === 'loan' && destAccId === '__NEW_LOAN__'
                    ? {
                        name: (modalEl.querySelector('#pbo-new-loan-name')?.value || '').trim() || 'Compra de Cartera',
                        paymentDay: parseInt(modalEl.querySelector('#pbo-new-loan-payday')?.value, 10) || null,
                        payrollDeduction: !!modalEl.querySelector('#pbo-new-loan-payroll')?.checked
                    }
                    : null);

            const payload = {
                mode: 'buyout',
                selectedIds,
                customBuyoutAmount,
                destinationType: destType,
                destinationAccountId: destAccId,
                newDestinationConfig: newDestCfg,
                allowOverlimit,
                amortMethod,
                newRate: rate,
                newRateType: rateType,
                newMonths: months,
                monthlyInsurance: ins,
                originationFee: fee,
                capitalizeFee: capFee,
                feeSourceAccountId: modalEl.querySelector('#pbo-fee-account')?.value || '',
                graceCycles,
                archiveCancelledSources: !!modalEl.querySelector('#pbo-archive-paid-loans')?.checked
            };

            const originNames = sim.chosen.map(c => esc(c.name)).join(', ');
            const confirmMsg = `
                Se recogerán <b>${formatMoney(sim.absorbedBalance)}</b> de <b>${originNames}</b> hacia <b>${esc(destTargetLabel)}</b> (${sim.newMonths} cuotas al ${String(rate).replace('.', ',')}% ${rateType === 'annual' ? 'E.A.' : 'M.V.'}).<br><br>
                • Tus compras e historial pasado se conservan intactos.<br>
                • No duplica gastos en Presupuesto ni topes del Radar DIAN.<br>
                • Puedes deshacer toda la operación desde la Papelera si lo necesitas.
            `;

            if (typeof window.openBentoConfirmModal === 'function') {
                window.openBentoConfirmModal({
                    title: 'Confirmar Compra de Cartera',
                    subtitle: `${destType === 'credit_card' ? 'Destino: Tarjeta de Crédito' : 'Destino: Préstamo'} · Cero cuentas puente`,
                    message: confirmMsg,
                    confirmText: 'Aplicar ahora',
                    cancelText: 'Revisar',
                    danger: false,
                    onConfirm: () => {
                        const res = executeDebtRestructure(payload);
                        if (!res.ok) {
                            alert(res.reason || 'No se pudo aplicar la compra de cartera.');
                            return;
                        }
                        _navigateAfterRestructureExecution(modalEl, res);
                    }
                });
            } else {
                const res = executeDebtRestructure(payload);
                if (!res.ok) { alert(res.reason || 'No se pudo aplicar la compra de cartera.'); return; }
                _navigateAfterRestructureExecution(modalEl, res);
            }
        });
    };

    const debtsList = typeof getRefinanceEligibleDebts === 'function' ? getRefinanceEligibleDebts() : [];
    eligibleDebtsMap = new Map(debtsList.map(d => [String(d.id), d]));
    populateDestinationSelectors();

    const listBox = document.getElementById('pbo-debts-checklist');
    if (listBox) {
        if (debtsList.length === 0) {
            listBox.innerHTML = `<div class="sim-empty-state"><small>No tienes tarjetas ni préstamos con saldo pendiente para unificar.</small></div>`;
        } else {
            const presetIds = Array.isArray(presetConfig?.selectedIds) ? new Set(presetConfig.selectedIds.map(String)) : null;
            listBox.innerHTML = debtsList.map(d => {
                const isChecked = presetIds ? presetIds.has(String(d.id)) : true;
                return `
                    <label class="sim-check-row">
                        <input type="checkbox" class="pbo-debt-check" value="${escA(d.id)}" ${isChecked ? 'checked' : ''}>
                        <div style="flex:1; min-width:0;">
                            <div style="display:flex; align-items:center; gap:6px;">
                                <strong style="display:block; font-size:0.8125rem; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(d.name)}</strong>
                                <span class="rst-dest-lock-pill hidden">Destino actual</span>
                            </div>
                            <small style="display:block; font-size:0.6875rem; color:var(--text-muted);">Cuota: ${formatCompact(d.currentQuota)}/m · ${d.eaRate > 0 ? `${String(d.eaRate).replace('.', ',')}% E.A.` : '0% tasa'}</small>
                        </div>
                        <strong class="negative privacy-sensitive" style="font-size:0.8125rem; white-space:nowrap;">${formatCompact(d.balance)}</strong>
                    </label>
                `;
            }).join('');
            listBox.querySelectorAll('.pbo-debt-check').forEach(chk => chk.addEventListener('change', renderPortfolioBuyoutResults));
        }
    }

    const selectAllBtn = document.getElementById('btn-pbo-select-all');
    if (selectAllBtn) {
        selectAllBtn.textContent = debtsList.length > 0 ? 'Desmarcar' : 'Marcar todas';
        selectAllBtn.onclick = () => {
            const checks = Array.from(document.querySelectorAll('#pbo-debts-checklist .pbo-debt-check')).filter(c => !c.disabled);
            const allChecked = checks.length > 0 && checks.every(c => c.checked);
            checks.forEach(c => { c.checked = !allChecked; });
            selectAllBtn.textContent = allChecked ? 'Marcar todas' : 'Desmarcar';
            renderPortfolioBuyoutResults();
        };
    }

    modalEl._syncPboDestSeg?.(presetConfig?.destinationType === 'credit_card' ? 'credit_card' : 'loan');
    modalEl._syncPboRateSeg?.('annual');
    if (modalEl.querySelector('#pbo-amort-method')) modalEl.querySelector('#pbo-amort-method').value = 'auto';
    if (modalEl.querySelector('#pbo-grace')) modalEl.querySelector('#pbo-grace').value = '0';
    if (modalEl.querySelector('#pbo-sfc-modality')) modalEl.querySelector('#pbo-sfc-modality').value = 'consumo_ordinario';

    ['#pbo-months', '#pbo-rate', '#pbo-insurance', '#pbo-fee', '#pbo-custom-amount', '#pbo-new-loan-name', '#pbo-new-loan-payday', '#pbo-new-card-name', '#pbo-new-card-limit', '#pbo-new-card-cutoff', '#pbo-new-card-payment'].forEach(sel => {
        const el = modalEl.querySelector(sel);
        if (el) el.value = '';
    });
    ['#pbo-new-loan-payroll', '#pbo-capitalize-fee', '#pbo-allow-overlimit', '#pbo-archive-paid-loans'].forEach(sel => {
        const el = modalEl.querySelector(sel);
        if (el) el.checked = false;
    });
    modalEl.querySelectorAll('details').forEach(d => d.removeAttribute('open'));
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

    const pboDestSeg = modalEl.querySelector('#pbo-dest-type-seg');
    if (pboDestSeg) {
        pboDestSeg.onclick = (ev) => {
            const btn = ev.target.closest('[data-pbo-dest]');
            if (!btn) return;
            modalEl._syncPboDestSeg?.(btn.getAttribute('data-pbo-dest'));
            renderPortfolioBuyoutResults();
        };
    }

    [
        '#pbo-months', '#pbo-rate-type', '#pbo-rate', '#pbo-insurance', '#pbo-fee',
        '#pbo-custom-amount', '#pbo-amort-method', '#pbo-grace', '#pbo-dest-card-select',
        '#pbo-dest-loan-select', '#pbo-new-loan-name', '#pbo-new-loan-payday', '#pbo-new-loan-payroll',
        '#pbo-new-card-name', '#pbo-new-card-limit', '#pbo-new-card-cutoff', '#pbo-new-card-payment',
        '#pbo-capitalize-fee', '#pbo-fee-account', '#pbo-allow-overlimit', '#pbo-archive-paid-loans', '#pbo-sfc-modality'
    ].forEach(sel => {
        const el = modalEl.querySelector(sel);
        if (!el) return;
        el.oninput = (e) => {
            if (el.classList.contains('money-input')) applyLiveDecimalFormatting(e.target);
            renderPortfolioBuyoutResults();
        };
        el.onchange = renderPortfolioBuyoutResults;
    });

    rememberSimOrigin(modalEl);
    hasUnsavedChanges = false;
    modalEl.classList.remove('hidden');
    renderPortfolioBuyoutResults();
};

// 1B. NUEVO ASESOR INTELIGENTE: REFINANCIACIÓN Y REDIFERIDO DE DEUDA (UNA SOLA OBLIGACIÓN, CERO CUENTAS PUENTE)
window.openDebtRefinanceModal = (presetAccountId = null) => {
    if (typeof closeSideDrawer === 'function') closeSideDrawer();
    let modalEl = document.getElementById('debt-refinance-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'debt-refinance-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.cssText = 'z-index: 2636;';
        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell">
                <div class="sim-sheet-head">
                    ${SIM_BACK_BTN_HTML}
                    <div class="sim-sheet-head-copy">
                        <h3>Refinanciación y Rediferido</h3>
                        <small>Renegocia plazo o tasa de una obligación sin perder tu historial</small>
                    </div>
                    <button type="button" id="close-debt-refinance-btn" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                </div>

                <div id="drf-scroll-body" class="sim-sheet-body">
                    <details class="pe-ia-guide">
                        <summary>
                            <span style="display:inline-flex; align-items:center; gap:6px;">
                                ${renderIcon('help', 14)}
                                <span>¿Cuándo usar Refinanciación vs. Compra de Cartera?</span>
                            </span>
                            <span style="color:var(--text-muted);">▾</span>
                        </summary>
                        <div style="margin-top:9px; padding-top:9px; border-top:1px solid var(--border-color); font-size:0.7188rem; color:var(--text-muted); line-height:1.45; display:flex; flex-direction:column; gap:6px;">
                            <span>• Usa este asesor cuando renegocias <b style="color:var(--text-main);">una misma tarjeta, cupo rotativo o préstamo</b> (todas sus compras internas o solo algunas) sin borrar compras pasadas ni crear cuentas puente.</span>
                            <span>• Si vas a <b style="color:var(--text-main);">unificar varias obligaciones distintas</b> o trasladar la deuda a otro banco/tarjeta, abre <button type="button" id="btn-drf-switch-to-buyout" class="rst-inline-link">Compra de Cartera ›</button></span>
                        </div>
                    </details>

                    <section class="pe-section" aria-label="Obligación a refinanciar">
                        <div class="pe-section-head">
                            <span class="pe-section-label">1. Obligación a refinanciar</span>
                        </div>

                        <div class="form-group" style="margin-bottom:8px;">
                            <label for="drf-source-account">Tarjeta, cupo rotativo o préstamo</label>
                            <select id="drf-source-account" class="rst-native-select"></select>
                        </div>

                        <div id="drf-items-section" class="hidden">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                                <small style="font-size:0.7031rem; font-weight:700; color:var(--text-muted);">Compras / saldos de esta obligación a incluir</small>
                                <button type="button" id="btn-drf-toggle-all-items" class="mini-action-btn" style="font-size:0.6562rem; padding:3px 9px; color:var(--accent); font-weight:700;">Desmarcar</button>
                            </div>
                            <div id="drf-items-checklist" class="sim-check-list"></div>
                        </div>

                        <div id="drf-selection-summary" class="sim-summary-strip" style="margin-top:8px;"></div>
                    </section>

                    <section class="pe-section" aria-label="Condiciones del acuerdo">
                        <div class="pe-section-head">
                            <span class="pe-section-label">2. Condiciones del acuerdo</span>
                            <button type="button" id="btn-drf-sync-principal" class="mini-action-btn hidden" style="font-size:0.6562rem; padding:3px 8px; color:var(--accent); font-weight:700;">Igualar al saldo</button>
                        </div>

                        <div class="form-row" style="gap:10px;">
                            <div class="form-group" style="flex:1.15;">
                                <label for="drf-agreed-principal">Capital total a diferir ($)</label>
                                <input type="text" id="drf-agreed-principal" class="money-input" inputmode="decimal" placeholder="0,00">
                            </div>
                            <div class="form-group" style="flex:0.85;">
                                <label for="drf-activation-pay">Pago activación hoy ($)</label>
                                <input type="text" id="drf-activation-pay" class="money-input" inputmode="decimal" placeholder="0,00">
                            </div>
                        </div>
                        <div id="drf-principal-delta-note" class="rst-delta-hint"></div>

                        <div id="drf-activation-source-wrap" class="form-group hidden" style="margin-top:6px;">
                            <label for="drf-activation-source">Cuenta desde donde pagas la activación</label>
                            <select id="drf-activation-source" class="rst-native-select"></select>
                        </div>

                        <div class="form-row" style="gap:10px; margin-top:6px;">
                            <div class="form-group">
                                <label for="drf-months">Nuevo plazo (meses)</label>
                                <input type="number" id="drf-months" min="1" max="240" placeholder="Ej. 18">
                            </div>
                            <div class="form-group">
                                <label>Modalidad tasa</label>
                                <div id="drf-rate-type-seg" class="segmented-control sim-rate-seg" role="radiogroup">
                                    <button type="button" class="segmented-btn active" data-drf-rt="annual">% E.A.</button>
                                    <button type="button" class="segmented-btn" data-drf-rt="monthly">% M.V.</button>
                                </div>
                                <select id="drf-rate-type" class="hidden" aria-hidden="true" tabindex="-1">
                                    <option value="annual" selected>% E.A.</option>
                                    <option value="monthly">% M.V.</option>
                                </select>
                            </div>
                        </div>

                        <div class="form-row" style="gap:10px;">
                            <div class="form-group">
                                <label for="drf-rate">Tasa del acuerdo (%)</label>
                                <input type="text" id="drf-rate" inputmode="decimal" placeholder="Ej. 24,5">
                            </div>
                            <div class="form-group">
                                <label for="drf-insurance">Seguro / Cargo fijo mes ($)</label>
                                <input type="text" id="drf-insurance" class="money-input" inputmode="decimal" placeholder="0,00">
                            </div>
                        </div>
                        <div id="drf-rate-live-hint" class="sfc-rate-live-wrap hidden"></div>

                        <details id="drf-advanced-details" class="rst-adv-details">
                            <summary>Ajustes del contrato (sistema de cuota, corte/gracia, nombre, cupo)</summary>
                            <div class="rst-adv-body">
                                <div class="form-row" style="gap:10px;">
                                    <div class="form-group">
                                        <label for="drf-amort-method">Sistema de cuota</label>
                                        <select id="drf-amort-method" class="rst-native-select">
                                            <option value="auto" selected>Automático según producto</option>
                                            <option value="german">Abono fijo capital (Alemán)</option>
                                            <option value="french">Cuota fija nivelada (Francés)</option>
                                        </select>
                                    </div>
                                    <div class="form-group">
                                        <label for="drf-grace">Primera cuota en</label>
                                        <select id="drf-grace" class="rst-native-select">
                                            <option value="0" selected>Próximo extracto / pago</option>
                                            <option value="1">Siguiente ciclo (1 mes gracia)</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="form-group" style="margin-bottom:6px;">
                                    <label for="drf-sfc-modality">Modalidad crédito (Referencia SFC opcional)</label>
                                    <select id="drf-sfc-modality" class="rst-native-select">${_buildSfcModalityOptionsHtml('consumo_ordinario')}</select>
                                </div>
                                <div class="form-group" style="margin-bottom:6px;">
                                    <label for="drf-description">Nombre en movimientos / extracto</label>
                                    <input type="text" id="drf-description" placeholder="Ej. Acuerdo de refinanciación">
                                </div>
                                <label id="drf-freeze-card-wrap" class="rst-inline-check hidden">
                                    <input type="checkbox" id="drf-freeze-card-limit">
                                    <span>El acuerdo bloquea nuevas compras (ajustar cupo de la tarjeta al saldo)</span>
                                </label>
                            </div>
                        </details>
                    </section>

                    <div id="drf-results-slot" style="display:flex; flex-direction:column; gap:12px;"></div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);

        modalEl._syncDrfRateSeg = (val) => {
            const next = val === 'monthly' ? 'monthly' : 'annual';
            const sel = modalEl.querySelector('#drf-rate-type');
            if (sel) sel.value = next;
            modalEl.querySelectorAll('#drf-rate-type-seg [data-drf-rt]').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-drf-rt') === next);
            });
        };

        modalEl.addEventListener('click', (ev) => {
            if (ev.target === modalEl) { hasUnsavedChanges = false; modalEl.classList.add('hidden'); }
        });
        modalEl.querySelector('#close-debt-refinance-btn')?.addEventListener('click', () => {
            hasUnsavedChanges = false;
            modalEl.classList.add('hidden');
        });
        modalEl.querySelector('.sim-back-btn')?.addEventListener('click', (ev) => {
            ev.stopPropagation();
            handleSimBack(modalEl);
        });
        modalEl.querySelector('#btn-drf-switch-to-buyout')?.addEventListener('click', () => {
            const curAccId = modalEl.querySelector('#drf-source-account')?.value || '';
            modalEl.classList.add('hidden');
            window.openPortfolioBuyoutModal?.(curAccId ? { selectedIds: [curAccId] } : null);
        });
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    let userEditedAgreedPrincipal = false;
    let currentBreakdown = null;

    const debtsList = typeof getRefinanceEligibleDebts === 'function' ? getRefinanceEligibleDebts() : [];
    const debtsMap = new Map(debtsList.map(d => [String(d.id), d]));

    const actSourceSel = modalEl.querySelector('#drf-activation-source');
    if (actSourceSel) actSourceSel.innerHTML = _buildLiquidAssetOptionsHtml();

    const srcSel = modalEl.querySelector('#drf-source-account');
    if (srcSel) {
        if (debtsList.length === 0) {
            srcSel.innerHTML = `<option value="">Sin obligaciones con saldo activo</option>`;
        } else {
            srcSel.innerHTML = debtsList.map(d => {
                const kindLbl = d.category === 'credit_card' ? 'TC' : (d.debtType === 'revolving' ? 'Cupo' : 'Crédito');
                return `<option value="${escA(d.id)}">[${kindLbl}] ${esc(d.name)} · ${formatMoney(d.balance)}</option>`;
            }).join('');
            if (presetAccountId && debtsMap.has(String(presetAccountId))) {
                srcSel.value = String(presetAccountId);
            }
        }
    }

    const renderSingleSourceItems = (prefillRateFromSource = false) => {
        const accId = modalEl.querySelector('#drf-source-account')?.value || '';
        const itemsSec = modalEl.querySelector('#drf-items-section');
        const itemsBox = modalEl.querySelector('#drf-items-checklist');
        currentBreakdown = (accId && typeof getRestructureSourceBreakdown === 'function')
            ? getRestructureSourceBreakdown(accId)
            : null;

        if (!currentBreakdown || !itemsBox || !itemsSec) {
            itemsSec?.classList.add('hidden');
            return;
        }

        if (prefillRateFromSource) {
            const descInp = modalEl.querySelector('#drf-description');
            if (descInp) {
                descInp.placeholder = currentBreakdown.category === 'credit_card'
                    ? 'Ej. Acuerdo de rediferido'
                    : 'Ej. Acuerdo de refinanciación';
            }
        }

        const isGranular = currentBreakdown.category === 'credit_card' || currentBreakdown.debtType === 'revolving';
        const allSlices = currentBreakdown.unallocatedItem
            ? [...currentBreakdown.items, currentBreakdown.unallocatedItem]
            : [...currentBreakdown.items];

        if (!isGranular || allSlices.length === 0) {
            itemsSec.classList.add('hidden');
            itemsBox.innerHTML = '';
            return;
        }

        itemsSec.classList.remove('hidden');
        itemsBox.innerHTML = allSlices.map(sl => {
            const qBadge = sl.kind === 'unallocated'
                ? 'Saldo previo'
                : `Cuota ${Math.min(sl.installments, sl.paidInstallments + 1)}/${sl.installments}`;
            const rateBadge = sl.zeroInterest ? '<b style="color:var(--positive);">0% interés</b>' : `${String(sl.eaRate).replace('.', ',')}% E.A.`;
            return `
                <label class="sim-check-row">
                    <input type="checkbox" class="drf-item-check" value="${escA(sl.txId)}" data-cap="${sl.remCapital}" checked>
                    <div style="flex:1; min-width:0;">
                        <strong style="display:block; font-size:0.7969rem; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(sl.title)}</strong>
                        <small style="display:block; font-size:0.6719rem; color:var(--text-muted);">${esc(qBadge)} · ${rateBadge} · Cuota: ${formatMoney(sl.nextQuota)}</small>
                    </div>
                    <strong class="negative privacy-sensitive" style="font-size:0.7969rem; white-space:nowrap;">${formatMoney(sl.remCapital)}</strong>
                </label>
            `;
        }).join('');

        const toggleBtn = modalEl.querySelector('#btn-drf-toggle-all-items');
        if (toggleBtn) toggleBtn.textContent = 'Desmarcar';

        itemsBox.querySelectorAll('.drf-item-check').forEach(chk => {
            chk.addEventListener('change', () => {
                userEditedAgreedPrincipal = false;
                renderDebtRefinanceResults();
            });
        });
    };

    const collectActiveSourcesPayload = () => {
        const accId = modalEl.querySelector('#drf-source-account')?.value || '';
        if (!accId || !currentBreakdown) return [];
        const isGranular = currentBreakdown.category === 'credit_card' || currentBreakdown.debtType === 'revolving';
        if (!isGranular) {
            return [{ accountId: accId, selectedTxIds: null, includeUnallocated: true }];
        }
        const itemChecks = Array.from(modalEl.querySelectorAll('#drf-items-checklist .drf-item-check'));
        if (itemChecks.length === 0) {
            return [{ accountId: accId, selectedTxIds: null, includeUnallocated: true }];
        }
        const selectedTxIds = itemChecks.filter(c => c.checked).map(c => String(c.value));
        if (selectedTxIds.length === 0) return [];
        return [{
            accountId: accId,
            selectedTxIds,
            includeUnallocated: selectedTxIds.includes('__UNALLOCATED__')
        }];
    };

    const computeRawSelectedCap = (sourcesPayload) => {
        if (!Array.isArray(sourcesPayload) || sourcesPayload.length === 0 || !currentBreakdown) {
            return { cap: 0, quota: 0, ea: 0, count: 0 };
        }
        const src = sourcesPayload[0];
        if (!Array.isArray(src.selectedTxIds)) {
            return {
                cap: currentBreakdown.balance,
                quota: currentBreakdown.currentQuota,
                ea: currentBreakdown.weightedEA,
                count: 1
            };
        }
        const set = new Set(src.selectedTxIds.map(String));
        const allSlices = currentBreakdown.unallocatedItem
            ? [...currentBreakdown.items, currentBreakdown.unallocatedItem]
            : [...currentBreakdown.items];
        let cap = 0, quota = 0, wAcc = 0, cnt = 0;
        allSlices.forEach(sl => {
            if (!set.has(String(sl.txId))) return;
            cnt++;
            cap = round2(cap + sl.remCapital);
            quota = round2(quota + sl.nextQuota);
            wAcc += sl.remCapital * sl.eaRate;
        });
        return { cap, quota, ea: cap > 0 ? round2(wAcc / cap) : 0, count: cnt };
    };

    const renderDebtRefinanceResults = () => {
        const sourcesPayload = collectActiveSourcesPayload();
        const rawSel = computeRawSelectedCap(sourcesPayload);
        const sumStrip = modalEl.querySelector('#drf-selection-summary');
        const slot = modalEl.querySelector('#drf-results-slot');
        const deltaNoteEl = modalEl.querySelector('#drf-principal-delta-note');
        const syncBtn = modalEl.querySelector('#btn-drf-sync-principal');

        const itemChecks = Array.from(modalEl.querySelectorAll('#drf-items-checklist .drf-item-check'));
        const toggleItemsBtn = modalEl.querySelector('#btn-drf-toggle-all-items');
        if (toggleItemsBtn && itemChecks.length > 0) {
            toggleItemsBtn.textContent = itemChecks.every(c => c.checked) ? 'Desmarcar' : 'Marcar todas';
        }

        if (sumStrip) {
            if (rawSel.cap <= 0) {
                sumStrip.classList.add('hidden');
            } else {
                sumStrip.classList.remove('hidden');
                sumStrip.innerHTML = `
                    <div class="pbo-sel-top">
                        <div>
                            <small>Saldo actual seleccionado para renegociar</small>
                            <strong class="negative privacy-sensitive">${formatMoney(rawSel.cap)}</strong>
                        </div>
                    </div>
                    <div class="pbo-sel-bottom">
                        <span>Cuota actual: <b class="privacy-sensitive">${formatMoney(rawSel.quota)}/m</b></span>
                        <span>Tasa prom. actual: <b>${String(rawSel.ea).replace('.', ',')}% E.A.</b></span>
                    </div>
                `;
            }
        }

        const actPay = parseMoneyInput(modalEl.querySelector('#drf-activation-pay')?.value);
        modalEl.querySelector('#drf-activation-source-wrap')?.classList.toggle('hidden', !(actPay > 0));

        const expectedBasePrincipal = Math.max(0, round2(rawSel.cap - Math.min(rawSel.cap, actPay)));
        const agreedInp = modalEl.querySelector('#drf-agreed-principal');
        if (agreedInp && !userEditedAgreedPrincipal) {
            agreedInp.value = expectedBasePrincipal > 0 ? formatNumberInput(expectedBasePrincipal) : '';
        }

        const agreedVal = parseMoneyInput(agreedInp?.value);
        const delta = round2(agreedVal - expectedBasePrincipal);
        syncBtn?.classList.toggle('hidden', !(userEditedAgreedPrincipal && Math.abs(delta) > 0.01 && expectedBasePrincipal > 0));

        if (deltaNoteEl) {
            if (rawSel.cap <= 0 || agreedVal <= 0) {
                deltaNoteEl.innerHTML = '';
            } else if (Math.abs(delta) <= 0.01) {
                deltaNoteEl.innerHTML = `<span style="color:var(--positive);">✓ Cuadra al centavo con el saldo seleccionado${actPay > 0 ? ' menos el pago de activación' : ''}.</span>`;
            } else if (delta < 0) {
                deltaNoteEl.innerHTML = `<span style="color:var(--positive);">Ajuste a favor por <b>-${formatMoney(Math.abs(delta))}</b> frente al saldo registrado (se conciliará sin tocar tu presupuesto).</span>`;
            } else {
                deltaNoteEl.innerHTML = `<span style="color:#d97706;">Incluye <b>+${formatMoney(delta)}</b> adicionales sobre el saldo actual (intereses corridos o cargos capitalizados por el banco).</span>`;
            }
        }

        const targetIsCard = currentBreakdown?.category === 'credit_card';
        modalEl.querySelector('#drf-freeze-card-wrap')?.classList.toggle('hidden', !targetIsCard);

        if (!slot || typeof simulateDebtRestructure !== 'function') return;

        if (debtsList.length === 0) {
            slot.innerHTML = `<div class="sim-empty-state"><small>No tienes tarjetas ni préstamos con saldo pendiente para refinanciar.</small></div>`;
            return;
        }
        if (sourcesPayload.length === 0 || rawSel.cap <= 0) {
            slot.innerHTML = `<div class="sim-empty-state"><small>Marca al menos una compra o saldo pendiente arriba.</small></div>`;
            return;
        }

        const rawMonthsText = String(modalEl.querySelector('#drf-months')?.value || '').trim();
        const parsedMonths = parseInt(rawMonthsText, 10);
        const rawRateText = String(modalEl.querySelector('#drf-rate')?.value || '').trim().replace(',', '.');
        const drfRateTypePreview = modalEl.querySelector('#drf-rate-type')?.value || 'annual';
        const drfModality = modalEl.querySelector('#drf-sfc-modality')?.value || 'consumo_ordinario';
        renderRateUsuryLiveHint(modalEl.querySelector('#drf-rate-live-hint'), rawRateText, drfRateTypePreview, drfModality, renderDebtRefinanceResults);
        if (rawMonthsText === '' || !Number.isFinite(parsedMonths) || parsedMonths < 1 || rawRateText === '') {
            slot.innerHTML = `<div class="sim-empty-state"><small>Ingresa el <b>nuevo plazo en meses</b> y la <b>tasa del acuerdo</b> para comparar cuota de solo capital vs. cuota real con intereses.</small></div>`;
            return;
        }

        const rate = Math.max(0, Math.min(180, parseFloat(rawRateText) || 0));
        const rateType = modalEl.querySelector('#drf-rate-type')?.value || 'annual';
        const months = Math.min(240, parsedMonths);
        const ins = parseMoneyInput(modalEl.querySelector('#drf-insurance')?.value);
        const amortMethod = modalEl.querySelector('#drf-amort-method')?.value || 'auto';
        const graceCycles = parseInt(modalEl.querySelector('#drf-grace')?.value, 10) || 0;

        const sim = simulateDebtRestructure({
            mode: 'refinance',
            sources: sourcesPayload,
            agreedPrincipal: agreedVal > 0 ? agreedVal : null,
            activationPayment: actPay,
            destinationType: 'same',
            amortMethod,
            newRate: rate,
            newRateType: rateType,
            newMonths: months,
            monthlyInsurance: ins,
            graceCycles
        });

        if (!sim.valid) {
            slot.innerHTML = `<div class="sim-empty-state"><small>${esc(sim.reason)}</small></div>`;
            return;
        }

        let verdictTone = 'is-danger';
        let verdictTitle = 'Cuesta más y sube tu cuota';
        let verdictDesc = `Pagarías <b>${formatMoney(Math.abs(sim.totalCostSavings))}</b> adicionales y tu cuota subiría <b>${formatMoney(Math.abs(sim.monthlyCashflowSavings))}/mes</b>.`;

        if (sim.verdict === 'ideal') {
            verdictTone = 'is-good';
            verdictTitle = 'Refinanciación favorable en flujo y costo';
            verdictDesc = `Liberas <b>${formatMoney(sim.monthlyCashflowSavings)}/mes</b> en caja y además ahorras <b>${formatMoney(sim.totalCostSavings)}</b> en el total de la deuda.`;
        } else if (sim.verdict === 'cheaper_higher_quota') {
            verdictTone = 'is-good';
            verdictTitle = 'Ahorras intereses, pero exige cuota más alta';
            verdictDesc = `Ahorras <b>${formatMoney(sim.totalCostSavings)}</b> en total al acortar plazo, pero tu cuota sube <b>${formatMoney(Math.abs(sim.monthlyCashflowSavings))}/mes</b>.`;
        } else if (sim.verdict === 'cashflow_only') {
            verdictTone = 'is-warn';
            verdictTitle = 'Alivia tu flujo mensual, con mayor costo total';
            verdictDesc = `Liberas <b>${formatMoney(sim.monthlyCashflowSavings)}/mes</b> de liquidez inmediata, a cambio de <b>${formatMoney(Math.abs(sim.totalCostSavings))}</b> extra durante los ${sim.newMonths} meses.`;
        }

        const antiTrapHtml = sim.newEA > 0 ? `
            <div class="rst-antitrap-card">
                <div class="rst-antitrap-head">
                    <strong>Desglose real de cuota (${sim.amortMethod === 'german' ? 'Abono fijo a capital · Alemán' : 'Cuota fija · Francés'})</strong>
                </div>
                <div class="rst-antitrap-grid">
                    <div>
                        <small>Solo capital (Capital ÷ ${sim.newMonths})</small>
                        <strong class="privacy-sensitive">${formatMoney(sim.purePrincipalQuota)}/m</strong>
                        <span>Vista previa sin intereses del mes</span>
                    </div>
                    <div>
                        <small>${sim.amortMethod === 'german' ? 'Cuota real con intereses (Mes 1 → Mes ' + sim.newMonths + ')' : 'Cuota fija real con intereses'}</small>
                        <strong class="privacy-sensitive" style="color:var(--accent);">${sim.amortMethod === 'german'
                            ? `${formatCompact(sim.firstMonthQuota)} → ${formatCompact(sim.lastMonthQuota)}`
                            : `${formatMoney(sim.newMonthlyQuota)}/m`}</strong>
                        <span>${sim.amortMethod === 'german'
                            ? `Promedio ~${formatCompact(sim.averageMonthlyQuota)}/m · Total intereses ${formatCompact(sim.newTotalInterest)}`
                            : `Incluye intereses al ${String(sim.newEA).replace('.', ',')}% E.A.${ins > 0 ? ' + seguro' : ''}`}</span>
                    </div>
                </div>
            </div>
        ` : '';

        const alerts = [];
        if (Array.isArray(sim.preferentialWarnings) && sim.preferentialWarnings.length > 0) {
            const zeroItems = sim.preferentialWarnings.filter(w => w.zeroInterest);
            if (zeroItems.length > 0) {
                alerts.push(`Incluiste <b>${zeroItems.length} compra(s) al 0% de interés</b> (${formatCompact(zeroItems.reduce((s, x) => s + x.remCapital, 0))}). Si tu banco permite rediferido parcial, puedes desmarcarlas arriba para no subirles tasa.`);
            } else {
                alerts.push(`Incluiste <b>${sim.preferentialWarnings.length} ítem(s)</b> cuya tasa actual es menor al ${String(sim.newEA).replace('.', ',')}% E.A. del acuerdo.`);
            }
        }
        if (sim.remainingUnabsorbedBalance > 0.5) {
            alerts.push(`Rediferido parcial: quedan <b>${formatMoney(sim.remainingUnabsorbedBalance)}</b> fuera del acuerdo con cuota de <b>${formatMoney(sim.remainingUnabsorbedQuota)}/m</b> (tu pago mensual total será <b>${formatMoney(sim.combinedQuotaAfter)}/m</b>).`);
        }
        if (sim.currentBurdenPct > 0) {
            alerts.push(`Carga mensual sobre tus ingresos: pasa de <b>${String(sim.currentBurdenPct).replace('.', ',')}%</b> a <b>${String(sim.projectedBurdenPct).replace('.', ',')}%</b>.`);
        }

        const targetNameLabel = currentBreakdown?.name || 'obligación';

        slot.innerHTML = `
            <div class="pe-callout ${verdictTone}">
                <div style="min-width:0; flex:1;">
                    <strong style="display:block; font-size:0.8438rem; color:var(--text-main); margin-bottom:3px;">${verdictTitle}</strong>
                    <span style="font-size:0.7188rem; color:var(--text-muted); line-height:1.42;">${verdictDesc}</span>
                </div>
            </div>

            ${antiTrapHtml}

            ${alerts.length > 0 ? `
                <div class="rst-alert-box is-info">
                    ${alerts.map(a => `<div style="font-size:0.7031rem; line-height:1.4;">• ${a}</div>`).join('')}
                </div>
            ` : ''}

            <div class="sim-compare-grid">
                <div class="sim-compare-col">
                    <span class="extra-sim-tag neutral">Actual (~${sim.currentMaxMonths}m)</span>
                    <small style="font-size:0.625rem; color:var(--text-muted); margin-top:5px;">Cuota actual</small>
                    <strong class="privacy-sensitive" style="font-size:0.9062rem; color:var(--text-main);">${formatMoney(sim.currentMonthlyQuota)}</strong>
                    <small style="font-size:0.6562rem; color:var(--text-muted); margin-top:2px;">Tasa prom.: <b style="color:var(--text-main);">${String(sim.weightedCurrentEA).replace('.', ',')}% E.A.</b></small>
                    <div class="sim-compare-foot">
                        <span style="color:var(--text-muted); display:block;">Total futuro est.</span>
                        <strong class="privacy-sensitive" style="color:var(--text-main);">${formatMoney(sim.currentTotalCost)}</strong>
                    </div>
                </div>

                <div class="sim-compare-col ${sim.totalCostSavings > 0 ? 'is-recommended' : ''}">
                    <span class="extra-sim-tag">Nuevo acuerdo (${sim.newMonths}m)</span>
                    <small style="font-size:0.625rem; color:var(--text-muted); margin-top:5px;">${sim.amortMethod === 'german' ? 'Cuota Mes 1 c/ intereses' : 'Nueva cuota fija'}</small>
                    <strong class="${sim.monthlyCashflowSavings >= 0 ? 'positive' : 'negative'} privacy-sensitive" style="font-size:0.9062rem;">${formatMoney(sim.newMonthlyQuota)}</strong>
                    <small style="font-size:0.6562rem; color:var(--text-muted); margin-top:2px;">Tasa: <b style="color:var(--text-main);">${String(sim.newEA).replace('.', ',')}% E.A.</b></small>
                    <div class="sim-compare-foot">
                        <span style="color:var(--text-muted); display:block;">Total estimado acuerdo</span>
                        <strong class="${sim.totalCostSavings >= 0 ? 'positive' : 'negative'} privacy-sensitive">${formatMoney(sim.newTotalCost)}</strong>
                    </div>
                </div>
            </div>

            ${_renderRescueInsightsCardHtml(sim)}

            <button type="button" id="btn-drf-execute" class="btn btn-primary" style="width:100%;">
                Aplicar acuerdo en ${esc(targetNameLabel)} (${formatCompact(sim.financedPrincipal)})
            </button>
            <div class="lumen-notice is-compact" role="note"><svg class="lumen-notice-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg><div><b>Aviso referencial:</b> Proyección matemática calculada con los datos que ingresaste manualmente en Lumen. Confirma intereses, seguros y fecha de corte en tu contrato oficial.</div></div>
        `;

        slot.querySelector('#btn-drf-execute')?.addEventListener('click', () => {
            if (typeof executeDebtRestructure !== 'function') return;
            const actAccId = modalEl.querySelector('#drf-activation-source')?.value || '';
            if (sim.activationPayment > 0 && !actAccId) {
                alert('Selecciona la cuenta líquida desde donde realizarás el pago de activación.');
                return;
            }

            const customDesc = (modalEl.querySelector('#drf-description')?.value || '').trim();
            const payload = {
                mode: 'refinance',
                sources: sourcesPayload,
                agreedPrincipal: agreedVal > 0 ? agreedVal : null,
                activationPayment: actPay,
                activationSourceAccountId: actAccId,
                destinationType: 'same',
                allowOverlimit: true,
                amortMethod,
                newRate: rate,
                newRateType: rateType,
                newMonths: months,
                monthlyInsurance: ins,
                graceCycles,
                freezeSourceCardLimit: Boolean(targetIsCard && modalEl.querySelector('#drf-freeze-card-limit')?.checked),
                description: customDesc
            };

            const deltaLine = Math.abs(sim.principalDelta) > 0.01
                ? `• Ajuste contable de capital incluido: <b>${sim.principalDelta > 0 ? '+' : '-'}${formatMoney(Math.abs(sim.principalDelta))}</b>.<br>`
                : '';
            const actLine = sim.activationPayment > 0
                ? `• Se registrará el pago de activación hoy por <b>${formatMoney(sim.activationPayment)}</b>.<br>`
                : '';

            const confirmMsg = `
                Se aplicará el acuerdo por <b>${formatMoney(sim.financedPrincipal)}</b> a <b>${sim.newMonths} cuotas</b> (${String(rate).replace('.', ',')}% ${rateType === 'annual' ? 'E.A.' : 'M.V.'}) en <b>${esc(targetNameLabel)}</b>.<br><br>
                ${actLine}${deltaLine}• Tus compras e historial anterior permanecen intactos (cero cuentas puente).<br>
                • No infla tu Presupuesto del mes ni duplica consumos en el Radar DIAN.<br>
                • Reversión completa en 1 toque desde la Papelera si necesitas deshacerlo.
            `;

            if (typeof window.openBentoConfirmModal === 'function') {
                window.openBentoConfirmModal({
                    title: 'Aplicar Refinanciación / Rediferido',
                    subtitle: `${esc(targetNameLabel)} · Novación interna limpia`,
                    message: confirmMsg,
                    confirmText: 'Sí, aplicar acuerdo',
                    cancelText: 'Cancelar',
                    danger: false,
                    onConfirm: () => {
                        const res = executeDebtRestructure(payload);
                        if (!res.ok) {
                            alert(res.reason || 'No se pudo aplicar la refinanciación.');
                            return;
                        }
                        _navigateAfterRestructureExecution(modalEl, res);
                    }
                });
            } else {
                const res = executeDebtRestructure(payload);
                if (!res.ok) { alert(res.reason || 'No se pudo aplicar la refinanciación.'); return; }
                _navigateAfterRestructureExecution(modalEl, res);
            }
        });
    };

    modalEl._syncDrfRateSeg?.('annual');
    if (modalEl.querySelector('#drf-amort-method')) modalEl.querySelector('#drf-amort-method').value = 'auto';
    if (modalEl.querySelector('#drf-grace')) modalEl.querySelector('#drf-grace').value = '0';
    if (modalEl.querySelector('#drf-sfc-modality')) modalEl.querySelector('#drf-sfc-modality').value = 'consumo_ordinario';
    ['#drf-months', '#drf-rate', '#drf-insurance', '#drf-activation-pay', '#drf-description'].forEach(sel => {
        const el = modalEl.querySelector(sel);
        if (el) el.value = '';
    });
    const freezeChk = modalEl.querySelector('#drf-freeze-card-limit');
    if (freezeChk) freezeChk.checked = false;

    modalEl.querySelectorAll('details').forEach(d => d.removeAttribute('open'));
    const drfScroll = modalEl.querySelector('#drf-scroll-body');
    if (drfScroll) drfScroll.scrollTop = 0;

    renderSingleSourceItems(true);

    if (srcSel) {
        srcSel.onchange = () => {
            userEditedAgreedPrincipal = false;
            if (modalEl.querySelector('#drf-rate')) modalEl.querySelector('#drf-rate').value = '';
            renderSingleSourceItems(true);
            renderDebtRefinanceResults();
        };
    }

    const toggleAllItemsBtn = modalEl.querySelector('#btn-drf-toggle-all-items');
    if (toggleAllItemsBtn) {
        toggleAllItemsBtn.onclick = () => {
            const checks = Array.from(modalEl.querySelectorAll('#drf-items-checklist .drf-item-check'));
            const allChecked = checks.length > 0 && checks.every(c => c.checked);
            checks.forEach(c => { c.checked = !allChecked; });
            userEditedAgreedPrincipal = false;
            renderDebtRefinanceResults();
        };
    }

    const syncPrinBtn = modalEl.querySelector('#btn-drf-sync-principal');
    if (syncPrinBtn) {
        syncPrinBtn.onclick = () => {
            userEditedAgreedPrincipal = false;
            renderDebtRefinanceResults();
        };
    }

    const agreedEl = modalEl.querySelector('#drf-agreed-principal');
    if (agreedEl) {
        agreedEl.oninput = (e) => {
            userEditedAgreedPrincipal = true;
            applyLiveDecimalFormatting(e.target);
            renderDebtRefinanceResults();
        };
    }

    const actPayEl = modalEl.querySelector('#drf-activation-pay');
    if (actPayEl) {
        actPayEl.oninput = (e) => {
            applyLiveDecimalFormatting(e.target);
            renderDebtRefinanceResults();
        };
    }

    const drfRateSeg = modalEl.querySelector('#drf-rate-type-seg');
    if (drfRateSeg) {
        drfRateSeg.onclick = (ev) => {
            const btn = ev.target.closest('[data-drf-rt]');
            if (!btn) return;
            modalEl._syncDrfRateSeg?.(btn.getAttribute('data-drf-rt'));
            renderDebtRefinanceResults();
        };
    }

    [
        '#drf-months', '#drf-rate-type', '#drf-rate', '#drf-insurance',
        '#drf-amort-method', '#drf-grace', '#drf-sfc-modality', '#drf-description', '#drf-freeze-card-limit',
        '#drf-activation-source'
    ].forEach(sel => {
        const el = modalEl.querySelector(sel);
        if (!el) return;
        el.oninput = (e) => {
            if (el.classList.contains('money-input')) applyLiveDecimalFormatting(e.target);
            renderDebtRefinanceResults();
        };
        el.onchange = renderDebtRefinanceResults;
    });

    rememberSimOrigin(modalEl);
    hasUnsavedChanges = false;
    modalEl.classList.remove('hidden');
    renderDebtRefinanceResults();
};

// 1C. PUNTOS DE ENTRADA EN DRAWER, VISTAS DE DEUDA/TARJETAS Y DETALLE DE CADA OBLIGACIÓN
const syncLiabilityRestructureDetailActions = (accountId = null) => {
    const targetId = accountId || document.getElementById('reconcile-account-id')?.value || '';
    if (!targetId) return;
    const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(targetId));
    if (!acc) return;

    const featureAllowed = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('debt_restructure');
    const bal = round2(currentBalances?.[acc.id] || 0);

    // 1. Botón contextual en Detalle de Tarjeta de Crédito
    const detailRoot = document.getElementById('reconcile-account-id')?.closest('.modal') || document;
    const cardIcsBtn =
        document.getElementById('btn-detail-card-ics') ||
        Array.from(detailRoot.querySelectorAll('button')).find(b => /Alarma de Pago|\.ics\)/i.test(b.textContent || ''));
    if (cardIcsBtn) {
        let cardSlot = document.getElementById('card-restructure-action-slot');
        if (!cardSlot) {
            cardSlot = document.createElement('div');
            cardSlot.id = 'card-restructure-action-slot';
            cardSlot.style.margin = '6px 0 8px 0';
            cardIcsBtn.insertAdjacentElement('beforebegin', cardSlot);
        }
        if (acc.category === 'credit_card' && bal > 0.01 && featureAllowed) {
            cardSlot.classList.remove('hidden');
            const frozenNote = acc.isFrozenByAgreement
                ? `<div class="rst-frozen-pill">Cupo congelado por acuerdo de pago vigente</div>`
                : '';
            cardSlot.innerHTML = `
                ${frozenNote}
                <div class="rst-detail-actions-row">
                    <button type="button" id="btn-detail-card-refinance" class="mini-action-btn rst-detail-btn-primary">
                        ${renderIcon('sliders', 13)}
                        <span>Rediferir</span>
                    </button>
                    <button type="button" id="btn-detail-card-buyout" class="mini-action-btn rst-detail-btn-secondary">
                        ${renderIcon('repeat', 13)}
                        <span>Compra Cartera</span>
                    </button>
                </div>
            `;
            cardSlot.querySelector('#btn-detail-card-refinance')?.addEventListener('click', () => window.openDebtRefinanceModal(acc.id));
            cardSlot.querySelector('#btn-detail-card-buyout')?.addEventListener('click', () => window.openPortfolioBuyoutModal({ selectedIds: [acc.id] }));
        } else {
            cardSlot.innerHTML = '';
            cardSlot.classList.add('hidden');
        }
    }

    // 2. Botón contextual en Detalle de Préstamo o Cupo Rotativo
    const payDebtBtn = document.getElementById('open-pay-installment-btn');
    if (payDebtBtn) {
        const anchorEl = document.getElementById('debt-prepaid-cycle-slot') || payDebtBtn.closest('.form-row') || payDebtBtn;
        let debtSlot = document.getElementById('debt-restructure-action-slot');
        if (!debtSlot) {
            debtSlot = document.createElement('div');
            debtSlot.id = 'debt-restructure-action-slot';
            debtSlot.style.marginTop = '8px';
            anchorEl.insertAdjacentElement('afterend', debtSlot);
        }
        if (acc.category === 'debt' && bal > 0.01 && featureAllowed) {
            debtSlot.classList.remove('hidden');
            const lbl = acc.debtType === 'revolving' ? 'Rediferir cupo' : 'Refinanciar';
            debtSlot.innerHTML = `
                <div class="rst-detail-actions-row">
                    <button type="button" id="btn-detail-debt-refinance" class="mini-action-btn rst-detail-btn-primary">
                        ${renderIcon('sliders', 13)}
                        <span>${lbl}</span>
                    </button>
                    <button type="button" id="btn-detail-debt-buyout" class="mini-action-btn rst-detail-btn-secondary">
                        ${renderIcon('repeat', 13)}
                        <span>Compra Cartera</span>
                    </button>
                </div>
            `;
            debtSlot.querySelector('#btn-detail-debt-refinance')?.addEventListener('click', () => window.openDebtRefinanceModal(acc.id));
            debtSlot.querySelector('#btn-detail-debt-buyout')?.addEventListener('click', () => window.openPortfolioBuyoutModal({ selectedIds: [acc.id] }));
        } else {
            debtSlot.innerHTML = '';
            debtSlot.classList.add('hidden');
        }
    }
};

const injectPortfolioBuyoutEntryPoints = () => {
    const featureAllowed = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('debt_restructure');

    // 1. En el menú lateral > Asesores Inteligentes: Compra de Cartera + Refinanciación y Rediferido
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

    const buyoutDrawerBtn = document.getElementById('drawer-portfolio-buyout');
    if (buyoutDrawerBtn && !document.getElementById('drawer-debt-refinance')) {
        const refiBtn = document.createElement('button');
        refiBtn.type = 'button';
        refiBtn.id = 'drawer-debt-refinance';
        refiBtn.className = 'drawer-sub-item';
        refiBtn.innerHTML = `
            <span class="drawer-icon-box" style="background:rgba(168, 85, 247, 0.14); color:#a855f7;">${renderIcon('sliders', 15)}</span>
            <span>Refinanciación y Rediferido</span>
        `;
        refiBtn.addEventListener('click', () => {
            if (typeof closeSideDrawer === 'function') closeSideDrawer();
            if (typeof attemptCloseModals === 'function' && attemptCloseModals()) {
                window.openDebtRefinanceModal();
            }
        });
        buyoutDrawerBtn.insertAdjacentElement('afterend', refiBtn);
    }

    document.getElementById('drawer-debt-refinance')?.classList.toggle('hidden', !featureAllowed);
    document.getElementById('drawer-portfolio-buyout')?.classList.toggle('hidden', !featureAllowed);

    // 2. Barra dual debajo de la tarjeta Hero de Deuda Vigente (Préstamos)
    const plannerBtn = document.getElementById('open-debt-planner-btn');
    if (plannerBtn) {
        let dualBar = document.getElementById('debts-restructure-quick-bar');
        const legacyBtn = document.getElementById('open-portfolio-buyout-from-debts');
        if (legacyBtn) legacyBtn.remove();

        if (!dualBar) {
            dualBar = document.createElement('div');
            dualBar.id = 'debts-restructure-quick-bar';
            dualBar.className = 'rst-quick-dual-bar';
            dualBar.innerHTML = `
                <button type="button" id="btn-debts-open-refinance" class="btn btn-secondary rst-quick-dual-btn">
                    ${renderIcon('sliders', 14)}<span>Refinanciar</span>
                </button>
                <button type="button" id="btn-debts-open-buyout" class="btn btn-secondary rst-quick-dual-btn">
                    ${renderIcon('repeat', 14)}<span>Compra de Cartera</span>
                </button>
            `;
            const summaryBox = plannerBtn.closest('.lumen-hero-card, .budget-summary-box, .reconcile-box, .glass-sub-box') || plannerBtn.parentElement;
            if (summaryBox && summaryBox !== plannerBtn) {
                summaryBox.insertAdjacentElement('afterend', dualBar);
            } else {
                plannerBtn.insertAdjacentElement('afterend', dualBar);
            }
            dualBar.querySelector('#btn-debts-open-refinance')?.addEventListener('click', () => window.openDebtRefinanceModal());
            dualBar.querySelector('#btn-debts-open-buyout')?.addEventListener('click', () => window.openPortfolioBuyoutModal());
        }
        dualBar.classList.toggle('hidden', !featureAllowed);
    }

    // 3. Acceso rápido también en el modal general de Tarjetas de Crédito (#cards-modal)
    const cardsList = document.getElementById('cards-breakdown-list');
    if (cardsList) {
        let cardsBar = document.getElementById('cards-restructure-quick-bar');
        if (!cardsBar) {
            cardsBar = document.createElement('div');
            cardsBar.id = 'cards-restructure-quick-bar';
            cardsBar.className = 'rst-quick-dual-bar';
            cardsBar.innerHTML = `
                <button type="button" id="btn-cards-open-refinance" class="btn btn-secondary rst-quick-dual-btn">
                    ${renderIcon('sliders', 14)}<span>Rediferir Tarjeta</span>
                </button>
                <button type="button" id="btn-cards-open-buyout" class="btn btn-secondary rst-quick-dual-btn">
                    ${renderIcon('repeat', 14)}<span>Compra de Cartera</span>
                </button>
            `;
            cardsList.insertAdjacentElement('beforebegin', cardsBar);
            cardsBar.querySelector('#btn-cards-open-refinance')?.addEventListener('click', () => window.openDebtRefinanceModal());
            cardsBar.querySelector('#btn-cards-open-buyout')?.addEventListener('click', () => window.openPortfolioBuyoutModal({ destinationType: 'credit_card' }));
        }
        cardsBar.classList.toggle('hidden', !featureAllowed);
    }
};

const _bindAccountDetailRestructureHook = () => {
    const curFn = window.openAccountDetail;
    if (typeof curFn === 'function' && !curFn._restructureDetailWrapped) {
        const wrapped = function (accountId, originType = 'home') {
            const res = curFn.call(this, accountId, originType);
            syncLiabilityRestructureDetailActions(accountId);
            return res;
        };
        wrapped._restructureDetailWrapped = true;
        window.openAccountDetail = wrapped;
    }
};

injectPortfolioBuyoutEntryPoints();
_bindAccountDetailRestructureHook();
_bindSfcTibcParamsEvents();
window.renderSfcTibcParamsUI?.();
setTimeout(() => {
    injectPortfolioBuyoutEntryPoints();
    _bindAccountDetailRestructureHook();
    _bindSfcTibcParamsEvents();
    window.renderSfcTibcParamsUI?.();
}, 350);
const _dismissLumiBeforeAdvisorFlow = () => {
    window.LumenAppCdtLumi?.cancelPendingLumiReply?.(false);
    document.getElementById('lumen-assistant-modal')?.classList.add('hidden');
};

window.openDebtRefinanceFlow = (presetAccountId = null, presetMonths = null, presetRate = null) => {
    _dismissLumiBeforeAdvisorFlow();
    if (typeof closeSideDrawer === 'function') closeSideDrawer();
    if (typeof attemptCloseModals === 'function' && !attemptCloseModals()) return;
    if (typeof window.openDebtRefinanceModal === 'function') {
        window.openDebtRefinanceModal(presetAccountId || null);
        const modalEl = document.getElementById('debt-refinance-modal');
        if (modalEl && (presetMonths || presetRate !== null)) {
            const mInp = modalEl.querySelector('#drf-months');
            const rInp = modalEl.querySelector('#drf-rate');
            if (mInp && Number(presetMonths) > 0) mInp.value = String(Math.round(Number(presetMonths)));
            if (rInp && presetRate !== null && String(presetRate).trim() !== '') rInp.value = String(presetRate).replace('.', ',');
            mInp?.dispatchEvent(new Event('input'));
        }
    }
};

window.openPortfolioBuyoutFlow = (presetMonths = null, presetRate = null, presetDestType = null) => {
    _dismissLumiBeforeAdvisorFlow();
    if (typeof closeSideDrawer === 'function') closeSideDrawer();
    if (typeof attemptCloseModals === 'function' && !attemptCloseModals()) return;
    if (typeof window.openPortfolioBuyoutModal === 'function') {
        const cfg = presetDestType === 'credit_card' ? { destinationType: 'credit_card' } : null;
        window.openPortfolioBuyoutModal(cfg);
        const modalEl = document.getElementById('portfolio-buyout-modal');
        if (modalEl && (presetMonths || presetRate !== null)) {
            const mInp = modalEl.querySelector('#pbo-months');
            const rInp = modalEl.querySelector('#pbo-rate');
            if (mInp && Number(presetMonths) > 0) mInp.value = String(Math.round(Number(presetMonths)));
            if (rInp && presetRate !== null && String(presetRate).trim() !== '') rInp.value = String(presetRate).replace('.', ',');
            mInp?.dispatchEvent(new Event('input'));
        }
    }
};

window.openCreditCompareFlow = () => {
    _dismissLumiBeforeAdvisorFlow();
    if (typeof closeSideDrawer === 'function') closeSideDrawer();
    if (typeof attemptCloseModals === 'function' && !attemptCloseModals()) return;
    window.openCreditCompareModal?.();
};

window.openSavingsCalcFlow = () => {
    _dismissLumiBeforeAdvisorFlow();
    if (typeof closeSideDrawer === 'function') closeSideDrawer();
    if (typeof attemptCloseModals === 'function' && !attemptCloseModals()) return;
    if (typeof openSavingsSection === 'function') openSavingsSection('simulator');
};

window.addEventListener('lumen:mode-changed', () => {
    injectPortfolioBuyoutEntryPoints();
    syncLiabilityRestructureDetailActions();
});

window.addEventListener('lumen:vault-locked', () => {
    ['portfolio-buyout-modal', 'debt-refinance-modal'].forEach(mid => {
        document.getElementById(mid)?.classList.add('hidden');
    });
    [
        'pbo-debts-checklist', 'pbo-selection-summary', 'pbo-results-slot', 'pbo-card-limit-feedback',
        'drf-items-checklist', 'drf-multi-checklist', 'drf-selection-summary', 'drf-results-slot', 'drf-principal-delta-note'
    ].forEach(sid => {
        const el = document.getElementById(sid);
        if (el) el.innerHTML = '';
    });
    [
        'pbo-rate', 'pbo-insurance', 'pbo-fee', 'pbo-custom-amount', 'pbo-new-loan-name', 'pbo-new-card-name', 'pbo-new-card-limit',
        'drf-agreed-principal', 'drf-activation-pay', 'drf-rate', 'drf-insurance', 'drf-description', 'drf-multi-new-name',
        'sfc-ibc-consumo', 'sfc-ibc-bajo-monto', 'sfc-ibc-prod-mayor', 'sfc-valid-to'
    ].forEach(iid => {
        const inp = document.getElementById(iid);
        if (inp) inp.value = '';
    });
    ['pbo-rate-live-hint', 'drf-rate-live-hint', 'csim-rate-live-hint', 'ccmp-a-rate-live-hint', 'ccmp-b-rate-live-hint', 'sfc-extra-modalities-box'].forEach(hid => {
        const el = document.getElementById(hid);
        if (el) { el.innerHTML = ''; el.classList.add('hidden'); }
    });
});

// ==========================================
// MÓDULO 11: GENERADORES DE REPORTES EJECUTIVOS PDF
// ==========================================
const basePrintStyles = `
/* FIX PDF R4 */
    @page { margin: 11mm 11mm; }
@media print {
html, body {
        width: auto !important;
        min-width: 0 !important;
        background: #FFFFFF !important;
        color: #0B0F19 !important;
        margin: 0 !important;
        padding: 0 !important;
        -webkit-text-size-adjust: 100% !important;
        text-size-adjust: 100% !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
    }
    #print-report-container {
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        padding: 0 !important;
        margin: 0 !important;
        box-sizing: border-box !important;
        font-family: 'Montserrat', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
        font-size: 8.2pt !important;
        line-height: 1.3 !important;
        color: #0B0F19 !important;
        font-variant-numeric: tabular-nums lining-nums !important;
    }
    .print-header {
        display: table !important;
        width: 100% !important;
        table-layout: fixed !important;
        border-bottom: 2px solid #0B0F19 !important;
        padding-bottom: 9px !important;
        margin-bottom: 12px !important;
        break-inside: avoid !important;
        page-break-inside: avoid !important;
    }
    .print-header > div:first-child {
        display: table-cell !important;
        width: 60% !important;
        vertical-align: middle !important;
        padding-right: 10px !important;
        box-sizing: border-box !important;
    }
    .print-header > .print-meta {
        display: table-cell !important;
        width: 40% !important;
        vertical-align: middle !important;
        text-align: right !important;
        font-size: 7.8pt !important;
        line-height: 1.35 !important;
        color: #334155 !important;
        box-sizing: border-box !important;
    }
    .print-header h1 { margin: 0 !important; font-size: 18pt !important; font-weight: 800 !important; color: #0B0F19 !important; }
    .print-header p { margin: 0 0 2px 0 !important; font-size: 7.8pt !important; color: #334155 !important; }
    .print-kpi-grid {
        display: table !important;
        width: calc(100% + 10px) !important;
        table-layout: fixed !important;
        border-collapse: separate !important;
        border-spacing: 5px 0 !important;
        margin: 0 -5px 13px -5px !important;
        break-inside: avoid !important;
        page-break-inside: avoid !important;
    }
    .print-kpi-box {
        display: table-cell !important;
        width: 25% !important;
        vertical-align: top !important;
        padding: 7px 6px !important;
        background: #F8FAFC !important;
        border: 1px solid #CBD5E1 !important;
        border-radius: 7px !important;
        box-sizing: border-box !important;
    }
    .print-kpi-box small {
        display: block !important;
        font-size: 6.1pt !important;
        line-height: 1.2 !important;
        color: #475569 !important;
        text-transform: uppercase !important;
        font-weight: 700 !important;
        letter-spacing: 0.2px !important;
        margin-bottom: 3px !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
    }
    .print-kpi-box strong {
        display: block !important;
        font-size: 8.6pt !important;
        line-height: 1.2 !important;
        font-weight: 800 !important;
        color: #0F172A !important;
        white-space: nowrap !important;
    }
    .print-section { margin-bottom: 14px !important; }
    .print-section-title {
        font-size: 9pt !important;
        font-weight: 800 !important;
        border-bottom: 1px solid #0B0F19 !important;
        padding-bottom: 3px !important;
        margin-bottom: 7px !important;
        text-transform: uppercase !important;
        letter-spacing: 0.35px !important;
        color: #0F172A !important;
        break-after: avoid !important;
        page-break-after: avoid !important;
    }
    .print-table {
        width: 100% !important;
        table-layout: fixed !important;
        border-collapse: separate !important; border-spacing: 0 !important;
        font-size: 7.8pt !important;
        line-height: 1.26 !important;
        margin-bottom: 12px !important;
    }
    .print-table thead { display: table-row-group !important; }
    .print-table tr { break-inside: avoid !important; page-break-inside: avoid !important; }
    .print-table th {
        background: #0F172A !important;
        color: #FFFFFF !important;
        padding: 5px 6px !important;
        text-align: left;
        font-weight: 700 !important;
        font-size: 6.6pt !important;
        text-transform: uppercase !important;
        letter-spacing: 0.25px !important;
        box-sizing: border-box !important;
    }
    .print-table td {
        padding: 4.5px 6px !important;
        border-bottom: 1px solid #E2E8F0 !important;
        color: #1E293B !important;
        vertical-align: top !important;
        overflow-wrap: break-word !important;
        word-wrap: break-word !important;
        box-sizing: border-box !important;
    }
    .print-table tr:nth-child(even) td { background-color: #F8FAFC !important; }
    .print-table-accounts { font-size: 8pt !important; }
    .print-table-accounts th:nth-child(1), .print-table-accounts td:nth-child(1) { width: 48% !important; }
    .print-table-accounts th:nth-child(2), .print-table-accounts td:nth-child(2) { width: 24% !important; }
    .print-table-accounts th:nth-child(3), .print-table-accounts td:nth-child(3) { width: 28% !important; text-align: right !important; white-space: nowrap !important; }
    .print-table-txs { font-size: 7.2pt !important; }
    .print-table-txs th, .print-table-txs td { padding: 3.8px 5px !important; }
    .print-table-txs th:nth-child(1), .print-table-txs td:nth-child(1) { width: 11% !important; white-space: nowrap !important; }
    .print-table-txs th:nth-child(2), .print-table-txs td:nth-child(2) { width: 32% !important; word-break: break-word !important; }
    .print-table-txs th:nth-child(3), .print-table-txs td:nth-child(3) { width: 18% !important; }
    .print-table-txs th:nth-child(4), .print-table-txs td:nth-child(4) { width: 21% !important; }
    .print-table-txs th:nth-child(5), .print-table-txs td:nth-child(5) { width: 18% !important; text-align: right !important; white-space: nowrap !important; }
    .print-text-right { text-align: right !important; white-space: nowrap !important; }
    .print-text-center { text-align: center !important; }
    .print-positive, .print-table td.print-positive, .print-kpi-box strong.print-positive { color: #047857 !important; font-weight: 700 !important; }
    .print-negative, .print-table td.print-negative, .print-kpi-box strong.print-negative { color: #B91C1C !important; font-weight: 700 !important; }
    .print-kpi-box strong.print-positive, .print-kpi-box strong.print-negative { font-weight: 800 !important; }
    .print-footer {
        text-align: center !important;
        font-size: 7pt !important;
        color: #64748B !important;
        margin-top: 18px !important;
        border-top: 1px solid #CBD5E1 !important;
        padding-top: 8px !important;
        break-inside: avoid !important;
    }

 /* FIX PDF R3 */
 #print-report-container,
 .print-section,
 .print-table,
 .print-table tbody,
 .print-table tr {
     overflow: visible !important;
 }
 .print-table {
     border-collapse: separate !important;
     border-spacing: 0 !important;
 }
 .print-table thead {
     display: table-row-group !important;
     break-inside: avoid !important;
     page-break-inside: avoid !important;
 }
 .print-table th,
 .print-table td {
     background-clip: padding-box !important;
 }
 .print-table tbody tr:last-child td {
     border-bottom: 1.5px solid #0F172A !important;
 }
}

/* FIX PDF R5 */
@media print {
 .print-kpi-grid {
     width: 100% !important;
     margin: 0 0 13px 0 !important;
     border-spacing: 4px 0 !important;
 }
 .print-header > .print-meta {
     padding-right: 2px !important;
     overflow-wrap: break-word !important;
 }
 @supports not (-webkit-touch-callout: none) {
     #print-report-container {
         padding: 5mm 7mm !important;
         box-sizing: border-box !important;
     }
 }
}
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

['btn-generate-pdf-report', 'btn-print-liquidation-report'].forEach(btnId => {
    document.getElementById(btnId)?.addEventListener('click', preparePrivacyModeForPdf, true);
});
window._lumenPreparePrivacyForPdf = preparePrivacyModeForPdf;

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
        <div class="print-footer">Documento informativo generado localmente sin conexión a servidores. Lumen (Función IF).</div>`;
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
    const rawPeriodTitle = formatMonthName(viewDate);
    const periodTitle = String(rawPeriodTitle || '').trim().replace(/^./, c => c.toUpperCase());
    const fmtPdfShortDate = (tx) => {
        try {
            if (typeof getTxEffectiveDateObj === 'function') {
                const d = getTxEffectiveDateObj(tx, currentDate);
                if (d instanceof Date && !Number.isNaN(d.getTime())) {
                    const ms = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
                    return `${String(d.getDate()).padStart(2, '0')} ${ms[d.getMonth()]}`;
                }
            }
        } catch (_) {}
        const raw = String(tx?.date || '').split(',')[0].replace(/\./g, '').replace(/\s+de\s+/i, ' ').trim();
        return raw || '-';
    };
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
                <td>${esc(fmtPdfShortDate(t))}</td>
                <td>${esc(stripLeadingEmoji(t.description))}${tagsStr}</td>
                <td>${catStr}</td>
                <td>${accStr}</td>
                <td class="print-text-right ${cls}">${sign}${formatMoney(t.amount)}</td>
            </tr>`;
        }).join('');

    printBox.innerHTML = `
        <style>${basePrintStyles}</style>
        <div class="print-header">
            <div>
                <div style="display:inline-flex; align-items:center; gap:8px; margin-bottom:4px;">
                    <svg width="32" height="32" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0; display:block;" aria-hidden="true">
                        <defs>
                            <linearGradient id="lumenPdfExecGrad" gradientUnits="userSpaceOnUse" x1="28" y1="16" x2="82" y2="84">
                                <stop offset="0%" stop-color="#00C49F"/>
                                <stop offset="50%" stop-color="#0033AA"/>
                                <stop offset="100%" stop-color="#00C49F"/>
                            </linearGradient>
                        </defs>
                        <path d="M 48 74 L 48 24 A 10 10 0 0 0 28 24 L 28 54 A 12 12 0 0 0 40 66 L 76 66 A 10 10 0 0 1 76 86 L 60 86 A 12 12 0 0 1 48 74 Z" stroke="url(#lumenPdfExecGrad)" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                    <strong style="font-family:'Montserrat',sans-serif; font-size:21pt; font-weight:800; letter-spacing:-0.8px; color:#0B0F19; line-height:1;">Lumen</strong>
                </div>
                <div style="font-family:'Montserrat',sans-serif; font-size:8.2pt; font-weight:800; letter-spacing:0.35px; color:#0f172a; text-transform:uppercase;">
                    ESTADO DE CUENTA MENSUAL <small style="font-size:7.6pt; font-weight:600; color:#64748b; text-transform:none; letter-spacing:0;">· por Función IF</small>
                </div>
            </div>
            <div class="print-meta">
                <p>Titular: <strong>${esc(userName)}</strong></p>
                <p>Periodo: <strong>${esc(periodTitle)}</strong></p>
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
            <table class="print-table print-table-accounts">
                <thead><tr><th>Cuenta / Producto</th><th>Tipo</th><th class="print-text-right">Saldo al Corte</th></tr></thead>
                <tbody>${accountsRows || '<tr><td colspan="3" class="print-text-center">Sin saldos registrados.</td></tr>'}</tbody>
            </table>
        </div>

        <div class="print-section">
            <div class="print-section-title">Detalle de Movimientos (${monthTxs.length})</div>
            <table class="print-table print-table-txs">
                <thead><tr><th>Fecha</th><th>Descripción</th><th>Categoría</th><th>Cuenta</th><th class="print-text-right">Monto</th></tr></thead>
                <tbody>${txRows}</tbody>
            </table>
        </div>

        <div class="print-footer">
            Documento informativo generado localmente sin conexión a servidores. Lumen (Función IF).
        </div>
    `;

    invokeSafeWindowPrint();
};

document.getElementById('btn-print-pdf-report')?.addEventListener('click', () => {
    if (typeof window.openExecutivePdfPreviewModal === 'function') {
        window.openExecutivePdfPreviewModal();
    } else {
        window._lumenPreparePrivacyForPdf?.();
        generateExecutivePdfReport();
    }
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
    if (typeof injectPortfolioBuyoutEntryPoints === 'function') {
        injectPortfolioBuyoutEntryPoints();
    }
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
            const simIds = new Set(['card-advisor-modal', 'smart-purchase-modal', 'credit-simulator-modal', 'credit-compare-modal', 'portfolio-buyout-modal', 'debt-refinance-modal']);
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

    let splitSuggestionHtml = '';
    if (amt > 0 && cards.every(c => !c.hasEnoughCredit)) {
        const availSorted = cards.filter(c => c.available > 0).sort((a, b) => b.available - a.available);
        if (availSorted.length >= 2) {
            const sumTwo = round2(availSorted[0].available + availSorted[1].available);
            if (sumTwo >= amt) {
                const part1 = availSorted[0].available;
                const part2 = Math.max(0, round2(amt - part1));
                splitSuggestionHtml = `
                    <div class="rst-alert-box is-info" style="margin-bottom:4px;">
                        <strong style="display:block; font-size:0.75rem; color:var(--text-main); margin-bottom:2px;">Sugerencia: dividir el pago en 2 tarjetas</strong>
                        <span>Ningún plástico cubre solo <b>${formatMoney(amt)}</b>, pero combinando <b>${esc(availSorted[0].name)}</b> (${formatCompact(part1)}) + <b>${esc(availSorted[1].name)}</b> (${formatCompact(part2)}) cubres la compra sin sobrecupo.</span>
                    </div>
                `;
            }
        }
    }

    listEl.innerHTML = splitSuggestionHtml + cards.map((c, idx) => {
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
                ${c.limit > 0 && c.hasEnoughCredit ? (() => {
                    const utilVal = Math.min(999, Math.max(0, round2(c.newUtilPct || 0)));
                    const utilCls = utilVal >= 85 ? 'is-danger' : (utilVal >= 70 ? 'is-warn' : (utilVal <= 30 ? 'is-good' : 'is-neutral'));
                    const utilLbl = utilVal >= 85
                        ? `Uso crítico de cupo (${String(utilVal).replace('.', ',')}% — puede presionar tu perfil crediticio)`
                        : (utilVal >= 70
                            ? `Uso alto de cupo (${String(utilVal).replace('.', ',')}% — por encima del 70%)`
                            : (utilVal <= 30
                                ? `Uso saludable de cupo (${String(utilVal).replace('.', '%').replace('%', ',')}%)`
                                : `Uso proyectado del cupo: ${String(utilVal).replace('.', ',')}%`));
                    const cleanLbl = utilVal <= 30 ? `Uso saludable del cupo (${String(utilVal).replace('.', ',')}%)` : utilLbl;
                    return `<div class="card-util-meter ${utilCls}"><span>${cleanLbl}</span></div>`;
                })() : ''}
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
                            <span>• <strong style="color:var(--text-main);">Simular monto:</strong> ingresa el capital, plazo y tasa reales que estás cotizando para conocer tu cuota fija y tabla de amortización.</span>
                            <span>• <strong style="color:var(--text-main);">Calcular cupo máximo:</strong> ingresa el plazo y la tasa que te ofrece el banco para saber cuánto capital máximo puedes asumir sin superar tu capacidad saludable.</span>
                            <span>• <strong style="color:var(--text-main);">Conversión Colombia:</strong> si ingresas tasa Efectiva Anual (% E.A.), se convierte automáticamente a tasa mensual (% M.V.).</span>
                        </div>
                    </details>

                    <div class="sim-controls-block">
                        <div class="form-group" style="margin-bottom:10px;">
                            <div id="csim-mode-seg" class="segmented-control rst-seg-2col" role="radiogroup" aria-label="Modo del simulador">
                                <button type="button" class="segmented-btn active" data-csim-mode="amount">${renderIcon('calculator', 13)}<span>Simular monto</span></button>
                                <button type="button" class="segmented-btn" data-csim-mode="max">${renderIcon('trending-up', 13)}<span>Cupo máximo</span></button>
                            </div>
                            <input type="hidden" id="csim-mode" value="amount">
                        </div>

                        <div id="csim-amount-group" class="form-group">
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
                                <input type="text" id="csim-rate" inputmode="decimal" placeholder="Ej. 18,5">
                            </div>
                            <div class="form-group">
                                <label for="csim-insurance">Seguro mensual ($)</label>
                                <input type="text" id="csim-insurance" class="money-input" inputmode="decimal" placeholder="0,00">
                            </div>
                        </div>
                        <div id="csim-rate-live-hint" class="sfc-rate-live-wrap hidden"></div>
                        <div class="form-group" style="margin-bottom:8px;">
                            <label for="csim-sfc-modality">Modalidad crédito (Referencia SFC opcional)</label>
                            <select id="csim-sfc-modality" class="rst-native-select">${_buildSfcModalityOptionsHtml('consumo_ordinario')}</select>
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

        const syncCsimModeSeg = (val) => {
            const next = val === 'max' ? 'max' : 'amount';
            const inp = modalEl.querySelector('#csim-mode');
            if (inp) inp.value = next;
            modalEl.querySelectorAll('#csim-mode-seg [data-csim-mode]').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-csim-mode') === next);
            });
            modalEl.querySelector('#csim-amount-group')?.classList.toggle('hidden', next === 'max');
        };

        modalEl._syncCsimRateSeg = syncCsimRateSeg;
        modalEl._syncCsimModeSeg = syncCsimModeSeg;

        modalEl.addEventListener('click', (e) => { if (e.target === modalEl) modalEl.classList.add('hidden'); });
        modalEl.querySelector('.btn-close-modal')?.addEventListener('click', () => modalEl.classList.add('hidden'));
        modalEl.querySelector('.sim-back-btn')?.addEventListener('click', (e) => { e.stopPropagation(); handleSimBack(modalEl); });

        modalEl.querySelector('#csim-mode-seg')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-csim-mode]');
            if (!btn) return;
            syncCsimModeSeg(btn.getAttribute('data-csim-mode'));
            renderCreditSimulatorResults();
        });

        modalEl.querySelector('#csim-rate-type-seg')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-csim-rt]');
            if (!btn) return;
            syncCsimRateSeg(btn.getAttribute('data-csim-rt'));
            renderCreditSimulatorResults();
        });

        ['#csim-amount', '#csim-months', '#csim-rate-type', '#csim-rate', '#csim-insurance', '#csim-extra', '#csim-sfc-modality'].forEach(sel => {
            const el = modalEl.querySelector(sel);
            el?.addEventListener('input', renderCreditSimulatorResults);
            el?.addEventListener('change', renderCreditSimulatorResults);
        });
    }

    ['#csim-amount', '#csim-months', '#csim-rate', '#csim-insurance', '#csim-extra'].forEach(sel => {
        const el = modalEl.querySelector(sel);
        if (el) el.value = '';
    });
    modalEl._syncCsimModeSeg?.('amount');
    modalEl._syncCsimRateSeg?.('annual');
    if (modalEl.querySelector('#csim-sfc-modality')) modalEl.querySelector('#csim-sfc-modality').value = 'consumo_ordinario';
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
                            <div class="form-group" style="margin-bottom:8px;">
                                <label for="ccmp-a-load-debt">Cargar una deuda mía en Entidad A (opcional)</label>
                                <select id="ccmp-a-load-debt" class="rst-native-select">
                                    <option value="">Ingreso manual</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="ccmp-a-name">Nombre entidad A</label>
                                <input type="text" id="ccmp-a-name" placeholder="Entidad A" style="font-weight:700;">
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
                            <div id="ccmp-a-rate-live-hint" class="sfc-rate-live-wrap hidden"></div>
                            <div class="form-row" style="gap:10px;">
                                <div class="form-group">
                                    <label for="ccmp-a-fee">Estudio / Comisión ($)</label>
                                    <input type="text" id="ccmp-a-fee" class="money-input" inputmode="decimal" placeholder="0,00">
                                </div>
                                <div class="form-group">
                                    <label for="ccmp-a-amort">Sistema de cuota</label>
                                    <select id="ccmp-a-amort" class="rst-native-select">
                                        <option value="french" selected>Cuota fija (Francés)</option>
                                        <option value="german">Abono fijo (Alemán)</option>
                                    </select>
                                </div>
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
                            <div id="ccmp-b-rate-live-hint" class="sfc-rate-live-wrap hidden"></div>
                            <div class="form-row" style="gap:10px;">
                                <div class="form-group">
                                    <label for="ccmp-b-fee">Estudio / Comisión ($)</label>
                                    <input type="text" id="ccmp-b-fee" class="money-input" inputmode="decimal" placeholder="0,00">
                                </div>
                                <div class="form-group">
                                    <label for="ccmp-b-amort">Sistema de cuota</label>
                                    <select id="ccmp-b-amort" class="rst-native-select">
                                        <option value="french" selected>Cuota fija (Francés)</option>
                                        <option value="german">Abono fijo (Alemán)</option>
                                    </select>
                                </div>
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
            const aReady = Boolean((modalEl.querySelector('#ccmp-a-months')?.value || '').trim() && (modalEl.querySelector('#ccmp-a-rate')?.value || '').trim());
            const bReady = Boolean((modalEl.querySelector('#ccmp-b-months')?.value || '').trim() && (modalEl.querySelector('#ccmp-b-rate')?.value || '').trim());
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

        ['#ccmp-amount', '#ccmp-a-name', '#ccmp-a-months', '#ccmp-a-rate-type', '#ccmp-a-rate', '#ccmp-a-ins', '#ccmp-a-fee', '#ccmp-a-amort', '#ccmp-b-name', '#ccmp-b-months', '#ccmp-b-rate-type', '#ccmp-b-rate', '#ccmp-b-ins', '#ccmp-b-fee', '#ccmp-b-amort'].forEach(sel => {
            const el = modalEl.querySelector(sel);
            const onUpd = () => { syncCompareTabLabels(); renderCreditCompareResults(); };
            el?.addEventListener('input', onUpd);
            el?.addEventListener('change', onUpd);
        });
    }

    ['#ccmp-amount', '#ccmp-a-name', '#ccmp-a-months', '#ccmp-a-rate', '#ccmp-a-ins', '#ccmp-a-fee', '#ccmp-b-name', '#ccmp-b-months', '#ccmp-b-rate', '#ccmp-b-ins', '#ccmp-b-fee'].forEach(sel => {
        const el = modalEl.querySelector(sel);
        if (el) el.value = '';
    });
    if (modalEl.querySelector('#ccmp-a-amort')) modalEl.querySelector('#ccmp-a-amort').value = 'french';
    if (modalEl.querySelector('#ccmp-b-amort')) modalEl.querySelector('#ccmp-b-amort').value = 'french';
    const loadDebtSel = modalEl.querySelector('#ccmp-a-load-debt');
    if (loadDebtSel && typeof getRefinanceEligibleDebts === 'function') {
        const escC = window.escapeHtml || ((s) => String(s ?? ''));
        const escCA = window.escapeAttr || escC;
        const myDebts = getRefinanceEligibleDebts();
        loadDebtSel.innerHTML = `<option value="">Ingreso manual</option>` + myDebts.map(d =>
            `<option value="${escCA(d.id)}">${escC(d.name)} · ${formatCompact(d.balance)} (${String(d.eaRate).replace('.', ',')}% E.A.)</option>`
        ).join('');
        loadDebtSel.value = '';
        loadDebtSel.onchange = () => {
            const chosenId = loadDebtSel.value;
            if (!chosenId) return;
            const d = myDebts.find(x => String(x.id) === String(chosenId));
            if (!d) return;
            const brk = typeof getRestructureSourceBreakdown === 'function' ? getRestructureSourceBreakdown(d.id) : null;
            const amtEl = modalEl.querySelector('#ccmp-amount');
            if (amtEl) amtEl.value = formatNumberInput(d.balance);
            const nameEl = modalEl.querySelector('#ccmp-a-name');
            if (nameEl) nameEl.value = `${d.name} (Actual)`;
            const mEl = modalEl.querySelector('#ccmp-a-months');
            if (mEl) mEl.value = String(Math.max(1, d.estMonths || 12));
            modalEl._syncCompareRateSeg?.('a', 'annual');
            const rEl = modalEl.querySelector('#ccmp-a-rate');
            if (rEl) rEl.value = String(d.eaRate || 0).replace('.', ',');
            const insEl = modalEl.querySelector('#ccmp-a-ins');
            if (insEl) insEl.value = brk?.insuranceMonthly > 0 ? formatNumberInput(brk.insuranceMonthly) : '';
            const amEl = modalEl.querySelector('#ccmp-a-amort');
            if (amEl) amEl.value = brk?.amortMethod === 'german' ? 'german' : 'french';
            modalEl._syncCompareTabLabels?.();
            renderCreditCompareResults();
        };
    }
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
        box.innerHTML = `<div class="pe-callout is-warn">Falta actualizar <b>js/creditos.js</b> con <code>simulateCreditLoan</code>.</div>`;
        return;
    }

    const mode = document.getElementById('csim-mode')?.value || 'amount';
    const rawMonthsText = String(document.getElementById('csim-months')?.value || '').trim();
    const parsedMonths = parseInt(rawMonthsText, 10);
    const hasValidMonths = rawMonthsText !== '' && Number.isFinite(parsedMonths) && parsedMonths >= 1;
    const rawRateText = String(document.getElementById('csim-rate')?.value || '').trim().replace(',', '.');
    const hasValidRate = rawRateText !== '' && Number.isFinite(parseFloat(rawRateText)) && parseFloat(rawRateText) >= 0;

    const rateType = document.getElementById('csim-rate-type')?.value || 'annual';
    const csimModality = document.getElementById('csim-sfc-modality')?.value || 'consumo_ordinario';
    renderRateUsuryLiveHint(document.getElementById('csim-rate-live-hint'), rawRateText, rateType, csimModality, renderCreditSimulatorResults);
    const monthlyInsurance = parseMoneyInput(document.getElementById('csim-insurance')?.value);
    const extraMonthly = parseMoneyInput(document.getElementById('csim-extra')?.value);

    let principal = parseMoneyInput(document.getElementById('csim-amount')?.value);

    if (mode === 'max') {
        if (!hasValidMonths || !hasValidRate) {
            box.innerHTML = `
                <div class="sim-empty-state">
                    <span class="sim-empty-icon">${renderIcon('trending-up', 18)}</span>
                    <strong>Calcula tu cupo máximo saludable</strong>
                    <small>Ingresa el <b>plazo en meses</b> y la <b>tasa de interés</b> ofrecida por tu entidad para despejar cuánto capital máximo puedes solicitar sin comprometer tu flujo libre.</small>
                </div>
            `;
            return;
        }
        const periodsProbe = Math.min(360, parsedMonths);
        const rateProbe = Math.max(0, Math.min(150, parseFloat(rawRateText) || 0));
        const probe = simulateCreditLoan({
            principal: 1000000,
            periods: periodsProbe,
            rate: rateProbe,
            rateType,
            monthlyInsurance,
            extraMonthly: 0
        });
        if ((probe.cap?.baseIncome || 0) <= 0) {
            box.innerHTML = `
                <div class="pe-callout is-warn">
                    <div>
                        <strong style="display:block; font-size:0.8125rem; color:var(--text-main); margin-bottom:2px;">Falta configurar tus ingresos mensuales</strong>
                        <span style="font-size:0.7188rem; color:var(--text-muted);">Registra tu salario o ingresos base para que Lumen pueda calcular tu cupo de endeudamiento saludable.</span>
                    </div>
                </div>
            `;
            return;
        }
        if ((probe.maxAffordablePrincipal || 0) <= 0) {
            box.innerHTML = `
                <div class="pe-callout is-danger">
                    <div>
                        <strong style="display:block; font-size:0.8125rem; color:var(--text-main); margin-bottom:2px;">Sin margen saludable para nueva deuda</strong>
                        <span style="font-size:0.7188rem; color:var(--text-muted);">Tus cuotas actuales ya ocupan tu tope saludable de endeudamiento (${String(probe.cap?.usedPct || 0).replace('.', ',')}% de tu ingreso).</span>
                    </div>
                </div>
            `;
            return;
        }
        principal = probe.maxAffordablePrincipal;
    } else {
        if (principal <= 0 || !hasValidMonths || !hasValidRate) {
            box.innerHTML = `
                <div class="sim-empty-state">
                    <span class="sim-empty-icon">${renderIcon('scale', 18)}</span>
                    <strong>Tu simulación aparecerá aquí</strong>
                    <small>Ingresa el <b>monto a solicitar</b>, el <b>plazo en meses</b> y la <b>tasa de interés</b> para proyectar tu cuota y validar capacidad.</small>
                </div>
            `;
            return;
        }
    }

    const periods = Math.min(360, parsedMonths);
    const rate = Math.max(0, Math.min(150, parseFloat(rawRateText) || 0));
    const res = simulateCreditLoan({ principal, periods, rate, rateType, monthlyInsurance, extraMonthly });

    const viabilityTone = (res.viability === 'good' || res.viability === 'safe' || res.viability === 'ok')
        ? 'is-good'
        : ((res.viability === 'bad' || res.viability === 'danger') ? 'is-danger' : 'is-warn');

    const maxModeHeaderHtml = mode === 'max' ? `
        <div class="rst-alert-box is-info" style="display:flex; flex-direction:row; align-items:center; justify-content:space-between; gap:10px;">
            <div>
                <small style="display:block; font-size:0.6562rem; color:var(--text-muted); font-weight:700;">Cupo máximo saludable estimado</small>
                <strong class="privacy-sensitive" style="font-size:0.9375rem; color:var(--text-main);">${formatMoney(res.principal)}</strong>
            </div>
            <button type="button" id="btn-csim-adopt-max" class="mini-action-btn" style="font-size:0.6875rem; font-weight:800; color:var(--accent); flex-shrink:0;">Editar monto</button>
        </div>
    ` : '';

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
        ${maxModeHeaderHtml}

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
                    <span class="sim-metric-lbl">${mode === 'max' ? 'Cupo máximo calculado' : 'Monto solicitado'}</span>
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
        <div class="lumen-notice is-compact" role="note"><svg class="lumen-notice-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg><div><b>Aviso referencial:</b> Simulación matemática basada únicamente en los montos, tasas e ingresos ingresados manual y voluntariamente en Lumen. No constituye aprobación ni reemplaza el plan oficial de pagos de tu entidad.</div></div>
    `;

    box.querySelector('#btn-csim-adopt-max')?.addEventListener('click', () => {
        const modalRef = document.getElementById('credit-simulator-modal');
        const amtInp = document.getElementById('csim-amount');
        if (amtInp) amtInp.value = formatNumberInput(res.principal);
        modalRef?._syncCsimModeSeg?.('amount');
        renderCreditSimulatorResults();
        setTimeout(() => amtInp?.focus(), 40);
    });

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
        box.innerHTML = `<div class="pe-callout is-warn">Falta actualizar <b>js/creditos.js</b> con <code>compareCreditOffers</code>.</div>`;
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

    renderRateUsuryLiveHint(document.getElementById('ccmp-a-rate-live-hint'), aRateRaw, document.getElementById('ccmp-a-rate-type')?.value || 'annual', 'consumo_ordinario', renderCreditCompareResults);
    renderRateUsuryLiveHint(document.getElementById('ccmp-b-rate-live-hint'), bRateRaw, document.getElementById('ccmp-b-rate-type')?.value || 'annual', 'consumo_ordinario', renderCreditCompareResults);

    const aReady = Boolean(aMonthsRaw && parseInt(aMonthsRaw, 10) >= 1 && aRateRaw !== '');
    const bReady = Boolean(bMonthsRaw && parseInt(bMonthsRaw, 10) >= 1 && bRateRaw !== '');

    if (principal <= 0 || !aReady || !bReady) {
        let helperMsg = 'Ingresa el <b>monto a cotizar</b> y completa el <b>plazo y tasa</b> tanto en <b>Entidad A</b> como en <b>Entidad B</b> para descubrir cuál cuesta menos.';
        if (principal > 0 && aReady && !bReady) {
            helperMsg = 'Entidad A lista ✓. Toca la pestaña <b>Entidad B</b> arriba e ingresa su plazo y tasa para comparar.';
        } else if (principal > 0 && !aReady && bReady) {
            helperMsg = 'Entidad B lista ✓. Toca la pestaña <b>Entidad A</b> arriba e ingresa su plazo y tasa para comparar.';
        }
        box.innerHTML = `
            <div class="sim-empty-state">
                <span class="sim-empty-icon">${renderIcon('scale', 18)}</span>
                <strong>Comparativa lista para calcular</strong>
                <small>${helperMsg}</small>
            </div>
        `;
        return;
    }

    const cmp = compareCreditOffers({
        principal,
        offerA: {
            name: document.getElementById('ccmp-a-name')?.value,
            periods: aMonthsRaw,
            rateType: document.getElementById('ccmp-a-rate-type')?.value,
            rate: aRateRaw.replace(',', '.'),
            amortMethod: document.getElementById('ccmp-a-amort')?.value || 'french',
            monthlyInsurance: aIns,
            upfrontFee: aFee
        },
        offerB: {
            name: document.getElementById('ccmp-b-name')?.value,
            periods: bMonthsRaw,
            rateType: document.getElementById('ccmp-b-rate-type')?.value,
            rate: bRateRaw.replace(',', '.'),
            amortMethod: document.getElementById('ccmp-b-amort')?.value || 'french',
            monthlyInsurance: bIns,
            upfrontFee: bFee
        }
    });

    if (!cmp.valid) return;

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
            Nota: ${safeWinName} cuesta menos en total, pero su cuota inicial es ${formatMoney(monthlyDiff)} más alta.
        </div>
    ` : '';
    const crossoverHtml = cmp.crossoverMonth > 0 ? `
        <div style="margin-top:5px; font-size:0.6875rem; color:var(--accent); font-weight:700;">
            Punto de cruce: a partir del mes ${cmp.crossoverMonth}, ${safeWinName} recupera el costo inicial y pasa a ser más económica en desembolso acumulado.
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
                ${crossoverHtml}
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
                    <strong class="privacy-sensitive" style="white-space:nowrap; color:${resA.monthlyQuota <= resB.monthlyQuota ? 'var(--sem-income)' : 'var(--text-main)'};">${resA.amortMethod === 'german' ? `${formatCompact(resA.monthlyQuota)} → ${formatCompact(resA.lastMonthlyQuota)}` : formatCompact(resA.monthlyQuota)}</strong>
                    <strong class="privacy-sensitive" style="text-align:right; white-space:nowrap; color:${resB.monthlyQuota <= resA.monthlyQuota ? 'var(--sem-income)' : 'var(--text-main)'};">${resB.amortMethod === 'german' ? `${formatCompact(resB.monthlyQuota)} → ${formatCompact(resB.lastMonthlyQuota)}` : formatCompact(resB.monthlyQuota)}</strong>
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
        <div class="lumen-notice is-compact" role="note"><svg class="lumen-notice-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg><div><b>Aviso referencial:</b> Comparativa matemática calculada únicamente con las condiciones digitadas manualmente. Verifica tasas, seguros, comisiones y condiciones contractuales oficiales con cada entidad.</div></div>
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
    injectPortfolioBuyoutEntryPoints,
    openPortfolioBuyoutModal: window.openPortfolioBuyoutModal,
    openDebtRefinanceModal: window.openDebtRefinanceModal,
    renderSfcTibcParamsUI: window.renderSfcTibcParamsUI,
    exportAccountantDianPackageCsv: window.exportAccountantDianPackageCsv,
    decryptAccountantLumenCsvFile: window.decryptAccountantLumenCsvFile
});

const _ensureSmartAdvisorsReady = () => {
    setupSmartAdvisorsDrawer();
    injectPortfolioBuyoutEntryPoints();
    _bindAccountDetailRestructureHook();
    _bindSfcTibcParamsEvents();
    window.renderSfcTibcParamsUI?.();
    window.syncLumenModeDomMarkers?.();
    window.syncDrawerModeAccordions?.();
};
_ensureSmartAdvisorsReady();
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _ensureSmartAdvisorsReady, { once: true });
}
setTimeout(_ensureSmartAdvisorsReady, 500);
window.addEventListener('lumen:mode-changed', _ensureSmartAdvisorsReady);
/* === BLOQUE 3B: VISTA PREVIA ILUSTRATIVA INFORME PDF === */
(() => {
    'use strict';

    const esc = (s) => (window.escapeHtml
        ? window.escapeHtml(String(s ?? ''))
        : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

    const buildExecutivePdfOutline = (monthId, dataObj = null) => {
        const data = dataObj || (typeof financeData !== 'undefined' ? financeData : null);
        const txs = Array.isArray(data?.transactions) ? data.transactions : [];
        const accs = Array.isArray(data?.customAccounts) ? data.customAccounts : [];
        const getMId = typeof getTxMonthId === 'function' ? getTxMonthId : (t) => String(t?.monthId || '');
        const closedFn = typeof isTxClosed === 'function' ? isTxClosed : (t) => t?.status !== 'pending';

        const monthTxs = txs.filter((t) => t && !t.isDeleted && !(t.isSharedTrip && t.paidBy === 'companion') && getMId(t) === monthId && closedFn(t));
        const activeAccounts = accs.filter((a) => a && !a.isArchived && !String(a.id || '').startsWith('CxC_'));
        const activeExpCats = (Array.isArray(data?.categories?.expense) ? data.categories.expense : []).filter((c) => c && !c.isArchived);

        return {
            monthId: String(monthId || ''),
            txCount: monthTxs.length,
            accountsCount: activeAccounts.length,
            categoriesCount: activeExpCats.length,
            sections: [
                { num: '1', title: 'Resumen ejecutivo del periodo', desc: 'Entradas, salidas, balance neto y patrimonio al corte.' },
                { num: '2', title: 'Saldos por cuenta y obligaciones', desc: `${activeAccounts.length} ${activeAccounts.length === 1 ? 'cuenta activa' : 'cuentas activas'} (liquidez, tarjetas y préstamos).` },
                { num: '3', title: 'Desglose de gastos y presupuesto', desc: `Categorías con gasto real y avance frente a tus topes (${activeExpCats.length} activas).` },
                { num: '4', title: 'Detalle de movimientos confirmados', desc: `${monthTxs.length} ${monthTxs.length === 1 ? 'movimiento cerrado' : 'movimientos cerrados'} del periodo visible.` }
            ]
        };
    };

    window.openExecutivePdfPreviewModal = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        const refDate = (typeof viewDate !== 'undefined' && viewDate instanceof Date) ? viewDate : new Date();
        const monthId = typeof getMonthId === 'function'
            ? getMonthId(refDate)
            : `${refDate.getFullYear()}-${String(refDate.getMonth() + 1).padStart(2, '0')}`;
        const periodLabel = typeof formatMonthName === 'function'
            ? formatMonthName(refDate)
            : monthId;

        const outline = buildExecutivePdfOutline(monthId);
        const snap = typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(monthId) : { netWorth: 0 };
        const flow = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(monthId, false) : { inc: 0, exp: 0, net: 0 };
        const fmt = (v) => (typeof formatMoney === 'function' ? formatMoney(v) : `$ ${Math.round(v || 0).toLocaleString('es-CO')}`);

        let modalEl = document.getElementById('executive-pdf-preview-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'executive-pdf-preview-modal';
            modalEl.className = 'modal hidden';
            modalEl.style.zIndex = '2350';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            modalEl.setAttribute('aria-labelledby', 'pdf-preview-modal-title');
            document.body.appendChild(modalEl);
        }

        const sectionsHtml = outline.sections.map((s) => `
            <div class="pdf-outline-row">
                <span class="pdf-outline-num">${esc(s.num)}</span>
                <div style="min-width:0; flex:1;">
                    <strong>${esc(s.title)}</strong>
                    <small>${esc(s.desc)}</small>
                </div>
            </div>
        `).join('');

        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell" style="max-width:460px;">
                <div class="sim-sheet-head">
                    <button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                    <div class="sim-sheet-head-copy">
                        <h3 id="pdf-preview-modal-title">Informe Ejecutivo PDF</h3>
                        <small>${esc(String(periodLabel || "").trim().replace(/^./, c => c.toUpperCase()))} · Generación 100% local en formato Carta/A4</small>
                    </div>
                    <button type="button" id="close-pdf-preview-modal" class="sim-close-x" aria-label="Cerrar">✕</button>
                </div>

                <div class="sim-sheet-body" style="gap:12px;">
                    <div class="pdf-mock-sheet" aria-label="Vista ilustrativa del documento PDF">
                        <div class="pdf-mock-header">
                            <div>
                                <span class="pdf-mock-brand">LUMEN · INFORME EJECUTIVO</span>
                                <strong class="pdf-mock-period">${esc(String(periodLabel || "").trim().replace(/^./, c => c.toUpperCase()))}</strong>
                            </div>
                            <span class="pdf-mock-badge is-static">Muestra</span>
                        </div>
                        <div class="pdf-mock-kpis">
                            <div class="pdf-mock-kpi">
                                <small>Entradas</small>
                                <strong class="positive privacy-sensitive">${esc(fmt(flow.inc))}</strong>
                            </div>
                            <div class="pdf-mock-kpi">
                                <small>Salidas</small>
                                <strong class="negative privacy-sensitive">${esc(fmt(flow.exp))}</strong>
                            </div>
                            <div class="pdf-mock-kpi">
                                <small>Patrimonio</small>
                                <strong class="privacy-sensitive">${esc(fmt(snap.netWorth))}</strong>
                            </div>
                        </div>
                        <div class="pdf-mock-bars" aria-hidden="true">
                            <span style="width:82%;"></span>
                            <span style="width:64%;"></span>
                            <span style="width:48%;"></span>
                        </div>
                    </div>

                    <div class="pdf-outline-card">
                        <span class="pdf-outline-kicker">Qué incluye tu documento</span>
                        <div class="pdf-outline-list">${sectionsHtml}</div>
                    </div>

                    <div class="lumen-inline-guide-tip" style="margin:0;">
                        <strong>Privacidad y guardado:</strong> el PDF se construye en tu dispositivo sin subir datos. Si usas Modo Privacidad, Lumen muestra las cifras solo durante la exportación y lo vuelve a activar al terminar. En el diálogo de impresión elige <b>Guardar como PDF</b>.
                    </div>

                    <div style="display:flex; gap:8px;">
                        <button type="button" id="btn-cancel-exec-pdf-preview" class="btn btn-secondary" style="min-height:42px; padding:0 14px; font-size:0.7812rem;">Volver</button>
                        <button type="button" id="btn-confirm-exec-pdf-print" class="btn btn-primary" style="flex:1; min-height:42px; font-size:0.8125rem;">Generar / Guardar PDF</button>
                    </div>
                </div>
            </div>
        `;

        const closePreview = () => modalEl.classList.add('hidden');
        modalEl.querySelector('#close-pdf-preview-modal')?.addEventListener('click', closePreview);
        modalEl.querySelector('#btn-cancel-exec-pdf-preview')?.addEventListener('click', closePreview);
        modalEl.querySelector('#btn-confirm-exec-pdf-print')?.addEventListener('click', () => {
            closePreview();
            window._lumenPreparePrivacyForPdf?.();
            window.generateExecutivePdfReport?.();
        });
        if (modalEl.dataset.bgBound !== '1') {
            modalEl.dataset.bgBound = '1';
            modalEl.addEventListener('click', (ev) => { if (ev.target === modalEl) closePreview(); });
        }

        modalEl.classList.remove('hidden');
    };

    window.addEventListener?.('lumen:vault-locked', () => {
        document.getElementById('executive-pdf-preview-modal')?.remove();
    });

    globalThis.LumenPdfPreviewHelper = Object.freeze({
        buildExecutivePdfOutline,
        openExecutivePdfPreviewModal: window.openExecutivePdfPreviewModal
    });
})();
/* FIX PDF R4 VAULT CLEAR */
window.addEventListener?.('lumen:vault-locked', () => {
    const rc = document.getElementById('print-report-container');
    if (rc) rc.innerHTML = '';
});