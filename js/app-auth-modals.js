// ============================================================
// JS/APP-AUTH-MODALS.JS — SEGURIDAD PIN, RESPALDOS .LUMEN, MODALES Y BACK ANDROID
// Propósito único: modal Bento de respaldos cifrados .lumen, alertas
// universales, modo demo, acciones rápidas CxC, temas/PIN/biometría,
// eliminación segura (Safe Delete) y botón/gesto Atrás de Android/PWA.
// ============================================================

// --- 5.1 CONTROLADOR DE ELIMINACIÓN SEGURA (SAFE DELETE) ---
let safeDeleteCallback = null;

window.openSafeDeleteModal = (targetName, impactItems, onConfirm) => {
    const sdModal = document.getElementById('safe-delete-modal');
    if (!sdModal) return;

    document.getElementById('safe-delete-target-name').innerText = targetName;
    
    const escSd = window.escapeHtml || ((s) => String(s ?? ''));
    const impactList = document.getElementById('safe-delete-impact-list');
    impactList.innerHTML = (impactItems || []).map(item => `<li>${escSd(item)}</li>`).join('');
    impactList.innerHTML += `<li><b>Esta acción no se puede deshacer.</b> Recomendamos hacer un respaldo antes de continuar.</li>`;

    const input = document.getElementById('safe-delete-input');
    const submitBtn = document.getElementById('btn-confirm-safe-delete');
    
    input.value = '';
    submitBtn.disabled = true;
    submitBtn.style.opacity = '0.5';

    // Validación estricta en vivo
    input.oninput = (e) => {
        if (e.target.value === 'ELIMINAR') {
            submitBtn.disabled = false;
            submitBtn.style.opacity = '1';
            input.style.borderColor = 'var(--negative)';
        } else {
            submitBtn.disabled = true;
            submitBtn.style.opacity = '0.5';
            input.style.borderColor = 'var(--border-color)';
        }
    };

    safeDeleteCallback = onConfirm;
    sdModal.classList.remove('hidden');
    setTimeout(() => input.focus(), 100);
};

document.getElementById('close-safe-delete-btn')?.addEventListener('click', () => {
    document.getElementById('safe-delete-modal')?.classList.add('hidden');
    safeDeleteCallback = null;
});

document.getElementById('btn-cancel-safe-delete')?.addEventListener('click', () => {
    document.getElementById('safe-delete-modal')?.classList.add('hidden');
    safeDeleteCallback = null;
});

document.getElementById('safe-delete-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (document.getElementById('safe-delete-input').value === 'ELIMINAR') {
        const cb = safeDeleteCallback;
        document.getElementById('safe-delete-modal')?.classList.add('hidden');
        safeDeleteCallback = null;
        if (typeof cb === 'function') cb();
    }
});

// Apertura instantánea al primer toque en iOS Safari y clic en Desktop
let drawerTouchStartY = 0;
let lastAccordionToggleAt = 0;

sideDrawer?.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches[0]) drawerTouchStartY = e.touches[0].clientY;
}, { passive: true });

const handleDrawerAccordionInstant = (e) => {
    const trigger = e.target.closest('.drawer-accordion-trigger');
    if (!trigger) return;

    if (e.type === 'touchend' && e.changedTouches && e.changedTouches[0]) {
        if (Math.abs(e.changedTouches[0].clientY - drawerTouchStartY) > 10) return;
    }

    const now = Date.now();
    if (now - lastAccordionToggleAt < 350) return;
    lastAccordionToggleAt = now;

    if (e.cancelable) e.preventDefault();
    e.stopPropagation();

    const targetId = trigger.getAttribute('data-target');
    const targetEl = document.getElementById(targetId);
    const groupEl = trigger.closest('.drawer-accordion-group');
    if (!targetEl || !groupEl) return;

    const willOpen = targetEl.classList.contains('hidden');
    groupEl.classList.toggle('open', willOpen);
    targetEl.classList.toggle('hidden', !willOpen);
    const chev = trigger.querySelector('.drawer-chevron');
    if (chev) chev.style.transform = willOpen ? 'rotate(0deg)' : 'rotate(-90deg)';
};

sideDrawer?.addEventListener('touchend', handleDrawerAccordionInstant, { passive: false });
sideDrawer?.addEventListener('click', handleDrawerAccordionInstant);

// Gesto táctil instantáneo para abrir (deslizar a la derecha) y cerrar (deslizar a la izquierda) el menú lateral
let swipeMenuStartX = 0;
let swipeMenuStartY = 0;
let swipeMenuValidStart = false;
let swipeMenuTriggered = false;

const evaluateDrawerSwipe = (currX, currY) => {
    const dx = currX - swipeMenuStartX;
    const dy = currY - swipeMenuStartY;

    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 18) {
        swipeMenuValidStart = false;
        return;
    }

    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.2) return;

    swipeMenuTriggered = true;
    swipeMenuValidStart = false;

    const drawerEl = document.getElementById('side-drawer');
    const isDrawerOpen = drawerEl && !drawerEl.classList.contains('closed');
    if (!isDrawerOpen && dx > 0 && typeof window.openSideDrawer === 'function') {
        window.openSideDrawer();
    } else if (isDrawerOpen && dx < 0 && typeof window.closeSideDrawer === 'function') {
        window.closeSideDrawer();
    }
};

document.addEventListener('touchstart', (e) => {
        if (window.innerWidth >= 1024 || !e.touches || e.touches.length !== 1) { swipeMenuValidStart = false; return; }
        const t = e.touches[0];
        swipeMenuStartX = t.clientX;
        swipeMenuStartY = t.clientY;
        swipeMenuTriggered = false;

        const drawerEl = document.getElementById('side-drawer');
        const isDrawerOpen = drawerEl && !drawerEl.classList.contains('closed');
        if (isDrawerOpen) {
            swipeMenuValidStart = true;
            return;
        }

        const isIosTouch = /iPhone|iPad|iPod/i.test(navigator.userAgent || '')
            || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
        const isIosStandaloneNow = isIosTouch && (
            window.navigator.standalone === true
            || Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches)
        );
        const reservedForEdgeBack = isIosTouch && t.clientX <= 34 && (
            !isIosStandaloneNow || activeMainTab !== 'home'
        );
        const blockedByUI = document.body.classList.contains('app-locked') || isAnyModalOpen();
        const inHorizontalScroll = e.target.closest('.bs-filter-strip, .pill-row, .table-responsive, .filter-pills-row, #history-tags-strip, input, select, textarea');
        swipeMenuValidStart = !blockedByUI && !inHorizontalScroll && !reservedForEdgeBack;
    }, { passive: true });

document.addEventListener('touchmove', (e) => {
    if (!swipeMenuValidStart || swipeMenuTriggered || !e.touches || e.touches.length !== 1) return;
    evaluateDrawerSwipe(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: true });

document.addEventListener('touchend', (e) => {
    if (!swipeMenuValidStart || swipeMenuTriggered || !e.changedTouches || e.changedTouches.length !== 1) return;
    evaluateDrawerSwipe(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    swipeMenuValidStart = false;
}, { passive: true });

window.returnToPocketHistoryId = null;

window.forceCloseAllModals = () => {
    hasUnsavedChanges = false;
    quickActionHandler = null;
    window.returnToPocketHistoryId = null;
    window.returnToExpenseCategoryDetail = null;
    window._returnToMonthlyRecapAfterCdt = false;
    closeSideDrawer();
    document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
    document.getElementById('quick-calendar-popover')?.classList.add('hidden');
    document.getElementById('tx-calculator-panel')?.classList.add('hidden');
    document.getElementById('toggle-tx-calc-btn')?.classList.remove('active');
    window.LumenCalcSheet?.close?.(false);

    if (fabMenu && !fabMenu.classList.contains('hidden')) {
        fabMenu.classList.add('hidden');
        fabBtn?.classList.remove('active');
    }

    document.querySelectorAll('form.data-form').forEach(f => {
        if (f.closest('#budget-page-view')) return;
        if (f.id !== 'salary-config-form' && f.id !== 'tax-params-form' && f.id !== 'health-goals-form' && f.id !== 'notifications-config-form') {
            f.reset();
        }
    });
    document.querySelectorAll('details.add-subcat-details').forEach(d => {
        if (!d.closest('#budget-page-view')) d.open = false;
    });
    const navId = activeMainTab === 'movements' ? 'nav-movements' : (activeMainTab === 'budget' ? 'nav-budget' : 'nav-home');
    setActiveNav(document.getElementById(navId));
};

let pendingUnsavedAction = null;

function requestUnsavedDiscard(message, onConfirm) {
    const modal = document.getElementById('unsaved-changes-modal');
    const msgEl = document.getElementById('unsaved-changes-msg');
    if (!modal) {
        if (confirm(message)) onConfirm();
        return;
    }
    if (msgEl) msgEl.textContent = message;
    pendingUnsavedAction = onConfirm;
    modal.classList.remove('hidden');
}

const closeUnsavedModal = () => {
    pendingUnsavedAction = null;
    document.getElementById('unsaved-changes-modal')?.classList.add('hidden');
};

document.getElementById('close-unsaved-modal-btn')?.addEventListener('click', closeUnsavedModal);
document.getElementById('btn-cancel-unsaved')?.addEventListener('click', closeUnsavedModal);
document.getElementById('btn-confirm-unsaved')?.addEventListener('click', () => {
    const action = pendingUnsavedAction;
    closeUnsavedModal();
    hasUnsavedChanges = false;
    if (typeof action === 'function') action();
});
window.attemptCloseModals = () => {
    if (window.LumenCalcSheet?.isOpen?.()) {
        window.LumenCalcSheet.close(true);
        return false;
    }

    const openConfirm = document.getElementById('bento-confirm-modal');
    if (openConfirm && !openConfirm.classList.contains('hidden')) {
        openConfirm.remove();
        return false;
    }

    const openRateModal = document.getElementById('rate-lumen-modal');
    if (openRateModal && !openRateModal.classList.contains('hidden')) {
        const closeRateBtn = document.getElementById('btn-rate-close');
        if (closeRateBtn) closeRateBtn.click();
        else openRateModal.remove();
        return false;
    }

    const childModals = [
        'auto-recurring-review-modal',
        'full-calendar-modal',
        'widget-preview-modal',
        'bento-backup-pass-modal',
        'bento-alert-modal',
        'cxc-pdf-picker-modal',
        'card-advisor-modal',
        'cash-projection-modal',
        'notifications-center-modal',
        'bento-month-picker-modal',
        'bento-picker-modal',
        'import-csv-mode-modal',
        'category-delete-modal',
        'sync-rates-result-modal',
        'archive-year-modal',
        'import-backup-confirm-modal',
        'unsaved-changes-modal',
        'reset-app-confirm-modal',
        'safe-delete-modal',
        'universal-info-modal',
        'budget-calibrator-modal', 'history-bento-filter-modal', 'budget-agile-faq-modal',
        'portfolio-buyout-modal', 'archive-search-modal', 'budget-rebalance-modal', 'refund-help-faq-modal', 'pockets-faq-modal', 'pocket-yield-modal',
        'trip-shared-welcome-modal',
        'pockets-earnings-modal',
        'pocket-history-modal',
        'expense-category-detail-modal',
        'health-modal',
        'quick-action-modal',
        'pocket-edit-modal',
        'pocket-action-modal',
        'quick-income-modal',
        'debt-planner-modal',
        'annual-control-modal',
        'subcat-months-modal',
        'cat-months-modal',
        'asset-detail-modal',
        'subscriptions-modal',
        'split-tx-modal'
    ];
    for (const cId of childModals) {
        const cm = document.getElementById(cId);
        if (cm && !cm.classList.contains('hidden')) {
            if ((cId === 'cat-months-modal' || cId === 'subcat-months-modal') && hasUnsavedChanges) {
                requestUnsavedDiscard('Tienes cambios sin guardar en el presupuesto. ¿Confirmas que quieres salir?', () => {
                    hasUnsavedChanges = false;
                    cm.classList.add('hidden');
                });
                return false;
            }
            const preservesParentDirty = (
                cId === 'bento-picker-modal' ||
                cId === 'bento-month-picker-modal' ||
                cId === 'bento-alert-modal' ||
                cId === 'unsaved-changes-modal' ||
                cId === 'split-tx-modal'
            );
            if (!preservesParentDirty) hasUnsavedChanges = false;
            if (cId === 'bento-backup-pass-modal' && typeof cm._cancelBackupPrompt === 'function') {
                cm._cancelBackupPrompt();
                return false;
            }
            if (cId === 'quick-action-modal') quickActionHandler = null;
            if (cId === 'unsaved-changes-modal') pendingUnsavedAction = null;
            if (cId === 'safe-delete-modal') safeDeleteCallback = null;
            if (cId === 'category-delete-modal') pendingCatDeleteAction = null;
            cm.classList.add('hidden');
            if (cId === 'asset-detail-modal') {
                document.getElementById('assets-modal')?.classList.remove('hidden');
            }
            return false;
        }
    }

    const accModal = document.getElementById('accounts-modal');
    const accDetailView = document.getElementById('account-detail-view');
    if (accModal && !accModal.classList.contains('hidden') && accDetailView && !accDetailView.classList.contains('hidden')) {
        accDetailView.classList.add('hidden');
        document.getElementById('accounts-list-view')?.classList.remove('hidden');
        if (lastAccountViewOrigin === 'home') {
            forceCloseAllModals();
            document.getElementById('accounts-list-view')?.classList.remove('hidden');
            return true;
        }
        accModal.classList.add('hidden');
        if (lastAccountViewOrigin === 'analytics') {
            document.getElementById('analytics-modal')?.classList.remove('hidden');
        } else if (lastAccountViewOrigin === 'credit_card') {
            document.getElementById('cards-modal')?.classList.remove('hidden');
        } else if (lastAccountViewOrigin === 'debt') {
            document.getElementById('debts-modal')?.classList.remove('hidden');
        } else if (lastAccountViewOrigin === 'receivable') {
            if (typeof openReceivablesModal === 'function') openReceivablesModal();
        } else {
            accModal.classList.remove('hidden');
        }
        return false;
    }

    const openModals = Array.from(document.querySelectorAll('.modal:not(.hidden)'));
    if (openModals.length > 1) {
        openModals.sort((a, b) => (parseInt(getComputedStyle(b).zIndex, 10) || 0) - (parseInt(getComputedStyle(a).zIndex, 10) || 0));
        openModals[0].classList.add('hidden');
        return false;
    }

    if (isAnyModalOpen() && hasUnsavedChanges) {
        let discardMsg = 'Tienes cambios sin guardar en un formulario. ¿Confirmas que quieres salir y perderlos?';
        if (!document.getElementById('transaction-modal')?.classList.contains('hidden')) {
            discardMsg = 'Tienes un movimiento sin guardar. ¿Confirmas que quieres cerrar el formulario?';
        } else if (!document.getElementById('debts-modal')?.classList.contains('hidden')) {
            discardMsg = 'Tienes datos de un préstamo sin guardar. ¿Confirmas que quieres salir y perderlos?';
        } else if (!document.getElementById('cards-modal')?.classList.contains('hidden')) {
            discardMsg = 'Tienes datos de una tarjeta sin guardar. ¿Confirmas que quieres salir y perderlos?';
        } else if (!document.getElementById('profile-salary-view')?.classList.contains('hidden')) {
            discardMsg = 'Tienes cambios sin guardar en tu configuración de Nómina. ¿Confirmas que quieres salir?';
        }
        requestUnsavedDiscard(discardMsg, () => {
            hasUnsavedChanges = false;
            forceCloseAllModals();
        });
        return false;
    }

    const txModal = document.getElementById('transaction-modal');
    const prevPocketId = window.returnToPocketHistoryId;
    if (txModal && !txModal.classList.contains('hidden') && prevPocketId) {
        forceCloseAllModals();
        document.getElementById('pockets-modal')?.classList.remove('hidden');
        if (typeof openPocketHistoryModal === 'function') openPocketHistoryModal(prevPocketId);
        return false;
    }

    const prevExpCat = window.returnToExpenseCategoryDetail;
    if (txModal && !txModal.classList.contains('hidden') && prevExpCat) {
        forceCloseAllModals();
        if (prevExpCat.origin === 'budget') {
            if (typeof renderBudgetView === 'function') renderBudgetView();
        } else {
            document.getElementById('expenses-modal')?.classList.remove('hidden');
            if (typeof renderExpensesBreakdown === 'function') renderExpensesBreakdown(getMonthId(viewDate));
        }
        if (typeof window.openExpenseCategoryDetail === 'function') {
            window.openExpenseCategoryDetail(
                prevExpCat.catKey,
                prevExpCat.monthId,
                prevExpCat.accentColor,
                prevExpCat.options || {}
            );
        }
        return false;
    }

    const cdtModalEl = document.getElementById('cdt-modal');
    if (cdtModalEl && !cdtModalEl.classList.contains('hidden') && window._returnToMonthlyRecapAfterCdt) {
        window._returnToMonthlyRecapAfterCdt = false;
        cdtModalEl.classList.add('hidden');
        const recapEl = document.getElementById('monthly-recap-modal');
        if (recapEl) {
            recapEl.classList.remove('hidden');
            if (typeof window.renderMonthlyRecapView === 'function') window.renderMonthlyRecapView();
        }
        return false;
    }

    const prevFullCal = window._returnToFullCalendarState;
    if (txModal && !txModal.classList.contains('hidden') && prevFullCal) {
        window._returnToFullCalendarState = null;
        forceCloseAllModals();
        window.openFullCalendarModal?.(prevFullCal);
        return false;
    }

    forceCloseAllModals();
    return true;
};

let modalBackdropPressed = null;
document.querySelectorAll('.modal').forEach(modalEl => {
    modalEl.addEventListener('pointerdown', (e) => {
        modalBackdropPressed = (e.target === modalEl) ? modalEl : null;
    });
    modalEl.addEventListener('click', (e) => {
        if (e.target === modalEl && modalBackdropPressed === modalEl) {
            attemptCloseModals();
        }
        modalBackdropPressed = null;
    });
});

document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const authOverlay = document.getElementById('auth-overlay');
    if (authOverlay && !authOverlay.classList.contains('hidden')) return;
    if (sideDrawer && !sideDrawer.classList.contains('closed')) { closeSideDrawer(); return; }
    const calPop = document.getElementById('quick-calendar-popover');
    if (calPop && !calPop.classList.contains('hidden')) { calPop.classList.add('hidden'); return; }
    if (fabMenu && !fabMenu.classList.contains('hidden')) {
        fabMenu.classList.add('hidden');
        fabBtn?.classList.remove('active');
        return;
    }
    if (isAnyModalOpen()) attemptCloseModals();
});

// --- 5.2 CONTROLADOR DEL BOTÓN / GESTO ATRÁS DE ANDROID (CAPACITOR NATIVO + PWA) ---
const dismissTransientOverlayIfOpen = () => {
    const lumiBanner = document.getElementById('lumi-release-banner-overlay');
    if (lumiBanner) {
        const dismissBtn = document.getElementById('btn-dismiss-lumi-release');
        if (dismissBtn) dismissBtn.click();
        else lumiBanner.remove();
        return true;
    }
    const rateModal = document.getElementById('rate-lumen-modal');
    if (rateModal && !rateModal.classList.contains('hidden')) {
        const closeRateBtn = document.getElementById('btn-rate-close');
        if (closeRateBtn) closeRateBtn.click();
        else rateModal.remove();
        return true;
    }
    return false;
};

const tryStepBackInProfileSubview = () => {
    const profModal = document.getElementById('profile-modal');
    const mainView = document.getElementById('profile-main-view');
    if (!profModal || profModal.classList.contains('hidden') || !mainView || !mainView.classList.contains('hidden')) {
        return false;
    }

    // Si hay un sub-modal encima de Perfil (picker, alerta, confirmacion), dejar que attemptCloseModals cierre ese primero
    const openModals = Array.from(document.querySelectorAll('.modal:not(.hidden)'));
    if (openModals.length !== 1 || openModals[0] !== profModal) {
        return false;
    }

    const activeSub = Array.from(profModal.querySelectorAll('.profile-body')).find((el) => !el.classList.contains('hidden'));
    if (!activeSub) return false;

    const performStepBack = () => {
        const hdrBack = document.getElementById('profile-header-back-btn');
        if (hdrBack && !hdrBack.classList.contains('hidden')) {
            hdrBack.click();
            return;
        }
        profModal.querySelectorAll('.profile-body').forEach((v) => v.classList.add('hidden'));
        mainView.classList.remove('hidden');
        window.syncProfileDynamicHeader?.();
        window.syncProfileMenuMeta?.();
    };

    if (hasUnsavedChanges && typeof requestUnsavedDiscard === 'function') {
        const salOpen = !document.getElementById('profile-salary-view')?.classList.contains('hidden');
        const msg = salOpen
            ? 'Tienes cambios sin guardar en tu configuración de Nómina. ¿Confirmas que quieres salir?'
            : 'Tienes cambios sin guardar en un formulario. ¿Confirmas que quieres salir y perderlos?';
        requestUnsavedDiscard(msg, () => {
            hasUnsavedChanges = false;
            performStepBack();
        });
        return true;
    }

    performStepBack();
    return true;
};

window._lumenBackNavHelpers = Object.freeze({
    dismissTransientOverlayIfOpen,
    tryStepBackInProfileSubview
});

