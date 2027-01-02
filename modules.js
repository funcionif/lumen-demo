// ==========================================
// modules.js (v2.3.0 - Fintech Editorial)
// MODULOS ESPECIALIZADOS, ANALITICA Y SIMULADORES
// ==========================================


// ==========================================
// MODULO 15: RESPALDO CIFRADO (.LUMEN / .JSON), CIERRE DE ANO Y PREFERENCIAS DE PERFIL
// ==========================================
document.getElementById('import-file-input')?.removeAttribute('accept');
document.getElementById('btn-export-data')?.addEventListener('click', async () => {
    if (typeof window.runLumenEncryptedExport === 'function') {
        await window.runLumenEncryptedExport();
    }
});
document.getElementById('btn-import-trigger')?.addEventListener('click', () => {
    const inp = document.getElementById('import-file-input');
    if (inp) {
        inp.removeAttribute('accept');
        inp.click();
    }
});

const showBackupToast = (text, isError = false) => {
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const toast = document.createElement('div');
    toast.className = 'sw-toast';
    toast.style.gap = '7px';
    if (isError) {
        toast.style.background = 'var(--negative)';
        toast.style.boxShadow = '0 8px 24px rgba(239, 68, 68, 0.35)';
    }
    const iconSvg = isError
        ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`
        : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
    toast.innerHTML = `${iconSvg}<span>${esc(text)}</span>`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
};

window.openBentoSelectiveRestoreModal = (importedData, fileName = 'respaldo.json') => {
    const impFin = importedData?.finances || {};
    let currentFin = {};
    try {
        currentFin = JSON.parse(localStorage.getItem('myFinances') || '{}');
    } catch (_) {
        currentFin = (typeof financeData !== 'undefined') ? JSON.parse(JSON.stringify(financeData)) : {};
    }

    const txCount = Array.isArray(impFin.transactions) ? impFin.transactions.length : 0;
    const accCount = Array.isArray(impFin.customAccounts) ? impFin.customAccounts.length : 0;

    const expCats = Array.isArray(impFin.categories?.expense) ? impFin.categories.expense.length : 0;
    const incCats = Array.isArray(impFin.categories?.income) ? impFin.categories.income.length : 0;
    const totalCats = expCats + incCats;
    const budgetKeysCount = impFin.categoryBudgets ? Object.keys(impFin.categoryBudgets).length : 0;

    const pocketsCount = Array.isArray(impFin.pockets) ? impFin.pockets.length : 0;
    const cdtsCount = Array.isArray(importedData.cdts) ? importedData.cdts.length : 0;
    const subsCount = Array.isArray(impFin.subscriptions) ? impFin.subscriptions.length : 0;
    const assetsCount = Array.isArray(impFin.fixedAssets) ? impFin.fixedAssets.length : 0;
    const attachmentsList = Array.isArray(importedData.attachments) ? importedData.attachments : [];
    const attachmentsCount = attachmentsList.length;
    /* === AUDIT R90: SELECTIVE RESTORE HOGAR & RULES === */
    const hasSalary = Boolean(importedData.salary || importedData.taxParams || importedData.taxParamsByYear);
    const rulesCount = Array.isArray(impFin.classificationRules) ? impFin.classificationRules.length : 0;
    const hasHousehold = Boolean(impFin.householdSpace && typeof impFin.householdSpace === 'object' && (impFin.householdSpace.active || (Array.isArray(impFin.householdSpace.partnerEntries) && impFin.householdSpace.partnerEntries.length > 0) || (Array.isArray(impFin.householdSpace.settlements) && impFin.householdSpace.settlements.length > 0)));
    const hasHouseholdOrRules = Boolean(Array.isArray(impFin.classificationRules) || impFin.householdSpace);

    const profileName = importedData.auth?.name || '';
    const hasProfileOrPrefs = Boolean(
        importedData.auth ||
        importedData.theme ||
        importedData.colorMode ||
        importedData.widgetOrder !== undefined ||
        impFin.preferences ||
        impFin.tripMode ||
        impFin.exchangeRates
    );

    const modules = [
        {
            id: 'accounts',
            title: 'Cuentas, Tarjetas y Deudas',
            desc: accCount > 0 ? `${accCount} producto${accCount === 1 ? '' : 's'} registrado${accCount === 1 ? '' : 's'}` : 'Sin productos en el archivo',
            available: Array.isArray(impFin.customAccounts),
            checked: accCount > 0
        },
        {
            id: 'transactions',
            title: 'Movimientos e Historial',
            desc: txCount > 0 ? `${txCount} transacción${txCount === 1 ? '' : 'es'} registrada${txCount === 1 ? '' : 's'}` : 'Sin movimientos en el archivo',
            available: Array.isArray(impFin.transactions),
            checked: txCount > 0
        },
        ...(attachmentsCount > 0 ? [{
            id: 'attachments',
            title: 'Comprobantes y Fotos',
            desc: `${attachmentsCount} comprobante${attachmentsCount === 1 ? '' : 's'} cifrado${attachmentsCount === 1 ? '' : 's'} en el respaldo`,
            available: true,
            checked: true
        }] : []),
        {
            id: 'budgets',
            title: 'Presupuesto y Categorías',
            desc: totalCats > 0
                ? `${totalCats} categoría${totalCats === 1 ? '' : 's'}${budgetKeysCount > 0 ? ` y ${budgetKeysCount} presupuesto${budgetKeysCount === 1 ? '' : 's'}` : ''}`
                : 'Configuración de categorías',
            available: Boolean(impFin.categories || impFin.categoryBudgets || impFin.monthlyBudget !== undefined),
            checked: totalCats > 0 || budgetKeysCount > 0
        },
        {
            id: 'pockets',
            title: 'Bolsillos y Metas de Ahorro',
            desc: pocketsCount > 0 ? `${pocketsCount} bolsillo${pocketsCount === 1 ? '' : 's'} / meta${pocketsCount === 1 ? '' : 's'}` : 'Sin bolsillos ni metas',
            available: Array.isArray(impFin.pockets),
            checked: pocketsCount > 0
        },
        {
            id: 'cdts',
            title: 'CDT y CDAT (Renta Fija)',
            desc: cdtsCount > 0 ? `${cdtsCount} título${cdtsCount === 1 ? '' : 's'} de inversión` : 'No incluido en este archivo',
            available: Array.isArray(importedData.cdts),
            checked: cdtsCount > 0
        },
        {
            id: 'subscriptions',
            title: 'Suscripciones y Pagos Recurrentes',
            desc: subsCount > 0 ? `${subsCount} suscripción${subsCount === 1 ? '' : 'es'} configurada${subsCount === 1 ? '' : 's'}` : 'Sin suscripciones',
            available: Array.isArray(impFin.subscriptions),
            checked: subsCount > 0
        },
        {
            id: 'assets',
            title: 'Activos, Patrimonio y Metas Salud',
            desc: assetsCount > 0 ? `${assetsCount} activo${assetsCount === 1 ? '' : 's'} registrado${assetsCount === 1 ? '' : 's'} y metas` : 'Metas de salud y plan de deudas',
            available: Boolean(impFin.fixedAssets || impFin.healthGoals || impFin.plannerExtras),
            checked: assetsCount > 0
        },
        {
            id: 'household_rules',
            title: 'Espacio Hogar y Reglas de Clasificaci\u00f3n',
            desc: (hasHousehold || rulesCount > 0)
                ? `${hasHousehold ? 'Espacio Hogar configurado' : 'Sin Espacio Hogar'}${rulesCount > 0 ? ` \u00b7 ${rulesCount} regla${rulesCount === 1 ? '' : 's'}` : ''}`
                : 'Sin reglas ni espacio compartido en este archivo',
            available: hasHouseholdOrRules,
            checked: hasHousehold || rulesCount > 0
        },
        {
            id: 'payroll',
            title: 'Nómina y Parámetros Legales',
            desc: hasSalary ? 'Salario, pagos no salariales y tabla UVT' : 'No incluido en este archivo',
            available: hasSalary,
            checked: hasSalary
        },
        {
            id: 'preferences',
            title: 'Perfil, Tema y Preferencias (sin PIN)',
            desc: profileName ? `Usuario "${profileName}", tema, widgets y divisas (conserva tu PIN actual)` : 'Nombre, tema, widgets y divisas (conserva tu PIN actual)',
            available: hasProfileOrPrefs,
            checked: hasProfileOrPrefs
        }
    ];

    const applySelectiveRestore = async (selectedIds) => {
        if (window.LumenSecurity?.isVaultLocked?.()) {
            showBackupToast('Desbloquea la bóveda antes de restaurar un respaldo.', true);
            return;
        }

        // 1. Instantánea previa para rollback transaccional si ocurre cualquier error
        const rollbackKeys = [
            'myFinances', 'lumen_cdts_v1', 'myFinancesSalary', 'myFinancesTaxParams', 'myFinancesTaxParamsByYear',
            'myFinancesAuth', 'myFinancesTheme', 'myFinancesHarmonyV1', 'myFinancesColorMode',
            'myFinancesNavConfig', 'myFinancesWidgetOrder', 'myFinancesAnalyticsOrder'
        ];
        const snapshotBefore = new Map();
        rollbackKeys.forEach((k) => snapshotBefore.set(k, localStorage.getItem(k)));

        // 2. Preparar y validar estructura completa en memoria antes de escribir en almacenamiento
        const rawMergedFin = { ...currentFin };
        if (selectedIds.includes('accounts')) {
            if (Array.isArray(impFin.customAccounts)) rawMergedFin.customAccounts = impFin.customAccounts;
            if (impFin.hideZeroAccounts !== undefined) rawMergedFin.hideZeroAccounts = impFin.hideZeroAccounts;
        }
        if (selectedIds.includes('transactions')) {
            if (Array.isArray(impFin.transactions)) {
                rawMergedFin.transactions = impFin.transactions;
                if (!selectedIds.includes('accounts') && Array.isArray(impFin.customAccounts)) {
                    const existingAccIds = new Set((rawMergedFin.customAccounts || []).map(a => String(a?.id)));
                    const refIds = new Set();
                    impFin.transactions.forEach(t => { if (t?.account) refIds.add(String(t.account)); if (t?.toAccount) refIds.add(String(t.toAccount)); });
                    impFin.customAccounts.forEach(a => {
                        if (a && a.id && refIds.has(String(a.id)) && !existingAccIds.has(String(a.id))) {
                            if (!Array.isArray(rawMergedFin.customAccounts)) rawMergedFin.customAccounts = [];
                            rawMergedFin.customAccounts.push(a);
                            existingAccIds.add(String(a.id));
                        }
                    });
                }
            }
            if (Array.isArray(impFin.templates)) rawMergedFin.templates = impFin.templates;
            if (Array.isArray(impFin.dismissedAlerts)) rawMergedFin.dismissedAlerts = impFin.dismissedAlerts;
        }
        if (selectedIds.includes('budgets')) {
            if (impFin.categories !== undefined) rawMergedFin.categories = impFin.categories;
            if (impFin.categoryBudgets !== undefined) rawMergedFin.categoryBudgets = impFin.categoryBudgets;
            if (impFin.monthlyBudget !== undefined) rawMergedFin.monthlyBudget = impFin.monthlyBudget;
        }
        if (selectedIds.includes('pockets') && Array.isArray(impFin.pockets)) {
            rawMergedFin.pockets = impFin.pockets;
        }
        if (selectedIds.includes('subscriptions') && Array.isArray(impFin.subscriptions)) {
            rawMergedFin.subscriptions = impFin.subscriptions;
        }
        if (selectedIds.includes('assets')) {
            if (Array.isArray(impFin.fixedAssets)) rawMergedFin.fixedAssets = impFin.fixedAssets;
            if (impFin.healthGoals !== undefined) rawMergedFin.healthGoals = impFin.healthGoals;
            if (impFin.plannerExtras !== undefined) rawMergedFin.plannerExtras = impFin.plannerExtras;
            if (impFin.creditScoreCalibration !== undefined) rawMergedFin.creditScoreCalibration = impFin.creditScoreCalibration;
        }
        if (selectedIds.includes('household_rules')) {
            if (Array.isArray(impFin.classificationRules)) rawMergedFin.classificationRules = impFin.classificationRules;
            if (impFin.householdSpace !== undefined) rawMergedFin.householdSpace = impFin.householdSpace;
        }
        if (selectedIds.includes('preferences')) {
            if (impFin.preferences !== undefined) rawMergedFin.preferences = impFin.preferences;
            if (impFin.tripMode !== undefined) rawMergedFin.tripMode = impFin.tripMode;
            if (impFin.exchangeRates !== undefined) rawMergedFin.exchangeRates = impFin.exchangeRates;
            if (impFin.useCompactNumbers !== undefined) rawMergedFin.useCompactNumbers = impFin.useCompactNumbers;
        }

        let mergedFin = rawMergedFin;
        let serializedMergedFin = '';
        try {
            mergedFin = window.LumenSecurity?.sanitizeFinancePayload
                ? window.LumenSecurity.sanitizeFinancePayload(rawMergedFin)
                : rawMergedFin;
            serializedMergedFin = JSON.stringify(mergedFin);
        } catch (valErr) {
            showBackupToast(valErr?.message || 'El respaldo contiene estructuras inválidas.', true);
            return;
        }

        // 3. Aplicación atómica con reversión garantizada ante fallos de cuota o base de datos
        try {
            if (selectedIds.includes('transactions') && Array.isArray(importedData.archivedTransactions) && importedData.archivedTransactions.length > 0 && typeof saveToArchiveDB === 'function') {
                await saveToArchiveDB(importedData.archivedTransactions);
            }

            let restoredAttOk = 0;
            let restoredAttFail = 0;
            if (selectedIds.includes('attachments') && attachmentsCount > 0 && typeof window.LumenDB?.putAttachment === 'function') {
                for (const att of attachmentsList) {
                    if (!att || !att.id || typeof att.dataB64 !== 'string' || !att.dataB64) {
                        restoredAttFail += 1;
                        continue;
                    }
                    try {
                        const bin = atob(att.dataB64);
                        const bytes = new Uint8Array(bin.length);
                        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
                        const safeMime = /^image\/(?:jpeg|jpg|png|webp)$/i.test(String(att.mimeType || ''))
                            ? String(att.mimeType)
                            : 'image/jpeg';
                        const blob = new Blob([bytes], { type: safeMime });
                        await window.LumenDB.putAttachment(String(att.id), blob, {
                            name: att.name || att.id,
                            mimeType: safeMime,
                            txId: att.txId ? String(att.txId) : null,
                            createdAt: Number(att.createdAt) || Date.now()
                        });
                        restoredAttOk += 1;
                    } catch (_) {
                        restoredAttFail += 1;
                    }
                }
            }

            localStorage.setItem('myFinances', serializedMergedFin);
            if (typeof financeData === 'object' && financeData) {
                Object.keys(financeData).forEach((k) => delete financeData[k]);
                Object.assign(financeData, mergedFin);
                if (typeof syncCxcRealizedIncomes === 'function' && syncCxcRealizedIncomes()) {
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                }
            }

            if (selectedIds.includes('cdts') && Array.isArray(importedData.cdts)) {
                localStorage.setItem('lumen_cdts_v1', JSON.stringify(importedData.cdts));
            }
            if (selectedIds.includes('payroll')) {
                if (importedData.salary) localStorage.setItem('myFinancesSalary', JSON.stringify(importedData.salary));
                if (importedData.taxParams) localStorage.setItem('myFinancesTaxParams', JSON.stringify(importedData.taxParams));
                if (importedData.taxParamsByYear && typeof importedData.taxParamsByYear === 'object') {
                    localStorage.setItem('myFinancesTaxParamsByYear', JSON.stringify(importedData.taxParamsByYear));
                }
            }
            if (selectedIds.includes('preferences')) {
                if (importedData.auth && typeof importedData.auth === 'object') {
                    const currentAuth = JSON.parse(localStorage.getItem('myFinancesAuth') || 'null');
                    if (currentAuth) {
                        if (typeof importedData.auth.name === 'string' && importedData.auth.name.trim()) {
                            currentAuth.name = importedData.auth.name.trim().slice(0, 80);
                        }
                        if (typeof importedData.auth.avatar === 'string' && /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(importedData.auth.avatar) && importedData.auth.avatar.length <= 280000) {
                            currentAuth.avatar = importedData.auth.avatar;
                        }
                        localStorage.setItem('myFinancesAuth', JSON.stringify(currentAuth));
                    }
                }
                if (mergedFin.preferences?.harmonyTheme && typeof mergedFin.preferences.harmonyTheme === 'object') {
                    localStorage.setItem('myFinancesHarmonyV1', JSON.stringify(mergedFin.preferences.harmonyTheme));
                }
                if (typeof importedData.theme === 'string' && (/^#[0-9a-fA-F]{6}$/.test(importedData.theme) || /^[a-z0-9_-]{2,24}$/i.test(importedData.theme))) {
                    localStorage.setItem('myFinancesTheme', importedData.theme);
                }
                if (['light', 'dark', 'black', 'auto'].includes(importedData.colorMode)) {
                    localStorage.setItem('myFinancesColorMode', importedData.colorMode);
                }
                const selNavCfg = importedData.navConfig || impFin?.preferences?.navBar;
                if (selNavCfg && typeof window.sanitizeNavBarConfig === 'function') {
                    localStorage.setItem('myFinancesNavConfig', JSON.stringify(window.sanitizeNavBarConfig(selNavCfg)));
                }
                if (importedData.widgetOrder !== undefined) {
                    if (importedData.widgetOrder === null) localStorage.removeItem('myFinancesWidgetOrder');
                    else localStorage.setItem('myFinancesWidgetOrder', JSON.stringify(importedData.widgetOrder));
                }
                if (importedData.analyticsOrder !== undefined) {
                    if (importedData.analyticsOrder === null) localStorage.removeItem('myFinancesAnalyticsOrder');
                    else localStorage.setItem('myFinancesAnalyticsOrder', JSON.stringify(importedData.analyticsOrder));
                }
            }

            await window.LumenSecurity?.flushVault?.();
            await window.LumenDB?.flush?.();
            if (typeof showBackupToast === 'function') {
                if (restoredAttFail > 0) {
                    showBackupToast(`Restaurado con aviso: ${restoredAttOk}/${attachmentsCount} comprobantes recuperados`, true);
                } else {
                    const attNote = restoredAttOk > 0 ? ` (${restoredAttOk} comprobante${restoredAttOk === 1 ? '' : 's'})` : '';
                    showBackupToast(`Se restauraron ${selectedIds.length} módulo${selectedIds.length === 1 ? '' : 's'}${attNote} correctamente`);
                }
            }
            setTimeout(() => {
                window.location.reload();
            }, 450);
        } catch (restoreErr) {
            snapshotBefore.forEach((prevVal, key) => {
                try {
                    if (prevVal === null || prevVal === undefined) localStorage.removeItem(key);
                    else localStorage.setItem(key, prevVal);
                } catch (_) {}
            });
            await window.LumenSecurity?.flushVault?.().catch(() => {});
            await window.LumenDB?.flush?.().catch(() => {});
            showBackupToast(restoreErr?.message || 'No se pudo completar la restauración. Tus datos previos están intactos.', true);
        }
    };

    let modalEl = document.getElementById('bento-selective-restore-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'bento-selective-restore-modal';
        modalEl.className = 'modal hidden';
        modalEl.style.cssText = 'z-index: 9996; align-items: flex-end; justify-content: center; padding: 0;';
        document.body.appendChild(modalEl);

        let pressedBackdrop = false;
        modalEl.addEventListener('pointerdown', (e) => {
            pressedBackdrop = (e.target === modalEl);
        });
        modalEl.addEventListener('click', (e) => {
            if (e.target === modalEl && pressedBackdrop) {
                e.stopPropagation();
                modalEl.classList.add('hidden');
            }
            pressedBackdrop = false;
        });
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const itemsHtml = modules.map((m) => `
        <label style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:11px 12px; border-radius:14px; background:var(--card-inner-bg); border:1px solid var(--border-color); cursor:${m.available ? 'pointer' : 'not-allowed'}; opacity:${m.available ? '1' : '0.52'}; transition:all 0.15s ease;">
            <div style="min-width:0; flex:1;">
                <strong style="display:block; font-size:0.8125rem; font-weight:800; color:var(--text-main); line-height:1.25;">${esc(m.title)}</strong>
                <small style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(m.desc)}</small>
            </div>
            <input type="checkbox" class="bento-restore-check" value="${m.id}" ${m.available && m.checked ? 'checked' : ''} ${m.available ? '' : 'disabled'} style="width:20px; height:20px; accent-color:var(--accent); cursor:pointer; flex-shrink:0;">
        </label>
    `).join('');

    modalEl.innerHTML = `
        <div class="modal-content" style="width: 100%; max-width: 460px; height: auto; max-height: 86dvh; min-height: 0; margin: 0 auto; border-radius: 26px 26px 0 0; padding: 10px 18px calc(20px + env(safe-area-inset-bottom, 0px)) 18px; background: var(--modal-bg); border-top: 1px solid var(--border-color); box-shadow: 0 -10px 35px rgba(0,0,0,0.18); display: flex; flex-direction: column;">
            <div style="width: 38px; height: 4px; border-radius: 99px; background: var(--border-color); margin: 0 auto 12px auto; flex-shrink: 0;"></div>
            
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; flex-shrink: 0;">
                <div style="display: flex; align-items: center; gap: 10px; min-width: 0;">
                    <span style="width: 38px; height: 38px; border-radius: 12px; background: var(--accent-soft); color: var(--accent); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;">
                        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    </span>
                    <div style="min-width: 0;">
                        <h3 style="margin: 0; font-size: max(16px, 1rem); font-weight: 800; color: var(--text-main); letter-spacing: -0.2px;">Restauración Selectiva</h3>
                        <p style="margin: 2px 0 0 0; font-size: 0.7188rem; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">Archivo: ${esc(fileName)}</p>
                    </div>
                </div>
                <button type="button" id="btn-toggle-all-restore" style="padding: 6px 11px; border-radius: 99px; border: 1px solid var(--border-color); background: var(--card-inner-bg); color: var(--accent); font-size: 0.7188rem; font-weight: 800; cursor: pointer; flex-shrink: 0;">Marcar todo</button>
            </div>

            <p style="margin: 0 0 10px 0; font-size: 0.75rem; color: var(--text-muted); line-height: 1.35; flex-shrink: 0;">
                Elige qué módulos deseas reemplazar. Los módulos desmarcados conservarán tus datos actuales.
            </p>

            <div style="flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding-right: 2px; margin-bottom: 10px; -webkit-overflow-scrolling: touch;">
                ${itemsHtml}
            </div>

            <div id="bento-restore-orphan-warn" class="hidden" style="margin-bottom: 10px; padding: 8px 10px; border-radius: 10px; background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.35); color: #d97706; font-size: 0.6875rem; line-height: 1.35; flex-shrink: 0;">
                <b>Recomendación:</b> Estás restaurando <b>Movimientos</b> sin <b>Cuentas</b>. Si alguna cuenta del respaldo no existe en este dispositivo, esos movimientos quedarán huérfanos.
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1.35fr; gap: 10px; flex-shrink: 0;">
                <button type="button" id="btn-cancel-selective-restore" style="padding: 13px; border-radius: 14px; border: 1px solid var(--border-color); background: var(--card-inner-bg); color: var(--text-main); font-size: 0.8438rem; font-weight: 700; cursor: pointer;">Cancelar</button>
                <button type="button" id="btn-confirm-selective-restore" style="padding: 13px; border-radius: 14px; border: none; background: var(--accent); color: #ffffff; font-size: 0.8438rem; font-weight: 800; cursor: pointer; box-shadow: 0 4px 14px color-mix(in srgb, var(--accent) 32%, transparent);">Restaurar selección</button>
            </div>
        </div>
    `;

    const checks = Array.from(modalEl.querySelectorAll('.bento-restore-check:not(:disabled)'));
    const toggleAllBtn = modalEl.querySelector('#btn-toggle-all-restore');
    const confirmBtn = modalEl.querySelector('#btn-confirm-selective-restore');

    const syncState = () => {
        const selectedVals = checks.filter(c => c.checked).map(c => c.value);
        const selectedCount = selectedVals.length;
        const allChecked = selectedCount === checks.length && checks.length > 0;
        const orphanWarn = modalEl.querySelector('#bento-restore-orphan-warn');
        if (orphanWarn) {
            orphanWarn.classList.toggle('hidden', !(selectedVals.includes('transactions') && !selectedVals.includes('accounts')));
        }
        if (toggleAllBtn) toggleAllBtn.textContent = allChecked ? 'Desmarcar' : 'Marcar todo';
        if (confirmBtn) {
            confirmBtn.disabled = selectedCount === 0;
            confirmBtn.style.opacity = selectedCount === 0 ? '0.5' : '1';
            confirmBtn.textContent = selectedCount > 0 ? `Restaurar (${selectedCount})` : 'Selecciona un módulo';
        }
    };

    checks.forEach(c => c.addEventListener('change', syncState));

    toggleAllBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const shouldCheck = !checks.every(c => c.checked);
        checks.forEach(c => { c.checked = shouldCheck; });
        syncState();
    });

    modalEl.querySelector('#btn-cancel-selective-restore')?.addEventListener('click', (e) => {
        e.stopPropagation();
        modalEl.classList.add('hidden');
    });

    confirmBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const selectedIds = checks.filter(c => c.checked).map(c => c.value);
        if (selectedIds.length === 0) return;
        modalEl.classList.add('hidden');
        applySelectiveRestore(selectedIds);
    });

    syncState();
    modalEl.classList.remove('hidden');
};

document.getElementById('import-file-input')?.addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
        const bundle = await window.runLumenEncryptedImport(file);
        if (bundle && bundle.finances && typeof bundle.finances === 'object') {
            window.openBentoSelectiveRestoreModal(bundle, file.name);
        }
    } catch (error) {
        if (typeof showBackupToast === 'function') {
            showBackupToast(error?.message || 'Contraseña incorrecta o respaldo inválido', true);
        }
    } finally {
        event.target.value = '';
    }
});

const parseCSVLine = (line, delimiter) => {
    const res = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                cur += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === delimiter && !inQuotes) {
            res.push(cur.trim());
            cur = '';
        } else {
            cur += ch;
        }
    }
    res.push(cur.trim());
    return res;
};
const parseFlexibleDate = (rawStr) => {
    if (!rawStr) return null;
    const clean = String(rawStr).trim().split(' ')[0];
    const buildSafeLocal = (y, m, d) => {
        if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
        const dt = new Date(y, m - 1, d, 12, 0, 0);
        return (dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) ? dt : null;
    };
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(clean)) {
        const [y, m, d] = clean.split('-').map(Number);
        return buildSafeLocal(y, m, d);
    }
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(clean)) {
        const [d, m, y] = clean.split('/').map(Number);
        return buildSafeLocal(y, m, d);
    }
    return null;
};

const getActiveCsvDelimiter = () => (financeData?.preferences?.csvDelimiter === ',' ? ',' : ';');

const syncCsvDelimiterUI = () => {
    const activeDelim = getActiveCsvDelimiter();
    document.querySelectorAll('#csv-delimiter-segmented [data-csv-delim]').forEach((btn) => {
        const isAct = btn.getAttribute('data-csv-delim') === activeDelim;
        btn.classList.toggle('active', isAct);
        btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });
};

document.getElementById('csv-delimiter-segmented')?.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-csv-delim]');
    if (!btn) return;
    const delim = btn.getAttribute('data-csv-delim') === ',' ? ',' : ';';
    if (!financeData.preferences) financeData.preferences = {};
    financeData.preferences.csvDelimiter = delim;
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    syncCsvDelimiterUI();
});

(() => {
    const bkView = document.getElementById('profile-backup-view');
    if (bkView && !bkView.dataset.csvDelimBound) {
        bkView.dataset.csvDelimBound = '1';
        new MutationObserver(() => {
            if (!bkView.classList.contains('hidden')) syncCsvDelimiterUI();
        }).observe(bkView, { attributes: true, attributeFilter: ['class'] });
    }
    syncCsvDelimiterUI();
})();

const syncExcelEncryptToggleUI = () => {
    const encOn = !!document.getElementById('csv-export-encrypt-check')?.checked;
    const badge = document.getElementById('csv-export-format-badge');
    const lbl = document.getElementById('btn-export-excel-csv-label');
    if (badge) badge.textContent = encOn ? '.zip con clave' : '.csv UTF-8';
    if (lbl) lbl.textContent = encOn ? 'Elegir periodo y exportar (.zip)' : 'Elegir periodo y exportar (.csv)';
};
document.getElementById('csv-export-encrypt-check')?.addEventListener('change', syncExcelEncryptToggleUI);
document.getElementById('import-csv-input')?.setAttribute('accept', '.csv,.lumen-csv,text/csv,application/json');
syncExcelEncryptToggleUI();

// Compresor y cifrador local .ZIP estándar (Deflate + ZipCrypto PKWARE 2.0)
// Compatible nativamente con WinRAR, 7-Zip, Explorador de Windows, macOS, Android e iOS.
const _LUMEN_ZIP_CRC32_TABLE = (() => {
    const tbl = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) {
            c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        }
        tbl[i] = c >>> 0;
    }
    return tbl;
})();

const _computeZipCrc32 = (u8) => {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) {
        crc = ((crc >>> 8) ^ _LUMEN_ZIP_CRC32_TABLE[(crc ^ u8[i]) & 0xFF]) >>> 0;
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
};

const buildLumenCsvZipBlob = async (innerCsvName, csvTextWithBom, password = '') => {
    const enc = new TextEncoder();
    const plainBytes = enc.encode(String(csvTextWithBom || ''));
    const uncompSize = plainBytes.length >>> 0;
    const crc = _computeZipCrc32(plainBytes);

    let payloadBytes = plainBytes;
    let compMethod = 0; // 0 = STORE, 8 = DEFLATE
    if (typeof CompressionStream === 'function' && plainBytes.length > 64) {
        try {
            const cs = new CompressionStream('deflate-raw');
            const readPromise = new Response(cs.readable).arrayBuffer();
            const writer = cs.writable.getWriter();
            writer.write(plainBytes).catch(() => {});
            writer.close().catch(() => {});
            const defBuf = await readPromise;
            const defBytes = new Uint8Array(defBuf);
            if (defBytes.length > 0 && defBytes.length < plainBytes.length) {
                payloadBytes = defBytes;
                compMethod = 8;
            }
        } catch (_) {
            payloadBytes = plainBytes;
            compMethod = 0;
        }
    }

    const hasPwd = Boolean(password && String(password).length > 0);
    let bodyBytes = payloadBytes;

    if (hasPwd) {
        let k0 = 0x12345678 >>> 0;
        let k1 = 0x23456789 >>> 0;
        let k2 = 0x34567890 >>> 0;
        const crcStep = (c, b) => (((c >>> 8) ^ _LUMEN_ZIP_CRC32_TABLE[(c ^ b) & 0xFF]) >>> 0);
        const updateKeys = (byteVal) => {
            k0 = crcStep(k0, byteVal & 0xFF);
            k1 = (Math.imul((k1 + (k0 & 0xFF)) >>> 0, 134775813) + 1) >>> 0;
            k2 = crcStep(k2, (k1 >>> 24) & 0xFF);
        };
        const streamByte = () => {
            const temp = ((k2 & 0xFFFF) | 2) >>> 0;
            return (Math.imul(temp, temp ^ 1) >>> 8) & 0xFF;
        };

        const pwBytes = enc.encode(String(password));
        for (let i = 0; i < pwBytes.length; i++) updateKeys(pwBytes[i]);

        const headerPlain = new Uint8Array(12);
        const rnd = new Uint8Array(10);
        if (globalThis.crypto?.getRandomValues) {
            globalThis.crypto.getRandomValues(rnd);
        } else {
            for (let i = 0; i < 10; i++) rnd[i] = (Math.random() * 256) & 0xFF;
        }
        headerPlain.set(rnd, 0);
        headerPlain[10] = (crc >>> 16) & 0xFF;
        headerPlain[11] = (crc >>> 24) & 0xFF;

        const outEnc = new Uint8Array(12 + payloadBytes.length);
        for (let i = 0; i < 12; i++) {
            const p = headerPlain[i];
            const c = p ^ streamByte();
            updateKeys(p);
            outEnc[i] = c;
        }
        for (let i = 0; i < payloadBytes.length; i++) {
            const p = payloadBytes[i];
            const c = p ^ streamByte();
            updateKeys(p);
            outEnc[12 + i] = c;
        }
        bodyBytes = outEnc;
    }

    const safeInnerName = String(innerCsvName || 'Movimientos_Lumen.csv').replace(/[\\/:*?"<>|]+/g, '_');
    const nameBytes = enc.encode(safeInnerName);
    const compSize = bodyBytes.length >>> 0;
    const flags = 0x0800 | (hasPwd ? 0x0001 : 0x0000);

    const now = new Date();
    const dosTime = (((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31)) & 0xFFFF;
    const dosDate = ((((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31)) & 0xFFFF;

    const localHdrLen = 30 + nameBytes.length;
    const cdHdrLen = 46 + nameBytes.length;
    const zipBytes = new Uint8Array(localHdrLen + compSize + cdHdrLen + 22);
    const dv = new DataView(zipBytes.buffer);

    let p = 0;
    dv.setUint32(p, 0x04034b50, true); p += 4;
    dv.setUint16(p, 20, true);         p += 2;
    dv.setUint16(p, flags, true);      p += 2;
    dv.setUint16(p, compMethod, true); p += 2;
    dv.setUint16(p, dosTime, true);    p += 2;
    dv.setUint16(p, dosDate, true);    p += 2;
    dv.setUint32(p, crc, true);        p += 4;
    dv.setUint32(p, compSize, true);   p += 4;
    dv.setUint32(p, uncompSize, true); p += 4;
    dv.setUint16(p, nameBytes.length, true); p += 2;
    dv.setUint16(p, 0, true);          p += 2;
    zipBytes.set(nameBytes, p);        p += nameBytes.length;

    zipBytes.set(bodyBytes, p);        p += compSize;

    const cdOffset = p;
    dv.setUint32(p, 0x02014b50, true); p += 4;
    dv.setUint16(p, 20, true);         p += 2;
    dv.setUint16(p, 20, true);         p += 2;
    dv.setUint16(p, flags, true);      p += 2;
    dv.setUint16(p, compMethod, true); p += 2;
    dv.setUint16(p, dosTime, true);    p += 2;
    dv.setUint16(p, dosDate, true);    p += 2;
    dv.setUint32(p, crc, true);        p += 4;
    dv.setUint32(p, compSize, true);   p += 4;
    dv.setUint32(p, uncompSize, true); p += 4;
    dv.setUint16(p, nameBytes.length, true); p += 2;
    dv.setUint16(p, 0, true);          p += 2;
    dv.setUint16(p, 0, true);          p += 2;
    dv.setUint16(p, 0, true);          p += 2;
    dv.setUint16(p, 0, true);          p += 2;
    dv.setUint32(p, 0x00000020, true); p += 4;
    dv.setUint32(p, 0, true);          p += 4;
    zipBytes.set(nameBytes, p);        p += nameBytes.length;

    dv.setUint32(p, 0x06054b50, true); p += 4;
    dv.setUint16(p, 0, true);          p += 2;
    dv.setUint16(p, 0, true);          p += 2;
    dv.setUint16(p, 1, true);          p += 2;
    dv.setUint16(p, 1, true);          p += 2;
    dv.setUint32(p, cdHdrLen, true);   p += 4;
    dv.setUint32(p, cdOffset, true);   p += 4;
    dv.setUint16(p, 0, true);          p += 2;

    return new Blob([zipBytes], { type: 'application/zip' });
};

const _fmtLocalIso = (dt) => {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const _resolveExportTxDateMeta = (t) => {
    const rawId = Number(t?.id);
    if (Number.isFinite(rawId) && rawId > 946684800000 && rawId < 4102444800000) {
        const dt = new Date(rawId);
        if (!Number.isNaN(dt.getTime())) {
            return {
                isoDate: _fmtLocalIso(dt),
                hhmm: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
            };
        }
    }
    if (typeof getTxEffectiveDateObj === 'function') {
        const dt = getTxEffectiveDateObj(t, new Date());
        if (dt instanceof Date && !Number.isNaN(dt.getTime())) {
            return {
                isoDate: _fmtLocalIso(dt),
                hhmm: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
            };
        }
    }
    const fallbackMonth = /^\d{4}-\d{2}$/.test(String(t?.monthId || '')) ? String(t.monthId) : _fmtLocalIso(new Date()).slice(0, 7);
    return { isoDate: `${fallbackMonth}-01`, hhmm: '12:00' };
};

const _collectAllTransactionsForExcel = async () => {
    const active = (financeData.transactions || []).filter((t) => t && !t.isDeleted);
    let archived = [];
    if (typeof getArchivedTransactions === 'function') {
        try {
            archived = (await getArchivedTransactions(null)) || [];
        } catch (_) {
            archived = [];
        }
    }
    const archivedYears = new Set();
    archived.forEach((t) => {
        const m = _resolveExportTxDateMeta(t);
        archivedYears.add(m.isoDate.slice(0, 4));
    });

    const seenIds = new Set();
    const merged = [];
    active.forEach((t) => {
        if (t.isAdjustment) {
            const consolMatch = /^Saldo Consolidado Cierre (\d{4})$/.exec(String(t.description || ''));
            if (consolMatch && archivedYears.has(consolMatch[1])) return;
        }
        const key = String(t.id ?? '');
        if (key) seenIds.add(key);
        merged.push({ tx: t, ..._resolveExportTxDateMeta(t) });
    });

    archived.forEach((t) => {
        if (!t || t.isDeleted) return;
        const key = String(t.id ?? '');
        if (key && seenIds.has(key)) return;
        if (key) seenIds.add(key);
        merged.push({ tx: t, ..._resolveExportTxDateMeta(t) });
    });

    merged.sort((a, b) => (b.isoDate.localeCompare(a.isoDate)) || ((Number(b.tx.id) || 0) - (Number(a.tx.id) || 0)));
    return merged;
};

const _exportTransactionsSubsetToExcel = async (records, fileSlug, zipPassword = '') => {
    if (!Array.isArray(records) || records.length === 0) {
        if (typeof showCsvToast === 'function') showCsvToast('No hay movimientos registrados en el periodo elegido', true);
        return false;
    }

    const delim = getActiveCsvDelimiter();
    const useCommaDec = delim === ';';
    const escCell = (val) => {
        const raw = window.LumenSecurity?.sanitizeCsvCell
            ? window.LumenSecurity.sanitizeCsvCell(val)
            : String(val ?? '').replace(/[\r\n]+/g, ' ').trim().replace(/^[=+\-@\t\r]/, (m) => `'${m}`);
        return `"${String(raw).replace(/"/g, '""')}"`;
    };
    const fmtNum = (n) => {
        const s = round2(Number(n) || 0).toFixed(2);
        return useCommaDec ? s.replace('.', ',') : s;
    };

    const rows = [
        ['FECHA', 'HORA', 'TIPO', 'CUENTA', 'CUENTA_DESTINO', 'CATEGORIA', 'SUBCATEGORIA', 'COMERCIO', 'DESCRIPCION', 'ETIQUETAS', 'PRESUPUESTO', 'VALOR', 'ESTADO'].map(escCell).join(delim)
    ];

    records.forEach(({ tx: t, isoDate, hhmm }) => {
        const tipoLbl = t.type === 'income' ? 'INGRESO' : (t.type === 'transfer' ? 'TRANSFERENCIA' : 'EGRESO');
        const accName = stripLeadingEmoji(getAccountObj(t.account)?.name || t._accLabel || t.account || '');
        const toAccName = t.toAccount ? stripLeadingEmoji(getAccountObj(t.toAccount)?.name || t._toAccLabel || t.toAccount || '') : '';
        const catName = t.type === 'transfer' ? '' : cleanCatName(t.category || '');
        const subName = t.type === 'transfer' ? '' : cleanCatName(t.subcategory || 'General');
        const merch = typeof sanitizeMerchantName === 'function' ? sanitizeMerchantName(t.merchant || '') : String(t.merchant || '').trim();
        const desc = stripLeadingEmoji(t.description || '');
        const tagsStr = Array.isArray(t.tags) && t.tags.length > 0 ? t.tags.map((tg) => `#${tg}`).join(' ') : '';
        const estLbl = t.status === 'pending' ? 'PENDIENTE' : 'CERRADO';

        rows.push([
            isoDate, hhmm, tipoLbl, accName, toAccName, catName, subName, merch, desc, tagsStr,
            fmtNum(t.budgetedAmount || 0), fmtNum(t.amount || 0), estLbl
        ].map(escCell).join(delim));
    });

    const safeSlug = String(fileSlug || _fmtLocalIso(new Date())).replace(/[^a-zA-Z0-9_-]+/g, '_');
    const plainCsvName = `Movimientos_Lumen_${safeSlug}.csv`;
    const csvText = '\uFEFF' + rows.join('\r\n');

    const triggerDownload = async (blob, targetName, mimeType) => {
        if (typeof window.downloadLumenFile === 'function') {
            await window.downloadLumenFile({ blob, fileName: targetName, mimeType, fallbackName: targetName });
            return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = targetName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 10000);
    };

    if (zipPassword) {
        const zipName = `Movimientos_Lumen_${safeSlug}.zip`;
        const zipBlob = await buildLumenCsvZipBlob(plainCsvName, csvText, zipPassword);
        await triggerDownload(zipBlob, zipName, 'application/zip');
        if (typeof showCsvToast === 'function') {
            showCsvToast(`ZIP con contraseña exportado (${records.length} mov.)`, false);
        }
        return true;
    }

    const csvBlob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    await triggerDownload(csvBlob, plainCsvName, 'text/csv;charset=utf-8;');
    if (typeof showCsvToast === 'function') {
        showCsvToast(`Excel (.csv) exportado con ${records.length} movimientos`, false);
    }
    return true;
};

