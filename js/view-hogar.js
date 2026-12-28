// ============================================================
// JS/VIEW-HOGAR.JS — INTERFAZ FINTECH EDITORIAL ESPACIO HOGAR
// Propósito único: wizard guiado de 4 pasos, balance mensual
// compartido, registro exprés y liquidación DIAN-safe.
// ============================================================
(() => {
    'use strict';

    const esc = (s) => (window.escapeHtml
        ? window.escapeHtml(String(s ?? ''))
        : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
    const escA = (s) => (window.escapeAttr ? window.escapeAttr(String(s ?? '')) : esc(s));
    const fmtM = (v) => (typeof formatMoney === 'function' ? formatMoney(v) : `$ ${Math.round(Number(v) || 0).toLocaleString('es-CO')}`);
    const fmtInp = (v) => (typeof formatNumberInput === 'function' ? formatNumberInput(v) : String(Math.round(Number(v) || 0)));
    const parseM = (v) => (typeof parseMoneyInput === 'function'
        ? parseMoneyInput(v)
        : (parseFloat(String(v || '').replace(/\./g, '').replace(',', '.')) || 0));

    let _viewMode = 'hub'; // 'hub' | 'wizard'
    let _wizStep = 1;
    let _wizDraft = null;
    let _hubPanel = ''; // '' | 'add' | 'settle'

    const getModal = () => document.getElementById('household-space-modal');

    const resolveActiveMonthId = () => {
        const refD = (typeof viewDate !== 'undefined' && viewDate instanceof Date) ? viewDate : new Date();
        return typeof getMonthId === 'function'
            ? getMonthId(refD)
            : `${refD.getFullYear()}-${String(refD.getMonth() + 1).padStart(2, '0')}`;
    };

    const resolveActiveMonthLabel = () => {
        const refD = (typeof viewDate !== 'undefined' && viewDate instanceof Date) ? viewDate : new Date();
        if (typeof formatMonthName === 'function') return formatMonthName(refD);
        return refD.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
    };

    const syncProfileHouseholdSubtitle = () => {
        const sub = document.getElementById('menu-household-space-sub');
        if (!sub) return;
        if (window.LumenSecurity?.isVaultLocked?.() || !window.LumenHousehold) {
            sub.textContent = 'Gastos compartidos en pareja · 100% local';
            return;
        }
        const cfg = window.LumenHousehold.getHouseholdConfig();
        if (!cfg.active) {
            sub.textContent = 'Opcional · Reparte gastos en pareja sin nube';
        } else {
            const schemeMeta = window.LumenHousehold.LUMEN_HOUSEHOLD_SCHEMES.find((s) => s.id === cfg.scheme);
            sub.textContent = `${cfg.name} con ${cfg.partnerName} · ${schemeMeta?.shortLabel || 'Activo'}`;
        }
    };

    const mountDrawerHouseholdShortcut = () => {
        // Acceso unico centralizado en Perfil y Configuracion (#menu-household-space-btn)
        if (typeof document !== 'undefined') {
            document.getElementById('drawer-household-space')?.remove();
        }
    };

    const buildAccountOptions = (onlyAssets = false) => {
        const accs = (typeof financeData !== 'undefined' && Array.isArray(financeData?.customAccounts))
            ? financeData.customAccounts.filter((a) => {
                if (!a || a.isArchived || String(a.id || '').startsWith('CxC_')) return false;
                return onlyAssets ? a.category === 'asset' : (a.category === 'asset' || a.category === 'credit_card');
            })
            : [];
        const defAcc = accs.find((a) => a.isDefault) || accs.find((a) => a.category === 'asset') || accs[0];
        const stripFn = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
        return accs.map((a) => {
            const lbl = stripFn(a.name || a.id) + (a.category === 'credit_card' ? ' · TC' : '');
            const sel = defAcc && String(a.id) === String(defAcc.id) ? ' selected' : '';
            return `<option value="${escA(a.id)}"${sel}>${esc(lbl)}</option>`;
        }).join('');
    };

    const buildExpenseCatOptions = () => {
        const cats = (typeof financeData !== 'undefined' && Array.isArray(financeData?.categories?.expense))
            ? financeData.categories.expense.filter((c) => c && !c.isArchived)
            : [];
        const stripFn = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
        if (cats.length === 0) return '<option value="Vivienda y Servicios">Vivienda y Servicios</option>';
        return cats.map((c) => `<option value="${escA(c.name)}">${esc(stripFn(c.name))}</option>`).join('');
    };

    const renderWizardBody = () => {
        const d = _wizDraft;
        const schemes = window.LumenHousehold.LUMEN_HOUSEHOLD_SCHEMES;
        const splitPrev = window.LumenHousehold.resolveEffectiveSplitPct(d);

        let stepHtml = '';
        if (_wizStep === 1) {
            stepHtml = `
                <div class="hogar-wiz-card">
                    <span class="hogar-wiz-step-pill">Paso 1 de 4 · Tu espacio</span>
                    <h4>¿Con quién compartes gastos?</h4>
                    <p>Espacio Hogar es 100 % opcional y privado: tus cuentas y ahorros personales siguen siendo solo tuyos.</p>
                    <div class="form-group">
                        <label for="hw-name">Nombre del espacio</label>
                        <input type="text" id="hw-name" maxlength="48" value="${escA(d.name)}" placeholder="Ej. Nuestro Hogar, Apartamento">
                    </div>
                    <div class="form-row rules-grid-2">
                        <div class="form-group">
                            <label for="hw-my-name">Tu nombre</label>
                            <input type="text" id="hw-my-name" maxlength="40" value="${escA(d.myName)}" placeholder="Ej. Andrés">
                        </div>
                        <div class="form-group">
                            <label for="hw-partner-name">Pareja / compañero</label>
                            <input type="text" id="hw-partner-name" maxlength="40" value="${escA(d.partnerName)}" placeholder="Ej. Camila" required>
                        </div>
                    </div>
                </div>
            `;
        } else if (_wizStep === 2) {
            const schemeCards = schemes.map((s) => `
                <button type="button" class="hogar-choice-card ${d.scheme === s.id ? 'is-selected' : ''}" data-hw-scheme="${escA(s.id)}">
                    <div class="hogar-choice-head">
                        <strong>${esc(s.label)}</strong>
                        <span class="hogar-choice-badge">${esc(s.shortLabel)}</span>
                    </div>
                    <small>${esc(s.desc)}</small>
                </button>
            `).join('');

            let extraInputs = '';
            if (d.scheme === 'proportional_income') {
                const detected = window.LumenHousehold.detectMyNetMonthlyIncomeFromVault();
                const detectBtn = detected > 0
                    ? `<button type="button" class="mini-action-btn ql-btn-primary" id="hw-btn-use-vault-salary">Usar mi neto de nómina (${esc(fmtM(detected))})</button>`
                    : '';
                extraInputs = `
                    <div class="hogar-extra-panel">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                            <span class="rules-form-kicker" style="margin:0;">Ingresos netos mensuales de referencia</span>
                            ${detectBtn}
                        </div>
                        <div class="form-row rules-grid-2" style="margin-top:6px;">
                            <div class="form-group" style="margin-bottom:4px;">
                                <label for="hw-my-inc">Tu ingreso neto ($)</label>
                                <input type="text" id="hw-my-inc" class="money-input" inputmode="decimal" value="${d.myMonthlyIncomeRef > 0 ? escA(fmtInp(d.myMonthlyIncomeRef)) : ''}" placeholder="Ej. 4.800.000">
                            </div>
                            <div class="form-group" style="margin-bottom:4px;">
                                <label for="hw-partner-inc">Ingreso de ${esc(d.partnerName || 'tu pareja')} ($)</label>
                                <input type="text" id="hw-partner-inc" class="money-input" inputmode="decimal" value="${d.partnerMonthlyIncomeRef > 0 ? escA(fmtInp(d.partnerMonthlyIncomeRef)) : ''}" placeholder="Ej. 3.200.000">
                            </div>
                        </div>
                        <small id="hw-prop-preview" class="hogar-live-ratio">Reparto calculado: <b>Tú ${splitPrev.myPct}%</b> · <b>${esc(d.partnerName || 'Pareja')} ${splitPrev.partnerPct}%</b></small>
                    </div>
                `;
            } else if (d.scheme === 'custom_pct' || d.scheme === 'fixed_fund') {
                const fundField = d.scheme === 'fixed_fund'
                    ? `<div class="form-group" style="margin-bottom:8px;"><label for="hw-fund-target">Meta mensual del fondo común ($)</label><input type="text" id="hw-fund-target" class="money-input" inputmode="decimal" value="${d.fundMonthlyTarget > 0 ? escA(fmtInp(d.fundMonthlyTarget)) : ''}" placeholder="Ej. 3.000.000"></div>`
                    : '';
                extraInputs = `
                    <div class="hogar-extra-panel">
                        ${fundField}
                        <div class="form-group" style="margin-bottom:4px;">
                            <label for="hw-my-pct">Porcentaje que asumes tú (%)</label>
                            <input type="number" id="hw-my-pct" min="1" max="99" step="1" value="${Math.round(d.mySharePct || 50)}">
                        </div>
                        <small id="hw-pct-preview" class="hogar-live-ratio">Reparto: <b>Tú ${splitPrev.myPct}%</b> · <b>${esc(d.partnerName || 'Pareja')} ${splitPrev.partnerPct}%</b></small>
                    </div>
                `;
            }

            stepHtml = `
                <div class="hogar-wiz-card">
                    <span class="hogar-wiz-step-pill">Paso 2 de 4 · Esquema de reparto</span>
                    <h4>¿Cómo dividen los gastos del hogar?</h4>
                    <div class="hogar-choices-stack">${schemeCards}</div>
                    ${extraInputs}
                </div>
            `;
        } else if (_wizStep === 3) {
            stepHtml = `
                <div class="hogar-wiz-card">
                    <span class="hogar-wiz-step-pill">Paso 3 de 4 · Modo de uso</span>
                    <h4>¿Cómo prefieren llevarlo?</h4>
                    <div class="hogar-choices-stack">
                        <button type="button" class="hogar-choice-card ${d.deviceMode === 'single_device' ? 'is-selected' : ''}" data-hw-dev="single_device">
                            <div class="hogar-choice-head">
                                <strong>En un solo celular</strong>
                                <span class="hogar-choice-badge">Más rápido</span>
                            </div>
                            <small>Registras aquí tanto los gastos que pagas tú como los que paga ${esc(d.partnerName || 'tu pareja')}. Ideal si una persona centraliza las cuentas.</small>
                        </button>
                        <button type="button" class="hogar-choice-card ${d.deviceMode === 'two_devices' ? 'is-selected' : ''}" data-hw-dev="two_devices">
                            <div class="hogar-choice-head">
                                <strong>En dos celulares (Local-First)</strong>
                                <span class="hogar-choice-badge">Cifrado</span>
                            </div>
                            <small>Cada uno usa Lumen en su teléfono con total privacidad e intercambian el resumen del hogar cifrado con contraseña cuando quieran cuadrar cuentas.</small>
                        </button>
                    </div>
                </div>
            `;
        } else {
            const schemeMeta = schemes.find((s) => s.id === d.scheme);
            const ratioTxt = d.scheme === 'visibility_only'
                ? 'Solo seguimiento conjunto (sin saldos de deuda)'
                : `Tú ${splitPrev.myPct}% · ${d.partnerName || 'Pareja'} ${splitPrev.partnerPct}%`;
            stepHtml = `
                <div class="hogar-wiz-card">
                    <span class="hogar-wiz-step-pill">Paso 4 de 4 · Resumen</span>
                    <h4>Todo listo para activar «${esc(d.name)}»</h4>
                    <div class="hogar-summary-list">
                        <div><span>Integrantes</span><strong>${esc(d.myName || 'Tú')} y ${esc(d.partnerName || 'Pareja')}</strong></div>
                        <div><span>Esquema</span><strong>${esc(schemeMeta?.label || d.scheme)}</strong></div>
                        <div><span>Reparto</span><strong>${esc(ratioTxt)}</strong></div>
                        ${d.scheme === 'fixed_fund' ? `<div><span>Meta mensual</span><strong class="privacy-sensitive">${esc(fmtM(d.fundMonthlyTarget))}</strong></div>` : ''}
                        <div><span>Dispositivos</span><strong>${d.deviceMode === 'two_devices' ? '2 celulares (intercambio cifrado)' : '1 celular centralizado'}</strong></div>
                    </div>
                    <small class="rules-guide-footnote">Los gastos que paga ${esc(d.partnerName || 'tu pareja')} nunca alteran tus cuentas bancarias personales ni tus topes DIAN.</small>
                </div>
            `;
        }

        return `
            ${stepHtml}
            <div class="hogar-wiz-footer">
                ${_wizStep > 1 ? '<button type="button" class="btn btn-secondary" data-hw-nav="back" style="min-height:40px; padding:0 14px; font-size:0.7812rem;">Atrás</button>' : ''}
                ${_wizStep < 4
                    ? '<button type="button" class="btn btn-primary" data-hw-nav="next" style="flex:1; min-height:40px; font-size:0.8125rem;">Continuar</button>'
                    : '<button type="button" class="btn btn-primary" data-hw-nav="finish" style="flex:1; min-height:40px; font-size:0.8125rem;">Activar Espacio Hogar</button>'}
            </div>
        `;
    };

    const renderHubBody = () => {
        const mId = resolveActiveMonthId();
        const mLabel = resolveActiveMonthLabel();
        const sum = window.LumenHousehold.computeHouseholdMonthSummary(mId);
        const cfg = sum.config;
        const myLbl = cfg.myName || 'Tú';
        const partnerLbl = cfg.partnerName || 'Pareja';
        const schemeMeta = window.LumenHousehold.LUMEN_HOUSEHOLD_SCHEMES.find((s) => s.id === cfg.scheme);

        let heroKicker = `Balance del hogar · ${mLabel}`;
        let heroMain = fmtM(0);
        let heroSub = 'Aún no hay gastos compartidos registrados en este mes.';
        let heroTone = '';

        if (sum.status === 'visibility') {
            heroKicker = `Gasto conjunto · ${mLabel}`;
            heroMain = fmtM(sum.totalHousehold);
            heroSub = `${myLbl}: ${fmtM(sum.myPaid)} · ${partnerLbl}: ${fmtM(sum.partnerPaid)}`;
        } else if (sum.status === 'partner_owes') {
            heroKicker = `${partnerLbl} te debe · ${mLabel}`;
            heroMain = fmtM(Math.abs(sum.netBalance));
            heroSub = `Pagaste ${fmtM(sum.myPaid)} y tu cuota justa (${sum.myPct}%) es ${fmtM(sum.myFairShare)}.`;
            heroTone = 'is-good';
        } else if (sum.status === 'i_owe') {
            heroKicker = `Le debes a ${partnerLbl} · ${mLabel}`;
            heroMain = fmtM(Math.abs(sum.netBalance));
            heroSub = `Pagaste ${fmtM(sum.myPaid)} y tu cuota justa (${sum.myPct}%) es ${fmtM(sum.myFairShare)}.`;
            heroTone = 'is-warn';
        } else if (sum.totalHousehold > 0) {
            heroKicker = `Al día · ${mLabel}`;
            heroMain = fmtM(0);
            heroSub = `Total compartido: ${fmtM(sum.totalHousehold)} · Cuentas cuadradas este mes.`;
            heroTone = 'is-good';
        }

        const myPaidPct = sum.totalHousehold > 0 ? Math.round((sum.myPaid / sum.totalHousehold) * 100) : 50;
        const partnerPaidPct = sum.totalHousehold > 0 ? Math.max(0, 100 - myPaidPct) : 50;
        const canSettle = sum.generatesBalance && Math.abs(sum.netBalance) >= 1;

        const fundCard = (cfg.scheme === 'fixed_fund' && cfg.fundMonthlyTarget > 0)
            ? `
                <div class="hogar-fund-box">
                    <div style="display:flex; justify-content:space-between; font-size:0.7188rem; font-weight:700;">
                        <span>Fondo común (${Math.round(sum.fundProgressPct)}%)</span>
                        <span class="privacy-sensitive">${esc(fmtM(sum.totalHousehold))} / ${esc(fmtM(cfg.fundMonthlyTarget))}</span>
                    </div>
                    <div class="starter-guide-bar" style="margin-top:6px;">
                        <div class="starter-guide-bar-fill" style="width:${Math.min(100, Math.max(4, sum.fundProgressPct))}%;"></div>
                    </div>
                </div>
            `
            : '';

        let inlinePanelHtml = '';
        if (_hubPanel === 'add') {
            inlinePanelHtml = `
                <form id="hogar-add-expense-form" class="data-form rules-form-card">
                    <div class="rules-form-kicker">Registrar gasto del hogar</div>
                    <div class="form-row rules-grid-2">
                        <div class="form-group">
                            <label for="he-desc">Concepto</label>
                            <input type="text" id="he-desc" maxlength="80" placeholder="Ej. Arriendo, Mercado" required>
                        </div>
                        <div class="form-group">
                            <label for="he-amt">Monto ($)</label>
                            <input type="text" id="he-amt" class="money-input" inputmode="decimal" placeholder="Ej. 250.000" required>
                        </div>
                    </div>
                    <div class="form-row rules-grid-2">
                        <div class="form-group">
                            <label for="he-paid-by">¿Quién pagó?</label>
                            <select id="he-paid-by" class="rule-native-select">
                                <option value="me">Pagué yo (${esc(myLbl)})</option>
                                <option value="partner">Pagó ${esc(partnerLbl)}</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="he-cat">Categoría</label>
                            <select id="he-cat" class="rule-native-select">${buildExpenseCatOptions()}</select>
                        </div>
                    </div>
                    <div id="he-account-wrap" class="form-group" style="margin-bottom:8px;">
                        <label for="he-account">Cuenta o tarjeta usada</label>
                        <select id="he-account" class="rule-native-select">${buildAccountOptions(false)}</select>
                    </div>
                    <small id="he-paid-note" class="rules-guide-footnote" style="display:block; margin-bottom:8px;">Se descuenta de tu cuenta elegida y se reparte según tu esquema (${sum.myPct}% / ${sum.partnerPct}%).</small>
                    <div style="display:flex; gap:8px;">
                        <button type="button" class="btn btn-secondary" data-hogar-panel="" style="min-height:38px; padding:0 12px; font-size:0.75rem;">Cancelar</button>
                        <button type="submit" class="btn btn-primary" style="flex:1; min-height:38px; font-size:0.7812rem;">Guardar gasto compartido</button>
                    </div>
                </form>
            `;
        } else if (_hubPanel === 'settle' && canSettle) {
            const absBal = Math.abs(sum.netBalance);
            const isReceiving = sum.netBalance > 0;
            inlinePanelHtml = `
                <form id="hogar-settle-form" class="data-form rules-form-card">
                    <div class="rules-form-kicker">Saldar mes (${esc(mLabel)}) · DIAN-safe</div>
                    <small style="display:block; font-size:0.7188rem; color:var(--text-muted); margin-bottom:8px; line-height:1.38;">
                        ${isReceiving
                            ? `<b>${esc(partnerLbl)}</b> te devuelve su diferencia. Si activas el movimiento bancario, Lumen lo registra como <b>reembolso</b> sin inflar tus ingresos DIAN.`
                            : `Pagas tu diferencia pendiente a <b>${esc(partnerLbl)}</b> para dejar el mes en cero.`}
                    </small>
                    <div class="form-row rules-grid-2">
                        <div class="form-group">
                            <label for="hs-amt">Valor a saldar ($)</label>
                            <input type="text" id="hs-amt" class="money-input" inputmode="decimal" value="${escA(fmtInp(absBal))}" required>
                        </div>
                        <div class="form-group">
                            <label for="hs-acc">${isReceiving ? 'Cuenta donde recibes' : 'Cuenta desde donde pagas'}</label>
                            <select id="hs-acc" class="rule-native-select">${buildAccountOptions(true)}</select>
                        </div>
                    </div>
                    <label class="ql-settle-check-row" style="margin-bottom:8px;">
                        <input type="checkbox" id="hs-affect-bank" checked>
                        <span>Afectar mi saldo bancario hoy</span>
                    </label>
                    <div style="display:flex; gap:8px;">
                        <button type="button" class="btn btn-secondary" data-hogar-panel="" style="min-height:38px; padding:0 12px; font-size:0.75rem;">Cancelar</button>
                        <button type="submit" class="btn btn-primary" style="flex:1; min-height:38px; font-size:0.7812rem;">Confirmar liquidación</button>
                    </div>
                </form>
            `;
        }

        const listItemsHtml = sum.items.length === 0
            ? `<div class="ql-empty-box"><strong>Sin gastos compartidos en ${esc(mLabel)}</strong><small>Toca <b>+ Gasto del hogar</b> para anotar arriendos, mercado, servicios o salidas compartidas.</small></div>`
            : sum.items.map((it) => {
                const who = it.paidBy === 'me' ? myLbl : partnerLbl;
                const actionBtn = it.source === 'partner_entry'
                    ? `<button type="button" class="btn-icon-only rule-mini-btn is-danger" data-hogar-del-partner="${escA(it.id)}" title="Eliminar registro" aria-label="Eliminar registro">✕</button>`
                    : `<button type="button" class="mini-action-btn" data-hogar-edit-tx="${escA(it.id)}" style="font-size:0.625rem; padding:3px 7px;">Editar</button>`;
                return `
                    <div class="hogar-tx-row">
                        <div style="min-width:0; flex:1;">
                            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                <span class="tx-capture-src-badge ${it.paidBy === 'partner' ? 'is-partner' : ''}">${esc(who)}</span>
                                <strong style="font-size:0.8125rem; color:var(--text-main);">${esc(it.description)}</strong>
                            </div>
                            <small style="display:block; font-size:0.6562rem; color:var(--text-muted); margin-top:2px;">
                                ${esc(it.category)} · ${esc(it.date)} · Cuota ${myLbl}: <span class="privacy-sensitive">${esc(fmtM(it.myShare))}</span>
                            </small>
                        </div>
                        <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                            <strong class="privacy-sensitive" style="font-size:0.8438rem; color:var(--text-main); font-variant-numeric:tabular-nums lining-nums;">${esc(fmtM(it.amount))}</strong>
                            ${actionBtn}
                        </div>
                    </div>
                `;
            }).join('');

        return `
            <section class="lumen-hero-card hogar-hero-card ${heroTone}" aria-label="Balance del Espacio Hogar">
                <div class="hero-header-row">
                    <div style="min-width:0; flex:1;">
                        <span class="hero-kicker">${esc(heroKicker)}</span>
                        <strong class="hero-amount privacy-sensitive">${esc(heroMain)}</strong>
                        <small class="hogar-hero-sub privacy-sensitive">${esc(heroSub)}</small>
                    </div>
                    <span class="aw-size-pill">${esc(schemeMeta?.shortLabel || '50/50')}</span>
                </div>
                ${sum.totalHousehold > 0 ? `
                <div class="hogar-split-bar" aria-hidden="true">
                    <div style="width:${myPaidPct}%; background:var(--accent);"></div>
                    <div style="width:${partnerPaidPct}%; background:rgba(255,255,255,0.42);"></div>
                </div>
                <div class="hogar-split-legend">
                    <span>${esc(myLbl)}: <b class="privacy-sensitive">${esc(fmtM(sum.myPaid))}</b> (${myPaidPct}%)</span>
                    <span>${esc(partnerLbl)}: <b class="privacy-sensitive">${esc(fmtM(sum.partnerPaid))}</b> (${partnerPaidPct}%)</span>
                </div>` : ''}
            </section>

            ${fundCard}

            <div class="hogar-actions-bar">
                <button type="button" class="btn btn-primary" data-hogar-panel="add" style="flex:1; min-height:38px; font-size:0.7812rem;">+ Gasto del hogar</button>
                ${canSettle ? `<button type="button" class="btn btn-secondary" data-hogar-panel="settle" style="min-height:38px; padding:0 13px; font-size:0.7812rem;">Saldar mes</button>` : ''}
            </div>

            ${inlinePanelHtml}

            <div class="rules-list-head">
                <strong>Movimientos del hogar (${sum.items.length})</strong>
                <small style="text-transform:capitalize;">${esc(mLabel)}</small>
            </div>
            <div class="rules-list-stack">${listItemsHtml}</div>

            <details class="pe-ia-guide hogar-sync-accordion" ${cfg.deviceMode === 'two_devices' ? 'open' : ''}>
                <summary>
                    <span style="display:inline-flex; align-items:center; gap:6px;">
                        <span>Intercambio cifrado (2 celulares)</span>
                    </span>
                    <span style="color:var(--text-muted);">▾</span>
                </summary>
                <div class="rules-guide-content">
                    <p class="rules-guide-lead">
                        Comparte solo tus gastos <b>Del hogar</b> de <b>${esc(mLabel)}</b> en un archivo <code>.lumen-pack</code> cifrado con contraseña. Tus gastos personales, saldos bancarios y gastos marcados como <b>Sorpresa</b> jamás se incluyen.
                    </p>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" class="btn btn-primary" data-hogar-pack="export" style="flex:1; min-height:38px; font-size:0.75rem;">Exportar .lumen-pack</button>
                        <button type="button" class="btn btn-secondary" data-hogar-pack="import" style="flex:1; min-height:38px; font-size:0.75rem;">Importar de ${esc(partnerLbl)}</button>
                    </div>
                    <input type="file" id="hogar-pack-file-input" class="hidden" accept=".lumen-pack,.json,application/json">
                </div>
            </details>
        `;
    };

    const renderModalContent = () => {
        const modal = getModal();
        if (!modal || !window.LumenHousehold) return;
        const bodyHost = modal.querySelector('#hogar-dynamic-body');
        const subEl = modal.querySelector('#hogar-modal-subtitle');
        const cfgBtn = modal.querySelector('#hogar-config-toggle-btn');
        if (!bodyHost) return;

        const cfg = window.LumenHousehold.getHouseholdConfig();
        if (subEl) {
            subEl.textContent = cfg.active
                ? `${cfg.name} · 100% local y privado`
                : 'Configuración opcional en 4 pasos · sin nube';
        }
        if (cfgBtn) {
            cfgBtn.classList.toggle('hidden', !cfg.active);
            cfgBtn.title = _viewMode === 'wizard' ? 'Volver al resumen' : 'Ajustar esquema del hogar';
        }

        bodyHost.innerHTML = _viewMode === 'wizard' ? renderWizardBody() : renderHubBody();
        syncProfileHouseholdSubtitle();
        syncMovementsHouseholdFilterBar();
    };

    const collectCurrentWizardStepInputs = () => {
        const modal = getModal();
        if (!modal || !_wizDraft) return;
        if (_wizStep === 1) {
            _wizDraft.name = (modal.querySelector('#hw-name')?.value || '').trim() || 'Nuestro Hogar';
            _wizDraft.myName = (modal.querySelector('#hw-my-name')?.value || '').trim();
            _wizDraft.partnerName = (modal.querySelector('#hw-partner-name')?.value || '').trim();
        } else if (_wizStep === 2) {
            if (_wizDraft.scheme === 'proportional_income') {
                _wizDraft.myMonthlyIncomeRef = parseM(modal.querySelector('#hw-my-inc')?.value || '0');
                _wizDraft.partnerMonthlyIncomeRef = parseM(modal.querySelector('#hw-partner-inc')?.value || '0');
            } else if (_wizDraft.scheme === 'custom_pct' || _wizDraft.scheme === 'fixed_fund') {
                const p = parseFloat(modal.querySelector('#hw-my-pct')?.value || '50');
                if (Number.isFinite(p)) _wizDraft.mySharePct = Math.max(1, Math.min(99, p));
                if (_wizDraft.scheme === 'fixed_fund') {
                    _wizDraft.fundMonthlyTarget = parseM(modal.querySelector('#hw-fund-target')?.value || '0');
                }
            }
        }
    };

    const ensureModal = () => {
        let modal = getModal();
        if (modal) return modal;

        const helpIcon = typeof window.renderIcon === 'function'
            ? window.renderIcon('help', 14)
            : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';

        modal = document.createElement('div');
        modal.id = 'household-space-modal';
        modal.className = 'modal hidden';
        modal.style.zIndex = '1498';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'hogar-modal-title');
        modal.innerHTML = `
            <div class="modal-content sim-modal-shell hogar-modal-shell" style="max-width:480px;">
                <div class="sim-sheet-head">
                    <button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                    <div class="sim-sheet-head-copy">
                        <h3 id="hogar-modal-title">Espacio Hogar / Pareja</h3>
                        <small id="hogar-modal-subtitle">Gastos compartidos 100% locales</small>
                    </div>
                    <div class="rules-head-actions">
                        <button type="button" id="hogar-config-toggle-btn" class="sim-close-x hidden" title="Ajustar esquema" aria-label="Configurar Espacio Hogar">⚙</button>
                        <button type="button" id="hogar-help-toggle-btn" class="sim-close-x rules-help-btn" title="¿Cómo funciona?" aria-label="¿Cómo funciona Espacio Hogar?">?</button>
                        <button type="button" id="close-household-space-modal" class="sim-close-x" aria-label="Cerrar">✕</button>
                    </div>
                </div>

                <div class="sim-sheet-body" style="gap:12px;">
                    <details id="hogar-how-it-works-guide" class="pe-ia-guide rules-guide-accordion">
                        <summary>
                            <span style="display:inline-flex; align-items:center; gap:6px;">
                                ${helpIcon}
                                <span>¿Cómo funciona Espacio Hogar?</span>
                            </span>
                            <span style="color:var(--text-muted);">▾</span>
                        </summary>
                        <div class="rules-guide-content">
                            <p class="rules-guide-lead">
                                Lleva las cuentas del hogar o en pareja sin perder tu privacidad individual ni subir tus finanzas a la nube.
                            </p>
                            <div class="rules-example-card">
                                <span class="rules-example-kicker">Ejemplo paso a paso</span>
                                <div class="rules-example-step">
                                    <span class="rules-example-num">1</span>
                                    <div>
                                        <strong>Eligen su esquema justo</strong>
                                        <small>50/50, proporcional a sus ingresos, porcentaje fijo, fondo común o solo visibilidad.</small>
                                    </div>
                                </div>
                                <div class="rules-example-step">
                                    <span class="rules-example-num">2</span>
                                    <div>
                                        <strong>Cada gasto mantiene tu contabilidad limpia</strong>
                                        <small>Lo que pagas tú descuenta de tu cuenta bancaria; lo que paga tu pareja suma al balance del hogar <b>sin alterar tus saldos personales</b>.</small>
                                    </div>
                                </div>
                                <div class="rules-example-step">
                                    <span class="rules-example-num">3</span>
                                    <div>
                                        <strong>Saldar mes sin distorsionar impuestos</strong>
                                        <small>Si tu pareja te devuelve su parte, Lumen registra el abono como <b>reembolso</b> para no inflar tus ingresos DIAN.</small>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </details>

                    <div id="hogar-dynamic-body" style="display:flex; flex-direction:column; gap:12px;"></div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        modal.addEventListener('click', (ev) => {
            if (ev.target === modal || ev.target.closest('#close-household-space-modal')) {
                modal.classList.add('hidden');
                _hubPanel = '';
                return;
            }
            if (ev.target.closest('#hogar-help-toggle-btn')) {
                const guide = modal.querySelector('#hogar-how-it-works-guide');
                if (guide) {
                    const willOpen = !guide.hasAttribute('open');
                    if (willOpen) guide.setAttribute('open', '');
                    else guide.removeAttribute('open');
                    if (willOpen) guide.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
                return;
            }
            if (ev.target.closest('#hogar-config-toggle-btn')) {
                if (_viewMode === 'wizard') {
                    _viewMode = 'hub';
                } else {
                    _wizDraft = { ...window.LumenHousehold.getHouseholdConfig() };
                    _wizStep = 1;
                    _viewMode = 'wizard';
                }
                _hubPanel = '';
                renderModalContent();
                return;
            }
            const schemeBtn = ev.target.closest('[data-hw-scheme]');
            if (schemeBtn && _wizDraft) {
                collectCurrentWizardStepInputs();
                _wizDraft.scheme = schemeBtn.getAttribute('data-hw-scheme') || 'split_50_50';
                renderModalContent();
                return;
            }
            if (ev.target.closest('#hw-btn-use-vault-salary') && _wizDraft) {
                collectCurrentWizardStepInputs();
                const netVal = window.LumenHousehold.detectMyNetMonthlyIncomeFromVault();
                if (netVal > 0) {
                    _wizDraft.myMonthlyIncomeRef = netVal;
                    renderModalContent();
                }
                return;
            }
            const devBtn = ev.target.closest('[data-hw-dev]');
            if (devBtn && _wizDraft) {
                _wizDraft.deviceMode = devBtn.getAttribute('data-hw-dev') === 'two_devices' ? 'two_devices' : 'single_device';
                renderModalContent();
                return;
            }
            const navBtn = ev.target.closest('[data-hw-nav]');
            if (navBtn && _wizDraft) {
                const dir = navBtn.getAttribute('data-hw-nav');
                collectCurrentWizardStepInputs();
                if (dir === 'back') {
                    _wizStep = Math.max(1, _wizStep - 1);
                    renderModalContent();
                } else if (dir === 'next') {
                    if (_wizStep === 1 && _wizDraft.partnerName.trim().length < 2) {
                        window.showLumenToast?.('Escribe el nombre de tu pareja o compañero.', 'warning');
                        return;
                    }
                    if (_wizStep === 2 && _wizDraft.scheme === 'proportional_income' && (_wizDraft.myMonthlyIncomeRef <= 0 || _wizDraft.partnerMonthlyIncomeRef <= 0)) {
                        window.showLumenToast?.('Ingresa ambos ingresos de referencia.', 'warning');
                        return;
                    }
                    if (_wizStep === 2 && _wizDraft.scheme === 'fixed_fund' && _wizDraft.fundMonthlyTarget <= 0) {
                        window.showLumenToast?.('Ingresa una meta mensual mayor a $ 0.', 'warning');
                        return;
                    }
                    _wizStep = Math.min(4, _wizStep + 1);
                    renderModalContent();
                } else if (dir === 'finish') {
                    const res = window.LumenHousehold.saveHouseholdConfig({ ..._wizDraft, active: true });
                    if (!res.ok) {
                        window.showLumenToast?.(res.reason || 'Revisa la configuración.', 'warning');
                        return;
                    }
                    _viewMode = 'hub';
                    _hubPanel = '';
                    renderModalContent();
                    window.showLumenToast?.('Espacio Hogar activado en tu bóveda local', 'success');
                }
                return;
            }
            const panelBtn = ev.target.closest('[data-hogar-panel]');
            if (panelBtn) {
                const nextP = panelBtn.getAttribute('data-hogar-panel') || '';
                _hubPanel = (_hubPanel === nextP) ? '' : nextP;
                renderModalContent();
                return;
            }
            const delPartnerBtn = ev.target.closest('[data-hogar-del-partner]');
            if (delPartnerBtn) {
                const id = delPartnerBtn.getAttribute('data-hogar-del-partner') || '';
                if (window.LumenHousehold.deletePartnerHouseholdEntry(id).ok) {
                    renderModalContent();
                    window.showLumenToast?.('Registro eliminado', 'info');
                }
                return;
            }
            const packBtn = ev.target.closest('[data-hogar-pack]');
            if (packBtn) {
                const mode = packBtn.getAttribute('data-hogar-pack');
                if (mode === 'export') {
                    handleExportHouseholdPack();
                } else if (mode === 'import') {
                    const fileInp = modal.querySelector('#hogar-pack-file-input');
                    if (fileInp) { fileInp.value = ''; fileInp.click(); }
                }
                return;
            }
            const editTxBtn = ev.target.closest('[data-hogar-edit-tx]');
            if (editTxBtn) {
                const id = editTxBtn.getAttribute('data-hogar-edit-tx') || '';
                modal.classList.add('hidden');
                window.openEditModal?.(id);
            }
        });

        modal.addEventListener('input', (ev) => {
            if (_viewMode !== 'wizard' || !_wizDraft) return;
            if (ev.target?.id === 'hw-my-inc' || ev.target?.id === 'hw-partner-inc') {
                _wizDraft.myMonthlyIncomeRef = parseM(modal.querySelector('#hw-my-inc')?.value || '0');
                _wizDraft.partnerMonthlyIncomeRef = parseM(modal.querySelector('#hw-partner-inc')?.value || '0');
                const sp = window.LumenHousehold.resolveEffectiveSplitPct(_wizDraft);
                const prev = modal.querySelector('#hw-prop-preview');
                if (prev) prev.innerHTML = `Reparto calculado: <b>Tú ${sp.myPct}%</b> · <b>${esc(_wizDraft.partnerName || 'Pareja')} ${sp.partnerPct}%</b>`;
            } else if (ev.target?.id === 'hw-my-pct') {
                const p = parseFloat(ev.target.value || '50');
                if (Number.isFinite(p)) _wizDraft.mySharePct = Math.max(1, Math.min(99, p));
                const sp = window.LumenHousehold.resolveEffectiveSplitPct(_wizDraft);
                const prev = modal.querySelector('#hw-pct-preview');
                if (prev) prev.innerHTML = `Reparto: <b>Tú ${sp.myPct}%</b> · <b>${esc(_wizDraft.partnerName || 'Pareja')} ${sp.partnerPct}%</b>`;
            }
        });

        modal.addEventListener('change', (ev) => {
            if (ev.target?.id === 'he-paid-by') {
                const isPartner = ev.target.value === 'partner';
                modal.querySelector('#he-account-wrap')?.classList.toggle('hidden', isPartner);
                const note = modal.querySelector('#he-paid-note');
                if (note) {
                    note.textContent = isPartner
                        ? 'Se registra en el balance del hogar sin descontar ni alterar tus cuentas bancarias personales.'
                        : 'Se descuenta de tu cuenta elegida y se reparte según tu esquema activo.';
                }
            }
            if (ev.target?.id === 'hogar-pack-file-input' && ev.target.files?.[0]) {
                handleImportHouseholdPackFile(ev.target.files[0]);
                ev.target.value = '';
                return;
            }
            if (ev.target?.id === 'hs-affect-bank') {
                const accSel = modal.querySelector('#hs-acc');
                if (accSel) accSel.disabled = !ev.target.checked;
            }
        });

        modal.addEventListener('submit', (ev) => {
            if (ev.target?.id === 'hogar-add-expense-form') {
                ev.preventDefault();
                const res = window.LumenHousehold.recordHouseholdExpense({
                    description: modal.querySelector('#he-desc')?.value || '',
                    amount: parseM(modal.querySelector('#he-amt')?.value || '0'),
                    paidBy: modal.querySelector('#he-paid-by')?.value || 'me',
                    category: modal.querySelector('#he-cat')?.value || 'Vivienda y Servicios',
                    accountId: modal.querySelector('#he-account')?.value || '',
                    monthId: resolveActiveMonthId()
                });
                if (!res.ok) {
                    window.showLumenToast?.(res.reason || 'Revisa los datos del gasto.', 'warning');
                    return;
                }
                _hubPanel = '';
                if (typeof updateDashboard === 'function') updateDashboard();
                renderModalContent();
                window.showLumenToast?.('Gasto agregado a Espacio Hogar', 'success');
            } else if (ev.target?.id === 'hogar-settle-form') {
                ev.preventDefault();
                const res = window.LumenHousehold.settleHouseholdMonth({
                    monthId: resolveActiveMonthId(),
                    amount: parseM(modal.querySelector('#hs-amt')?.value || '0'),
                    affectBankToday: Boolean(modal.querySelector('#hs-affect-bank')?.checked),
                    bankAccountId: modal.querySelector('#hs-acc')?.value || ''
                });
                if (!res.ok) {
                    window.showLumenToast?.(res.reason || 'No se pudo liquidar el mes.', 'warning');
                    return;
                }
                _hubPanel = '';
                if (typeof updateDashboard === 'function') updateDashboard();
                renderModalContent();
                window.showLumenToast?.('Liquidación mensual registrada', 'success');
            }
        });

        return modal;
    };

    window.openHouseholdSpaceModal = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        if (typeof closeSideDrawer === 'function') closeSideDrawer();
        const cfg = window.LumenHousehold?.getHouseholdConfig?.();
        if (!cfg || !cfg.active) {
            const defMyName = (typeof authData !== 'undefined' && authData?.name) ? String(authData.name).trim().split(/\s+/)[0] : '';
            _wizDraft = { ...(cfg || window.LumenHousehold.buildDefaultHouseholdConfig()), myName: cfg?.myName || defMyName };
            _wizStep = 1;
            _viewMode = 'wizard';
        } else {
            _viewMode = 'hub';
        }
        _hubPanel = '';
        const modal = ensureModal();
        renderModalContent();
        modal.classList.remove('hidden');
    };

    const handleExportHouseholdPack = async () => {
        if (window.LumenSecurity?.isVaultLocked?.() || !window.LumenHousehold) return;
        const mId = resolveActiveMonthId();
        const mLbl = resolveActiveMonthLabel();
        const preview = window.LumenHousehold.buildHouseholdPackPayload(mId);
        if (!preview.ok) {
            window.showLumenToast?.(preview.reason || 'No se pudo preparar el paquete.', 'warning');
            return;
        }
        if (preview.pack.entries.length === 0) {
            window.showLumenToast?.(`No tienes gastos propios marcados como «Del hogar» en ${mLbl}.`, 'info');
            return;
        }
        const password = typeof window.openLumenBackupPasswordModal === 'function'
            ? await window.openLumenBackupPasswordModal({
                mode: 'export',
                title: 'Cifrar paquete Espacio Hogar',
                description: `Define una contraseña compartida (mín. 6 caracteres) para proteger tus <b>${preview.pack.entries.length}</b> gastos del hogar de <b>${esc(mLbl)}</b>. Tus gastos personales y sorpresas no se exportan.`,
                labelText: 'Contraseña compartida',
                submitText: 'Generar .lumen-pack'
            })
            : '';
        if (!password) return;
        try {
            if (typeof window.paintBeforeHeavyCrypto === 'function') await window.paintBeforeHeavyCrypto();
            const res = await window.LumenHousehold.encryptHouseholdPack(mId, password);
            if (typeof window.downloadLumenFile === 'function') {
                await window.downloadLumenFile({
                    content: res.envelope,
                    fileName: res.fileName,
                    mimeType: 'application/octet-stream',
                    fallbackName: 'Lumen_Hogar.lumen-pack'
                });
            }
            window.showLumenToast?.(`Paquete cifrado listo (${res.count} gastos compartidos)`, 'success');
        } catch (err) {
            window.showLumenToast?.(err?.message || 'Error al cifrar el paquete.', 'warning');
        }
    };

    const handleImportHouseholdPackFile = async (file) => {
        if (!file || window.LumenSecurity?.isVaultLocked?.() || !window.LumenHousehold) return;
        try {
            if (file.size > 10 * 1024 * 1024) {
                window.showLumenToast?.('El archivo supera el tamaño máximo seguro (10 MB).', 'warning');
                return;
            }
            const rawText = await file.text();
            const password = typeof window.openLumenBackupPasswordModal === 'function'
                ? await window.openLumenBackupPasswordModal({
                    mode: 'import',
                    fileName: file.name,
                    title: 'Importar paquete Espacio Hogar',
                    description: `Ingresa la contraseña compartida para abrir <b>${esc(file.name)}</b> e incorporar los gastos de tu pareja sin alterar tus cuentas bancarias.`,
                    labelText: 'Contraseña compartida',
                    submitText: 'Importar al hogar'
                })
                : '';
            if (!password) return;
            if (typeof window.paintBeforeHeavyCrypto === 'function') await window.paintBeforeHeavyCrypto();
            const packObj = await window.LumenHousehold.decryptHouseholdPack(rawText, password);
            const imp = window.LumenHousehold.importHouseholdPackObject(packObj);
            if (!imp.ok) {
                window.showLumenToast?.(imp.reason || 'No se pudo importar el paquete.', 'warning');
                return;
            }
            renderModalContent();
            const msg = imp.added > 0
                ? `Importados ${imp.added} gastos de ${imp.senderName}${imp.skipped > 0 ? ` (${imp.skipped} ya existentes)` : ''}`
                : `Todo ya estaba sincronizado (${imp.skipped} sin duplicar)`;
            window.showLumenToast?.(msg, 'success');
        } catch (err) {
            window.showLumenToast?.(err?.message || 'Contraseña incorrecta o paquete inválido.', 'warning');
        }
    };

    /* === BLOQUE 5B: PUENTE (+), MOVIMIENTOS Y 2 CELULARES === */
    let _omniHouseholdScope = 'mine'; // 'mine' | 'household' | 'surprise'
    let _pendingOmniHouseholdCommit = null;

    const syncOmniHouseholdStrip = (readFromEdit = false) => {
        if (typeof document === 'undefined' || !window.LumenHousehold) return;
        const txForm = document.getElementById('transaction-form');
        if (!txForm) return;
        const cfg = window.LumenHousehold.getHouseholdConfig();
        const curType = document.getElementById('type')?.value || 'expense';
        const shouldShow = Boolean(cfg.active && curType === 'expense' && !window.LumenSecurity?.isVaultLocked?.());

        let strip = document.getElementById('tx-household-scope-box');
        if (!shouldShow) {
            strip?.classList.add('hidden');
            _omniHouseholdScope = 'mine';
            return;
        }

        if (readFromEdit) {
            const editId = String(document.getElementById('edit-id')?.value || '').trim();
            if (editId && typeof financeData !== 'undefined' && Array.isArray(financeData?.transactions)) {
                const found = financeData.transactions.find((t) => String(t.id) === editId);
                if (found?.householdSurprise) _omniHouseholdScope = 'surprise';
                else if (found?.householdShared) _omniHouseholdScope = 'household';
                else _omniHouseholdScope = 'mine';
            } else {
                _omniHouseholdScope = 'mine';
            }
        }

        if (!strip) {
            strip = document.createElement('div');
            strip.id = 'tx-household-scope-box';
            strip.className = 'tx-hogar-scope-box';
            const heroCard = document.getElementById('tx-hero-amount-card');
            if (heroCard && heroCard.parentElement) heroCard.insertAdjacentElement('afterend', strip);
            else txForm.prepend(strip);

            strip.addEventListener('click', (ev) => {
                const btn = ev.target.closest('[data-tx-hscope]');
                if (!btn) return;
                const next = btn.getAttribute('data-tx-hscope') || 'mine';
                _omniHouseholdScope = (next === 'household' || next === 'surprise') ? next : 'mine';
                syncOmniHouseholdStrip(false);
            });
        }

        const hintMap = {
            mine: 'Gasto personal · no entra al balance del hogar.',
            household: `Se suma a «${cfg.name}» (${window.LumenHousehold.resolveEffectiveSplitPct(cfg).myPct}% tú / ${window.LumenHousehold.resolveEffectiveSplitPct(cfg).partnerPct}% ${cfg.partnerName || 'pareja'}).`,
            surprise: 'Privado · queda solo en tus cuentas y jamás se incluye al compartir el paquete del hogar.'
        };

        strip.classList.remove('hidden');
        strip.innerHTML = `
            <div class="tx-hogar-scope-head">
                <span class="tx-hogar-scope-label">Espacio Hogar</span>
                <div class="tx-hogar-scope-pills" role="radiogroup" aria-label="Alcance en Espacio Hogar">
                    <button type="button" class="tx-hogar-pill ${_omniHouseholdScope === 'mine' ? 'is-active' : ''}" data-tx-hscope="mine">Solo mío</button>
                    <button type="button" class="tx-hogar-pill ${_omniHouseholdScope === 'household' ? 'is-active' : ''}" data-tx-hscope="household">Del hogar</button>
                    <button type="button" class="tx-hogar-pill is-surprise ${_omniHouseholdScope === 'surprise' ? 'is-active' : ''}" data-tx-hscope="surprise">Sorpresa</button>
                </div>
            </div>
            <small class="tx-hogar-scope-hint">${esc(hintMap[_omniHouseholdScope])}</small>
        `;
    };

    const syncMovementsHouseholdFilterBar = () => {
        if (typeof document === 'undefined' || !window.LumenHousehold) return;
        const cfg = window.LumenHousehold.getHouseholdConfig();
        const locked = Boolean(window.LumenSecurity?.isVaultLocked?.());
        const anchor = document.getElementById('history-amount-filter-panel') || document.querySelector('#movements-sheet-body .filter-pills-row');
        let bar = document.getElementById('history-household-scope-bar');

        if (!cfg.active || locked || !anchor || !anchor.parentElement) {
            if (bar) bar.classList.add('hidden');
            if (!cfg.active && window.LumenHousehold.getScopeFilter() !== 'all') {
                window.LumenHousehold.setScopeFilter('all');
            }
            return;
        }

        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'history-household-scope-bar';
            bar.className = 'history-hogar-scope-bar';
            anchor.parentElement.insertBefore(bar, anchor);
            bar.addEventListener('click', (ev) => {
                const btn = ev.target.closest('[data-mov-hscope]');
                if (!btn) return;
                const next = btn.getAttribute('data-mov-hscope') || 'all';
                window.LumenHousehold.setScopeFilter(next);
                syncMovementsHouseholdFilterBar();
                if (typeof updateDashboard === 'function') updateDashboard();
            });
        }

        const cur = window.LumenHousehold.getScopeFilter();
        bar.classList.remove('hidden');
        bar.innerHTML = `
            <span class="history-hogar-scope-kicker">${esc(cfg.name)}:</span>
            <button type="button" class="history-amt-chip ${cur === 'all' ? 'is-active' : ''}" data-mov-hscope="all">Todos</button>
            <button type="button" class="history-amt-chip ${cur === 'mine' ? 'is-active' : ''}" data-mov-hscope="mine">Solo mío</button>
            <button type="button" class="history-amt-chip ${cur === 'household' ? 'is-active' : ''}" data-mov-hscope="household">Del hogar</button>
        `;
    };

    const bindCrossModuleHouseholdHooks = () => {
        if (typeof document === 'undefined' || document.body?.dataset?.hogarCrossBound === '1') return;
        if (document.body) document.body.dataset.hogarCrossBound = '1';

        const txModal = document.getElementById('transaction-modal');
        if (txModal && typeof MutationObserver === 'function') {
            let wasHidden = txModal.classList.contains('hidden');
            new MutationObserver(() => {
                const isHid = txModal.classList.contains('hidden');
                if (wasHidden && !isHid) syncOmniHouseholdStrip(true);
                wasHidden = isHid;
            }).observe(txModal, { attributes: true, attributeFilter: ['class'] });
        }

        document.getElementById('type')?.addEventListener('change', () => syncOmniHouseholdStrip(false));

        document.addEventListener('submit', (ev) => {
            if (!ev.target || ev.target.id !== 'transaction-form') return;
            const cfg = window.LumenHousehold?.getHouseholdConfig?.();
            if (!cfg?.active || document.getElementById('type')?.value !== 'expense') {
                _pendingOmniHouseholdCommit = null;
                return;
            }
            _pendingOmniHouseholdCommit = {
                editId: String(document.getElementById('edit-id')?.value || '').trim(),
                scope: _omniHouseholdScope,
                existingIds: new Set((financeData?.transactions || []).map((t) => String(t.id)))
            };
        }, true);

        document.addEventListener('submit', (ev) => {
            if (!ev.target || ev.target.id !== 'transaction-form' || !_pendingOmniHouseholdCommit) return;
            const commit = _pendingOmniHouseholdCommit;
            _pendingOmniHouseholdCommit = null;
            if (!document.getElementById('transaction-modal')?.classList.contains('hidden')) return;
            if (window.LumenSecurity?.isVaultLocked?.() || !Array.isArray(financeData?.transactions)) return;

            const applyFlags = (tx) => {
                if (!tx || tx.type !== 'expense' || tx.isAdjustment || tx.isGmfTax) return false;
                let changed = false;
                if (commit.scope === 'household') {
                    if (!tx.householdShared || tx.householdSurprise) changed = true;
                    tx.householdShared = true;
                    tx.householdPaidBy = 'me';
                    delete tx.householdSurprise;
                } else if (commit.scope === 'surprise') {
                    if (tx.householdShared || !tx.householdSurprise) changed = true;
                    tx.householdShared = false;
                    tx.householdSurprise = true;
                } else {
                    if (tx.householdShared || tx.householdSurprise) changed = true;
                    delete tx.householdShared;
                    delete tx.householdPaidBy;
                    delete tx.householdSurprise;
                }
                return changed;
            };

            let mutated = false;
            if (commit.editId) {
                const found = financeData.transactions.find((t) => String(t.id) === commit.editId);
                if (found && applyFlags(found)) mutated = true;
            } else if (commit.scope !== 'mine') {
                financeData.transactions.forEach((tx) => {
                    if (tx && !commit.existingIds.has(String(tx.id)) && applyFlags(tx)) mutated = true;
                });
            }

            if (mutated && !window._lumenGmfCommitQueued && !financeData.isDemoMode) {
                try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
                if (typeof updateDashboard === 'function') updateDashboard();
            }
        }, false);
    };

    const bootViewHogar = () => {
        mountDrawerHouseholdShortcut();
        syncProfileHouseholdSubtitle();
        syncMovementsHouseholdFilterBar();
        bindCrossModuleHouseholdHooks();
        window.addEventListener('lumen:vault-locked', () => {
            _wizDraft = null;
            _hubPanel = '';
            getModal()?.remove();
            syncProfileHouseholdSubtitle();
            syncMovementsHouseholdFilterBar();
            document.getElementById('tx-household-scope-box')?.classList.add('hidden');
        });
        window.addEventListener('lumen:vault-unlocked', () => {
            syncProfileHouseholdSubtitle();
            syncMovementsHouseholdFilterBar();
        });
    };

    globalThis.LumenViewHogar = Object.freeze({
        openHouseholdSpaceModal: window.openHouseholdSpaceModal,
        syncProfileHouseholdSubtitle,
        syncOmniHouseholdStrip,
        syncMovementsHouseholdFilterBar
    });

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootViewHogar, { once: true });
        else bootViewHogar();
    }
})();