const initNativeAndroidBackHandler = () => {
    const capApp = window.Capacitor?.Plugins?.App;
    if (window.Capacitor?.isNativePlatform?.() && capApp && typeof capApp.addListener === 'function') {
        capApp.addListener('backButton', () => {
            if (sideDrawer && !sideDrawer.classList.contains('closed')) {
                closeSideDrawer();
                return;
            }

            const calPop = document.getElementById('quick-calendar-popover');
            if (calPop && !calPop.classList.contains('hidden')) {
                calPop.classList.add('hidden');
                return;
            }

            if (fabMenu && !fabMenu.classList.contains('hidden')) {
                fabMenu.classList.add('hidden');
                fabBtn?.classList.remove('active');
                return;
            }

            if (dismissTransientOverlayIfOpen()) {
                return;
            }

            if (tryStepBackInProfileSubview()) {
                return;
            }

            if (isAnyModalOpen()) {
                attemptCloseModals();
                return;
            }

            const authOverlay = document.getElementById('auth-overlay');
            if (authOverlay && !authOverlay.classList.contains('hidden')) {
                const step2 = document.getElementById('welcome-step-2');
                if (step2 && !step2.classList.contains('hidden')) {
                    document.getElementById('btn-welcome-back')?.click();
                    return;
                }
                capApp.exitApp();
                return;
            }

            if (activeMainTab !== 'home') {
                window.switchMainTab('home');
                return;
            }

            capApp.exitApp();
        });
        return;
    }

    // Guardia de gesto "Atrás" para PWA / Navegador móvil (sin afectar historial externo)
    if (window._lumenPwaBackInit || typeof history?.pushState !== 'function') return;
    window._lumenPwaBackInit = true;

    const isIosDevice = /iPhone|iPad|iPod/i.test(navigator.userAgent || '')
        || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
    const isIosStandalonePwa = isIosDevice && (
        window.navigator.standalone === true
        || Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches)
    );

    let pwaBackArmed = Boolean(history.state && history.state.lumenLayer === 1);
    let armedSnapshotIsCleanHome = false;
    let ignoreNextPop = false;
    let syncTimer = null;

    if (isIosStandalonePwa) {
        window._isLumenPwaBackArmed = () => false;
        window._schedulePwaBackSync = () => {};

        // Limpiar cualquier entrada sintética previa para desactivar capturas de WebKit
        if (history.state && history.state.lumenLayer === 1) {
            try { history.back(); } catch (_) {}
        }

        const getTopOpenModal = () => {
            const openList = Array.from(document.querySelectorAll('.modal:not(.hidden)'));
            if (openList.length === 0) return null;
            if (openList.length === 1) return openList[0];
            return openList
                .map((el, idx) => ({ el, idx, z: parseInt(window.getComputedStyle(el).zIndex, 10) || 1000 }))
                .sort((a, b) => (b.z - a.z) || (b.idx - a.idx))[0].el;
        };

        let edgeState = null;
        let suppressClickUntil = 0;

        document.addEventListener('click', (ev) => {
            if (Date.now() < suppressClickUntil) {
                ev.preventDefault();
                ev.stopPropagation();
            }
        }, true);

        document.addEventListener('touchstart', (ev) => {
            if (!ev.touches || ev.touches.length !== 1) { edgeState = null; return; }
            if (document.body?.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.()) {
                edgeState = null;
                return;
            }
            if (sideDrawer && !sideDrawer.classList.contains('closed')) {
                edgeState = null;
                return;
            }

            const t = ev.touches[0];
            if (t.clientX > 34 || ev.target?.closest?.('input[type="range"]')) {
                edgeState = null;
                return;
            }

            const calPop = document.getElementById('quick-calendar-popover');
            const isCalOpen = Boolean(calPop && !calPop.classList.contains('hidden'));
            const isFabOpen = Boolean(fabMenu && !fabMenu.classList.contains('hidden'));
            const topModal = (!isCalOpen && !isFabOpen) ? getTopOpenModal() : null;

            if (!isCalOpen && !isFabOpen && !topModal && activeMainTab === 'home') {
                edgeState = null;
                return;
            }

            const sheetEl = topModal
                ? topModal.querySelector(':scope > .modal-content, :scope > .bento-picker-sheet')
                : null;

            edgeState = {
                startX: t.clientX,
                startY: t.clientY,
                lastX: t.clientX,
                lastTs: performance.now(),
                vx: 0,
                dx: 0,
                locked: false,
                topModal,
                sheetEl,
                isCalOpen,
                isFabOpen
            };
        }, { passive: true });

        document.addEventListener('touchmove', (ev) => {
            if (!edgeState || !ev.touches || ev.touches.length !== 1) return;
            const t = ev.touches[0];
            const dx = t.clientX - edgeState.startX;
            const dy = t.clientY - edgeState.startY;

            if (!edgeState.locked) {
                if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
                    edgeState = null;
                    return;
                }
                if (dx > 10 && dx > Math.abs(dy) * 1.15) {
                    edgeState.locked = true;
                    if (edgeState.sheetEl && !document.body?.classList.contains('no-animations')) {
                        edgeState.topModal.style.overflowX = 'hidden';
                        edgeState.sheetEl.style.transition = 'none';
                        edgeState.sheetEl.style.willChange = 'transform';
                    }
                } else {
                    return;
                }
            }

            if (ev.cancelable) ev.preventDefault();

            const nowTs = performance.now();
            const dt = nowTs - edgeState.lastTs;
            if (dt > 0) {
                edgeState.vx = (t.clientX - edgeState.lastX) / dt;
                edgeState.lastX = t.clientX;
                edgeState.lastTs = nowTs;
            }
            edgeState.dx = Math.max(0, dx);

            if (edgeState.sheetEl && !document.body?.classList.contains('no-animations')) {
                edgeState.sheetEl.style.transform = `translate3d(${edgeState.dx}px, 0, 0)`;
            }
        }, { passive: false });

        const finishEdgeGesture = (isCancel) => {
            if (!edgeState) return;
            const st = edgeState;
            edgeState = null;
            if (!st.locked) return;

            suppressClickUntil = Date.now() + 260;
            if (document.body?.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.()) {
                if (st.sheetEl) {
                    st.sheetEl.style.transition = '';
                    st.sheetEl.style.transform = '';
                    st.sheetEl.style.willChange = '';
                }
                if (st.topModal) st.topModal.style.overflowX = '';
                return;
            }

            const shouldCommit = !isCancel && (st.dx >= 78 || (st.dx >= 36 && st.vx >= 0.45));
            const noAnim = Boolean(document.body?.classList.contains('no-animations'));

            if (st.topModal && st.sheetEl) {
                const cleanupSheet = () => {
                    st.sheetEl.style.transition = '';
                    st.sheetEl.style.transform = '';
                    st.sheetEl.style.willChange = '';
                    st.topModal.style.overflowX = '';
                };

                if (!shouldCommit || hasUnsavedChanges) {
                    if (noAnim) {
                        cleanupSheet();
                    } else {
                        st.sheetEl.style.transition = 'transform 0.19s cubic-bezier(0.22, 1, 0.36, 1)';
                        st.sheetEl.style.transform = 'translate3d(0, 0, 0)';
                        setTimeout(cleanupSheet, 200);
                    }
                    if (shouldCommit && hasUnsavedChanges) {
                        attemptCloseModals();
                    }
                    return;
                }

                const runCloseModal = () => {
                    const isTxModal = st.topModal.id === 'transaction-modal';
                    if (isTxModal) st.topModal.classList.add('tx-burst-reopen');
                    attemptCloseModals();
                    cleanupSheet();
                    if (isTxModal) {
                        requestAnimationFrame(() => {
                            requestAnimationFrame(() => st.topModal.classList.remove('tx-burst-reopen'));
                        });
                    }
                };

                if (noAnim) {
                    runCloseModal();
                } else {
                    st.sheetEl.style.transition = 'transform 0.16s cubic-bezier(0.32, 0.72, 0, 1)';
                    st.sheetEl.style.transform = 'translate3d(105%, 0, 0)';
                    setTimeout(runCloseModal, 165);
                }
                return;
            }

            if (!shouldCommit) return;
            if (st.isCalOpen) {
                document.getElementById('quick-calendar-popover')?.classList.add('hidden');
            } else if (st.isFabOpen) {
                fabMenu?.classList.add('hidden');
                fabBtn?.classList.remove('active');
            } else if (activeMainTab !== 'home') {
                window.switchMainTab('home');
            }
        };

        document.addEventListener('touchend', () => finishEdgeGesture(false), { passive: true });
        document.addEventListener('touchcancel', () => finishEdgeGesture(true), { passive: true });
        return;
    }

    const hasDismissibleOverlay = () => {
        if (document.body?.classList.contains('app-locked')) {
            const step2 = document.getElementById('welcome-step-2');
            return Boolean(step2 && !step2.classList.contains('hidden'));
        }
        const calPop = document.getElementById('quick-calendar-popover');
        return Boolean(
            (sideDrawer && !sideDrawer.classList.contains('closed')) ||
            (calPop && !calPop.classList.contains('hidden')) ||
            (fabMenu && !fabMenu.classList.contains('hidden')) ||
            document.getElementById('lumi-release-banner-overlay') ||
            isAnyModalOpen() ||
            activeMainTab !== 'home'
        );
    };

    window._isLumenPwaBackArmed = () => pwaBackArmed;

    const syncPwaBackState = () => {
        syncTimer = null;
        const openNow = hasDismissibleOverlay();

        if (openNow && !pwaBackArmed) {
            try {
                history.pushState({ lumenLayer: 1 }, '');
                pwaBackArmed = true;
            } catch (_) {}
        } else if (!openNow && pwaBackArmed) {
            pwaBackArmed = false;
            if (history.state && history.state.lumenLayer === 1) {
                ignoreNextPop = true;
                history.back();
            }
        }
    };

    const schedulePwaBackSync = (customDelay) => {
        if (syncTimer) clearTimeout(syncTimer);
        const delay = typeof customDelay === 'number' ? customDelay : 45;
        syncTimer = setTimeout(syncPwaBackState, delay);
    };
    window._schedulePwaBackSync = schedulePwaBackSync;

    if (pwaBackArmed && !hasDismissibleOverlay()) {
        schedulePwaBackSync(45);
    }

    window.addEventListener('popstate', () => {
        if (ignoreNextPop) {
            ignoreNextPop = false;
            return;
        }
        pwaBackArmed = false;
        armedSnapshotIsCleanHome = false;

        if (sideDrawer && !sideDrawer.classList.contains('closed')) {
            closeSideDrawer();
        } else {
            const calPop = document.getElementById('quick-calendar-popover');
            if (calPop && !calPop.classList.contains('hidden')) {
                calPop.classList.add('hidden');
            } else if (fabMenu && !fabMenu.classList.contains('hidden')) {
                fabMenu.classList.add('hidden');
                fabBtn?.classList.remove('active');
            } else if (dismissTransientOverlayIfOpen()) {
                // Overlay transitorio cerrado
            } else if (tryStepBackInProfileSubview()) {
                // Regreso de subvista de Perfil a #profile-main-view
            } else if (isAnyModalOpen()) {
                attemptCloseModals();
            } else if (activeMainTab !== 'home') {
                window.switchMainTab('home');
            } else {
                const step2 = document.getElementById('welcome-step-2');
                if (step2 && !step2.classList.contains('hidden')) {
                    document.getElementById('btn-welcome-back')?.click();
                }
            }
        }
        schedulePwaBackSync(isIosStandalonePwa ? 380 : 45);
    });

    const classObs = new MutationObserver(() => schedulePwaBackSync());
    const observeLayerEl = (el) => {
        if (!el || el.dataset.backObs === '1') return;
        el.dataset.backObs = '1';
        classObs.observe(el, { attributes: true, attributeFilter: ['class'] });
    };

    observeLayerEl(sideDrawer);
    observeLayerEl(document.getElementById('quick-calendar-popover'));
    observeLayerEl(fabMenu);
    if (isIosStandalonePwa) {
        observeLayerEl(document.getElementById('lumen-splash-screen'));
        observeLayerEl(document.getElementById('auth-overlay'));
        observeLayerEl(document.body);
    }
    document.querySelectorAll('.modal').forEach(observeLayerEl);

    if (document.body) {
        new MutationObserver((muts) => {
            muts.forEach(m => {
                m.addedNodes.forEach(n => {
                    if (n && n.nodeType === 1) {
                        if (n.classList?.contains('modal')) {
                            observeLayerEl(n);
                            schedulePwaBackSync();
                        } else if (n.id === 'lumi-release-banner-overlay') {
                            schedulePwaBackSync();
                        }
                    }
                });
                m.removedNodes.forEach(n => {
                    if (n && n.nodeType === 1 && (n.classList?.contains('modal') || n.id === 'lumi-release-banner-overlay')) {
                        schedulePwaBackSync();
                    }
                });
            });
        }).observe(document.body, { childList: true });
    }
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNativeAndroidBackHandler);
} else {
    initNativeAndroidBackHandler();
}

// --- 4. TEMAS, MODO CLARO/OSCURO Y SEGURIDAD ---
if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
        if ((localStorage.getItem('myFinancesColorMode') || 'auto') === 'auto') {
            window.syncSystemStatusBarColor?.();
        }
    });
}

// Delegación limpia hacia theme.js (Motor de Armonía Vinculada) y ui.js (Estudio de Color)
window.applyNavBarUI = () => {
    const rootStyle = document.documentElement?.style;
    if (!rootStyle) return;
    [
        '--nav-bg', '--nav-bg-solid', '--nav-backdrop', '--nav-border',
        '--nav-shadow', '--nav-fg-muted', '--nav-hover-bg', '--nav-active-fg',
        '--nav-active-bg', '--nav-text-shadow'
    ].forEach((prop) => rootStyle.removeProperty(prop));
};

window.syncSystemStatusBarColor = () => {
    window.LumenTheme?.apply?.();
};

window.applyColorModeUI = (mode) => {
    if (window.LumenTheme?.setColorMode) {
        window.LumenTheme.setColorMode(mode);
    }
};

window.applyThemeUI = (themeValue = null) => {
    if (window.LumenTheme) {
        const storedLegacy = String(localStorage.getItem('myFinancesTheme') || '').trim();
        const cleanVal = typeof themeValue === 'string' ? themeValue.trim() : '';
        const isBootOrUnlockSync = !cleanVal || cleanVal === 'lumen' || (storedLegacy && cleanVal.toUpperCase() === storedLegacy.toUpperCase());

        if (!window.LumenSecurity?.isVaultLocked?.() && isBootOrUnlockSync && financeData?.preferences?.harmonyTheme) {
            window.LumenTheme.hydrateFromVault();
        } else if (cleanVal) {
            if (Object.prototype.hasOwnProperty.call(window.LumenTheme.HERO_BASES, cleanVal)) {
                window.LumenTheme.setHeroBase(cleanVal);
            } else if (/^#[0-9a-fA-F]{6}$/.test(cleanVal)) {
                window.LumenTheme.setAccent(cleanVal);
            } else {
                window.LumenTheme.hydrateFromVault();
            }
        } else {
            window.LumenTheme.hydrateFromVault();
        }
    }

    const currentTripTheme = String(financeData?.preferences?.tripTheme || '#38BDF8').toUpperCase();
    document.querySelectorAll('#trip-colors-grid .trip-color-btn').forEach((btn) => {
        const hex = String(btn.getAttribute('data-trip-color') || '').toUpperCase();
        const isSel = hex === currentTripTheme;
        btn.classList.toggle('active', isSel);
        btn.innerHTML = isSel && window.LumenUI?.iconSvg ? window.LumenUI.iconSvg('check', 16) : '';
        if (isSel && window.LumenTheme?.getAccessibleInk && /^#[0-9A-F]{6}$/.test(hex)) {
            btn.style.color = window.LumenTheme.getAccessibleInk(hex);
        }
    });

    window.LumenUI?.syncThemeStudioUI?.();
};

document.getElementById('menu-theme-btn')?.addEventListener('click', () => {
    requestAnimationFrame(() => window.LumenUI?.syncThemeStudioUI?.());
});

const persistProfileDisplayName = (rawName) => {
    if (!authData) return false;
    const cleanName = String(rawName || '').trim();
    if (!cleanName) return false;

    const cleanLimited = cleanName.slice(0, 80);
    authData.name = cleanLimited;

    try {
        const storedAuth = typeof safeJsonParse === 'function'
            ? safeJsonParse(localStorage.getItem('myFinancesAuth'), null)
            : JSON.parse(localStorage.getItem('myFinancesAuth') || 'null');
        const nextAuth = (storedAuth && typeof storedAuth === 'object' && !Array.isArray(storedAuth))
            ? { ...storedAuth, name: cleanLimited }
            : { ...authData, name: cleanLimited };
        localStorage.setItem('myFinancesAuth', JSON.stringify(nextAuth));
} catch (e) {
    return false;
}
syncUserUI();
return true;
};

document.addEventListener('click', (e) => {
    if (e.target.closest('#btn-save-profile-name')) {
        const input = document.getElementById('profile-display-name-input');
        const btn = document.getElementById('btn-save-profile-name');
        if (!input || !persistProfileDisplayName(input.value)) {
            alert('Escribe un nombre válido para tu perfil.');
            return;
        }
        if (btn) {
            const origText = btn.innerText;
            btn.innerText = '✓ Listo';
            setTimeout(() => { btn.innerText = origText; }, 1400);
        }
    } else if (e.target.closest('#profile-modal-name')) {
        if (typeof window.openProfileAccountView === 'function') {
            window.openProfileAccountView();
        }
    }
});

document.getElementById('profile-display-name-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('btn-save-profile-name')?.click();
    }
});

const isValidAvatarDataUrl = (val) => typeof val === 'string' && /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(val) && val.length <= 280000;

const persistProfileAvatarDataUrl = (dataUrlOrNull) => {
    if (!authData) return false;
    const nextAvatar = isValidAvatarDataUrl(dataUrlOrNull) ? dataUrlOrNull : '';
    if (nextAvatar) authData.avatar = nextAvatar;
    else delete authData.avatar;

    try {
        const storedAuth = typeof safeJsonParse === 'function'
            ? safeJsonParse(localStorage.getItem('myFinancesAuth'), null)
            : JSON.parse(localStorage.getItem('myFinancesAuth') || 'null');
        const nextAuth = (storedAuth && typeof storedAuth === 'object' && !Array.isArray(storedAuth))
            ? { ...storedAuth }
            : { ...authData };
        if (nextAvatar) nextAuth.avatar = nextAvatar;
        else delete nextAuth.avatar;
        localStorage.setItem('myFinancesAuth', JSON.stringify(nextAuth));
    } catch (_) {
        return false;
    }
    syncUserUI();
    return true;
};