const openExcelExportPeriodModal = async () => {
    if (window.LumenSecurity?.isVaultLocked?.()) return;
    const allRecords = await _collectAllTransactionsForExcel();
    if (allRecords.length === 0) {
        if (typeof showCsvToast === 'function') showCsvToast('Aún no tienes movimientos para exportar', true);
        return;
    }

    let modalEl = document.getElementById('excel-period-picker-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'excel-period-picker-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.zIndex = '2915';
        modalEl.innerHTML = `
            <div class="bento-picker-sheet" style="max-height:min(88dvh, 760px);">
                <div class="bento-picker-handle" aria-hidden="true"></div>
                <div class="sim-sheet-head" style="padding:6px 18px 12px 18px; border-bottom:1px solid var(--border-color); flex-shrink:0;">
                    <button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                    <div class="sim-sheet-head-copy">
                        <h3>Exportar a Excel</h3>
                        <small id="excel-period-modal-sub">Selecciona el periodo que deseas descargar</small>
                    </div>
                    <button type="button" id="close-excel-period-modal-btn" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                </div>
                <div id="excel-period-modal-body" class="bento-picker-scroll" style="padding:14px 16px calc(20px + var(--safe-bottom)) 16px; gap:11px;"></div>
            </div>
        `;
        document.body.appendChild(modalEl);
        modalEl.querySelector('#close-excel-period-modal-btn')?.addEventListener('click', () => modalEl.classList.add('hidden'));
        modalEl.addEventListener('click', (ev) => {
            if (ev.target === modalEl) modalEl.classList.add('hidden');
        });
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth();
    const todayIso = _fmtLocalIso(now);

    // Semana actual (Lunes a Domingo)
    const dow = now.getDay();
    const diffToMon = dow === 0 ? -6 : (1 - dow);
    const monDt = new Date(curY, curM, now.getDate() + diffToMon, 12, 0, 0);
    const sunDt = new Date(monDt.getFullYear(), monDt.getMonth(), monDt.getDate() + 6, 12, 0, 0);
    const weekStartIso = _fmtLocalIso(monDt);
    const weekEndIso = _fmtLocalIso(sunDt);

    // Mes actual y mes pasado
    const curMonthStartIso = `${curY}-${String(curM + 1).padStart(2, '0')}-01`;
    const curMonthEndIso = _fmtLocalIso(new Date(curY, curM + 1, 0, 12, 0, 0));

    const prevMonthDt = new Date(curY, curM - 1, 1, 12, 0, 0);
    const prevY = prevMonthDt.getFullYear();
    const prevM = prevMonthDt.getMonth();
    const prevMonthStartIso = `${prevY}-${String(prevM + 1).padStart(2, '0')}-01`;
    const prevMonthEndIso = _fmtLocalIso(new Date(prevY, prevM + 1, 0, 12, 0, 0));

    // Lo que va del año y año pasado
    const ytdStartIso = `${curY}-01-01`;
    const lastYear = curY - 1;
    const lastYearStartIso = `${lastYear}-01-01`;
    const lastYearEndIso = `${lastYear}-12-31`;

    const fmtDot = (iso) => {
        const [y, m, d] = iso.split('-').map(Number);
        return `${d}.${m}.${y}`;
    };
    const fmtRangeDot = (sIso, eIso) => {
        const [sy, sm, sd] = sIso.split('-').map(Number);
        const [ey, em, ed] = eIso.split('-').map(Number);
        return sy === ey ? `${sd}.${sm}.${sy} ~ ${ed}.${em}` : `${sd}.${sm}.${sy} ~ ${ed}.${em}.${ey}`;
    };

    const filterRange = (sIso, eIso) => allRecords.filter((r) => r.isoDate >= sIso && r.isoDate <= eIso);

    const state = {
        openPanel: '', // '' | 'custom_month' | 'custom_range'
        pickYear: curY,
        pickMonth: curM, // 0..11
        rangeStart: curMonthStartIso,
        rangeEnd: todayIso,
        zipOn: !!document.getElementById('csv-export-encrypt-check')?.checked,
        zipPwd: '',
        showPwd: false,
        pwdErr: ''
    };

    const bodyEl = modalEl.querySelector('#excel-period-modal-body');
    const subEl = modalEl.querySelector('#excel-period-modal-sub');

    const resolveZipPasswordOrAbort = () => {
        if (!state.zipOn) return { ok: true, pwd: '' };
        const cleanPwd = String(state.zipPwd || '').trim();
        if (cleanPwd.length < 8) {
            state.pwdErr = 'Escribe una contraseña de al menos 8 caracteres para proteger el .ZIP.';
            renderSheet();
            bodyEl?.querySelector('#excel-zip-inline-pwd')?.focus();
            return { ok: false, pwd: '' };
        }
        return { ok: true, pwd: cleanPwd };
    };

    const runExportAndClose = async (subset, slug) => {
        if (!subset || subset.length === 0) {
            if (typeof showCsvToast === 'function') showCsvToast('No hay movimientos en ese periodo', true);
            return;
        }
        const pwdCheck = resolveZipPasswordOrAbort();
        if (!pwdCheck.ok) return;
        modalEl.classList.add('hidden');
        await _exportTransactionsSubsetToExcel(subset, slug, pwdCheck.pwd);
    };

    const renderSheet = () => {
        if (!bodyEl) return;
        const savedScrollTop = bodyEl.scrollTop;
        if (subEl) {
            subEl.textContent = state.zipOn
                ? 'Selecciona el periodo · Descarga en .ZIP con contraseña'
                : 'Selecciona el periodo · Descarga directa en Excel (.csv)';
        }

        const customMonthPrefix = `${state.pickYear}-${String(state.pickMonth + 1).padStart(2, '0')}`;
        const customMonthRecs = allRecords.filter((r) => r.isoDate.startsWith(customMonthPrefix));

        const sRange = state.rangeStart <= state.rangeEnd ? state.rangeStart : state.rangeEnd;
        const eRange = state.rangeStart <= state.rangeEnd ? state.rangeEnd : state.rangeStart;
        const customRangeRecs = (sRange && eRange) ? filterRange(sRange, eRange) : [];

        const presets = [
            { id: 'today', title: 'El día (Hoy)', sub: fmtDot(todayIso), recs: filterRange(todayIso, todayIso), slug: todayIso },
            { id: 'week', title: 'La semana', sub: fmtRangeDot(weekStartIso, weekEndIso), recs: filterRange(weekStartIso, weekEndIso), slug: `Semana_${weekStartIso}_a_${weekEndIso}` },
            { id: 'month', title: 'El mes', sub: fmtRangeDot(curMonthStartIso, curMonthEndIso), recs: filterRange(curMonthStartIso, curMonthEndIso), slug: `${curY}-${String(curM + 1).padStart(2, '0')}` },
            { id: 'prev_month', title: 'El mes pasado', sub: fmtRangeDot(prevMonthStartIso, prevMonthEndIso), recs: filterRange(prevMonthStartIso, prevMonthEndIso), slug: `${prevY}-${String(prevM + 1).padStart(2, '0')}` },
            { id: 'custom_month', title: 'Mes personalizado', sub: `${MONTHS_SHORT[state.pickMonth]} ${state.pickYear}`, recs: customMonthRecs, expandable: true },
            { id: 'ytd', title: 'Lo que va del año', sub: fmtRangeDot(ytdStartIso, todayIso), recs: filterRange(ytdStartIso, todayIso), slug: `${curY}_YTD` },
            { id: 'last_year', title: 'El año pasado', sub: fmtRangeDot(lastYearStartIso, lastYearEndIso), recs: filterRange(lastYearStartIso, lastYearEndIso), slug: `Anual_${lastYear}` },
            { id: 'custom_range', title: 'Rango de fecha personalizada', sub: fmtRangeDot(sRange, eRange), recs: customRangeRecs, expandable: true },
            { id: 'all', title: 'Todos los movimientos', sub: 'Historial completo', recs: allRecords, slug: `Completo_${todayIso}` }
        ];

        const renderCountPill = (cnt, isExpandable, isOpen) => {
            if (isExpandable) {
                return `<span class="lumen-exp-count-pill${cnt === 0 ? ' is-zero' : ''}">${cnt} mov. ${isOpen ? '▴' : '▾'}</span>`;
            }
            return `<span class="lumen-exp-count-pill${cnt === 0 ? ' is-zero' : ''}">${cnt} mov.</span>`;
        };

        const rowsHtml = presets.map((item) => {
            const isOpen = state.openPanel === item.id;
            let extraPanel = '';

            if (item.id === 'custom_month' && isOpen) {
                extraPanel = `
                    <div class="lumen-exp-subpanel">
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                            <button type="button" class="mini-action-btn" data-exp-yr-delta="-1" style="padding:5px 11px;">‹ ${state.pickYear - 1}</button>
                            <strong style="font-size:0.875rem; font-weight:800; color:var(--text-main);">${state.pickYear}</strong>
                            <button type="button" class="mini-action-btn" data-exp-yr-delta="1" style="padding:5px 11px;">${state.pickYear + 1} ›</button>
                        </div>
                        <div class="lumen-exp-months-grid">
                            ${MONTHS_SHORT.map((mLbl, mIdx) => `<button type="button" class="lumen-exp-month-btn${mIdx === state.pickMonth ? ' active' : ''}" data-exp-pick-m="${mIdx}">${mLbl}</button>`).join('')}
                        </div>
                        <button type="button" id="btn-confirm-custom-month-exp" class="btn btn-primary" style="width:100%; min-height:40px; font-size:0.8125rem;" ${customMonthRecs.length === 0 ? 'disabled' : ''}>
                            Descargar ${MONTHS_SHORT[state.pickMonth]} ${state.pickYear} (${customMonthRecs.length} mov.)
                        </button>
                    </div>
                `;
            } else if (item.id === 'custom_range' && isOpen) {
                extraPanel = `
                    <div class="lumen-exp-subpanel">
                        <div class="form-row" style="gap:8px;">
                            <div class="form-group" style="margin:0;">
                                <label for="exp-custom-start-date" style="font-size:0.6875rem;">Desde</label>
                                <input type="date" id="exp-custom-start-date" value="${esc(state.rangeStart)}">
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label for="exp-custom-end-date" style="font-size:0.6875rem;">Hasta</label>
                                <input type="date" id="exp-custom-end-date" value="${esc(state.rangeEnd)}">
                            </div>
                        </div>
                        <button type="button" id="btn-confirm-custom-range-exp" class="btn btn-primary" style="width:100%; min-height:40px; font-size:0.8125rem;" ${customRangeRecs.length === 0 ? 'disabled' : ''}>
                            Descargar rango (${customRangeRecs.length} mov.)
                        </button>
                    </div>
                `;
            }

            return `
                <button type="button" class="lumen-exp-period-row${isOpen ? ' is-open' : ''}" data-exp-period="${item.id}">
                    <div class="lumen-exp-period-copy">
                        <strong>${esc(item.title)}</strong>
                        <small>${esc(item.sub)}</small>
                    </div>
                    ${renderCountPill(item.recs.length, Boolean(item.expandable), isOpen)}
                </button>
                ${extraPanel}
            `;
        }).join('');

        bodyEl.innerHTML = `
            <div class="glass-sub-box" style="margin:0; padding:11px 13px;">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
                    <div style="min-width:0;">
                        <strong style="display:block; font-size:0.8125rem; color:var(--text-main);">Comprimir en .ZIP con contraseña</strong><small style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-top:2px; line-height:1.35;">Protección estándar compatible con Windows y Mac (ZipCrypto). Para cifrado bancario AES-256 usa Respaldo <b>.lumen</b> o Paquete <b>.lumen-csv</b>.</small>
                        <small style="display:block; font-size:0.6875rem; color:var(--text-muted); line-height:1.35;">Compatible con WinRAR, Windows, Mac y celular</small>
                    </div>
                    <label class="switch" style="flex-shrink:0;"><input type="checkbox" id="excel-modal-zip-toggle" ${state.zipOn ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                ${state.zipOn ? `
                <div style="margin-top:10px; padding-top:10px; border-top:1px solid var(--border-color);">
                    <div style="display:flex; gap:6px; align-items:center;">
                        <input type="${state.showPwd ? 'text' : 'password'}" id="excel-zip-inline-pwd" value="${esc(state.zipPwd)}" placeholder="Contraseña para el .ZIP (mín. 8 caracteres)" autocomplete="new-password" style="flex:1; min-width:0; padding:9px 11px; border-radius:11px; border:1.5px solid ${state.pwdErr ? 'var(--sem-danger)' : 'var(--border-color)'}; background:var(--surface-card); color:var(--text-main); font-size:0.8125rem;">
                        <button type="button" id="btn-toggle-zip-pwd-vis" class="mini-action-btn" style="padding:8px 11px; font-size:0.7188rem; flex-shrink:0;">${state.showPwd ? 'Ocultar' : 'Ver'}</button>
                    </div>
                    ${state.pwdErr ? `<small style="display:block; color:var(--sem-danger); font-size:0.7188rem; font-weight:700; margin-top:5px;">${esc(state.pwdErr)}</small>` : ''}
                </div>` : ''}
            </div>

            <div class="lumen-exp-period-list">
                ${rowsHtml}
            </div>
        `;

        // Eventos internos de la hoja
        bodyEl.querySelector('#excel-modal-zip-toggle')?.addEventListener('change', (e) => {
            state.zipOn = Boolean(e.target.checked);
            state.pwdErr = '';
            const mainChk = document.getElementById('csv-export-encrypt-check');
            if (mainChk) mainChk.checked = state.zipOn;
            syncExcelEncryptToggleUI();
            renderSheet();
            if (state.zipOn) setTimeout(() => bodyEl.querySelector('#excel-zip-inline-pwd')?.focus(), 40);
        });

        bodyEl.querySelector('#excel-zip-inline-pwd')?.addEventListener('input', (e) => {
            state.zipPwd = e.target.value || '';
            if (state.pwdErr && state.zipPwd.trim().length >= 4) {
                state.pwdErr = '';
                renderSheet();
                const inp = bodyEl.querySelector('#excel-zip-inline-pwd');
                if (inp) {
                    inp.focus();
                    try { inp.setSelectionRange(state.zipPwd.length, state.zipPwd.length); } catch (_) {}
                }
            }
        });

        bodyEl.querySelector('#btn-toggle-zip-pwd-vis')?.addEventListener('click', () => {
            state.showPwd = !state.showPwd;
            renderSheet();
        });

        bodyEl.querySelectorAll('[data-exp-period]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const pid = btn.getAttribute('data-exp-period');
                const found = presets.find((x) => x.id === pid);
                if (!found) return;
                if (found.expandable) {
                    const willOpen = state.openPanel !== pid;
                    state.openPanel = willOpen ? pid : '';
                    renderSheet();
                    if (willOpen) {
                        requestAnimationFrame(() => {
                            bodyEl.querySelector('.lumen-exp-subpanel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                        });
                    }
                    return;
                }
                runExportAndClose(found.recs, found.slug);
            });
        });

        bodyEl.querySelectorAll('[data-exp-yr-delta]').forEach((btn) => {
            btn.addEventListener('click', () => {
                state.pickYear += parseInt(btn.getAttribute('data-exp-yr-delta'), 10) || 0;
                renderSheet();
            });
        });

        bodyEl.querySelectorAll('[data-exp-pick-m]').forEach((btn) => {
            btn.addEventListener('click', () => {
                state.pickMonth = parseInt(btn.getAttribute('data-exp-pick-m'), 10) || 0;
                renderSheet();
            });
        });

        bodyEl.querySelector('#btn-confirm-custom-month-exp')?.addEventListener('click', () => {
            const slug = `${state.pickYear}-${String(state.pickMonth + 1).padStart(2, '0')}`;
            runExportAndClose(customMonthRecs, slug);
        });

        bodyEl.querySelector('#exp-custom-start-date')?.addEventListener('change', (e) => {
            if (e.target.value) { state.rangeStart = e.target.value; renderSheet(); }
        });
        bodyEl.querySelector('#exp-custom-end-date')?.addEventListener('change', (e) => {
            if (e.target.value) { state.rangeEnd = e.target.value; renderSheet(); }
        });
        bodyEl.querySelector('#btn-confirm-custom-range-exp')?.addEventListener('click', () => {
            runExportAndClose(customRangeRecs, `${sRange}_a_${eRange}`);
        });

        bodyEl.scrollTop = savedScrollTop;
    };

    if (bodyEl) bodyEl.scrollTop = 0;
    renderSheet();
    modalEl.classList.remove('hidden');
    if (state.zipOn) {
        setTimeout(() => bodyEl?.querySelector('#excel-zip-inline-pwd')?.focus(), 60);
    }
};

window.openExcelExportModal = openExcelExportPeriodModal;
document.getElementById('btn-export-excel-csv')?.addEventListener('click', () => {
    openExcelExportPeriodModal();
});

document.getElementById('btn-download-csv-template')?.addEventListener('click', async () => {
    const d = getActiveCsvDelimiter();
    const csvRows = [
        ['FECHA', 'TIPO', 'CATEGORIA', 'SUBCATEGORIA', 'COMERCIO', 'DESCRIPCION', 'PRESUPUESTO', 'VALOR', 'ESTADO'].join(d),
        ['2026-11-01', 'INGRESO', 'Salario / Nómina', 'General', 'Empresa', 'Pago nómina quincenal (Ejemplo)', '2500000', '2500000', 'CERRADO'].join(d),
        ['2026-11-05', 'EGRESO', 'Alimentación', 'Mercado', 'Supermercado Central', 'Compra supermercado (Ejemplo)', '400000', '385000', 'CERRADO'].join(d),
        ['2026-11-20', 'EGRESO', 'Vivienda y Servicios', 'Internet', 'Operador Fibra', 'Factura fibra óptica (Ejemplo)', '95000', '0', 'PENDIENTE'].join(d)
    ];
    const csvContent = '\uFEFF' + csvRows.join('\r\n');
    const csvBlob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    if (typeof window.downloadLumenFile === 'function') {
        await window.downloadLumenFile({
            blob: csvBlob,
            fileName: 'Plantilla_Lumen.csv',
            mimeType: 'text/csv;charset=utf-8;',
            fallbackName: 'Plantilla_Lumen.csv'
        });
        return;
    }
    const url = URL.createObjectURL(csvBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Plantilla_Lumen.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 10000);
});

document.getElementById('btn-import-csv-trigger')?.addEventListener('click', () => document.getElementById('import-csv-input')?.click());
let pendingCsvTransactions = null;

const showCsvToast = (text, isError = false) => {
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    document.querySelectorAll('.sw-toast').forEach(t => t.remove());
    const toast = document.createElement('div');
    toast.className = 'sw-toast';
    toast.style.gap = '7px';
    if (isError) {
        toast.style.background = 'var(--negative)';
        toast.style.boxShadow = '0 8px 24px rgba(239, 68, 68, 0.35)';
    }
    const iconSvg = isError
        ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
        : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
    toast.innerHTML = `${iconSvg}<span>${esc(text)}</span>`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2600);
};

