// ============================================================
// JS/VIEW-REGLAS.JS — GESTOR VISUAL DE REGLAS DE CLASIFICACIÓN
// Propósito único: interfaz local para crear, ordenar, probar
// y administrar reglas deterministas sin salir de la bóveda.
// ============================================================
(() => {
    'use strict';

    const esc = (s) => (window.escapeHtml
        ? window.escapeHtml(String(s ?? ''))
        : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
    const escA = (s) => (window.escapeAttr ? window.escapeAttr(String(s ?? '')) : esc(s));

    const FIELD_LABELS = Object.freeze({
        any: 'Comercio o texto',
        merchant: 'Solo comercio',
        description: 'Solo descripción',
        raw: 'Texto de alerta'
    });
    const OP_LABELS = Object.freeze({
        contains: 'Contiene',
        starts_with: 'Empieza por',
        equals: 'Es igual a'
    });
    const TYPE_LABELS = Object.freeze({
        expense: 'Gasto',
        income: 'Ingreso',
        any: 'Gasto o ingreso'
    });

    let _editingRuleId = '';

    const getModalEl = () => document.getElementById('classification-rules-modal');

    const syncProfileRulesRowMeta = () => {
        const sub = document.getElementById('menu-classification-rules-sub');
        if (!sub) return;
        if (window.LumenSecurity?.isVaultLocked?.() || !window.LumenRules) {
            sub.textContent = 'Clasifica comercios y alertas en tu dispositivo';
            return;
        }
        const rules = window.LumenRules.getRulesList();
        const activeCount = rules.filter((r) => r.enabled).length;
        if (rules.length === 0) {
            sub.textContent = 'Asigna categoría, cuenta o #etiqueta al instante';
        } else {
            sub.textContent = `${activeCount} ${activeCount === 1 ? 'regla activa' : 'reglas activas'} de ${rules.length} · 100% local`;
        }
    };

    const buildCategoryOptionsHtml = (txType = 'expense', selectedFull = '') => {
        const types = txType === 'income'
            ? ['income']
            : (txType === 'any' ? ['expense', 'income'] : ['expense']);
        const opts = ['<option value="">Sin categoría</option>'];
        const catsRoot = (typeof financeData !== 'undefined' && financeData?.categories) ? financeData.categories : {};

        types.forEach((tKey) => {
            const list = Array.isArray(catsRoot[tKey]) ? catsRoot[tKey] : [];
            const active = list.filter((c) => c && !c.isArchived);
            active.forEach((c) => {
                const cName = String(c.name || '').trim();
                if (!cName) return;
                const cleanCat = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(cName) : cName;
                const baseVal = `${cName}::General`;
                const selBase = selectedFull === baseVal ? ' selected' : '';
                const prefix = txType === 'any' ? (tKey === 'income' ? '[Ingreso] ' : '[Gasto] ') : '';
                opts.push(`<option value="${escA(baseVal)}"${selBase}>${esc(prefix + cleanCat)}</option>`);
                const subs = Array.isArray(c.subcategories) ? c.subcategories.filter((s) => s && !s.isArchived) : [];
                subs.forEach((s) => {
                    const sName = String(s.name || '').trim();
                    if (!sName || sName.toLowerCase() === 'general') return;
                    const subVal = `${cName}::${sName}`;
                    const selSub = selectedFull === subVal ? ' selected' : '';
                    opts.push(`<option value="${escA(subVal)}"${selSub}>${esc(prefix + cleanCat)} › ${esc(sName)}</option>`);
                });
            });
        });
        return opts.join('');
    };

    const buildAccountOptionsHtml = (selectedAccId = '') => {
        const opts = ['<option value="">Ninguna</option>'];
        const accs = (typeof financeData !== 'undefined' && Array.isArray(financeData?.customAccounts))
            ? financeData.customAccounts.filter((a) => a && !a.isArchived && !String(a.id || '').startsWith('CxC_') && (a.category === 'asset' || a.category === 'credit_card'))
            : [];
        accs.forEach((a) => {
            const cleanName = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(a.name || a.id) : (a.name || a.id);
            const tag = a.category === 'credit_card' ? ' · TC' : '';
            const sel = String(selectedAccId) === String(a.id) ? ' selected' : '';
            opts.push(`<option value="${escA(a.id)}"${sel}>${esc(cleanName + tag)}</option>`);
        });
        return opts.join('');
    };

    const renderRulesListBody = () => {
        const listEl = document.getElementById('lumen-rules-list-body');
        if (!listEl || !window.LumenRules) return;
        const rules = window.LumenRules.getRulesList();
        syncProfileRulesRowMeta();

        if (rules.length === 0) {
            const iconSvg = typeof window.renderIcon === 'function' ? window.renderIcon('sliders', 19) : '';
            listEl.innerHTML = `
                <div class="rules-empty-box">
                    <span class="rules-empty-icon" aria-hidden="true">${iconSvg}</span>
                    <strong>Aún no tienes reglas creadas</strong>
                    <small>Crea una regla arriba (por ejemplo: si el comercio contiene <b>Supermercado</b>, asignar <b>Alimentación › Mercado</b>) y Lumen la aplicará automáticamente al registrar o recibir alertas.</small>
                </div>
            `;
            return;
        }

        listEl.innerHTML = rules.map((r, idx) => {
            const catDisplay = r.category
                ? (r.subcategory && r.subcategory !== 'General' ? `${r.category} › ${r.subcategory}` : r.category)
                : '';
            const cleanCat = catDisplay && typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(catDisplay) : catDisplay;
            const actionsBadges = [];
            if (cleanCat) actionsBadges.push(`<span class="rule-act-pill is-cat">${esc(cleanCat)}</span>`);
            if (r.accountId) actionsBadges.push(`<span class="rule-act-pill">${esc(r.accountId)}</span>`);
            if (r.tag) actionsBadges.push(`<span class="rule-act-pill is-tag">#${esc(r.tag)}</span>`);

            return `
                <div class="rule-item-card ${r.enabled ? '' : 'is-paused'}" data-rule-id="${escA(r.id)}">
                    <div class="rule-item-top">
                        <div class="rule-item-copy">
                            <span class="rule-priority-num">#${idx + 1}</span>
                            <div style="min-width:0; flex:1;">
                                <strong class="rule-cond-title">${esc(FIELD_LABELS[r.field] || 'Texto')} · ${esc(OP_LABELS[r.operator] || 'Contiene')} "${esc(r.pattern)}"</strong>
                                <small class="rule-cond-sub">${esc(TYPE_LABELS[r.txType] || 'Gasto')}${r.enabled ? '' : ' · Pausada'}</small>
                            </div>
                        </div>
                        <div class="rule-item-controls">
                            <button type="button" class="btn-icon-only rule-mini-btn" data-rule-act="up" ${idx === 0 ? 'disabled' : ''} title="Subir prioridad" aria-label="Subir prioridad">↑</button>
                            <button type="button" class="btn-icon-only rule-mini-btn" data-rule-act="down" ${idx === rules.length - 1 ? 'disabled' : ''} title="Bajar prioridad" aria-label="Bajar prioridad">↓</button>
                            <button type="button" class="btn-icon-only rule-mini-btn" data-rule-act="toggle" title="${r.enabled ? 'Pausar regla' : 'Activar regla'}" aria-label="${r.enabled ? 'Pausar regla' : 'Activar regla'}">${r.enabled ? '❚❚' : '▶'}</button>
                            <button type="button" class="btn-icon-only rule-mini-btn" data-rule-act="edit" title="Editar regla" aria-label="Editar regla">✎</button>
                            <button type="button" class="btn-icon-only rule-mini-btn is-danger" data-rule-act="delete" title="Eliminar regla" aria-label="Eliminar regla">✕</button>
                        </div>
                    </div>
                    <div class="rule-act-pills-row">${actionsBadges.join('')}</div>
                </div>
            `;
        }).join('');
    };

    const runLiveRuleTester = () => {
        const outEl = document.getElementById('lumen-rule-test-result');
        const inpEl = document.getElementById('lumen-rule-test-input');
        const typeEl = document.getElementById('lumen-rule-test-type');
        if (!outEl || !inpEl || !window.LumenRules) return;
        const sample = String(inpEl.value || '').trim();
        if (sample.length < 2) {
            outEl.innerHTML = '<small class="rule-test-hint">Escribe un comercio o texto de alerta arriba para comprobar qué regla se dispararía.</small>';
            return;
        }
        const hit = window.LumenRules.evaluateRulesForDraft({
            type: typeEl?.value || 'expense',
            merchant: sample,
            description: sample,
            rawText: sample
        });
        if (hit.matched) {
            outEl.innerHTML = `<div class="rule-test-hit"><strong>Coincidencia encontrada:</strong> ${esc(hit.reason)}</div>`;
        } else {
            outEl.innerHTML = `<div class="rule-test-miss">Sin coincidencia activa. Lumen usará tu historial habitual como respaldo.</div>`;
        }
    };

    const resetRuleForm = () => {
        _editingRuleId = '';
        const form = document.getElementById('lumen-rule-form');
        if (!form) return;
        form.reset();
        const catSel = document.getElementById('rule-inp-category');
        const accSel = document.getElementById('rule-inp-account');
        if (catSel) catSel.innerHTML = buildCategoryOptionsHtml('expense', '');
        if (accSel) accSel.innerHTML = buildAccountOptionsHtml('');
        const submitBtn = document.getElementById('rule-form-submit-btn');
        const cancelBtn = document.getElementById('rule-form-cancel-btn');
        if (submitBtn) submitBtn.textContent = 'Guardar regla';
        if (cancelBtn) cancelBtn.classList.add('hidden');
    };

    const loadRuleIntoForm = (rule) => {
        if (!rule) return;
        _editingRuleId = rule.id;
        const typeEl = document.getElementById('rule-inp-type');
        const fieldEl = document.getElementById('rule-inp-field');
        const opEl = document.getElementById('rule-inp-op');
        const patEl = document.getElementById('rule-inp-pattern');
        const catEl = document.getElementById('rule-inp-category');
        const accEl = document.getElementById('rule-inp-account');
        const tagEl = document.getElementById('rule-inp-tag');

        if (typeEl) typeEl.value = rule.txType || 'expense';
        if (fieldEl) fieldEl.value = rule.field || 'any';
        if (opEl) opEl.value = rule.operator || 'contains';
        if (patEl) patEl.value = rule.pattern || '';
        const fullCat = rule.category ? `${rule.category}::${rule.subcategory || 'General'}` : '';
        if (catEl) catEl.innerHTML = buildCategoryOptionsHtml(rule.txType || 'expense', fullCat);
        if (accEl) accEl.innerHTML = buildAccountOptionsHtml(rule.accountId || '');
        if (tagEl) tagEl.value = rule.tag || '';

        const submitBtn = document.getElementById('rule-form-submit-btn');
        const cancelBtn = document.getElementById('rule-form-cancel-btn');
        if (submitBtn) submitBtn.textContent = 'Actualizar regla';
        if (cancelBtn) cancelBtn.classList.remove('hidden');
        patEl?.focus();
    };

    const ensureRulesModal = () => {
        let modalEl = getModalEl();
        if (modalEl) return modalEl;

        const helpIcon = typeof window.renderIcon === 'function'
            ? window.renderIcon('help', 14)
            : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';

        modalEl = document.createElement('div');
        modalEl.id = 'classification-rules-modal';
        modalEl.className = 'modal hidden';
        modalEl.style.zIndex = '1490';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.setAttribute('aria-labelledby', 'classification-rules-title');
        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell" style="max-width:480px;">
                <div class="sim-sheet-head">
                    <button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                    <div class="sim-sheet-head-copy">
                        <h3 id="classification-rules-title">Reglas de clasificación</h3>
                        <small>Criterios locales en tu bóveda · se evalúan por orden de prioridad</small>
                    </div>
                    <div class="rules-head-actions">
                        <button type="button" id="rules-help-toggle-btn" class="sim-close-x rules-help-btn" title="¿Cómo funciona?" aria-label="¿Cómo funcionan las reglas de clasificación?">?</button>
                        <button type="button" id="close-classification-rules-modal" class="sim-close-x" aria-label="Cerrar">✕</button>
                    </div>
                </div>

                <div class="sim-sheet-body rules-modal-body">
                    <details id="rules-how-it-works-guide" class="pe-ia-guide rules-guide-accordion">
                        <summary>
                            <span style="display:inline-flex; align-items:center; gap:6px;">
                                ${helpIcon}
                                <span>¿Cómo funciona?</span>
                            </span>
                            <span style="color:var(--text-muted);">▾</span>
                        </summary>
                        <div class="rules-guide-content">
                            <p class="rules-guide-lead">
                                Define criterios propios una sola vez para que Lumen clasifique automáticamente tus gastos o ingresos cuando escribes en <b>(+)</b> o al recibir alertas de <b>Captura rápida móvil</b> (Apple Pay, SMS o Compartir).
                            </p>
                            <div class="rules-example-card">
                                <span class="rules-example-kicker">Ejemplo real paso a paso</span>
                                <div class="rules-example-step">
                                    <span class="rules-example-num">1</span>
                                    <div>
                                        <strong>Regla que guardas</strong>
                                        <small><b>Gasto</b> · <b>Comercio o texto</b> contiene <code>Supermercado</code> → Categoría <b>Alimentación › Mercado</b>, Cuenta <b>Cuenta Principal</b> y etiqueta <code>#hogar</code>.</small>
                                    </div>
                                </div>
                                <div class="rules-example-step">
                                    <span class="rules-example-num">2</span>
                                    <div>
                                        <strong>Movimiento que entra</strong>
                                        <small>Anotas en <b>(+)</b> o llega una alerta móvil: <i>"Compra en Supermercado Central por $ 84.500"</i>.</small>
                                    </div>
                                </div>
                                <div class="rules-example-step">
                                    <span class="rules-example-num">3</span>
                                    <div>
                                        <strong>Qué hace Lumen por ti</strong>
                                        <small>Prellena al instante <b>Alimentación › Mercado</b>, elige <b>Cuenta Principal</b>, añade <code>#hogar</code> y muestra el motivo exacto antes de guardar. Nunca modifica tus saldos sin tu confirmación.</small>
                                    </div>
                                </div>
                            </div>
                            <small class="rules-guide-footnote">- No distingue mayúsculas ni tildes. Si dos reglas coinciden, gana la que esté más arriba (puedes ordenarlas con ↑ y ↓).</small>
                        </div>
                    </details>

                    <form id="lumen-rule-form" class="data-form rules-form-card">
                        <div class="rules-form-kicker">Si el movimiento cumple</div>
                        <div class="form-row rules-grid-2">
                            <div class="form-group">
                                <label for="rule-inp-type">Tipo</label>
                                <select id="rule-inp-type" class="rule-native-select">
                                    <option value="expense">Gasto</option>
                                    <option value="income">Ingreso</option>
                                    <option value="any">Gasto o ingreso</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="rule-inp-field">Dónde buscar</label>
                                <select id="rule-inp-field" class="rule-native-select">
                                    <option value="any">Comercio o texto</option>
                                    <option value="merchant">Solo comercio</option>
                                    <option value="description">Solo descripción</option>
                                    <option value="raw">Texto de alerta</option>
                                </select>
                            </div>
                        </div>
                        <div class="form-row rules-grid-2">
                            <div class="form-group">
                                <label for="rule-inp-op">Condición</label>
                                <select id="rule-inp-op" class="rule-native-select">
                                    <option value="contains">Contiene</option>
                                    <option value="starts_with">Empieza por</option>
                                    <option value="equals">Es igual a</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="rule-inp-pattern">Texto clave</label>
                                <input type="text" id="rule-inp-pattern" maxlength="80" placeholder="Ej. Supermercado, Luz" required>
                            </div>
                        </div>

                        <div class="rules-form-kicker" style="margin-top:4px;">Aplicar automáticamente</div>
                        <div class="form-group">
                            <label for="rule-inp-category">Categoría / Subcategoría</label>
                            <select id="rule-inp-category" class="rule-native-select"></select>
                        </div>
                        <div class="form-row rules-grid-2">
                            <div class="form-group">
                                <label for="rule-inp-account">Cuenta / Tarjeta (opc.)</label>
                                <select id="rule-inp-account" class="rule-native-select"></select>
                            </div>
                            <div class="form-group">
                                <label for="rule-inp-tag">#Etiqueta (opc.)</label>
                                <input type="text" id="rule-inp-tag" maxlength="32" placeholder="Ej. hogar">
                            </div>
                        </div>

                        <div style="display:flex; gap:8px; margin-top:4px;">
                            <button type="submit" id="rule-form-submit-btn" class="btn btn-primary" style="flex:1; min-height:40px; font-size:0.8125rem;">Guardar regla</button>
                            <button type="button" id="rule-form-cancel-btn" class="btn btn-secondary hidden" style="min-height:40px; padding:0 12px; font-size:0.75rem;">Cancelar</button>
                        </div>
                    </form>

                    <div class="rules-tester-card">
                        <span class="rules-form-kicker">Probador local en vivo</span>
                        <div class="rules-tester-row">
                            <select id="lumen-rule-test-type" class="rule-native-select" aria-label="Tipo de movimiento de prueba">
                                <option value="expense">Gasto</option>
                                <option value="income">Ingreso</option>
                            </select>
                            <input type="text" id="lumen-rule-test-input" placeholder="Ej. Compra en Supermercado Central" aria-label="Texto de prueba para reglas">
                        </div>
                        <div id="lumen-rule-test-result" style="margin-top:8px;"></div>
                    </div>

                    <div class="rules-list-head">
                        <strong>Tus reglas activas</strong>
                        <small>Se aplica la primera coincidencia de arriba hacia abajo</small>
                    </div>
                    <div id="lumen-rules-list-body" class="rules-list-stack"></div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);

        modalEl.addEventListener('click', (ev) => {
            if (ev.target === modalEl || ev.target.closest('#close-classification-rules-modal')) {
                modalEl.classList.add('hidden');
                resetRuleForm();
                return;
            }
            if (ev.target.closest('#rules-help-toggle-btn')) {
                const guide = modalEl.querySelector('#rules-how-it-works-guide');
                if (guide) {
                    const willOpen = !guide.hasAttribute('open');
                    if (willOpen) guide.setAttribute('open', '');
                    else guide.removeAttribute('open');
                    if (willOpen) guide.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
                return;
            }
            if (ev.target.closest('#rule-form-cancel-btn')) {
                resetRuleForm();
                return;
            }
            const actBtn = ev.target.closest('[data-rule-act]');
            if (!actBtn || !window.LumenRules) return;
            const card = actBtn.closest('[data-rule-id]');
            const ruleId = card?.getAttribute('data-rule-id') || '';
            if (!ruleId) return;
            const act = actBtn.getAttribute('data-rule-act');
            if (act === 'up') {
                window.LumenRules.moveRulePriority(ruleId, -1);
                renderRulesListBody();
                runLiveRuleTester();
            } else if (act === 'down') {
                window.LumenRules.moveRulePriority(ruleId, 1);
                renderRulesListBody();
                runLiveRuleTester();
            } else if (act === 'toggle') {
                window.LumenRules.toggleRule(ruleId);
                renderRulesListBody();
                runLiveRuleTester();
            } else if (act === 'edit') {
                const found = window.LumenRules.getRulesList().find((r) => r.id === ruleId);
                if (found) loadRuleIntoForm(found);
            } else if (act === 'delete') {
                window.LumenRules.deleteRule(ruleId);
                if (_editingRuleId === ruleId) resetRuleForm();
                renderRulesListBody();
                runLiveRuleTester();
                window.showLumenToast?.('Regla eliminada', 'info');
            }
        });

        modalEl.querySelector('#rule-inp-type')?.addEventListener('change', (ev) => {
            const catSel = modalEl.querySelector('#rule-inp-category');
            if (catSel) catSel.innerHTML = buildCategoryOptionsHtml(ev.target.value, '');
        });

        modalEl.querySelector('#lumen-rule-form')?.addEventListener('submit', (ev) => {
            ev.preventDefault();
            if (!window.LumenRules) return;
            const fullCat = String(modalEl.querySelector('#rule-inp-category')?.value || '');
            const [category = '', subcategory = 'General'] = fullCat ? fullCat.split('::') : ['', ''];
            const res = window.LumenRules.upsertRule({
                id: _editingRuleId || undefined,
                txType: modalEl.querySelector('#rule-inp-type')?.value || 'expense',
                field: modalEl.querySelector('#rule-inp-field')?.value || 'any',
                operator: modalEl.querySelector('#rule-inp-op')?.value || 'contains',
                pattern: modalEl.querySelector('#rule-inp-pattern')?.value || '',
                category,
                subcategory,
                accountId: modalEl.querySelector('#rule-inp-account')?.value || '',
                tag: modalEl.querySelector('#rule-inp-tag')?.value || ''
            });
            if (!res.ok) {
                window.showLumenToast?.(res.reason || 'Revisa los datos de la regla.', 'warning');
                return;
            }
            const wasEdit = Boolean(_editingRuleId);
            resetRuleForm();
            renderRulesListBody();
            runLiveRuleTester();
            window.showLumenToast?.(wasEdit ? 'Regla actualizada' : 'Regla guardada en tu bóveda', 'success');
        });

        modalEl.querySelector('#lumen-rule-test-input')?.addEventListener('input', runLiveRuleTester);
        modalEl.querySelector('#lumen-rule-test-type')?.addEventListener('change', runLiveRuleTester);

        return modalEl;
    };

    window.openClassificationRulesModal = (prefill = null) => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        const modalEl = ensureRulesModal();
        resetRuleForm();
        if (prefill && typeof prefill === 'object') {
            const patEl = modalEl.querySelector('#rule-inp-pattern');
            const typeEl = modalEl.querySelector('#rule-inp-type');
            const fieldEl = modalEl.querySelector('#rule-inp-field');
            const catEl = modalEl.querySelector('#rule-inp-category');
            const nextType = (prefill.txType === 'income' || prefill.txType === 'any') ? prefill.txType : 'expense';
            if (typeEl) typeEl.value = nextType;
            if (catEl) catEl.innerHTML = buildCategoryOptionsHtml(nextType, prefill.categoryFull || '');
            if (fieldEl && prefill.field) fieldEl.value = prefill.field;
            if (patEl && prefill.pattern) patEl.value = String(prefill.pattern).trim().slice(0, 80);
        }
        renderRulesListBody();
        runLiveRuleTester();
        modalEl.classList.remove('hidden');
        if (prefill && prefill.pattern) {
            modalEl.querySelector('#rule-inp-category')?.focus();
        }
    };

    const bootViewReglas = () => {
        syncProfileRulesRowMeta();
        window.addEventListener('lumen:vault-locked', () => {
            _editingRuleId = '';
            getModalEl()?.remove();
            syncProfileRulesRowMeta();
        });
        window.addEventListener('lumen:vault-unlocked', () => {
            syncProfileRulesRowMeta();
        });
    };

    globalThis.LumenViewReglas = Object.freeze({
        openClassificationRulesModal: window.openClassificationRulesModal,
        syncProfileRulesRowMeta
    });

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootViewReglas, { once: true });
        else bootViewReglas();
    }
})();
/* === ADAPTADOR VISUAL-VIEWPORT IOS: REGLAS === */
(() => {
 if (typeof window === 'undefined' || typeof document === 'undefined') return;
 const isIosTouch = /iPhone|iPad|iPod/i.test(navigator.userAgent || '')
     || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
 if (!isIosTouch || !window.visualViewport) return;

 let vvRaf = null;
 const resetOrigin = () => {
     if ((window.scrollY || 0) !== 0 || (window.scrollX || 0) !== 0 || (document.documentElement?.scrollTop || 0) !== 0) {
         try { window.scrollTo(0, 0); } catch (_) {}
         if (document.documentElement) {
             document.documentElement.scrollTop = 0;
             document.documentElement.scrollLeft = 0;
         }
         if (document.body) {
             document.body.scrollTop = 0;
             document.body.scrollLeft = 0;
         }
     }
 };

 const clearVv = (modalEl) => {
     if (!modalEl) return;
     modalEl.removeAttribute('data-rules-vv');
     modalEl.removeAttribute('data-rules-ios-kb');
     modalEl.style.removeProperty('--rules-vv-top');
     modalEl.style.removeProperty('--rules-vv-height');
 };

 const syncVv = () => {
     vvRaf = null;
     const modalEl = document.getElementById('classification-rules-modal');
     if (!modalEl || modalEl.classList.contains('hidden')) {
         clearVv(modalEl);
         return;
     }
     const vv = window.visualViewport;
     if (!vv) return;
     const layoutH = window.innerHeight || document.documentElement?.clientHeight || vv.height;
     const activeEl = document.activeElement;
     const hasFocus = Boolean(
         activeEl && modalEl.contains(activeEl) &&
         (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT')
     );
     const kbHeight = Math.max(0, layoutH - vv.height);
     if (!hasFocus || kbHeight <= 95) {
         clearVv(modalEl);
         return;
     }

     resetOrigin();
     modalEl.setAttribute('data-rules-vv', '1');
     modalEl.setAttribute('data-rules-ios-kb', '1');
     modalEl.style.setProperty('--rules-vv-top', `${Math.max(0, Math.round(vv.offsetTop))}px`);
     modalEl.style.setProperty('--rules-vv-height', `${Math.max(240, Math.round(vv.height))}px`);

     const scroller = activeEl.closest('.sim-sheet-body, .modal-content');
     if (scroller) {
         const sr = scroller.getBoundingClientRect();
         const ir = activeEl.getBoundingClientRect();
         if (ir.bottom > sr.bottom - 18 || ir.top < sr.top + 12) {
             const delta = (ir.top - sr.top) - Math.max(36, sr.height * 0.3);
             scroller.scrollTop = Math.max(0, scroller.scrollTop + delta);
         }
     }
 };

 const queueVv = () => {
     if (vvRaf) return;
     vvRaf = requestAnimationFrame(syncVv);
 };

 window.visualViewport.addEventListener('resize', queueVv, { passive: true });
 window.visualViewport.addEventListener('scroll', queueVv, { passive: true });
 document.addEventListener('focusin', (ev) => {
     const m = document.getElementById('classification-rules-modal');
     if (m && !m.classList.contains('hidden') && m.contains(ev.target)) {
         setTimeout(queueVv, 45);
         setTimeout(queueVv, 180);
     }
 }, true);
 document.addEventListener('focusout', (ev) => {
    const modalAtBlur = document.getElementById('classification-rules-modal');
    if (!modalAtBlur || modalAtBlur.classList.contains('hidden')) return;
    if (!ev || !ev.target || !modalAtBlur.contains(ev.target)) return;
    const tag = String(ev.target.tagName || '').toUpperCase();
    const wasEditable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    const hadKb = modalAtBlur.hasAttribute('data-rules-ios-kb');
    setTimeout(() => {
        const m = document.getElementById('classification-rules-modal');
        const activeEl = document.activeElement;
        if (!m || m.classList.contains('hidden') || !activeEl || !m.contains(activeEl)) {
            clearVv(m);
            if (wasEditable && hadKb) resetOrigin();
        } else {
            queueVv();
        }
    }, 90);
}, true);
 window.addEventListener('lumen:vault-locked', () => {
     clearVv(document.getElementById('classification-rules-modal'));
 });
})();