const openProfilePhotoCropModal = (file) => new Promise((resolve, reject) => {
    if (!file || !/^image\/(?:jpeg|png|webp|gif|heic|heif)$/i.test(file.type || '')) {
        reject(new Error('Selecciona una imagen válida (JPG, PNG o WebP).'));
        return;
    }
    if (file.size > 12 * 1024 * 1024) {
        reject(new Error('La imagen supera el límite de 12 MB.'));
        return;
    }

    const objUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
        URL.revokeObjectURL(objUrl);
        const imgW = img.naturalWidth || img.width;
        const imgH = img.naturalHeight || img.height;
        if (!imgW || !imgH || Math.min(imgW, imgH) < 16) {
            reject(new Error('La imagen es demasiado pequeña.'));
            return;
        }

        document.getElementById('profile-photo-crop-modal')?.remove();

        const STAGE_PX = 480;
        const CROP_R = 196;
        const CROP_DIAM = CROP_R * 2;
        const CX = STAGE_PX / 2;
        const CY = STAGE_PX / 2;
        const minScale = CROP_DIAM / Math.min(imgW, imgH);

        let zoom = 1;
        let panX = 0;
        let panY = 0;
        let settled = false;

        const modal = document.createElement('div');
        modal.id = 'profile-photo-crop-modal';
        modal.className = 'modal';
        modal.style.cssText = 'z-index: 2975; align-items: center; justify-content: center; padding: 18px;';
        modal.innerHTML = `
            <div class="modal-content" style="width:100%; max-width:360px; height:auto !important; max-height:88dvh !important; margin:auto !important; border-radius:24px !important; border-bottom:1px solid var(--border-color); padding:20px 18px; text-align:center;">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:4px;">
                    <h3 style="margin:0; font-size:1.0312rem; font-weight:800; color:var(--text-main);">Ajustar foto de perfil</h3>
                    <button type="button" id="btn-reset-avatar-crop" class="mini-action-btn" style="font-size:0.6875rem; padding:4px 9px;">Centrar</button>
                </div>
                <small style="display:block; font-size:0.7188rem; color:var(--text-muted); margin-bottom:12px;">Arrastra la imagen y ajusta el zoom para encuadrarla</small>

                <div class="avatar-crop-stage" id="avatar-crop-stage">
                    <canvas id="avatar-crop-canvas" class="avatar-crop-canvas" width="480" height="480"></canvas>
                </div>

                <div class="avatar-crop-controls">
                    <button type="button" id="btn-avatar-zoom-out" class="mini-action-btn" style="width:28px; height:28px; padding:0; justify-content:center; font-weight:800;" aria-label="Alejar">−</button>
                    <input type="range" id="avatar-crop-zoom" class="avatar-crop-slider" min="1" max="3.2" step="0.01" value="1" aria-label="Zoom de la foto">
                    <button type="button" id="btn-avatar-zoom-in" class="mini-action-btn" style="width:28px; height:28px; padding:0; justify-content:center; font-weight:800;" aria-label="Acercar">+</button>
                </div>

                <div style="display:grid; grid-template-columns:1fr 1.3fr; gap:8px;">
                    <button type="button" id="btn-cancel-avatar-crop" class="btn btn-secondary" style="width:100%; padding:11px 12px; font-size:0.8438rem;">Cancelar</button>
                    <button type="button" id="btn-save-avatar-crop" class="btn btn-primary" style="width:100%; padding:11px 14px; font-size:0.8438rem; font-weight:800;">Guardar foto</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const stageEl = modal.querySelector('#avatar-crop-stage');
        const canvas = modal.querySelector('#avatar-crop-canvas');
        const ctx = canvas.getContext('2d');
        const zoomInput = modal.querySelector('#avatar-crop-zoom');

        const clampPan = () => {
            const effScale = minScale * zoom;
            const drawW = imgW * effScale;
            const drawH = imgH * effScale;
            const maxX = Math.max(0, (drawW - CROP_DIAM) / 2);
            const maxY = Math.max(0, (drawH - CROP_DIAM) / 2);
            panX = Math.max(-maxX, Math.min(maxX, panX));
            panY = Math.max(-maxY, Math.min(maxY, panY));
        };

        const drawPreview = () => {
            if (!ctx) return;
            clampPan();
            const effScale = minScale * zoom;
            const drawW = imgW * effScale;
            const drawH = imgH * effScale;
            const left = CX - (drawW / 2) + panX;
            const top = CY - (drawH / 2) + panY;

            ctx.clearRect(0, 0, STAGE_PX, STAGE_PX);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, left, top, drawW, drawH);

            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, STAGE_PX, STAGE_PX);
            ctx.arc(CX, CY, CROP_R, 0, Math.PI * 2, true);
            ctx.fillStyle = 'rgba(11, 15, 25, 0.58)';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(CX, CY, CROP_R, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.restore();
        };

        const setZoom = (nextZ) => {
            const prevZ = zoom;
            zoom = Math.max(1, Math.min(3.2, Number(nextZ) || 1));
            if (prevZ > 0 && zoom !== prevZ) {
                const ratio = zoom / prevZ;
                panX *= ratio;
                panY *= ratio;
            }
            if (zoomInput) zoomInput.value = String(zoom);
            drawPreview();
        };

        const pointers = new Map();
        let lastPinchDist = 0;

        stageEl.addEventListener('pointerdown', (ev) => {
            ev.preventDefault();
            stageEl.setPointerCapture?.(ev.pointerId);
            pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
            if (pointers.size === 2) {
                const pts = Array.from(pointers.values());
                lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            }
        });

        stageEl.addEventListener('pointermove', (ev) => {
            if (!pointers.has(ev.pointerId)) return;
            ev.preventDefault();
            const prev = pointers.get(ev.pointerId);
            const curr = { x: ev.clientX, y: ev.clientY };
            pointers.set(ev.pointerId, curr);

            const rect = stageEl.getBoundingClientRect();
            const ratioPx = rect.width > 0 ? (STAGE_PX / rect.width) : 2;

            if (pointers.size === 1) {
                panX += (curr.x - prev.x) * ratioPx;
                panY += (curr.y - prev.y) * ratioPx;
                drawPreview();
            } else if (pointers.size === 2) {
                const pts = Array.from(pointers.values());
                const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                if (lastPinchDist > 8 && dist > 8) {
                    setZoom(zoom * (dist / lastPinchDist));
                }
                lastPinchDist = dist;
            }
        });

        const releasePointer = (ev) => {
            pointers.delete(ev.pointerId);
            if (pointers.size < 2) lastPinchDist = 0;
        };
        stageEl.addEventListener('pointerup', releasePointer);
        stageEl.addEventListener('pointercancel', releasePointer);

        stageEl.addEventListener('wheel', (ev) => {
            ev.preventDefault();
            const step = ev.deltaY < 0 ? 0.12 : -0.12;
            setZoom(zoom + step);
        }, { passive: false });

        zoomInput?.addEventListener('input', (ev) => setZoom(parseFloat(ev.target.value) || 1));
        modal.querySelector('#btn-avatar-zoom-out')?.addEventListener('click', () => setZoom(zoom - 0.2));
        modal.querySelector('#btn-avatar-zoom-in')?.addEventListener('click', () => setZoom(zoom + 0.2));
        modal.querySelector('#btn-reset-avatar-crop')?.addEventListener('click', () => {
            zoom = 1;
            panX = 0;
            panY = 0;
            if (zoomInput) zoomInput.value = '1';
            drawPreview();
        });

        let cropClassObs = null;
        const finish = (resultDataUrl) => {
            if (settled) return;
            settled = true;
            if (cropClassObs) { cropClassObs.disconnect(); cropClassObs = null; }
            document.removeEventListener('keydown', onKeyDown, true);
            window.removeEventListener('lumen:vault-locked', onVaultLock);
            modal.remove();
            resolve(resultDataUrl);
        };

        const onKeyDown = (ev) => {
            if (ev.key === 'Escape') {
                ev.preventDefault();
                ev.stopPropagation();
                finish(null);
            }
        };
        const onVaultLock = () => finish(null);
        document.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('lumen:vault-locked', onVaultLock);
        cropClassObs = new MutationObserver(() => {
            if (modal.classList.contains('hidden')) finish(null);
        });
        cropClassObs.observe(modal, { attributes: true, attributeFilter: ['class'] });

        let backdropDown = false;
        modal.addEventListener('pointerdown', (ev) => { backdropDown = (ev.target === modal); });
        modal.addEventListener('click', (ev) => {
            if (ev.target === modal && backdropDown) finish(null);
            backdropDown = false;
        });

        modal.querySelector('#btn-cancel-avatar-crop')?.addEventListener('click', () => finish(null));
        modal.querySelector('#btn-save-avatar-crop')?.addEventListener('click', () => {
            try {
                clampPan();
                const effScale = minScale * zoom;
                const drawW = imgW * effScale;
                const drawH = imgH * effScale;
                const imgLeft = CX - (drawW / 2) + panX;
                const imgTop = CY - (drawH / 2) + panY;

                const sx = Math.max(0, ((CX - CROP_R) - imgLeft) / effScale);
                const sy = Math.max(0, ((CY - CROP_R) - imgTop) / effScale);
                const sSize = Math.min(imgW - sx, imgH - sy, CROP_DIAM / effScale);

                const outCanvas = document.createElement('canvas');
                outCanvas.width = 256;
                outCanvas.height = 256;
                const outCtx = outCanvas.getContext('2d');
                if (!outCtx) throw new Error('No se pudo exportar el recorte.');
                outCtx.imageSmoothingEnabled = true;
                outCtx.imageSmoothingQuality = 'high';
                outCtx.drawImage(img, sx, sy, sSize, sSize, 0, 0, 256, 256);

                let out = outCanvas.toDataURL('image/webp', 0.85);
                if (!out.startsWith('data:image/webp')) {
                    out = outCanvas.toDataURL('image/jpeg', 0.85);
                }
                if (out.length > 260000) {
                    out = outCanvas.toDataURL('image/jpeg', 0.72);
                }
                finish(out);
            } catch (err) {
                finish(null);
                reject(err);
            }
        });

        drawPreview();
    };

    img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        reject(new Error('No se pudo leer el archivo de imagen.'));
    };
    img.src = objUrl;
});

const paintAvatarElement = (hostEl, initial, avatarUrl, isTopTrigger = false) => {
    if (!hostEl) return;
    let imgEl = hostEl.querySelector('img.profile-avatar-img');
    const initSpan = isTopTrigger ? document.getElementById('profile-avatar-initial') : null;

    if (avatarUrl) {
        if (initSpan) initSpan.classList.add('hidden');
        if (!isTopTrigger) {
            Array.from(hostEl.childNodes).forEach((n) => {
                if (n.nodeType === 3) n.nodeValue = '';
            });
        }
        if (!imgEl) {
            imgEl = document.createElement('img');
            imgEl.className = 'profile-avatar-img';
            imgEl.alt = 'Foto de perfil';
            hostEl.appendChild(imgEl);
        }
        if (imgEl.getAttribute('src') !== avatarUrl) {
            imgEl.setAttribute('src', avatarUrl);
        }
    } else {
        if (imgEl) imgEl.remove();
        if (initSpan) {
            initSpan.textContent = initial;
            initSpan.classList.remove('hidden');
        } else {
            hostEl.textContent = initial;
        }
    }
};

document.addEventListener('click', (ev) => {
    if (ev.target.closest('#profile-modal-avatar, #btn-avatar-cam-trigger, #btn-change-profile-photo')) {
        ev.preventDefault();
        const fileInp = document.getElementById('profile-photo-input');
        if (fileInp) {
            fileInp.value = '';
            fileInp.click();
        }
    } else if (ev.target.closest('#btn-remove-profile-photo')) {
        ev.preventDefault();
        if (persistProfileAvatarDataUrl(null)) {
            window.showLumenToast?.('Foto de perfil eliminada', 'info');
        }
    }
});

document.getElementById('profile-photo-input')?.addEventListener('change', async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    try {
        const dataUrl = await openProfilePhotoCropModal(file);
        if (!dataUrl) return;
        if (persistProfileAvatarDataUrl(dataUrl)) {
            window.showLumenToast?.('Foto de perfil actualizada', 'success');
        }
    } catch (err) {
        alert(err?.message || 'No se pudo cargar la foto de perfil.');
    }
});

const syncUserUI = () => {
    syncLumenBiometricLabels();
    if (!authData) return;
    const safeFullName = String(authData.name || 'Usuario').trim() || 'Usuario';
    const firstName = safeFullName.split(/\s+/)[0];
    const initial = safeFullName.charAt(0).toUpperCase();
    const avatarUrl = isValidAvatarDataUrl(authData.avatar) ? authData.avatar : '';

    if (document.getElementById('app-title')) document.getElementById('app-title').innerText = 'Lumen';
    paintAvatarElement(document.getElementById('profile-trigger-btn'), initial, avatarUrl, true);
    paintAvatarElement(document.getElementById('profile-modal-avatar'), initial, avatarUrl, false);

    const removePhotoBtn = document.getElementById('btn-remove-profile-photo');
    const changePhotoBtn = document.getElementById('btn-change-profile-photo');
    if (removePhotoBtn) removePhotoBtn.classList.toggle('hidden', !avatarUrl);
    if (changePhotoBtn) changePhotoBtn.textContent = avatarUrl ? 'Cambiar foto' : 'Elegir foto';

    const modalNameEl = document.getElementById('profile-modal-name');
    if (modalNameEl) {
        const safeFirstName = window.escapeHtml ? window.escapeHtml(firstName) : firstName;
        modalNameEl.style.cursor = 'pointer';
        modalNameEl.title = 'Toca para cambiar tu nombre';
        modalNameEl.textContent = `Hola, ${firstName}`;
    }

    const nameInputEl = document.getElementById('profile-display-name-input');
    if (nameInputEl && document.activeElement !== nameInputEl) {
        nameInputEl.value = authData.name || '';
        nameInputEl.style.width = '';
    }

    if (document.getElementById('login-greeting')) document.getElementById('login-greeting').innerText = `Hola de nuevo, ${firstName}`;

    const lockBtn = document.getElementById('btn-lock-app-profile');
    const pinCheck = document.getElementById('profile-enable-pin');
    const pinGroup = document.getElementById('profile-pin-group');
    const disableGroup = document.getElementById('profile-disable-pin-group');
    const modeHint = document.getElementById('profile-pin-mode-hint');
    const newPinLabel = document.getElementById('profile-new-pin-label');
    const confirmPinLabel = document.getElementById('profile-confirm-pin-label');
    const submitBtn = document.getElementById('profile-pin-submit-btn');
    
    // NUEVO: Instancia del switch de auto-desbloqueo
    const autoUnlockCheck = document.getElementById('pin-auto-unlock-toggle');

    document.getElementById('profile-pin-error')?.classList.add('hidden');
    disableGroup?.classList.add('hidden');
    if (document.getElementById('profile-current-pin')) document.getElementById('profile-current-pin').value = '';

    // Cargar preferencia de auto-desbloqueo y biometría
    if (autoUnlockCheck) {
        autoUnlockCheck.checked = localStorage.getItem('lumen_pin_auto_unlock') === 'true';
    }
    const bioProfileCheck = document.getElementById('profile-use-biometric');
    if (bioProfileCheck) {
        bioProfileCheck.checked = !!authData.biometricEnabled;
    }

    const configuredSecretMode = (window.LumenSecurity?.getConfiguredSecretMode?.() || authData.secretMode || 'pin') === 'passphrase'
    ? 'passphrase'
    : 'pin';

const applyProfileSecretModeUI = (mode) => {
    const isPass = mode === 'passphrase';
    const modeInput = document.getElementById('profile-secret-mode');
    if (modeInput) modeInput.value = isPass ? 'passphrase' : 'pin';

    document.querySelectorAll('#profile-secret-mode-segmented .segmented-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.secretMode === (isPass ? 'passphrase' : 'pin'));
    });

    const newInp = document.getElementById('profile-new-pin');
    const confInp = document.getElementById('profile-new-pin-confirm');
    const strengthHint = document.getElementById('profile-secret-strength-hint');
    const autoRow = document.getElementById('pin-auto-unlock-toggle')?.closest('.switch-row');

    const showSecretCheck = document.getElementById('profile-show-secret-toggle');
    const showSecretLabel = document.getElementById('profile-show-secret-label');
    if (showSecretCheck) showSecretCheck.checked = false;
    if (showSecretLabel) showSecretLabel.textContent = isPass ? 'Mostrar contraseña' : 'Mostrar PIN';

    [newInp, confInp].forEach((inp) => {
        if (!inp) return;
        inp.type = 'password';
        inp.inputMode = isPass ? 'text' : 'numeric';
        inp.maxLength = isPass ? 64 : 6;
        inp.placeholder = isPass ? 'Mín. 8 car.' : '••••';
    });

    if (strengthHint) {
        const bioInline = getLumenBiometricUI().inlineLabel;
        strengthHint.textContent = isPass
            ? 'Mínimo 8 caracteres (letras y números). Máxima resistencia frente a extracción física offline.'
            : `Acceso rápido diario (4-6 dígitos). Recomendado junto con ${bioInline}.`;
    }
    if (autoRow) {
        autoRow.classList.toggle('hidden', isPass);
    }

    if (authData.pinEnabled) {
        if (newPinLabel) newPinLabel.innerText = isPass ? 'Nueva Clave Maestra (opc.)' : 'Cambiar PIN (opcional)';
        if (confirmPinLabel) confirmPinLabel.innerText = isPass ? 'Confirmar Clave Maestra' : 'Confirmar nuevo PIN';
        if (submitBtn) submitBtn.innerText = 'Actualizar Seguridad';
    } else {
        if (newPinLabel) newPinLabel.innerText = isPass ? 'Clave Maestra (8+ car.)' : 'Crear PIN (4-6 dígitos)';
        if (confirmPinLabel) confirmPinLabel.innerText = isPass ? 'Confirmar Clave' : 'Confirmar PIN';
        if (submitBtn) submitBtn.innerText = isPass ? 'Guardar y Activar Clave' : 'Guardar y Activar PIN';
    }
};

const segWrap = document.getElementById('profile-secret-mode-segmented');
if (segWrap && !segWrap.dataset.boundSecretMode) {
    segWrap.dataset.boundSecretMode = '1';
    segWrap.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-secret-mode]');
        if (!btn) return;
        applyProfileSecretModeUI(btn.dataset.secretMode);
        ['profile-new-pin', 'profile-new-pin-confirm'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        document.getElementById('profile-pin-error')?.classList.add('hidden');
    });
}

const showSecretToggle = document.getElementById('profile-show-secret-toggle');
if (showSecretToggle && !showSecretToggle.dataset.boundShowSecret) {
    showSecretToggle.dataset.boundShowSecret = '1';
    showSecretToggle.addEventListener('change', (ev) => {
        const nextType = ev.target.checked ? 'text' : 'password';
        ['profile-new-pin', 'profile-new-pin-confirm'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.type = nextType;
        });
    });
}

// Sincroniza también la pantalla de login y el campo de desactivación según el modo activo
const loginPinInp = document.getElementById('login-pin');
const loginSubEl = document.getElementById('login-subtitle');
const forgotBtnEl = document.getElementById('btn-forgot-pin');
const curPinInp = document.getElementById('profile-current-pin');
const isPassActive = configuredSecretMode === 'passphrase';

if (loginPinInp) {
    loginPinInp.inputMode = isPassActive ? 'text' : 'numeric';
    loginPinInp.maxLength = isPassActive ? 64 : 6;
    loginPinInp.placeholder = isPassActive ? 'Contraseña maestra' : '••••';
    loginPinInp.style.letterSpacing = isPassActive ? '1px' : '8px';
    loginPinInp.style.fontSize = isPassActive ? '16px' : '22px';
}
if (loginSubEl) {
    loginSubEl.textContent = isPassActive
        ? 'Ingresa tu contraseña maestra para desbloquear tus finanzas'
        : 'Ingresa tu PIN para desbloquear tus finanzas';
}
if (forgotBtnEl) {
    forgotBtnEl.textContent = isPassActive ? '¿Olvidaste tu contraseña?' : '¿Olvidaste tu PIN?';
}
if (curPinInp) {
    curPinInp.inputMode = isPassActive ? 'text' : 'numeric';
    curPinInp.maxLength = isPassActive ? 64 : 6;
    curPinInp.placeholder = isPassActive ? 'Contraseña actual' : '••••';
}

if (authData.pinEnabled) {
    lockBtn?.classList.remove('hidden');
    if (pinCheck) pinCheck.checked = true;
    pinGroup?.classList.remove('hidden');
    modeHint?.classList.remove('hidden');
} else {
    lockBtn?.classList.add('hidden');
    if (pinCheck) pinCheck.checked = false;
    pinGroup?.classList.add('hidden');
    modeHint?.classList.add('hidden');
}
applyProfileSecretModeUI(configuredSecretMode);

const secView = document.getElementById('profile-security-view');
if (secView) {
    let vaultBadge = document.getElementById('lumen-vault-status-badge');
    if (!vaultBadge) {
        vaultBadge = document.createElement('div');
        vaultBadge.id = 'lumen-vault-status-badge';
        const anchor = document.getElementById('profile-pin-form') || secView.firstElementChild;
        if (anchor && anchor.parentNode) {
            anchor.parentNode.insertBefore(vaultBadge, anchor);
        }
    }
    const isVaultActive = !!(authData.pinEnabled && localStorage.getItem('lumen_vault_v1'));
    vaultBadge.style.cssText = '';
    vaultBadge.className = isVaultActive ? 'pe-callout is-good' : 'pe-callout is-warn';
    vaultBadge.innerHTML = isVaultActive
        ? `<span style="color:var(--sem-income); display:inline-flex; flex-shrink:0; margin-top:1px;">${typeof renderIcon === 'function' ? renderIcon('shield', 16) : ''}</span>
           <div style="min-width:0;">
               <strong style="display:block; color:var(--sem-income); font-size:0.7812rem; margin-bottom:2px;">Protección cifrada activa (${isPassActive ? 'Clave Maestra' : 'PIN'})</strong>
               <small style="display:block; color:var(--text-muted); font-size:0.6875rem; line-height:1.38;">Tus cuentas, movimientos, nómina, CDTs y archivo histórico están cifrados en tu teléfono.</small>
           </div>`
        : (authData.pinEnabled
            ? `<span style="color:var(--sem-alert); display:inline-flex; flex-shrink:0; margin-top:1px;">${typeof renderIcon === 'function' ? renderIcon('lock', 16) : ''}</span>
               <div style="min-width:0;">
                   <strong style="display:block; color:var(--sem-alert); font-size:0.7812rem; margin-bottom:2px;">Bloqueo con PIN activo</strong>
                   <small style="display:block; color:var(--text-muted); font-size:0.6875rem; line-height:1.38;">El acceso está protegido. El cifrado completo se activa automáticamente en la app instalada.</small>
               </div>`
            : `<span style="color:var(--sem-alert); display:inline-flex; flex-shrink:0; margin-top:1px;">${typeof renderIcon === 'function' ? renderIcon('lock', 16) : ''}</span>
               <div style="min-width:0;">
                   <strong style="display:block; color:var(--text-main); font-size:0.7812rem; margin-bottom:2px;">Sin PIN de acceso activo</strong>
                   <small style="display:block; color:var(--text-muted); font-size:0.6875rem; line-height:1.38;">Activa un PIN o una Clave Maestra abajo para bloquear el acceso y cifrar tus datos en el teléfono.</small>
               </div>`);
}

    if (financeData.isDemoMode) {
        let demoBanner = document.getElementById('demo-mode-profile-banner');
        if (!demoBanner) {
            const wrap = document.getElementById('profile-main-view');
            demoBanner = document.createElement('div');
            demoBanner.id = 'demo-mode-profile-banner';
            demoBanner.style.cssText = 'background:rgba(59, 130, 246, 0.1); border:1px dashed #3b82f6; border-radius:12px; padding:14px; margin-bottom:14px; text-align:center;';
            demoBanner.innerHTML = `
                <strong style="color:#3b82f6; font-size:0.8438rem; display:block; margin-bottom:6px;">Modo Demostración Activo</strong>
                <small style="color:var(--text-muted); font-size:0.7188rem; display:block; margin-bottom:12px;">Estás viendo datos de prueba.</small>
                <button type="button" id="btn-clear-demo" class="btn btn-primary" style="width:100%; font-size:0.8125rem; background:#ef4444; border-color:#ef4444;">Limpiar datos y Empezar</button>
            `;
            wrap?.insertBefore(demoBanner, wrap.firstChild);
            
            document.getElementById('btn-clear-demo')?.addEventListener('click', () => {
                window.openBentoConfirmModal({
                    title: 'Limpiar datos de prueba',
                    subtitle: 'Modo Demostración Activo',
                    message: 'Se eliminarán los movimientos, cuentas y presupuestos de ejemplo para que inicies tu cuenta real en limpio.',
                    confirmText: 'Limpiar y empezar',
                    cancelText: 'Cancelar',
                    danger: true,
                    onConfirm: () => {
                        localStorage.removeItem('myFinancesRecapDismissedMonth');
                        localStorage.removeItem('myFinancesAutoRecapSeenMonth');
                        clearDemoDataAndStart();
                        document.getElementById('demo-mode-profile-banner')?.remove();
                        document.getElementById('profile-modal')?.classList.add('hidden');
                        renderAccountSelects();
                        renderCategoryOptions('expense');
                        syncUserUI();
                        updateDashboard();
                    }
                });
            });
        }
    }
};

const presentRecoveryCodeModal = (code) => {
    if (!code) return;
    lastGeneratedRecoveryCode = String(code);
    const recModal = document.getElementById('recovery-success-modal');
    const codeDisplay = document.getElementById('recovery-code-display');
    if (recModal && codeDisplay) {
        codeDisplay.textContent = lastGeneratedRecoveryCode;
        recModal.classList.remove('hidden');
    }
};
window.presentRecoveryCodeModal = presentRecoveryCodeModal;

const unlockAppSuccess = (migratedRecoveryCode = null) => {
    document.getElementById('login-error')?.classList.add('hidden');
    document.body.classList.remove('app-locked');
    document.getElementById('auth-overlay')?.classList.add('hidden');
    const pinInp = document.getElementById('login-pin');
    if (pinInp) pinInp.value = '';

    if (typeof window.applyMotionPreferencesUI === 'function') window.applyMotionPreferencesUI();
    else if (financeData?.preferences?.disableAnimations) document.body.classList.add('no-animations');
    if (typeof applyThemeUI === 'function') applyThemeUI(localStorage.getItem('myFinancesTheme') || 'lumen');
    const alreadyHydratedByVault = Boolean(window._lumenHydratedByVault);
    window._lumenHydratedByVault = false;
    if (!alreadyHydratedByVault) {
        if (typeof syncCycleStartDayUI === 'function') syncCycleStartDayUI();
        if (typeof updateCycleRangeBadge === 'function') updateCycleRangeBadge();
        if (typeof updateTrashBadge === 'function') updateTrashBadge();
        if (typeof window._hydrateBootDataViews === 'function') window._hydrateBootDataViews();
        if (typeof goToday === 'function') goToday();
        else if (typeof updateDashboard === 'function') updateDashboard();
    }

    if (migratedRecoveryCode) {
        presentRecoveryCodeModal(migratedRecoveryCode);
    } else {
        if (typeof checkWhatsNewBanner === 'function') checkWhatsNewBanner();
        if (typeof checkAutoMonthlyWelcomeRecap === 'function') setTimeout(checkAutoMonthlyWelcomeRecap, 350);
    }
};

const showLoginLockoutOrError = (res) => {
    const errEl = document.getElementById('login-error');
    const card = document.getElementById('auth-card');
    if (errEl) {
        errEl.textContent = res?.envError || (res?.locked
            ? `Demasiados intentos. Espera ${res.remainingSec} s antes de volver a intentar.`
            : 'PIN incorrecto. Inténtalo de nuevo.');
        errEl.classList.remove('hidden');
    }
    card?.classList.remove('shake');
    void card?.offsetWidth;
    card?.classList.add('shake');
    const pinInp = document.getElementById('login-pin');
    if (pinInp) pinInp.value = '';
};

const triggerBiometricUnlock = async () => {
    if (!authData || !authData.biometricEnabled) return;
    const res = await verifyBiometricCredential();
    if (res.ok) {
        unlockAppSuccess();
    } else if (res.reason === 'vault_needs_pin') {
        const errEl = document.getElementById('login-error');
        if (errEl) {
            errEl.textContent = 'Ingresa tu PIN una vez para sincronizar el cifrado biométrico.';
            errEl.classList.remove('hidden');
        }
    } else if (res.locked) {
        showLoginLockoutOrError(res);
    }
};

const initAuthUI = async (forceLock = false) => {
    forceCloseAllModals();
    if (forceLock && window.LumenSecurity?.lockVaultSession) {
        window.LumenSecurity.lockVaultSession();
    }
    const overlay = document.getElementById('auth-overlay');
    const welcomeView = document.getElementById('welcome-view');
    const loginView = document.getElementById('login-view');
    if (!overlay) return;

    if (!authData) {
        document.body.classList.add('app-locked');
        overlay.classList.remove('hidden');
        welcomeView?.classList.remove('hidden');
        document.getElementById('welcome-step-1')?.classList.remove('hidden');
        document.getElementById('welcome-step-2')?.classList.add('hidden');
        loginView?.classList.add('hidden');
    } else if (authData.pinEnabled || forceLock) {
        document.body.classList.add('app-locked');
        syncUserUI();
        overlay.classList.remove('hidden');
        welcomeView?.classList.add('hidden');
        document.getElementById('recovery-view')?.classList.add('hidden');
        loginView?.classList.remove('hidden');

        const bioLoginBtn = document.getElementById('btn-login-biometric');
        if (bioLoginBtn) {
            bioLoginBtn.classList.toggle('hidden', !authData.biometricEnabled);
        }

        const pinInput = document.getElementById('login-pin');
        if (pinInput) pinInput.value = '';
    } else {
        document.body.classList.remove('app-locked');
        syncUserUI();
        overlay.classList.add('hidden');
        if (typeof checkWhatsNewBanner === 'function') checkWhatsNewBanner();
    }

    // [LUMEN-SPLASH-VUELO-START]
    const splashEl = document.getElementById('lumen-splash-screen');
    if (splashEl && !splashEl.dataset.dismissed) {
        splashEl.dataset.dismissed = '1';
        const prefersReduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
        const skipAnim = Boolean(
            forceLock ||
            globalThis.LUMEN_IS_PC_CLIENT ||
            prefersReduced ||
            document.body.classList.contains('no-animations')
        );

        if (skipAnim) {
            splashEl.remove();
        } else {
            splashEl.style.overflow = 'hidden';
            // Ritmo 0.35x para dibujo caligrafico fluido; vuelo desacoplado en ms reales
            const DRAW_SPEED = 0.35;
            const DRAW_HOLD_BASE_MS = 965;
            const DRAW_HOLD_REAL_MS = DRAW_HOLD_BASE_MS / DRAW_SPEED;
            const DIRECT_HOME_MODE = 'fly';
            const SVG_NS = 'http://www.w3.org/2000/svg';

            const clamp01 = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
            const segProgress = (t, a, b) => clamp01((t - a) / Math.max(0.0001, b - a));
            const smoothStep = (x) => x * x * (3 - 2 * x);

            const createBezier = (x1, y1, x2, y2) => {
                const cx = 3 * x1;
                const bx = 3 * (x2 - x1) - cx;
                const ax = 1 - cx - bx;
                const cy = 3 * y1;
                const by = 3 * (y2 - y1) - cy;
                const ay = 1 - cy - by;
                const sampleX = (t) => ((ax * t + bx) * t + cx) * t;
                const sampleY = (t) => ((ay * t + by) * t + cy) * t;
                const sampleDX = (t) => (3 * ax * t + 2 * bx) * t + cx;
                return (x) => {
                    if (x <= 0) return 0;
                    if (x >= 1) return 1;
                    let t = x;
                    for (let i = 0; i < 6; i++) {
                        const dx = sampleX(t) - x;
                        if (Math.abs(dx) < 1e-6) return sampleY(t);
                        const d = sampleDX(t);
                        if (Math.abs(d) < 1e-6) break;
                        t -= dx / d;
                    }
                    let lo = 0;
                    let hi = 1;
                    t = x;
                    for (let i = 0; i < 10; i++) {
                        const sx = sampleX(t);
                        if (Math.abs(sx - x) < 1e-6) break;
                        if (sx < x) lo = t;
                        else hi = t;
                        t = 0.5 * (lo + hi);
                    }
                    return sampleY(t);
                };
            };

            const easeEditorial = createBezier(0.22, 1, 0.36, 1);
            const easeIsoDraw = createBezier(0.35, 0, 0.25, 1);
            const easeCarriage = createBezier(0.33, 0.02, 0.24, 1);
            const easeWordFlow = createBezier(0.32, 0.02, 0.24, 1);
            const easeSharedFlight = createBezier(0.4, 0, 0.2, 1);
            const easeOutQuad = (x) => 1 - (1 - x) * (1 - x);
            // Curva de plumilla sin frenazo intermedio (velocidad continua entre 0.70x y 1.30x)
            const easeNib = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x - (0.30 / (2 * Math.PI)) * Math.sin(2 * Math.PI * x));

            if (document.fonts?.ready) {
                await Promise.race([
                    document.fonts.ready.catch(() => {}),
                    new Promise((r) => setTimeout(r, 120))
                ]);
            }
            await new Promise((r) => requestAnimationFrame(r));

            const bgEl = splashEl.querySelector('.lumen-splash-bg');
            const lockupEl = splashEl.querySelector('.lumen-splash-lockup');
            const isotipoEl = splashEl.querySelector('#lumen-splash-isotipo');
            const isoPathEl = splashEl.querySelector('#lumen-splash-path');
            const wordSvgEl = splashEl.querySelector('#lumen-splash-word-svg');
            const footerEl = splashEl.querySelector('.lumen-splash-footer');

            // 1. Medir longitud real del isotipo L-loop con entrada progresiva de punta redonda
            let isoLen = 256.4;
            try {
                const rawLen = isoPathEl?.getTotalLength?.();
                if (Number.isFinite(rawLen) && rawLen > 20) isoLen = rawLen;
            } catch (_) {}
            const isoSpan = isoLen + 5.2;
            if (isoPathEl) {
                isoPathEl.setAttribute('stroke-dasharray', `${isoLen.toFixed(2)} ${(isoLen + 36).toFixed(2)}`);
                isoPathEl.setAttribute('stroke-dashoffset', isoSpan.toFixed(2));
                isoPathEl.style.opacity = '0';
            }

            // 2. Mascara caligrafica multi-trazo sin retrocesos sobre Montserrat 800 real
            const WORD = 'Lumen';
            const FONT_SIZE = 30.67;
            const TRACKING = -0.8;
            const SVG_H = 40;

            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const fontSpec = `800 ${FONT_SIZE}px Montserrat, system-ui, -apple-system, sans-serif`;
            if (ctx) ctx.font = fontSpec;

            let asc = FONT_SIZE * 0.71;
            let desc = FONT_SIZE * 0.04;
            if (ctx) {
                const mAll = ctx.measureText(WORD);
                if (mAll.actualBoundingBoxAscent > 0) asc = mAll.actualBoundingBoxAscent;
                if (mAll.actualBoundingBoxDescent >= 0) desc = mAll.actualBoundingBoxDescent;
            }
            let baselineY = (SVG_H + asc - desc) / 2;
            try {
                const probeWrap = document.createElement('span');
                probeWrap.style.cssText = `position:fixed;left:-9999px;top:0;visibility:hidden;pointer-events:none;font:800 ${FONT_SIZE}px/1 Montserrat,system-ui,-apple-system,sans-serif;letter-spacing:${TRACKING}px;white-space:nowrap;`;
                probeWrap.textContent = WORD;
                const probeBase = document.createElement('span');
                probeBase.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;';
                probeWrap.appendChild(probeBase);
                splashEl.appendChild(probeWrap);
                const wRect = probeWrap.getBoundingClientRect();
                const bRect = probeBase.getBoundingClientRect();
                probeWrap.remove();
                if (wRect.height > 8) {
                    baselineY = SVG_H * 0.5 + (bRect.top - (wRect.top + wRect.height * 0.5));
                }
            } catch (_) {}

            const fallbackBoxes = [];
            for (let i = 0; i < WORD.length; i++) {
                const prevW = ctx ? ctx.measureText(WORD.slice(0, i)).width : i * 21;
                const currW = ctx ? ctx.measureText(WORD.slice(0, i + 1)).width : (i + 1) * 21;
                const x = i === 0 ? 0 : prevW + i * TRACKING;
                const w = Math.max(8, currW - prevW);
                fallbackBoxes.push({ x, w });
            }
            let svgW = Math.ceil(
                fallbackBoxes[fallbackBoxes.length - 1].x +
                fallbackBoxes[fallbackBoxes.length - 1].w
            );

            const subStrokes = [];
            const charSettlements = [];

            if (wordSvgEl) {
                while (wordSvgEl.firstChild) wordSvgEl.removeChild(wordSvgEl.firstChild);

                const defs = document.createElementNS(SVG_NS, 'defs');
                const mask = document.createElementNS(SVG_NS, 'mask');
                mask.setAttribute('id', 'lumenSpWriteMask');
                mask.setAttribute('maskUnits', 'userSpaceOnUse');
                mask.setAttribute('maskContentUnits', 'userSpaceOnUse');

                const gText = document.createElementNS(SVG_NS, 'g');
                gText.setAttribute('mask', 'url(#lumenSpWriteMask)');

                const textEl = document.createElementNS(SVG_NS, 'text');
                textEl.setAttribute('x', '0');
                textEl.setAttribute('y', baselineY.toFixed(2));
                textEl.setAttribute('fill', 'var(--text-main, var(--sp-word))');
                textEl.setAttribute('font-family', 'Montserrat, system-ui, -apple-system, sans-serif');
                textEl.setAttribute('font-weight', '800');
                textEl.setAttribute('font-size', String(FONT_SIZE));
                textEl.setAttribute('letter-spacing', String(TRACKING));
                textEl.style.letterSpacing = `${TRACKING}px`;
                textEl.textContent = WORD;

                gText.appendChild(textEl);
                wordSvgEl.appendChild(defs);
                wordSvgEl.appendChild(gText);

                const boxes = fallbackBoxes.map((b) => ({ x: b.x, w: b.w }));
                try {
                    const compLen = textEl.getComputedTextLength?.();
                    if (Number.isFinite(compLen) && compLen > 40) {
                        svgW = Math.ceil(compLen);
                    }
                    for (let i = 0; i < WORD.length; i++) {
                        const ext = textEl.getExtentOfChar(i);
                        if (ext && ext.width > 4) {
                            boxes[i] = { x: ext.x, w: ext.width };
                        }
                    }
                } catch (_) {}

                wordSvgEl.setAttribute('width', String(svgW));
                wordSvgEl.setAttribute('height', String(SVG_H));
                wordSvgEl.setAttribute('viewBox', `0 0 ${svgW} ${SVG_H}`);
                mask.setAttribute('x', '-6');
                mask.setAttribute('y', '-4');
                mask.setAttribute('width', String(svgW + 12));
                mask.setAttribute('height', String(SVG_H + 8));

                const capTop = baselineY - FONT_SIZE * 0.715;
                const xTop = baselineY - FONT_SIZE * 0.53;
                const base = baselineY;
                const midY = xTop + (base - xTop) * 0.47;

                // Sub-trazos siempre hacia adelante (cero retrocesos sobre tinta ya revelada)
                const buildCharStrokes = (idx, gx, gw) => {
                    if (idx === 0) {
                        // L: bajada vertical + curva suave en esquina + pie horizontal
                        return [{
                            coreW: 9.8,
                            d: `M ${(gx + gw * 0.24).toFixed(2)} ${(capTop - 2.4).toFixed(2)} L ${(gx + gw * 0.24).toFixed(2)} ${(base - 4.2).toFixed(2)} Q ${(gx + gw * 0.24).toFixed(2)} ${(base - 2.4).toFixed(2)} ${(gx + gw * 0.38).toFixed(2)} ${(base - 2.4).toFixed(2)} L ${(gx + gw + 2.2).toFixed(2)} ${(base - 2.4).toFixed(2)}`
                        }];
                    }
                    if (idx === 1) {
                        // u: (1) asta izq. + curva inferior | (2) asta der. limpia de arriba abajo
                        return [
                            {
                                coreW: 8.8,
                                d: `M ${(gx + gw * 0.21).toFixed(2)} ${(xTop - 2.2).toFixed(2)} L ${(gx + gw * 0.21).toFixed(2)} ${(base - 5.8).toFixed(2)} C ${(gx + gw * 0.21).toFixed(2)} ${(base + 1.2).toFixed(2)} ${(gx + gw * 0.68).toFixed(2)} ${(base + 1.2).toFixed(2)} ${(gx + gw * 0.75).toFixed(2)} ${(base - 4.8).toFixed(2)}`
                            },
                            {
                                coreW: 9.0,
                                d: `M ${(gx + gw * 0.79).toFixed(2)} ${(xTop - 2.2).toFixed(2)} L ${(gx + gw * 0.79).toFixed(2)} ${(base + 2.0).toFixed(2)}`
                            }
                        ];
                    }
                    if (idx === 2) {
                        // m: (1) baston izq. | (2) primer hombro + pata central | (3) segundo hombro + pata der.
                        return [
                            {
                                coreW: 8.4,
                                d: `M ${(gx + gw * 0.135).toFixed(2)} ${(xTop - 2.2).toFixed(2)} L ${(gx + gw * 0.135).toFixed(2)} ${(base + 2.0).toFixed(2)}`
                            },
                            {
                                coreW: 8.6,
                                d: `M ${(gx + gw * 0.16).toFixed(2)} ${(xTop + 4.8).toFixed(2)} C ${(gx + gw * 0.21).toFixed(2)} ${(xTop - 2.1).toFixed(2)} ${(gx + gw * 0.48).toFixed(2)} ${(xTop - 2.1).toFixed(2)} ${(gx + gw * 0.50).toFixed(2)} ${(xTop + 5.0).toFixed(2)} L ${(gx + gw * 0.50).toFixed(2)} ${(base + 2.0).toFixed(2)}`
                            },
                            {
                                coreW: 8.8,
                                d: `M ${(gx + gw * 0.53).toFixed(2)} ${(xTop + 4.8).toFixed(2)} C ${(gx + gw * 0.58).toFixed(2)} ${(xTop - 2.1).toFixed(2)} ${(gx + gw * 0.85).toFixed(2)} ${(xTop - 2.1).toFixed(2)} ${(gx + gw * 0.865).toFixed(2)} ${(xTop + 5.0).toFixed(2)} L ${(gx + gw * 0.865).toFixed(2)} ${(base + 2.0).toFixed(2)}`
                            }
                        ];
                    }
                    if (idx === 3) {
                        // e: (1) barra fina sin invadir ojos | (2) envolvente C continua
                        return [
                            {
                                coreW: 6.4,
                                overlapNext: 0.42,
                                d: `M ${(gx + gw * 0.17).toFixed(2)} ${midY.toFixed(2)} L ${(gx + gw * 0.87).toFixed(2)} ${midY.toFixed(2)}`
                            },
                            {
                                coreW: 8.8,
                                d: `M ${(gx + gw * 0.87).toFixed(2)} ${(midY - 0.3).toFixed(2)} C ${(gx + gw * 0.88).toFixed(2)} ${(xTop - 1.7).toFixed(2)} ${(gx + gw * 0.15).toFixed(2)} ${(xTop - 1.7).toFixed(2)} ${(gx + gw * 0.15).toFixed(2)} ${(midY + 0.4).toFixed(2)} C ${(gx + gw * 0.15).toFixed(2)} ${(base + 2.0).toFixed(2)} ${(gx + gw * 0.72).toFixed(2)} ${(base + 1.8).toFixed(2)} ${(gx + gw * 0.90).toFixed(2)} ${(base - 3.6).toFixed(2)}`
                            }
                        ];
                    }
                    // n: (1) baston izq. | (2) hombro + pata der.
                    return [
                        {
                            coreW: 8.8,
                            d: `M ${(gx + gw * 0.21).toFixed(2)} ${(xTop - 2.2).toFixed(2)} L ${(gx + gw * 0.21).toFixed(2)} ${(base + 2.0).toFixed(2)}`
                        },
                        {
                            coreW: 9.0,
                            d: `M ${(gx + gw * 0.24).toFixed(2)} ${(xTop + 4.8).toFixed(2)} C ${(gx + gw * 0.31).toFixed(2)} ${(xTop - 2.1).toFixed(2)} ${(gx + gw * 0.76).toFixed(2)} ${(xTop - 2.1).toFixed(2)} ${(gx + gw * 0.79).toFixed(2)} ${(xTop + 5.2).toFixed(2)} L ${(gx + gw * 0.79).toFixed(2)} ${(base + 2.0).toFixed(2)}`
                        }
                    ];
                };

                for (let i = 0; i < WORD.length; i++) {
                    const clipX = i === 0 ? -6 : (boxes[i - 1].x + boxes[i - 1].w + boxes[i].x) * 0.5;
                    const clipR = i === WORD.length - 1 ? svgW + 6 : (boxes[i].x + boxes[i].w + boxes[i + 1].x) * 0.5;
                    const clipW = Math.max(4, clipR - clipX);

                    const cp = document.createElementNS(SVG_NS, 'clipPath');
                    cp.setAttribute('id', `lumenSpClip${i}`);
                    const cpRect = document.createElementNS(SVG_NS, 'rect');
                    cpRect.setAttribute('x', clipX.toFixed(2));
                    cpRect.setAttribute('y', '-4');
                    cpRect.setAttribute('width', clipW.toFixed(2));
                    cpRect.setAttribute('height', String(SVG_H + 8));
                    cp.appendChild(cpRect);
                    defs.appendChild(cp);

                    const gChar = document.createElementNS(SVG_NS, 'g');
                    gChar.setAttribute('clip-path', `url(#lumenSpClip${i})`);

                    const strokeDefs = buildCharStrokes(i, boxes[i].x, boxes[i].w);
                    for (let sIdx = 0; sIdx < strokeDefs.length; sIdx++) {
                        const sd = strokeDefs[sIdx];
                        const haloW = sd.coreW + 3.0;

                        const haloEl = document.createElementNS(SVG_NS, 'path');
                        haloEl.setAttribute('d', sd.d);
                        haloEl.setAttribute('fill', 'none');
                        haloEl.setAttribute('stroke', '#ffffff');
                        haloEl.setAttribute('stroke-width', haloW.toFixed(2));
                        haloEl.setAttribute('stroke-linecap', 'round');
                        haloEl.setAttribute('stroke-linejoin', 'round');
                        haloEl.style.opacity = '0';

                        const coreEl = document.createElementNS(SVG_NS, 'path');
                        coreEl.setAttribute('d', sd.d);
                        coreEl.setAttribute('fill', 'none');
                        coreEl.setAttribute('stroke', '#ffffff');
                        coreEl.setAttribute('stroke-width', sd.coreW.toFixed(2));
                        coreEl.setAttribute('stroke-linecap', 'round');
                        coreEl.setAttribute('stroke-linejoin', 'round');
                        coreEl.style.opacity = '0';

                        gChar.appendChild(haloEl);
                        gChar.appendChild(coreEl);

                        subStrokes.push({
                            charIdx: i,
                            coreEl,
                            haloEl,
                            coreW: sd.coreW,
                            haloW,
                            overlapNext: sd.overlapNext || 0,
                            len: 28,
                            coreSpan: 33,
                            haloSpan: 35,
                            rawStart: 0,
                            rawEnd: 1,
                            uStart: 0,
                            uEnd: 1
                        });
                    }

                    const fullRect = document.createElementNS(SVG_NS, 'rect');
                    fullRect.setAttribute('x', clipX.toFixed(2));
                    fullRect.setAttribute('y', '-4');
                    fullRect.setAttribute('width', clipW.toFixed(2));
                    fullRect.setAttribute('height', String(SVG_H + 8));
                    fullRect.setAttribute('fill', '#ffffff');
                    fullRect.setAttribute('opacity', '0');
                    gChar.appendChild(fullRect);
                    mask.appendChild(gChar);

                    charSettlements.push({ rectEl: fullRect, uSettleStart: 0.8, uSettleEnd: 1 });
                }

                defs.appendChild(mask);

                // Medir longitudes reales y armar cronograma continuo proporcional al recorrido
                for (let k = 0; k < subStrokes.length; k++) {
                    const st = subStrokes[k];
                    try {
                        const l = st.coreEl.getTotalLength();
                        if (Number.isFinite(l) && l > 5) st.len = l;
                    } catch (_) {}
                    st.coreSpan = st.len + st.coreW * 0.55;
                    st.haloSpan = st.len + st.haloW * 0.55;
                    const coreGap = st.len + st.coreW * 2 + 12;
                    const haloGap = st.len + st.haloW * 2 + 12;
                    st.coreEl.setAttribute('stroke-dasharray', `${st.len.toFixed(2)} ${coreGap.toFixed(2)}`);
                    st.coreEl.setAttribute('stroke-dashoffset', st.coreSpan.toFixed(2));
                    st.haloEl.setAttribute('stroke-dasharray', `${st.len.toFixed(2)} ${haloGap.toFixed(2)}`);
                    st.haloEl.setAttribute('stroke-dashoffset', st.haloSpan.toFixed(2));

                    const weight = Math.pow(Math.max(11, st.len), 0.76);
                    if (k === 0) {
                        st.rawStart = 0;
                        st.rawEnd = weight;
                    } else {
                        const prev = subStrokes[k - 1];
                        const prevDur = prev.rawEnd - prev.rawStart;
                        const sameChar = st.charIdx === prev.charIdx;
                        const ov = prev.overlapNext || (sameChar ? 0.36 : 0.26);
                        st.rawStart = Math.max(prev.rawStart + prevDur * 0.22, prev.rawEnd - prevDur * ov);
                        st.rawEnd = st.rawStart + weight;
                    }
                }

                const totalRaw = subStrokes.reduce((mx, s) => (s.rawEnd > mx ? s.rawEnd : mx), 1);
                for (let k = 0; k < subStrokes.length; k++) {
                    const st = subStrokes[k];
                    st.uStart = st.rawStart / totalRaw;
                    st.uEnd = st.rawEnd / totalRaw;
                    const chSet = charSettlements[st.charIdx];
                    if (chSet) {
                        chSet.uSettleStart = st.uStart + (st.uEnd - st.uStart) * 0.64;
                        chSet.uSettleEnd = st.uEnd;
                    }
                }
            }

            // 3. Acompanamiento continuo Centro -> Izquierda del bloque a medida que nace la palabra
            const lockupW = lockupEl?.offsetWidth || (40 + 12 + svgW);
            const iconW = isotipoEl?.getBoundingClientRect?.().width || 40;
            const iconCenterOffset = Math.max(0, (lockupW - iconW) * 0.5);
            if (isotipoEl) isotipoEl.style.transform = 'translate3d(0px, 0, 0)';
            if (lockupEl) {
                lockupEl.style.transform = `translate3d(${iconCenterOffset.toFixed(2)}px, 0, 0) scale(1)`;
            }

            // 4. Medicion sub-pixel del destino (.auth-top-logo o header .top-bar-brand)
            let targetEl = null;
            let prevTargetVis = '';
            let flightVec = null;
            let flightDurationRealMs = 520;

            const prepareFlightTarget = () => {
                if (flightVec) return;
                splashEl.classList.add('is-flying');
                if (isotipoEl) isotipoEl.style.transform = 'translate3d(0px, 0, 0)';
                if (lockupEl) lockupEl.style.transform = 'translate3d(0px, 0, 0) scale(1)';
                if (wordSvgEl) {
                    wordSvgEl.style.opacity = '1';
                    for (let c = 0; c < charSettlements.length; c++) {
                        charSettlements[c].rectEl.setAttribute('opacity', '1');
                    }
                }
                if (footerEl) footerEl.style.opacity = '0';

                const isAuthOpen = Boolean(overlay && !overlay.classList.contains('hidden'));
                if (!isAuthOpen && DIRECT_HOME_MODE === 'fade') {
                    flightDurationRealMs = 360;
                    flightVec = { dx: 0, dy: 0, scale: 1.012, wordDx: 0, wordDy: 0, fadeOnly: true, isAuthOpen: false };
                    return;
                }

                targetEl = isAuthOpen
                    ? overlay.querySelector('.auth-top-logo')
                    : (
                        document.querySelector('header .top-bar-brand') ||
                        document.querySelector('header .lumen-brand-lockup') ||
                        document.getElementById('app-title')?.parentElement ||
                        null
                    );

                const targetSvg = targetEl?.querySelector?.('svg') || null;
                const targetWord = targetEl?.querySelector?.('#app-title, h1, span, strong') || null;

                const lockRect = lockupEl?.getBoundingClientRect?.();
                const sIso = isotipoEl?.getBoundingClientRect?.();
                const sWord = wordSvgEl?.getBoundingClientRect?.();
                const tIso = targetSvg?.getBoundingClientRect?.();
                const tWord = targetWord?.getBoundingClientRect?.();

                if (
                    targetEl && lockRect && sIso && tIso &&
                    lockRect.width > 0 && sIso.height > 0 && tIso.height > 0
                ) {
                    const ox = lockRect.left + lockRect.width * 0.5;
                    const oy = lockRect.top + lockRect.height * 0.5;
                    const sIsoCx = sIso.left + sIso.width * 0.5;
                    const sIsoCy = sIso.top + sIso.height * 0.5;
                    const tIsoCx = tIso.left + tIso.width * 0.5;
                    const tIsoCy = tIso.top + tIso.height * 0.5;

                    const scale = Math.min(1.05, Math.max(0.42, tIso.height / sIso.height));
                    const dx = tIsoCx - ox - scale * (sIsoCx - ox);
                    const dy = tIsoCy - oy - scale * (sIsoCy - oy);

                    let wordDx = 0;
                    let wordDy = 0;
                    if (sWord && tWord && sWord.width > 0 && tWord.width > 0) {
                        const landedWordLeft = ox + dx + scale * (sWord.left - ox);
                        const landedWordCy = oy + dy + scale * ((sWord.top + sWord.height * 0.5) - oy);
                        const targetWordCy = tWord.top + tWord.height * 0.5;
                        wordDx = (tWord.left - landedWordLeft) / scale;
                        wordDy = (targetWordCy - landedWordCy) / scale;
                    }

                    prevTargetVis = targetEl.style.visibility;
                    targetEl.style.visibility = 'hidden';
                    flightDurationRealMs = isAuthOpen ? 480 : 540;
                    flightVec = { dx, dy, scale, wordDx, wordDy, fadeOnly: false, isAuthOpen };
                } else {
                    targetEl = null;
                    flightDurationRealMs = 360;
                    flightVec = { dx: 0, dy: 0, scale: 1.012, wordDx: 0, wordDy: 0, fadeOnly: true, isAuthOpen };
                }
            };

            const renderDrawPhase = (tBase) => {
                // A. Isotipo L con curva sedosa y entrada sin sello brusco
                const pIso = segProgress(tBase, 45, 435);
                const eIso = easeIsoDraw(pIso);
                if (isoPathEl) {
                    isoPathEl.setAttribute('stroke-dashoffset', ((1 - eIso) * isoSpan).toFixed(2));
                    isoPathEl.style.opacity = pIso <= 0 ? '0' : clamp01(pIso / 0.11).toFixed(3);
                }

                // B. Deslizamiento continuo de centrado optico (240 -> 865 ms base)
                const pCarriage = segProgress(tBase, 240, 865);
                const eCarriage = easeCarriage(pCarriage);
                if (lockupEl) {
                    const tx = (1 - eCarriage) * iconCenterOffset;
                    lockupEl.style.transform = `translate3d(${tx.toFixed(2)}px, 0, 0) scale(1)`;
                }

                // C. Escritura caligrafica continua de "Lumen" (265 -> 875 ms base)
                if (wordSvgEl) {
                    const pWord = segProgress(tBase, 265, 875);
                    const uWord = easeWordFlow(pWord);
                    wordSvgEl.style.opacity = pWord > 0 ? '1' : '0';

                    for (let k = 0; k < subStrokes.length; k++) {
                        const st = subStrokes[k];
                        const pLocal = segProgress(uWord, st.uStart, st.uEnd);
                        if (pLocal <= 0) {
                            st.coreEl.style.opacity = '0';
                            st.haloEl.style.opacity = '0';
                            continue;
                        }
                        const eCore = easeNib(pLocal);
                        const eHalo = clamp01(eCore * 1.06);
                        const tipFade = clamp01(pLocal / 0.13);
                        st.coreEl.setAttribute('stroke-dashoffset', ((1 - eCore) * st.coreSpan).toFixed(2));
                        st.haloEl.setAttribute('stroke-dashoffset', ((1 - eHalo) * st.haloSpan).toFixed(2));
                        st.coreEl.style.opacity = tipFade.toFixed(3);
                        st.haloEl.style.opacity = (tipFade * 0.36).toFixed(3);
                    }

                    for (let c = 0; c < charSettlements.length; c++) {
                        const cs = charSettlements[c];
                        const pSet = segProgress(uWord, cs.uSettleStart, cs.uSettleEnd);
                        cs.rectEl.setAttribute('opacity', smoothStep(pSet).toFixed(3));
                    }
                }

                // D. Pie editorial
                if (footerEl) {
                    const fIn = easeEditorial(segProgress(tBase, 470, 740));
                    const fOut = easeEditorial(segProgress(tBase, 875, 960));
                    const fOp = clamp01(fIn * (1 - fOut));
                    footerEl.style.opacity = fOp.toFixed(3);
                    footerEl.style.transform = `translate3d(0, ${((1 - fIn) * 4).toFixed(2)}px, 0)`;
                }
            };

            const renderFlightPhase = (pFly) => {
                if (!flightVec) return;
                if (flightVec.fadeOnly) {
                    const eFade = easeEditorial(pFly);
                    if (lockupEl) {
                        const cs = 1 + (flightVec.scale - 1) * eFade;
                        lockupEl.style.transform = `translate3d(0, 0, 0) scale(${cs.toFixed(4)})`;
                        lockupEl.style.opacity = (1 - eFade).toFixed(3);
                    }
                    if (bgEl) bgEl.style.opacity = (1 - eFade).toFixed(3);
                    return;
                }

                const eFly = easeSharedFlight(pFly);
                const bgDelay = flightVec.isAuthOpen ? 0.08 : 0.26;
                const pBg = clamp01((pFly - bgDelay) / (1 - bgDelay));
                const eBg = easeOutQuad(pBg);

                if (lockupEl) {
                    const cx = flightVec.dx * eFly;
                    const cy = flightVec.dy * eFly;
                    const cs = 1 + (flightVec.scale - 1) * eFly;
                    lockupEl.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0) scale(${cs.toFixed(4)})`;
                }
                if (wordSvgEl && (flightVec.wordDx !== 0 || flightVec.wordDy !== 0)) {
                    const wx = flightVec.wordDx * eFly;
                    const wy = flightVec.wordDy * eFly;
                    wordSvgEl.style.transform = `translate3d(${wx.toFixed(2)}px, ${wy.toFixed(2)}px, 0)`;
                }
                if (bgEl) {
                    bgEl.style.opacity = (1 - eBg).toFixed(3);
                }
            };

            try {
                await new Promise((resolve) => {
                    const startTs = performance.now();
                    const step = (now) => {
                        const elapsedReal = Math.max(0, now - startTs);
                        if (elapsedReal < DRAW_HOLD_REAL_MS) {
                            renderDrawPhase(elapsedReal * DRAW_SPEED);
                            requestAnimationFrame(step);
                            return;
                        }

                        if (!flightVec) {
                            renderDrawPhase(DRAW_HOLD_BASE_MS);
                            prepareFlightTarget();
                        }

                        const pFly = clamp01((elapsedReal - DRAW_HOLD_REAL_MS) / flightDurationRealMs);
                        renderFlightPhase(pFly);
                        if (pFly >= 1) {
                            resolve();
                            return;
                        }
                        requestAnimationFrame(step);
                    };
                    requestAnimationFrame(step);
                });
            } finally {
                if (targetEl) targetEl.style.visibility = prevTargetVis;
                splashEl.remove();
            }
        }
    }
    // [LUMEN-SPLASH-VUELO-END]

    const bioAvailable = await isBiometricHardwareAvailable();
    if (!bioAvailable) {
        const wHint = document.getElementById('welcome-biometric-hint');
        const pHint = document.getElementById('profile-biometric-hint');
        const warningText = 'Requiere HTTPS o app instalada';
        if (wHint) { wHint.textContent = warningText; wHint.style.color = 'var(--negative)'; }
        if (pHint) { pHint.textContent = warningText; pHint.style.color = 'var(--negative)'; }
        const wCheck = document.getElementById('welcome-use-biometric');
        const pCheck = document.getElementById('profile-use-biometric');
        if (wCheck) wCheck.disabled = true;
        if (pCheck) pCheck.disabled = true;
        if (authData && (authData.pinEnabled || forceLock)) {
            document.getElementById('login-pin')?.focus();
        }
    } else if (!forceLock && document.visibilityState === 'visible' && authData && authData.pinEnabled && authData.biometricEnabled) {
        triggerBiometricUnlock();
    } else if (authData && (authData.pinEnabled || forceLock) && document.visibilityState === 'visible') {
        document.getElementById('login-pin')?.focus();
    }
};



document.getElementById('welcome-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btnSubmit = document.getElementById('btn-welcome-submit');
    const originalText = btnSubmit.innerText;

    const name = document.getElementById('welcome-name').value.trim();
    const chosenFocus = 'control_daily';
    const usePin = document.getElementById('welcome-use-pin').checked;
    const pin = document.getElementById('welcome-pin').value;
    const pinConfirm = document.getElementById('welcome-pin-confirm').value;
    const useBio = document.getElementById('welcome-use-biometric')?.checked;
    const acceptedTerms = !!document.getElementById('welcome-accept-terms')?.checked;
    const errEl = document.getElementById('welcome-error');

    if (!name) return;

    if (usePin) {
        if (pin.length < 4 || pin.length > 6 || !/^\d+$/.test(pin)) {
            if (errEl) { errEl.innerText = 'El PIN debe tener entre 4 y 6 digitos numericos.'; errEl.classList.remove('hidden'); }
            return;
        }
        if (pin !== pinConfirm) {
            if (errEl) { errEl.innerText = 'Los PIN ingresados no coinciden.'; errEl.classList.remove('hidden'); }
            return;
        }
        if (window.LumenSecurity?.isWeakPin?.(pin)) {
            if (errEl) { errEl.innerText = 'Evita PINs obvios o secuenciales (como 1234, 0000 o dígitos repetidos). Elige uno más variado.'; errEl.classList.remove('hidden'); }
            return;
        }
    }

    if (!acceptedTerms) {
        if (errEl) { errEl.innerText = 'Debes aceptar los Terminos y la Politica de Proteccion de Datos.'; errEl.classList.remove('hidden'); }
        return;
    }

    if (errEl) errEl.classList.add('hidden');
    btnSubmit.innerText = usePin ? 'Cifrando bóveda...' : 'Iniciando...';
    btnSubmit.disabled = true;
    btnSubmit.classList.add('is-busy-crypto');
    if (usePin && typeof window.paintBeforeHeavyCrypto === 'function') {
        await window.paintBeforeHeavyCrypto();
    }

    try {
        let credId = null;
        if (usePin && useBio) {
            const bioRes = await registerBiometricCredential(name);
            if (bioRes.ok) {
                credId = bioRes.credId;
            } else if (bioRes.reason !== 'cancelled') {
                if (errEl) { errEl.innerText = `No se pudo configurar ${getLumenBiometricUI().buttonLabel}. Actívalo luego en Perfil.`; errEl.classList.remove('hidden'); }
            }
        }

        const { recoveryCode } = await registerUser(name, pin, usePin, credId);

        ['welcome-pin', 'welcome-pin-confirm'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });

        if (typeof APP_VERSION !== 'undefined') localStorage.setItem('myFinancesLastSeenVersion', APP_VERSION);
        document.body.classList.remove('app-locked');

        if (typeof applyFocusPresetToPreferences === 'function') {
            applyFocusPresetToPreferences(chosenFocus);
        }
        widgetOrder = [...DEFAULT_WIDGET_ORDER];
        localStorage.removeItem('myFinancesWidgetOrder');
        if (typeof persistEnabledDashboardWidgets === 'function') {
            persistEnabledDashboardWidgets([...DEFAULT_ACTIVE_DASHBOARD_WIDGETS]);
        }
        applyWidgetOrder();

        syncUserUI();
        localStorage.setItem('myFinancesCoachmarksDone', 'true');
        document.getElementById('auth-overlay')?.classList.add('hidden');
        if (typeof window._hydrateBootDataViews === 'function') window._hydrateBootDataViews();
        updateDashboard();

        if (usePin && recoveryCode) {
            window._pendingQuickStartAfterWelcome = true;
            presentRecoveryCodeModal(recoveryCode);
        } else {
            window._pendingQuickStartAfterWelcome = false;
            setTimeout(() => {
                window.openQuickStartWizard?.({ autoFromWelcome: true });
            }, 140);
        }
    } catch (err) {
        if (errEl) {
            errEl.innerText = err?.message || 'Error configurando seguridad local.';
            errEl.classList.remove('hidden');
        }
    } finally {
        btnSubmit.innerText = originalText;
        btnSubmit.disabled = false;
        btnSubmit.classList.remove('is-busy-crypto');
    }
});

document.getElementById('btn-login-biometric')?.addEventListener('click', triggerBiometricUnlock);

// Auto-desbloqueo endurecido: verifica UNICAMENTE al alcanzar pinLength exacto (cero oraculo tecla por tecla)
let isVerifyingPinInput = false;
const setLoginSubmitBusy = (isBusy) => {
    const btn = document.querySelector('#login-form button[type="submit"]');
    if (!btn) return;
    if (isBusy) {
        if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent || 'Desbloquear';
        btn.disabled = true;
        btn.classList.add('is-busy-crypto');
        btn.textContent = 'Descifrando bóveda...';
    } else {
        btn.disabled = false;
        btn.classList.remove('is-busy-crypto');
        if (btn.dataset.origLabel) btn.textContent = btn.dataset.origLabel;
    }
};

document.getElementById('login-pin')?.addEventListener('input', async (e) => {
    const isAutoUnlock = localStorage.getItem('lumen_pin_auto_unlock') === 'true';
    if (!isAutoUnlock || isVerifyingPinInput) return;

    const lock = window.LumenSecurity?.checkAuthLockout?.();
    if (lock?.locked) {
        showLoginLockoutOrError(lock);
        return;
    }

    if (window.LumenSecurity?.getConfiguredSecretMode?.() === 'passphrase') return;

    const expectedLen = window.LumenSecurity?.getConfiguredPinLength?.();
    if (!expectedLen) return;

    const pin = e.target.value;
    if (pin.length !== expectedLen) return;

    isVerifyingPinInput = true;
    setLoginSubmitBusy(true);
    try {
        await window.paintBeforeHeavyCrypto?.();
        const res = await verifyPin(pin);
        if (res.ok) {
            if (authData?.biometricEnabled) {
                await window.LumenSecurity?.bindBiometricWrapper?.().catch(() => {});
            }
            unlockAppSuccess(res.migratedRecoveryCode || null);
        } else {
            showLoginLockoutOrError(res);
        }
    } finally {
        setLoginSubmitBusy(false);
        isVerifyingPinInput = false;
    }
});

document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isVerifyingPinInput) return;
    const pin = document.getElementById('login-pin').value;
    if (!pin) return;

    isVerifyingPinInput = true;
    setLoginSubmitBusy(true);
    try {
        await window.paintBeforeHeavyCrypto?.();
        const res = await verifyPin(pin);
        if (res.ok) {
            if (authData?.biometricEnabled) {
                await window.LumenSecurity?.bindBiometricWrapper?.().catch(() => {});
            }
            unlockAppSuccess(res.migratedRecoveryCode || null);
        } else {
            showLoginLockoutOrError(res);
        }
    } finally {
        setLoginSubmitBusy(false);
        isVerifyingPinInput = false;
    }
});

document.getElementById('btn-forgot-pin')?.addEventListener('click', () => {
    document.getElementById('forgot-pin-confirm-box')?.classList.remove('hidden');
    const bioBtn = document.getElementById('btn-recovery-biometric');
    if (bioBtn) bioBtn.classList.toggle('hidden', !(authData && authData.biometricEnabled));
});

document.getElementById('btn-recovery-biometric')?.addEventListener('click', async () => {
    const errEl = document.getElementById('recovery-error');
    const res = await verifyBiometricCredential();
    if (res.ok) {
        await disableSecurityLock();
        unlockAppSuccess();
    } else {
        if (errEl) {
            errEl.textContent = res.locked ? `Bloqueado temporalmente (${res.remainingSec} s).` : 'No se pudo desbloquear con biometría. Usa tu Clave de Recuperación.';
            errEl.classList.remove('hidden');
        }
    }
});

document.getElementById('recovery-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('recovery-code-input').value;
    const errEl = document.getElementById('recovery-error');

    const res = await verifyRecoveryCode(code);
    if (res.ok) {
        await disableSecurityLock();
        unlockAppSuccess();
    } else {
        if (errEl) {
            errEl.textContent = res.locked
                ? `Demasiados intentos. Espera ${res.remainingSec} s.`
                : 'Clave de recuperación incorrecta.';
            errEl.classList.remove('hidden');
        }
    }
});

document.getElementById('btn-wipe-data-fallback')?.addEventListener('click', async () => {
    const executeFullWipe = async () => {
        await wipeAllLocalFinanceData();
        location.reload();
    };
    if (typeof window.openBentoConfirmModal === 'function') {
        window.openBentoConfirmModal({
            title: 'Borrar datos locales',
            subtitle: 'Acción irreversible',
            message: 'Al no tener tu PIN, clave de recuperación ni biometría, la única salida es borrar todos tus datos para empezar de cero. ¿Confirmas que deseas continuar?',
            confirmText: 'Borrar y reiniciar',
            cancelText: 'Cancelar',
            danger: true,
            onConfirm: executeFullWipe
        });
    } else if (window.confirm('¿Borrar todos tus datos locales y empezar de cero? Esta acción no se puede deshacer.')) {
        await executeFullWipe();
    }
});

document.getElementById('btn-wipe-data')?.addEventListener('click', () => {
    if (typeof window.openBentoConfirmModal === 'function') {
        window.openBentoConfirmModal({
            title: 'Reiniciar Lumen',
            subtitle: 'Acción irreversible',
            message: 'Se borrarán <b>todos tus datos financieros locales, archivos históricos y tu perfil</b> para empezar de cero. Esta acción no se puede deshacer.',
            confirmText: 'Borrar y reiniciar',
            cancelText: 'Cancelar',
            danger: true,
            onConfirm: async () => {
                await wipeAllLocalFinanceData();
                location.reload();
            }
        });
    }
});

const ONBOARDING_SLIDES = [
    {
        tone: 'emerald',
        title: 'Tu bóveda financiera, 100% tuya',
        desc: 'Organiza cuentas, tarjetas y bolsillos directamente en tu teléfono, sin vincular claves bancarias ni subir datos a la nube.',
        art: `
            <div style="width:100%; display:flex; flex-direction:column; justify-content:center; gap:9px;">
                <div style="background:var(--surface-card); border:1px solid rgba(0, 196, 159, 0.32); border-radius:14px; padding:10px 12px; display:flex; align-items:center; justify-content:space-between; box-shadow:0 4px 14px rgba(11, 15, 25, 0.05);">
                    <div style="display:flex; align-items:center; gap:9px; text-align:left;">
                        <span style="width:32px; height:32px; border-radius:10px; background:linear-gradient(135deg, #00C49F, #059669); color:#FFFFFF; display:flex; align-items:center; justify-content:center; flex-shrink:0;">${renderIcon('shield', 16)}</span>
                        <div>
                            <strong style="display:block; font-size:0.75rem; color:var(--text-main);">Privacidad Local-First</strong>
                            <small style="font-size:0.625rem; color:var(--text-muted); font-weight:600;">Cifrado AES-256 en tu dispositivo</small>
                        </div>
                    </div>
                    <span class="widget-badge good" style="font-size:0.625rem; padding:3px 9px;">Activo</span>
                </div>
                <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:7px;">
                    <div style="background:var(--surface-card); border:1px solid var(--border-color); border-radius:12px; padding:9px 6px; text-align:center;">
                        <span style="width:28px; height:28px; border-radius:8px; background:rgba(16, 185, 129, 0.14); color:#059669; display:inline-flex; align-items:center; justify-content:center;">${renderIcon('bank', 15)}</span>
                        <small style="display:block; font-size:0.625rem; font-weight:800; color:var(--text-main); margin-top:4px;">Liquidez</small>
                    </div>
                    <div style="background:var(--surface-card); border:1px solid var(--border-color); border-radius:12px; padding:9px 6px; text-align:center;">
                        <span style="width:28px; height:28px; border-radius:8px; background:rgba(37, 99, 235, 0.14); color:#2563EB; display:inline-flex; align-items:center; justify-content:center;">${renderIcon('card', 15)}</span>
                        <small style="display:block; font-size:0.625rem; font-weight:800; color:var(--text-main); margin-top:4px;">Tarjetas</small>
                    </div>
                    <div style="background:var(--surface-card); border:1px solid var(--border-color); border-radius:12px; padding:9px 6px; text-align:center;">
                        <span style="width:28px; height:28px; border-radius:8px; background:rgba(245, 158, 11, 0.16); color:#D97706; display:inline-flex; align-items:center; justify-content:center;">${renderIcon('piggy', 15)}</span>
                        <small style="display:block; font-size:0.625rem; font-weight:800; color:var(--text-main); margin-top:4px;">Bolsillos</small>
                    </div>
                </div>
            </div>
        `
    },
    {
        tone: 'navy',
        title: 'Anticipa tu Libre Seguro Hoy',
        desc: 'Descuenta automáticamente tus compromisos y proyecta tu saldo día por día para detectar puntos bajos antes de que ocurran.',
        art: `
            <div style="width:100%; display:flex; flex-direction:column; justify-content:center; text-align:left; color:var(--hero-ink, #FFFFFF);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                    <span style="font-size:0.6562rem; font-weight:700; color:var(--hero-muted, rgba(255,255,255,0.75)); display:inline-flex; align-items:center; gap:5px;">${renderIcon('shield', 13)} Libre Seguro Hoy</span>
                    <span style="font-size:0.625rem; font-weight:800; padding:2px 8px; border-radius:999px; background:rgba(0, 196, 159, 0.18); color:#5EEAD4;">Proyección 30d</span>
                </div>
                <div style="font-size:1.3125rem; font-weight:800; letter-spacing:-0.4px; color:var(--hero-ink, #FFFFFF); margin-bottom:6px;">$ 1.480.000<span style="font-size:0.75rem; opacity:0.62;">,00</span></div>
                <svg viewBox="0 0 220 48" style="width:100%; height:44px; display:block; overflow:visible;">
                    <defs>
                        <linearGradient id="onbCurveFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stop-color="#00C49F" stop-opacity="0.38"/>
                            <stop offset="100%" stop-color="#00C49F" stop-opacity="0.0"/>
                        </linearGradient>
                    </defs>
                    <path d="M 4 28 Q 48 10, 92 34 T 174 14 L 216 6 L 216 46 L 4 46 Z" fill="url(#onbCurveFill)"/>
                    <path d="M 4 28 Q 48 10, 92 34 T 174 14 L 216 6" fill="none" stroke="#00C49F" stroke-width="3" stroke-linecap="round"/>
                    <circle cx="96" cy="34" r="4.5" fill="#F87171" stroke="#0B0F19" stroke-width="1.5"/>
                    <circle cx="216" cy="6" r="5" fill="#34D399" stroke="#0B0F19" stroke-width="1.5"/>
                </svg>
                <div style="display:flex; justify-content:space-between; font-size:0.625rem; font-weight:700; color:var(--hero-muted, rgba(255,255,255,0.72)); margin-top:4px;">
                    <span>Hoy</span>
                    <span style="color:#FCA5A5;">● Punto bajo</span>
                    <span style="color:#5EEAD4;">Cierre mes</span>
                </div>
            </div>
        `
    },
    {
        tone: 'amber',
        title: 'Detecta fugas y viaja sin enredos',
        desc: 'Identifica tus días de mayor gasto discrecional con el mapa de calor y aísla el presupuesto de tus viajes en un solo toque.',
        art: `
            <div style="width:100%; display:flex; flex-direction:column; justify-content:center; gap:9px;">
                <div style="background:var(--surface-card); border:1px solid var(--border-color); border-radius:14px; padding:10px 12px; width:100%;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <span style="font-size:0.6562rem; font-weight:800; color:var(--text-main);">Intensidad diaria</span>
                        <span style="font-size:0.625rem; font-weight:800; padding:3px 9px; border-radius:999px; background:rgba(37, 99, 235, 0.14); color:#2563EB; display:inline-flex; align-items:center; gap:4px;">${renderIcon('pin', 11)} Modo Viaje</span>
                    </div>
                    <div style="display:grid; grid-template-columns:repeat(7, 1fr); gap:5px; margin-bottom:8px;">
                        <span style="height:26px; border-radius:8px; background:rgba(16, 185, 129, 0.22); font-size:0.625rem; font-weight:800; display:flex; align-items:center; justify-content:center; color:#047857;">12</span>
                        <span style="height:26px; border-radius:8px; background:rgba(16, 185, 129, 0.22); font-size:0.625rem; font-weight:800; display:flex; align-items:center; justify-content:center; color:#047857;">13</span>
                        <span style="height:26px; border-radius:8px; background:rgba(245, 158, 11, 0.24); font-size:0.625rem; font-weight:800; display:flex; align-items:center; justify-content:center; color:#B45309;">14</span>
                        <span style="height:26px; border-radius:8px; background:rgba(245, 158, 11, 0.24); font-size:0.625rem; font-weight:800; display:flex; align-items:center; justify-content:center; color:#B45309;">15</span>
                        <span style="height:26px; border-radius:8px; background:rgba(239, 68, 68, 0.22); font-size:0.625rem; font-weight:800; display:flex; align-items:center; justify-content:center; color:#DC2626;">16</span>
                        <span style="height:26px; border-radius:8px; background:var(--accent); font-size:0.625rem; font-weight:800; display:flex; align-items:center; justify-content:center; color:#FFFFFF;">17</span>
                        <span style="height:26px; border-radius:8px; background:var(--surface-subtle); font-size:0.625rem; font-weight:700; color:var(--text-muted); display:flex; align-items:center; justify-content:center;">18</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; font-size:0.625rem; color:var(--text-muted); font-weight:600;">
                        <span>Solo gasto variable</span>
                        <span>Prom. activo: <b style="color:var(--text-main);">$ 38.450</b></span>
                    </div>
                </div>
            </div>
        `
    },
    {
        tone: 'growth',
        title: 'Nómina, deudas e interés compuesto',
        desc: 'Calcula tu salario y retención en Colombia, acelera la salida de deudas y proyecta el crecimiento de tu ahorro a largo plazo.',
        art: `
            <div style="width:100%; display:flex; flex-direction:column; justify-content:center; gap:8px;">
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px;">
                    <div style="background:var(--surface-card); border:1px solid var(--border-color); border-left:3px solid #2563EB; border-radius:12px; padding:8px 10px; text-align:left;">
                        <small style="font-size:0.5938rem; font-weight:700; color:var(--text-muted); display:block;">Nómina & UVT</small>
                        <strong style="font-size:0.75rem; color:var(--text-main);">Art. 383 | 2026</strong>
                    </div>
                    <div style="background:var(--surface-card); border:1px solid var(--border-color); border-left:3px solid #00C49F; border-radius:12px; padding:8px 10px; text-align:left;">
                        <small style="font-size:0.5938rem; font-weight:700; color:var(--text-muted); display:block;">Plan Deudas</small>
                        <strong style="font-size:0.75rem; color:var(--sem-income);">Avalancha</strong>
                    </div>
                </div>
                <div style="background:var(--surface-card); border:1px solid rgba(16, 185, 129, 0.28); border-radius:13px; padding:10px 12px; display:flex; align-items:center; justify-content:space-between;">
                    <div style="text-align:left;">
                        <small style="font-size:0.625rem; font-weight:700; color:var(--text-muted); display:block;">Interés Compuesto (8% E.A.)</small>
                        <strong style="font-size:0.875rem; color:var(--sem-income);">+$ 19.196.207 <span style="font-size:0.625rem; color:var(--text-muted); font-weight:600;">en rendim.</span></strong>
                    </div>
                    <span style="width:32px; height:32px; border-radius:10px; background:linear-gradient(135deg, #10B981, #059669); color:#FFFFFF; display:flex; align-items:center; justify-content:center; flex-shrink:0;">${renderIcon('trending-up', 16)}</span>
                </div>
            </div>
        `
    },
    {
        tone: 'lumi',
        title: '¡Conoce a Lumi, tu copiloto!',
        desc: 'Funciona 100% sin conexión y de forma local, manteniendo tu información siempre segura en tu dispositivo. Pregúntale si te alcanza para un gusto, qué tarjeta usar o simula abonos a deudas.',
        art: `
            <div style="width:100%; display:flex; flex-direction:column; justify-content:center; gap:8px; text-align:left;">
                <div style="background:rgba(255, 255, 255, 0.07); border:1px solid rgba(255, 255, 255, 0.14); border-radius:14px; padding:9px 12px; display:flex; align-items:center; justify-content:space-between;">
                    <div style="display:flex; align-items:center; gap:9px;">
                        <span style="width:30px; height:30px; border-radius:9px; background:linear-gradient(135deg, #00C49F, #38BDF8); color:#0B0F19; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M10 3.5L11.65 8.35L16.5 10L11.65 11.65L10 16.5L8.35 11.65L3.5 10L8.35 8.35L10 3.5Z"/>
                                <path d="M18.5 14.5L19.15 16.35L21 17L19.15 17.65L18.5 19.5L17.85 17.65L16 17L17.85 16.35L18.5 14.5Z"/>
                                <circle cx="17.5" cy="5.5" r="1.1" fill="currentColor" stroke="none"/>
                            </svg>
                        </span>
                        <div>
                            <div style="display:flex; align-items:center; gap:5px;">
                                <strong style="font-size:0.75rem; font-weight:800; color:#FFFFFF; line-height:1.2;">Lumi</strong>
                                <span style="font-size:0.5312rem; font-weight:800; padding:1px 6px; border-radius:4px; background:rgba(0, 196, 159, 0.22); color:#5EEAD4;">BETA</span>
                            </div>
                            <small style="display:block; font-size:0.625rem; color:rgba(255, 255, 255, 0.72); font-weight:600; margin-top:1px;">Copiloto financiero local</small>
                        </div>
                    </div>
                    <span style="font-size:0.625rem; font-weight:800; padding:3px 9px; border-radius:999px; background:rgba(16, 185, 129, 0.22); color:#6EE7B7; flex-shrink:0;">Sin conexión</span>
                </div>
                <div style="background:rgba(255, 255, 255, 0.07); border:1px solid rgba(255, 255, 255, 0.14); border-radius:14px; padding:9px 12px; display:flex; flex-direction:column; gap:7px;">
                    <div style="align-self:flex-end; background:rgba(255, 255, 255, 0.14); color:#FFFFFF; font-size:0.6562rem; font-weight:700; padding:5px 10px; border-radius:11px 11px 2px 11px;">
                        ¿Qué tarjeta me conviene hoy?
                    </div>
                    <div style="display:flex; align-items:center; gap:6px; font-size:0.6875rem; font-weight:700; color:#FFFFFF;">
                        <span style="width:8px; height:8px; border-radius:50%; background:#00C49F; flex-shrink:0;"></span>
                        <span>Tarjeta de Crédito <span style="color:#5EEAD4; font-weight:800;">- 44 días sin interés</span></span>
                    </div>
                </div>
            </div>
        `
    }
];

const goToWelcomeRegistration = () => {
    document.getElementById('welcome-step-1')?.classList.add('hidden');
    document.getElementById('welcome-step-2')?.classList.remove('hidden');
    setTimeout(() => document.getElementById('welcome-name')?.focus(), 100);
};

const initOnboardingCarousel = () => {
    const step1 = document.getElementById('welcome-step-1');
    if (!step1 || step1.dataset.onbReady === '1') return;
    step1.dataset.onbReady = '1';

    let activeSlide = 0;
    let touchStartX = 0;

    step1.innerHTML = `
        <div id="onb-cover-screen" class="onb-stage">
            <div>
                <div class="onb-cover-hero">
                    <span class="onb-cover-badge">100% Local · Cifrado AES-256</span>
                    <div class="onb-cover-icon" style="background:#FFFFFF !important; background-color:#FFFFFF !important;">
                        <svg width="54" height="54" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                            <defs>
                                <linearGradient id="lumenGradTour" x1="15%" y1="10%" x2="85%" y2="90%">
                                    <stop offset="0%" stop-color="#00C49F"/>
                                    <stop offset="50%" stop-color="#0033AA"/>
                                    <stop offset="100%" stop-color="#00C49F"/>
                                </linearGradient>
                            </defs>
                            <path d="M 48 74 L 48 24 A 10 10 0 0 0 28 24 L 28 54 A 12 12 0 0 0 40 66 L 76 66 A 10 10 0 0 1 76 86 L 60 86 A 12 12 0 0 1 48 74 Z" stroke="url(#lumenGradTour)" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </div>
                    <h2 class="onb-slide-title" style="font-size:1.5625rem; color:#FFFFFF; margin-bottom:4px;">¡Hola!</h2>
                    <span class="onb-cover-hero-sub">Claridad financiera sin entregar tus claves</span>
                </div>
                <p class="onb-slide-desc">Te damos la bienvenida a <b>Lumen</b>, tu centro privado para controlar dinero, deudas y metas desde tu dispositivo.</p>
                <div class="onb-cover-pillars">
                    <span class="onb-cover-pill"><span style="color:var(--sem-income);">●</span> Control diario</span>
                    <span class="onb-cover-pill"><span style="color:#2563EB;">●</span> Sin bancos</span>
                    <span class="onb-cover-pill"><span style="color:#D97706;">●</span> Copiloto Lumi</span>
                </div>
                <button type="button" id="btn-onb-start-tour" class="btn btn-primary" style="width:100%; margin-top:20px; padding:13px; font-size:0.875rem;">Saber cómo</button>
            </div>
            <div style="padding-top:10px;">
                <button type="button" id="btn-onb-skip-cover" class="onb-skip-btn" style="font-size:0.8125rem;">Omitir demostración</button>
            </div>
        </div>

        <div id="onb-slides-screen" class="onb-stage hidden">
            <div class="onb-top-bar">
                <span id="onb-step-counter" class="onb-step-pill">1 / ${ONBOARDING_SLIDES.length}</span>
                <div class="onb-progress-rail" aria-hidden="true"><div id="onb-progress-bar" class="onb-progress-bar"></div></div>
                <button type="button" id="btn-onb-skip-slides" class="onb-skip-btn">Omitir</button>
            </div>
            <div id="onb-slide-body" class="onb-anim-enter">
                <div id="onb-slide-art" class="onb-showcase-frame"></div>
                <h2 id="onb-slide-title" class="onb-slide-title"></h2>
                <p id="onb-slide-desc" class="onb-slide-desc"></p>
            </div>
            <div>
                <div id="onb-dots-row" class="onb-dots-row"></div>
                <button type="button" id="btn-onb-next-slide" class="btn btn-primary" style="width:100%; padding:13px; font-size:0.875rem;">Siguiente</button>
            </div>
        </div>
    `;

    const renderSlide = (idx) => {
        activeSlide = Math.max(0, Math.min(ONBOARDING_SLIDES.length - 1, idx));
        const slide = ONBOARDING_SLIDES[activeSlide];
        const isLast = activeSlide === ONBOARDING_SLIDES.length - 1;

        const bodyEl = document.getElementById('onb-slide-body');
        if (bodyEl) {
            bodyEl.classList.remove('onb-anim-enter');
            void bodyEl.offsetWidth;
            bodyEl.classList.add('onb-anim-enter');
        }
        const counterEl = document.getElementById('onb-step-counter');
        const progBarEl = document.getElementById('onb-progress-bar');
        const artEl = document.getElementById('onb-slide-art');
        const titleEl = document.getElementById('onb-slide-title');
        const descEl = document.getElementById('onb-slide-desc');
        const nextBtn = document.getElementById('btn-onb-next-slide');
        const dotsEl = document.getElementById('onb-dots-row');

        if (counterEl) counterEl.textContent = `${activeSlide + 1} / ${ONBOARDING_SLIDES.length}`;
        if (progBarEl) progBarEl.style.width = `${Math.round(((activeSlide + 1) / ONBOARDING_SLIDES.length) * 100)}%`;
        if (artEl) {
            artEl.setAttribute('data-slide-tone', slide.tone || 'emerald');
            artEl.innerHTML = slide.art;
        }
        if (titleEl) titleEl.textContent = slide.title;
        if (descEl) descEl.textContent = slide.desc;
        if (nextBtn) nextBtn.textContent = isLast ? 'Empecemos' : 'Siguiente';
        if (dotsEl) {
            dotsEl.innerHTML = ONBOARDING_SLIDES.map((_, i) =>
                `<button type="button" class="onb-dot ${i === activeSlide ? 'active' : ''}" data-onb-idx="${i}" aria-label="Hoja ${i + 1}"></button>`
            ).join('');
            dotsEl.querySelectorAll('.onb-dot').forEach(dot => {
                dot.addEventListener('click', () => renderSlide(parseInt(dot.getAttribute('data-onb-idx'), 10)));
            });
        }
    };

    document.getElementById('btn-onb-start-tour')?.addEventListener('click', () => {
        document.getElementById('onb-cover-screen')?.classList.add('hidden');
        document.getElementById('onb-slides-screen')?.classList.remove('hidden');
        renderSlide(0);
    });

    const skipCoverBtn = document.getElementById('btn-onb-skip-cover');
    if (skipCoverBtn) {
        skipCoverBtn.innerText = 'Omitir demostración';
        skipCoverBtn.style.color = 'var(--accent)';
        skipCoverBtn.addEventListener('click', goToWelcomeRegistration);
    }
    
    document.getElementById('btn-onb-skip-slides')?.addEventListener('click', goToWelcomeRegistration);

    document.getElementById('btn-onb-next-slide')?.addEventListener('click', () => {
        if (activeSlide < ONBOARDING_SLIDES.length - 1) renderSlide(activeSlide + 1);
        else goToWelcomeRegistration();
    });

    const slidesScreen = document.getElementById('onb-slides-screen');
    slidesScreen?.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches[0]) touchStartX = e.touches[0].clientX;
    }, { passive: true });
    slidesScreen?.addEventListener('touchend', (e) => {
        if (!e.changedTouches || !e.changedTouches[0]) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) < 42) return;
        if (dx < 0 && activeSlide < ONBOARDING_SLIDES.length - 1) renderSlide(activeSlide + 1);
        else if (dx > 0 && activeSlide > 0) renderSlide(activeSlide - 1);
    }, { passive: true });
};

document.addEventListener('DOMContentLoaded', initOnboardingCarousel);
const initPlatformSpecificUI = () => {
    syncLumenBiometricLabels();
};
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPlatformSpecificUI);
} else {
    initPlatformSpecificUI();
}

document.getElementById('btn-welcome-back')?.addEventListener('click', () => {
    document.getElementById('welcome-step-2')?.classList.add('hidden');
    document.getElementById('welcome-step-1')?.classList.remove('hidden');
    document.getElementById('onb-slides-screen')?.classList.add('hidden');
    document.getElementById('onb-cover-screen')?.classList.remove('hidden');
    document.getElementById('welcome-error')?.classList.add('hidden');
});

document.getElementById('welcome-link-terms')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (window.openUniversalInfoModal) window.openUniversalInfoModal('terms');
});

document.getElementById('welcome-link-privacy')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (window.openUniversalInfoModal) window.openUniversalInfoModal('privacy');
});

document.getElementById('welcome-use-pin')?.addEventListener('change', (e) => {
    const fields = document.getElementById('welcome-pin-fields');
    if (e.target.checked) fields?.classList.remove('hidden');
    else fields?.classList.add('hidden');
});

// --- 3. MODAL UNIVERSAL DE ACCIONES RÁPIDAS Y COBRO 1 TOQUE (CxC) ---
window.showLumenToast = (message, tone = 'info', duration = 2600) => {
    const text = String(message ?? '').trim();
    if (!text) return;
    document.querySelectorAll('.sw-toast').forEach(t => t.remove());
    const toast = document.createElement('div');
    toast.className = 'sw-toast';
    if (tone === 'error') {
        toast.style.backgroundColor = 'var(--sem-danger)';
        toast.style.color = '#FFFFFF';
        toast.style.borderColor = 'transparent';
    }
    const escT = window.escapeHtml || ((s) => String(s ?? ''));
    const iconKey = tone === 'error' ? 'alert' : (tone === 'info' ? 'info' : 'check');
    const iconHtml = typeof renderIcon === 'function' ? renderIcon(iconKey, 15) : '';
    toast.innerHTML = `${iconHtml}<span>${escT(text)}</span>`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), Number(duration) > 0 ? Number(duration) : 2600);
};

let quickActionHandler = null;
let quickActionLiveUpdater = null;

const openQuickActionModal = ({
    title, subtitle = 'Completa los datos', infoLabel = '', infoValue = '',
    showAccountSelect = false, accountLabel = 'Cuenta', defaultAccountId = '',
    showCategorySelect = false, showDescription = false, defaultDescription = '',
    amountLabel = 'Monto ($)', defaultAmount = 0, submitLabel = 'Confirmar',
    onLiveUpdate = null, onConfirm
}) => {
    const qModal = document.getElementById('quick-action-modal');
    if (!qModal) return;

    const assetsAcc = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'asset' && !a.id.startsWith('CxC_')));
    if (showAccountSelect && assetsAcc.length === 0) {
        alert("Crea primero una cuenta de liquidez en 'Cuentas'.");
        return;
    }

    if (document.getElementById('quick-action-title')) document.getElementById('quick-action-title').innerText = title;
    if (document.getElementById('quick-action-subtitle')) document.getElementById('quick-action-subtitle').innerText = subtitle;

    const infoBanner = document.getElementById('quick-action-info-banner');
    if (infoBanner) {
        if (infoLabel && infoValue) {
            infoBanner.classList.remove('hidden');
            if (document.getElementById('quick-action-info-label')) document.getElementById('quick-action-info-label').innerText = infoLabel;
            if (document.getElementById('quick-action-info-val')) document.getElementById('quick-action-info-val').innerText = infoValue;
        } else {
            infoBanner.classList.add('hidden');
        }
    }

    const cxcPreviewBox = document.getElementById('quick-action-cxc-preview');
    if (cxcPreviewBox) {
        cxcPreviewBox.classList.add('hidden');
        cxcPreviewBox.innerHTML = '';
    }

    const accGroup = document.getElementById('quick-action-account-group');
    const accSelect = document.getElementById('quick-action-account');
    if (accGroup && accSelect) {
        if (showAccountSelect) {
            accGroup.classList.remove('hidden');
            if (document.getElementById('quick-action-account-label')) document.getElementById('quick-action-account-label').innerText = accountLabel;
            const escQ = window.escapeHtml || ((s) => String(s ?? ''));
            const escQA = window.escapeAttr || escQ;
            accSelect.innerHTML = assetsAcc.map(a => `<option value="${escQA(a.id)}">${escQ(stripLeadingEmoji(a.name))}${a.isDefault ? ' ★' : ''}</option>`).join('');
            const preferredId = defaultAccountId || getDefaultAccountId(true);
            if (preferredId && assetsAcc.some(a => a.id === preferredId)) accSelect.value = preferredId;
            accSelect.dispatchEvent(new Event('change'));
        } else {
            accGroup.classList.add('hidden');
        }
    }

    const catGroup = document.getElementById('quick-action-category-group');
    const catSelect = document.getElementById('quick-action-category');
    if (catGroup && catSelect) {
        if (showCategorySelect) {
            const escQ = window.escapeHtml || ((s) => String(s ?? ''));
            const escQA = window.escapeAttr || escQ;
            catGroup.classList.remove('hidden');
            const list = [...(financeData.categories['expense'] || [])]
                .filter(c => !c.isArchived)
                .sort((a, b) => cleanCatName(a.name).localeCompare(cleanCatName(b.name), 'es', { sensitivity: 'base' }));
            let html = '';
            list.forEach(cat => {
                const labelCat = cleanCatName(cat.name);
                const activeSubs = (cat.subcategories || [])
                    .filter(s => !s.isArchived)
                    .sort((a, b) => cleanCatName(a.name).localeCompare(cleanCatName(b.name), 'es', { sensitivity: 'base' }));
                if (activeSubs.length > 0) {
                    html += `<optgroup label="${escQA(labelCat)}">`;
                    html += `<option value="${escQA(cat.name)}::General">${escQ(labelCat)} (General)</option>`;
                    activeSubs.forEach(sub => {
                        html += `<option value="${escQA(cat.name)}::${escQA(sub.name)}">↳ ${escQ(cleanCatName(sub.name))}</option>`;
                    });
                    html += `</optgroup>`;
                } else {
                    html += `<option value="${escQA(cat.name)}::General">${escQ(labelCat)}</option>`;
                }
            });
            catSelect.innerHTML = html;
        } else {
            catGroup.classList.add('hidden');
        }
    }

    const descGroup = document.getElementById('quick-action-desc-group');
    const descInput = document.getElementById('quick-action-desc');
    if (descGroup && descInput) {
        if (showDescription) {
            descGroup.classList.remove('hidden');
            descInput.value = defaultDescription || '';
        } else {
            descGroup.classList.add('hidden');
            descInput.value = '';
        }
    }

    if (document.getElementById('quick-action-amount-label')) document.getElementById('quick-action-amount-label').innerText = amountLabel;
    const amtInput = document.getElementById('quick-action-amount');
    if (amtInput) amtInput.value = defaultAmount > 0 ? formatNumberInput(defaultAmount) : '';
    if (document.getElementById('quick-action-submit-btn')) document.getElementById('quick-action-submit-btn').innerHTML = submitLabel;

    quickActionHandler = onConfirm;
    quickActionLiveUpdater = typeof onLiveUpdate === 'function' ? onLiveUpdate : null;

    if (!qModal.dataset.liveBound) {
        qModal.dataset.liveBound = '1';
        const fireLiveUpdate = () => {
            if (typeof quickActionLiveUpdater !== 'function') return;
            const curAmt = parseMoneyInput(document.getElementById('quick-action-amount')?.value);
            const curAcc = document.getElementById('quick-action-account')?.value || '';
            quickActionLiveUpdater(curAmt, curAcc);
        };
        document.getElementById('quick-action-amount')?.addEventListener('input', fireLiveUpdate);
        document.getElementById('quick-action-account')?.addEventListener('change', fireLiveUpdate);
        document.getElementById('quick-action-cxc-preview')?.addEventListener('click', (ev) => {
            const presetBtn = ev.target.closest('[data-qa-cxc-preset]');
            if (!presetBtn) return;
            ev.preventDefault();
            const val = round2(parseFloat(presetBtn.getAttribute('data-qa-cxc-preset')) || 0);
            const inp = document.getElementById('quick-action-amount');
            if (inp && val > 0) {
                inp.value = formatNumberInput(val);
                inp.dispatchEvent(new Event('input', { bubbles: true }));
            }
        });
        new MutationObserver(() => {
            if (qModal.classList.contains('hidden')) {
                quickActionLiveUpdater = null;
                const prev = document.getElementById('quick-action-cxc-preview');
                if (prev) { prev.classList.add('hidden'); prev.innerHTML = ''; }
            }
        }).observe(qModal, { attributes: true, attributeFilter: ['class'] });
    }

    if (quickActionLiveUpdater) {
        quickActionLiveUpdater(
            parseMoneyInput(amtInput?.value),
            document.getElementById('quick-action-account')?.value || ''
        );
    }

    hasUnsavedChanges = false;
    qModal.classList.remove('hidden');
    setTimeout(() => amtInput?.focus(), 80);
};

window.openCxcCollectAction = (accountId, returnOrigin = 'receivable') => {
    const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId));
    const bal = round2(currentBalances[accountId] || 0);
    if (!acc || bal <= 0.01) {
        window.showLumenToast?.('Esta cuenta no tiene saldo pendiente por cobrar.', 'info');
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const info = typeof getCxcAccountSummary === 'function'
        ? getCxcAccountSummary(accountId, bal, currentDate)
        : {
            id: accountId,
            name: stripLeadingEmoji(acc.name).replace(/^Me debe:\s*/i, '').trim(),
            balance: bal,
            pendingSaleAmt: 0,
            pendingLoanAmt: bal,
            originSubtitle: 'Por cobrar',
            bridgeInfo: { hasActiveBridge: false }
        };

    const bInfo = info.bridgeInfo || { hasActiveBridge: false };
    const isBridgeFlow = Boolean(bInfo.hasActiveBridge && round2(info.pendingSaleAmt || 0) <= 0.01);
    const halfBal = round2(bal / 2);

    // Flujo estándar (Préstamo propio / Gasto compartido / Venta por cobrar)
    if (!isBridgeFlow) {
        openQuickActionModal({
            title: `Cobrar a ${info.name}`,
            subtitle: info.originSubtitle,
            infoLabel: 'Saldo pendiente por cobrar:',
            infoValue: formatMoney(bal),
            showAccountSelect: true,
            accountLabel: 'Cuenta donde entra el dinero',
            defaultAccountId: getDefaultAccountId(true),
            showDescription: true,
            defaultDescription: `Pago recibido de ${info.name}`,
            amountLabel: 'Monto recibido hoy ($)',
            defaultAmount: bal,
            submitLabel: `${typeof renderIcon === 'function' ? renderIcon('check', 15) : ''}<span>Confirmar cobro</span>`,
            onLiveUpdate: (typedAmt) => {
                const prevEl = document.getElementById('quick-action-cxc-preview');
                if (!prevEl) return;
                prevEl.classList.remove('hidden');

                const presetsHtml = halfBal >= 1000
                    ? `<div style="display:flex; gap:6px; margin-bottom:8px;">
                        <button type="button" class="pill-btn ${Math.abs(typedAmt - bal) < 0.5 ? 'active' : ''}" data-qa-cxc-preset="${bal}" style="font-size:0.6562rem; padding:3px 9px;">100% (${formatCompact(bal)})</button>
                        <button type="button" class="pill-btn ${Math.abs(typedAmt - halfBal) < 0.5 ? 'active' : ''}" data-qa-cxc-preset="${halfBal}" style="font-size:0.6562rem; padding:3px 9px;">50% (${formatCompact(halfBal)})</button>
                       </div>`
                    : '';

                if (typedAmt <= 0) {
                    prevEl.innerHTML = `${presetsHtml}<small style="display:block; color:var(--text-muted); font-size:0.6875rem;">Ingresa el valor recibido (puedes registrar un abono parcial o el pago total).</small>`;
                    return;
                }

                if (typedAmt > round2(bal + 0.01)) {
                    prevEl.innerHTML = `${presetsHtml}<small class="negative" style="display:block; font-size:0.6875rem; font-weight:700;">El monto supera el saldo pendiente por ${formatMoney(round2(typedAmt - bal))}.</small>`;
                    return;
                }

                const incPart = Math.min(typedAmt, round2(info.pendingSaleAmt || 0));
                const loanPart = Math.max(0, round2(typedAmt - incPart));
                const remAfter = Math.max(0, round2(bal - typedAmt));

                let flowLine = '';
                if (incPart > 0.01 && loanPart > 0.01) {
                    flowLine = `<div style="display:flex; justify-content:space-between; font-size:0.6875rem;"><span>Ingreso real reconocido:</span><b class="positive">+${formatMoney(incPart)}</b></div>
                                <div style="display:flex; justify-content:space-between; font-size:0.6875rem;"><span>Recuperación préstamo:</span><b>${formatMoney(loanPart)}</b></div>`;
                } else if (incPart > 0.01) {
                    flowLine = `<div style="display:flex; justify-content:space-between; font-size:0.6875rem;"><span>Se suma a Ingresos del mes:</span><b class="positive">+${formatMoney(incPart)}</b></div>`;
                } else {
                    flowLine = `<div style="display:flex; justify-content:space-between; font-size:0.6875rem;"><span>Flujo de ingresos:</span><b style="color:var(--text-main);">Neutro (recupera liquidez)</b></div>`;
                }

                prevEl.innerHTML = `
                    ${presetsHtml}
                    <div style="display:flex; flex-direction:column; gap:4px; padding:9px 11px; border-radius:11px; background:var(--card-inner-bg); border:1px solid var(--border-color);">
                        ${flowLine}
                        <div style="display:flex; justify-content:space-between; font-size:0.6875rem; padding-top:4px; border-top:1px dashed var(--border-color);">
                            <span>Saldo restante del deudor:</span>
                            <b class="${remAfter <= 0.01 ? 'positive' : ''}">${remAfter <= 0.01 ? '¡Saldado ($ 0,00)!' : formatMoney(remAfter)}</b>
                        </div>
                    </div>
                `;
            },
            onConfirm: (receivedAmt, destAccId, _cat, descVal) => {
                if (receivedAmt <= 0 || !destAccId) {
                    alert('Ingresa un monto mayor a $0 y selecciona la cuenta destino.');
                    return false;
                }
                if (receivedAmt > round2(bal + 0.01)) {
                    alert(`El monto cobrado no puede superar el saldo pendiente (${formatMoney(bal)}).`);
                    return false;
                }

                const effAmt = round2(Math.min(receivedAmt, bal));
                const isFullPay = round2(bal - effAmt) <= 0.01;
                const now = new Date();
                const mId = getMonthId(now);
                const txId = typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(now.getTime()) : now.getTime();
                const dateFmt = `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
                const finalDesc = descVal || (isFullPay ? `Pago total de ${info.name}` : `Abono parcial de ${info.name}`);

                const collectTx = {
                    id: txId,
                    monthId: mId,
                    type: 'transfer',
                    status: 'closed',
                    account: accountId,
                    toAccount: destAccId,
                    description: finalDesc,
                    amount: effAmt,
                    date: dateFmt,
                    isAdjustment: false
                };

                if (isFullPay && acc.cxcDueDate) {
                    collectTx.prevCxcDueDate = acc.cxcDueDate;
                    acc.cxcDueDate = '';
                }

                financeData.transactions.push(collectTx);
                if (typeof syncCxcRealizedIncomes === 'function') syncCxcRealizedIncomes(accountId);
                localStorage.setItem('myFinances', JSON.stringify(financeData));

                if (typeof window.playLumenTxSound === 'function') window.playLumenTxSound('income');
                updateDashboard();
                if (typeof renderReceivablesBreakdown === 'function') renderReceivablesBreakdown();

                const detailOpen = !document.getElementById('account-detail-view')?.classList.contains('hidden');
                const activeDetailId = document.getElementById('reconcile-account-id')?.value;
                if (detailOpen && String(activeDetailId) === String(accountId) && typeof openAccountDetail === 'function') {
                    openAccountDetail(accountId, returnOrigin);
                }

                window.showLumenToast?.(`Cobro registrado: +${formatMoney(effAmt)}`, 'success');
                return true;
            }
        });
        return;
    }

    // Flujo Crédito Puente (BNPL / Tarjeta de Crédito / Préstamo a tu nombre)
    const sessionUid = `bridge_${Date.now()}`;
    let collectRoute = bInfo.defaultRepaymentMode === 'via_me' ? 'via_me' : 'direct_to_lender';
    let interestCovered = round2(bInfo.nextDebtorInterestTotal || 0);
    let autoPayLenderNow = true;
    const entityName = bInfo.primaryLiabilityName || 'Crédito';
    const safeEntity = esc(entityName);
    const defaultBridgeAmt = bInfo.suggestedCollectAmount > 0 ? bInfo.suggestedCollectAmount : bal;
    const fullPayoffWithInt = round2(bal + interestCovered);
    const hasPartialInstallment = bInfo.nextPrincipalTotal > 0 && bInfo.nextPrincipalTotal < round2(bal - 0.5);

    const syncRouteVisibility = () => {
        const isDirect = collectRoute === 'direct_to_lender';
        document.getElementById('quick-action-account-group')?.classList.toggle('hidden', isDirect);
        document.getElementById('qa-cxc-autopay-wrap')?.classList.toggle('hidden', isDirect);
        const amtLbl = document.getElementById('quick-action-amount-label');
        if (amtLbl) amtLbl.innerText = isDirect ? `Monto pagado a ${entityName} ($)` : 'Monto recibido en tu cuenta ($)';
        const descInp = document.getElementById('quick-action-desc');
        if (descInp && (!descInp.dataset.userEdited || !descInp.value.trim())) {
            descInp.value = isDirect
                ? `Pago directo de ${info.name} a ${entityName}`
                : `Abono de ${info.name} para ${entityName}`;
        }
    };

    openQuickActionModal({
        title: `Cobrar a ${info.name}`,
        subtitle: info.originSubtitle,
        infoLabel: `Capital en ${entityName}:`,
        infoValue: formatMoney(bal),
        showAccountSelect: true,
        accountLabel: 'Cuenta donde te transfirió',
        defaultAccountId: getDefaultAccountId(true),
        showDescription: true,
        defaultDescription: collectRoute === 'direct_to_lender'
            ? `Pago directo de ${info.name} a ${entityName}`
            : `Abono de ${info.name} para ${entityName}`,
        amountLabel: collectRoute === 'direct_to_lender' ? `Monto pagado a ${entityName} ($)` : 'Monto recibido en tu cuenta ($)',
        defaultAmount: defaultBridgeAmt,
        submitLabel: `${typeof renderIcon === 'function' ? renderIcon('check', 15) : ''}<span>Confirmar pago</span>`,
        onLiveUpdate: (typedAmt) => {
            const prevEl = document.getElementById('quick-action-cxc-preview');
            if (!prevEl) return;
            prevEl.classList.remove('hidden');

            if (prevEl.dataset.bridgeUid !== sessionUid) {
                prevEl.dataset.bridgeUid = sessionUid;
                const presetsTopHtml = hasPartialInstallment
                    ? `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                        <button type="button" class="pill-btn qa-bridge-preset" data-b-amt="${defaultBridgeAmt}" data-b-int="${round2(bInfo.nextDebtorInterestTotal || 0)}" style="font-size:0.6562rem; padding:3px 9px;">${esc(bInfo.installmentsProgressLabel)} (${formatCompact(defaultBridgeAmt)})</button>
                        <button type="button" class="pill-btn qa-bridge-preset" data-b-amt="${fullPayoffWithInt}" data-b-int="${round2(bInfo.nextDebtorInterestTotal || 0)}" style="font-size:0.6562rem; padding:3px 9px;">Liquidar todo (${formatCompact(fullPayoffWithInt)})</button>
                       </div>`
                    : (halfBal >= 1000
                        ? `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                            <button type="button" class="pill-btn qa-bridge-preset" data-b-amt="${defaultBridgeAmt}" data-b-int="${interestCovered}" style="font-size:0.6562rem; padding:3px 9px;">100% (${formatCompact(defaultBridgeAmt)})</button>
                            <button type="button" class="pill-btn qa-bridge-preset" data-b-amt="${round2(defaultBridgeAmt / 2)}" data-b-int="${round2(interestCovered / 2)}" style="font-size:0.6562rem; padding:3px 9px;">50% (${formatCompact(round2(defaultBridgeAmt / 2))})</button>
                           </div>`
                        : '');

                prevEl.innerHTML = `
                    <div class="qa-bridge-controls" style="display:flex; flex-direction:column; gap:8px; margin-bottom:8px;">
                        <div style="display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:6px; background:var(--hover-bg); padding:4px; border-radius:12px; border:1px solid var(--border-color); width:100%; box-sizing:border-box; overflow:hidden;">
                            <button type="button" class="pill-btn qa-route-btn ${collectRoute === 'direct_to_lender' ? 'active' : ''}" data-qa-route="direct_to_lender" style="width:100%; min-width:0; height:auto; display:flex; align-items:center; justify-content:center; text-align:center; white-space:normal; word-break:break-word; line-height:1.25; font-size:0.6875rem; padding:7px 8px; border-radius:9px; box-sizing:border-box;">Pagó directo a ${safeEntity}</button>
                            <button type="button" class="pill-btn qa-route-btn ${collectRoute === 'via_me' ? 'active' : ''}" data-qa-route="via_me" style="width:100%; min-width:0; height:auto; display:flex; align-items:center; justify-content:center; text-align:center; white-space:normal; word-break:break-word; line-height:1.25; font-size:0.6875rem; padding:7px 8px; border-radius:9px; box-sizing:border-box;">Entró a mi cuenta</button>
                        </div>
                        ${presetsTopHtml}
                        <div class="form-group" style="margin-bottom:0;">
                            <label style="font-size:0.625rem; margin-bottom:3px;">Intereses o cargos incluidos en este pago ($ · Opc.)</label>
                            <input type="text" id="qa-cxc-interest-input" class="money-input" inputmode="decimal" value="${interestCovered > 0 ? formatNumberInput(interestCovered) : ''}" placeholder="0,00" style="min-height:38px; font-size:max(16px, 0.875rem);">
                        </div>
                        <label id="qa-cxc-autopay-wrap" class="${collectRoute === 'via_me' ? '' : 'hidden'}" style="display:flex; align-items:center; gap:7px; font-size:0.6875rem; font-weight:700; color:var(--text-main); cursor:pointer; padding:4px 2px;">
                            <input type="checkbox" id="qa-cxc-autopay-check" checked style="width:15px; height:15px; accent-color:var(--accent);">
                            <span>Descontar de una vez mi pago hacia ${safeEntity}</span>
                        </label>
                    </div>
                    <div id="qa-bridge-live-summary"></div>
                `;

                const descInp = document.getElementById('quick-action-desc');
                if (descInp) {
                    delete descInp.dataset.userEdited;
                    descInp.oninput = () => { descInp.dataset.userEdited = '1'; };
                }

                prevEl.querySelectorAll('.qa-route-btn').forEach(btn => {
                    btn.addEventListener('click', (ev) => {
                        ev.preventDefault();
                        collectRoute = btn.getAttribute('data-qa-route') || 'direct_to_lender';
                        prevEl.querySelectorAll('.qa-route-btn').forEach(b => b.classList.toggle('active', b === btn));
                        syncRouteVisibility();
                        const curAmt = parseMoneyInput(document.getElementById('quick-action-amount')?.value);
                        quickActionLiveUpdater?.(curAmt, document.getElementById('quick-action-account')?.value || '');
                    });
                });

                prevEl.querySelectorAll('.qa-bridge-preset').forEach(btn => {
                    btn.addEventListener('click', (ev) => {
                        ev.preventDefault();
                        const bAmt = round2(parseFloat(btn.getAttribute('data-b-amt')) || 0);
                        const bInt = round2(parseFloat(btn.getAttribute('data-b-int')) || 0);
                        interestCovered = bInt;
                        const intInp = prevEl.querySelector('#qa-cxc-interest-input');
                        if (intInp) intInp.value = bInt > 0 ? formatNumberInput(bInt) : '';
                        const mainInp = document.getElementById('quick-action-amount');
                        if (mainInp && bAmt > 0) {
                            mainInp.value = formatNumberInput(bAmt);
                            mainInp.dispatchEvent(new Event('input', { bubbles: true }));
                        }
                    });
                });

                const intInp = prevEl.querySelector('#qa-cxc-interest-input');
                intInp?.addEventListener('input', () => {
                    applyLiveDecimalFormatting(intInp);
                    interestCovered = Math.max(0, parseMoneyInput(intInp.value));
                    const curAmt = parseMoneyInput(document.getElementById('quick-action-amount')?.value);
                    quickActionLiveUpdater?.(curAmt, document.getElementById('quick-action-account')?.value || '');
                });

                const autoChk = prevEl.querySelector('#qa-cxc-autopay-check');
                autoChk?.addEventListener('change', () => {
                    autoPayLenderNow = !!autoChk.checked;
                    const curAmt = parseMoneyInput(document.getElementById('quick-action-amount')?.value);
                    quickActionLiveUpdater?.(curAmt, document.getElementById('quick-action-account')?.value || '');
                });

                syncRouteVisibility();
            }

            const sumBox = prevEl.querySelector('#qa-bridge-live-summary');
            if (!sumBox) return;

            if (typedAmt <= 0) {
                sumBox.innerHTML = `<small style="display:block; color:var(--text-muted); font-size:0.6875rem;">Ingresa el monto total pagado para ver el abono a capital y su efecto fiscal.</small>`;
                return;
            }

            const effInt = Math.max(0, round2(interestCovered));
            if (effInt >= typedAmt) {
                sumBox.innerHTML = `<small class="negative" style="display:block; font-size:0.6875rem; font-weight:700;">Los intereses/cargos (${formatMoney(effInt)}) deben ser menores al monto total.</small>`;
                return;
            }

            const capApplied = round2(typedAmt - effInt);
            if (capApplied > round2(bal + 0.01)) {
                const excess = round2(capApplied - bal);
                sumBox.innerHTML = `
                    <div style="padding:9px 11px; border-radius:11px; background:var(--negative-bg); border:1px solid rgba(239,68,68,0.28);">
                        <small class="negative" style="display:block; font-size:0.6875rem; font-weight:700; margin-bottom:6px;">El abono a capital supera el saldo pendiente por ${formatMoney(excess)}.</small>
                        <button type="button" id="btn-qa-use-excess-int" class="mini-action-btn" style="width:100%; justify-content:center; font-size:0.6562rem; padding:5px 8px; font-weight:800;">+ Pasar ${formatMoney(excess)} a intereses/cargos cubiertos</button>
                    </div>`;
                sumBox.querySelector('#btn-qa-use-excess-int')?.addEventListener('click', (ev) => {
                    ev.preventDefault();
                    interestCovered = round2(effInt + excess);
                    const intInp = prevEl.querySelector('#qa-cxc-interest-input');
                    if (intInp) intInp.value = formatNumberInput(interestCovered);
                    quickActionLiveUpdater?.(typedAmt, document.getElementById('quick-action-account')?.value || '');
                });
                return;
            }

            const remAfter = Math.max(0, round2(bal - capApplied));
            const ownWaivedInt = (bInfo.anyWaiveInterest && bInfo.nextBankInterestTotal > 0) ? round2(bInfo.nextBankInterestTotal) : 0;
            const dianLine = collectRoute === 'direct_to_lender'
                ? `No toca tus bancos · <b>$ 0</b> en Consignaciones DIAN`
                : `Suma <b>${formatMoney(typedAmt)}</b> a Consignaciones DIAN (<b>$ 0</b> en Ingresos)`;

            sumBox.innerHTML = `
                <div style="display:flex; flex-direction:column; gap:6px; padding:9px 11px; border-radius:11px; background:var(--card-inner-bg); border:1px solid var(--border-color);">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; font-size:0.6875rem; line-height:1.35;">
                        <span style="min-width:0; flex:1; color:var(--text-muted);">Abono a capital (${safeEntity} y CxC):</span>
                        <b class="positive" style="text-align:right; white-space:nowrap; flex-shrink:0;">${formatMoney(capApplied)}</b>
                    </div>
                    ${effInt > 0 ? `<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; font-size:0.6875rem; line-height:1.35;"><span style="min-width:0; flex:1; color:var(--text-muted);">Intereses/cargos cubiertos por ${esc(info.name)}:</span><div style="text-align:right; flex-shrink:0;"><b style="display:block; white-space:nowrap;">${formatMoney(effInt)}</b><small style="display:block; font-size:0.5938rem; color:var(--text-muted);">$ 0 gasto tuyo</small></div></div>` : ''}
                    ${ownWaivedInt > 0 ? `<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; font-size:0.6875rem; line-height:1.35; color:#d97706;"><span style="min-width:0; flex:1;">Interés TC asumido por ti:</span><b style="text-align:right; white-space:nowrap; flex-shrink:0;">~${formatMoney(ownWaivedInt)}</b></div>` : ''}
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; font-size:0.6875rem; padding-top:5px; border-top:1px dashed var(--border-color);">
                        <span style="min-width:0; flex:1; color:var(--text-muted);">Saldo restante de ${esc(info.name)}:</span>
                        <b class="${remAfter <= 0.01 ? 'positive' : ''}" style="text-align:right; white-space:nowrap; flex-shrink:0;">${remAfter <= 0.01 ? '¡Saldado ($ 0,00)!' : formatMoney(remAfter)}</b>
                    </div>
                    <small style="display:block; font-size:0.625rem; color:var(--text-muted); padding-top:2px; line-height:1.35;">${dianLine}</small>
                </div>
            `;
        },
        onConfirm: (receivedAmt, destAccId, _cat, descVal) => {
            const effInt = Math.max(0, round2(interestCovered));
            if (receivedAmt <= 0) {
                alert('Ingresa un monto mayor a $0.');
                return false;
            }
            if (collectRoute === 'via_me' && !destAccId) {
                alert('Selecciona la cuenta donde recibiste el dinero.');
                return false;
            }
            if (effInt >= receivedAmt) {
                alert('Los intereses o cargos cubiertos deben ser menores al monto total pagado.');
                return false;
            }

            const capApplied = round2(receivedAmt - effInt);
            if (capApplied > round2(bal + 0.01)) {
                alert(`El abono a capital (${formatMoney(capApplied)}) supera el saldo pendiente (${formatMoney(bal)}). Si la diferencia corresponde a intereses o cargos, escríbela en la casilla de intereses cubiertos.`);
                return false;
            }

            const effCap = round2(Math.min(capApplied, bal));
            const isFullPay = round2(bal - effCap) <= 0.01;
            const now = new Date();
            const mId = getMonthId(now);
            const nextId = (off = 0) => (typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(now.getTime() + off) : (now.getTime() + off));
            const dateFmt = `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
            const targetLiabId = bInfo.primaryLiabilityId;
            const intCatObj = (financeData.categories?.expense || []).find(c => stripLeadingEmoji(c.name) === 'Cuotas / Intereses');
            const intCatName = intCatObj ? intCatObj.name : 'Cuotas / Intereses';

            const buildBridgeAllocations = (forceSkipInt) => {
                let pool = effCap;
                const list = [];
                bInfo.items.forEach(it => {
                    if (pool <= 0.01 || it.liabilityId !== targetLiabId) return;
                    const take = round2(Math.min(pool, it.remCapital));
                    if (take <= 0) return;
                    const closesMulti = take >= round2(it.remCapital - 0.01) && it.remainingInstallments > 1;
                    if (it.allocKind === 'cc_tx') {
                        list.push({
                            kind: 'cc_tx',
                            txId: it.txId,
                            mode: closesMulti ? 'extraordinary' : 'installments',
                            strategy: 'reduce_term',
                            amountApplied: take,
                            ...((forceSkipInt || !it.waiveInterest) ? { skipInterestExpense: true } : {})
                        });
                    } else {
                        list.push({
                            kind: 'debt_quota',
                            debtId: it.liabilityId,
                            mode: closesMulti ? 'extraordinary' : 'installments',
                            strategy: 'reduce_term',
                            amountApplied: take
                        });
                    }
                    pool = round2(pool - take);
                });
                return list;
            };

            const collectId = nextId(0);
            const prevDueSaved = acc.cxcDueDate || '';

            if (collectRoute === 'direct_to_lender') {
                const allocs = buildBridgeAllocations(false);
                const useExtraMode = allocs.length > 0 && allocs.every(a => a.mode === 'extraordinary');
                const directTx = {
                    id: collectId,
                    monthId: mId,
                    type: 'transfer',
                    status: 'closed',
                    account: accountId,
                    toAccount: targetLiabId,
                    description: descVal || `Pago directo de ${info.name} a ${entityName}`,
                    amount: effCap,
                    date: dateFmt,
                    isAdjustment: false,
                    paymentMode: useExtraMode ? 'extraordinary' : 'installments',
                    ...(useExtraMode ? { extraStrategy: 'reduce_term' } : {}),
                    allocatedItems: allocs,
                    ...(effInt > 0 ? { thirdPartyInterestAssumed: effInt } : {}),
                    ...(prevDueSaved ? { prevCxcDueDate: prevDueSaved } : {})
                };
                financeData.transactions.push(directTx);
                if (typeof window.applyTransferAllocatedItems === 'function') {
                    window.applyTransferAllocatedItems(directTx, now);
                }
            } else {
                const collectTx = {
                    id: collectId,
                    monthId: mId,
                    type: 'transfer',
                    status: 'closed',
                    account: accountId,
                    toAccount: destAccId,
                    description: descVal || `Abono de ${info.name} para ${entityName}`,
                    amount: effCap,
                    date: dateFmt,
                    isAdjustment: false,
                    ...(effInt > 0 ? { thirdPartyInterestAssumed: effInt } : {}),
                    ...(prevDueSaved ? { prevCxcDueDate: prevDueSaved } : {})
                };
                financeData.transactions.push(collectTx);

                if (effInt > 0) {
                    financeData.transactions.push({
                        id: nextId(4),
                        monthId: mId,
                        type: 'income',
                        status: 'closed',
                        account: destAccId,
                        category: 'Otros Ingresos',
                        subcategory: 'Reembolso',
                        description: `Intereses/cargos cubiertos por ${info.name} (${entityName})`,
                        amount: effInt,
                        date: dateFmt,
                        isAdjustment: false,
                        isRefund: true,
                        refundCategory: intCatName,
                        refundSubcategory: 'General',
                        tags: ['reembolso'],
                        parentId: collectId
                    });
                }

                if (autoPayLenderNow && targetLiabId) {
                    const allocs = buildBridgeAllocations(true);
                    const useExtraMode = allocs.length > 0 && allocs.every(a => a.mode === 'extraordinary');
                    const ownWaivedInt = (bInfo.anyWaiveInterest && bInfo.nextBankInterestTotal > 0) ? round2(bInfo.nextBankInterestTotal) : 0;
                    const totalBankInterestOut = round2(effInt + ownWaivedInt);
                    const payLiabId = nextId(10);

                    const payLiabTx = {
                        id: payLiabId,
                        monthId: mId,
                        type: 'transfer',
                        status: 'closed',
                        account: destAccId,
                        toAccount: targetLiabId,
                        description: `Pago ${entityName} (cuota de ${info.name})`,
                        amount: effCap,
                        ...(totalBankInterestOut > 0 ? { extraCharges: totalBankInterestOut } : {}),
                        date: dateFmt,
                        isAdjustment: false,
                        paymentMode: useExtraMode ? 'extraordinary' : 'installments',
                        ...(useExtraMode ? { extraStrategy: 'reduce_term' } : {}),
                        allocatedItems: allocs,
                        parentId: collectId
                    };
                    financeData.transactions.push(payLiabTx);
                    if (typeof window.applyTransferAllocatedItems === 'function') {
                        window.applyTransferAllocatedItems(payLiabTx, now);
                    }

                    if (totalBankInterestOut > 0) {
                        financeData.transactions.push({
                            id: nextId(16),
                            monthId: mId,
                            type: 'expense',
                            status: 'closed',
                            account: destAccId,
                            category: intCatName,
                            subcategory: 'General',
                            description: `Intereses / Cargos (${entityName} - ${info.name})`,
                            amount: totalBankInterestOut,
                            date: dateFmt,
                            isAdjustment: false,
                            isInterestCharge: true,
                            linkedToTransfer: payLiabId,
                            parentId: collectId
                        });
                    }

                    if (typeof calculateTransactionGmf === 'function') {
                        const totalOutFromBank = round2(effCap + totalBankInterestOut);
                        const gmfRes = calculateTransactionGmf({
                            accountId: destAccId,
                            amount: totalOutFromBank,
                            type: 'transfer',
                            toAccountId: targetLiabId,
                            dateObj: now,
                            excludeTxId: payLiabId
                        });
                        if (gmfRes.applies && gmfRes.gmfAmount > 0) {
                            const taxCat = (financeData.categories?.expense || []).find(c => /impuesto|bancari|financiero/i.test(c.name));
                            financeData.transactions.push({
                                id: nextId(22),
                                monthId: mId,
                                type: 'expense',
                                status: 'closed',
                                account: destAccId,
                                category: taxCat ? taxCat.name : 'Impuestos / 4x1000',
                                subcategory: '4x1000 (GMF)',
                                description: `4x1000 (GMF): Pago ${entityName}`,
                                amount: gmfRes.gmfAmount,
                                date: dateFmt,
                                isAdjustment: false,
                                isGmfTax: true,
                                parentId: collectId
                            });
                        }
                    }
                }
            }

            if (isFullPay) {
                acc.cxcDueDate = '';
            } else if (typeof getCxcBridgeQuotaSnapshot === 'function') {
                const nextSnap = getCxcBridgeQuotaSnapshot(accountId, null, now);
                if (nextSnap.hasActiveBridge && nextSnap.nextDueDateStr) {
                    acc.cxcDueDate = nextSnap.nextDueDateStr;
                }
            }

            if (typeof syncCxcRealizedIncomes === 'function') syncCxcRealizedIncomes(accountId);
            localStorage.setItem('myFinances', JSON.stringify(financeData));

            if (typeof window.playLumenTxSound === 'function') {
                window.playLumenTxSound(collectRoute === 'direct_to_lender' ? 'transfer' : 'income');
            }
            updateDashboard();
            if (typeof renderReceivablesBreakdown === 'function') renderReceivablesBreakdown();

            const detailOpen = !document.getElementById('account-detail-view')?.classList.contains('hidden');
            const activeDetailId = document.getElementById('reconcile-account-id')?.value;
            if (detailOpen && String(activeDetailId) === String(accountId) && typeof openAccountDetail === 'function') {
                openAccountDetail(accountId, returnOrigin);
            }

            window.showLumenToast?.(
                collectRoute === 'direct_to_lender'
                    ? `Pago directo a ${entityName} registrado (${formatMoney(receivedAmt)})`
                    : `Cobro registrado (${formatMoney(receivedAmt)})`,
                'success'
            );
            return true;
        }
    });
};