const closeImportCsvModal = () => {
    pendingCsvTransactions = null;
    document.getElementById('import-csv-mode-modal')?.classList.add('hidden');
};

const applyCsvTransactions = (importedTxs, replaceAll) => {
    if (!importedTxs || importedTxs.length === 0) return;
    const preservedOpeningBals = replaceAll
        ? (financeData.transactions || []).filter(t => t && !t.isDeleted && t.isAdjustment && /^Saldo Inicial\b/i.test(stripLeadingEmoji(t.description || '')))
        : [];
    const baseList = replaceAll ? preservedOpeningBals : [...(financeData.transactions || [])];
    const usedIds = new Set(baseList.map(t => t.id));
    const candidateCategories = JSON.parse(JSON.stringify(financeData.categories || { income: [], expense: [] }));

    const dedupedImports = importedTxs.map(tx => {
        let nextId = Number(tx.id) || Date.now();
        while (usedIds.has(nextId)) nextId += 1;
        usedIds.add(nextId);

        const catList = candidateCategories[tx.type] || (candidateCategories[tx.type] = []);
        const normTargetCat = normalizeCategoryName(stripLeadingEmoji(tx.category || ''));
        let catObj = catList.find(c => normalizeCategoryName(stripLeadingEmoji(c.name)) === normTargetCat);
        if (!catObj) {
            catObj = { name: tx.category, icon: inferCategoryIcon(tx.category, tx.type), isArchived: false, isFixed: false, rollover: 'none', subcategories: [] };
            catList.push(catObj);
        }
        if (tx.subcategory && tx.subcategory !== 'General' && !catObj.subcategories.some(s => normalizeCategoryName(stripLeadingEmoji(s.name)) === normalizeCategoryName(tx.subcategory))) {
            catObj.subcategories.push({ name: tx.subcategory, icon: inferCategoryIcon(tx.subcategory, tx.type), limit: 0, isArchived: false, isFixed: false, frequency: 'monthly', startMonth: 0, rollover: 'none' });
        }

        return { ...tx, id: nextId, category: catObj.name };
    });

    const candidateTxs = baseList.concat(dedupedImports);
    const candidateFinance = { ...financeData, categories: candidateCategories, transactions: candidateTxs };
    try {
        localStorage.setItem('myFinances', JSON.stringify(candidateFinance));
        financeData.categories = candidateCategories;
        financeData.transactions = candidateTxs;
        renderCategoryOptions(document.getElementById('type')?.value || 'expense');
        updateDashboard();
        showCsvToast(`Se cargaron ${dedupedImports.length} movimientos`);
    } catch (err) {
        showCsvToast('El archivo CSV excede el espacio disponible en el dispositivo', true);
    }
};

document.getElementById('close-import-csv-modal-btn')?.addEventListener('click', closeImportCsvModal);
document.getElementById('btn-csv-append')?.addEventListener('click', () => {
    const txs = pendingCsvTransactions;
    closeImportCsvModal();
    applyCsvTransactions(txs, false);
});
document.getElementById('btn-csv-replace')?.addEventListener('click', () => {
    const txs = pendingCsvTransactions;
    closeImportCsvModal();
    applyCsvTransactions(txs, true);
});

document.getElementById('import-csv-input')?.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
        showCsvToast('El archivo CSV supera el límite seguro (10 MB)', true);
        event.target.value = '';
        return;
    }
    const cleanCell = (val, maxLen = 140) => String(val ?? '')
        .replace(/[\x00-\x1f]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLen);
    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            let rawCsvText = String(e.target.result || '').replace(/^\uFEFF/, '');
            if (file.name.toLowerCase().endsWith('.lumen-csv') || /^\s*\{\s*"lumenEncryptedCsv"\s*:\s*true/.test(rawCsvText)) {
                if (typeof decryptTextPayloadAesGcm !== 'function' || typeof window.openLumenBackupPasswordModal !== 'function') {
                    showCsvToast('No es posible descifrar .lumen-csv en este entorno', true);
                    event.target.value = '';
                    return;
                }
                const pwd = await window.openLumenBackupPasswordModal({
                    mode: 'import',
                    fileName: file.name,
                    title: 'Importar .lumen-csv protegido',
                    description: `Ingresa la contraseña de <b>${(window.escapeHtml || String)(file.name)}</b> para cargar sus movimientos.`,
                    labelText: 'Contraseña del archivo',
                    submitText: 'Desbloquear e importar'
                });
                if (!pwd) { event.target.value = ''; return; }
                const decObj = await decryptTextPayloadAesGcm(rawCsvText, pwd);
                rawCsvText = String(decObj?.text || '').replace(/^\uFEFF/, '');
            }
            const lines = rawCsvText.split(/\r?\n/).filter(l => l.trim().length > 0).slice(0, 25001);
            if (lines.length < 2) { showCsvToast('El archivo CSV está vacío', true); event.target.value = ''; return; }
            const delimiter = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ';' : ',';
            const headers = parseCSVLine(lines[0], delimiter).map(h => h.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
            const idxFecha = headers.findIndex(h => h.includes('FECHA')), idxTipo = headers.findIndex(h => h.includes('REGISTRO') || h.includes('TIPO')), idxCat = headers.findIndex(h => h === 'CATEGORIA'), idxSub = headers.findIndex(h => h.includes('SUBCATEGORIA')), idxMerch = headers.findIndex(h => h.includes('COMERCIO') || h.includes('LUGAR') || h.includes('MERCHANT')), idxConc = headers.findIndex(h => h.includes('CONCEPTO') || h.includes('DESCRIPCION')), idxPtto = headers.findIndex(h => h.includes('PRESUPUESTO')), idxVal = headers.findIndex(h => h.includes('VALOR') || h.includes('MONTO')), idxEst = headers.findIndex(h => h.includes('ESTADO'));
            if (idxFecha === -1 || idxTipo === -1) { showCsvToast('Faltan columnas FECHA o REGISTRO/TIPO en el CSV', true); event.target.value = ''; return; }
            const defaultAcc = getDefaultAccountId(true), importedTxs = [];
            for (let i = 1; i < lines.length; i++) {
                const cols = parseCSVLine(lines[i], delimiter), dateObj = parseFlexibleDate(cols[idxFecha]);
                if (!dateObj) continue;
                const rawTipo = (cols[idxTipo] || '').toUpperCase().trim();
                if (rawTipo !== 'INGRESO' && rawTipo !== 'EGRESO') continue;
                const txType = rawTipo === 'INGRESO' ? 'income' : 'expense';
                const rawCat = (idxCat !== -1 && cols[idxCat]) ? cleanCell(cols[idxCat], 60) : (txType === 'income' ? 'Otros Ingresos' : 'Otros Gastos');
                const rawSub = (idxSub !== -1 && cols[idxSub]) ? cleanCell(cols[idxSub], 60) : 'General';
                const rawMerch = (idxMerch !== -1 && cols[idxMerch]) ? cleanCell(cols[idxMerch], 60) : '';
                const rawDesc = (idxConc !== -1 && cols[idxConc]) ? cleanCell(cols[idxConc], 160) : rawSub;
                const pttoAmt = idxPtto !== -1 ? Math.abs(parseMoneyInput(cols[idxPtto])) : 0;
                const realAmt = idxVal !== -1 ? Math.abs(parseMoneyInput(cols[idxVal])) : 0;
                const rawEst = (idxEst !== -1 && cols[idxEst]) ? cols[idxEst].toUpperCase().trim() : 'CERRADO';
                const isPending = rawEst === 'PENDIENTE' || rawEst === 'PARCIAL';
                const finalAmt = isPending ? (realAmt > 0 ? realAmt : pttoAmt) : realAmt;
                if (!(finalAmt > 0) && !(pttoAmt > 0)) continue;
                const existingCat = (financeData.categories[txType] || []).find(
                    c => normalizeCategoryName(stripLeadingEmoji(c.name)) === normalizeCategoryName(stripLeadingEmoji(rawCat))
                );
                const resolvedCatName = existingCat ? existingCat.name : (rawCat || (txType === 'income' ? 'Otros Ingresos' : 'Otros Gastos'));
                importedTxs.push({
                    id: dateObj.getTime() + i,
                    monthId: getMonthId(dateObj),
                    type: txType,
                    status: isPending ? 'pending' : 'closed',
                    account: defaultAcc,
                    category: resolvedCatName,
                    subcategory: rawSub || 'General',
                    ...(rawMerch ? { merchant: rawMerch } : {}),
                    description: rawDesc || rawSub || 'Movimiento CSV',
                    amount: finalAmt,
                    budgetedAmount: pttoAmt,
                    date: `${dateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, 12:00`,
                    isAdjustment: false
                });
            }
            if (importedTxs.length === 0) { showCsvToast('No hay registros válidos en el CSV', true); event.target.value = ''; return; }

            const modal = document.getElementById('import-csv-mode-modal');
            const bodyEl = document.getElementById('import-csv-mode-body');
            if (modal && bodyEl) {
                pendingCsvTransactions = importedTxs;
                bodyEl.innerHTML = `Se encontraron <strong style="color: var(--text-main);">${importedTxs.length} registros</strong> válidos. ¿Deseas agregarlos a tus movimientos existentes o reemplazar el historial conservando tus saldos iniciales?`;
                modal.classList.remove('hidden');
            } else if (typeof window.openBentoConfirmModal === 'function') {
                window.openBentoConfirmModal({
                    title: 'Importar movimientos CSV',
                    subtitle: `${importedTxs.length} registros válidos`,
                    message: '¿Deseas agregar estos registros a tus movimientos actuales?',
                    confirmText: 'Agregar a actuales',
                    cancelText: 'Cancelar',
                    danger: false,
                    onConfirm: () => applyCsvTransactions(importedTxs, false)
                });
            } else {
                applyCsvTransactions(importedTxs, false);
            }
        } catch (err) {
            showCsvToast('Error al procesar el archivo CSV', true);
        }
        event.target.value = '';
    };
    reader.readAsText(file, 'UTF-8');
});

let pendingArchiveTargetYear = null;

const closeArchiveYearModal = () => {
    pendingArchiveTargetYear = null;
    document.getElementById('archive-year-modal')?.classList.add('hidden');
};

const showArchiveYearResult = (type, title, htmlMessage) => {
    const modal = document.getElementById('archive-year-modal');
    const iconBox = document.getElementById('archive-modal-icon');
    const titleEl = document.getElementById('archive-modal-title');
    const bodyEl = document.getElementById('archive-modal-body');
    const confirmActions = document.getElementById('archive-modal-confirm-actions');
    const resultActions = document.getElementById('archive-modal-result-actions');

    if (!modal || !iconBox || !titleEl || !bodyEl) return;

    if (type === 'success') {
        iconBox.style.background = 'var(--positive-bg)';
        iconBox.style.color = 'var(--positive)';
        iconBox.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
    } else if (type === 'error') {
        iconBox.style.background = 'var(--negative-bg)';
        iconBox.style.color = 'var(--negative)';
        iconBox.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
    } else {
        iconBox.style.background = 'var(--accent-soft)';
        iconBox.style.color = 'var(--accent)';
        iconBox.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
    }

    titleEl.textContent = title;
    bodyEl.innerHTML = htmlMessage;
    confirmActions?.classList.add('hidden');
    resultActions?.classList.remove('hidden');
    modal.classList.remove('hidden');
};

document.getElementById('close-archive-modal-btn')?.addEventListener('click', closeArchiveYearModal);
document.getElementById('btn-cancel-archive-year')?.addEventListener('click', closeArchiveYearModal);
document.getElementById('btn-done-archive-year')?.addEventListener('click', closeArchiveYearModal);