document.getElementById('quick-action-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseMoneyInput(document.getElementById('quick-action-amount')?.value);
    const accountId = document.getElementById('quick-action-account')?.value || '';
    const categoryVal = document.getElementById('quick-action-category')?.value || '';
    const descVal = document.getElementById('quick-action-desc')?.value.trim() || '';

    if (typeof quickActionHandler === 'function') {
        const ok = quickActionHandler(amount, accountId, categoryVal, descVal);
        if (ok === false) return;
    }
    hasUnsavedChanges = false;
    quickActionHandler = null;
    quickActionLiveUpdater = null;
    document.getElementById('quick-action-modal')?.classList.add('hidden');
});

// --- 3.5 FUNCIONES EXPERIMENTALES (SIN CREDENCIALES ESTATICAS EN CODIGO) ---
localStorage.removeItem('myFinancesGodKey');

if (localStorage.getItem('myFinancesExclusiveMode') === 'true') {
    document.body.classList.add('exclusive-mode-active');
    setTimeout(() => {
        const switchEl = document.getElementById('profile-exclusive-mode');
        if (switchEl) switchEl.checked = true;
    }, 500);
}

document.getElementById('btn-change-god-key')?.classList.add('hidden');

document.getElementById('profile-exclusive-mode')?.addEventListener('change', (e) => {
    if (e.target.checked) {
        localStorage.setItem('myFinancesExclusiveMode', 'true');
        document.body.classList.add('exclusive-mode-active');
        alert('Funciones experimentales activadas.');
    } else {
        localStorage.removeItem('myFinancesExclusiveMode');
        document.body.classList.remove('exclusive-mode-active');
        alert('Funciones experimentales ocultas.');
    }
});