document.getElementById('btn-archive-year')?.addEventListener('click', () => {
    const yearInput = document.getElementById('archive-year-input')?.value;
    const targetYear = parseInt(yearInput, 10);

    if (!targetYear || targetYear < 2000 || targetYear > 2050) {
        const toast = document.createElement('div');
        toast.className = 'sw-toast';
        toast.style.gap = '7px';
        toast.style.background = 'var(--negative)';
        toast.style.boxShadow = '0 8px 24px rgba(239, 68, 68, 0.35)';
        toast.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>Ingresa un año válido (Ej. 2024)</span>`;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 2500);
        return;
    }

    const modal = document.getElementById('archive-year-modal');
    const iconBox = document.getElementById('archive-modal-icon');
    const titleEl = document.getElementById('archive-modal-title');
    const bodyEl = document.getElementById('archive-modal-body');
    const confirmActions = document.getElementById('archive-modal-confirm-actions');
    const resultActions = document.getElementById('archive-modal-result-actions');

    if (!modal) return;

    pendingArchiveTargetYear = targetYear;
    if (iconBox) {
        iconBox.style.background = 'rgba(245, 158, 11, 0.14)';
        iconBox.style.color = '#f59e0b';
        iconBox.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
    }
    if (titleEl) titleEl.textContent = `Cerrar y archivar ${targetYear}`;
    if (bodyEl) {
        bodyEl.innerHTML = `
            <p style="margin-bottom: 8px;">Se van a comprimir todos los movimientos cerrados del año <strong style="color: var(--text-main);">${targetYear}</strong>.</p>
            <p style="margin-bottom: 8px;">Se reemplazarán por saldos iniciales consolidados y el historial detallado quedará guardado en tu <strong style="color: var(--text-main);">archivo histórico del teléfono</strong> para consultarlo cuando quieras.</p>
            <p style="margin: 0; color: var(--text-main); font-weight: 700;">¿Confirmas que deseas continuar?</p>
            `;
    }
    confirmActions?.classList.remove('hidden');
    resultActions?.classList.add('hidden');
    modal.classList.remove('hidden');
});

document.getElementById('btn-confirm-archive-year')?.addEventListener('click', async () => {
    if (!pendingArchiveTargetYear) return;
    const targetYear = pendingArchiveTargetYear;
    pendingArchiveTargetYear = null;

    const btn = document.getElementById('btn-confirm-archive-year');
    const mainBtn = document.getElementById('btn-archive-year');
    const originalBtnText = btn ? btn.innerText : 'Comprimir y archivar';

    if (btn) {
        btn.innerText = 'Archivando...';
        btn.disabled = true;
    }
    if (mainBtn) mainBtn.disabled = true;

    try {
        const result = await archiveYearData(targetYear);
        if (result.success) {
            if (result.deleted > 0) {
                const inputEl = document.getElementById('archive-year-input');
                if (inputEl) inputEl.value = '';
                updateDashboard();
                showArchiveYearResult(
                        'success',
                        'Cierre exitoso',
                        `<p style="margin-bottom: 8px;">Se comprimieron <strong style="color: var(--text-main);">${result.deleted} movimientos</strong> antiguos en <strong style="color: var(--text-main);">${result.added} saldos</strong> consolidados.</p>
                         <p style="margin-bottom: 12px;">Tu historial detallado quedó a salvo en el archivo histórico del teléfono y la app ahora funciona más ágil.</p>
                         <div class="pe-callout" style="flex-direction:column; gap:8px;">
                             <div>
                                 <strong style="display:block; font-size:0.75rem; color:var(--text-main); margin-bottom:2px;">Recomendación de seguridad</strong>
                                 <span style="display:block; font-size:0.6875rem; color:var(--text-muted);">Exporta una copia protegida (.lumen) y guárdala fuera de este teléfono.</span>
                             </div>
                             <button type="button" id="btn-archive-export-lumen" class="btn btn-secondary" style="width:100%; padding:8px 10px; font-size:0.75rem; color:var(--accent-text, var(--accent)); font-weight:700;">Exportar respaldo (.lumen)</button>
                         </div>`
                    );
                document.getElementById('btn-archive-export-lumen')?.addEventListener('click', () => {
                    closeArchiveYearModal();
                    window.runLumenEncryptedExport?.();
                });
            } else {
                showArchiveYearResult(
                    'info',
                    'Sin movimientos para archivar',
                    `<p style="margin: 0;">No se encontraron movimientos cerrados en <strong style="color: var(--text-main);">${targetYear}</strong> o años anteriores para comprimir.</p>`
                );
            }
        } else {
            showArchiveYearResult(
                'error',
                'Error al archivar',
                `<p style="margin: 0;">Ocurrió un error al guardar en la base de datos profunda. No se borró ningún dato por seguridad.</p>`
            );
        }
    } catch (error) {
        console.error(error);
        showArchiveYearResult(
            'error',
            'Error inesperado',
            `<p style="margin: 0;">Ocurrió un fallo inesperado durante la compresión. No se modificaron tus datos.</p>`
        );
    } finally {
        if (btn) {
            btn.innerText = originalBtnText;
            btn.disabled = false;
        }
        if (mainBtn) mainBtn.disabled = false;
    }
});

// Controles de Tema, Moneda, Notificaciones, Seguridad y Liquidez
document.getElementById('profile-use-compact-numbers')?.addEventListener('change', (e) => {
    financeData.useCompactNumbers = !!e.target.checked;
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    updateDashboard();
});

document.querySelectorAll('#theme-mode-segmented .segmented-btn').forEach(btn => {
    btn.addEventListener('click', () => applyColorModeUI(btn.getAttribute('data-mode')));
});
document.querySelectorAll('.theme-color-btn').forEach(btn => { 
    btn.addEventListener('click', () => { 
        const themeKey = btn.getAttribute('data-theme');
        localStorage.setItem('myFinancesTheme', themeKey); 
        applyThemeUI(themeKey); 
    }); 
});
document.getElementById('custom-theme-color')?.addEventListener('input', (e) => { 
    const hex = e.target.value; 
    localStorage.setItem('myFinancesTheme', hex); 
    applyThemeUI(hex); 
});

document.querySelectorAll('#nav-style-selector .nav-style-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
        const cur = window.getNavBarConfig ? window.getNavBarConfig() : {};
        window.applyNavBarUI?.({ ...cur, style: btn.getAttribute('data-nav-style') }, true);
    });
});

document.getElementById('custom-nav-color')?.addEventListener('input', (e) => {
    const cur = window.getNavBarConfig ? window.getNavBarConfig() : {};
    window.applyNavBarUI?.({ ...cur, style: 'custom', customColor: e.target.value }, false);
});
document.getElementById('custom-nav-color')?.addEventListener('change', (e) => {
    const cur = window.getNavBarConfig ? window.getNavBarConfig() : {};
    window.applyNavBarUI?.({ ...cur, style: 'custom', customColor: e.target.value }, true);
});
document.getElementById('profile-nav-elevated')?.addEventListener('change', (e) => {
    const cur = window.getNavBarConfig ? window.getNavBarConfig() : {};
    window.applyNavBarUI?.({ ...cur, elevated: e.target.checked }, true);
});
document.getElementById('btn-reset-nav-style')?.addEventListener('click', () => {
    window.applyNavBarUI?.({ style: 'glass', glass: 'balanced', glassLevel: 50, elevated: false, customColor: '#0f172a' }, true);
});

const LUMEN_ANIM_SPEED_SCALES = Object.freeze({ fast: 0.55, normal: 1, slow: 1.45 });
const LUMEN_WAVE_DURATION_OPTIONS = Object.freeze([0, 1000, 1850, 3500]);

window.getLumenAnimScale = () => {
    const reduced = Boolean(
        document.body?.classList.contains('no-animations') ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    );
    if (reduced) return 0;
    const raw = financeData?.preferences?.animationSpeed || localStorage.getItem('myFinancesAnimSpeed') || 'normal';
    return LUMEN_ANIM_SPEED_SCALES[raw] || 1;
};

window.getTxConfirmWaveDurationMs = () => {
    const raw = financeData?.preferences?.txConfirmWaveMs;
    const num = Number(raw);
    if (Number.isFinite(num) && LUMEN_WAVE_DURATION_OPTIONS.includes(num)) return num;
    return 1850;
};

const mountMotionControlsInProfile = () => {
    const animSwitch = document.getElementById('profile-enable-animations');
    const switchRow = animSwitch?.closest('.switch-row');
    if (!switchRow || !switchRow.parentElement) return;
    if (document.getElementById('profile-motion-prefs-wrap')) return;

    const wrap = document.createElement('div');
    wrap.id = 'profile-motion-prefs-wrap';
    wrap.innerHTML = `
        <div id="profile-anim-speed-block" class="lumen-motion-subblock">
            <div class="lumen-motion-head">
                <div>
                    <strong>Velocidad de animaciones</strong>
                    <small>Aplica al menú lateral, modales, calculadora y transiciones</small>
                </div>
                <button type="button" id="btn-test-anim-speed" class="mini-action-btn" style="padding:4px 10px; font-size:0.6875rem; flex-shrink:0;">Probar</button>
            </div>
            <div id="profile-anim-speed-segmented" class="segmented-control is-three" role="radiogroup" aria-label="Velocidad de animaciones">
                <button type="button" class="segmented-btn" data-anim-speed="fast">Rápida</button>
                <button type="button" class="segmented-btn active" data-anim-speed="normal">Normal</button>
                <button type="button" class="segmented-btn" data-anim-speed="slow">Suave</button>
            </div>
        </div>

        <div id="profile-wave-duration-block" class="lumen-motion-subblock">
            <div class="lumen-motion-head">
                <div>
                    <strong>Pantalla al guardar movimiento</strong>
                    <small>Cuánto dura el aviso de saldo en pantalla completa</small>
                </div>
                <button type="button" id="btn-test-tx-confirm-wave" class="mini-action-btn" style="padding:4px 10px; font-size:0.6875rem; flex-shrink:0;">Probar</button>
            </div>
            <div id="profile-wave-duration-segmented" class="segmented-control is-four" role="radiogroup" aria-label="Duración pantalla de confirmación">
                <button type="button" class="segmented-btn" data-wave-ms="0">Desact.</button>
                <button type="button" class="segmented-btn" data-wave-ms="1000">1 s</button>
                <button type="button" class="segmented-btn active" data-wave-ms="1850">2 s</button>
                <button type="button" class="segmented-btn" data-wave-ms="3500">3,5 s</button>
            </div>
        </div>
    `;
    switchRow.insertAdjacentElement('afterend', wrap);

    let _lumenMotionPrefSaveTimer = null;
const scheduleMotionPrefsSave = () => {
    if (_lumenMotionPrefSaveTimer) clearTimeout(_lumenMotionPrefSaveTimer);
    _lumenMotionPrefSaveTimer = setTimeout(() => {
        _lumenMotionPrefSaveTimer = null;
        try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
    }, 120);
};

const setLumenAnimationSpeed = (nextSpeed) => {
    if (!Object.prototype.hasOwnProperty.call(LUMEN_ANIM_SPEED_SCALES, nextSpeed)) return false;
    financeData.preferences = financeData.preferences || {};
    financeData.preferences.animationSpeed = nextSpeed;
    localStorage.setItem('myFinancesAnimSpeed', nextSpeed);
    window.applyMotionPreferencesUI();
    scheduleMotionPrefsSave();
    return true;
};

    const openAnimSpeedPreviewModal = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList.contains('no-animations')) return;

        const speedMeta = {
            fast:   { label: 'Rápida (0,55×)', scale: 0.55 },
            normal: { label: 'Normal (1×)',    scale: 1 },
            slow:   { label: 'Suave (1,45×)',  scale: 1.45 }
        };

        let modalEl = document.getElementById('anim-speed-preview-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'anim-speed-preview-modal';
            modalEl.className = 'modal hidden';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            modalEl.setAttribute('aria-label', 'Vista previa de velocidad de animaciones');
            modalEl.innerHTML = `
                <div class="bento-picker-sheet">
                    <div class="bento-picker-handle"></div>
                    <div class="bento-picker-header">
                        <div>
                            <strong style="display:block; font-size:0.9375rem; font-weight:800; color:var(--text-main);">Velocidad de animaciones</strong>
                            <small id="anim-prev-readout" style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-top:2px;"></small>
                        </div>
                        <button type="button" id="anim-prev-close-x" class="btn-close-modal">Cerrar</button>
                    </div>
                    <div class="bento-picker-scroll">
                        <div id="anim-speed-preview-stage" class="anim-prev-grid">
                            <div class="anim-prev-cell">
                                <div class="anim-prev-phone" aria-hidden="true">
                                    <div class="anim-prev-drawer">
                                        <span class="anim-prev-drawer-head"></span>
                                        <span class="anim-prev-line"></span>
                                        <span class="anim-prev-line is-short"></span>
                                        <span class="anim-prev-line"></span>
                                    </div>
                                </div>
                                <small>Menú lateral</small>
                            </div>
                            <div class="anim-prev-cell">
                                <div class="anim-prev-phone" aria-hidden="true">
                                    <div class="anim-prev-sheet">
                                        <span class="anim-prev-sheet-grip"></span>
                                        <span class="anim-prev-line"></span>
                                        <span class="anim-prev-line is-short"></span>
                                    </div>
                                </div>
                                <small>Ventanas</small>
                            </div>
                        </div>

                        <div id="anim-prev-speed-segmented" class="segmented-control is-three" role="radiogroup" aria-label="Probar velocidad">
                            <button type="button" class="segmented-btn" data-prev-speed="fast">Rápida</button>
                            <button type="button" class="segmented-btn" data-prev-speed="normal">Normal</button>
                            <button type="button" class="segmented-btn" data-prev-speed="slow">Suave</button>
                        </div>

                        <small style="display:block; font-size:0.6875rem; color:var(--text-muted); text-align:center; line-height:1.35;">Al abrir y cerrar esta misma ventana también ves la velocidad real.</small>

                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                            <button type="button" id="anim-prev-replay-btn" class="btn btn-secondary">Repetir</button>
                            <button type="button" id="anim-prev-done-btn" class="btn btn-primary">Listo</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(modalEl);

            const closePreview = () => modalEl.classList.add('hidden');
            modalEl.addEventListener('click', (ev) => {
                if (ev.target === modalEl) closePreview();
            });
            modalEl.querySelector('#anim-prev-close-x')?.addEventListener('click', closePreview);
            modalEl.querySelector('#anim-prev-done-btn')?.addEventListener('click', closePreview);
            modalEl.querySelector('#anim-prev-replay-btn')?.addEventListener('click', () => {
                modalEl._replayAnimPreview?.();
            });
            modalEl.querySelector('#anim-prev-speed-segmented')?.addEventListener('click', (ev) => {
                const btn = ev.target.closest('[data-prev-speed]');
                if (!btn) return;
                if (setLumenAnimationSpeed(btn.getAttribute('data-prev-speed'))) {
                    modalEl._syncAnimPreviewUI?.();
                    modalEl._replayAnimPreview?.();
                }
            });
            window.addEventListener('lumen:vault-locked', closePreview);
        }

        modalEl._syncAnimPreviewUI = () => {
            const key = document.documentElement?.getAttribute('data-anim-speed') || 'normal';
            const meta = speedMeta[key] || speedMeta.normal;
            const readout = modalEl.querySelector('#anim-prev-readout');
            if (readout) {
                readout.textContent = `${meta.label} · Menú ${Math.round(220 * meta.scale)} ms · Ventanas ${Math.round(240 * meta.scale)} ms`;
            }
            modalEl.querySelectorAll('#anim-prev-speed-segmented [data-prev-speed]').forEach((btn) => {
                btn.classList.toggle('active', btn.getAttribute('data-prev-speed') === key);
            });
        };

        modalEl._replayAnimPreview = () => {
            const st = modalEl.querySelector('#anim-speed-preview-stage');
            if (!st) return;
            st.classList.remove('is-playing');
            void st.offsetWidth;
            st.classList.add('is-playing');
        };

        modalEl._syncAnimPreviewUI();
        modalEl.querySelector('#anim-speed-preview-stage')?.classList.remove('is-playing');
        modalEl.classList.remove('hidden');
        setTimeout(() => {
            if (!modalEl.classList.contains('hidden')) modalEl._replayAnimPreview?.();
        }, 70);
    };

    wrap.querySelector('#profile-anim-speed-segmented')?.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-anim-speed]');
        if (!btn) return;
        setLumenAnimationSpeed(btn.getAttribute('data-anim-speed'));
    });

    wrap.querySelector('#btn-test-anim-speed')?.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        openAnimSpeedPreviewModal();
    });

    wrap.querySelector('#profile-wave-duration-segmented')?.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-wave-ms]');
        if (!btn) return;
        const ms = parseInt(btn.getAttribute('data-wave-ms'), 10);
        if (!LUMEN_WAVE_DURATION_OPTIONS.includes(ms)) return;
        financeData.preferences = financeData.preferences || {};
        financeData.preferences.txConfirmWaveMs = ms;
        window.applyMotionPreferencesUI();
        scheduleMotionPrefsSave();
    });

    wrap.querySelector('#btn-test-tx-confirm-wave')?.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        const ms = window.getTxConfirmWaveDurationMs();
        if (ms === 0) {
            window.showLumenToast?.('Pantalla completa desactivada · Se mostrará este aviso breve', 'info', 2200);
            return;
        }
        window.triggerTxConfirmWave?.({
            txType: 'expense',
            amount: 16500,
            subtitle: 'Vista previa de confirmación',
            balanceText: `Duración activa · ${ms === 1000 ? '1 s' : (ms === 3500 ? '3,5 s' : '2 s')}`,
            isPreview: true
        });
    });
};

window.applyMotionPreferencesUI = () => {
    mountMotionControlsInProfile();
    const prefs = financeData?.preferences || {};
    const disabled = Boolean(prefs.disableAnimations);
    const speedKey = Object.prototype.hasOwnProperty.call(LUMEN_ANIM_SPEED_SCALES, prefs.animationSpeed)
        ? prefs.animationSpeed
        : (Object.prototype.hasOwnProperty.call(LUMEN_ANIM_SPEED_SCALES, localStorage.getItem('myFinancesAnimSpeed'))
            ? localStorage.getItem('myFinancesAnimSpeed')
            : 'normal');
    const waveMs = window.getTxConfirmWaveDurationMs();
    const scaleVal = disabled ? 0 : LUMEN_ANIM_SPEED_SCALES[speedKey];

    if (!disabled && document.body?.classList.contains('no-animations')) {
        document.querySelectorAll('.modal:not(.hidden)').forEach((openModalEl) => {
            openModalEl.setAttribute('data-no-reenter', '1');
            if (!openModalEl._noReenterObs) {
                const obs = new MutationObserver(() => {
                    if (openModalEl.classList.contains('hidden')) {
                        openModalEl.removeAttribute('data-no-reenter');
                        obs.disconnect();
                        delete openModalEl._noReenterObs;
                    }
                });
                obs.observe(openModalEl, { attributes: true, attributeFilter: ['class'] });
                openModalEl._noReenterObs = obs;
            }
        });
    }

    document.body?.classList.toggle('no-animations', disabled);
    document.documentElement?.style.setProperty('--lumen-anim-scale', String(scaleVal));
    document.documentElement?.setAttribute('data-anim-speed', disabled ? 'off' : speedKey);

    const animSwitch = document.getElementById('profile-enable-animations');
    if (animSwitch) animSwitch.checked = !disabled;

    document.getElementById('profile-anim-speed-block')?.classList.toggle('is-disabled', disabled);
    const testSpeedBtn = document.getElementById('btn-test-anim-speed');
    if (testSpeedBtn) testSpeedBtn.disabled = disabled;

    document.querySelectorAll('#profile-anim-speed-segmented [data-anim-speed]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-anim-speed') === speedKey);
    });
    document.querySelectorAll('#profile-wave-duration-segmented [data-wave-ms]').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.getAttribute('data-wave-ms')) === waveMs);
    });
};

document.getElementById('profile-enable-animations')?.addEventListener('change', (e) => {
    const isEnabled = e.target.checked;
    financeData.preferences = financeData.preferences || {};
    financeData.preferences.disableAnimations = !isEnabled;
    window.applyMotionPreferencesUI();
    setTimeout(() => {
        try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
    }, 120);
});

function syncCurrencyPrefs() {
    const prefs = financeData.preferences || {};
    const showSymbolEl = document.getElementById('pref-show-symbol');
    const compactCheck = document.getElementById('profile-use-compact-numbers');
    const negFormatEl = document.getElementById('pref-negative-format');
    const decEl = document.getElementById('pref-decimals');
    const secCurrEl = document.getElementById('pref-secondary-currency');

    if (showSymbolEl) showSymbolEl.checked = prefs.showCurrencySymbol !== false;
    if (compactCheck) compactCheck.checked = !!financeData.useCompactNumbers;
    if (negFormatEl) negFormatEl.value = prefs.negativeFormat || 'minus';
    if (decEl) decEl.value = prefs.decimals !== undefined ? prefs.decimals : 2;
    if (secCurrEl) {
        const safeSec = (prefs.secondaryCurrency === 'USD' || prefs.secondaryCurrency === 'EUR') ? prefs.secondaryCurrency : '';
        secCurrEl.value = safeSec;
        const trigTxt = document.querySelector('#bento-trigger-pref-secondary-currency .bento-trigger-text');
        const selOpt = secCurrEl.options[secCurrEl.selectedIndex];
        if (trigTxt && selOpt) trigTxt.textContent = selOpt.textContent;
    }

    const showBalAfterEl = document.getElementById('pref-show-balance-after-save');
    if (showBalAfterEl) {
        showBalAfterEl.checked = prefs.showBalanceAfterSave !== false;
        if (!showBalAfterEl.dataset.bound) {
            showBalAfterEl.dataset.bound = '1';
            showBalAfterEl.addEventListener('change', (ev) => {
                if (!financeData.preferences) financeData.preferences = {};
                financeData.preferences.showBalanceAfterSave = !!ev.target.checked;
                localStorage.setItem('myFinances', JSON.stringify(financeData));
            });
        }
    }
}

['pref-show-symbol', 'pref-negative-format', 'pref-decimals', 'pref-secondary-currency'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', (e) => {
        if (!financeData.preferences) financeData.preferences = {};
        if (id === 'pref-show-symbol') financeData.preferences.showCurrencySymbol = e.target.checked;
        if (id === 'pref-negative-format') financeData.preferences.negativeFormat = e.target.value;
        if (id === 'pref-decimals') financeData.preferences.decimals = parseInt(e.target.value, 10);
        if (id === 'pref-secondary-currency') {
            const v = String(e.target.value || '').toUpperCase();
            financeData.preferences.secondaryCurrency = (v === 'USD' || v === 'EUR') ? v : '';
        }
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        updateDashboard();
    });
});

// ============================================================
// PAQUETE COMPARTIDO PARCIAL CIFRADO (.LUMEN-PACK · AES-256-GCM)
// ============================================================
(() => {
    const PACK_MAX_BYTES = 10 * 1024 * 1024;
    const PACK_KDF_ITERS = 210000;

    const bytesToB64 = (u8) => {
        let bin = '';
        for (let i = 0; i < u8.length; i += 0x4000) {
            bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x4000));
        }
        return btoa(bin);
    };

    const b64ToBytes = (b64) => {
        const bin = atob(String(b64 || ''));
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
    };

    const encryptSharedPack = async (packObj, password) => {
        if (!globalThis.crypto?.subtle) throw new Error('El cifrado Web Crypto no está disponible en este contexto.');
        const pass = String(password || '');
        if (pass.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
        const enc = new TextEncoder();
        const salt = new Uint8Array(16);
        const iv = new Uint8Array(12);
        globalThis.crypto.getRandomValues(salt);
        globalThis.crypto.getRandomValues(iv);

        const baseKey = await globalThis.crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
        const aesKey = await globalThis.crypto.subtle.deriveKey(
            { name: 'PBKDF2', salt, iterations: PACK_KDF_ITERS, hash: 'SHA-256' },
            baseKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt']
        );
        const cipherBuf = await globalThis.crypto.subtle.encrypt(
            { name: 'AES-GCM', iv },
            aesKey,
            enc.encode(JSON.stringify(packObj))
        );
        return JSON.stringify({
            lumenSharedPack: true,
            version: '2.3.1',
            alg: 'AES-256-GCM',
            kdf: 'PBKDF2-SHA256',
            iterations: PACK_KDF_ITERS,
            salt: bytesToB64(salt),
            iv: bytesToB64(iv),
            ct: bytesToB64(new Uint8Array(cipherBuf))
        });
    };

    const decryptSharedPack = async (rawText, password) => {
        if (!globalThis.crypto?.subtle) throw new Error('El descifrado Web Crypto no está disponible en este contexto.');
        const env = JSON.parse(String(rawText || ''));
        if (!env || !env.lumenSharedPack || !env.salt || !env.iv || !env.ct) {
            throw new Error('El archivo no corresponde a un paquete compartido (.lumen-pack) válido.');
        }
        const iters = Math.min(600000, Math.max(100000, parseInt(env.iterations, 10) || PACK_KDF_ITERS));
        const enc = new TextEncoder();
        const baseKey = await globalThis.crypto.subtle.importKey('raw', enc.encode(String(password || '')), 'PBKDF2', false, ['deriveKey']);
        const aesKey = await globalThis.crypto.subtle.deriveKey(
            { name: 'PBKDF2', salt: b64ToBytes(env.salt), iterations: iters, hash: 'SHA-256' },
            baseKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['decrypt']
        );
        try {
            const plainBuf = await globalThis.crypto.subtle.decrypt(
                { name: 'AES-GCM', iv: b64ToBytes(env.iv) },
                aesKey,
                b64ToBytes(env.ct)
            );
            const parsed = JSON.parse(new TextDecoder().decode(plainBuf));
            return window.LumenSecurity?.deepCleanObject ? window.LumenSecurity.deepCleanObject(parsed) : parsed;
        } catch (_) {
            throw new Error('Contraseña incorrecta o paquete dañado.');
        }
    };

    const buildTxSyncKey = (tx) => {
        if (tx?.packSyncKey) return String(tx.packSyncKey);
        return `lp_${tx?.id || 0}_${tx?.type || 'x'}_${round2(tx?.amount || 0)}_${String(tx?.description || '').slice(0, 28)}`;
    };

    const collectPackTransactions = (scope, value) => {
        const all = (financeData.transactions || []).filter((t) =>
            t && !t.isDeleted && !t.isAdjustment && !t.isGmfTax && t.type !== 'transfer'
        );
        if (scope === 'month') {
            return all.filter((t) => getTxMonthId(t) === value);
        }
        if (scope === 'tag') {
            const target = String(value || '').replace(/^#+/, '').toLowerCase();
            return all.filter((t) => Array.isArray(t.tags) && t.tags.some((tg) => String(tg).toLowerCase() === target));
        }
        if (scope === 'account') {
            return all.filter((t) => String(t.account) === String(value));
        }
        return [];
    };

    const openLumenPackExportModal = () => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        if (window.LUMEN_IS_WEB_DEMO) {
            showBackupToast('Disponible en la app instalada', true);
            return;
        }

        let modalEl = document.getElementById('lumen-pack-export-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'lumen-pack-export-modal';
            modalEl.className = 'modal hidden';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            modalEl.style.cssText = 'z-index: 2660;';
            modalEl.innerHTML = `
                <div class="modal-content sim-modal-shell" style="max-width:430px;">
                    <div class="sim-sheet-head">
                        <button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                        <div class="sim-sheet-head-copy">
                            <h3>Crear Paquete Compartido</h3>
                            <small>Exporta solo un recorte cifrado (.lumen-pack)</small>
                        </div>
                        <button type="button" id="close-lumen-pack-modal-btn" class="sim-close-x" aria-label="Cerrar">✕</button>
                    </div>
                    <div class="sim-sheet-body">
                        <div class="form-group">
                            <label>¿Qué deseas compartir?</label>
                            <div id="lumen-pack-scope-seg" class="segmented-control" role="radiogroup">
                                <button type="button" class="segmented-btn active" data-pack-scope="month">Un mes</button>
                                <button type="button" class="segmented-btn" data-pack-scope="tag">#Etiqueta / Viaje</button>
                                <button type="button" class="segmented-btn" data-pack-scope="account">Una cuenta</button>
                            </div>
                        </div>
                        <div class="form-group" style="margin-top:10px;">
                            <label id="lumen-pack-value-label" for="lumen-pack-value-select">Seleccionar mes</label>
                            <select id="lumen-pack-value-select" class="modal-input" style="width:100%;"></select>
                        </div>
                        <div id="lumen-pack-preview-box" class="glass-sub-box" style="padding:10px 12px; margin:10px 0 14px 0; font-size:0.75rem; color:var(--text-muted);"></div>
                        <button type="button" id="btn-confirm-export-lumen-pack" class="btn btn-primary" style="width:100%;">Cifrar y descargar (.lumen-pack)</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modalEl);
            modalEl.querySelector('#close-lumen-pack-modal-btn')?.addEventListener('click', () => modalEl.classList.add('hidden'));
            modalEl.addEventListener('click', (ev) => { if (ev.target === modalEl) modalEl.classList.add('hidden'); });
        }

        let activeScope = 'month';
        const selEl = modalEl.querySelector('#lumen-pack-value-select');
        const lblEl = modalEl.querySelector('#lumen-pack-value-label');
        const prevEl = modalEl.querySelector('#lumen-pack-preview-box');
        const confirmBtn = modalEl.querySelector('#btn-confirm-export-lumen-pack');
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;

        const updatePreview = () => {
            const val = selEl?.value || '';
            const items = val ? collectPackTransactions(activeScope, val) : [];
            const totalExp = round2(items.filter((t) => t.type === 'expense').reduce((s, t) => s + round2(t.amount), 0));
            const totalInc = round2(items.filter((t) => t.type === 'income').reduce((s, t) => s + round2(t.amount), 0));
            if (prevEl) {
                if (items.length === 0) {
                    prevEl.innerHTML = 'No hay ingresos ni gastos activos en esta selección.';
                } else {
                    prevEl.innerHTML = `<strong style="color:var(--text-main);">${items.length} movimiento${items.length === 1 ? '' : 's'}</strong> listo${items.length === 1 ? '' : 's'} para compartir · Gastos: <b class="privacy-sensitive">${formatMoney(totalExp)}</b>${totalInc > 0 ? ` · Ingresos: <b class="privacy-sensitive">${formatMoney(totalInc)}</b>` : ''}.<br><small>No incluye tus saldos bancarios, PIN, nómina ni otras cuentas.</small>`;
                }
            }
            if (confirmBtn) confirmBtn.disabled = items.length === 0;
        };

        const populateOptions = () => {
            if (!selEl) return;
            if (activeScope === 'month') {
                if (lblEl) lblEl.textContent = 'Mes a compartir';
                const mSet = new Set([getMonthId(viewDate), getMonthId(currentDate)]);
                (financeData.transactions || []).forEach((t) => {
                    if (t && !t.isDeleted && !t.isAdjustment && t.type !== 'transfer') mSet.add(getTxMonthId(t));
                });
                const months = Array.from(mSet).filter((m) => /^\d{4}-\d{2}$/.test(m)).sort((a, b) => b.localeCompare(a));
                selEl.innerHTML = months.map((m) => `<option value="${escA(m)}">${esc(m)}</option>`).join('');
                selEl.value = getMonthId(viewDate);
            } else if (activeScope === 'tag') {
                if (lblEl) lblEl.textContent = 'Etiqueta o viaje (#)';
                const tagCounts = {};
                (financeData.transactions || []).forEach((t) => {
                    if (t && !t.isDeleted && !t.isAdjustment && t.type !== 'transfer' && Array.isArray(t.tags)) {
                        t.tags.forEach((tg) => { tagCounts[tg] = (tagCounts[tg] || 0) + 1; });
                    }
                });
                const tags = Object.keys(tagCounts).sort((a, b) => tagCounts[b] - tagCounts[a]);
                selEl.innerHTML = tags.length > 0
                    ? tags.map((tg) => `<option value="${escA(tg)}">#${esc(tg)} (${tagCounts[tg]})</option>`).join('')
                    : '<option value="">Sin etiquetas activas</option>';
            } else {
                if (lblEl) lblEl.textContent = 'Cuenta o tarjeta';
                const accs = (financeData.customAccounts || []).filter((a) => a && !String(a.id).startsWith('CxC_'));
                selEl.innerHTML = accs.map((a) => `<option value="${escA(a.id)}">${esc(stripLeadingEmoji(a.name))}</option>`).join('');
            }
            updatePreview();
        };

        modalEl.querySelectorAll('#lumen-pack-scope-seg [data-pack-scope]').forEach((btn) => {
            btn.classList.toggle('active', btn.getAttribute('data-pack-scope') === activeScope);
            btn.onclick = () => {
                activeScope = btn.getAttribute('data-pack-scope') || 'month';
                modalEl.querySelectorAll('#lumen-pack-scope-seg [data-pack-scope]').forEach((b) => {
                    b.classList.toggle('active', b === btn);
                });
                populateOptions();
            };
        });
        if (selEl) selEl.onchange = updatePreview;

        if (confirmBtn) {
            confirmBtn.onclick = async () => {
                const chosenVal = selEl?.value || '';
                const txs = collectPackTransactions(activeScope, chosenVal);
                if (txs.length === 0) return;

                const password = await window.openLumenBackupPasswordModal?.({
                    mode: 'export',
                    title: 'Cifrar Paquete Compartido',
                    description: 'Crea una contraseña de al menos 6 caracteres para compartir este recorte con seguridad (<b>AES-256-GCM</b>).',
                    labelText: 'Contraseña del paquete',
                    submitText: 'Cifrar y descargar'
                });
                if (!password) return;

                try {
                    const senderName = String(safeJsonParse(localStorage.getItem('myFinancesAuth'), {})?.name || 'Lumen').trim().slice(0, 50);
                    const labelTxt = selEl.options[selEl.selectedIndex]?.textContent || chosenVal;
                    const sanitizedTxs = txs.map((t) => ({
                        packSyncKey: buildTxSyncKey(t),
                        id: t.id,
                        monthId: getTxMonthId(t),
                        type: t.type,
                        status: t.status === 'pending' ? 'pending' : 'closed',
                        category: t.category || (t.type === 'income' ? 'Otros Ingresos' : 'Otros Gastos'),
                        subcategory: t.subcategory || 'General',
                        ...(t.merchant ? { merchant: t.merchant } : {}),
                        description: stripLeadingEmoji(t.description || ''),
                        amount: round2(t.amount || 0),
                        budgetedAmount: round2(t.budgetedAmount || 0),
                        date: t.date || '',
                        ...(Array.isArray(t.tags) && t.tags.length > 0 ? { tags: [...t.tags] } : {}),
                        ...(t.originalCurrency ? {
                            originalCurrency: t.originalCurrency,
                            originalAmount: round2(t.originalAmount || 0),
                            exchangeRateApplied: Number(t.exchangeRateApplied || 0)
                        } : {})
                    }));

                    const packPayload = {
                        app: 'Lumen',
                        version: '2.3.1',
                        createdAt: new Date().toISOString(),
                        senderName,
                        scope: activeScope,
                        scopeLabel: labelTxt,
                        transactions: sanitizedTxs
                    };

                    const encStr = await encryptSharedPack(packPayload, password);
                    const cleanTag = String(chosenVal).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 28) || 'recorte';
                    const fileName = `Lumen_Pack_${cleanTag}_${new Date().toLocaleDateString('en-CA')}.lumen-pack`;
                    await window.downloadLumenFile?.({
                        content: encStr,
                        fileName,
                        mimeType: 'application/octet-stream',
                        fallbackName: 'Lumen_Pack.lumen-pack'
                    });
                    modalEl.classList.add('hidden');
                    showBackupToast(`Paquete cifrado creado (${sanitizedTxs.length} mov.)`);
                } catch (err) {
                    showBackupToast(err?.message || 'No se pudo generar el paquete compartido', true);
                }
            };
        }

        populateOptions();
        modalEl.classList.remove('hidden');
    };

    const handleImportLumenPackFile = async (file) => {
        if (!file || window.LumenSecurity?.isVaultLocked?.()) return;
        if (window.LUMEN_IS_WEB_DEMO) {
            showBackupToast('Disponible en la app instalada', true);
            return;
        }
        if (file.size > PACK_MAX_BYTES) {
            showBackupToast('El paquete supera el límite seguro (10 MB)', true);
            return;
        }
        try {
            const rawText = await file.text();
            const password = await window.openLumenBackupPasswordModal?.({
                mode: 'import',
                fileName: file.name,
                title: 'Abrir Paquete Compartido',
                description: `Ingresa la contraseña del paquete <b>${(window.escapeHtml || String)(file.name)}</b> para fusionar los movimientos sin duplicados.`,
                labelText: 'Contraseña del paquete',
                submitText: 'Desbloquear paquete'
            });
            if (!password) return;

            const pack = await decryptSharedPack(rawText, password);
            const incoming = Array.isArray(pack?.transactions) ? pack.transactions : [];
            if (incoming.length === 0) {
                showBackupToast('El paquete no contiene movimientos válidos', true);
                return;
            }

            const existingKeys = new Set((financeData.transactions || []).filter((t) => t && !t.isDeleted).map(buildTxSyncKey));
            const newOnes = incoming.filter((it) => !existingKeys.has(buildTxSyncKey(it)));
            const dupCount = incoming.length - newOnes.length;

            if (newOnes.length === 0) {
                showBackupToast(`Todos los movimientos (${incoming.length}) ya estaban importados`);
                return;
            }

            const targetAccId = getDefaultAccountId(false);
            const targetAccName = stripLeadingEmoji(getAccountObj(targetAccId)?.name || 'Efectivo');
            const sender = (window.escapeHtml || String)(pack.senderName || 'otro usuario');
            const label = (window.escapeHtml || String)(pack.scopeLabel || '');

            const applyPackMerge = () => {
                const usedIds = new Set((financeData.transactions || []).map((t) => Number(t.id)));
                newOnes.forEach((it, idx) => {
                    const txType = it.type === 'income' ? 'income' : 'expense';
                    let newId = Number(it.id) || (Date.now() + idx * 10);
                    while (usedIds.has(newId)) newId += 1;
                    usedIds.add(newId);

                    const catList = financeData.categories?.[txType] || [];
                    const rawCat = String(it.category || (txType === 'income' ? 'Otros Ingresos' : 'Otros Gastos')).trim().slice(0, 60);
                    const rawSub = String(it.subcategory || 'General').trim().slice(0, 60) || 'General';
                    let matchedCat = catList.find((c) => normalizeCategoryName(stripLeadingEmoji(c.name)) === normalizeCategoryName(stripLeadingEmoji(rawCat)));
                    if (!matchedCat) {
                        matchedCat = { name: rawCat, icon: typeof inferCategoryIcon === 'function' ? inferCategoryIcon(rawCat, txType) : 'layers', isArchived: false, isFixed: false, rollover: 'none', subcategories: [] };
                        catList.push(matchedCat);
                    }
                    if (rawSub !== 'General' && !matchedCat.subcategories.some((s) => normalizeCategoryName(s.name) === normalizeCategoryName(rawSub))) {
                        matchedCat.subcategories.push({ name: rawSub, icon: matchedCat.icon || 'layers', limit: 0, isArchived: false, isFixed: false, frequency: 'monthly', startMonth: 0, rollover: 'none', isMonthly: false, months: [] });
                    }

                    const mergedTags = Array.from(new Set([...(Array.isArray(it.tags) ? it.tags : []), 'compartido']));
                    financeData.transactions.push({
                        id: newId,
                        monthId: /^\d{4}-\d{2}$/.test(String(it.monthId || '')) ? String(it.monthId) : getMonthId(new Date(newId)),
                        type: txType,
                        status: it.status === 'pending' ? 'pending' : 'closed',
                        account: targetAccId,
                        category: matchedCat.name,
                        subcategory: rawSub,
                        ...(it.merchant ? { merchant: String(it.merchant).trim().slice(0, 60) } : {}),
                        description: String(it.description || 'Movimiento compartido').trim().slice(0, 140),
                        amount: Math.max(0, round2(it.amount || 0)),
                        budgetedAmount: Math.max(0, round2(it.budgetedAmount || 0)),
                        date: String(it.date || ''),
                        isAdjustment: false,
                        tags: mergedTags,
                        packSyncKey: buildTxSyncKey(it),
                        ...(it.originalCurrency ? {
                            originalCurrency: String(it.originalCurrency).slice(0, 8),
                            originalAmount: round2(it.originalAmount || 0),
                            exchangeRateApplied: Number(it.exchangeRateApplied || 0)
                        } : {})
                    });
                });

                localStorage.setItem('myFinances', JSON.stringify(financeData));
                updateDashboard();
                showBackupToast(`Se integraron ${newOnes.length} mov.${dupCount > 0 ? ` (${dupCount} ya existían)` : ''}`);
            };

            if (typeof window.openBentoConfirmModal === 'function') {
                window.openBentoConfirmModal({
                    title: 'Fusionar Paquete Compartido',
                    subtitle: `${newOnes.length} nuevo${newOnes.length === 1 ? '' : 's'}${dupCount > 0 ? ` · ${dupCount} omitido${dupCount === 1 ? '' : 's'}` : ''}`,
                    message: `Paquete <b>${label}</b> enviado por <b>${sender}</b>.<br>Se agregarán <b>${newOnes.length} movimientos</b> en tu cuenta <b>${(window.escapeHtml || String)(targetAccName)}</b> con la etiqueta <code>#compartido</code>.`,
                    confirmText: 'Fusionar ahora',
                    cancelText: 'Cancelar',
                    danger: false,
                    onConfirm: applyPackMerge
                });
            } else {
                applyPackMerge();
            }
        } catch (err) {
            showBackupToast(err?.message || 'No se pudo importar el paquete compartido', true);
        }
    };

    document.getElementById('btn-export-lumen-pack')?.addEventListener('click', openLumenPackExportModal);
    document.getElementById('btn-import-lumen-pack')?.addEventListener('click', () => {
        document.getElementById('import-lumen-pack-input')?.click();
    });
    document.getElementById('import-lumen-pack-input')?.addEventListener('change', (ev) => {
        const f = ev.target.files?.[0];
        if (f) handleImportLumenPackFile(f);
        ev.target.value = '';
    });
    window.addEventListener('lumen:vault-locked', () => {
        document.getElementById('lumen-pack-export-modal')?.remove();
    });
})();

document.getElementById('btn-save-rates')?.addEventListener('click', () => {
    const usd = parseMoneyInput(document.getElementById('rate-usd-input').value) || 4150;
    const eur = parseMoneyInput(document.getElementById('rate-eur-input').value) || 4420;
    
    const prevInf = parseFloat((document.getElementById('rate-inf-prev-input').value || '0').replace(',', '.')) || 0;
    const currInf = parseFloat((document.getElementById('rate-inf-curr-input').value || '0').replace(',', '.')) || 0;

    if (!financeData.exchangeRates) financeData.exchangeRates = {};
    financeData.exchangeRates.USD = usd;
    financeData.exchangeRates.EUR = eur;
    financeData.exchangeRates.infPrev = prevInf;
    financeData.exchangeRates.infCurr = currInf;
    
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    if (typeof showBackupToast === 'function') showBackupToast('Tasas e indicadores actualizados');
});

document.getElementById('menu-currency-btn')?.addEventListener('click', () => {
    const rates = financeData.exchangeRates || { USD: 4150, EUR: 4420, infPrev: 9.28, infCurr: 7.16 };
    const usdInput = document.getElementById('rate-usd-input');
    const eurInput = document.getElementById('rate-eur-input');
    const infPrevInput = document.getElementById('rate-inf-prev-input');
    const infCurrInput = document.getElementById('rate-inf-curr-input');
    
    const currentYear = new Date().getFullYear();
    const lblPrev = document.getElementById('label-inf-prev');
    const lblCurr = document.getElementById('label-inf-curr');
    if (lblPrev) lblPrev.innerText = `Cierre Dic. ${currentYear - 1} (%)`;
    if (lblCurr) lblCurr.innerText = `Promedio ${currentYear} (%)`;

    if (usdInput) usdInput.value = formatNumberInput(rates.USD);
    if (eurInput) eurInput.value = formatNumberInput(rates.EUR);
    if (infPrevInput) infPrevInput.value = String(rates.infPrev || 0).replace('.', ',');
    if (infCurrInput) infCurrInput.value = String(rates.infCurr || 0).replace('.', ',');
});

const closeSyncRatesModal = () => {
    document.getElementById('sync-rates-result-modal')?.classList.add('hidden');
};

const showSyncRatesResult = (isSuccess, title, htmlBody) => {
    const modal = document.getElementById('sync-rates-result-modal');
    const iconBox = document.getElementById('sync-rates-modal-icon');
    const titleEl = document.getElementById('sync-rates-modal-title');
    const bodyEl = document.getElementById('sync-rates-modal-body');

    if (!modal || !iconBox || !titleEl || !bodyEl) return;

    if (isSuccess) {
        iconBox.style.background = 'var(--positive-bg)';
        iconBox.style.color = 'var(--positive)';
        iconBox.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
    } else {
        iconBox.style.background = 'rgba(245, 158, 11, 0.14)';
        iconBox.style.color = '#f59e0b';
        iconBox.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
    }

    titleEl.textContent = title;
    bodyEl.innerHTML = htmlBody;
    modal.classList.remove('hidden');
};

document.getElementById('close-sync-rates-modal-btn')?.addEventListener('click', closeSyncRatesModal);
document.getElementById('btn-done-sync-rates')?.addEventListener('click', closeSyncRatesModal);

let lastRatesSyncAt = 0;
document.getElementById('btn-sync-rates')?.addEventListener('click', async (e) => {
    const nowTs = Date.now();
    if (nowTs - lastRatesSyncAt < 30000) {
        const waitSec = Math.ceil((30000 - (nowTs - lastRatesSyncAt)) / 1000);
        if (typeof showBackupToast === 'function') {
            showBackupToast(`Espera ${waitSec} s para volver a consultar`, true);
        }
        return;
    }
    const btn = e.currentTarget;
    const originalText = btn.innerHTML;
    btn.innerHTML = `<span style="display:inline-flex; align-items:center; justify-content:center; gap:6px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg><span>Consultando...</span></span>`;
    btn.disabled = true;
    btn.classList.add('is-busy-crypto');

    let timedOutCount = 0;
    try {
        if (!navigator.onLine) throw new Error('No hay conexión a internet.');

        // Consulta en solo lectura a APIs publicas autorizadas por el Cortafuegos Local-First (corte limpio 7 s)
        let usdCop = 0;
        let eurCop = 0;

        const fetchRateJson = async (url, timeoutMs = 7000) => {
            const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const tId = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
            try {
                const resp = await fetch(url, ctrl ? { signal: ctrl.signal } : {});
                if (!resp.ok) return null;
                return await resp.json();
            } catch (fetchErr) {
                if (fetchErr?.name === 'AbortError') timedOutCount += 1;
                return null;
            } finally {
                if (tId) clearTimeout(tId);
            }
        };

        const trmArr = await fetchRateJson('https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=1&$order=vigenciadesde%20DESC');
        const trmVal = parseFloat(trmArr?.[0]?.valor);
        if (Number.isFinite(trmVal) && trmVal > 500 && trmVal < 50000) usdCop = trmVal;

        if (!usdCop) {
            const dataUsd = await fetchRateJson('https://open.er-api.com/v6/latest/USD');
            const copVal = Number(dataUsd?.rates?.COP);
            if (Number.isFinite(copVal) && copVal > 500 && copVal < 50000) usdCop = copVal;
        }
        if (!usdCop) throw new Error('Error consultando tasa USD.');

        const dataEur = await fetchRateJson('https://open.er-api.com/v6/latest/EUR');
        const eurDirect = Number(dataEur?.rates?.COP);
        if (Number.isFinite(eurDirect) && eurDirect > 500 && eurDirect < 60000) {
            eurCop = eurDirect;
        }

        if (!eurCop && usdCop > 0) {
            const dataFrank = await fetchRateJson('https://api.frankfurter.app/latest?from=EUR&to=USD');
            const eurUsd = Number(dataFrank?.rates?.USD);
            if (Number.isFinite(eurUsd) && eurUsd > 0.5 && eurUsd < 3) {
                eurCop = round2(usdCop * eurUsd);
            }
        }

        if (usdCop > 0 && eurCop > 0) {
            lastRatesSyncAt = Date.now();
            const usdInput = document.getElementById('rate-usd-input');
            const eurInput = document.getElementById('rate-eur-input');
            if (usdInput) usdInput.value = formatNumberInput(usdCop);
            if (eurInput) eurInput.value = formatNumberInput(eurCop);

            if (!financeData.exchangeRates) financeData.exchangeRates = {};
            financeData.exchangeRates.USD = round2(usdCop);
            financeData.exchangeRates.EUR = round2(eurCop);
            localStorage.setItem('myFinances', JSON.stringify(financeData));

            showSyncRatesResult(
                true,
                'Tasas actualizadas',
                `
                <div class="glass-sub-box" style="margin-bottom: 0; display: flex; flex-direction: column; gap: 8px;">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <span style="color: var(--text-muted); font-weight: 600;">1 USD (TRM Oficial / Ref.)</span>
                        <strong style="color: var(--text-main); font-size: 0.8438rem;">${formatMoney(usdCop)} COP</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 8px; border-top: 1px dashed var(--border-color);">
                        <span style="color: var(--text-muted); font-weight: 600;">1 EUR</span>
                        <strong style="color: var(--text-main); font-size: 0.8438rem;">${formatMoney(eurCop)} COP</strong>
                    </div>
                </div>
                `
            );
        } else {
            throw new Error('Datos incompletos de las fuentes de divisas.');
        }
    } catch (err) {
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const isTimeout = timedOutCount > 0;
        const mainMsg = isTimeout
            ? 'La red tardó demasiado en responder (7 s).'
            : (err?.message || 'Error de red');
        const subMsg = isTimeout
            ? 'Seguimos usando tus últimas tasas guardadas en el dispositivo. Puedes reintentar luego o editarlas manualmente.'
            : 'Seguimos usando tus tasas guardadas. Revisa tu conexión a internet o ingresa los valores manualmente.';
        showSyncRatesResult(
            false,
            isTimeout ? 'Red lenta o inestable' : 'No se pudo consultar',
            `<p style="margin-bottom: 8px;"><strong style="color: var(--text-main);">${esc(mainMsg)}</strong></p><p style="margin: 0;">${subMsg}</p>`
        );
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
        btn.classList.remove('is-busy-crypto');
    }
});

document.getElementById('account-include-liquidity')?.addEventListener('change', (e) => {
    const accountId = document.getElementById('reconcile-account-id')?.value;
    const acc = financeData.customAccounts.find(a => String(a.id) === String(accountId));
    if (!acc) return;
    const isIncluded = Boolean(e.target.checked);
    const liqBadge = document.getElementById('detail-account-liquidity-badge');
    if (liqBadge && acc.category === 'asset' && !String(acc.id).startsWith('CxC_')) {
        liqBadge.classList.remove('hidden');
        liqBadge.classList.toggle('is-on', isIncluded);
        liqBadge.classList.toggle('is-off', !isIncluded);
        liqBadge.innerHTML = `<span class="detail-acc-liq-dot" aria-hidden="true"></span><span>${isIncluded ? 'Cuenta líquida' : 'Cuenta aislada'}</span>`;
    }
    if (Boolean(acc.excludeFromLiquidity) === !isIncluded) return;
    acc.excludeFromLiquidity = !isIncluded;
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    updateDashboard();
});

const toggleLiquidityHint = (checkboxId, hintId) => {
    const check = document.getElementById(checkboxId);
    const hint = document.getElementById(hintId);
    if (!check || !hint) return;

    const renderHint = (isOn) => {
        hint.style.backgroundColor = '';
        hint.style.borderColor = '';
        hint.classList.add('liquidity-hint-card');
        hint.classList.toggle('is-liquid-on', isOn);
        hint.classList.toggle('is-liquid-off', !isOn);

        if (isOn) {
            hint.innerHTML = `
                <div class="liq-hint-inner">
                    <span class="liq-hint-icon is-on">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
                    </span>
                    <div class="liq-hint-copy">
                        <strong class="liq-hint-title">Cuenta Líquida (Activado)</strong>
                        <span>Suma a tu Patrimonio y queda disponible para tu <b>Libre Seguro Hoy</b>. Ideal para nómina o uso diario.</span>
                    </div>
                </div>`;
        } else {
            hint.innerHTML = `
                <div class="liq-hint-inner">
                    <span class="liq-hint-icon is-off">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                    </span>
                    <div class="liq-hint-copy">
                        <strong class="liq-hint-title">Cuenta Aislada (Desactivado)</strong>
                        <span>Aparecerá en tu Hoja de Balance, pero <b>no sumará</b> a tu Libre Seguro Hoy. Ideal para ahorros intocables o fondo de emergencia.</span>
                    </div>
                </div>`;
        }
    };

    renderHint(!!check.checked);
    check.addEventListener('change', (e) => renderHint(!!e.target.checked));
};

document.getElementById('notifications-config-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const selectedOffsets = Array.from(document.querySelectorAll('#notif-multi-days-chips [data-nday].active'))
        .map(el => parseInt(el.getAttribute('data-nday'), 10))
        .filter(n => !Number.isNaN(n))
        .sort((a, b) => b - a);
    const maxLeadDay = selectedOffsets.length > 0 ? Math.max(...selectedOffsets, 1) : 5;

    const prevNotifPrefs = financeData.notificationPrefs || {};
    const lockPrivacyRaw = String(document.getElementById('notif-lock-privacy')?.value || prevNotifPrefs.lockScreenPrivacy || 'private');
    const lockScreenPrivacy = ['private', 'mask', 'full'].includes(lockPrivacyRaw) ? lockPrivacyRaw : 'private';

    financeData.notificationPrefs = {
        ...prevNotifPrefs,
        pushEnabled: document.getElementById('notif-push-enabled') ? !!document.getElementById('notif-push-enabled').checked : true,
        fireTime: document.getElementById('notif-fire-time')?.value || '08:00',
        reminderOffsets: selectedOffsets.length > 0 ? selectedOffsets : [5, 1, 0],
        daysBefore: maxLeadDay,
        budgetPct: parseInt(document.getElementById('notif-budget-pct').value, 10) || 85,
        pendingEnabled: !!document.getElementById('notif-pending-enabled')?.checked,
        dailyReminderEnabled: !!document.getElementById('notif-daily-enabled')?.checked,
        dailyReminderTime: document.getElementById('notif-daily-time')?.value || '19:30',
        overdueEnabled: document.getElementById('notif-overdue-enabled') ? !!document.getElementById('notif-overdue-enabled').checked : true,
        ccPaymentReminder: document.getElementById('notif-cc-payment-enabled') ? !!document.getElementById('notif-cc-payment-enabled').checked : true,
        ccCutoffReminder: !!document.getElementById('notif-cc-cutoff-enabled')?.checked,
        lockScreenPrivacy
    };
    // Las preferencias de captura (+), proyecciones y sonido se gestionan en Cuentas y Presupuesto y Personalizacion Visual
    
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    if (financeData.notificationPrefs?.pushEnabled !== false
        && !window.Capacitor?.isNativePlatform?.()
        && typeof Notification !== 'undefined'
        && Notification.permission === 'default') {
        Notification.requestPermission().then(() => updateDashboard()).catch(() => {});
    }
    hasUnsavedChanges = false; 
    if (typeof window.showLumenToast === 'function') { window.showLumenToast('Alertas y calendario actualizados', 'success'); } else { alert('Preferencias de alertas guardadas.'); }
    window.syncNativeLocalNotifications?.({ allowPrompt: false });
    updateDashboard();
});