// --- MODAL BENTO Y MOTOR CONECTADO PARA RESPALDOS CIFRADOS (.LUMEN) ---
window.openLumenBackupPasswordModal = ({ mode = 'export', fileName = '', title = '', description = '', labelText = '', submitText = '' } = {}) => {
    return new Promise((resolve) => {
        let modalEl = document.getElementById('bento-backup-pass-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'bento-backup-pass-modal';
            modalEl.className = 'modal hidden';
            modalEl.style.cssText = 'z-index: 9997; align-items: center; justify-content: center; padding: 18px;';
            document.body.appendChild(modalEl);

            let backdropDown = false;
            modalEl.addEventListener('pointerdown', (e) => { backdropDown = (e.target === modalEl); });
            modalEl.addEventListener('click', (e) => {
                if (e.target === modalEl && backdropDown && typeof modalEl._cancelBackupPrompt === 'function') {
                    e.stopPropagation();
                    modalEl._cancelBackupPrompt();
                }
                backdropDown = false;
            });
        }

        const escM = window.escapeHtml || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
        const isExport = mode === 'export';
        const safeFile = escM(fileName);
        const modalTitle = escM(title || (isExport ? 'Cifrar copia de seguridad' : 'Desbloquear respaldo cifrado'));
        const modalDesc = description
            ? escM(description).replace(/&lt;(\/?b)&gt;/gi, '<$1>')
            : (isExport
                ? 'Crea una contraseña de al menos 6 caracteres para proteger tu archivo <b>.lumen</b>. La necesitarás cuando quieras restaurarlo.'
                : `Ingresa la contraseña con la que protegiste el archivo <b>${safeFile || '.lumen'}</b>.`);
        const passLabel = escM(labelText || 'Contraseña del archivo');
        const btnSubmit = escM(submitText || (isExport ? 'Cifrar y descargar' : 'Desbloquear'));

        modalEl.innerHTML = `
            <div class="modal-content" style="max-width: 390px; width: 100%; border-radius: 24px; padding: 22px 20px;">
                <div class="modal-header" style="margin-bottom: 10px;">
                    <div style="display:flex; align-items:center; gap:10px;">
                        <span class="drawer-icon-box" style="width:36px; height:36px; background:var(--accent-soft); color:var(--accent); flex-shrink:0;">
                            ${typeof renderIcon === 'function' ? renderIcon('lock', 18) : ''}
                        </span>
                        <div>
                            <h3 style="margin:0; font-size:max(16px, 1rem);">${modalTitle}</h3>
                            <small style="color:var(--text-muted); font-size:0.6875rem;">AES-256-GCM + PBKDF2</small>
                        </div>
                    </div>
                </div>
                <p style="font-size:0.7812rem; color:var(--text-muted); line-height:1.45; margin-bottom:12px;">
                    ${modalDesc}
                </p>
                <form id="bento-backup-pass-form" class="data-form">
                    <div class="form-group" style="margin-bottom:10px;">
                        <label>${passLabel}</label>
                        <input type="password" id="bento-backup-pass-1" minlength="6" autocomplete="new-password" placeholder="Mínimo 6 caracteres" required>
                    </div>
                    ${isExport ? `
                    <div class="form-group" style="margin-bottom:10px;">
                        <label>Confirmar contraseña</label>
                        <input type="password" id="bento-backup-pass-2" minlength="6" autocomplete="new-password" placeholder="Repite la contraseña" required>
                    </div>` : ''}
                    <p id="bento-backup-pass-err" class="auth-error hidden" style="margin-bottom:10px;"></p>
                    <div class="form-row modal-actions-row" style="margin-top:4px;">
                        <button type="button" id="btn-cancel-backup-pass" class="btn btn-secondary">Cancelar</button>
                        <button type="submit" class="btn btn-primary">${btnSubmit}</button>
                    </div>
                </form>
            </div>
        `;

        let settled = false;
        const cleanup = (val) => {
            if (settled) return;
            settled = true;
            modalEl._cancelBackupPrompt = null;
            modalEl.classList.add('hidden');
            modalEl.innerHTML = '';
            resolve(val);
        };
        modalEl._cancelBackupPrompt = () => cleanup(null);

        modalEl.querySelector('#btn-cancel-backup-pass')?.addEventListener('click', () => cleanup(null));
        modalEl.querySelector('#bento-backup-pass-form')?.addEventListener('submit', (ev) => {
            ev.preventDefault();
            const p1 = modalEl.querySelector('#bento-backup-pass-1')?.value || '';
            const p2 = modalEl.querySelector('#bento-backup-pass-2')?.value || '';
            const errEl = modalEl.querySelector('#bento-backup-pass-err');
            if (p1.length < 6) {
                if (errEl) { errEl.textContent = 'Usa al menos 6 caracteres.'; errEl.classList.remove('hidden'); }
                return;
            }
            if (isExport && p1 !== p2) {
                if (errEl) { errEl.textContent = 'Las contraseñas no coinciden.'; errEl.classList.remove('hidden'); }
            return;
        }
            cleanup(p1);
        });

        modalEl.classList.remove('hidden');
        setTimeout(() => modalEl.querySelector('#bento-backup-pass-1')?.focus(), 80);
    });
};