(() => {
    const syncQuickEntryPrefsUI = () => {
        const prefs = financeData?.preferences || {};
        const acChk = document.getElementById('pref-autocomplete-enabled');
        const amtChk = document.getElementById('pref-quick-entry-amount');
        const fabSel = document.getElementById('pref-fab-default-type');
        if (acChk) acChk.checked = prefs.autocompleteEnabled !== false;
        if (amtChk) amtChk.checked = prefs.quickEntryFocus === 'amount';
        if (fabSel) {
            fabSel.value = ['expense', 'income', 'transfer'].includes(prefs.fabDefaultType) ? prefs.fabDefaultType : 'expense';
            fabSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
    };

    const notifViewEl = document.getElementById('profile-notifications-view');
    if (notifViewEl && !notifViewEl.dataset.quickEntrySyncBound) {
        notifViewEl.dataset.quickEntrySyncBound = '1';
        new MutationObserver(() => {
            if (!notifViewEl.classList.contains('hidden')) syncQuickEntryPrefsUI();
        }).observe(notifViewEl, { attributes: true, attributeFilter: ['class'] });
    }
    syncQuickEntryPrefsUI();

    document.getElementById('btn-clear-autocomplete-memory')?.addEventListener('click', () => {
        const doClear = () => {
            if (!financeData.preferences) financeData.preferences = {};
            financeData.preferences.autocompleteClearedAt = Date.now();
            delete financeData.preferences.lastAccount;
            delete financeData.preferences.lastCategory;
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            window.showLumenToast?.('Sugerencias previas limpiadas (tus movimientos siguen intactos)', 'success');
        };
        if (typeof window.openBentoConfirmModal === 'function') {
            window.openBentoConfirmModal({
                title: 'Limpiar memoria de autocompletar',
                subtitle: 'Tus movimientos históricos no se borran',
                message: 'Lumen dejará de sugerir comercios y conceptos anteriores a hoy y aprenderá de cero con tus próximos registros.',
                confirmText: 'Sí, limpiar',
                cancelText: 'Cancelar',
                danger: false,
                onConfirm: doClear
            });
        } else {
            doClear();
        }
    });
})();

document.getElementById('btn-generate-monthly-ics')?.addEventListener('click', () => {
    const salaryCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), {});
    const nowDt = new Date();
    const resolvedDays = window.getResolvedSalaryPayDays(salaryCfg, nowDt.getFullYear(), nowDt.getMonth());
    const upcomingThisMonth = resolvedDays.find(d => d >= nowDt.getDate());
    let evDate;
    if (upcomingThisMonth) {
        evDate = new Date(nowDt.getFullYear(), nowDt.getMonth(), upcomingThisMonth, 18, 0, 0);
    } else {
        const nextM = new Date(nowDt.getFullYear(), nowDt.getMonth() + 1, 1);
        const nextDays = window.getResolvedSalaryPayDays(salaryCfg, nextM.getFullYear(), nextM.getMonth());
        evDate = new Date(nextM.getFullYear(), nextM.getMonth(), nextDays[0] || 28, 18, 0, 0);
    }
    downloadIcsEvent('Revisar Presupuesto Lumen', 'Alarma general para revisar tu cierre de mes y pagos de nómina.', evDate);
});

document.getElementById('btn-lock-app-profile')?.addEventListener('click', () => initAuthUI(true));
document.getElementById('profile-enable-pin')?.addEventListener('change', (e) => {
    const pinGroup = document.getElementById('profile-pin-group');
    const disableGroup = document.getElementById('profile-disable-pin-group');
    const submitBtn = document.getElementById('profile-pin-submit-btn');
    const hasExistingPin = !!(authData && authData.pinEnabled);

    document.getElementById('profile-pin-error')?.classList.add('hidden');

    if (e.target.checked) {
        disableGroup?.classList.add('hidden');
        pinGroup?.classList.remove('hidden');
        if (submitBtn) submitBtn.innerText = hasExistingPin ? 'Actualizar Seguridad' : 'Guardar y Activar PIN';
        setTimeout(() => document.getElementById('profile-new-pin')?.focus(), 80);
    } else {
        pinGroup?.classList.add('hidden');
        if (hasExistingPin) {
            disableGroup?.classList.remove('hidden');
            if (submitBtn) submitBtn.innerText = 'Desactivar Bloqueo';
            setTimeout(() => document.getElementById('profile-current-pin')?.focus(), 80);
        } else {
            disableGroup?.classList.add('hidden');
            if (submitBtn) submitBtn.innerText = 'Actualizar Seguridad';
        }
    }
});

const showSecurityToast = (text) => {
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    document.querySelectorAll('.sw-toast').forEach(t => t.remove());
    const toast = document.createElement('div');
    toast.className = 'sw-toast';
    toast.style.cssText = 'gap: 7px; z-index: 3000;';
    toast.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg><span>${esc(text)}</span>`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
};

['profile-new-pin', 'profile-new-pin-confirm'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => {
        if (authData?.pinEnabled) {
            const hasTypedNew = Boolean(document.getElementById('profile-new-pin')?.value.trim());
            document.getElementById('profile-disable-pin-group')?.classList.toggle('hidden', !hasTypedNew);
        }
    });
});

document.getElementById('profile-pin-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!authData) return;
    const enablePin = !!document.getElementById('profile-enable-pin')?.checked;
    const newPin = document.getElementById('profile-new-pin')?.value.trim() || '';
    const confirmPin = document.getElementById('profile-new-pin-confirm')?.value.trim() || '';
    const currentPin = document.getElementById('profile-current-pin')?.value.trim() || '';
    const wantsBio = !!document.getElementById('profile-use-biometric')?.checked;
    const errEl = document.getElementById('profile-pin-error');
    const submitBtn = document.getElementById('profile-pin-submit-btn');
    const hasExistingPin = !!authData.pinEnabled;
    const autoUnlockToggle = document.getElementById('pin-auto-unlock-toggle');

    let generatedRecCode = null;
    let didSyncSecurityUI = false;
    const origSecBtnText = submitBtn ? submitBtn.innerText : '';
    const markSecBtnBusy = async (labelText) => {
        if (!submitBtn) return;
        submitBtn.disabled = true;
        submitBtn.classList.add('is-busy-crypto');
        if (labelText) submitBtn.innerText = labelText;
        await window.paintBeforeHeavyCrypto?.();
    };
    if (submitBtn) submitBtn.disabled = true;

    const selectedSecretMode = document.getElementById('profile-secret-mode')?.value === 'passphrase'
        ? 'passphrase'
        : 'pin';
    const currentSecretMode = window.LumenSecurity?.getConfiguredSecretMode?.() || authData.secretMode || 'pin';
    const isChangingMode = hasExistingPin && selectedSecretMode !== currentSecretMode;

    try {
        if (enablePin) {
            if (!window.crypto?.subtle || !window.LumenSecurity?.enableVaultEncryption) {
                throw new Error('El cifrado AES-256-GCM requiere abrir Lumen en HTTPS, localhost o en la app instalada.');
            }
            if (newPin || !hasExistingPin || isChangingMode) {
                if (hasExistingPin) {
                    const disableGroupEl = document.getElementById('profile-disable-pin-group');
                    disableGroupEl?.classList.remove('hidden');
                    if (!currentPin) {
                        if (errEl) {
                            errEl.innerText = 'Por seguridad, ingresa tu PIN o clave actual para autorizar el cambio.';
                            errEl.classList.remove('hidden');
                        }
                        document.getElementById('profile-current-pin')?.focus();
                        return;
                    }
                    const authCur = await verifyPin(currentPin);
                    if (!authCur.ok) {
                        if (errEl) {
                            errEl.innerText = authCur.envError || (authCur.locked
                                ? `Demasiados intentos. Espera ${authCur.remainingSec} s.`
                                : 'El PIN o clave actual es incorrecto.');
                            errEl.classList.remove('hidden');
                        }
                        return;
                    }
                }
                if (selectedSecretMode === 'passphrase') {
                    if (newPin.length < 8 || newPin.length > 64 || !/[a-zA-Z]/.test(newPin) || !/\d/.test(newPin)) {
                        if (errEl) {
                            errEl.innerText = 'La Clave Maestra debe tener entre 8 y 64 caracteres e incluir letras y números.';
                            errEl.classList.remove('hidden');
                        }
                        return;
                    }
                    if (newPin !== confirmPin) {
                        if (errEl) {
                            errEl.innerText = 'Las contraseñas maestras no coinciden.';
                            errEl.classList.remove('hidden');
                        }
                        return;
                    }
                } else {
                    if (newPin.length < 4 || newPin.length > 6 || !/^\d+$/.test(newPin)) {
                        if (errEl) {
                            errEl.innerText = 'Ingresa un PIN de 4 a 6 dígitos numéricos.';
                            errEl.classList.remove('hidden');
                        }
                        return;
                    }
                    if (newPin !== confirmPin) {
                    if (errEl) { errEl.innerText = 'Los PIN ingresados no coinciden.'; errEl.classList.remove('hidden'); }
                    return;
                }
                if (window.LumenSecurity?.isWeakPin?.(newPin)) {
                    if (errEl) { errEl.innerText = 'Evita PINs obvios o secuenciales (como 1234, 0000 o dígitos repetidos). Elige uno más variado.'; errEl.classList.remove('hidden'); }
                    return;
                }
            }
            await markSecBtnBusy('Cifrando bóveda...');
            generatedRecCode = generateRecoveryCode();
            const encRes = await window.LumenSecurity.enableVaultEncryption(newPin, generatedRecCode);
                if (encRes?.mode === 'http_fallback' || !localStorage.getItem('lumen_vault_v1')) {
                    if (!hasExistingPin && window.LumenSecurity?.disableVaultEncryption) {
                        await window.LumenSecurity.disableVaultEncryption().catch(() => {});
                    }
                    throw new Error('No se pudo inicializar el cifrado AES-256-GCM en este navegador. Usa HTTPS o la app instalada.');
                }
                authData.pinEnabled = true;
                authData.vaultVersion = 2;
                authData.pinLength = newPin.length;
                authData.secretMode = selectedSecretMode;
                delete authData.pinHash;
                delete authData.recoveryLegacyHash;
                delete authData.recoveryHash;
                localStorage.setItem('myFinancesAuth', JSON.stringify(authData));
            }

            if (wantsBio && !authData.biometricEnabled && typeof registerBiometricCredential === 'function') {
                const bioRes = await registerBiometricCredential(authData.name);
                if (!bioRes.ok) {
                    const bioCheck = document.getElementById('profile-use-biometric');
                    if (bioCheck) bioCheck.checked = false;
                    if (bioRes.reason !== 'cancelled' && errEl) {
                        errEl.innerText = `No se pudo activar ${window.getLumenBiometricUI?.().buttonLabel || 'biometría'} en este dispositivo.`;
                        errEl.classList.remove('hidden');
                    }
                }
            } else if (wantsBio && authData.biometricEnabled && generatedRecCode) {
                await window.LumenSecurity?.bindBiometricWrapper?.().catch(() => {});
            } else if (!wantsBio) {
                authData.biometricEnabled = false;
                authData.biometricCredId = null;
                await window.LumenSecurity?.unbindBiometricWrapper?.().catch(() => {});
            }
            localStorage.setItem('myFinancesAuth', JSON.stringify(authData));
        } else {
            if (hasExistingPin) {
                const disableGroupEl = document.getElementById('profile-disable-pin-group');
                disableGroupEl?.classList.remove('hidden');
                if (!currentPin) {
                    if (errEl) {
                        errEl.innerText = 'Ingresa tu PIN o clave actual para desactivar el bloqueo.';
                        errEl.classList.remove('hidden');
                    }
                    document.getElementById('profile-current-pin')?.focus();
                    return;
                }
                const checkRes = await verifyPin(currentPin);
                if (!checkRes.ok) {
                    if (errEl) {
                        errEl.innerText = checkRes.envError || (checkRes.locked
                            ? `Demasiados intentos. Espera ${checkRes.remainingSec} s.`
                            : 'PIN actual incorrecto. No se desactivó el bloqueo.');
                        errEl.classList.remove('hidden');
                    }
                    return;
                }
            }
            await markSecBtnBusy('Desactivando bloqueo...');
            await disableSecurityLock();
        }

        if (autoUnlockToggle) {
            const allowAutoUnlock = enablePin && (authData.secretMode || selectedSecretMode) === 'pin' && autoUnlockToggle.checked;
            localStorage.setItem('lumen_pin_auto_unlock', allowAutoUnlock ? 'true' : 'false');
        }

        errEl?.classList.add('hidden');
        ['profile-new-pin', 'profile-new-pin-confirm', 'profile-current-pin'].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.value = '';
                el.blur();
            }
        });
        hasUnsavedChanges = false;
    didSyncSecurityUI = true;
    syncUserUI();
    const secMsg = enablePin
        ? (selectedSecretMode === 'passphrase' ? 'Bóveda cifrada con Clave Maestra activa' : 'Bóveda cifrada y PIN activado')
        : 'Bloqueo de acceso desactivado';
    showSecurityToast(secMsg);
    if (generatedRecCode && typeof window.presentRecoveryCodeModal === 'function') {
        window.presentRecoveryCodeModal(generatedRecCode);
    }
} catch (err) {
    if (errEl) {
        errEl.innerText = err?.message || 'No se pudo actualizar la configuración de seguridad.';
        errEl.classList.remove('hidden');
    }
} finally {
    if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('is-busy-crypto');
        if (!didSyncSecurityUI && origSecBtnText) submitBtn.innerText = origSecBtnText;
    }
}
});

// Guardar preferencia de auto-desbloqueo solo con sesión desbloqueada y en modo PIN numérico
document.getElementById('pin-auto-unlock-toggle')?.addEventListener('change', (e) => {
    if (window.LumenSecurity?.isVaultLocked?.() || document.body.classList.contains('app-locked')) return;
    const activeMode = window.LumenSecurity?.getConfiguredSecretMode?.() || authData?.secretMode || 'pin';
    localStorage.setItem('lumen_pin_auto_unlock', (activeMode === 'pin' && e.target.checked) ? 'true' : 'false');
});

document.getElementById('transfer-payment-mode')?.addEventListener('change', (e) => {
    const strategyGroup = document.getElementById('extraordinary-strategy-group');
    if (e.target.value === 'extraordinary') strategyGroup?.classList.remove('hidden');
    else strategyGroup?.classList.add('hidden');
});

document.addEventListener('click', (e) => {
    if (e.target.closest('#btn-earnings-faq') || e.target.closest('#btn-pockets-faq')) {
        document.getElementById('pockets-faq-modal')?.classList.remove('hidden');
    }
    if (e.target.closest('#close-pockets-faq-btn')) {
        document.getElementById('pockets-faq-modal')?.classList.add('hidden');
    }
});

// ==========================================
// MÓDULO 16: SERVICE WORKER Y ARRANQUE ÚNICO DE LA APLICACIÓN
// ==========================================
const isCapacitorNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
const isLocalHttpDev = location.protocol === 'http:' && (
    location.hostname === 'localhost' ||
    location.hostname === '127.0.0.1'
) && localStorage.getItem('lumen_enable_dev_sw') !== '1';

if ((isCapacitorNativeApp || isLocalHttpDev) && 'serviceWorker' in navigator) {
    document.getElementById('sw-update-toast')?.classList.add('hidden');
    navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((r) => r.unregister().catch(() => {}));
    }).catch(() => {});
    if ('caches' in window) {
        caches.keys().then((keys) => {
            keys.forEach((k) => caches.delete(k).catch(() => {}));
        }).catch(() => {});
    }
}

const canRegisterSw = !isCapacitorNativeApp && !isLocalHttpDev && 'serviceWorker' in navigator && (
    location.protocol === 'https:' ||
    (location.protocol === 'http:' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1'))
);

if (canRegisterSw) {
    window.addEventListener('load', async () => {
        try {
            let refreshing = false;
            let deferredWaitingWorker = null;
            const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);
            const SW_RELOAD_COOLDOWN_MS = 15000;

            const wasRecentlyReloadedBySw = () => {
                try {
                    const lastReload = Number(sessionStorage.getItem('lumen_sw_reloaded_at')) || 0;
                    return lastReload > 0 && (Date.now() - lastReload) < SW_RELOAD_COOLDOWN_MS;
                } catch (_) {
                    return false;
                }
            };

            const isUserEditingOrModalOpen = () => Boolean(
                (typeof hasUnsavedChanges !== 'undefined' && hasUnsavedChanges) ||
                (typeof isAnyModalOpen === 'function' && isAnyModalOpen())
            );

            const triggerSafeReload = async () => {
                if (refreshing || !hadControllerAtBoot || wasRecentlyReloadedBySw()) {
                    document.getElementById('sw-update-toast')?.classList.add('hidden');
                    return;
                }
                refreshing = true;
                try { sessionStorage.setItem('lumen_sw_reloaded_at', String(Date.now())); } catch (_) {}
                try { await window.LumenSecurity?.flushVault?.(); } catch (_) {}
                try { await window.LumenDB?.flush?.(); } catch (_) {}
                window.location.reload();
            };

            navigator.serviceWorker.addEventListener('controllerchange', () => {
                if (isUserEditingOrModalOpen()) return;
                triggerSafeReload();
            });

            const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });

            const activateWaitingWorkerSafely = async (worker) => {
                if (!worker || refreshing || wasRecentlyReloadedBySw()) {
                    document.getElementById('sw-update-toast')?.classList.add('hidden');
                    return;
                }
                const toast = document.getElementById('sw-update-toast');
                if (toast) toast.classList.remove('hidden');
                try { await window.LumenSecurity?.flushVault?.(); } catch (_) {}
                try { await window.LumenDB?.flush?.(); } catch (_) {}
                worker.postMessage({ type: 'SKIP_WAITING' });

                setTimeout(() => {
                    if (refreshing) return;
                    if (!wasRecentlyReloadedBySw()) {
                        triggerSafeReload();
                    } else if (toast) {
                        toast.classList.add('hidden');
                    }
                }, 1800);
            };

            const promptUpdate = (worker) => {
                if (!worker || wasRecentlyReloadedBySw()) return;
                if (isUserEditingOrModalOpen()) {
                    deferredWaitingWorker = worker;
                    return;
                }
                deferredWaitingWorker = null;
                activateWaitingWorkerSafely(worker);
            };

            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden' && deferredWaitingWorker && !(typeof hasUnsavedChanges !== 'undefined' && hasUnsavedChanges)) {
                    const w = deferredWaitingWorker;
                    deferredWaitingWorker = null;
                    activateWaitingWorkerSafely(w);
                }
            });

            if (reg.waiting) promptUpdate(reg.waiting);

            reg.addEventListener('updatefound', () => {
                const newWorker = reg.installing;
                if (!newWorker) return;
                newWorker.addEventListener('statechange', () => {
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        promptUpdate(newWorker);
                    }
                });
            });

            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible' && !wasRecentlyReloadedBySw()) {
                    reg.update().catch(() => {});
                }
            });
        } catch (err) {
            console.warn('SW error:', err);
        }
    });
}

const setupDrawerSerialHierarchy = () => {
    const scrollEl = document.querySelector('#side-drawer .drawer-scroll');
    if (!scrollEl || scrollEl.dataset.serialReady === '1') return;
    scrollEl.dataset.serialReady = '1';

    if (!document.getElementById('drawer-calendar')) {
        const calBtn = document.createElement('button');
        calBtn.type = 'button';
        calBtn.id = 'drawer-calendar';
        calBtn.className = 'drawer-item';
        calBtn.innerHTML = `
            <div class="drawer-item-left">
                <span class="drawer-icon-box" style="background: color-mix(in srgb, var(--accent) 15%, transparent); color: var(--accent);">
                    ${typeof renderIcon === 'function' ? renderIcon('calendar', 17) : ''}
                </span>
                <span>Calendario Financiero</span>
            </div>
        `;
        calBtn.addEventListener('click', () => {
            if (typeof closeSideDrawer === 'function') closeSideDrawer();
            if (typeof attemptCloseModals === 'function' && !attemptCloseModals()) return;
            window.openFullCalendarModal?.();
        });
        scrollEl.appendChild(calBtn);
    }

    // 0. Integrar «Nómina y Liquidación» dentro del desplegable «Configuración y Datos»
    const salaryItem = document.getElementById('drawer-salary')
        || Array.from(scrollEl.querySelectorAll('.drawer-item')).find(el => /n[oó]mina\s*y\s*liquidaci[oó]n/i.test(el.textContent || ''));
    const configGroup = Array.from(scrollEl.querySelectorAll('.drawer-accordion-group')).find(grp => {
        const trigTxt = grp.querySelector('.drawer-accordion-trigger')?.textContent || '';
        return /configuraci[oó]n\s*y\s*datos/i.test(trigTxt) || Boolean(grp.querySelector('#drawer-tax, #drawer-backup'));
    });

    if (salaryItem && configGroup && !configGroup.contains(salaryItem)) {
        const configSubList = configGroup.querySelector('.drawer-accordion-content');
        if (configSubList) {
            const iconBox = salaryItem.querySelector('.drawer-icon-box');
            const labelText = (salaryItem.textContent || '').trim() || 'Nómina y Liquidación';
            salaryItem.className = 'drawer-sub-item';
            salaryItem.style.cssText = '';
            salaryItem.innerHTML = '';
            if (iconBox) {
                iconBox.style.width = '28px';
                iconBox.style.height = '28px';
                iconBox.style.borderRadius = '8px';
                salaryItem.appendChild(iconBox);
            }
            const txtSpan = document.createElement('span');
            txtSpan.textContent = labelText;
            salaryItem.appendChild(txtSpan);
            configSubList.prepend(salaryItem);
        }
    }

    const allChildren = Array.from(scrollEl.children);
    const actionableItems = [];
    const exclusiveItems = [];
    const trailingNodes = [];

    allChildren.forEach(el => {
        if (el.classList.contains('drawer-group-label') || el.classList.contains('drawer-divider')) return;
        if (el.classList.contains('exclusive-feature') || el.classList.contains('exclusive-feature-flex')) {
            exclusiveItems.push(el);
            return;
        }
        if (el.classList.contains('drawer-item') || el.classList.contains('drawer-accordion-group')) {
            // Limpiar posibles bordes morados inline en grupos intermedios
            el.style.borderTop = '';
            el.style.borderBottom = '';
            const innerTrigger = el.querySelector?.('.drawer-accordion-trigger');
            if (innerTrigger) {
                innerTrigger.style.borderTop = '';
                innerTrigger.style.borderBottom = '';
            }
            actionableItems.push(el);
        } else {
            trailingNodes.push(el);
        }
    });

    if (actionableItems.length === 0) return;

    const used = new Set();
    const getHeaderProbe = (el) => {
        const trig = el.classList.contains('drawer-accordion-group')
            ? (el.querySelector('.drawer-accordion-trigger') || el)
            : el;
        return `${el.id || ''} ${trig.id || ''} ${trig.textContent || ''}`.trim();
    };

    const pickMatcher = ({ ids = [], regex = null }) => {
        const res = [];
        ids.forEach(id => {
            const safeEsc = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : id;
            const found = actionableItems.find(el =>
                !used.has(el) && (el.id === id || Boolean(el.querySelector?.(`#${safeEsc}`)))
            );
            if (found) {
                used.add(found);
                res.push(found);
            }
        });
        if (regex) {
            actionableItems.forEach(el => {
                if (!used.has(el) && regex.test(getHeaderProbe(el))) {
                    used.add(el);
                    res.push(el);
                }
            });
        }
        return res;
    };

    // 1. Isla superior: Accesos Frecuentes
    const topItems = [
        ...pickMatcher({ ids: ['drawer-accounts'] }),
        ...pickMatcher({ ids: ['drawer-cards'] }),
        ...pickMatcher({ ids: ['drawer-debts-group', 'drawer-debts', 'drawer-receivables'], regex: /deudas\s*y\s*cobros/i }),
        ...pickMatcher({ ids: ['drawer-subscriptions'] }),
        ...pickMatcher({ ids: ['drawer-savings-group', 'drawer-pockets'], regex: /^ahorro\b/i })
    ];
    topItems.forEach(el => el.classList.add('drawer-serial-top-item'));

    // 3. Isla de cierre: Utilidades y Ayuda
    const utilityFirst = pickMatcher({ ids: ['drawer-trip-mode', 'drawer-trash'] });
    const utilityRest = [];
    const utilityRegex = /trip|viaje|trash|papelera|guide|gu[ií]a|faq|preguntas|ayuda|help|legal|terms|t[eé]rminos|privacy|privacidad|about|acerca|share|compartir|memoria|storage|error|soporte|info/i;

    actionableItems.forEach(el => {
        if (used.has(el)) return;
        const headerTxt = getHeaderProbe(el);
        if (/calendario\s*financiero|configuraci[oó]n\s*y\s*datos|reportes\s*y\s*gr[aá]ficos|gastos\s*del\s*mes|presupuesto|salud\s*financiera|activos\s*fijos|asesores/i.test(headerTxt)) {
            return;
        }
        const probe = `${headerTxt} ${el.getAttribute('data-lumen-cmd') || ''} ${el.getAttribute('data-lumen-args') || ''}`;
        if (utilityRegex.test(probe)) {
            used.add(el);
            utilityRest.push(el);
        }
    });
    const bottomItems = [...utilityFirst, ...utilityRest];

    // 2. Isla central: Patrimonio y Estrategia en el orden exacto solicitado
    const orderedMiddleSpecs = [
        { ids: ['drawer-calendar'], regex: /calendario\s*financiero/i },
        { ids: ['drawer-assets'], regex: /activos\s*fijos/i },
        { ids: ['drawer-advisors-group'], regex: /asesores\s*inteligentes/i },
        { ids: ['drawer-expenses'], regex: /gastos\s*del\s*mes/i },
        { ids: ['drawer-health'], regex: /salud\s*financiera/i },
        { ids: ['drawer-budget'], regex: /presupuesto\s*y\s*categor[ií]as/i },
        { ids: ['drawer-config-group', 'drawer-settings-group', 'drawer-tax', 'drawer-backup'], regex: /configuraci[oó]n\s*y\s*datos/i },
        { ids: ['drawer-reports-group', 'drawer-analytics-group', 'drawer-analytics'], regex: /reportes\s*y\s*gr[aá]ficos/i }
    ];
    const midPriority = [];
    orderedMiddleSpecs.forEach(spec => {
        midPriority.push(...pickMatcher(spec));
    });
    const midRemaining = actionableItems.filter(el => !used.has(el));
    midRemaining.forEach(el => used.add(el));
    const middleItems = [...midPriority, ...midRemaining];

    const sections = [
        { label: 'Accesos Frecuentes', items: topItems, first: true },
        { label: 'Patrimonio y Estrategia', items: middleItems, first: false },
        { label: 'Utilidades y Ayuda', items: bottomItems, first: false }
    ].filter(sec => sec.items.length > 0);

    const CHEVRON_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

    const upgradeDrawerItemToEditorial = (itemEl) => {
        if (!itemEl) return;

        // 1. Acordeones: reemplazar triángulo de texto "▼" por chevron SVG limpio
        if (itemEl.classList.contains('drawer-accordion-group')) {
            const chev = itemEl.querySelector('.drawer-chevron');
            if (chev) {
                const isClosed = itemEl.querySelector('.drawer-accordion-content')?.classList.contains('hidden') !== false;
                chev.innerHTML = CHEVRON_SVG;
                chev.style.cssText = '';
                chev.style.transform = isClosed ? 'rotate(-90deg)' : 'rotate(0deg)';
            }
            const subWrap = itemEl.querySelector('.drawer-accordion-content');
            if (subWrap) {
                subWrap.style.paddingLeft = '';
                subWrap.querySelectorAll('.drawer-sub-item').forEach((subBtn) => {
                    if (!subBtn.querySelector('.drawer-sub-arrow')) {
                        const arr = document.createElement('span');
                        arr.className = 'drawer-sub-arrow';
                        arr.setAttribute('aria-hidden', 'true');
                        arr.textContent = '›';
                        subBtn.appendChild(arr);
                    }
                });
            }
            return;
        }

        // 2. Accesos directos: añadir indicador editorial "›" a la derecha
        if (itemEl.classList.contains('drawer-item') && !itemEl.classList.contains('drawer-accordion-trigger')) {
            if (!itemEl.querySelector('.drawer-item-arrow')) {
                const arrow = document.createElement('span');
                arrow.className = 'drawer-item-arrow';
                arrow.setAttribute('aria-hidden', 'true');
                arrow.textContent = '›';
                itemEl.appendChild(arrow);
            }
        }
    };

    const frag = document.createDocumentFragment();
    sections.forEach((sec) => {
        const groupEl = document.createElement('section');
        groupEl.className = 'drawer-sec-group';

        const lbl = document.createElement('div');
        lbl.className = 'drawer-group-label';
        lbl.textContent = sec.label;
        groupEl.appendChild(lbl);

        const listEl = document.createElement('div');
        listEl.className = 'drawer-sec-items';
        sec.items.forEach((itemEl) => {
            upgradeDrawerItemToEditorial(itemEl);
            listEl.appendChild(itemEl);
        });
        groupEl.appendChild(listEl);

        frag.appendChild(groupEl);
    });

    exclusiveItems.forEach((el) => {
        upgradeDrawerItemToEditorial(el);
        frag.appendChild(el);
    });
    trailingNodes.forEach((el) => frag.appendChild(el));

    scrollEl.innerHTML = '';
    scrollEl.appendChild(frag);
};