window.paintBeforeHeavyCrypto = () => new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
    } else {
        setTimeout(resolve, 16);
    }
});

window.downloadLumenFile = async ({
    content = '',
    blob = null,
    fileName = 'archivo_lumen.txt',
    mimeType = 'application/octet-stream',
    fallbackName = 'archivo_lumen.txt'
} = {}) => {
    const safeName = window.LumenSecurity?.sanitizeFileName
        ? window.LumenSecurity.sanitizeFileName(fileName, fallbackName)
        : String(fileName || fallbackName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 90);

    const fileBlob = blob instanceof Blob ? blob : new Blob([content], { type: mimeType });
    const isCapacitorNative = Boolean(window.Capacitor?.isNativePlatform?.());
    const ua = navigator.userAgent || '';
    const isIosDevice = /iPhone|iPad|iPod/i.test(ua)
        || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
    const isIosStandalonePwa = !isCapacitorNative && isIosDevice && (
        window.navigator.standalone === true
        || Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches)
    );

    // En iOS PWA instalada, Web Share API con archivos evita descargas bloqueadas o vistas crudas en WebKit
    if (isIosStandalonePwa && typeof File === 'function' && typeof navigator.share === 'function') {
        try {
            const shareFile = new File([fileBlob], safeName, { type: fileBlob.type || mimeType });
            const canShareFile = typeof navigator.canShare === 'function'
                ? navigator.canShare({ files: [shareFile] })
                : false;
            if (canShareFile) {
                await navigator.share({ files: [shareFile], title: safeName });
                return { ok: true, method: 'ios-share', fileName: safeName };
            }
        } catch (err) {
            if (err && err.name === 'AbortError') {
                return { ok: true, method: 'ios-share-cancelled', fileName: safeName };
            }
            // Si expiro el gesto de usuario tras PBKDF2 o fallo Web Share, cae al enlace <a download>
        }
    }

    // Ruta estandar (Escritorio Chrome/Edge/Safari, iOS Safari y puente Capacitor Filesystem en app-native-fx.js)
    const url = URL.createObjectURL(fileBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // Diferir revokeObjectURL evita que Safari/WebKit aborte la lectura del Blob antes de descargar
    setTimeout(() => {
        try { URL.revokeObjectURL(url); } catch (_) {}
    }, 10000);

    return { ok: true, method: isCapacitorNative ? 'capacitor-anchor' : 'blob-anchor', fileName: safeName };
};