const setupProgressiveDisclosureForms = () => {
    const SLIDERS_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`;

    const mountAdvancedAccordion = ({
        formId,
        accordionId,
        titleText,
        defaultBadgeText,
        targetSelectors,
        essentialSelector,
        anchorSelector,
        countActiveFn,
        observeVisibilityElId = null
    }) => {
        const formEl = document.getElementById(formId);
        if (!formEl) return;

        let detailsEl = document.getElementById(accordionId);
        let bodyEl = detailsEl?.querySelector('.lumen-adv-body');

        const collectBlocksToMove = () => {
            const blocks = [];
            const addBlockSafely = (candidate) => {
                if (!candidate || candidate === formEl || candidate === detailsEl) return;
                if (detailsEl && detailsEl.contains(candidate)) return;
                if (blocks.some(existing => existing === candidate || existing.contains(candidate))) return;
                for (let i = blocks.length - 1; i >= 0; i--) {
                    if (candidate.contains(blocks[i])) blocks.splice(i, 1);
                }
                blocks.push(candidate);
            };

            targetSelectors.forEach(sel => {
                const node = formEl.querySelector(sel);
                if (!node || (detailsEl && detailsEl.contains(node))) return;

                let block = node;
                while (
                    block.parentElement &&
                    block.parentElement !== formEl &&
                    !block.parentElement.matches(essentialSelector) &&
                    !block.parentElement.querySelector(essentialSelector)
                ) {
                    block = block.parentElement;
                }

                if (block.matches?.(essentialSelector) || block.querySelector?.(essentialSelector)) return;
                if (block.parentElement?.classList?.contains('form-row') && block.parentElement.querySelector(essentialSelector)) return;

                const prev = block.previousElementSibling;
                if (
                    prev &&
                    prev !== detailsEl &&
                    prev.parentElement === block.parentElement &&
                    !prev.querySelector('input, select, textarea, button, details') &&
                    /387|deducci|alivio|retenci|opcional|adicional|seguro|manejo|fianza|aval/i.test(prev.textContent || '')
                ) {
                    addBlockSafely(prev);
                }
                addBlockSafely(block);
            });

            return blocks;
        };

        const blocksToMove = collectBlocksToMove();
        if (!detailsEl && blocksToMove.length === 0) return;

        if (!detailsEl) {
            detailsEl = document.createElement('details');
            detailsEl.id = accordionId;
            detailsEl.className = 'changelog-accordion lumen-adv-accordion';
            detailsEl.innerHTML = `
                <summary class="lumen-adv-summary">
                    <span class="lumen-adv-summary-left">
                        <span class="lumen-adv-icon">${SLIDERS_SVG}</span>
                        <span>${titleText}</span>
                    </span>
                    <span class="lumen-adv-summary-right">
                        <span class="lumen-adv-badge" id="${accordionId}-badge">${defaultBadgeText}</span>
                        <span class="lumen-adv-chevron" aria-hidden="true">▾</span>
                    </span>
                </summary>
                <div class="lumen-adv-body"></div>
            `;

            let insertAnchor = null;
            if (anchorSelector) {
                const rawAnchor = formEl.querySelector(anchorSelector);
                if (rawAnchor) {
                    insertAnchor = rawAnchor;
                    while (insertAnchor.parentElement && insertAnchor.parentElement !== formEl) {
                        insertAnchor = insertAnchor.parentElement;
                    }
                }
            }
            if (insertAnchor && insertAnchor.parentElement === formEl) {
                formEl.insertBefore(detailsEl, insertAnchor);
            } else {
                const firstParent = blocksToMove[0].parentElement;
                if (firstParent) firstParent.insertBefore(detailsEl, blocksToMove[0]);
                else formEl.appendChild(detailsEl);
            }
            bodyEl = detailsEl.querySelector('.lumen-adv-body');
        }

        if (bodyEl && blocksToMove.length > 0) {
            blocksToMove.forEach(b => bodyEl.appendChild(b));
        }

        const badgeEl = detailsEl.querySelector(`#${accordionId}-badge`);
        const syncBadge = () => {
            if (!badgeEl) return;
            const activeCount = Number(countActiveFn(detailsEl)) || 0;
            if (activeCount > 0) {
                badgeEl.textContent = `${activeCount} ${activeCount === 1 ? 'activo' : 'activos'}`;
                badgeEl.classList.add('is-active');
            } else {
                badgeEl.textContent = defaultBadgeText;
                badgeEl.classList.remove('is-active');
            }
        };

        if (!detailsEl.dataset.boundAdv) {
            detailsEl.dataset.boundAdv = '1';
            formEl.addEventListener('input', syncBadge);
            formEl.addEventListener('change', syncBadge);
            formEl.addEventListener('reset', () => {
                detailsEl.open = false;
                setTimeout(syncBadge, 15);
            });
            formEl.addEventListener('invalid', (ev) => {
                if (detailsEl.contains(ev.target)) detailsEl.open = true;
            }, true);

            const parentWrapperDetails = formEl.closest('details');
            if (parentWrapperDetails && parentWrapperDetails !== detailsEl) {
                parentWrapperDetails.addEventListener('toggle', () => setTimeout(syncBadge, 20));
            }

            const obsTarget = observeVisibilityElId ? document.getElementById(observeVisibilityElId) : null;
            if (obsTarget) {
                new MutationObserver(() => {
                    if (!obsTarget.classList.contains('hidden')) {
                        if (['edit-card-form', 'edit-debt-form', 'revolving-new-purchase-form'].includes(formId)) {
                            detailsEl.open = false;
                        }
                        setTimeout(syncBadge, 20);
                    }
                }).observe(obsTarget, { attributes: true, attributeFilter: ['class'] });
            }
        }

        syncBadge();
    };

    // 0. Nueva Cuenta / Liquidez (#add-account-form)
    mountAdvancedAccordion({
        formId: 'add-account-form',
        accordionId: 'new-account-advanced-accordion',
        titleText: 'Opciones avanzadas',
        defaultBadgeText: 'Opcionales',
        targetSelectors: [
            '#new-account-currency',
            '#new-account-institution-group',
            '#new-account-remunerated-box',
            '#new-account-gmf-box',
            '#new-account-gmf-hint',
            '#new-account-mgmt-box',
            '#new-account-has-mgmt-fee',
            '#new-account-mgmt-fields',
            '#new-account-liquidity',
            '#new-account-liquidity-hint'
        ],
        essentialSelector: '#new-account-name, #new-account-initial, #new-account-subtype, #new-account-default, button[type="submit"]',
        anchorSelector: 'button[type="submit"]',
        observeVisibilityElId: 'accounts-modal',
        countActiveFn: () => {
            let n = 0;
            if ((document.getElementById('new-account-currency')?.value || 'COP') !== 'COP') n++;
            if ((document.getElementById('new-account-institution-group')?.value || '').trim().length > 0) n++;
            if (document.getElementById('new-account-is-remunerated')?.checked) n++;
            if (document.getElementById('new-account-gmf-exempt')?.checked) n++;
            if (document.getElementById('new-account-has-mgmt-fee')?.checked) n++;
            const liqChk = document.getElementById('new-account-liquidity');
            if (liqChk && !liqChk.checked) n++;
            return n;
        }
    });

    // 1. Nueva Tarjeta de Crédito
    mountAdvancedAccordion({
        formId: 'new-card-form',
        accordionId: 'new-card-advanced-accordion',
        titleText: 'Opciones avanzadas',
        defaultBadgeText: 'Opcionales',
        targetSelectors: [
            '#new-card-institution-group',
            '#new-card-unassigned-rule',
            '#new-card-expiry',
            '#new-card-notif-rule',
            '#new-card-zero-interest-max',
            '#new-card-has-mgmt-fee',
            '#new-card-mgmt-fields',
            '#new-card-has-insurance',
            '#new-card-insurance-fields',
            '#new-card-has-advance-fee',
            '#new-card-advance-fields',
            '#new-card-cycle-already-paid-row'
        ],
        essentialSelector: '#new-card-name, #new-card-limit, #new-card-debt, #new-card-available-preview, #new-card-initial-quota-group, #new-card-cutoff, #new-card-payment, #new-card-rate, #new-card-rate-type, #new-card-default, #lumi-quincena-tip-card, button[type="submit"]',
        anchorSelector: '#lumi-quincena-tip-card, button[type="submit"]',
        countActiveFn: (detEl) => {
            let n = 0;
            if (document.getElementById('new-card-has-mgmt-fee')?.checked) n++;
            if (document.getElementById('new-card-has-insurance')?.checked) n++;
            if (document.getElementById('new-card-has-advance-fee')?.checked) n++;
            if (document.getElementById('new-card-cycle-already-paid')?.checked) n++;
            const zeroEl = document.getElementById('new-card-zero-interest-max');
            if (zeroEl && detEl.contains(zeroEl) && (parseInt(zeroEl.value, 10) || 0) > 0) n++;
            return n;
        }
    });

    // 2. Editar Tarjeta de Crédito
    mountAdvancedAccordion({
        formId: 'edit-card-form',
        accordionId: 'edit-card-advanced-accordion',
        titleText: 'Opciones avanzadas',
        defaultBadgeText: 'Opcionales',
        targetSelectors: [
            '#edit-card-institution-group',
            '#edit-card-expiry',
            '#edit-card-notif-rule',
            '#edit-card-zero-interest-max',
            '#edit-card-has-mgmt-fee',
            '#edit-card-mgmt-fields',
            '#edit-card-has-insurance',
            '#edit-card-insurance-fields',
            '#edit-card-has-advance-fee',
            '#edit-card-advance-fields',
            '#edit-card-amort-method',
            '#edit-card-unassigned-rule'
        ],
        essentialSelector: '#edit-card-limit, #edit-card-initial-term, #edit-card-initial-quota, #edit-card-cutoff, #edit-card-payment, #edit-card-rate, #edit-card-rate-type, button[type="submit"]',
        anchorSelector: 'button[type="submit"]',
        observeVisibilityElId: 'edit-card-form',
        countActiveFn: (detEl) => {
            let n = 0;
            if (document.getElementById('edit-card-has-mgmt-fee')?.checked) n++;
            if (document.getElementById('edit-card-has-insurance')?.checked) n++;
            if (document.getElementById('edit-card-has-advance-fee')?.checked) n++;
            const zeroEl = document.getElementById('edit-card-zero-interest-max');
            if (zeroEl && detEl.contains(zeroEl) && (parseInt(zeroEl.value, 10) || 0) > 0) n++;
            const amortEl = document.getElementById('edit-card-amort-method');
            if (amortEl && detEl.contains(amortEl) && (amortEl.value === 'german' || amortEl.value === 'french')) n++;
            const unassignedEl = document.getElementById('edit-card-unassigned-rule');
            if (unassignedEl && detEl.contains(unassignedEl) && (unassignedEl.value === 'fifo' || unassignedEl.value === 'single_first')) n++;
            return n;
        }
    });

    // 3. Crear Préstamo / Cupo Rotativo / Crédito Educativo
    mountAdvancedAccordion({
        formId: 'new-debt-form',
        accordionId: 'new-debt-advanced-accordion',
        titleText: 'Opciones avanzadas',
        defaultBadgeText: 'Opcionales',
        targetSelectors: [
            '#new-debt-revolving-limit-section',
            '#new-debt-fianza-group',
            '#new-debt-fianza-iva',
            '#new-debt-monthly-payment',
            '#new-debt-billing-cycle-row',
            '#new-debt-payroll',
            '#new-debt-cycle-already-paid-row',
            '#new-debt-is-new-expense'
        ],
        essentialSelector: '#new-debt-type, #new-debt-name, #new-debt-payment-day, #new-debt-revolving-commerce-group, #new-debt-education-period-group, #new-debt-original, #new-debt-current, #new-debt-total-quotes, #new-debt-paid-quotes, #new-debt-rate, #new-debt-rate-type, #lumi-quincena-tip-debt, button[type="submit"]',
        anchorSelector: '#lumi-quincena-tip-debt, button[type="submit"]',
        observeVisibilityElId: 'debts-modal',
        countActiveFn: () => {
            let n = 0;
            if (parseMoneyInput(document.getElementById('new-debt-monthly-payment')?.value) > 0) n++;
            if ((parseInt(document.getElementById('new-debt-cycle-cut-day')?.value, 10) || 0) > 0) n++;
            const notifVal = document.getElementById('new-debt-notif-rule')?.value || 'default';
            if (notifVal !== 'default') n++;
            if (document.getElementById('new-debt-payroll')?.checked) n++;
            if (document.getElementById('new-debt-cycle-already-paid')?.checked) n++;
            if (document.getElementById('new-debt-is-new-expense')?.checked) n++;
            if (document.getElementById('new-debt-has-limit')?.checked) n++;
            if (parseMoneyInput(document.getElementById('new-debt-fianza')?.value) > 0) n++;
            return n;
        }
    });

    // 4. Editar Préstamo / Cupo Rotativo
    mountAdvancedAccordion({
        formId: 'edit-debt-form',
        accordionId: 'edit-debt-advanced-accordion',
        titleText: 'Opciones avanzadas',
        defaultBadgeText: 'Opcionales',
        targetSelectors: [
            '#edit-debt-revolving-limit-section',
            '#edit-debt-monthly-payment',
            '#edit-debt-billing-cycle-row',
            '#edit-debt-payroll'
        ],
        essentialSelector: '#edit-debt-type, #edit-debt-original, #edit-debt-total-quotes, #edit-debt-paid-quotes, #edit-debt-rate, #edit-debt-rate-type, button[type="submit"]',
        anchorSelector: 'button[type="submit"]',
        observeVisibilityElId: 'edit-debt-form',
        countActiveFn: () => {
            let n = 0;
            if (parseMoneyInput(document.getElementById('edit-debt-monthly-payment')?.value) > 0) n++;
            if ((parseInt(document.getElementById('edit-debt-cycle-cut-day')?.value, 10) || 0) > 0) n++;
            if ((parseInt(document.getElementById('edit-debt-cycle-pay-day')?.value, 10) || 0) > 0) n++;
            if (document.getElementById('edit-debt-payroll')?.checked) n++;
            if (document.getElementById('edit-debt-has-limit')?.checked) n++;
            return n;
        }
    });

    // 5. Nueva Compra en Cupo Rotativo / BNPL
    mountAdvancedAccordion({
        formId: 'revolving-new-purchase-form',
        accordionId: 'rev-purchase-advanced-accordion',
        titleText: 'Opciones avanzadas',
        defaultBadgeText: 'Opcionales',
        targetSelectors: [
            '#rev-purch-fianza',
            '#rev-purch-fianza-iva',
            '#rev-purch-monthly-payment',
            '#rev-purch-is-new-expense'
        ],
        essentialSelector: '#rev-purch-name, #rev-purch-original, #rev-purch-current, #rev-purch-total-quotes, #rev-purch-paid-quotes, #rev-purch-rate, #rev-purch-rate-type, button[type="submit"]',
        anchorSelector: 'button[type="submit"]',
        observeVisibilityElId: 'revolving-new-purchase-form',
        countActiveFn: () => {
            let n = 0;
            if (parseMoneyInput(document.getElementById('rev-purch-monthly-payment')?.value) > 0) n++;
            if (parseMoneyInput(document.getElementById('rev-purch-fianza')?.value) > 0) n++;
            if (document.getElementById('rev-purch-is-new-expense')?.checked) n++;
            return n;
        }
    });

    // 6. Registrar Deuda a Favor (A Favor / Por Cobrar)
    mountAdvancedAccordion({
        formId: 'new-receivable-form',
        accordionId: 'new-receivable-advanced-accordion',
        titleText: 'Opciones avanzadas',
        defaultBadgeText: 'Origen · Opcional',
        targetSelectors: [
            '#new-recv-type',
            '#group-new-recv-account',
            '#group-new-recv-category'
        ],
        essentialSelector: '#new-recv-name, #new-recv-amount, button[type="submit"]',
        anchorSelector: 'button[type="submit"]',
        observeVisibilityElId: 'receivables-modal',
        countActiveFn: () => {
            let n = 0;
            const rType = document.getElementById('new-recv-type')?.value || 'loan';
            if (rType !== 'loan') n++;
            const srcAcc = document.getElementById('new-recv-account')?.value || 'adjustment';
            if (rType === 'loan' && srcAcc !== 'adjustment') n++;
            return n;
        }
    });

    // 7. Mi Salario y Alivios Tributarios (Art. 387 E.T.)
    mountAdvancedAccordion({
        formId: 'salary-config-form',
        accordionId: 'salary-advanced-accordion',
        titleText: 'Opciones avanzadas y Alivios Art. 387',
        defaultBadgeText: 'Art. 387 · Opcional',
        targetSelectors: [
            '#profile-transport-auto',
            '#profile-transport-pay-net',
            '#profile-transport-in-benefits',
            '#profile-retefuente-proc',
            '#proc2-pct-group',
            '#biweekly-ret-mode-group',
            '#profile-ded-prepaid',
            '#profile-ded-housing',
            '#profile-ded-voluntary',
            '#profile-ded-dependents'
        ],
        essentialSelector: '#profile-basic-salary, #profile-pay-frequency, #profile-pay-day, #custom-pay-days-group, #profile-start-date, #profile-has-non-salary, #non-salary-section, #profile-sync-budget, button[type="submit"]',
        anchorSelector: '#profile-sync-budget, button[type="submit"]',
        observeVisibilityElId: 'profile-salary-view',
        countActiveFn: () => {
            let n = 0;
            if (parseCleanCOP(document.getElementById('profile-ded-prepaid')?.value) > 0) n++;
            if (parseCleanCOP(document.getElementById('profile-ded-housing')?.value) > 0) n++;
            if (parseCleanCOP(document.getElementById('profile-ded-voluntary')?.value) > 0) n++;
            if (document.getElementById('profile-ded-dependents')?.checked) n++;
            if (document.getElementById('profile-retefuente-proc')?.value === '2') n++;
            const trAuto = document.getElementById('profile-transport-auto');
            const trNet = document.getElementById('profile-transport-pay-net');
            const trBen = document.getElementById('profile-transport-in-benefits');
            if ((trAuto && !trAuto.checked) || (trNet && !trNet.checked) || (trBen && !trBen.checked)) n++;
            return n;
        }
    });

    // 8. Pagos Recurrentes (#new-subscription-form)
    mountAdvancedAccordion({
        formId: 'new-subscription-form',
        accordionId: 'new-sub-advanced-accordion',
        titleText: 'Opciones avanzadas',
        defaultBadgeText: 'Opcionales',
        targetSelectors: [
            '#new-sub-merchant',
            '#new-sub-tags'
        ],
        essentialSelector: '#new-sub-name, #new-sub-amount, #new-sub-day, #new-sub-frequency, #new-sub-account, #new-sub-category, #new-sub-reserve, #new-sub-prorate-mode, #new-sub-autopay, button[type="submit"]',
        anchorSelector: 'button[type="submit"]',
        observeVisibilityElId: 'subscriptions-modal',
        countActiveFn: () => {
            let n = 0;
            if ((document.getElementById('new-sub-merchant')?.value || '').trim().length > 0) n++;
            if ((document.getElementById('new-sub-tags')?.value || '').trim().length > 0) n++;
            return n;
        }
    });

    // 9. Nueva Categoría de Presupuesto (#add-category-form)
    mountAdvancedAccordion({
        formId: 'add-category-form',
        accordionId: 'new-cat-advanced-accordion',
        titleText: 'Opciones avanzadas',
        defaultBadgeText: 'Opcionales',
        targetSelectors: [
            '#new-cat-pct-income-group',
            '#new-cat-rollover-group',
            '#new-cat-rollover-hint',
            '#new-cat-fixed-group',
            '#new-cat-icon-group'
        ],
        essentialSelector: '#new-cat-name, #new-cat-limit, #lumi-quincena-tip-cat, button[type="submit"]',
        anchorSelector: '#lumi-quincena-tip-cat, button[type="submit"]',
        observeVisibilityElId: 'budget-page-view',
        countActiveFn: () => {
            let n = 0;
            const isInc = Boolean(document.getElementById('tab-budget-income')?.classList.contains('active'));
            const pctVal = parseFloat(String(document.getElementById('new-cat-pct-income')?.value || '').replace(',', '.')) || 0;
            if (!isInc && pctVal > 0) n++;
            if ((document.getElementById('new-cat-rollover')?.value || 'none') !== 'none') n++;
            if (document.getElementById('new-cat-is-fixed')?.checked) n++;
            if ((document.getElementById('new-cat-icon')?.value || '').trim().length > 0) n++;
            return n;
        }
    });

    // 10. Nuevo Bolsillo de Ahorro (#add-pocket-form)
    mountAdvancedAccordion({
        formId: 'add-pocket-form',
        accordionId: 'new-pocket-advanced-accordion',
        titleText: 'Opciones avanzadas',
        defaultBadgeText: 'Opcionales',
        targetSelectors: [
            '#new-pocket-entity',
            '#new-pocket-icon-picker',
            '#new-pocket-start-date',
            '#new-pocket-quota',
            '#new-pocket-rate',
            '#new-pocket-payroll',
            '#new-pocket-include-balance'
        ],
        essentialSelector: '#new-pocket-name, #new-pocket-goal, #new-pocket-initial, #new-pocket-date, button[type="submit"]',
        anchorSelector: 'button[type="submit"]',
        observeVisibilityElId: 'pockets-modal',
        countActiveFn: () => {
            let n = 0;
            if ((document.getElementById('new-pocket-entity')?.value || '').trim().length > 0) n++;
            const ic = (document.getElementById('new-pocket-icon')?.value || '').trim();
            if (ic && ic !== 'piggy') n++;
            if (parseMoneyInput(document.getElementById('new-pocket-rate')?.value) > 0) n++;
            if (document.getElementById('new-pocket-payroll')?.checked) n++;
            const incBal = document.getElementById('new-pocket-include-balance');
            if (incBal && !incBal.checked) n++;
            return n;
        }
    });

    // 11. Editar Bolsillo de Ahorro (#edit-pocket-form)
    mountAdvancedAccordion({
        formId: 'edit-pocket-form',
        accordionId: 'edit-pocket-advanced-accordion',
        titleText: 'Opciones avanzadas',
        defaultBadgeText: 'Opcionales',
        targetSelectors: [
            '#edit-pocket-entity',
            '#edit-pocket-icon-picker',
            '#edit-pocket-start-date',
            '#edit-pocket-quota',
            '#edit-pocket-rate',
            '#edit-pocket-payroll',
            '#edit-pocket-include-balance'
        ],
        essentialSelector: '#edit-pocket-name, #edit-pocket-goal, #edit-pocket-date, button[type="submit"]',
        anchorSelector: 'button[type="submit"]',
        observeVisibilityElId: 'pocket-edit-modal',
        countActiveFn: () => {
            let n = 0;
            if ((document.getElementById('edit-pocket-entity')?.value || '').trim().length > 0) n++;
            const ic = (document.getElementById('edit-pocket-icon')?.value || '').trim();
            if (ic && ic !== 'piggy') n++;
            if (parseMoneyInput(document.getElementById('edit-pocket-rate')?.value) > 0) n++;
            if (document.getElementById('edit-pocket-payroll')?.checked) n++;
            const incBal = document.getElementById('edit-pocket-include-balance');
            if (incBal && !incBal.checked) n++;
            return n;
        }
    });
};

// ============================================================
// OPTIMIZACIÓN DE ACORDEONES DEL MENÚ LATERAL POR MODO (v2.3.1)
// ============================================================
(() => {
    'use strict';

    const SINGLE_DIRECT_LABELS = Object.freeze({
        'drawer-debts': 'Préstamos',
        'drawer-pockets': 'Bolsillos de Ahorro',
        'drawer-analytics': 'Análisis Financiero'
    });

    const CANONICAL_ACCORDION_LABELS = Object.freeze({
        'drawer-advisors-group': 'Asesores Inteligentes',
        'drawer-card-advisor': 'Asesores Inteligentes',
        'drawer-debts-group': 'Deudas y Cobros',
        'drawer-debts': 'Deudas y Cobros',
        'drawer-savings-group': 'Ahorro',
        'drawer-pockets': 'Ahorro',
        'drawer-reports-group': 'Reportes y Gráficos',
        'drawer-analytics': 'Reportes y Gráficos',
        'drawer-config-group': 'Configuración y Datos',
        'drawer-backup': 'Configuración y Datos'
    });

    const resolveCanonicalGroupLabel = (grp, trigger, allSubs, labelSpan) => {
        if (grp?.id && CANONICAL_ACCORDION_LABELS[grp.id]) {
            return CANONICAL_ACCORDION_LABELS[grp.id];
        }
        for (const sub of allSubs) {
            if (sub?.id && CANONICAL_ACCORDION_LABELS[sub.id]) {
                return CANONICAL_ACCORDION_LABELS[sub.id];
            }
        }
        return trigger?.dataset?.origLabel || labelSpan?.textContent?.trim() || '';
    };

    const getActiveModeRank = () => {
        if (window.LumenModes?.getRank && window.LumenModes?.getMode) {
            return window.LumenModes.getRank(window.LumenModes.getMode());
        }
        const raw = document.documentElement.getAttribute('data-lumen-mode') || 'expert';
        return raw === 'essential' ? 1 : (raw === 'intermediate' ? 2 : 3);
    };

    const getModeRankVal = (modeName) => {
        if (window.LumenModes?.getRank) return window.LumenModes.getRank(modeName);
        return modeName === 'essential' ? 1 : (modeName === 'intermediate' ? 2 : 3);
    };

    const isSubItemVisibleInMode = (el, activeRank) => {
        if (!el || el.classList.contains('hidden')) return false;
        if (
            (el.classList.contains('exclusive-feature') || el.classList.contains('exclusive-feature-flex')) &&
            !document.body?.classList?.contains('exclusive-mode-active')
        ) {
            return false;
        }
        const minM = el.getAttribute('data-min-mode');
        if (minM && getModeRankVal(minM) > activeRank) return false;
        const maxM = el.getAttribute('data-max-mode');
        if (maxM && getModeRankVal(maxM) < activeRank) return false;
        return true;
    };

    const findTriggerLabelSpan = (triggerEl) => {
        if (!triggerEl) return null;
        const candidates = Array.from(triggerEl.querySelectorAll('span')).filter((sp) => {
            if (sp.classList.contains('drawer-icon-box') || sp.classList.contains('drawer-chevron') || sp.classList.contains('drawer-item-arrow')) return false;
            if (sp.closest('.drawer-icon-box') || sp.closest('.drawer-chevron')) return false;
            return sp.children.length === 0 && sp.textContent.trim().length > 0;
        });
        return candidates[0] || null;
    };

    const readCleanSubItemLabel = (subEl) => {
        if (!subEl) return '';
        const explicit = SINGLE_DIRECT_LABELS[subEl.id];
        if (explicit) return explicit;
        const span = Array.from(subEl.querySelectorAll('span')).find((sp) =>
            !sp.classList.contains('drawer-icon-box') &&
            !sp.classList.contains('drawer-sub-arrow') &&
            !sp.closest('.drawer-icon-box') &&
            sp.children.length === 0 &&
            sp.textContent.trim().length > 0
        );
        return (span ? span.textContent : subEl.textContent || '').replace(/[›»]/g, '').trim();
    };

    const tagDynamicDrawerSubItems = (drawerEl) => {
        if (!drawerEl) return;
        drawerEl.querySelectorAll('.drawer-accordion-content .drawer-sub-item').forEach((sub) => {
            if (sub.hasAttribute('data-min-mode')) return;
            const probe = `${sub.id || ''} ${sub.textContent || ''}`.toLowerCase();
            if (/anual|matriz\s*12|control\s*anual|proyecci[oó]n\s*(?:de\s*)?efectivo|proyecci[oó]n\s*30/.test(probe)) {
                sub.setAttribute('data-min-mode', 'expert');
            } else if (/reporte.*pdf|imprimir.*pdf|pdf\s*ejecutivo|estado\s*de\s*cuenta/.test(probe)) {
                sub.setAttribute('data-min-mode', 'intermediate');
            } else if (/n[oó]mina|liquidaci[oó]n|uvt|par[aá]metros\s*legales|radar\s*dian/.test(probe)) {
                sub.setAttribute('data-min-mode', 'expert');
            }
        });
    };

    const syncDrawerModeAccordions = () => {
        if (typeof window.syncLumenModeDomMarkers === 'function') {
            window.syncLumenModeDomMarkers();
        }
        const drawerEl = document.getElementById('side-drawer');
        if (!drawerEl) return;

        tagDynamicDrawerSubItems(drawerEl);
        const activeRank = getActiveModeRank();

        drawerEl.querySelectorAll('.drawer-accordion-group').forEach((grp) => {
            const trigger = grp.querySelector('.drawer-accordion-trigger');
            const content = grp.querySelector('.drawer-accordion-content');
            if (!trigger || !content) return;

            const allSubs = Array.from(content.querySelectorAll('.drawer-sub-item'));
            if (allSubs.length === 0) return;

            const visibleSubs = allSubs.filter((item) => isSubItemVisibleInMode(item, activeRank));
            const labelSpan = findTriggerLabelSpan(trigger);
            const canonicalLabel = resolveCanonicalGroupLabel(grp, trigger, allSubs, labelSpan);
            if (canonicalLabel) {
                trigger.dataset.origLabel = canonicalLabel;
            }

            // Cerrar siempre el acordeón al cambiar de modo para evitar estados huérfanos
            if (visibleSubs.length <= 1) {
                grp.classList.remove('open');
                content.classList.add('hidden');
                const chev = trigger.querySelector('.drawer-chevron');
                if (chev) chev.style.transform = 'rotate(-90deg)';
            }

            if (visibleSubs.length === 0) {
                grp.classList.add('lumen-mode-empty-group');
                delete grp.dataset.singleDirect;
                grp._singleDirectTarget = null;
                if (labelSpan && trigger.dataset.origLabel) {
                    labelSpan.textContent = trigger.dataset.origLabel;
                }
                return;
            }

            grp.classList.remove('lumen-mode-empty-group');

            if (visibleSubs.length === 1) {
                const onlyChild = visibleSubs[0];
                grp.dataset.singleDirect = '1';
                grp._singleDirectTarget = onlyChild;
                trigger.dataset.directTargetId = onlyChild.id || '';
                trigger.setAttribute('aria-expanded', 'false');
                if (labelSpan) {
                    const directLbl = readCleanSubItemLabel(onlyChild);
                    if (directLbl) labelSpan.textContent = directLbl;
                }
            } else {
                delete grp.dataset.singleDirect;
                grp._singleDirectTarget = null;
                delete trigger.dataset.directTargetId;
                if (labelSpan && trigger.dataset.origLabel) {
                    labelSpan.textContent = trigger.dataset.origLabel;
                }
            }
        });

        // Recalcular secciones vacías después del etiquetado por patrón
        drawerEl.querySelectorAll('.drawer-sec-group').forEach((sec) => {
            const directItems = Array.from(sec.querySelectorAll('.drawer-sec-items > .drawer-item, .drawer-sec-items > .drawer-accordion-group'));
            if (directItems.length === 0) return;
            const anyVisible = directItems.some((item) =>
                !item.classList.contains('lumen-mode-empty-group') && isSubItemVisibleInMode(item, activeRank)
            );
            sec.classList.toggle('lumen-mode-empty-group', !anyVisible);
        });
    };

    window.syncDrawerModeAccordions = syncDrawerModeAccordions;

    // Interceptor en fase de captura: abre en 1 toque los acordeones con 1 solo hijo visible
    const bindSingleDirectDrawerInterceptor = () => {
        const drawerEl = document.getElementById('side-drawer');
        if (!drawerEl || drawerEl.dataset.singleDirectBound === '1') return;
        drawerEl.dataset.singleDirectBound = '1';

        let touchStartY = 0;
        let lastDirectFireAt = 0;

        drawerEl.addEventListener('touchstart', (e) => {
            if (e.touches && e.touches[0]) touchStartY = e.touches[0].clientY;
        }, { passive: true, capture: true });

        const handleSingleDirectTap = (e) => {
            const trigger = e.target.closest('.drawer-accordion-trigger');
            if (!trigger) return;
            const grp = trigger.closest('.drawer-accordion-group');
            if (!grp || grp.dataset.singleDirect !== '1' || !grp._singleDirectTarget) return;

            if (e.type === 'touchend' && e.changedTouches && e.changedTouches[0]) {
                if (Math.abs(e.changedTouches[0].clientY - touchStartY) > 10) return;
            }

            const now = Date.now();
            if (now - lastDirectFireAt < 350) {
                if (e.cancelable) e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                return;
            }
            lastDirectFireAt = now;

            if (e.cancelable) e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();

            grp.classList.remove('open');
            grp.querySelector('.drawer-accordion-content')?.classList.add('hidden');
            const targetBtn = grp._singleDirectTarget;
            if (targetBtn && typeof targetBtn.click === 'function') {
                targetBtn.click();
            }
        };

        drawerEl.addEventListener('touchend', handleSingleDirectTap, { capture: true, passive: false });
        drawerEl.addEventListener('click', handleSingleDirectTap, true);
    };

    bindSingleDirectDrawerInterceptor();
    window.addEventListener('lumen:mode-changed', () => {
        bindSingleDirectDrawerInterceptor();
        syncDrawerModeAccordions();
    });
})();

const bootApp = () => {
    window.applyMotionPreferencesUI?.();

    applyColorModeUI(localStorage.getItem('myFinancesColorMode') || 'auto');
    applyThemeUI(localStorage.getItem('myFinancesTheme') || 'lumen');
    initOnboardingCarousel();
    setupSavingsDrawerAccordion();
    setupSmartAdvisorsDrawer();
    applyWidgetOrder();
    initDashboardDragAndControls();
    toggleLiquidityHint('new-account-liquidity', 'new-account-liquidity-hint');
    toggleLiquidityHint('account-include-liquidity', 'edit-account-liquidity-hint');
    setupDrawerSerialHierarchy();
    setupProgressiveDisclosureForms();
    window.syncDrawerModeAccordions?.();

    window._hydrateBootDataViews = () => {
        renderAccountSelects();
        renderCategoryOptions('expense');
        renderTaxParamsUI();
        renderSalaryUI(false);
        initMonthlyRecapEntryPoints();
    };

    const startsLocked = Boolean(
        !authData ||
        authData.pinEnabled ||
        window.LumenSecurity?.isVaultLocked?.()
    );

    initAuthUI(false);

    if (!startsLocked) {
        syncCycleStartDayUI();
        updateCycleRangeBadge();
        updateTrashBadge();
        window._hydrateBootDataViews();
        updateDashboard();
    }

    // Segunda pasada en micro-turno para absorber campos inyectados al final de modules.js (ciclo/cuota pagada)
    setTimeout(() => {
        setupProgressiveDisclosureForms();
        window.syncDrawerModeAccordions?.();
    }, 0);
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootApp);
} else {
    bootApp();
}
// ==========================================
// PROTECCIÓN DE CATEGORÍA MANUAL (SIN COLISIÓN CON BENTO SELECT)
// ==========================================
let txManualCategory = null;

document.getElementById('trans-category')?.addEventListener('change', (e) => {
    if (e.isTrusted) txManualCategory = e.target.value;
});

document.addEventListener('lumen:tx-modal-open', () => {
    txManualCategory = null;
});

// Sincronización automática de reglas de Retefuente (Orden de consumo y Tope Anual/Mensual)
const initTaxRuleSelectors = () => {
    const orderEl = document.getElementById('param-ret-order');
    const capEl = document.getElementById('param-ret-cap-eval');
    const currentParams = (typeof getTaxParams === 'function') ? getTaxParams() : {};
    const legacyRules = financeData.taxParams || {};
    const activeOrder = currentParams.retOrder || legacyRules.retOrder || 'salary_first';
    const activeCapEval = currentParams.retCapEval || legacyRules.retCapEval || 'monthly';

    if (orderEl) orderEl.value = activeOrder;
    if (capEl) capEl.value = activeCapEval;

    const persistTaxRules = () => {
        const nextOrder = orderEl?.value || 'salary_first';
        const nextCap = capEl?.value || 'monthly';
        if (typeof saveTaxParams === 'function' && typeof getTaxParams === 'function') {
            saveTaxParams({
                ...getTaxParams(),
                retOrder: nextOrder,
                retCapEval: nextCap
            });
        }
        financeData.taxParams = { ...(financeData.taxParams || {}), retOrder: nextOrder, retCapEval: nextCap };
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        if (typeof renderSalaryUI === 'function') renderSalaryUI(false);
        if (typeof renderBonusSimulator === 'function') renderBonusSimulator();
    };

    orderEl?.addEventListener('change', persistTaxRules);
    capEl?.addEventListener('change', persistTaxRules);
    document.getElementById('tax-params-form')?.addEventListener('submit', persistTaxRules);
};
initTaxRuleSelectors();

// 2. BUSCADOR DE AÑOS ARCHIVADOS EN SOLO LECTURA (INDEXEDDB)
window.openArchiveSearchModal = async () => {
    let modalEl = document.getElementById('archive-search-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'archive-search-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.cssText = 'z-index: 2630;';
        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell">
                <div class="sim-sheet-head">
                    <button type="button" id="back-archive-search-btn" class="sim-back-btn" aria-label="Volver" title="Volver">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                    </button>
                    <div class="sim-sheet-head-copy">
                        <h3>Archivo Histórico</h3>
                        <small>Consulta tus años cerrados en solo lectura</small>
                    </div>
                    <button type="button" id="close-archive-search-btn" class="sim-close-x" aria-label="Cerrar">✕</button>
                </div>

                <div class="sim-sheet-body">
                    <div class="sim-controls-block">
                        <div class="pe-archive-search-wrap">
                            <span class="pe-archive-search-icon" aria-hidden="true">${renderIcon('search', 15)}</span>
                            <input type="text" id="archive-search-query" class="pe-archive-input" inputmode="search" autocomplete="off" placeholder="Comercio, categoría, #etiqueta o monto...">
                        </div>

                        <div class="form-group">
                            <label>Tipo de movimiento</label>
                            <div id="archive-search-type-chips" class="sim-chips-strip" role="radiogroup" aria-label="Filtrar por tipo">
                                <button type="button" class="sim-chip active" data-arch-type="all">Todos</button>
                                <button type="button" class="sim-chip" data-arch-type="expense">Gastos</button>
                                <button type="button" class="sim-chip" data-arch-type="income">Ingresos</button>
                                <button type="button" class="sim-chip" data-arch-type="transfer">Transferencias</button>
                            </div>
                            <select id="archive-search-type" class="hidden" aria-hidden="true" tabindex="-1">
                                <option value="all" selected>Todos los tipos</option>
                                <option value="expense">Solo gastos</option>
                                <option value="income">Solo ingresos</option>
                                <option value="transfer">Transferencias</option>
                            </select>
                        </div>

                        <div class="form-group hidden" id="archive-search-year-group">
                            <label>Año archivado</label>
                            <div id="archive-search-year-chips" class="sim-chips-strip" role="radiogroup" aria-label="Filtrar por año archivado"></div>
                            <select id="archive-search-year" class="hidden" aria-hidden="true" tabindex="-1">
                                <option value="all" selected>Todos los años</option>
                            </select>
                        </div>
                    </div>

                    <div id="archive-search-summary" class="pe-archive-summary"></div>
                    <div id="archive-search-results" class="pe-archive-list"></div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);

        const closeArchiveModal = () => modalEl.classList.add('hidden');
        modalEl.addEventListener('click', (ev) => { if (ev.target === modalEl) closeArchiveModal(); });
        modalEl.querySelector('#close-archive-search-btn')?.addEventListener('click', closeArchiveModal);
        modalEl.querySelector('#back-archive-search-btn')?.addEventListener('click', closeArchiveModal);

        const runArchiveQuery = async () => {
            const sumEl = document.getElementById('archive-search-summary');
            const resEl = document.getElementById('archive-search-results');
            if (!resEl || typeof searchArchivedTransactions !== 'function') return;

            resEl.innerHTML = `
                <div class="bento-skeleton-stack" aria-busy="true" aria-label="Consultando archivo histórico">
                    <div class="bento-skeleton-card">
                        <div class="bento-skeleton-line is-title"></div>
                        <div class="bento-skeleton-line is-sub"></div>
                    </div>
                    <div class="bento-skeleton-card">
                        <div class="bento-skeleton-line is-title"></div>
                        <div class="bento-skeleton-line is-short"></div>
                    </div>
                    <div class="bento-skeleton-card">
                        <div class="bento-skeleton-line is-title"></div>
                        <div class="bento-skeleton-line is-sub"></div>
                    </div>
                </div>
            `;
            await window.paintBeforeHeavyCrypto?.();
            try {
                const qVal = document.getElementById('archive-search-query')?.value || '';
                const yVal = document.getElementById('archive-search-year')?.value || 'all';
                const tVal = document.getElementById('archive-search-type')?.value || 'all';
                const data = await searchArchivedTransactions({ query: qVal, year: yVal, type: tVal });

                const yearSel = document.getElementById('archive-search-year');
                const yearGrp = document.getElementById('archive-search-year-group');
                const yearChips = document.getElementById('archive-search-year-chips');
                if (yearSel && data.yearsAvailable.length > 0) {
                    if (yearSel.options.length <= 1) {
                        yearSel.innerHTML = `<option value="all">Todos (${data.yearsAvailable.length})</option>`
                            + data.yearsAvailable.map(y => `<option value="${y}">${y}</option>`).join('');
                        yearSel.value = yVal;
                    }
                    if (yearGrp) yearGrp.classList.remove('hidden');
                    if (yearChips) {
                        yearChips.innerHTML = `<button type="button" class="sim-chip${yVal === 'all' ? ' active' : ''}" data-arch-year="all">Todos (${data.yearsAvailable.length})</button>`
                            + data.yearsAvailable.map(y => `<button type="button" class="sim-chip${String(yVal) === String(y) ? ' active' : ''}" data-arch-year="${y}">${y}</button>`).join('');
                    }
                } else if (yearGrp) {
                    yearGrp.classList.add('hidden');
                }

                if (data.totalArchivedCount === 0) {
                    if (sumEl) sumEl.textContent = '';
                    resEl.innerHTML = `
                        <div class="sim-empty-state">
                            <span class="sim-empty-icon">${renderIcon('archive', 18)}</span>
                            <strong>Aún no tienes años archivados</strong>
                            <small>Cuando ejecutes un <b>Cierre de Año</b>, podrás buscar y consultar todo tu historial aquí sin restaurarlo.</small>
                        </div>
                    `;
                    return;
                }

                if (sumEl) {
                    sumEl.innerHTML = `Encontrados: <b style="color:var(--text-main);">${data.totalFound}</b> de ${data.totalArchivedCount} · Gastos: <b class="negative privacy-sensitive">-${formatCompact(data.totalOut)}</b> · Ingresos: <b class="positive privacy-sensitive">+${formatCompact(data.totalIn)}</b>`;
                }

                if (data.items.length === 0) {
                    resEl.innerHTML = `<div class="sim-empty-state"><small>No hay coincidencias con ese filtro.</small></div>`;
                    return;
                }

                const esc = window.escapeHtml || ((s) => String(s ?? ''));
                resEl.innerHTML = data.items.map(t => {
                    const sign = t.type === 'income' ? '+' : (t.type === 'expense' ? '-' : '');
                    const cls = t.type === 'income' ? 'positive' : (t.type === 'expense' ? 'negative' : '');
                    const accLbl = stripLeadingEmoji(getAccountObj(t.account).name || '');
                    const catLbl = t.category ? `${cleanCatName(t.category)}${t.subcategory && t.subcategory !== 'General' ? ` (${cleanCatName(t.subcategory)})` : ''}` : 'Transferencia';
                    const yLbl = String(getTxMonthId(t) || '');
                    return `
                        <div class="pe-archive-row">
                            <div class="pe-archive-row-copy">
                                <strong>${esc(stripLeadingEmoji(t.description || catLbl))}</strong>
                                <small>${esc(catLbl)} · ${esc(accLbl)}</small>
                                <small>${esc(yLbl)} · ${esc(t.date || '')}</small>
                            </div>
                            <strong class="${cls} privacy-sensitive" style="font-size:0.8125rem; white-space:nowrap; flex-shrink:0; font-variant-numeric:tabular-nums;">${sign}${formatMoney(t.amount)}</strong>
                        </div>
                    `;
                }).join('');
            } catch (err) {
                const escErr = window.escapeHtml || ((s) => String(s ?? ''));
                resEl.innerHTML = `<div class="pe-callout is-danger"><span>${escErr(err?.message || 'No se pudo leer el archivo histórico.')}</span></div>`;
            }
        };

        modalEl._runArchiveQuery = runArchiveQuery;
        modalEl.querySelector('#archive-search-query')?.addEventListener('input', runArchiveQuery);
        modalEl.querySelector('#archive-search-year')?.addEventListener('change', runArchiveQuery);
        modalEl.querySelector('#archive-search-type')?.addEventListener('change', runArchiveQuery);

        modalEl.querySelector('#archive-search-type-chips')?.addEventListener('click', (ev) => {
            const chip = ev.target.closest('[data-arch-type]');
            if (!chip) return;
            const val = chip.getAttribute('data-arch-type') || 'all';
            const sel = document.getElementById('archive-search-type');
            if (sel) sel.value = val;
            modalEl.querySelectorAll('#archive-search-type-chips .sim-chip').forEach(b => b.classList.toggle('active', b === chip));
            runArchiveQuery();
        });

        modalEl.querySelector('#archive-search-year-chips')?.addEventListener('click', (ev) => {
            const chip = ev.target.closest('[data-arch-year]');
            if (!chip) return;
            const val = chip.getAttribute('data-arch-year') || 'all';
            const sel = document.getElementById('archive-search-year');
            if (sel) sel.value = val;
            modalEl.querySelectorAll('#archive-search-year-chips .sim-chip').forEach(b => b.classList.toggle('active', b === chip));
            runArchiveQuery();
        });
    }

    modalEl.classList.remove('hidden');
    modalEl._runArchiveQuery?.();
};

const injectArchiveSearchButton = () => {
    const archiveBtn = document.getElementById('btn-archive-year');
    if (!archiveBtn || document.getElementById('btn-open-archive-search')) return;

    const searchBtn = document.createElement('button');
    searchBtn.type = 'button';
    searchBtn.id = 'btn-open-archive-search';
    searchBtn.className = 'btn btn-secondary';
    searchBtn.style.cssText = 'width:100%; grid-column:1 / -1; margin-top:10px; min-height:42px; padding:10px 14px; font-size:0.7812rem; font-weight:700; display:flex; align-items:center; justify-content:center; gap:7px; white-space:nowrap;';
    searchBtn.innerHTML = `${renderIcon('search', 14)}<span>Buscar en años archivados</span>`;
    searchBtn.addEventListener('click', () => window.openArchiveSearchModal());

    const rowParent = archiveBtn.closest('.form-row') || archiveBtn.parentElement;
    if (rowParent && rowParent.parentElement) {
        rowParent.insertAdjacentElement('afterend', searchBtn);
    } else {
        archiveBtn.insertAdjacentElement('afterend', searchBtn);
    }
};

injectArchiveSearchButton();