window.runLumenEncryptedExport = async () => {
    const exportBtn = document.getElementById('btn-export-data');
    const origExportHtml = exportBtn ? exportBtn.innerHTML : '';
    let markedBusy = false;
    try {
        const dbData = localStorage.getItem('myFinances');
        if (!dbData) { alert('No hay datos para exportar.'); return; }
        const password = await window.openLumenBackupPasswordModal({ mode: 'export' });
        if (!password) return;

        if (exportBtn) {
            markedBusy = true;
            exportBtn.disabled = true;
            exportBtn.classList.add('is-busy-crypto');
            exportBtn.innerHTML = '<span>Cifrando respaldo...</span>';
            await window.paintBeforeHeavyCrypto();
        }

        const encryptedPayload = await window.LumenSecurity.exportEncryptedBackup(password);
        const rawName = `Lumen_Respaldo_${new Date().toLocaleDateString('en-CA')}.lumen`;
        const dlRes = await window.downloadLumenFile({
            content: encryptedPayload,
            fileName: rawName,
            mimeType: 'application/octet-stream',
            fallbackName: 'Lumen_Respaldo.lumen'
        });
        if (dlRes?.method !== 'ios-share-cancelled') {
            const fData = JSON.parse(dbData);
            const nowBackupTs = Date.now();
            fData.lastBackupDate = nowBackupTs;
            if (!fData.preferences || typeof fData.preferences !== 'object') fData.preferences = {};
            fData.preferences.hasExportedBackup = true;
            financeData.lastBackupDate = nowBackupTs;
            if (!financeData.preferences || typeof financeData.preferences !== 'object') financeData.preferences = {};
            financeData.preferences.hasExportedBackup = true;
            localStorage.setItem('myFinances', JSON.stringify(fData));
        }
        if (typeof updateDashboard === 'function') updateDashboard();
    } catch (err) {
        alert(err?.message || 'Error al generar el respaldo cifrado.');
    } finally {
        if (exportBtn && markedBusy) {
            exportBtn.innerHTML = origExportHtml;
            exportBtn.disabled = false;
            exportBtn.classList.remove('is-busy-crypto');
        }
    }
};

window.runLumenEncryptedImport = async (file) => {
    if (!file) return null;
    if (file.size > 75 * 1024 * 1024) {
        throw new Error('El archivo supera el tamano maximo seguro (75 MB).');
    }
    const rawText = await file.text();
    let parsedEnvelope = null;
    try { parsedEnvelope = JSON.parse(rawText); } catch {
        throw new Error('El archivo seleccionado no tiene un formato de respaldo valido.');
    }

    let password = '';
    if (parsedEnvelope && parsedEnvelope.lumenEncryptedBackup) {
        password = await window.openLumenBackupPasswordModal({ mode: 'import', fileName: file.name });
        if (!password) return null;
    }

    const importBtn = document.getElementById('btn-import-trigger');
    const origImportHtml = importBtn ? importBtn.innerHTML : '';
    const isEncrypted = Boolean(parsedEnvelope && parsedEnvelope.lumenEncryptedBackup);
    if (importBtn && isEncrypted) {
        importBtn.disabled = true;
        importBtn.classList.add('is-busy-crypto');
        importBtn.innerHTML = '<span>Descifrando respaldo...</span>';
        await window.paintBeforeHeavyCrypto();
    }
    try {
        const res = await window.LumenSecurity.importEncryptedBackup(rawText, password);
        return res.bundle;
    } finally {
        if (importBtn && isEncrypted) {
            importBtn.innerHTML = origImportHtml;
            importBtn.disabled = false;
            importBtn.classList.remove('is-busy-crypto');
        }
    }
};

// --- MODAL UNIVERSAL DE AVISOS (REEMPLAZA ALERT NATIVO DEL SISTEMA) ---
window.openBentoAlertModal = (rawMessage, options = {}) => {
    const text = String(rawMessage ?? '').trim();
    if (!text) return;

    const lower = text.toLowerCase();
    const isSuccess = /copiad[oa]|concedido|actualizado|desactivad[oa]s|exitos[oa]|guardad[oa]|listo/i.test(lower);
    const isComingSoon = /\[próximamente\]/i.test(text);
    const cleanText = text.replace(/^\[Próximamente\]\s*/i, '');

    const escAlertOpt = window.escapeHtml || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const title = escAlertOpt(options.title || (isSuccess ? '¡Listo!' : (isComingSoon ? 'Próximamente' : 'Atención')));
    const btnText = escAlertOpt(options.buttonText || 'Entendido');

    let iconBg = 'rgba(245, 158, 11, 0.14)';
    let iconColor = '#f59e0b';
    let iconSvg = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;

    if (isSuccess) {
        iconBg = 'var(--positive-bg, rgba(16, 185, 129, 0.14))';
        iconColor = 'var(--positive)';
        iconSvg = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
    } else if (isComingSoon) {
        iconBg = 'var(--accent-soft)';
        iconColor = 'var(--accent)';
        iconSvg = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;
    }

    let modalEl = document.getElementById('bento-alert-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'bento-alert-modal';
        modalEl.className = 'modal hidden';
        modalEl.style.cssText = 'z-index: 9998; align-items: center; justify-content: center; padding: 18px;';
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

    const safeHtml = cleanText
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');

    modalEl.innerHTML = `
        <div class="modal-content" style="width: 100%; max-width: 360px; height: auto; min-height: 0; margin: auto; border-radius: 26px; padding: 24px 20px 20px 20px; text-align: center; box-shadow: 0 20px 45px rgba(0, 0, 0, 0.22); border: 1px solid var(--border-color); background: var(--modal-bg);">
            <div style="width: 52px; height: 52px; border-radius: 16px; background: ${iconBg}; color: ${iconColor}; display: flex; align-items: center; justify-content: center; margin: 0 auto 12px auto;">
                ${iconSvg}
            </div>
            <h3 style="margin: 0 0 8px 0; font-size: 1.125rem; font-weight: 800; color: var(--text-main); letter-spacing: -0.2px;">${title}</h3>
            <p style="margin: 0 0 18px 0; font-size: 0.8438rem; color: var(--text-muted); line-height: 1.5;">${safeHtml}</p>
            <button type="button" id="btn-close-bento-alert" class="btn btn-primary" style="width: 100%; padding: 13px 16px; font-size: 0.875rem; font-weight: 700; border-radius: 14px;">${btnText}</button>
        </div>
    `;

    modalEl.classList.remove('hidden');
    const closeBtn = modalEl.querySelector('#btn-close-bento-alert');
    if (closeBtn) {
        closeBtn.onclick = (e) => {
            e.stopPropagation();
            modalEl.classList.add('hidden');
        };
        setTimeout(() => closeBtn.focus(), 40);
    }
};

window.alert = (message) => {
    window.openBentoAlertModal(message);
};

// --- MODO DEMO ---
const applyDemoData = () => {
    const d = new Date();
    const curY = d.getFullYear();
    const curM = d.getMonth();
    const pad = (n) => String(n).padStart(2, '0');
    const curId = `${curY}-${pad(curM + 1)}`;
    const now = d.getTime();

    const buildDemoDate = (daysAgo, seqOffset) => {
        const safeDay = Math.max(1, d.getDate() - daysAgo);
        const dt = new Date(curY, curM, safeDay, 12, 0, seqOffset);
        return { id: dt.getTime(), label: `${safeDay} ${getShortMonthLabel(dt)}` };
    };
    const dm1 = buildDemoDate(20, 1), dm2 = buildDemoDate(18, 2), dm3 = buildDemoDate(15, 3);
    const dm4 = buildDemoDate(10, 4), dm5 = buildDemoDate(5, 5), dm6 = buildDemoDate(2, 6), dm7 = buildDemoDate(0, 7);

    const dTrans = [
        { id: dm1.id, monthId: curId, type: 'income', status: 'closed', account: 'Efectivo', category: 'Salario / Nómina', description: 'Pago de quincena', amount: 1500000, date: dm1.label },
        { id: dm2.id, monthId: curId, type: 'expense', status: 'closed', account: 'Efectivo', category: 'Vivienda y Servicios', description: 'Arriendo', amount: 800000, date: dm2.label },
        { id: dm3.id, monthId: curId, type: 'expense', status: 'closed', account: 'Efectivo', category: 'Alimentación', description: 'Supermercado mensual', amount: 250000, date: dm3.label },
        { id: dm4.id, monthId: curId, type: 'expense', status: 'closed', account: 'Efectivo', category: 'Transporte', description: 'Gasolina', amount: 60000, date: dm4.label },
        { id: dm5.id, monthId: curId, type: 'expense', status: 'closed', account: 'Demo_CC', category: 'Alimentación', description: 'Restaurante', amount: 85000, date: dm5.label },
        { id: dm6.id, monthId: curId, type: 'expense', status: 'closed', account: 'Demo_CC', category: 'Entretenimiento', description: 'Cine', amount: 45000, date: dm6.label },
        { id: dm7.id, monthId: curId, type: 'expense', status: 'pending', account: 'Efectivo', category: 'Salud', description: 'Cita médica (agendada)', amount: 40000, date: 'Mañana' }
    ];

    financeData.customAccounts = [
        { id: 'Efectivo', name: 'Cuenta Nómina', category: 'asset', isDefault: true, showWhenZero: false },
        { id: 'Demo_CC', name: 'Tarjeta Crédito Clásica', category: 'credit_card', isDefault: false, creditLimit: 2000000, cutoffDay: 15, paymentDay: 30, rate: 2.1, rateType: 'monthly' },
        { id: 'Demo_Debt', name: 'Crédito Vehículo', category: 'debt', debtType: 'fixed', isDefault: false, debtOriginal: 15000000, debtTotalQuotes: 48, debtPaidQuotes: 12, debtRate: 1.8, debtRateType: 'monthly', debtMonthlyPayment: 420000, paymentDay: 5 }
    ];
    
    financeData.pockets = [
        { id: 'Demo_Pck', name: 'Vacaciones', goal: 2000000, principal: 400000, yields: 12000, activeQuota: 150000, startDate: `${curY}-01-01`, targetDate: `${curY}-12-15` }
    ];

    financeData.subscriptions = [
    {
        id: 'Demo_Sub1',
        name: 'Streaming Video',
        amount: 39900,
        currency: 'COP',
        cycle: 'monthly',
        nextBillingDate: `${curY}-${pad(curM+1)}-${pad(Math.min(28, d.getDate()+3))}`,
        accountId: 'Demo_CC',
        category: 'Entretenimiento',
        subcategory: 'Streaming',
        reserveInBudget: true,
        prorateMode: 'monthly',
        status: 'active',
        lastPaidMonthId: ''
    }
];
const demoEntCat = (financeData.categories?.expense || []).find(c => c.name === 'Entretenimiento');
if (demoEntCat) {
    if (!Array.isArray(demoEntCat.subcategories)) demoEntCat.subcategories = [];
    if (!demoEntCat.subcategories.some(s => s.name === 'Streaming')) {
        demoEntCat.subcategories.push({ name: 'Streaming', limit: 39900, isFixed: true, frequency: 'monthly', startMonth: 0 });
    }
}

    financeData.transactions = dTrans;
    financeData.categoryBudgets = { 'Alimentación': 600000, 'Entretenimiento': 200000, 'Vivienda y Servicios': 900000, 'Transporte': 150000 };
    financeData.isDemoMode = true;

    localStorage.setItem('myFinances', JSON.stringify(financeData));
};

const clearDemoDataAndStart = () => {
    const entCat = (financeData.categories?.expense || []).find(c => stripLeadingEmoji(c.name) === 'Entretenimiento');
    if (entCat && Array.isArray(entCat.subcategories)) {
        entCat.subcategories = entCat.subcategories.filter(s => !(s.name === 'Streaming' && s.limit === 39900));
    }
    financeData = {
        transactions: [],
        customAccounts: [{ id: 'Efectivo', name: 'Efectivo', category: 'asset', isDefault: false, showWhenZero: false }],
        monthlyBudget: 0,
        categoryBudgets: {},
        fixedAssets: [],
        pockets: [],
        subscriptions: [],
        templates: [],
        dismissedAlerts: [],
        lastBackupDate: Date.now(),
        hideZeroAccounts: false,
        categories: financeData.categories,
        preferences: {
            ...(financeData.preferences || {}),
            dashboardWidgetsV2: [...DEFAULT_ACTIVE_DASHBOARD_WIDGETS]
        },
        isDemoMode: false
    };
    widgetOrder = [...DEFAULT_WIDGET_ORDER];
    localStorage.removeItem('myFinancesWidgetOrder');
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    localStorage.removeItem('myFinancesSalary');
    localStorage.removeItem('lumen_cdts_v1');
    localStorage.removeItem('lumenPayrollQuincenaAlert');
    try { window.syncAndroidHomeWidgets?.(); } catch (_) {}
    applyWidgetOrder();
};


globalThis.LumenAppAuthModals = Object.freeze({
    openLumenBackupPasswordModal: window.openLumenBackupPasswordModal,
    paintBeforeHeavyCrypto: window.paintBeforeHeavyCrypto,
    downloadLumenFile: window.downloadLumenFile,
    runLumenEncryptedExport: window.runLumenEncryptedExport,
    runLumenEncryptedImport: window.runLumenEncryptedImport,
    openBentoAlertModal: window.openBentoAlertModal,
    applyDemoData,
    clearDemoDataAndStart,
    showLumenToast: window.showLumenToast,
    openQuickActionModal,
    openCxcCollectAction: window.openCxcCollectAction,
    applyNavBarUI: window.applyNavBarUI,
    syncSystemStatusBarColor: window.syncSystemStatusBarColor,
    applyColorModeUI: window.applyColorModeUI,
    applyThemeUI: window.applyThemeUI,
    syncUserUI,
    presentRecoveryCodeModal,
    initAuthUI,
    initOnboardingCarousel,
    openSafeDeleteModal: window.openSafeDeleteModal,
    forceCloseAllModals: window.forceCloseAllModals,
    attemptCloseModals: window.attemptCloseModals,
    initNativeAndroidBackHandler
});