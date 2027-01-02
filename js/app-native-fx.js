// ============================================================
// JS/APP-NATIVE-FX.JS — PUENTES NATIVOS, AUDIO, NOTIFICACIONES Y MICRO-FX UI
// Propósito único: puente Android Capacitor, motor acústico sintetizado,
// notificaciones locales nativas, guía inicial, widgets Android, FLAG_SECURE,
// encuesta cerrada, revisión de automáticos, morphing, dock GPU y calculadora viva.
// ============================================================

(() => {
// ============================================================
// ANIMACIÓN MORPHING ESTILO iOS (EXPANSIÓN Y REPLIEGUE DESDE EL BOTÓN +)
// ============================================================
(() => {
    if (IS_ANDROID_ENV) return;
    const txModal = document.getElementById('transaction-modal');
    if (!txModal) return;

    const isIosMorphSupported = /iPhone|iPad|iPod/i.test(navigator.userAgent || '') ||
        (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);

    if (!isIosMorphSupported) {
        let androidOpenTimer = null;
        document.addEventListener('lumen:tx-modal-open', () => {
            txModal.classList.remove('tx-android-open');
            if (
                txModal.classList.contains('tx-burst-reopen') ||
                document.body?.classList.contains('no-animations') ||
                window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
            ) {
                return;
            }
            void txModal.offsetWidth;
            txModal.classList.add('tx-android-open');
            if (androidOpenTimer) clearTimeout(androidOpenTimer);
            androidOpenTimer = setTimeout(() => {
                txModal.classList.remove('tx-android-open');
                androidOpenTimer = null;
            }, 240);
        });
        document.addEventListener('lumen:tx-modal-close', () => {
            txModal.classList.remove('tx-android-open');
            if (androidOpenTimer) {
                clearTimeout(androidOpenTimer);
                androidOpenTimer = null;
            }
        });
        return;
    }

    const getSheetEl = () => txModal.querySelector(':scope > .modal-content');
    let lastTriggerEl = null;
    let lastTriggerRect = null;
    let activeOriginRect = null;
    let cachedSheetMetrics = null;
    let wasHidden = txModal.classList.contains('hidden');
    let openAnimTimer = null;
    let closeGhostTimer = null;
    let isInsideOpenOmni = false;

    const isAndroidGpu = /Android/i.test(navigator.userAgent || '');
    const prefersNoMotion = () => Boolean(
        isAndroidGpu ||
        document.body?.classList.contains('no-animations') ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    );

    const getFabRect = () => {
        const fab = document.getElementById('fab-btn');
        if (!fab) return null;
        const r = fab.getBoundingClientRect();
        return (r.width > 0 && r.height > 0) ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
    };

    const getOriginRect = () => {
        if (lastTriggerEl && lastTriggerEl.isConnected) {
            const r = lastTriggerEl.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) return { left: r.left, top: r.top, width: r.width, height: r.height };
        }
        if (lastTriggerRect && lastTriggerRect.width > 0 && lastTriggerRect.height > 0) {
            return lastTriggerRect;
        }
        return getFabRect();
    };

    // Guardar geometría y estilos reales de la hoja mientras está visible (antes de que .hidden la colapse a 0x0)
    const snapshotSheetMetrics = () => {
        if (txModal.classList.contains('hidden')) return;
        const sheet = getSheetEl();
        if (!sheet) return;
        const r = sheet.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;

        const cs = window.getComputedStyle(sheet);
        const scrollEl = sheet.querySelector('#tx-form-scroll-body');
        cachedSheetMetrics = {
            left: r.left,
            top: r.top,
            width: r.width,
            height: r.height,
            border: cs.border,
            background: cs.background,
            boxShadow: cs.boxShadow,
            scrollTop: scrollEl ? scrollEl.scrollTop : 0
        };
    };

    // Registrar desde qué botón o fila se abre el modal, y refrescar snapshot justo antes de cualquier clic de cierre
    const capturePointer = (ev) => {
        if (!txModal.classList.contains('hidden')) {
            snapshotSheetMetrics();
            return;
        }
        const trg = ev.target?.closest?.('#fab-btn, .history-item[data-action="edit-tx"], .btn-confirm-pending, [data-pocket-tx-id]');
        if (!trg) return;
        const r = trg.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
            lastTriggerEl = trg;
            lastTriggerRect = { left: r.left, top: r.top, width: r.width, height: r.height };
        }
    };
    document.addEventListener('pointerdown', capturePointer, true);
    document.addEventListener('click', capturePointer, true);
    document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && !txModal.classList.contains('hidden')) snapshotSheetMetrics();
    }, true);

    const clearGhost = () => {
        if (closeGhostTimer) {
            clearTimeout(closeGhostTimer);
            closeGhostTimer = null;
        }
        document.getElementById('tx-morph-close-ghost')?.remove();
    };

    const computeMorphVars = (originRect, targetRect) => {
        const oCx = originRect.left + originRect.width / 2;
        const oCy = originRect.top + originRect.height / 2;
        const tCx = targetRect.left + targetRect.width / 2;
        const tCy = targetRect.top + targetRect.height / 2;

        const dx = Math.round(oCx - tCx);
        const dy = Math.round(oCy - tCy);
        const isSmallFab = originRect.width <= 96 && originRect.height <= 96;
        const rawScale = isSmallFab
            ? Math.max(0.14, Math.min(0.24, originRect.width / Math.max(1, targetRect.width)))
            : Math.max(0.28, Math.min(0.72, originRect.height / Math.max(1, targetRect.height)));
        const startRadius = isSmallFab ? '140px' : '32px';

        return { dx, dy, scale: Number(rawScale.toFixed(3)), startRadius, isSmallFab };
    };

    const runOpenMorph = () => {
        clearGhost();
        const sheet = getSheetEl();
        if (!sheet) return;

        // Medir en reposo antes de aplicar la clase de apertura
        txModal.classList.remove('tx-morph-open');
        snapshotSheetMetrics();

        if (txModal.classList.contains('tx-burst-reopen') || prefersNoMotion()) return;

        const originRect = getOriginRect();
        if (!originRect || !cachedSheetMetrics) return;

        activeOriginRect = { ...originRect };
        const { dx, dy, scale, startRadius, isSmallFab } = computeMorphVars(activeOriginRect, cachedSheetMetrics);
        txModal.style.setProperty('--tx-morph-x', `${dx}px`);
        txModal.style.setProperty('--tx-morph-y', `${dy}px`);
        txModal.style.setProperty('--tx-morph-s', String(scale));
        txModal.style.setProperty('--tx-morph-r', startRadius);

        const fab = document.getElementById('fab-btn');
        if (fab && isSmallFab) fab.classList.add('tx-fab-morphed');

        void sheet.offsetWidth;
        txModal.classList.add('tx-morph-open');

        if (openAnimTimer) clearTimeout(openAnimTimer);
        openAnimTimer = setTimeout(() => {
            txModal.classList.remove('tx-morph-open');
            snapshotSheetMetrics();
            openAnimTimer = null;
        }, 420);
    };

    const spawnCloseMorphGhost = () => {
        const fab = document.getElementById('fab-btn');
        if (
            prefersNoMotion() ||
            isInsideOpenOmni ||
            txModal.classList.contains('tx-burst-reopen') ||
            window.returnToPocketHistoryId ||
            window.returnToExpenseCategoryDetail
        ) {
            fab?.classList.remove('tx-fab-morphed');
            return;
        }

        const sheet = getSheetEl();
        const originRect = activeOriginRect || getFabRect();
        if (!sheet || !cachedSheetMetrics || !originRect) {
            fab?.classList.remove('tx-fab-morphed');
            return;
        }

        clearGhost();

        const targetRect = cachedSheetMetrics;
        const { dx, dy, scale, startRadius, isSmallFab } = computeMorphVars(originRect, targetRect);

        const ghostOverlay = document.createElement('div');
        ghostOverlay.id = 'tx-morph-close-ghost';
        ghostOverlay.className = 'tx-morph-ghost-overlay';
        ghostOverlay.setAttribute('aria-hidden', 'true');

        const sheetClone = sheet.cloneNode(true);
        const origInputs = sheet.querySelectorAll('input, textarea, select');
        const cloneInputs = sheetClone.querySelectorAll('input, textarea, select');
        origInputs.forEach((inp, idx) => {
            const cInp = cloneInputs[idx];
            if (!cInp) return;
            if (inp.type === 'checkbox' || inp.type === 'radio') cInp.checked = inp.checked;
            else cInp.value = inp.value;
        });

        const cloneScroll = sheetClone.querySelector('#tx-form-scroll-body');
        sheetClone.removeAttribute('id');
        sheetClone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
        sheetClone.classList.add('tx-morph-ghost-sheet');
        sheetClone.style.position = 'fixed';
        sheetClone.style.left = `${targetRect.left}px`;
        sheetClone.style.top = `${targetRect.top}px`;
        sheetClone.style.width = `${targetRect.width}px`;
        sheetClone.style.height = `${targetRect.height}px`;
        sheetClone.style.maxHeight = `${targetRect.height}px`;
        sheetClone.style.margin = '0';
        if (targetRect.border) sheetClone.style.border = targetRect.border;
        if (targetRect.background) sheetClone.style.background = targetRect.background;
        if (targetRect.boxShadow) sheetClone.style.boxShadow = targetRect.boxShadow;

        ghostOverlay.style.setProperty('--tx-morph-x', `${dx}px`);
        ghostOverlay.style.setProperty('--tx-morph-y', `${dy}px`);
        ghostOverlay.style.setProperty('--tx-morph-s', String(scale));
        ghostOverlay.style.setProperty('--tx-morph-r', startRadius);

        ghostOverlay.appendChild(sheetClone);
        document.body.appendChild(ghostOverlay);
        if (cloneScroll && targetRect.scrollTop > 0) cloneScroll.scrollTop = targetRect.scrollTop;

        if (fab && isSmallFab) {
            setTimeout(() => fab.classList.remove('tx-fab-morphed'), 150);
        } else {
            fab?.classList.remove('tx-fab-morphed');
        }

        closeGhostTimer = setTimeout(() => {
            ghostOverlay.remove();
            fab?.classList.remove('tx-fab-morphed');
            closeGhostTimer = null;
        }, 320);
    };

    if (typeof window.openOmniModal === 'function' && !window.openOmniModal._txMorphWrapped) {
        const _origOpenOmni = window.openOmniModal;
        const wrappedOpenOmni = function (...args) {
            isInsideOpenOmni = true;
            try {
                return _origOpenOmni.apply(this, args);
            } finally {
                isInsideOpenOmni = false;
            }
        };
        wrappedOpenOmni._txMorphWrapped = true;
        window.openOmniModal = wrappedOpenOmni;
    }

    // Escucha las transiciones reales de apertura y cierre del despachador único
document.addEventListener('lumen:tx-modal-open', () => {
    wasHidden = false;
    clearGhost();
});
document.addEventListener('lumen:tx-modal-close', () => {
    wasHidden = true;
    txModal.classList.remove('tx-morph-open');
    if (openAnimTimer) {
        clearTimeout(openAnimTimer);
        openAnimTimer = null;
    }
    clearGhost();
    document.getElementById('fab-btn')?.classList.remove('tx-fab-morphed');
});
})();
// ==========================================
// SUITE DE 4 WIDGETS NATIVOS ANDROID (ARRANQUE EN FRÍO + CALIENTE + PRIVACIDAD)
// ==========================================
(() => {
    const ALLOWED_WIDGET_ACTIONS = new Set([
        'expense', 'income', 'transfer', 'lumi',
        'lumi_voice', 'notifications', 'projection', 'widget_settings'
    ]);
    const OPTIN_STORAGE_KEY = 'lumen_android_home_widgets_optin';
    let queuedWidgetAction = null;
    let unlockObserver = null;
    let readinessPollTimer = null;
    let expireTimer = null;
    let syncDebounceTimer = null;
    let lastHandledAction = '';
    let lastHandledAt = 0;

    const getWidgetPlugin = () => window.Capacitor?.Plugins?.LumenWidgets || null;

    const hasNativeWidgetBridge = () => Boolean(
        window.Capacitor?.getPlatform?.() === 'android' && (
            getWidgetPlugin() ||
            (typeof window.AndroidNativeBridge === 'object' &&
                window.AndroidNativeBridge !== null &&
                typeof window.AndroidNativeBridge.syncHomeWidgets === 'function')
        )
    );

    const pushSyncPayloadToNative = (payloadJson) => {
        const plugin = getWidgetPlugin();
        if (plugin && typeof plugin.syncHomeWidgets === 'function') {
            plugin.syncHomeWidgets({ payload: payloadJson }).catch(() => {});
            return;
        }
        try { window.AndroidNativeBridge?.syncHomeWidgets?.(payloadJson); } catch (e) {}
    };

    const pushClearToNative = () => {
        const plugin = getWidgetPlugin();
        if (plugin && typeof plugin.clearHomeWidgetsData === 'function') {
            plugin.clearHomeWidgetsData().catch(() => {});
            return;
        }
        try { window.AndroidNativeBridge?.clearHomeWidgetsData?.(); } catch (e) {}
    };

    const isHomeWidgetsOptedIn = () => localStorage.getItem(OPTIN_STORAGE_KEY) === 'true';

    const clearQueuedWidgetAction = () => {
        queuedWidgetAction = null;
        if (unlockObserver) {
            unlockObserver.disconnect();
            unlockObserver = null;
        }
        if (readinessPollTimer) {
            clearInterval(readinessPollTimer);
            readinessPollTimer = null;
        }
        if (expireTimer) {
            clearTimeout(expireTimer);
            expireTimer = null;
        }
    };

    const isAppReadyForWidgetAction = () => {
        if (!document.body || document.readyState !== 'complete') return false;
        const splashEl = document.getElementById('lumen-splash-screen');
        if (splashEl && splashEl.dataset.dismissed !== '1') return false;
        if (window.LumenSecurity?.isVaultLocked?.()) return false;
        if (document.body.classList.contains('app-locked')) return false;
        const authOverlay = document.getElementById('auth-overlay');
        if (authOverlay && !authOverlay.classList.contains('hidden')) return false;
        return true;
    };

    const openWidgetPrivacySettings = () => {
        if (typeof attemptCloseModals === 'function' && !attemptCloseModals()) return;
        const profModal = document.getElementById('profile-modal');
        const notifView = document.getElementById('profile-notifications-view');
        if (!profModal || !notifView) return;
        ensureAndroidWidgetOptInCard();
        document.getElementById('profile-main-view')?.classList.add('hidden');
        profModal.querySelectorAll('.profile-body').forEach(v => v.classList.add('hidden'));
        notifView.classList.remove('hidden');
        profModal.classList.remove('hidden');
        if (typeof renderNotificationsPrefsUI === 'function') renderNotificationsPrefsUI();
        setTimeout(() => {
            document.getElementById('android-home-widgets-optin-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
    };

    const executeWidgetAction = (action) => {
        if (!ALLOWED_WIDGET_ACTIONS.has(action)) return;
        if (document.visibilityState === 'visible') {
            document.body?.classList.remove('app-bg-shield');
        }
        if (typeof closeSideDrawer === 'function') closeSideDrawer();

        if (action === 'expense' && typeof window.openOmniModal === 'function') {
            window.openOmniModal({ type: 'expense' });
        } else if (action === 'income' && typeof window.openOmniModal === 'function') {
            window.openOmniModal({ type: 'income' });
        } else if (action === 'transfer' && typeof window.openOmniModal === 'function') {
            window.openOmniModal({ type: 'transfer' });
        } else if (action === 'lumi' && typeof window.openLumenAssistant === 'function') {
            window.openLumenAssistant();
        } else if (action === 'lumi_voice') { if (typeof window.triggerLumiVoiceFromEcosystem === 'function') window.triggerLumiVoiceFromEcosystem(); else window.openLumenAssistant?.(); } else if (action === 'notifications') {
        const allowRecurring = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('recurring');
        if (!allowRecurring) {
            if (typeof window.openNotificationsCenter === 'function') window.openNotificationsCenter();
        } else if (typeof window.openSubscriptionsFlow === 'function') {
            window.openSubscriptionsFlow();
        } else if (typeof attemptCloseModals === 'function' && attemptCloseModals()) {
            document.getElementById('subscriptions-modal')?.classList.remove('hidden');
            if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
        }
        } else if (action === 'projection') {
            const allowProj = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('cash_projection_30d');
            if (allowProj && typeof window.openCashProjectionFlow === 'function') {
                window.openCashProjectionFlow('15d');
            } else if (typeof window.hasLumenFeature === 'function' && window.hasLumenFeature('calendar_basic') && typeof window.openFullCalendarModal === 'function') {
                window.openFullCalendarModal();
            } else if (typeof window.switchMainTab === 'function') {
                window.switchMainTab('home');
            }
        } else if (action === 'widget_settings') {
            openWidgetPrivacySettings();
        }
    };

    const tryFlushQueuedWidgetAction = () => {
        if (!queuedWidgetAction || !isAppReadyForWidgetAction()) return;
        const nextAction = queuedWidgetAction;
        clearQueuedWidgetAction();
        setTimeout(() => executeWidgetAction(nextAction), 140);
    };

    const handleWidgetAction = (rawAction) => {
        const action = String(rawAction || '').trim();
        if (!ALLOWED_WIDGET_ACTIONS.has(action)) return false;

        const nowMs = Date.now();
        if (action === lastHandledAction && (nowMs - lastHandledAt) < 900) {
            return true;
        }
        lastHandledAction = action;
        lastHandledAt = nowMs;

        clearQueuedWidgetAction();

        if (isAppReadyForWidgetAction()) {
            requestAnimationFrame(() => executeWidgetAction(action));
            return true;
        }

        // App cerrada o bóveda bloqueada: conservar acción en RAM hasta terminar arranque + desbloqueo
        queuedWidgetAction = action;
        expireTimer = setTimeout(clearQueuedWidgetAction, 90000);

        unlockObserver = new MutationObserver(tryFlushQueuedWidgetAction);
        if (document.body) {
            unlockObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
        }
        const authOverlay = document.getElementById('auth-overlay');
        if (authOverlay) {
            unlockObserver.observe(authOverlay, { attributes: true, attributeFilter: ['class'] });
        }

        readinessPollTimer = setInterval(tryFlushQueuedWidgetAction, 220);
        return true;
    };

    // Punto de entrada directo con confirmación ACK para MainActivity.java (frío y caliente)
    window.__lumenReceiveWidgetAction = (rawAction) => {
        return handleWidgetAction(rawAction) ? 'ACK' : 'IGNORED';
    };

    window.addEventListener('lumen:widget-action', (ev) => {
        handleWidgetAction(ev?.detail?.action);
    });
    window.addEventListener('focus', tryFlushQueuedWidgetAction);
    window.addEventListener('load', tryFlushQueuedWidgetAction);

    const formatPlainCopForWidget = (rawAmount) => {
        const val = typeof round2 === 'function' ? round2(rawAmount || 0) : Number(rawAmount || 0);
        const prefs = (typeof financeData !== 'undefined' && financeData?.preferences) ? financeData.preferences : {};
        const decimals = prefs.decimals !== undefined ? prefs.decimals : 0;
        const symbol = prefs.showCurrencySymbol !== false ? '$ ' : '';
        const abs = Math.abs(val);

        if (typeof financeData !== 'undefined' && financeData?.useCompactNumbers && abs >= 1000000) {
            const mStr = (abs / 1000000).toFixed(decimals > 0 ? Math.min(2, decimals) : 1).replace('.', ',');
            return `${val < 0 ? '-' : ''}${symbol}${mStr}M`;
        }

        const numStr = new Intl.NumberFormat('es-CO', {
            style: 'decimal',
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        }).format(abs);
        return `${val < 0 ? '-' : ''}${symbol}${numStr}`;
    };

    const collectUnifiedDueItemsForWidget = (refNow, currSnap) => {
        const startDay = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate(), 0, 0, 0);
        const currMonthId = typeof getMonthId === 'function' ? getMonthId(startDay) : startDay.toISOString().slice(0, 7);
        const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const calcDiff = (d) => {
            const clean = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0);
            return Math.round((clean.getTime() - startDay.getTime()) / 86400000);
        };
        const cleanTxt = (s) => (typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(String(s || '')) : String(s || '')).trim();

        const list = [];
        const seenKeys = new Set();
        const pushUnique = (key, label, discrete, dueDateObj, diffDays) => {
            if (!label || !dueDateObj || seenKeys.has(key)) return;
            seenKeys.add(key);
            list.push({
                label: label.slice(0, 38),
                discrete,
                dueIso: toIso(dueDateObj),
                diffDays
            });
        };

        const canRec = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('recurring');
        const canAssets = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('fixed_assets');
        const canPending = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('tx_pending');

        (canRec ? (financeData.subscriptions || []) : []).forEach(sub => {
            if (!sub || sub.status !== 'active' || sub.type === 'income' || sub.isPatrimonialOnly || !sub.nextBillingDate) return;
            if (typeof isRecurringExpiredAtDate === 'function' && isRecurringExpiredAtDate(sub, sub.nextBillingDate)) return;
            const [y, m, d] = String(sub.nextBillingDate).split('-').map(Number);
            if (!y || !m || !d) return;
            const dueDt = new Date(y, m - 1, d, 12, 0, 0);
            const dueMId = typeof getMonthId === 'function' ? getMonthId(dueDt) : `${y}-${String(m).padStart(2, '0')}`;
            if (sub.cycle !== 'weekly' && typeof isRecurringPaidInMonth === 'function' && (
                isRecurringPaidInMonth(sub, dueMId) ||
                (String(sub.nextBillingDate).startsWith(currMonthId) && isRecurringPaidInMonth(sub, currMonthId))
            )) return;
            const diff = calcDiff(dueDt);
            if (diff >= -7 && diff <= 30) {
                const name = cleanTxt(sub.name || 'Recurrente');
                pushUnique(`sub_${name.toLowerCase()}_${toIso(dueDt)}`, name, 'Pago fijo', dueDt, diff);
            }
        });

        (financeData.customAccounts || []).filter(a => a.category === 'credit_card' && a.paymentDay && a.notifRule !== 'off').forEach(card => {
            const bal = round2(currSnap?.bals?.[card.id] || 0);
            const nextDue = typeof getNextUnpaidLiabilityCycle === 'function' ? getNextUnpaidLiabilityCycle(card, bal, startDay, 3) : null;
            if (!nextDue || nextDue.diffDays < -7 || nextDue.diffDays > 30) return;
            const cleanCard = cleanTxt(card.name);
            const cardLabel = /^(tc\b|tarjeta\b)/i.test(cleanCard) ? cleanCard : `TC ${cleanCard}`;
            pushUnique(`card_${card.id}`, cardLabel, 'Tarjeta de crédito', nextDue.dueDate, nextDue.diffDays);
        });

        (financeData.customAccounts || []).filter(a => a.category === 'debt' && !a.payrollDeduction && !a.isInformalLoan && !String(a.id || '').startsWith('InformalDebt_') && a.paymentDay && a.notifRule !== 'off').forEach(debt => {
            const bal = round2(currSnap?.bals?.[debt.id] || 0);
            const nextDue = typeof getNextUnpaidLiabilityCycle === 'function' ? getNextUnpaidLiabilityCycle(debt, bal, startDay, 5) : null;
            if (!nextDue || nextDue.diffDays < -7 || nextDue.diffDays > 30) return;
            pushUnique(`debt_${debt.id}`, cleanTxt(debt.name), 'Cuota de crédito', nextDue.dueDate, nextDue.diffDays);
        });

        if (canAssets && typeof getAllUpcomingAssetObligations === 'function') {
        getAllUpcomingAssetObligations(30, startDay).forEach(entry => {
            const dueIso = String(entry?.metrics?.nextDueDate || entry?.obligation?.dueDate || '');
            const [y, m, d] = dueIso.split('-').map(Number);
            if (!y || !m || !d) return;
            const dueDt = new Date(y, m - 1, d, 12, 0, 0);
            const obName = cleanTxt(entry.obligation?.name || 'Obligación');
            const assetName = cleanTxt(entry.assetName || '');
            const fullLabel = assetName ? `${obName} · ${assetName}` : obName;
            const dupSubKey = `sub_${obName.toLowerCase()}_${toIso(dueDt)}`;
            if (seenKeys.has(dupSubKey)) return;
            pushUnique(`ob_${entry.assetId}_${obName.toLowerCase()}`, fullLabel, 'Obligación anual', dueDt, entry.metrics.daysToDue ?? calcDiff(dueDt));
        });
    }

    (canPending ? (financeData.transactions || []) : []).forEach(tx => {
            if (!tx || tx.isDeleted || tx.status !== 'pending' || tx.type !== 'expense') return;
            const txDate = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(tx, startDay) : new Date(tx.id);
            const diff = calcDiff(txDate);
            if (diff >= -5 && diff <= 30) {
                const title = cleanTxt(tx.description || tx.category || 'Pago pendiente');
                pushUnique(`ptx_${tx.id}`, title, 'Pago programado', txDate, diff);
            }
        });

        list.sort((a, b) => a.diffDays - b.diffDays);
        return {
            totalCount: list.length,
            topItems: list.slice(0, 3).map(({ label, discrete, dueIso }) => ({ label, discrete, dueIso }))
        };
    };

    const syncAndroidHomeWidgetsNow = (opts = {}) => {
        if (!hasNativeWidgetBridge()) return;
        if (!isHomeWidgetsOptedIn()) {
            pushClearToNative();
            return;
        }
        if (!isAppReadyForWidgetAction() || typeof financeData === 'undefined') return;

        try {
            const now = new Date();
            const currMonthId = getMonthId(now);
            const currSnap = computeBalancesUpTo(currMonthId);
            const dailyInfo = typeof computeDailyMarginUntilNextPayday === 'function'
                ? computeDailyMarginUntilNextPayday(currMonthId, currSnap, now)
                : (typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(currMonthId, currSnap) : { safeToSpend: 0 });

            const safeToSpend = Number(dailyInfo?.safeToSpend || 0);
            const dailyAllowance = Number(dailyInfo?.dailyAllowance || 0);
            const safeAmount = formatPlainCopForWidget(safeToSpend);
            const safeSubtitle = dailyAllowance > 0
                ? `${formatPlainCopForWidget(dailyAllowance)} / día · ${dailyInfo?.hasSalaryConfig ? `hasta ${dailyInfo.targetShortDate}` : 'fin de mes'}`
                : (safeToSpend > 0 ? 'Disponible libre hoy' : 'Presupuesto ajustado hoy');

            const dueData = collectUnifiedDueItemsForWidget(now, currSnap);
            const globalPriv = localStorage.getItem('myFinancesPrivacyMode') === 'true';

            const payload = {
                optIn: true,
                safeAmount,
                safeSubtitle,
                dueTotalCount: dueData.totalCount,
                dueItems: dueData.topItems,
                globalPrivacy: globalPriv
            };
            if (typeof opts.forceMask === 'boolean') {
                payload.forceMask = opts.forceMask;
            }

            pushSyncPayloadToNative(JSON.stringify(payload));
        } catch (err) {
            console.warn('Widget sync skip:', err);
        }
    };

    window.syncAndroidHomeWidgets = (opts = {}) => {
        if (!hasNativeWidgetBridge()) return;
        if (typeof opts.forceMask === 'boolean') {
            syncAndroidHomeWidgetsNow(opts);
            return;
        }
        clearTimeout(syncDebounceTimer);
        syncDebounceTimer = setTimeout(() => syncAndroidHomeWidgetsNow(opts), 140);
    };

    const ensureAndroidWidgetOptInCard = () => {
        if (!hasNativeWidgetBridge()) return;
        const notifView = document.getElementById('profile-notifications-view');
        if (!notifView || document.getElementById('android-home-widgets-optin-card')) {
            const chkExisting = document.getElementById('android-home-widgets-optin-toggle');
            if (chkExisting) chkExisting.checked = isHomeWidgetsOptedIn();
            return;
        }

        const card = document.createElement('div');
        card.id = 'android-home-widgets-optin-card';
        card.setAttribute('data-min-mode', 'intermediate');
        card.style.cssText = 'padding:14px; border-radius:16px; border:1px solid var(--border-color); background:var(--card-inner-bg); margin-top:12px;';
        card.innerHTML = `
            <label style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px; cursor:pointer;">
                <div style="min-width:0;">
                    <strong style="display:block; font-size:0.8438rem; font-weight:800; color:var(--text-main); margin-bottom:3px;">
                        Widgets informativos en pantalla de inicio
                    </strong>
                    <small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.42;">
                        Permite mostrar tu <b>Libre Seguro Hoy</b> y tus <b>Próximos Vencimientos</b> (sin saldos) en los widgets 4×2 de Android. Incluye botón de ojo en el escritorio para ocultar datos al instante.
                    </small>
                </div>
                <input type="checkbox" id="android-home-widgets-optin-toggle" style="width:20px; height:20px; accent-color:var(--accent); flex-shrink:0; margin-top:2px;">
            </label>
        `;
        notifView.appendChild(card);

        const toggle = card.querySelector('#android-home-widgets-optin-toggle');
        if (toggle) {
            toggle.checked = isHomeWidgetsOptedIn();
            toggle.addEventListener('change', (e) => {
                const enabled = Boolean(e.target.checked);
                localStorage.setItem(OPTIN_STORAGE_KEY, enabled ? 'true' : 'false');
                if (enabled) {
                    syncAndroidHomeWidgetsNow({ forceMask: localStorage.getItem('myFinancesPrivacyMode') === 'true' });
                    window.showLumenToast?.('Widgets de escritorio activados', 'success');
                } else {
                    pushClearToNative();
                    window.showLumenToast?.('Datos retirados de los widgets de escritorio', 'info');
                }
            });
        }
    };

    if (typeof window.updateDashboard === 'function' && !window.updateDashboard._androidWidgetsWrapped) {
        const _origUpdateDash = window.updateDashboard;
        const wrappedWidgetDash = function (...args) {
            const res = _origUpdateDash.apply(this, args);
            ensureAndroidWidgetOptInCard();
            window.syncAndroidHomeWidgets?.();
            return res;
        };
        wrappedWidgetDash._androidWidgetsWrapped = true;
        window.updateDashboard = wrappedWidgetDash;
    }

    document.getElementById('toggle-privacy-btn')?.addEventListener('click', () => {
        setTimeout(() => {
            const privNow = localStorage.getItem('myFinancesPrivacyMode') === 'true';
            window.syncAndroidHomeWidgets?.({ forceMask: privNow });
        }, 40);
    });

    document.getElementById('menu-notifications-btn')?.addEventListener('click', () => {
        setTimeout(ensureAndroidWidgetOptInCard, 30);
    });

    window.addEventListener('lumen:mode-changed', () => {
        window.syncAndroidHomeWidgets?.();
    });

    ['btn-wipe-data', 'btn-wipe-data-fallback', 'btn-clear-demo'].forEach(btnId => {
        document.getElementById(btnId)?.addEventListener('click', () => {
            setTimeout(() => {
                if (!localStorage.getItem('myFinancesAuth')) {
                    pushClearToNative();
                }
            }, 400);
        });
    });

    const bootNativeWidgetsBridge = async () => {
        ensureAndroidWidgetOptInCard();
        const plugin = getWidgetPlugin();
        if (plugin && typeof plugin.consumePendingAction === 'function') {
            try {
                const res = await plugin.consumePendingAction();
                if (res?.action) handleWidgetAction(res.action);
            } catch (e) {}
        } else {
            try { window.AndroidNativeBridge?.requestPendingWidgetAction?.(); } catch (e) {}
        }
        window.syncAndroidHomeWidgets?.();
    };

    if (document.readyState === 'complete') {
        setTimeout(bootNativeWidgetsBridge, 120);
    } else {
        window.addEventListener('load', () => setTimeout(bootNativeWidgetsBridge, 120), { once: true });
    }
})();
// ==========================================
// CONTROL NATIVO DE CAPTURAS DE PANTALLA EN ANDROID (FLAG_SECURE)
// ==========================================
(() => {
    const hasNativeScreenshotBridge = () => Boolean(
        window.AndroidNativeBridge &&
        typeof window.AndroidNativeBridge.setScreenshotsAllowed === 'function' &&
        typeof window.AndroidNativeBridge.isScreenshotsAllowed === 'function'
    );

    const updateScreenshotHintCopy = (hintEl, allowed) => {
        if (!hintEl) return;
        hintEl.textContent = allowed
            ? 'Permitidas en este equipo. Usa el Ojo arriba si vas a compartir una imagen.'
            : 'Bloqueadas por defecto. Actívalo si necesitas tomar o enviar una captura.';
    };

    const syncAndroidScreenshotToggleUI = () => {
        if (!hasNativeScreenshotBridge()) {
            document.getElementById('lumen-android-screenshot-row')?.remove();
            return;
        }
        const secView = document.getElementById('profile-security-view');
        const pinForm = document.getElementById('profile-pin-form');
        if (!secView || !pinForm) return;

        let row = document.getElementById('lumen-android-screenshot-row');
        if (!row) {
            row = document.createElement('div');
            row.id = 'lumen-android-screenshot-row';
            row.style.cssText = 'margin-top:14px; padding-top:12px; border-top:1px dashed var(--border-color);';
            row.innerHTML = `
                <div class="switch-row" style="margin:0; padding:10px 12px; background:var(--bg-base); border:1px solid var(--border-color); border-radius:12px;">
                    <div style="display:flex; align-items:center; gap:9px; min-width:0; padding-right:8px;">
                        <span style="color:var(--text-main); flex-shrink:0; display:inline-flex;">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/>
                                <circle cx="12" cy="13" r="3"/>
                            </svg>
                        </span>
                        <div style="min-width:0;">
                            <strong style="display:block; font-size:0.75rem; color:var(--text-main);">Permitir capturas de pantalla</strong>
                            <small id="profile-allow-screenshots-hint" style="display:block; font-size:0.6562rem; color:var(--text-muted); line-height:1.35;"></small>
                        </div>
                    </div>
                    <label class="switch" style="flex-shrink:0;">
                        <input type="checkbox" id="profile-allow-screenshots-toggle">
                        <span class="slider"></span>
                    </label>
                </div>
            `;
            pinForm.insertAdjacentElement('afterend', row);

            const toggleEl = row.querySelector('#profile-allow-screenshots-toggle');
            const hintEl = row.querySelector('#profile-allow-screenshots-hint');
            toggleEl?.addEventListener('change', (ev) => {
                if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList.contains('app-locked')) {
                    ev.target.checked = !ev.target.checked;
                    return;
                }
                const allow = Boolean(ev.target.checked);
                try {
                    window.AndroidNativeBridge.setScreenshotsAllowed(allow);
                } catch (_) {}
                updateScreenshotHintCopy(hintEl, allow);
                if (typeof window.showLumenToast === 'function') {
                    window.showLumenToast(
                        allow ? 'Capturas permitidas en este dispositivo' : 'Bloqueo de capturas activado',
                        'info'
                    );
                }
            });
        }

        let currentAllowed = false;
        try {
            currentAllowed = Boolean(window.AndroidNativeBridge.isScreenshotsAllowed());
        } catch (_) {}

        const toggleEl = row.querySelector('#profile-allow-screenshots-toggle');
        const hintEl = row.querySelector('#profile-allow-screenshots-hint');
        if (toggleEl) toggleEl.checked = currentAllowed;
        updateScreenshotHintCopy(hintEl, currentAllowed);
    };

    const bootScreenshotControl = () => {
        syncAndroidScreenshotToggleUI();
        const secView = document.getElementById('profile-security-view');
        if (secView && !secView.dataset.screenshotObsBound) {
            secView.dataset.screenshotObsBound = '1';
            new MutationObserver(() => {
                if (!secView.classList.contains('hidden')) {
                    syncAndroidScreenshotToggleUI();
                }
            }).observe(secView, { attributes: true, attributeFilter: ['class'] });
        }
    };

    window.syncAndroidScreenshotToggleUI = syncAndroidScreenshotToggleUI;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootScreenshotControl, { once: true });
    } else {
        bootScreenshotControl();
    }
})();
// ==========================================
// ENCUESTA PRUEBA CERRADA: DÍA 13 CON CADUCIDAD AUTOMÁTICA (30 DIC 2026)
// ==========================================
(() => {
    const STORAGE_KEY = 'lumen_beta_survey_v1';
    const TARGET_DAY_NUMBER = 13; // Día 1 = primera apertura; Día 13 = 12 días calendario después
    const EXPIRES_AT_MS = 0; // Ciclo de encuesta beta cerrada finalizado en release v2.3.2
    const SURVEY_URL = '';

    const toLocalIsoDate = (d = new Date()) => {
        const yr = d.getFullYear();
        const mo = String(d.getMonth() + 1).padStart(2, '0');
        const da = String(d.getDate()).padStart(2, '0');
        return `${yr}-${mo}-${da}`;
    };

    const parseIsoNoonMs = (isoStr) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoStr || ''))) return NaN;
        const [y, m, d] = isoStr.split('-').map(Number);
        return new Date(y, m - 1, d, 12, 0, 0).getTime();
    };

    const isDemoEnvironment = () => Boolean(
        (typeof financeData !== 'undefined' && financeData?.isDemoMode) ||
        /lumen-demo/i.test(window.location?.pathname || '')
    );

    const isVaultOrOverlayBusy = () => {
        if (!document.body) return true;
        if (document.body.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.()) return true;
        const authOverlay = document.getElementById('auth-overlay');
        if (authOverlay && !authOverlay.classList.contains('hidden')) return true;
        if (document.getElementById('lumi-release-banner-overlay')) return true;
        if (typeof isAnyModalOpen === 'function' && isAnyModalOpen()) return true;
        return false;
    };

    const readState = () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    };

    const writeState = (next) => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch (_) {}
    };

    const snoozeUntilTomorrow = (baseState) => {
        const tmr = new Date();
        tmr.setDate(tmr.getDate() + 1);
        writeState({
            ...(baseState || {}),
            firstSeenIso: baseState?.firstSeenIso || toLocalIsoDate(),
            status: 'pending',
            snoozeUntilIso: toLocalIsoDate(tmr)
        });
    };

    const openBetaDay13SurveyModal = (currentState) => {
        if (Date.now() > EXPIRES_AT_MS) return;
        if (document.getElementById('lumen-day13-survey-modal')) return;

        const modal = document.createElement('div');
        modal.id = 'lumen-day13-survey-modal';
        modal.className = 'modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.style.cssText = 'z-index: 2895; align-items: center; justify-content: center; padding: 18px;';

        modal.innerHTML = `
            <div class="modal-content" style="max-width:390px; width:100%; margin:auto; border-radius:24px; padding:22px 18px 18px; text-align:center;">
                <div style="display:flex; justify-content:center; margin-bottom:10px;">
                    <span style="font-size:0.625rem; font-weight:800; letter-spacing:0.5px; text-transform:uppercase; color:var(--accent); background:var(--accent-soft); border:none; border-left:3px solid var(--accent); padding:0.1875rem 0.625rem 0.1875rem 0.5rem; border-radius:0.25rem 0.5rem 0.5rem 0.25rem;">
                        Acceso anticipado · Día 13
                    </span>
                </div>
                <div style="width:46px; height:46px; border-radius:14px; background:color-mix(in srgb, var(--accent) 13%, transparent); color:var(--accent); display:inline-flex; align-items:center; justify-content:center; margin-bottom:10px;">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                        <path d="M8 9h8"/><path d="M8 13h5"/>
                    </svg>
                </div>
                <h3 style="margin:0 0 6px 0; font-size:1.0938rem; font-weight:800; color:var(--text-main); line-height:1.25;">
                    ¿Nos ayudas con unas preguntas rápidas?
                </h3>
                <p style="margin:0 0 16px 0; font-size:0.75rem; color:var(--text-muted); line-height:1.45;">
                    Ya casi cumplimos las 2 semanas de prueba. Tu respuesta es anónima, toma <b>2 minutos</b> y nos ayuda a pulir Lumen antes del lanzamiento oficial.
                </p>
                <div style="display:flex; flex-direction:column; gap:8px;">
                    <a id="btn-day13-survey-go" href="${SURVEY_URL}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="width:100%; box-sizing:border-box; text-decoration:none; display:inline-flex; align-items:center; justify-content:center;">
                        Responder encuesta (2 min)
                    </a>
                    <button type="button" id="btn-day13-survey-later" class="btn btn-secondary" style="width:100%; font-size:0.7812rem;">
                        Recordármelo mañana
                    </button>
                    <button type="button" id="btn-day13-survey-dismiss" style="background:none; border:none; color:var(--text-muted); font-size:0.7188rem; font-weight:700; padding:5px; cursor:pointer;">
                        No volver a mostrar
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        let handled = false;

        const onEscKey = (ev) => {
            if (ev.key === 'Escape' && !handled) {
                snoozeUntilTomorrow(currentState);
                cleanupModal();
            }
        };

        const cleanupModal = () => {
            handled = true;
            document.removeEventListener('keydown', onEscKey);
            modal.remove();
        };

        document.addEventListener('keydown', onEscKey);

        modal.querySelector('#btn-day13-survey-go')?.addEventListener('click', () => {
            writeState({
                ...(currentState || {}),
                firstSeenIso: currentState?.firstSeenIso || toLocalIsoDate(),
                status: 'completed'
            });
            setTimeout(cleanupModal, 120);
        });

        modal.querySelector('#btn-day13-survey-later')?.addEventListener('click', () => {
            snoozeUntilTomorrow(currentState);
            cleanupModal();
        });

        modal.querySelector('#btn-day13-survey-dismiss')?.addEventListener('click', () => {
            writeState({
                ...(currentState || {}),
                firstSeenIso: currentState?.firstSeenIso || toLocalIsoDate(),
                status: 'dismissed'
            });
            cleanupModal();
        });

        modal.addEventListener('click', (ev) => {
            if (ev.target === modal) {
                snoozeUntilTomorrow(currentState);
                cleanupModal();
            }
        });

        new MutationObserver(() => {
            if (!handled && modal.classList.contains('hidden')) {
                snoozeUntilTomorrow(currentState);
                cleanupModal();
            }
        }).observe(modal, { attributes: true, attributeFilter: ['class'] });
    };

    const evaluateBetaDay13Survey = () => {
        if (Date.now() > EXPIRES_AT_MS) {
            try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
            document.getElementById('lumen-day13-survey-modal')?.remove();
            return;
        }
        if (isDemoEnvironment()) return;
        if (!localStorage.getItem('myFinancesAuth')) return;
        if (isVaultOrOverlayBusy()) return;

        const todayIso = toLocalIsoDate();
        let st = readState();

        if (!st || !/^\d{4}-\d{2}-\d{2}$/.test(String(st.firstSeenIso || ''))) {
            st = { firstSeenIso: todayIso, status: 'pending', snoozeUntilIso: '' };
            writeState(st);
            return;
        }

        if (st.status === 'completed' || st.status === 'dismissed') return;
        if (st.snoozeUntilIso && todayIso < st.snoozeUntilIso) return;

        const firstMs = parseIsoNoonMs(st.firstSeenIso);
        const todayMs = parseIsoNoonMs(todayIso);
        if (!Number.isFinite(firstMs) || !Number.isFinite(todayMs)) return;

        const dayNumber = Math.floor((todayMs - firstMs) / 86400000) + 1;
        if (dayNumber >= TARGET_DAY_NUMBER) {
            openBetaDay13SurveyModal(st);
        }
    };

    window.previewBetaDay13SurveyModal = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || Date.now() > EXPIRES_AT_MS) return;
        openBetaDay13SurveyModal(readState() || { firstSeenIso: toLocalIsoDate(), status: 'pending' });
    };

    window.addEventListener('lumen:vault-locked', () => {
        document.getElementById('lumen-day13-survey-modal')?.remove();
    });

    let surveyCheckTimer = null;
        let surveyBodyObs = null;

        const disconnectSurveyObserverIfDone = () => {
            if (!surveyBodyObs) return;
            if (Date.now() > EXPIRES_AT_MS || isDemoEnvironment()) {
                surveyBodyObs.disconnect();
                surveyBodyObs = null;
                return;
            }
            const st = readState();
            if (!st) return;
            const todayIso = toLocalIsoDate();
            const firstMs = parseIsoNoonMs(st.firstSeenIso);
            const todayMs = parseIsoNoonMs(todayIso);
            const dayNum = (Number.isFinite(firstMs) && Number.isFinite(todayMs))
                ? (Math.floor((todayMs - firstMs) / 86400000) + 1)
                : 1;
            if (
                st.status === 'completed' ||
                st.status === 'dismissed' ||
                (st.snoozeUntilIso && todayIso < st.snoozeUntilIso) ||
                dayNum < TARGET_DAY_NUMBER
            ) {
                surveyBodyObs.disconnect();
                surveyBodyObs = null;
            }
        };

        const scheduleCheck = () => {
            if (surveyCheckTimer) clearTimeout(surveyCheckTimer);
            surveyCheckTimer = setTimeout(() => {
                surveyCheckTimer = null;
                evaluateBetaDay13Survey();
                disconnectSurveyObserverIfDone();
            }, 1400);
        };

        const bootSurveyScheduler = () => {
            if (Date.now() > EXPIRES_AT_MS || isDemoEnvironment()) return;
            scheduleCheck();
            if (document.body && (document.body.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.())) {
                surveyBodyObs = new MutationObserver(() => {
                    if (!document.body.classList.contains('app-locked') && !window.LumenSecurity?.isVaultLocked?.()) {
                        scheduleCheck();
                    }
                });
                surveyBodyObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
            }
        };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootSurveyScheduler, { once: true });
    } else {
        bootSurveyScheduler();
    }
})();

// ============================================================
// VENTANA AMIGABLE DE REVISIÓN DE MOVIMIENTOS AUTOMÁTICOS
// ============================================================
(() => {
    const esc = (s) => (window.escapeHtml ? window.escapeHtml(String(s ?? '')) : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
    const escA = (s) => (window.escapeAttr ? window.escapeAttr(String(s ?? '')) : esc(s));

    let checkTimer = null;
    let activeSnapshot = null;
    const draftByTxId = new Map();
    const snoozedSessionKeys = new Set();

    const formatEditMoneyString = (numVal) => {
        const clean = Math.max(0, round2(numVal || 0));
        const hasCents = Math.round((clean % 1) * 100) !== 0;
        return hasCents
            ? formatNumberInput(clean.toFixed(2).replace('.', ','))
            : formatNumberInput(Math.round(clean));
    };

    const isSafeToPresentReviewModal = () => {
        if (!document.body) return false;
        const splashEl = document.getElementById('lumen-splash-screen');
        if (splashEl && !splashEl.classList.contains('splash-hide') && splashEl.dataset.dismissed !== '1') {
            return false;
        }
        if (document.body.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.()) return false;
        const authOverlay = document.getElementById('auth-overlay');
        if (authOverlay && !authOverlay.classList.contains('hidden')) return false;
        if (document.getElementById('lumi-release-banner-overlay')) return false;

        const openModals = Array.from(document.querySelectorAll('.modal:not(.hidden)')).filter(
            m => m.id !== 'auto-recurring-review-modal' && m.id !== 'subscriptions-modal'
        );
        return openModals.length === 0;
    };

    const purgeReviewModal = () => {
        if (checkTimer) {
            clearTimeout(checkTimer);
            checkTimer = null;
        }
        activeSnapshot = null;
        draftByTxId.clear();
        document.getElementById('auto-recurring-review-modal')?.remove();
    };

    const snoozeCurrentForSession = () => {
        if (activeSnapshot) {
            (activeSnapshot.settledItems || []).forEach(it => snoozedSessionKeys.add(`tx_${it.txId}`));
            (activeSnapshot.heldItems || []).forEach(h => snoozedSessionKeys.add(`hold_${h.subId}_${h.dueIso}`));
        }
        purgeReviewModal();
    };

    const syncFooterLabels = (modal) => {
        if (!modal || !activeSnapshot) return;
        const settled = activeSnapshot.settledItems || [];
        const confirmBtn = modal.querySelector('#arr-btn-confirm');
        const deferSingleBtn = modal.querySelector('#arr-btn-defer-single');
        if (!confirmBtn) return;

        if (settled.length === 0) {
            deferSingleBtn?.classList.add('hidden');
            confirmBtn.textContent = 'Entendido';
            return;
        }

        if (settled.length === 1 && (activeSnapshot.heldItems || []).length === 0) {
            const only = settled[0];
            const st = draftByTxId.get(String(only.txId));
            const curNum = parseMoneyInput(st?.rawAmount || '');
            const changed = curNum > 0 && Math.abs(round2(curNum - only.currentAmount)) > 0.009;
            if (deferSingleBtn) {
                deferSingleBtn.classList.remove('hidden');
                deferSingleBtn.textContent = only.type === 'income' ? 'Aún no me llega' : 'Aún no lo pago';
            }
            confirmBtn.textContent = changed ? 'Guardar nuevo valor' : 'Sí, está bien';
            return;
        }

        deferSingleBtn?.classList.add('hidden');
        let deferCount = 0;
        let editedCount = 0;
        settled.forEach(it => {
            const st = draftByTxId.get(String(it.txId));
            if (!st) return;
            if (st.action === 'defer') {
                deferCount++;
            } else {
                const curNum = parseMoneyInput(st.rawAmount || '');
                if (curNum > 0 && Math.abs(round2(curNum - it.currentAmount)) > 0.009) {
                    editedCount++;
                }
            }
        });

        if (deferCount === settled.length) {
            confirmBtn.textContent = deferCount === 1 ? 'Dejarlo para después' : `Dejar pendientes (${deferCount})`;
        } else if (deferCount > 0 || editedCount > 0) {
            confirmBtn.textContent = 'Guardar mis cambios';
        } else {
            confirmBtn.textContent = settled.length === 1 ? 'Sí, está bien' : `Todo está bien (${settled.length})`;
        }
    };

    const buildSettledCardHTML = (item, showInlineDefer) => {
        const key = String(item.txId);
        const st = draftByTxId.get(key) || {
            action: 'confirm',
            rawAmount: formatEditMoneyString(item.currentAmount),
            updateSub: false
        };
        draftByTxId.set(key, st);

        const isInc = item.type === 'income';
        const iconName = item.isPayroll ? 'briefcase' : (isInc ? 'coins' : 'receipt');
        const iconSvg = typeof renderIcon === 'function' ? renderIcon(iconName, 17) : '';
        const editIconSvg = typeof renderIcon === 'function' ? renderIcon('edit', 11) : '✎';
        const isDefer = st.action === 'defer';

        const statusBadgeLabel = isDefer
            ? 'Queda pendiente'
            : (isInc ? 'Ya sumado' : 'Ya descontado');

        const accountLine = isInc
            ? `En ${item.accountName} · ${item.dateLabel}`
            : `Desde ${item.accountName} · ${item.dateLabel}`;

        const gmfPillHtml = (!isInc && item.gmfAmount > 0)
            ? `<span class="arr-gmf-pill privacy-sensitive">Incluye ${esc(formatMoney(item.gmfAmount))} de 4x1000</span>`
            : '';

        const parsedVal = parseMoneyInput(st.rawAmount);
        const hasEditedAmt = !isDefer && parsedVal > 0 && Math.abs(round2(parsedVal - item.scheduledAmount)) > 0.009;

        const deferBtnIdleText = isInc ? 'Aún no me llega' : 'Aún no lo pago';
        const deferBtnUndoText = isInc ? 'Sí me llegó' : 'Sí lo pagué';

        const inlineDeferHtml = showInlineDefer
            ? `<button type="button" class="arr-inline-defer-btn ${isDefer ? 'is-undo' : ''}" data-arr-toggle-defer="${escA(key)}">
                    ${isDefer ? deferBtnUndoText : deferBtnIdleText}
               </button>`
            : '';

        const deferExplanation = isInc
            ? `Aún no contar este dinero: lo restaremos por ahora de <b>${esc(item.accountName)}</b> y quedará pendiente hasta que te paguen.`
            : `Aún no descontar este pago: devolveremos el dinero a <b>${esc(item.accountName)}</b> y el recibo quedará pendiente hasta que lo pagues.`;

        return `
            <div class="arr-item-card" data-arr-card="${escA(key)}" data-arr-state="${isDefer ? 'defer' : 'confirm'}">
                <div class="arr-item-top">
                    <div class="arr-item-title-wrap">
                        <span class="arr-item-icon ${isInc ? 'is-inc' : 'is-exp'}">${iconSvg}</span>
                        <div class="arr-item-copy">
                            <strong>${esc(item.name)}</strong>
                            <small>${esc(accountLine)}</small>
                            ${gmfPillHtml}
                        </div>
                    </div>
                    <span class="arr-type-badge ${isInc ? 'is-inc' : 'is-exp'}" data-arr-badge="${escA(key)}">${statusBadgeLabel}</span>
                </div>

                <div class="arr-amount-box" data-arr-box-focus="${escA(key)}">
                    <div class="arr-amount-meta">
                        <span class="arr-amount-question">${isInc ? '¿Cuánto recibiste?' : '¿Cuánto pagaste?'}</span>
                        <button type="button" class="arr-edit-cue-btn" data-arr-focus-input="${escA(key)}">
                            ${editIconSvg}
                            <span>Cambiar</span>
                        </button>
                    </div>
                    <div class="arr-amount-input-row">
                        <span class="arr-curr-sign ${isInc ? 'is-inc' : 'is-exp'}">$</span>
                        <input type="text" class="money-input arr-amount-input" data-arr-amt-input="${escA(key)}" inputmode="decimal" autocomplete="off" value="${escA(st.rawAmount)}" aria-label="Valor real de ${escA(item.name)}">
                    </div>
                    <div class="arr-scheduled-bar ${hasEditedAmt ? '' : 'hidden'}" data-arr-sched-bar="${escA(key)}">
                        <span>Tenías programado: <b class="privacy-sensitive">${esc(formatMoney(item.scheduledAmount))}</b></span>
                        <button type="button" class="arr-reset-amt-btn" data-arr-reset-amt="${escA(key)}">Restaurar</button>
                    </div>
                </div>

                ${item.canUpdateSubscription ? `
                    <label class="arr-update-sub-label ${hasEditedAmt ? '' : 'hidden'}" data-arr-upd-wrap="${escA(key)}">
                        <input type="checkbox" data-arr-upd-chk="${escA(key)}" ${st.updateSub ? 'checked' : ''}>
                        <span>Usar este nuevo valor también en los próximos meses</span>
                    </label>
                ` : ''}

                <div class="arr-defer-notice ${isDefer ? '' : 'hidden'}" data-arr-defer-note="${escA(key)}">
                    ${deferExplanation}
                </div>

                <div class="arr-card-foot">
                    <span class="arr-foot-hint">${esc(item.category)}${item.subcategory && item.subcategory !== 'General' ? ` › ${esc(item.subcategory)}` : ''}</span>
                    ${inlineDeferHtml}
                </div>
            </div>
        `;
    };

    const buildHeldCardHTML = (held) => {
        const alertSvg = typeof renderIcon === 'function' ? renderIcon('alert', 16) : '!';
        return `
            <div class="arr-held-card">
                <span class="arr-held-icon">${alertSvg}</span>
                <div style="min-width:0; flex:1;">
                    <strong style="display:block; font-size:0.7812rem; font-weight:800; margin-bottom:3px;">No descontamos ${esc(held.name)} todavía</strong>
                    <span>Estaba programado para el ${esc(held.dateLabel)} por <b class="privacy-sensitive">${esc(formatMoney(held.amount))}</b>, pero en <b>${esc(held.accountName)}</b> solo había <b class="privacy-sensitive">${esc(formatMoney(held.availableBalance))}</b> disponibles. Lo dejamos pendiente para no dejar tu cuenta en negativo.</span>
                </div>
            </div>
        `;
    };

    const commitReviewDecisions = (forceDeferSingle = false) => {
        if (!activeSnapshot || typeof window.resolveAutoRecurringReviewBatch !== 'function') {
            purgeReviewModal();
            return;
        }

        const settled = activeSnapshot.settledItems || [];
        const held = activeSnapshot.heldItems || [];

        const decisions = settled.map(it => {
            const st = draftByTxId.get(String(it.txId)) || { action: 'confirm', rawAmount: '', updateSub: false };
            const parsedAmt = parseMoneyInput(st.rawAmount);
            return {
                txId: it.txId,
                action: forceDeferSingle ? 'defer' : st.action,
                newAmount: parsedAmt > 0 ? parsedAmt : it.currentAmount,
                updateSubscriptionAmount: Boolean(st.updateSub),
                isPayroll: Boolean(it.isPayroll),
                dueIso: it.dueIso
            };
        });

        const holdIds = held.map(h => h.subId);
        const res = window.resolveAutoRecurringReviewBatch(decisions, holdIds);
        const confirmedPayrolls = decisions.filter(d => d.isPayroll && d.action === 'confirm');

        hasUnsavedChanges = false;
        purgeReviewModal();

        if (res?.ok) {
            if (confirmedPayrolls.length > 0 && typeof window.triggerPayrollQuincenaAlert === 'function') {
                window.triggerPayrollQuincenaAlert(confirmedPayrolls[0].dueIso || currentDate.toLocaleDateString('en-CA'));
            }
            if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
            if (typeof renderBudgetView === 'function') renderBudgetView();
            if (typeof updateDashboard === 'function') updateDashboard();
            window.syncNativeLocalNotifications?.();

            if (typeof window.showLumenToast === 'function') {
                let toastMsg = 'Confirmado, tu saldo está al día';
                if (res.deferredCount > 0 && res.confirmedCount === 0) {
                    toastMsg = res.deferredCount === 1
                        ? 'Listo, quedó pendiente hasta que ocurra'
                        : 'Listo, quedaron pendientes hasta que ocurran';
                } else if (res.adjustedCount > 0) {
                    toastMsg = res.confirmedCount === 1
                        ? 'Nuevo valor guardado en tu cuenta'
                        : 'Cambios guardados en tus cuentas';
                } else if (res.confirmedCount > 1) {
                    toastMsg = 'Todo confirmado, tus saldos están al día';
                }
                window.showLumenToast(toastMsg, 'success');
            }
        }
    };

    const presentAutoRecurringReviewModal = () => {
        if (!isSafeToPresentReviewModal()) return;
        if (document.getElementById('auto-recurring-review-modal')) return;
        if (typeof window.getPendingAutoRecurringReviews !== 'function') return;

        const rawPending = window.getPendingAutoRecurringReviews(currentDate);
        if (!rawPending || !rawPending.hasPending) return;

        const settledItems = (rawPending.settledItems || []).filter(it => !snoozedSessionKeys.has(`tx_${it.txId}`));
        const heldItems = (rawPending.heldItems || []).filter(h => !snoozedSessionKeys.has(`hold_${h.subId}_${h.dueIso}`));
        if (settledItems.length === 0 && heldItems.length === 0) return;

        activeSnapshot = { settledItems, heldItems };
        draftByTxId.clear();

        const isSingleClean = settledItems.length === 1 && heldItems.length === 0;
        const isOnlyHeld = settledItems.length === 0 && heldItems.length > 0;

        let eyebrowText = '';
        let titleText = '';
        let subHtml = '';
        let heroIconName = 'check';

        if (isOnlyHeld) {
            eyebrowText = 'Pago automático en pausa';
            heroIconName = 'alert';
            titleText = heldItems.length === 1
                ? `No descontamos ${heldItems[0].name}`
                : 'Pagos en espera de saldo';
            subHtml = 'En la fecha programada no alcanzaba el dinero disponible en tu cuenta, así que no descontamos nada todavía.';
        } else if (isSingleClean) {
            const only = settledItems[0];
            const isInc = only.type === 'income';
            eyebrowText = 'Registro automático';
            heroIconName = only.isPayroll ? 'briefcase' : (isInc ? 'coins' : 'receipt');
            titleText = isInc
                ? `¿Ya recibiste ${only.name}?`
                : `¿Ya pagaste ${only.name}?`;
            subHtml = isInc
                ? `Estaba programado para el <b>${esc(only.dateLabel)}</b> y Lumen ya lo sumó en <b>${esc(only.accountName)}</b>. Si recibiste otro valor, cámbialo abajo.`
                : `Estaba programado para el <b>${esc(only.dateLabel)}</b> y Lumen ya lo descontó de <b>${esc(only.accountName)}</b>. Si pagaste otro valor, cámbialo abajo.`;
        } else {
            eyebrowText = settledItems.length === 1
                ? '1 registro automático'
                : `${settledItems.length} registros automáticos`;
            heroIconName = 'check';
            titleText = 'Revisa tus movimientos automáticos';
            subHtml = 'Llegó su fecha programada y Lumen ya actualizó tus cuentas. Confirma si los valores están bien o cámbialos si alguno varió.';
        }

        const heroIconSvg = typeof renderIcon === 'function' ? renderIcon(heroIconName, 22) : '';
        const showCardDeferBtn = !isSingleClean && settledItems.length >= 1;

        const modal = document.createElement('div');
        modal.id = 'auto-recurring-review-modal';
        modal.className = 'modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'arr-main-title');

        modal.innerHTML = `
            <div class="modal-content arr-modal-card">
                <div class="arr-hero-head">
                    <button type="button" id="arr-btn-close" class="arr-close-x" title="Revisar más tarde" aria-label="Cerrar">✕</button>
                    <span class="arr-eyebrow-pill">${esc(eyebrowText)}</span>
                    <div class="arr-hero-icon">${heroIconSvg}</div>
                    <h3 id="arr-main-title" class="arr-hero-title">${esc(titleText)}</h3>
                    <p class="arr-hero-sub">${subHtml}</p>
                </div>

                <div class="arr-items-scroll">
                    ${settledItems.map(it => buildSettledCardHTML(it, showCardDeferBtn)).join('')}
                    ${heldItems.map(buildHeldCardHTML).join('')}
                </div>

                <div class="arr-footer">
                    <button type="button" id="arr-btn-defer-single" class="arr-footer-btn is-secondary ${isSingleClean ? '' : 'hidden'}">Aún no lo pago</button>
                    <button type="button" id="arr-btn-confirm" class="arr-footer-btn is-primary">Sí, está bien</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        syncFooterLabels(modal);

        modal.addEventListener('click', (ev) => {
            if (ev.target === modal || ev.target.closest('#arr-btn-close')) {
                snoozeCurrentForSession();
                return;
            }
            if (ev.target.closest('#arr-btn-defer-single')) {
                commitReviewDecisions(true);
                return;
            }
            if (ev.target.closest('#arr-btn-confirm')) {
                commitReviewDecisions(false);
                return;
            }

            const focusBtn = ev.target.closest('[data-arr-focus-input]');
            if (focusBtn) {
                const txKey = focusBtn.getAttribute('data-arr-focus-input');
                const inp = modal.querySelector(`[data-arr-amt-input="${txKey}"]`);
                if (inp) {
                    inp.focus();
                    try { inp.setSelectionRange(0, inp.value.length); } catch (_) {}
                }
                return;
            }

            const resetBtn = ev.target.closest('[data-arr-reset-amt]');
            if (resetBtn) {
                const txKey = resetBtn.getAttribute('data-arr-reset-amt');
                const item = (activeSnapshot?.settledItems || []).find(x => String(x.txId) === String(txKey));
                const st = draftByTxId.get(String(txKey));
                const inp = modal.querySelector(`[data-arr-amt-input="${txKey}"]`);
                if (item && st && inp) {
                    st.rawAmount = formatEditMoneyString(item.scheduledAmount);
                    st.updateSub = false;
                    inp.value = st.rawAmount;
                    modal.querySelector(`[data-arr-sched-bar="${txKey}"]`)?.classList.add('hidden');
                    const updWrap = modal.querySelector(`[data-arr-upd-wrap="${txKey}"]`);
                    if (updWrap) {
                        updWrap.classList.add('hidden');
                        const chk = modal.querySelector(`[data-arr-upd-chk="${txKey}"]`);
                        if (chk) chk.checked = false;
                    }
                    syncFooterLabels(modal);
                }
                return;
            }

            const amountBox = ev.target.closest('[data-arr-box-focus]');
            if (amountBox && !ev.target.closest('input, button')) {
                const txKey = amountBox.getAttribute('data-arr-box-focus');
                const inp = modal.querySelector(`[data-arr-amt-input="${txKey}"]`);
                if (inp) inp.focus();
                return;
            }

            const toggleDeferBtn = ev.target.closest('[data-arr-toggle-defer]');
            if (toggleDeferBtn) {
                const txKey = toggleDeferBtn.getAttribute('data-arr-toggle-defer');
                const st = draftByTxId.get(String(txKey));
                const item = (activeSnapshot?.settledItems || []).find(x => String(x.txId) === String(txKey));
                const cardEl = modal.querySelector(`[data-arr-card="${txKey}"]`);
                if (st && item && cardEl) {
                    st.action = st.action === 'defer' ? 'confirm' : 'defer';
                    const isDef = st.action === 'defer';
                    const isInc = item.type === 'income';

                    cardEl.setAttribute('data-arr-state', isDef ? 'defer' : 'confirm');
                    cardEl.querySelector(`[data-arr-defer-note="${txKey}"]`)?.classList.toggle('hidden', !isDef);

                    const badgeEl = cardEl.querySelector(`[data-arr-badge="${txKey}"]`);
                    if (badgeEl) {
                        badgeEl.textContent = isDef ? 'Queda pendiente' : (isInc ? 'Ya sumado' : 'Ya descontado');
                    }

                    const updWrap = cardEl.querySelector(`[data-arr-upd-wrap="${txKey}"]`);
                    if (updWrap) {
                        const parsed = parseMoneyInput(st.rawAmount);
                        const changed = !isDef && parsed > 0 && Math.abs(round2(parsed - item.scheduledAmount)) > 0.009;
                        updWrap.classList.toggle('hidden', !changed);
                    }

                    toggleDeferBtn.classList.toggle('is-undo', isDef);
                    toggleDeferBtn.textContent = isDef
                        ? (isInc ? 'Sí me llegó' : 'Sí lo pagué')
                        : (isInc ? 'Aún no me llega' : 'Aún no lo pago');
                    syncFooterLabels(modal);
                }
            }
        });

        modal.addEventListener('input', (ev) => {
            const inp = ev.target;
            if (!inp || !inp.hasAttribute('data-arr-amt-input')) return;
            hasUnsavedChanges = false;
            window.applyLiveDecimalFormatting?.(inp, ev);

            const txKey = inp.getAttribute('data-arr-amt-input');
            const st = draftByTxId.get(String(txKey));
            const item = (activeSnapshot?.settledItems || []).find(x => String(x.txId) === String(txKey));
            if (!st || !item) return;

            st.rawAmount = inp.value;
            const parsed = parseMoneyInput(inp.value);
            const changed = parsed > 0 && Math.abs(round2(parsed - item.scheduledAmount)) > 0.009;

            modal.querySelector(`[data-arr-sched-bar="${txKey}"]`)?.classList.toggle('hidden', !changed);
            const updWrap = modal.querySelector(`[data-arr-upd-wrap="${txKey}"]`);
            if (updWrap) {
                updWrap.classList.toggle('hidden', !changed);
                if (!changed) {
                    st.updateSub = false;
                    const chk = modal.querySelector(`[data-arr-upd-chk="${txKey}"]`);
                    if (chk) chk.checked = false;
                }
            }
            syncFooterLabels(modal);
        });

        modal.addEventListener('change', (ev) => {
            const chk = ev.target;
            if (!chk || !chk.hasAttribute('data-arr-upd-chk')) return;
            hasUnsavedChanges = false;
            const txKey = chk.getAttribute('data-arr-upd-chk');
            const st = draftByTxId.get(String(txKey));
            if (st) st.updateSub = Boolean(chk.checked);
        });

        new MutationObserver(() => {
            if (modal.isConnected && modal.classList.contains('hidden')) {
                snoozeCurrentForSession();
            }
        }).observe(modal, { attributes: true, attributeFilter: ['class'] });
    };

    window.scheduleAutoRecurringReviewModal = (delayMs = 300) => {
        if (checkTimer) clearTimeout(checkTimer);
        checkTimer = setTimeout(() => {
            checkTimer = null;
            presentAutoRecurringReviewModal();
        }, Math.max(60, Number(delayMs) || 300));
    };

    window.addEventListener('lumen:vault-locked', purgeReviewModal);

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            window.scheduleAutoRecurringReviewModal?.(450);
        }
    });

    if (document.body) {
        new MutationObserver(() => {
            if (!document.body.classList.contains('app-locked') && !window.LumenSecurity?.isVaultLocked?.()) {
                window.scheduleAutoRecurringReviewModal?.(480);
            }
        }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
})();
// ============================================================================
// PÍLDORA DESLIZANTE DEL DOCK + ENTRADA EN CASCADA DE TARJETAS (GPU)
// ============================================================================
(() => {
    if (window._lumenDockAndCascadeInit) return;
    window._lumenDockAndCascadeInit = true;

    const prefersReduced = () => Boolean(
        document.body?.classList.contains('no-animations') ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    );

    // 1. Píldora deslizante en .nav-capsule-group
    const initDockSlidingPill = () => {
        const capsule = document.querySelector('.nav-capsule-group');
        if (!capsule) return;

        let pill = document.getElementById('lumen-nav-sliding-pill');
        if (!pill) {
            pill = document.createElement('span');
            pill.id = 'lumen-nav-sliding-pill';
            pill.className = 'nav-sliding-pill';
            pill.setAttribute('aria-hidden', 'true');
            capsule.prepend(pill);
        }
        capsule.classList.add('has-sliding-pill');

        let rafId = null;
        const positionPill = (instant = false) => {
            const activeItem = capsule.querySelector('.nav-item.active');
            if (!activeItem) return;

            const w = activeItem.offsetWidth;
            const h = activeItem.offsetHeight;
            if (w <= 0 || h <= 0) return;

            const x = activeItem.offsetLeft;
            const y = activeItem.offsetTop;

            if (instant || prefersReduced() || !pill.classList.contains('is-ready')) {
                pill.classList.add('is-instant');
                pill.style.width = `${w}px`;
                pill.style.height = `${h}px`;
                pill.style.transform = `translate3d(${x}px, ${y}px, 0)`;
                pill.classList.add('is-ready');
                void pill.offsetWidth;
                pill.classList.remove('is-instant');
            } else {
                pill.style.width = `${w}px`;
                pill.style.height = `${h}px`;
                pill.style.transform = `translate3d(${x}px, ${y}px, 0)`;
            }
        };

        const scheduleSync = (instant = false) => {
            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                rafId = null;
                positionPill(instant);
            });
        };

        new MutationObserver((records) => {
            if (!records.some((r) => r.target !== pill)) return;
            scheduleSync(false);
        }).observe(capsule, {
            attributes: true,
            subtree: true,
            attributeFilter: ['class']
        });

        if (typeof ResizeObserver === 'function') {
            const ro = new ResizeObserver(() => scheduleSync(true));
            ro.observe(capsule);
            capsule.querySelectorAll('.nav-item').forEach((item) => ro.observe(item));
        }

        capsule.addEventListener('transitionend', (ev) => {
            if (ev.target !== pill) scheduleSync(true);
        });

        window.addEventListener('resize', () => scheduleSync(true), { passive: true });
        window.addEventListener('orientationchange', () => scheduleSync(true), { passive: true });
        window.addEventListener('lumen:theme-updated', () => scheduleSync(true));
        window.addEventListener('load', () => scheduleSync(true), { once: true });
        document.fonts?.ready?.then(() => scheduleSync(true));

        scheduleSync(true);
    };

    // 2. Cascada de tarjetas y reinicio de scroll al tope al abrir cualquier ventana
const initModalCardCascades = () => {
    const isAndroid = document.documentElement.classList.contains('is-android');
    const cascadeIds = new Set([
        'accounts-modal',
        'cards-modal',
        'debts-modal',
        'pockets-modal',
        'receivables-modal',
        'assets-modal',
        'profile-modal'
    ]);

    const scrollSelector = '.sim-sheet-body, .modal-content, .bento-picker-scroll, .profile-menu-list, .profile-body:not(.hidden), .tx-form-scroll, .full-cal-scroll, .budget-scroll-body, .lumi-chat-scroll, #accounts-list-view, #account-detail-view';
    const openModalsSet = new Set();

    const isModalActuallyOpen = (m) => {
        if (!m || !m.isConnected || m.classList.contains('hidden')) return false;
        if (m.style?.display === 'none' || m.getAttribute('aria-hidden') === 'true') return false;
        try {
            const cs = window.getComputedStyle(m);
            if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        } catch (_) {}
        return true;
    };

    const syncOpenModalBodyFlag = () => {
        Array.from(openModalsSet).forEach((m) => {
            if (!isModalActuallyOpen(m)) openModalsSet.delete(m);
        });
        const hasVisibleModal = openModalsSet.size > 0 ||
            Array.from(document.querySelectorAll('.modal:not(.hidden)')).some(isModalActuallyOpen);
        document.body?.classList.toggle('has-open-modal', hasVisibleModal);
        return hasVisibleModal;
    };

    const resetModalScrollToTop = (modalEl) => {
        if (!modalEl) return;
        if (modalEl.id === 'lumen-assistant-modal') {
            const threadEl = modalEl.querySelector('#lumen-assistant-thread');
            if (threadEl && !threadEl.classList.contains('hidden') && threadEl.children.length > 0) {
                return;
            }
        }

        requestAnimationFrame(() => {
            if (modalEl.classList.contains('hidden')) return;
            if (modalEl.scrollTop > 0) modalEl.scrollTop = 0;
            const targets = modalEl.querySelectorAll(scrollSelector);
            for (let i = 0; i < targets.length; i++) {
                if (targets[i].scrollTop > 0) targets[i].scrollTop = 0;
            }
        });
    };

    const bindModalLifecycle = (modalEl) => {
        if (!modalEl || modalEl.dataset.cascadeBound === '1') return;
        modalEl.dataset.cascadeBound = '1';

        const supportsCascade = !isAndroid && cascadeIds.has(modalEl.id);
        let wasHidden = modalEl.classList.contains('hidden');
        if (!wasHidden && isModalActuallyOpen(modalEl)) openModalsSet.add(modalEl);
        let clearTimer = null;

        new MutationObserver(() => {
            const nowHidden = modalEl.classList.contains('hidden');
            if (nowHidden === wasHidden) return;
            wasHidden = nowHidden;

            if (clearTimer) {
                clearTimeout(clearTimer);
                clearTimer = null;
            }

            if (nowHidden) {
                openModalsSet.delete(modalEl);
                syncOpenModalBodyFlag();
                if (supportsCascade) modalEl.classList.remove('lumen-cascade-active');
                return;
            }

            openModalsSet.add(modalEl);
            syncOpenModalBodyFlag();
            resetModalScrollToTop(modalEl);

            if (!supportsCascade || prefersReduced()) {
                if (supportsCascade) modalEl.classList.remove('lumen-cascade-active');
                return;
            }

            modalEl.classList.add('lumen-cascade-active');
            clearTimer = setTimeout(() => {
                modalEl.classList.remove('lumen-cascade-active');
                clearTimer = null;
            }, 460);
        }).observe(modalEl, { attributes: true, attributeFilter: ['class'] });
    };

    document.querySelectorAll('.modal').forEach(bindModalLifecycle);
    syncOpenModalBodyFlag();

    if (document.body && document.body.dataset.modalLifecycleObs !== '1') {
        document.body.dataset.modalLifecycleObs = '1';
        new MutationObserver((muts) => {
            let removedAny = false;
            muts.forEach((m) => {
                m.addedNodes.forEach((n) => {
                    if (n && n.nodeType === 1 && n.classList?.contains('modal')) {
                        bindModalLifecycle(n);
                        if (!n.classList.contains('hidden')) {
                            openModalsSet.add(n);
                            syncOpenModalBodyFlag();
                        }
                    }
                });
                m.removedNodes.forEach((n) => {
                    if (openModalsSet.delete(n)) removedAny = true;
                });
            });
            if (removedAny) syncOpenModalBodyFlag();
        }).observe(document.body, { childList: true });
    }

    if (!document.body?.dataset?.inputFocusFlagBound) {
        document.body.dataset.inputFocusFlagBound = '1';
        const isEditable = (el) => Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable));
        const isIosTouch = /iPad|iPhone|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
        let preModalInputScrollY = null;

        document.addEventListener('focusin', (ev) => {
            if (!isEditable(ev.target)) return;
            const ownerModal = ev.target?.closest?.('.modal');
            if (isIosTouch && ownerModal && isModalActuallyOpen(ownerModal) && preModalInputScrollY === null) {
                preModalInputScrollY = window.scrollY || 0;
            }
            document.body?.classList.add('has-input-focus');
        }, true);

        document.addEventListener('focusout', (ev) => {
            if (!isEditable(ev.target)) return;
            const ownerModal = ev.target?.closest?.('.modal');
            const cameFromOpenModal = Boolean(ownerModal && isModalActuallyOpen(ownerModal));
            const restoreY = preModalInputScrollY;

            requestAnimationFrame(() => {
                if (!isEditable(document.activeElement)) {
                    document.body?.classList.remove('has-input-focus');
                    preModalInputScrollY = null;
                    if (isIosTouch && cameFromOpenModal && restoreY !== null) {
                        setTimeout(() => {
                            if (!isEditable(document.activeElement) && isModalActuallyOpen(ownerModal)) {
                                const curY = window.scrollY || 0;
                                if (Math.abs(curY - restoreY) > 2) {
                                    window.scrollTo(0, restoreY);
                                }
                            }
                        }, 85);
                    }
                }
            });
        }, true);

        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden' && isIosTouch && isEditable(document.activeElement)) {
                const ownerModal = document.activeElement?.closest?.('.modal');
                if (ownerModal && isModalActuallyOpen(ownerModal)) {
                    const targetY = preModalInputScrollY !== null ? preModalInputScrollY : (window.scrollY || 0);
                    preModalInputScrollY = null;
                    try { document.activeElement.blur(); } catch (_) {}
                    if (Math.abs((window.scrollY || 0) - targetY) > 2) {
                        window.scrollTo(0, targetY);
                    }
                }
            }
        });
    }
};

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            initDockSlidingPill();
            initModalCardCascades();
        }, { once: true });
    } else {
        initDockSlidingPill();
        initModalCardCascades();
    }
})();
// ============================================================================
// CALCULADORA VIVA + PULSO Y CONTEO DEL DISPONIBLE TOTAL AL CERRAR LA ONDA
// ============================================================================
(() => {
    if (window._lumenCalcAndHeroPulseInit) return;
    window._lumenCalcAndHeroPulseInit = true;

    const prefersReduced = () => Boolean(
        document.body?.classList.contains('no-animations') ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    );

    const isPrivacyActive = () => Boolean(
        (typeof isPrivacyMode !== 'undefined' && isPrivacyMode) ||
        localStorage.getItem('myFinancesPrivacyMode') === 'true'
    );

    // 1. Calculadora viva: operador activo + pulso por dígito + absorción en monto
    const OPS_LIST = ['+', '-', '×', '÷'];
    let absorbTimer = null;

    const syncActiveCalcOperator = () => {
        const panel = document.getElementById('tx-calculator-panel');
        if (!panel) return;
        const exprEl = document.getElementById('calc-expression');
        const rawExpr = String(exprEl?.textContent || '').trim();

        let activeOp = '';
        if (rawExpr && rawExpr !== '0') {
            for (let i = rawExpr.length - 1; i >= 0; i--) {
                const ch = rawExpr[i];
                if (OPS_LIST.includes(ch)) {
                    if (ch === '-' && i === 0) continue;
                    activeOp = ch;
                    break;
                }
            }
        }

        panel.querySelectorAll('.calc-key.op[data-calc]').forEach((btn) => {
            const key = btn.getAttribute('data-calc') || '';
            btn.classList.toggle('is-active-op', Boolean(activeOp) && key === activeOp);
        });
    };

    const triggerAmountAbsorb = () => {
        if (prefersReduced()) return;
        const heroCard = document.getElementById('tx-hero-amount-card');
        const amtInp = document.getElementById('amount');
        if (heroCard) {
            heroCard.classList.remove('is-calc-absorb');
            void heroCard.offsetWidth;
            heroCard.classList.add('is-calc-absorb');
            if (absorbTimer) clearTimeout(absorbTimer);
            absorbTimer = setTimeout(() => {
                heroCard.classList.remove('is-calc-absorb');
                absorbTimer = null;
            }, 340);
        }
        if (amtInp) {
            amtInp.classList.remove('is-calc-pulse');
            void amtInp.offsetWidth;
            amtInp.classList.add('is-calc-pulse');
        }
    };

    const bindLiveCalculatorFeedback = () => {
        const exprEl = document.getElementById('calc-expression');
        if (exprEl && !exprEl.dataset.liveOpObs) {
            exprEl.dataset.liveOpObs = '1';
            new MutationObserver(() => requestAnimationFrame(syncActiveCalcOperator)).observe(exprEl, {
                childList: true,
                characterData: true,
                subtree: true
            });
        }
        const panel = document.getElementById('tx-calculator-panel');
        if (panel && !panel.dataset.livePanelObs) {
            panel.dataset.livePanelObs = '1';
            new MutationObserver(() => {
                if (panel.classList.contains('hidden')) {
                    panel.querySelectorAll('.calc-key.op.is-active-op').forEach((b) => b.classList.remove('is-active-op'));
                } else {
                    requestAnimationFrame(syncActiveCalcOperator);
                }
            }).observe(panel, { attributes: true, attributeFilter: ['class'] });
        }
    };

    document.addEventListener('click', (ev) => {
        const calcKey = ev.target?.closest?.('#tx-calculator-panel [data-calc]');
        const quickPill = ev.target?.closest?.('#btn-calc-tip10, .tx-calc-quick-pill');
        if (!calcKey && !quickPill) return;

        const key = calcKey ? (calcKey.getAttribute('data-calc') || '') : 'QUICK';
        if (key === 'OK' || key === 'QUICK') {
            requestAnimationFrame(triggerAmountAbsorb);
        } else if (!prefersReduced()) {
            const resEl = document.getElementById('calc-result');
            if (resEl) {
                resEl.classList.remove('is-calc-digit-pop');
                void resEl.offsetWidth;
                resEl.classList.add('is-calc-digit-pop');
            }
        }
        requestAnimationFrame(syncActiveCalcOperator);
    });

    document.addEventListener('lumen:tx-modal-open', () => {
        bindLiveCalculatorFeedback();
        requestAnimationFrame(syncActiveCalcOperator);
    });

    // 2. Pulso y conteo rápido del Disponible total al cerrarse la onda
    let pendingHeroReturn = null;
    let heroCountRaf = null;
    let heroFinalHtmlRestore = null;
    let heroPulseCleanupTimer = null;

    const parseDisplayedMoney = (rawText) => {
        const clean = String(rawText || '').replace(/\s+/g, '');
        if (!clean || clean.includes('*')) return null;
        const isNeg = clean.startsWith('-') || clean.startsWith('−');
        let mult = 1;
        if (/m$/i.test(clean)) mult = 1000000;
        else if (/k$/i.test(clean)) mult = 1000;

        const numPart = clean.replace(/^[-−+$]+/, '').replace(/[mk]$/i, '');
        if (!numPart) return null;

        const normalized = numPart.includes(',')
            ? numPart.replace(/\./g, '').replace(',', '.')
            : (mult > 1 ? numPart : numPart.replace(/\./g, ''));

        const val = parseFloat(normalized);
        if (!Number.isFinite(val)) return null;
        return (isNeg ? -val : val) * mult;
    };

    const stopHeroCountAnim = (restoreFinal = true) => {
        if (heroCountRaf) {
            cancelAnimationFrame(heroCountRaf);
            heroCountRaf = null;
        }
        if (restoreFinal && heroFinalHtmlRestore) {
            const heroEl = document.getElementById('net-worth-header');
            if (heroEl && !window.LumenSecurity?.isVaultLocked?.() && !isPrivacyActive()) {
                heroEl.innerHTML = heroFinalHtmlRestore;
            }
        }
        heroFinalHtmlRestore = null;
    };

    const pulseElement = (el, cls, ms = 360) => {
        if (!el) return;
        el.classList.remove(cls);
        void el.offsetWidth;
        el.classList.add(cls);
        setTimeout(() => el.classList.remove(cls), ms);
    };

    const playHeroReturnAnimation = () => {
        const ctx = pendingHeroReturn;
        pendingHeroReturn = null;

        if (!ctx || (Date.now() - ctx.at) > 12000) return;
        if (prefersReduced() || window.LumenSecurity?.isVaultLocked?.() || document.body?.classList.contains('app-locked')) return;

        // Si está en Movimientos, dar pulso sutil a los totales superiores
        if (document.body.classList.contains('movements-view-active')) {
            ['mov-summary-inc', 'mov-summary-exp', 'mov-summary-net'].forEach((id) => {
                pulseElement(document.getElementById(id), 'is-flow-pulse', 320);
            });
            return;
        }

        if (document.body.classList.contains('budget-view-active')) return;

        const heroEl = document.getElementById('net-worth-header');
        if (heroEl) {
            pulseElement(heroEl, 'is-hero-pulse', 380);

            if (!isPrivacyActive() && ctx.prevVal !== null && typeof formatMoneyHtml === 'function') {
                const finalHtml = heroEl.innerHTML;
                const nextVal = parseDisplayedMoney(heroEl.textContent);
                if (nextVal !== null && Math.abs(nextVal - ctx.prevVal) > 0.01) {
                    stopHeroCountAnim(false);
                    heroFinalHtmlRestore = finalHtml;
                    const startVal = ctx.prevVal;
                    const delta = nextVal - startVal;
                    const duration = 360;
                    const startTs = performance.now();

                    const step = (nowTs) => {
                        if (window.LumenSecurity?.isVaultLocked?.() || isPrivacyActive()) {
                            stopHeroCountAnim(false);
                            return;
                        }
                        const t = Math.min(1, (nowTs - startTs) / duration);
                        const eased = 1 - Math.pow(1 - t, 3);
                        if (t < 1) {
                            heroEl.innerHTML = formatMoneyHtml(startVal + (delta * eased));
                            heroCountRaf = requestAnimationFrame(step);
                        } else {
                            heroEl.innerHTML = finalHtml;
                            heroCountRaf = null;
                            heroFinalHtmlRestore = null;
                        }
                    };
                    heroCountRaf = requestAnimationFrame(step);
                }
            }
        }

        if (ctx.txType === 'income') {
            pulseElement(document.getElementById('monthly-income'), 'is-flow-pulse', 320);
        } else if (ctx.txType === 'expense') {
            pulseElement(document.getElementById('monthly-expense'), 'is-flow-pulse', 320);
        }

        const barsSvgs = document.querySelectorAll('#daily-chart-container svg, [data-widget-id*="weekly"] svg, [data-widget-id*="pace"] svg');
        barsSvgs.forEach((svg) => {
            svg.classList.remove('lumen-bars-pulse');
            void svg.getBoundingClientRect();
            svg.classList.add('lumen-bars-pulse');
        });
        if (heroPulseCleanupTimer) clearTimeout(heroPulseCleanupTimer);
        heroPulseCleanupTimer = setTimeout(() => {
            barsSvgs.forEach((svg) => svg.classList.remove('lumen-bars-pulse'));
            heroPulseCleanupTimer = null;
        }, 420);
    };

    // Capturar saldo previo en fase de captura (antes de que updateDashboard actualice el Hero)
    document.addEventListener('submit', (ev) => {
        if (!ev.target || ev.target.id !== 'transaction-form') return;
        const heroEl = document.getElementById('net-worth-header');
        const prevVal = (!isPrivacyActive() && heroEl) ? parseDisplayedMoney(heroEl.textContent) : null;
        pendingHeroReturn = {
            prevVal,
            txType: document.getElementById('type')?.value || 'expense',
            at: Date.now()
        };
    }, true);

    const attachWaveObserver = (waveEl) => {
        if (!waveEl || waveEl.dataset.heroReturnObs === '1') return;
        waveEl.dataset.heroReturnObs = '1';
        let wasVisible = !waveEl.classList.contains('hidden');

        new MutationObserver(() => {
            const isClosing = waveEl.classList.contains('is-closing');
            const isHidden = waveEl.classList.contains('hidden');

            if (wasVisible && (isClosing || isHidden)) {
                wasVisible = false;
                requestAnimationFrame(playHeroReturnAnimation);
            } else if (!isHidden && !isClosing) {
                wasVisible = true;
            }
        }).observe(waveEl, { attributes: true, attributeFilter: ['class'] });
    };

    const existingWave = document.getElementById('tx-confirm-wave');
    if (existingWave) attachWaveObserver(existingWave);

    if (document.body) {
        new MutationObserver((mutations) => {
            for (const m of mutations) {
                for (const node of m.addedNodes) {
                    if (node && node.id === 'tx-confirm-wave') {
                        attachWaveObserver(node);
                    }
                }
            }
        }).observe(document.body, { childList: true });
    }

    window.addEventListener('lumen:vault-locked', () => {
        pendingHeroReturn = null;
        stopHeroCountAnim(false);
        if (absorbTimer) { clearTimeout(absorbTimer); absorbTimer = null; }
        if (heroPulseCleanupTimer) { clearTimeout(heroPulseCleanupTimer); heroPulseCleanupTimer = null; }
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindLiveCalculatorFeedback, { once: true });
    } else {
        bindLiveCalculatorFeedback();
    }
})();

// ==========================================
// NOTIFICACIONES LOCALES NATIVAS (PANTALLA BLOQUEADA Y CENTRO DE NOTIF.)
// ==========================================
const LUMEN_PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.funcionif.lumen';

const getNotificationPermissionState = async () => {
    if (window.Capacitor?.isNativePlatform?.()) {
        const LN = window.Capacitor?.Plugins?.LocalNotifications;
        if (!LN) return 'unavailable';
        const p = await LN.checkPermissions().catch(() => ({ display: 'prompt' }));
        return p?.display || 'prompt';
    }
    if (typeof Notification !== 'undefined') {
        return Notification.permission || 'default';
    }
    return 'unavailable';
};

window.openNotificationPrePromptModal = ({ onResult = null } = {}) => {
    if (window.LumenSecurity?.isVaultLocked?.()) return;
    document.getElementById('notif-preprompt-modal')?.remove();

    let previewPriv = Boolean(isPrivacyMode || localStorage.getItem('myFinancesPrivacyMode') === 'true');
    const modal = document.createElement('div');
    modal.id = 'notif-preprompt-modal';
    modal.className = 'modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.style.cssText = 'z-index: 2890; align-items: center; justify-content: center; padding: 18px;';

    const renderMockBody = () => {
        const bodyNode = modal.querySelector('#notif-preprompt-mock-body');
        if (!bodyNode) return;
        bodyNode.textContent = previewPriv
            ? 'Vence mañana. Revisa el detalle en Lumen.'
            : 'Vence mañana. Pago mín. estimado: $ 410.000 (día 15).';
    };

    modal.innerHTML = `
        <div class="modal-content" style="max-width:405px; width:100%; margin:auto; border-radius:24px; padding:20px 18px;">
            <div class="modal-header" style="margin-bottom:10px;">
                <div>
                    <h3 style="margin:0; font-size:1.0312rem; font-weight:800;">Avisos oportunos, 100% locales</h3>
                    <small style="color:var(--text-muted); font-size:0.6875rem;">Cero spam publicitario · Se programan en tu teléfono</small>
                </div>
                <button type="button" id="close-notif-preprompt-btn" class="mini-action-btn">Ahora no</button>
            </div>

            <p style="font-size:0.75rem; color:var(--text-muted); line-height:1.45; margin:0 0 12px 0;">
                Lumen te avisa antes del corte o pago de tus tarjetas, créditos, recibos y CDTs. Si activas el <b>Modo Privacidad</b>, nunca mostrará montos en la pantalla bloqueada:
            </p>

            <div class="notif-preprompt-mock">
                <span class="notif-preprompt-app-icon">${typeof renderIcon === 'function' ? renderIcon('bell', 16) : ''}</span>
                <div style="min-width:0; flex:1;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        <strong style="font-size:0.75rem; color:var(--text-main);">Pago Tarjeta Principal</strong>
                        <small style="font-size:0.625rem; color:var(--text-muted);">08:00</small>
                    </div>
                    <small id="notif-preprompt-mock-body" style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-top:2px; line-height:1.35;"></small>
                </div>
            </div>

            <div class="switch-row" style="margin-bottom:14px; padding:8px 11px; background:var(--card-inner-bg);">
                <div>
                    <strong style="font-size:0.7188rem;">Probar vista con Modo Privacidad</strong>
                    <small style="font-size:0.625rem;">Oculta valores en pantalla bloqueada</small>
                </div>
                <label class="switch" style="transform:scale(0.86); transform-origin:right center;">
                    <input type="checkbox" id="notif-preprompt-priv-toggle" ${previewPriv ? 'checked' : ''}>
                    <span class="slider"></span>
                </label>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1.35fr; gap:8px;">
                <button type="button" id="btn-notif-preprompt-later" class="btn btn-secondary">Más tarde</button>
                <button type="button" id="btn-notif-preprompt-allow" class="btn btn-primary">Activar avisos</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    renderMockBody();

    modal.querySelector('#notif-preprompt-priv-toggle')?.addEventListener('change', (ev) => {
        previewPriv = !!ev.target.checked;
        renderMockBody();
    });

    let preClosed = false;
    const preObs = new MutationObserver(() => {
        if (modal.classList.contains('hidden')) closePre(false);
    });
    preObs.observe(modal, { attributes: true, attributeFilter: ['class'] });

    const closePre = (granted = false) => {
        if (preClosed) return;
        preClosed = true;
        preObs.disconnect();
        modal.remove();
        if (typeof onResult === 'function') onResult(granted);
    };

    modal.querySelector('#close-notif-preprompt-btn')?.addEventListener('click', () => closePre(false));
    modal.querySelector('#btn-notif-preprompt-later')?.addEventListener('click', () => closePre(false));
    modal.addEventListener('click', (ev) => { if (ev.target === modal) closePre(false); });

    modal.querySelector('#btn-notif-preprompt-allow')?.addEventListener('click', async () => {
        let granted = false;
        try {
            if (window.Capacitor?.isNativePlatform?.()) {
                const LN = window.Capacitor?.Plugins?.LocalNotifications;
                const res = await LN?.requestPermissions?.();
                granted = res?.display === 'granted';
            } else if (typeof Notification !== 'undefined') {
                const res = await Notification.requestPermission();
                granted = res === 'granted';
            }
        } catch (_) {
            granted = false;
        }

        if (!financeData.preferences) financeData.preferences = {};
        financeData.preferences.notifPromptReviewed = true;
        if (!financeData.notificationPrefs) financeData.notificationPrefs = getNotificationPrefs();
        financeData.notificationPrefs.pushEnabled = granted;
        localStorage.setItem('myFinances', JSON.stringify(financeData));

        const pushChk = document.getElementById('notif-push-enabled');
        if (pushChk) pushChk.checked = granted;

        if (granted) {
            await window.syncNativeLocalNotifications?.({ allowPrompt: false });
            window.showLumenToast?.('Avisos locales activados', 'success');
        } else {
            window.showLumenToast?.('Puedes activarlos luego en Perfil › Alertas', 'info');
        }
        updateDashboard();
        closePre(granted);
    });
};

document.getElementById('notif-push-enabled')?.addEventListener('change', async (ev) => {
    if (!ev.target.checked) return;
    const st = await getNotificationPermissionState();
    if (st === 'prompt' || st === 'default') {
        ev.target.checked = false;
        window.openNotificationPrePromptModal({
            onResult: (granted) => { ev.target.checked = Boolean(granted); }
        });
    }
});

window.openRateLumenModal = () => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        const prevFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        document.getElementById('rate-lumen-modal')?.remove();

        const modal = document.createElement('div');
        modal.id = 'rate-lumen-modal';
        modal.className = 'modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'rate-lumen-title');
        modal.style.cssText = 'z-index: 2890; align-items: center; justify-content: center; padding: 18px;';
        modal.innerHTML = `
            <div class="modal-content" style="position:relative; max-width:395px; width:100%; margin:auto; border-radius:24px; padding:22px 18px 18px; text-align:center;">
                <button type="button" id="btn-rate-close" class="sim-close-x" aria-label="Cerrar" style="position:absolute; top:14px; right:14px;">✕</button>
                <div style="width:48px; height:48px; border-radius:15px; background:var(--sem-alert-soft); color:var(--sem-alert); display:inline-flex; align-items:center; justify-content:center; margin-bottom:10px;">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                </div>
                <h3 id="rate-lumen-title" style="margin:0 0 6px 0; font-size:1.0625rem; font-weight:800; color:var(--text-main);">¿Lumen te ha dado tranquilidad?</h3>
                <p style="margin:0 0 16px 0; font-size:0.75rem; color:var(--text-muted); line-height:1.45;">
                    Somos un desarrollo independiente hecho en Colombia, sin anuncios ni venta de datos. Tu reseña ayuda muchísimo a que más personas conozcan Lumen.
                </p>
                <div style="display:flex; flex-direction:column; gap:8px;">
                    <button type="button" id="btn-go-playstore-rate" class="btn btn-primary" style="width:100%;">Calificar en Google Play</button>
                    <button type="button" id="btn-rate-send-feedback" class="btn btn-secondary" style="width:100%; font-size:0.7812rem;">Tengo una sugerencia o reporte</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        const onEscRate = (ev) => {
            if (ev.key === 'Escape') closeRate();
        };
        const closeRate = () => {
            document.removeEventListener('keydown', onEscRate);
            modal.remove();
            if (prevFocusEl && document.contains(prevFocusEl)) {
                try { prevFocusEl.focus({ preventScroll: true }); } catch (_) {}
            }
        };
        document.addEventListener('keydown', onEscRate);
        modal.querySelector('#btn-rate-close')?.addEventListener('click', closeRate);
        modal.addEventListener('click', (ev) => { if (ev.target === modal) closeRate(); });

    modal.querySelector('#btn-go-playstore-rate')?.addEventListener('click', () => {
        closeRate();
        window.open(LUMEN_PLAY_STORE_URL, '_blank', 'noopener,noreferrer');
    });

    modal.querySelector('#btn-rate-send-feedback')?.addEventListener('click', () => {
        closeRate();
        document.getElementById('profile-modal')?.classList.add('hidden');
        window.openUniversalInfoModal?.('bug');
    });
};

window.renderStarterChecklistCard = () => {
    const dashContainer = document.getElementById('dashboard-widgets-container');
    let card = document.getElementById('lumen-starter-guide-card');

    if (
        !dashContainer ||
        window.LumenSecurity?.isVaultLocked?.() ||
        activeMainTab !== 'home' ||
        isDashboardEditMode ||
        typeof evaluateStarterChecklist !== 'function'
    ) {
        card?.remove();
        return;
    }

    const st = evaluateStarterChecklist();
    if (!st.visible) {
        if (st.allCompleted && financeData?.preferences?.showStarterGuide === true) {
            financeData.preferences.showStarterGuide = false;
            financeData.preferences.starterGuideDismissed = true;
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            window.showLumenToast?.('¡Primeros pasos completados (4/4)!', 'success');
        }
        card?.remove();
        return;
    }

    if (!card && dashContainer.parentElement) {
        card = document.createElement('section');
        card.id = 'lumen-starter-guide-card';
        card.className = 'starter-guide-card';
        dashContainer.parentElement.insertBefore(card, dashContainer);
    }
    if (!card) return;

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const checkSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

    const stepsHtml = st.collapsed
        ? ''
        : `<div class="starter-guide-list">
            ${st.steps.map(step => `
                <div class="starter-step-row ${step.done ? 'is-done' : ''}">
                    <div style="display:flex; align-items:center; gap:9px; min-width:0; flex:1;">
                        <span class="starter-step-check">${step.done ? checkSvg : ''}</span>
                        <div style="min-width:0; flex:1;">
                            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;"><strong style="font-size:0.75rem; color:var(--text-main); ${step.done ? 'text-decoration:line-through;' : ''}">${esc(step.title)}</strong>${(!step.done && step.eta) ? `<span class="starter-step-eta-pill">${esc(step.eta)}</span>` : ''}</div>
                            <small style="display:block; font-size:0.6562rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(step.subtitle)}</small>
                        </div>
                    </div>
                    ${step.done
                        ? `<span class="widget-badge good" style="font-size:0.5938rem; padding:2px 7px;">Listo</span>`
                        : `<button type="button" class="mini-action-btn" data-starter-act="${escA(step.actionKey)}" style="padding:5px 10px; font-size:0.6562rem; font-weight:800; color:var(--accent); flex-shrink:0;">${esc(step.actionLabel)}</button>`}
                </div>
            `).join('')}
           </div>`;

    card.innerHTML = `
        <div class="starter-guide-head">
            <div class="starter-guide-title-wrap" data-starter-toggle="1">
                <span class="starter-guide-badge">${st.completedCount}/${st.totalCount}</span>
                <div style="min-width:0; flex:1;">
                    <strong style="display:block; font-size:0.8125rem; font-weight:800; color:var(--text-main);">Primeros pasos en Lumen</strong>
                    <small style="display:block; font-size:0.6562rem; color:var(--text-muted);">${st.collapsed ? 'Toca para desplegar tu guía rápida' : 'Configura tu base a tu ritmo'}</small>
                </div>
            </div>
            <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                <button type="button" class="mini-action-btn" data-starter-toggle="1" style="padding:4px 8px; font-size:0.6875rem;">${st.collapsed ? 'Mostrar ▾' : 'Ocultar ▴'}</button>
                <button type="button" class="btn-dismiss-alert" data-starter-dismiss="1" title="Descartar guía" aria-label="Descartar guía">✕</button>
            </div>
        </div>
        <div class="starter-guide-bar"><div class="starter-guide-bar-fill" style="width:${Math.max(8, st.pct)}%;"></div></div>
        ${stepsHtml}
    `;

    card.onclick = (ev) => {
        if (ev.target.closest('[data-starter-dismiss]')) {
            ev.stopPropagation();
            if (!financeData.preferences) financeData.preferences = {};
            financeData.preferences.starterGuideDismissed = true;
            financeData.preferences.showStarterGuide = false;
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            card.remove();
            return;
        }
        if (ev.target.closest('[data-starter-toggle]')) {
            ev.stopPropagation();
            if (!financeData.preferences) financeData.preferences = {};
            financeData.preferences.starterGuideCollapsed = !Boolean(financeData.preferences.starterGuideCollapsed);
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            window.renderStarterChecklistCard();
            return;
        }
        const actBtn = ev.target.closest('[data-starter-act]');
        if (!actBtn) return;
        ev.stopPropagation();
        const act = actBtn.getAttribute('data-starter-act');
        if (act === 'quick_start') {
            window.openQuickStartWizard?.({ autoFromWelcome: false });
        } else if (act === 'accounts') {
            document.getElementById('drawer-accounts')?.click();
        } else if (act === 'new_tx') {
            window.openOmniModal?.({ type: 'expense' });
        } else if (act === 'budget') {
            window.switchMainTab?.('budget');
        } else if (act === 'debts') {
            window.openCardsOverviewFlow?.();
        } else if (act === 'savings') {
            window.openPocketsFlow?.();
        } else if (act === 'payroll') {
            document.getElementById('profile-trigger-btn')?.click();
            setTimeout(() => document.getElementById('menu-salary-btn')?.click(), 40);
        } else if (act === 'notifications') {
            window.openNotificationPrePromptModal?.();
        }
    };
};

if (typeof window.updateDashboard === 'function' && !window.updateDashboard._starterWrapped) {
    const _prevUpdDashStarter = window.updateDashboard;
    const wrappedStarterDash = function (...args) {
        const res = _prevUpdDashStarter.apply(this, args);
        window.renderStarterChecklistCard?.();
        return res;
    };
    wrappedStarterDash._starterWrapped = true;
    window.updateDashboard = wrappedStarterDash;
}

window.addEventListener('lumen:vault-locked', () => {
    document.getElementById('lumen-starter-guide-card')?.remove();
    document.getElementById('notif-preprompt-modal')?.remove();
    document.getElementById('rate-lumen-modal')?.remove();
});

const LUMEN_NATIVE_CHANNEL_ID = 'lumen_alerts_v4';
const LUMEN_NATIVE_CHANNEL_PUBLIC_ID = 'lumen_alerts_pub_v1';
const LUMEN_NATIVE_CHANNEL_DAILY_ID = 'lumen_daily_v1';

const LUMEN_LOCK_PRIVACY_HINTS = Object.freeze({
    private: 'Oculta detalles en pantalla bloqueada y muestra acciones rápidas al desbloquear.',
    mask: 'No muestra valores en dinero ($ ****) ni en pantalla bloqueada ni en el panel.',
    full: 'Muestra concepto y valor en pantalla bloqueada y panel (el Modo Privacidad siempre protege montos).'
});

window.syncNotifLockPrivacyUI = (mode) => {
    const safeMode = ['private', 'mask', 'full'].includes(mode) ? mode : 'private';
    const hiddenInput = document.getElementById('notif-lock-privacy');
    if (hiddenInput) hiddenInput.value = safeMode;
    document.querySelectorAll('#notif-lock-privacy-switch [data-lock-priv]').forEach((btn) => {
        const isOn = btn.getAttribute('data-lock-priv') === safeMode;
        btn.classList.toggle('active', isOn);
        btn.setAttribute('aria-selected', isOn ? 'true' : 'false');
    });
    const hintEl = document.getElementById('notif-lock-privacy-hint');
    if (hintEl) hintEl.textContent = LUMEN_LOCK_PRIVACY_HINTS[safeMode];
};

window.syncDailyReminderTimeUI = () => {
    const chk = document.getElementById('notif-daily-enabled');
    const grp = document.getElementById('notif-daily-time-group');
    const inp = document.getElementById('notif-daily-time');
    if (!chk || !grp) return;
    const isOn = !!chk.checked;
    grp.style.opacity = isOn ? '1' : '0.52';
    if (inp) inp.disabled = !isOn;
};

const _formatLocalIsoDate = (dt) => {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const _hasAnyTransactionLoggedToday = (now = new Date()) => {
    try {
        const todayIso = _formatLocalIsoDate(now);
        const txs = Array.isArray(financeData?.transactions) ? financeData.transactions : [];
        return txs.some((t) => {
            if (!t || t.isDeleted) return false;
            if (String(t.date || '').slice(0, 10) === todayIso) return true;
            if (t.createdAt) {
                const cDt = new Date(t.createdAt);
                if (!Number.isNaN(cDt.getTime()) && _formatLocalIsoDate(cDt) === todayIso) return true;
            }
            return false;
        });
    } catch (_) {
        return false;
    }
};

window.ensureLumenNativeNotifChannel = async (lnPlugin = null) => {
    const LN = lnPlugin || window.Capacitor?.Plugins?.LocalNotifications;
    if (!LN) return;
    for (const legacyId of ['lumen_alerts_v1', 'lumen_alerts_v2', 'lumen_alerts_v3']) {
        await LN.deleteChannel?.({ id: legacyId }).catch(() => {});
    }
    await LN.createChannel?.({
        id: LUMEN_NATIVE_CHANNEL_ID,
        name: 'Vencimientos y Pagos (Privado)',
        description: 'Alertas protegidas en pantalla bloqueada de tarjetas, créditos, recurrentes y CDTs',
        importance: 4,
        visibility: 0,
        vibration: true,
        sound: 'lumen_notify.wav'
    }).catch(() => {});
    await LN.createChannel?.({
        id: LUMEN_NATIVE_CHANNEL_PUBLIC_ID,
        name: 'Vencimientos y Pagos (Visible)',
        description: 'Alertas con detalle visible en pantalla bloqueada y panel',
        importance: 4,
        visibility: 1,
        vibration: true,
        sound: 'lumen_notify.wav'
    }).catch(() => {});
    await LN.createChannel?.({
        id: LUMEN_NATIVE_CHANNEL_DAILY_ID,
        name: 'Recordatorio Diario',
        description: 'Aviso diario opcional si no has registrado movimientos en las últimas 24 h',
        importance: 3,
        visibility: 0,
        vibration: true,
        sound: 'lumen_notify.wav'
    }).catch(() => {});
};

const ensureLumenNotifActionTypes = async (lnPlugin = null) => {
    const LN = lnPlugin || window.Capacitor?.Plugins?.LocalNotifications;
    if (!LN || typeof LN.registerActionTypes !== 'function' || window._lumenNotifActionTypesDone) return;
    try {
        await LN.registerActionTypes({
            types: [
                {
                    id: 'LUMEN_DUE_ACTIONS',
                    actions: [
                        { id: 'pay_now', title: 'Registrar pago' },
                        { id: 'snooze_1d', title: 'Mañana' }
                    ]
                },
                {
                    id: 'LUMEN_OVERDUE_ACTIONS',
                    actions: [
                        { id: 'pay_now', title: 'Revisar ahora' },
                        { id: 'snooze_1d', title: 'Mañana' }
                    ]
                },
                {
                    id: 'LUMEN_DAILY_ACTIONS',
                    actions: [
                        { id: 'add_expense', title: '+ Registrar gasto' },
                        { id: 'no_spend_today', title: 'Hoy no gasté' }
                    ]
                },
                {
                    id: 'LUMEN_CC_CUTOFF_ACTIONS',
                    actions: [
                        { id: 'open_cards', title: 'Ver tarjetas' }
                    ]
                }
            ]
        });
        window._lumenNotifActionTypesDone = true;
    } catch (_) {}
};

let _pendingNotifTapPayload = null;
let _pendingNotifTapTs = 0;

const executeLumenNotificationRoute = async (payload) => {
    if (!payload) return;
    if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) {
        _pendingNotifTapPayload = payload;
        _pendingNotifTapTs = Date.now();
        return;
    }

    const actionId = String(payload.actionId || 'tap');
    const extra = payload.extra || {};
    const route = String(extra.lumenRoute || '');
    const legacyAct = String(extra.lumenAction || '');

    if (actionId === 'snooze_1d') {
        const LN = window.Capacitor?.Plugins?.LocalNotifications;
        if (LN && payload.title) {
            const nextDt = new Date(Date.now() + 24 * 60 * 60 * 1000);
            const prefs = typeof getNotificationPrefs === 'function' ? getNotificationPrefs() : {};
            const [fh, fm] = String(prefs.fireTime || '08:00').split(':').map(Number);
            if (Number.isFinite(fh) && Number.isFinite(fm)) nextDt.setHours(fh, fm, 0, 0);
            await window.ensureLumenNativeNotifChannel(LN);
            await LN.schedule({
                notifications: [{
                    id: 7900 + Math.floor(Math.random() * 900),
                    title: String(payload.title),
                    body: String(payload.body || 'Recordatorio pospuesto desde tu panel.'),
                    channelId: String(payload.channelId || LUMEN_NATIVE_CHANNEL_ID),
                    sound: 'lumen_notify.wav',
                    iconColor: '#00C49F',
                    smallIcon: 'ic_stat_lumen',
                    actionTypeId: 'LUMEN_DUE_ACTIONS',
                    group: 'lumen_due',
                    isExactNotification: false,
                    schedule: { at: nextDt, allowWhileIdle: true },
                    extra
                }]
            }).catch(() => {});
        }
        window.showLumenToast?.('Recordatorio pospuesto para mañana', 'info');
        return;
    }

    if (actionId === 'no_spend_today') {
        try {
            if (!financeData.notificationPrefs) financeData.notificationPrefs = {};
            financeData.notificationPrefs.dailyNoSpendDate = _formatLocalIsoDate(new Date());
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            await window.syncNativeLocalNotifications?.({ allowPrompt: false });
            window.showLumenToast?.('¡Excelente! Día sin gastos confirmado', 'success');
        } catch (_) {}
        return;
    }

    if (actionId === 'add_expense' || route === 'add_expense') {
        if (typeof attemptCloseModals === 'function') attemptCloseModals();
        if (typeof openOmniModal === 'function') openOmniModal({ type: 'expense' });
        return;
    }

    if (legacyAct === 'tax_transition_2027') {
        window.openTaxYearTransitionModal?.({ fromPush: true });
        return;
    }

    if (actionId === 'open_cards' || route === 'cards' || route === 'accounts') {
        if (typeof attemptCloseModals === 'function') attemptCloseModals();
        window.switchMainTab?.('accounts');
        return;
    }

    if (route === 'subscriptions' || actionId === 'pay_now') {
        if (typeof window.openSubscriptionsFlow === 'function') {
            window.openSubscriptionsFlow();
        } else if (typeof attemptCloseModals === 'function' && attemptCloseModals()) {
            document.getElementById('subscriptions-modal')?.classList.remove('hidden');
            if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
        }
        return;
    }

    if (route === 'receivables') {
        if (typeof window.openReceivablesModal === 'function') {
            window.openReceivablesModal();
        } else {
            window.switchMainTab?.('accounts');
        }
        return;
    }

    if (route === 'cdt') {
        if (typeof window.openCDTModal === 'function') {
            window.openCDTModal();
        } else {
            window.switchMainTab?.('accounts');
        }
        return;
    }

    if (route === 'notifications') {
        window.openNotificationsCenter?.();
    }
};

window.addEventListener?.('lumen:vault-unlocked', () => {
    if (!_pendingNotifTapPayload) return;
    const payload = _pendingNotifTapPayload;
    const age = Date.now() - _pendingNotifTapTs;
    _pendingNotifTapPayload = null;
    _pendingNotifTapTs = 0;
    if (age <= 90000) {
        setTimeout(() => executeLumenNotificationRoute(payload), 350);
    }
});

const bindNativeNotifActionListenerOnce = (LocalNotifications) => {
    if (!LocalNotifications || window._lumenNotifActionRouterBound || typeof LocalNotifications.addListener !== 'function') return;
    window._lumenNotifActionRouterBound = true;
    window._lumenTaxTrPushTapBound = true;
    LocalNotifications.addListener('localNotificationActionPerformed', (ev) => {
        const notif = ev?.notification || {};
        const payload = {
            actionId: ev?.actionId || 'tap',
            title: notif.title || '',
            body: notif.body || '',
            channelId: notif.channelId || LUMEN_NATIVE_CHANNEL_ID,
            extra: notif.extra || {}
        };
        setTimeout(() => executeLumenNotificationRoute(payload), 260);
    });
};

window.syncNativeLocalNotifications = async (opts = {}) => {
    if (!window.Capacitor?.isNativePlatform?.()) return;
    if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
    const LocalNotifications = window.Capacitor?.Plugins?.LocalNotifications;
    if (!LocalNotifications) return;

    try {
        const prefs = getNotificationPrefs();
        bindNativeNotifActionListenerOnce(LocalNotifications);

        const pendingList = await LocalNotifications.getPending().catch(() => ({ notifications: [] }));
        if (pendingList?.notifications?.length > 0) {
            await LocalNotifications.cancel({ notifications: pendingList.notifications });
        }
        if (prefs.pushEnabled === false) return;

        let perm = await LocalNotifications.checkPermissions();
        if (perm.display === 'prompt' && opts?.allowPrompt === true) {
            perm = await LocalNotifications.requestPermissions();
        }
        if (perm.display !== 'granted') return;

        await window.ensureLumenNativeNotifChannel(LocalNotifications);
        await ensureLumenNotifActionTypes(LocalNotifications);

        const [rawH, rawM] = String(prefs.fireTime || '08:00').split(':').map(Number);
        const fireHour = Number.isFinite(rawH) ? Math.max(0, Math.min(23, rawH)) : 8;
        const fireMin = Number.isFinite(rawM) ? Math.max(0, Math.min(59, rawM)) : 0;
        const globalOffsets = Array.isArray(prefs.reminderOffsets) && prefs.reminderOffsets.length > 0
            ? prefs.reminderOffsets.map(Number).filter(n => n >= 0 && n <= 30)
            : [prefs.daysBefore || 5, 1, 0];

        const resolveItemOffsets = (customRule) => {
            if (!customRule || customRule === 'default') return globalOffsets;
            if (customRule === 'off') return [];
            return String(customRule).split(',').map(Number).filter(n => !Number.isNaN(n) && n >= 0);
        };

        const globalPrivacyOn = localStorage.getItem('myFinancesPrivacyMode') === 'true';
        const lockPrivacyMode = ['private', 'mask', 'full'].includes(prefs.lockScreenPrivacy) ? prefs.lockScreenPrivacy : 'private';
        const hideAmounts = globalPrivacyOn || lockPrivacyMode === 'mask';
        const dueChannelId = (!globalPrivacyOn && lockPrivacyMode === 'full')
            ? LUMEN_NATIVE_CHANNEL_PUBLIC_ID
            : LUMEN_NATIVE_CHANNEL_ID;

        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
        const currSnap = computeBalancesUpTo(getMonthId(now));
        const toSchedule = [];
        let notifId = 1001;
        const overdueItems = [];

        const scheduleSeriesForDueDate = (title, baseBody, dueDateObj, offsetsArr, kind = 'due', meta = {}) => {
            const route = meta.route || (kind === 'receivable' ? 'receivables' : 'subscriptions');
            const actionTypeId = meta.actionTypeId || (kind === 'cutoff' ? 'LUMEN_CC_CUTOFF_ACTIONS' : 'LUMEN_DUE_ACTIONS');
            offsetsArr.forEach(daysBefore => {
                const fireDate = new Date(dueDateObj.getFullYear(), dueDateObj.getMonth(), dueDateObj.getDate() - daysBefore, fireHour, fireMin, 0);
                if (fireDate <= now || toSchedule.length >= 52) return;
                let whenPrefix;
                if (kind === 'income') {
                    whenPrefix = daysBefore === 0
                        ? '¡Llega hoy!'
                        : (daysBefore === 1 ? 'Llega mañana.' : `Llega en ${daysBefore} días.`);
                } else if (kind === 'receivable') {
                    whenPrefix = daysBefore === 0
                        ? '¡Cobro hoy!'
                        : (daysBefore === 1 ? 'Cobro mañana.' : `Cobro en ${daysBefore} días.`);
                } else if (kind === 'cutoff') {
                    whenPrefix = daysBefore === 0
                        ? 'Corte hoy.'
                        : (daysBefore === 1 ? 'Corta mañana.' : `Corta en ${daysBefore} días.`);
                } else {
                    whenPrefix = daysBefore === 0
                        ? '¡Vence hoy!'
                        : (daysBefore === 1 ? 'Vence mañana.' : `Faltan ${daysBefore} días.`);
                }
                toSchedule.push({
                    id: notifId++,
                    title,
                    body: `${whenPrefix} ${baseBody}`,
                    channelId: dueChannelId,
                    sound: 'lumen_notify.wav',
                    iconColor: '#00C49F',
                    smallIcon: 'ic_stat_lumen',
                    actionTypeId,
                    group: 'lumen_due',
                    summaryText: 'Compromisos financieros',
                    isExactNotification: false,
                    schedule: { at: fireDate, allowWhileIdle: true },
                    extra: { lumenRoute: route, accountId: meta.accountId || '' }
                });
            });
        };

        // A. Préstamos informales con fecha límite (corregido: usa scheduleSeriesForDueDate)
        (financeData.customAccounts || []).filter(a => a.category === 'debt' && (a.isInformalLoan || String(a.id || '').startsWith('InformalDebt_')) && a.informalDueDate).forEach(acc => {
            const bal = round2(currSnap.bals[acc.id] || 0);
            if (bal <= 0.01 || !/^d{4}-d{2}-d{2}$/.test(String(acc.informalDueDate))) return;
            const [iy, im, id] = String(acc.informalDueDate).split('-').map(Number);
            if (!iy || !im || !id) return;
            const dueDate = new Date(iy, im - 1, id, 12, 0, 0);
            const cleanName = stripLeadingEmoji(acc.name);
            if (dueDate < todayStart) {
                overdueItems.push(cleanName);
                return;
            }
            const offsets = resolveItemOffsets(acc.notifRule);
            if (offsets.length === 0) return;
            const amtText = hideAmounts ? 'revisa el detalle en Lumen' : formatMoney(bal);
            scheduleSeriesForDueDate(`Recordatorio ${cleanName}`, `Acuerdo sin intereses: ${amtText}.`, dueDate, offsets, 'due', { route: 'receivables', accountId: acc.id });
        });

        // A2. Tarjetas de Crédito (fecha límite de pago + fecha de corte opcional) y Préstamos NO descontados por nómina
        (financeData.customAccounts || []).filter(a => (a.category === 'credit_card' || (a.category === 'debt' && !a.payrollDeduction && !a.isInformalLoan && !String(a.id || '').startsWith('InformalDebt_')))).forEach(acc => {
            const isCard = acc.category === 'credit_card';
            const cleanName = stripLeadingEmoji(acc.name);
            const bal = round2(currSnap.bals[acc.id] || 0);

            if (acc.paymentDay && (!isCard || prefs.ccPaymentReminder !== false)) {
                const nextDue = typeof getNextUnpaidLiabilityCycle === 'function'
                    ? getNextUnpaidLiabilityCycle(acc, bal, now, 3)
                    : null;
                if (nextDue && nextDue.amount > 0) {
                    if (typeof nextDue.diffDays === 'number' && nextDue.diffDays < 0) {
                        overdueItems.push(cleanName);
                    }
                    const offsets = resolveItemOffsets(acc.notifRule);
                    if (offsets.length > 0) {
                        const titleLabel = isCard
                            ? (/^(tc|tarjeta)/i.test(cleanName) ? `Pago ${cleanName}` : `Pago Tarjeta ${cleanName}`)
                            : `Cuota ${cleanName}`;
                        const amtText = hideAmounts
                            ? 'Revisa el detalle en Lumen.'
                            : `${isCard ? 'Pago mín. estimado' : 'Cuota'}: ${formatMoney(nextDue.amount)} (día ${nextDue.dueDate.getDate()}).`;
                        scheduleSeriesForDueDate(titleLabel, amtText, nextDue.dueDate, offsets, 'due', { route: 'cards', accountId: acc.id });
                    }
                }
            }

            const cutDay = Number(acc.cutoffDay || acc.cutDay || acc.closingDay || 0);
            if (isCard && prefs.ccCutoffReminder === true && cutDay >= 1 && cutDay <= 31 && acc.notifRule !== 'off') {
                const clampDay = (y, m, d) => Math.min(d, new Date(y, m + 1, 0).getDate());
                let cutDt = new Date(now.getFullYear(), now.getMonth(), clampDay(now.getFullYear(), now.getMonth(), cutDay), fireHour, fireMin, 0);
                if (cutDt <= now) {
                    const nm = now.getMonth() + 1;
                    cutDt = new Date(now.getFullYear(), nm, clampDay(now.getFullYear(), nm, cutDay), fireHour, fireMin, 0);
                }
                const titleCut = /^(tc|tarjeta)/i.test(cleanName) ? `Corte ${cleanName}` : `Corte Tarjeta ${cleanName}`;
                scheduleSeriesForDueDate(
                    titleCut,
                    'Cierra tu extracto: buen momento para revisar compras y planear el siguiente ciclo.',
                    cutDt,
                    [1, 0],
                    'cutoff',
                    { route: 'cards', accountId: acc.id, actionTypeId: 'LUMEN_CC_CUTOFF_ACTIONS' }
                );
            }
        });

        // B. Pagos recurrentes / Servicios públicos activos
        (financeData.subscriptions || []).filter(s => s.status === 'active' && !s.isPatrimonialOnly && s.nextBillingDate).forEach(sub => {
            if (typeof isRecurringExpiredAtDate === 'function' && isRecurringExpiredAtDate(sub, sub.nextBillingDate)) return;
            const [y, m, d] = sub.nextBillingDate.split('-').map(Number);
            if (!y || !m || !d) return;
            const dueDt = new Date(y, m - 1, d);
            const dueMId = getMonthId(dueDt);
            const currMId = getMonthId(now);
            if (sub.cycle !== 'weekly' && typeof isRecurringPaidInMonth === 'function' && (isRecurringPaidInMonth(sub, dueMId) || (sub.nextBillingDate.startsWith(currMId) && isRecurringPaidInMonth(sub, currMId)))) return;

            const cleanSubName = stripLeadingEmoji(sub.name);
            const isIncSub = sub.type === 'income';
            if (!isIncSub && dueDt < todayStart) {
                overdueItems.push(cleanSubName);
            }

            const offsets = resolveItemOffsets(sub.notifRule);
            if (offsets.length === 0 && !sub.autoPay) return;
            if (sub.notifRule === 'off') return;

            const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount);
            const prefix = isIncSub ? 'Ingreso' : 'Pago fijo';
            const notifKind = isIncSub ? 'income' : 'due';

            if (sub.autoPay) {
                const priorOffsets = offsets.filter(n => n > 0);
                if (priorOffsets.length > 0) {
                    const amtText = hideAmounts ? 'Registro automático activado.' : `Programado por ${formatMoney(amtCop)} (automático).`;
                    scheduleSeriesForDueDate(`${prefix}: ${cleanSubName}`, amtText, dueDt, priorOffsets, notifKind, { route: 'subscriptions' });
                }

                const dueFireDate = new Date(dueDt.getFullYear(), dueDt.getMonth(), dueDt.getDate(), fireHour, fireMin, 0);
                if (dueFireDate > now && toSchedule.length < 52) {
                    const autoTitle = isIncSub
                        ? `¿Ya recibiste ${cleanSubName}?`
                        : `¿Ya pagaste ${cleanSubName}?`;
                    const autoBody = hideAmounts
                        ? (isIncSub
                            ? 'Estaba programado para hoy. Abre Lumen para confirmar si ya llegó o cambiar el valor.'
                            : 'Estaba programado para hoy. Abre Lumen para confirmar si fue ese valor o cambiarlo.')
                        : (isIncSub
                            ? `Hoy sumamos ${formatMoney(amtCop)} en Lumen. Abre la app para confirmar o cambiar el valor.`
                            : `Hoy descontamos ${formatMoney(amtCop)} en Lumen. Abre la app para confirmar o cambiar el valor.`);
                    toSchedule.push({
                        id: notifId++,
                        title: autoTitle,
                        body: autoBody,
                        channelId: dueChannelId,
                        sound: 'lumen_notify.wav',
                        iconColor: '#00C49F',
                        smallIcon: 'ic_stat_lumen',
                        actionTypeId: 'LUMEN_DUE_ACTIONS',
                        group: 'lumen_due',
                        summaryText: 'Compromisos financieros',
                        isExactNotification: false,
                        schedule: { at: dueFireDate, allowWhileIdle: true },
                        extra: { lumenRoute: 'subscriptions' }
                    });
                }
            } else {
                const amtText = hideAmounts
                    ? (isIncSub ? 'Ingreso programado.' : 'Movimiento programado.')
                    : `Valor: ${formatMoney(amtCop)}.`;
                scheduleSeriesForDueDate(`${prefix}: ${cleanSubName}`, amtText, dueDt, offsets, notifKind, { route: 'subscriptions' });
            }
        });

        // B2. Cuota de manejo en cuentas bancarias
        if (typeof evaluateAccountMgmtFeeCycle === 'function') {
            const mNowId = getMonthId(now);
            const mNextId = getMonthId(new Date(now.getFullYear(), now.getMonth() + 1, 1));
            (financeData.customAccounts || []).filter(a => isAccountMgmtFeeEligible(a) && a.hasMgmtFee).forEach(acc => {
                [mNowId, mNextId].forEach(mId => {
                    const st = evaluateAccountMgmtFeeCycle(acc, mId, currSnap, now);
                    if (!st.enabled || st.status !== 'pending' || !st.dueDate) return;
                    const amtText = hideAmounts ? 'Revisa el detalle en Lumen.' : `Valor: ${formatMoney(st.amount)}.`;
                    scheduleSeriesForDueDate(`Cuota de manejo: ${stripLeadingEmoji(acc.name)}`, amtText, st.dueDate, [2, 0], 'due', { route: 'accounts', accountId: acc.id });
                });
            });
        }

        // C. Vencimientos de CDT / CDAT
        if (typeof getCDTPortfolioInsights === 'function') {
            const cdtInfo = getCDTPortfolioInsights(now);
            (cdtInfo.titulos || []).forEach(t => {
                if (!t.status.estaVencido && t.status.fechaVencimiento) {
                    const [vy, vm, vd] = t.status.fechaVencimiento.split('-').map(Number);
                    const matDate = new Date(vy, vm - 1, vd);
                    const amtText = hideAmounts ? 'Tu título cumple su plazo.' : `Recibes neto: ${formatMoney(t.status.proyeccionTotal.totalAcumulado)}.`;
                    scheduleSeriesForDueDate(`Vencimiento ${t.tipo} ${t.entidad}`, amtText, matDate, [3, 0], 'income', { route: 'cdt' });
                }
            });
        }

        // D. Cobros a Favor con fecha acordada (CxC_)
        if (typeof getAllActiveReceivablesSummary === 'function') {
            const cxcSummary = getAllActiveReceivablesSummary(currSnap, now);
            cxcSummary.items.forEach(item => {
                if (!item.dueDateStr) return;
                const [cy, cm, cd] = item.dueDateStr.split('-').map(Number);
                if (!cy || !cm || !cd) return;
                const dueDt = new Date(cy, cm - 1, cd);
                const offsets = resolveItemOffsets(item.acc?.notifRule);
                if (offsets.length === 0) return;
                let shortOrigin = String(item.originSubtitle || '').replace(/s*•s*/g, ' · ');
                if (item.bridgeInfo?.hasActiveBridge) {
                    const bridgeLabel = item.bridgeInfo.primaryLiabilityCategory === 'credit_card'
                        ? 'Tarjeta prestada'
                        : (item.bridgeInfo.primaryDebtType === 'revolving' ? 'Cupo prestado' : 'Crédito a mi nombre');
                    shortOrigin = `${bridgeLabel} · ${item.bridgeInfo.primaryLiabilityName}`;
                }
                const originSuffix = shortOrigin ? ` · ${shortOrigin}` : '';
                const amtText = hideAmounts
                    ? 'Tienes una cuenta por cobrar acordada.'
                    : `Saldo: ${formatMoney(item.balance)}${originSuffix}.`;
                scheduleSeriesForDueDate(`Cobro a favor: ${item.name}`, amtText, dueDt, offsets, 'receivable', { route: 'receivables' });
            });
        }

        // D2. Resumen consolidado de obligaciones vencidas (1 sola alerta limpia para evitar spam)
        if (prefs.overdueEnabled !== false && overdueItems.length > 0 && toSchedule.length < 56) {
            const uniqOverdue = Array.from(new Set(overdueItems));
            let overdueFire = new Date(now.getFullYear(), now.getMonth(), now.getDate(), fireHour, fireMin, 0);
            if (overdueFire <= now) {
                overdueFire = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, fireHour, fireMin, 0);
            }
            const previewNames = uniqOverdue.slice(0, 2).join(', ') + (uniqOverdue.length > 2 ? ` y ${uniqOverdue.length - 2} más` : '');
            toSchedule.push({
                id: 7050,
                title: uniqOverdue.length === 1 ? '1 obligación vencida · Lumen' : `${uniqOverdue.length} obligaciones vencidas · Lumen`,
                body: `Pendiente por registrar: ${previewNames}.`,
                channelId: dueChannelId,
                sound: 'lumen_notify.wav',
                iconColor: '#00C49F',
                smallIcon: 'ic_stat_lumen',
                actionTypeId: 'LUMEN_OVERDUE_ACTIONS',
                group: 'lumen_due',
                summaryText: 'Compromisos financieros',
                isExactNotification: false,
                schedule: { at: overdueFire, allowWhileIdle: true },
                extra: { lumenRoute: 'subscriptions' }
            });
        }

        // D3. Recordatorio diario inteligente (anti-spam 24 h: si hoy ya registró o marcó "Hoy no gasté", empieza mañana)
        if (prefs.dailyReminderEnabled === true) {
            const [dH, dM] = String(prefs.dailyReminderTime || '19:30').split(':').map(Number);
            const dailyHour = Number.isFinite(dH) ? Math.max(0, Math.min(23, dH)) : 19;
            const dailyMin = Number.isFinite(dM) ? Math.max(0, Math.min(59, dM)) : 30;
            const todayIso = _formatLocalIsoDate(now);
            const skipToday = _hasAnyTransactionLoggedToday(now) || prefs.dailyNoSpendDate === todayIso;
            const startDayOffset = skipToday ? 1 : 0;

            for (let off = startDayOffset; off < startDayOffset + 7; off++) {
                if (toSchedule.length >= 60) break;
                const dailyFire = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off, dailyHour, dailyMin, 0);
                if (dailyFire <= now) continue;
                toSchedule.push({
                    id: 7101 + off,
                    title: '¿Registraste tus movimientos hoy?',
                    body: 'Anota tus gastos en 10 segundos o marca "Hoy no gasté" desde el panel.',
                    channelId: LUMEN_NATIVE_CHANNEL_DAILY_ID,
                    sound: 'lumen_notify.wav',
                    iconColor: '#00C49F',
                    smallIcon: 'ic_stat_lumen',
                    actionTypeId: 'LUMEN_DAILY_ACTIONS',
                    group: 'lumen_daily',
                    isExactNotification: false,
                    schedule: { at: dailyFire, allowWhileIdle: true },
                    extra: { lumenRoute: 'add_expense' }
                });
            }
        }

        // E. Notificación Push Local para confirmar cambio de año tributario 2027 (Ley de Rescate Económico)
        try {
            const activeTaxYr = Number((typeof getTaxParams === 'function' ? getTaxParams()?.year : 2026) || 2026);
            const trSt = JSON.parse(localStorage.getItem('lumen_tax_transition_2027_v1') || 'null');
            if (activeTaxYr < 2027 && trSt?.status !== 'confirmed' && trSt?.status !== 'keep2026' && toSchedule.length < 62) {
                let fireTrDate = null;
                if (trSt?.status === 'snoozed' && /^d{4}-d{2}-d{2}$/.test(String(trSt.snoozeUntilIso || ''))) {
                    const [sy, sm, sd] = trSt.snoozeUntilIso.split('-').map(Number);
                    const cand = new Date(sy, sm - 1, sd, fireHour, fireMin, 0);
                    if (cand > now) fireTrDate = cand;
                } else {
                    const jan1 = new Date(2027, 0, 1, fireHour, fireMin, 0);
                    if (jan1 > now) fireTrDate = jan1;
                }
                if (fireTrDate) {
                    toSchedule.push({
                        id: 8927,
                        title: 'Cambio de año tributario 2027 · Lumen',
                        body: 'Confirma cuándo activar en Lumen la UVT, el SMMLV y las reglas de nómina 2027 (Ley de Rescate).',
                        channelId: dueChannelId,
                        sound: 'lumen_notify.wav',
                        iconColor: '#00C49F',
                        isExactNotification: false,
                        schedule: { at: fireTrDate, allowWhileIdle: true },
                        smallIcon: 'ic_stat_lumen',
                        extra: { lumenAction: 'tax_transition_2027' }
                    });
                }
            }
        } catch (_) {}

        if (toSchedule.length > 0) {
            await LocalNotifications.schedule({ notifications: toSchedule });
        }
    } catch (err) {
        console.warn('No se pudieron programar notificaciones locales:', err);
    }
};

document.addEventListener('change', (e) => {
    if (e.target && e.target.id === 'notif-daily-enabled') {
        window.syncDailyReminderTimeUI?.();
    }
});

document.addEventListener('click', (e) => {
    const chip = e.target.closest('#notif-multi-days-chips [data-nday]');
    if (chip) {
        chip.classList.toggle('active');
        return;
    }
    const lockPrivBtn = e.target.closest('#notif-lock-privacy-switch [data-lock-priv]');
    if (lockPrivBtn) {
        window.syncNotifLockPrivacyUI?.(lockPrivBtn.getAttribute('data-lock-priv') || 'private');
        return;
    }
    const testNotifBtn = e.target.closest('#btn-test-native-notif');
    if (testNotifBtn) {
        if (!window.Capacitor?.isNativePlatform?.()) {
            window.playLumenTxSound?.('income', true);
            window.showLumenToast?.('Vista previa sonora reproducida (el aviso de barra de estado se prueba en Android)', 'info');
            return;
        }
        (async () => {
            const LN = window.Capacitor?.Plugins?.LocalNotifications;
            if (!LN) return;
            let perm = await LN.checkPermissions().catch(() => ({ display: 'prompt' }));
            if (perm.display === 'prompt') {
                perm = await LN.requestPermissions().catch(() => ({ display: 'denied' }));
            }
            if (perm.display !== 'granted') {
                window.showLumenToast?.('Activa el permiso de notificaciones de Lumen en Ajustes de Android', 'warning');
                window.AndroidNativeBridge?.openNotificationChannelSettings?.();
                return;
            }

            await window.ensureLumenNativeNotifChannel(LN);

            let diag = null;
            try {
                const rawDiag = window.AndroidNativeBridge?.getNotificationDiagnosticsJson?.();
                if (rawDiag) diag = JSON.parse(rawDiag);
            } catch (_) {}

            if (diag && diag.channelMuted) {
                if (typeof window.openBentoConfirmModal === 'function') {
                    window.openBentoConfirmModal({
                        title: 'Canal silenciado en Android',
                        subtitle: 'Recordatorios Financieros',
                        message: 'Android tiene silenciado el canal de avisos de Lumen. Ábrelo para activar Sonido y Avisos emergentes.',
                        confirmText: 'Abrir ajustes del canal',
                        cancelText: 'Cerrar',
                        danger: false,
                        onConfirm: () => window.AndroidNativeBridge?.openNotificationChannelSettings?.()
                    });
                } else {
                    window.AndroidNativeBridge?.openNotificationChannelSettings?.();
                }
                return;
            }

            await ensureLumenNotifActionTypes(LN);
        bindNativeNotifActionListenerOnce(LN);
        const selPrivMode = document.getElementById('notif-lock-privacy')?.value || (typeof getNotificationPrefs === 'function' ? getNotificationPrefs().lockScreenPrivacy : 'private');
        const globalPriv = localStorage.getItem('myFinancesPrivacyMode') === 'true';
        const hideAmounts = globalPriv || selPrivMode === 'mask';
        const testChannelId = (!globalPriv && selPrivMode === 'full') ? LUMEN_NATIVE_CHANNEL_PUBLIC_ID : LUMEN_NATIVE_CHANNEL_ID;
        await LN.schedule({
            notifications: [{
                id: 9991,
                title: 'Aviso de prueba · Lumen',
                body: hideAmounts
                    ? 'Notificación protegida sin montos (****). Despliega para ver acciones rápidas.'
                    : (selPrivMode === 'private'
                        ? 'Protegida en pantalla bloqueada. Despliega el panel para probar las acciones rápidas.'
                        : 'Detalle completo, sonido e ícono verificados. Despliega para probar las acciones rápidas.'),
                channelId: testChannelId,
                sound: 'lumen_notify.wav',
                iconColor: '#00C49F',
                actionTypeId: 'LUMEN_DUE_ACTIONS',
                group: 'lumen_due',
                isExactNotification: false,
                schedule: { at: new Date(Date.now() + 3500), allowWhileIdle: true },
                smallIcon: 'ic_stat_lumen',
                extra: { lumenRoute: 'notifications' }
            }]
        });

            if (diag) {
                if (diag.dndActive) {
                    window.showLumenToast?.('Aviso enviado (3 s). Tienes activo No molestar en Android, por eso podría no sonar.', 'warning');
                    return;
                }
                if (diag.ringerMode === 'vibrate' || diag.ringerMode === 'silent' || diag.notifVolume === 0) {
                    window.showLumenToast?.('Aviso enviado (3 s). Tu teléfono está en Vibración o con volumen de notificaciones en 0.', 'warning');
                    return;
                }
            }
            window.showLumenToast?.('Aviso enviado: sonará en 3 segundos (puedes bloquear la pantalla)', 'success');
        })();
        return;
    }
    const testBtn = e.target.closest('#btn-test-tx-sound');
    if (testBtn) {
        const types = ['income', 'expense', 'transfer'];
        const labels = ['Ingreso ♪', 'Gasto ♪', 'Transf. ♪'];
        const idx = Number(testBtn.dataset.demoIdx || 0) % 3;
        testBtn.dataset.demoIdx = String(idx + 1);
        testBtn.textContent = labels[idx];
        window.playLumenTxSound(types[idx], true);
    }
});

// --- PUENTE NATIVO ANDROID SANITIZADO (MOVIDO DESDE CORE.JS PARA CERO DOM EN CORE) ---
    const NATIVE_TEXT_EXT_RE = /\.(?:lumen|lumen-csv|json|csv|ics|txt|md|xml)$/i;
    const NATIVE_BG_AUTOLOCK_MS = 30000;
    const NATIVE_FILE_PICKER_GRACE_MS = 180000;
    let nativeBgEnteredAt = 0;
    let nativeBgLockTimer = null;
    let nativeFileGraceUntil = 0;
window.__extendNativeBridgeGraceWindow = (ms = 45000) => { nativeFileGraceUntil = Math.max(nativeFileGraceUntil, Date.now() + (Number(ms) || 45000)); };

    document.addEventListener('click', (ev) => {
        const trg = ev.target;
        const isFileInput = trg && trg.tagName === 'INPUT' && String(trg.type).toLowerCase() === 'file';
        const isFileTrigger = Boolean(trg?.closest?.('#btn-import-trigger, #btn-import-csv-trigger, #btn-unlock-accountant-csv, #btn-import-lumen-pack, #profile-modal-avatar, #btn-avatar-cam-trigger, #btn-change-profile-photo, #btn-tx-cam-receipt, #btn-tx-pick-receipt'));
        if (isFileInput || isFileTrigger) {
            nativeFileGraceUntil = Date.now() + NATIVE_FILE_PICKER_GRACE_MS;
        }
    }, true);
    document.addEventListener('change', (ev) => {
        if (ev.target && ev.target.tagName === 'INPUT' && String(ev.target.type).toLowerCase() === 'file') {
            setTimeout(() => { nativeFileGraceUntil = 0; }, 1500);
        }
    }, true);

    const arrayBufferToBase64 = (buffer) => {
        const bytes = new Uint8Array(buffer);
        const chunkSize = 8192;
        let binary = '';
        for (let i = 0; i < bytes.length; i += chunkSize) {
            const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
            binary += String.fromCharCode.apply(null, slice);
        }
        return btoa(binary);
    };

    const buildCapacitorFilesystemPayload = async (blobOrResp, fileName = '') => {
        const blob = blobOrResp instanceof Blob ? blobOrResp : await blobOrResp.blob();
        const mime = String(blob.type || '').toLowerCase();
        const isTextPayload = NATIVE_TEXT_EXT_RE.test(String(fileName || ''))
            || mime.startsWith('text/')
            || mime.includes('json')
            || mime.includes('calendar')
            || mime.includes('csv');

        if (isTextPayload) {
            return {
                data: await blob.text(),
                encoding: 'utf8',
                isBinary: false
            };
        }

        const buf = await blob.arrayBuffer();
        return {
            data: arrayBufferToBase64(buf),
            encoding: undefined,
            isBinary: true
        };
    };

    const runNativeSafePrint = ({ bridge = window.AndroidNativeBridge, silentToast = false } = {}) => {
        if (bridge && typeof bridge.print === 'function') {
            try {
                bridge.print();
                return { ok: true, method: 'android-bridge' };
            } catch (err) {
                console.warn('[LumenNative] Error en AndroidNativeBridge.print:', err);
            }
        }

        // Liberar de inmediato cualquier desmascarado temporal de privacidad para PDF
        try { window.dispatchEvent(new Event('afterprint')); } catch (_) {}

        const msg = 'La impresión PDF directa no está disponible en este dispositivo. Usa Copia de Seguridad o Paquete Contador para exportar tus datos.';
        if (!silentToast) {
            if (typeof window.showLumenToast === 'function') {
                window.showLumenToast(msg, 'info');
            } else if (typeof window.openBentoAlertModal === 'function') {
                window.openBentoAlertModal(msg, { title: 'Impresión no disponible' });
            }
        }
        return { ok: false, method: 'fallback-notified' };
    };

    const triggerDeterministicNativeLock = () => {
        if (!window.LumenSecurity?.isPinConfigured?.()) return false;
        if (window.LumenSecurity?.isVaultLocked?.()) return true;
        const lockUiFn = window.LumenAppAuthModals?.initAuthUI || window.initAuthUI;
        if (typeof lockUiFn === 'function') {
            lockUiFn(true);
        } else {
            window.LumenSecurity?.lockVaultSession?.();
            window.forceCloseAllModals?.();
            document.body?.classList.add('app-locked');
            document.getElementById('auth-overlay')?.classList.remove('hidden');
        }
        return true;
    };

    const handleNativeAppStateChange = (state = {}, opts = {}) => {
        const baseLockMs = Number.isFinite(opts.autoLockMs) ? Math.max(0, opts.autoLockMs) : NATIVE_BG_AUTOLOCK_MS;
        const autoLockMs = nativeFileGraceUntil > Date.now()
            ? Math.max(baseLockMs, nativeFileGraceUntil - Date.now())
            : baseLockMs;
        const isActive = Boolean(state && state.isActive);
        if (isActive) {
            setTimeout(() => { nativeFileGraceUntil = 0; }, 1500);
        }

        if (!isActive) {
            document.body?.classList.add('app-bg-shield');
            try { window.LumenDB?.flush?.(); } catch (_) {}
            try { window.LumenSecurity?.flushVault?.(); } catch (_) {}

            nativeBgEnteredAt = Date.now();
            if (nativeBgLockTimer) clearTimeout(nativeBgLockTimer);
            if (window.LumenSecurity?.isPinConfigured?.()) {
                nativeBgLockTimer = setTimeout(() => {
                    nativeBgLockTimer = null;
                    triggerDeterministicNativeLock();
                }, autoLockMs);
            }
            return { shielded: true, active: false };
        }

        if (nativeBgLockTimer) {
            clearTimeout(nativeBgLockTimer);
            nativeBgLockTimer = null;
        }

        const elapsedMs = nativeBgEnteredAt > 0 ? (Date.now() - nativeBgEnteredAt) : 0;
        nativeBgEnteredAt = 0;

        let lockedOnResume = false;
        if (elapsedMs >= autoLockMs && window.LumenSecurity?.isPinConfigured?.()) {
            lockedOnResume = triggerDeterministicNativeLock();
        }

        document.body?.classList.remove('app-bg-shield');
        window.syncAndroidHomeWidgets?.();
        return { shielded: false, active: true, lockedOnResume };
    };

    if (window.Capacitor?.isNativePlatform?.()) {
        const origRevokeObjectURL = URL.revokeObjectURL.bind(URL);
        URL.revokeObjectURL = (url) => {
            setTimeout(() => origRevokeObjectURL(url), 5000);
        };

        const nativeAnchorClick = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function () {
            const rawDlName = this.getAttribute('download');
            const href = this.getAttribute('href') || this.href || '';
            if (rawDlName && (href.startsWith('blob:') || href.startsWith('data:'))) {
                const safeDlName = window.LumenSecurity?.sanitizeFileName
                    ? window.LumenSecurity.sanitizeFileName(rawDlName, 'respaldo_lumen.txt')
                    : String(rawDlName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 90);
                const escapedLabel = window.escapeHtml ? window.escapeHtml(safeDlName) : safeDlName;

                (async () => {
                    try {
                        const fs = window.Capacitor?.Plugins?.Filesystem;
                        const share = window.Capacitor?.Plugins?.Share;
                        if (!fs) {
                            nativeAnchorClick.call(this);
                            return;
                        }
                        const resp = await fetch(href);
                        const fsPayload = await buildCapacitorFilesystemPayload(resp, safeDlName);
                        const buildWriteOptions = (directory) => (
                            fsPayload.encoding
                                ? { path: safeDlName, data: fsPayload.data, directory, encoding: fsPayload.encoding }
                                : { path: safeDlName, data: fsPayload.data, directory }
                        );

                        let savedInDocuments = false;
                        try {
                            await fs.deleteFile({ path: safeDlName, directory: 'DOCUMENTS' }).catch(() => {});
                            await fs.writeFile(buildWriteOptions('DOCUMENTS'));
                            savedInDocuments = true;
                        } catch (docErr) {
                            console.warn('No se pudo guardar en DOCUMENTS:', docErr);
                        }

                        const openShareSheet = async () => {
                            if (!share) return;
                            const cacheRes = await fs.writeFile(buildWriteOptions('CACHE'));
                            try {
                                await share.share({
                                    title: safeDlName,
                                    url: cacheRes.uri,
                                    dialogTitle: 'Compartir archivo'
                                });
                            } finally {
                                setTimeout(() => {
                                    fs.deleteFile({ path: safeDlName, directory: 'CACHE' }).catch(() => {});
                                }, 60000);
                            }
                        };

                    if (savedInDocuments) {
                        if (typeof window.openBentoConfirmModal === 'function') {
                        window.openBentoConfirmModal({
                            title: 'Archivo Guardado',
                            subtitle: 'Carpeta Documentos del teléfono',
                            message: `Se guardó <b>${escapedLabel}</b> en la carpeta <b>Documentos</b> de tu dispositivo (puedes verlo en la app <b>Files / Archivos</b>).`,
                            confirmText: 'Compartir (Drive / Correo)',
                            cancelText: 'Listo',
                            danger: false,
                            onConfirm: () => {
                                openShareSheet().catch(() => {});
                            }
                        });
                    } else if (typeof window.openBentoAlertModal === 'function') {
                        window.openBentoAlertModal(`Archivo guardado en la carpeta Documentos del teléfono:\n${safeDlName}`, {
                            title: 'Archivo Guardado'
                        });
                    }
                    } else {
                        await openShareSheet();
                    }
                } catch (err) {
                    if (err && err.message && !/cancel/i.test(err.message)) {
                        console.error('Error exportando archivo en Android:', err);
                    }
                }
            })();
            return;
        }
        return nativeAnchorClick.call(this);
    };

    window.print = () => {
            runNativeSafePrint();
        };

        const capAppLifecycle = window.Capacitor?.Plugins?.App;
        if (capAppLifecycle && typeof capAppLifecycle.addListener === 'function') {
            capAppLifecycle.addListener('appStateChange', (state) => {
                handleNativeAppStateChange(state);
                if (state && state.isActive) {
                    syncAndroidStatusBarTheme();
                }
            });
        }

    let _lastAndroidStatusBarDark = null;

const syncAndroidStatusBarTheme = (force = false) => {
    const bridge = window.AndroidNativeBridge;
    if (!bridge || typeof bridge.setDarkStatusBar !== 'function') return;

    const dataColorMode = String(document.documentElement?.getAttribute('data-color-mode') || '').toLowerCase();
    const storedMode = String(localStorage.getItem('myFinancesColorMode') || '').toLowerCase();
    const prefersDarkOS = Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);

    let isDark;
    if (dataColorMode === 'light' || storedMode === 'light') {
        isDark = false;
    } else if (dataColorMode === 'dark' || dataColorMode === 'black' || storedMode === 'dark' || storedMode === 'black') {
        isDark = true;
    } else {
        isDark = prefersDarkOS;
    }

    if (!force && _lastAndroidStatusBarDark === isDark) return;
    _lastAndroidStatusBarDark = isDark;
    bridge.setDarkStatusBar(isDark);
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => syncAndroidStatusBarTheme(true));
} else {
    syncAndroidStatusBarTheme(true);
}

const themeObserver = new MutationObserver(() => syncAndroidStatusBarTheme(false));
if (document.documentElement) {
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-color-mode'] });
}
window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change', () => syncAndroidStatusBarTheme(false));
}



    globalThis.LumenAppNativeFx = Object.freeze({
        playLumenTxSound: window.playLumenTxSound,
        openNotificationPrePromptModal: window.openNotificationPrePromptModal,
        openRateLumenModal: window.openRateLumenModal,
        renderStarterChecklistCard: window.renderStarterChecklistCard,
        syncNativeLocalNotifications: window.syncNativeLocalNotifications,
        __lumenReceiveWidgetAction: window.__lumenReceiveWidgetAction,
        syncAndroidHomeWidgets: window.syncAndroidHomeWidgets,
        syncAndroidScreenshotToggleUI: window.syncAndroidScreenshotToggleUI,
        previewBetaDay13SurveyModal: window.previewBetaDay13SurveyModal,
        scheduleAutoRecurringReviewModal: window.scheduleAutoRecurringReviewModal,
        buildCapacitorFilesystemPayload,
        runNativeSafePrint,
        handleNativeAppStateChange
    });
})();

// ============================================================================
// CALCULADORA GLOBAL AUTOMÁTICA EN TODOS LOS CAMPOS DE DINERO (SIN TECLADO OS)
// ============================================================================
(() => {
    if (window._lumenGlobalMoneyCalcInit) return;
    window._lumenGlobalMoneyCalcInit = true;

    const OPS = ['+', '-', '×', '÷'];
    const MONEY_SELECTOR = 'input.money-input, input.qs-inline-money-input, input.shared-extra-amount, input.split-item-amount, input.sim-money-input';

    let sheetEl = null;
    let backdropEl = null;
    let activeInput = null;
    let calcExpr = '';
    let scrollTargetEl = null;
    let prevScrollPaddingBottom = '';
    let modalObs = null;

    const isLumenMoneyInput = (el) => {
        if (!(el instanceof HTMLInputElement)) return false;
        if (el.disabled || el.type === 'hidden' || el.type === 'password' || el.type === 'checkbox' || el.type === 'radio') return false;
        if (el.dataset.noLumenCalc === '1') return false;
        if (el.readOnly && el.dataset.lumenCalcManaged !== '1') return false;
        return el.matches(MONEY_SELECTOR);
    };

    const prepareMoneyInputs = (root = document) => {
        if (!root || typeof root.querySelectorAll !== 'function') return;
        root.querySelectorAll(MONEY_SELECTOR).forEach((inp) => {
            if (!isLumenMoneyInput(inp)) return;
            if (inp.getAttribute('inputmode') !== 'none') inp.setAttribute('inputmode', 'none');
            inp.dataset.lumenCalcManaged = '1';
        });
    };

    const formatThousands = (intStr) => String(intStr || '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

    const formatExprPretty = (raw) => {
        if (!raw) return '0';
        return String(raw)
            .replace(/\d+(?:,\d*)?/g, (tok) => {
                const [iPart, dPart] = tok.split(',');
                const fInt = formatThousands(iPart);
                return dPart !== undefined ? `${fInt},${dPart}` : fInt;
            })
            .replace(/([+×÷])/g, ' $1 ')
            .replace(/(?!^)-/g, ' − ')
            .replace(/\s+/g, ' ')
            .trim();
    };

    const evalCalc = (raw) => {
        if (typeof evaluateCalculatorExpression === 'function') {
            return evaluateCalculatorExpression(raw);
        }
        const cleaned = String(raw || '').replace(/\./g, '').replace(',', '.');
        const num = parseFloat(cleaned);
        return { valid: Number.isFinite(num), value: Number.isFinite(num) ? num : 0 };
    };

    const formatForField = (num) => {
        const clean = Math.max(0, typeof round2 === 'function' ? round2(num) : Math.round(num * 100) / 100);
        if (clean === 0) return '0';
        if (typeof formatNumberInput === 'function') return formatNumberInput(clean);
        return clean.toLocaleString('es-CO', { maximumFractionDigits: 2 });
    };

    const resolveFieldLabel = (inp) => {
        if (!inp) return 'Monto';
        if (inp.id) {
            const lbl = document.querySelector(`label[for="${CSS.escape(inp.id)}"]`);
            const lblTxt = String(lbl?.textContent || '').replace(/[:()*$]+/g, ' ').replace(/\s+/g, ' ').trim();
            if (lblTxt) return lblTxt.slice(0, 28);
        }
        const aria = String(inp.getAttribute('aria-label') || '').trim();
        if (aria) return aria.slice(0, 28);
        const ph = String(inp.placeholder || '').replace(/\(opcional\)/i, '').trim();
        if (ph && !/^0([,.]00)?$/.test(ph) && !/^ej\./i.test(ph)) return ph.slice(0, 28);
        return 'Monto';
    };

    const resolveCalcTxMode = (inp) => {
        const txModal = inp?.closest?.('#transaction-modal') || document.getElementById('transaction-modal');
        if (txModal && !txModal.classList.contains('hidden')) {
            const rawMode = (
                txModal.getAttribute('data-tx-mode')
                || document.getElementById('type')?.value
                || txModal.querySelector('.tx-type-btn.active')?.getAttribute('data-type')
                || 'expense'
            ).toLowerCase();
            if (rawMode === 'income' || rawMode === 'ingreso') return 'income';
            if (rawMode === 'transfer' || rawMode === 'transferencia') return 'transfer';
            return 'expense';
        }
        return 'default';
    };

    const resolveCalcAccent = (inp) => {
        const mode = resolveCalcTxMode(inp);
        if (mode === 'expense') return 'var(--tx-tone, #E11D48)';
        if (mode === 'income') return 'var(--tx-tone, #059669)';
        if (mode === 'transfer') return 'var(--tx-tone, #0033AA)';
        return 'var(--accent)';
    };

    const resolveCurrencySymbol = (inp) => {
        if (inp && inp.id === 'amount') {
            const sym = String(document.getElementById('tx-hero-curr-symbol')?.textContent || '').trim();
            if (sym) return sym;
        }
        return '$';
    };

    const restoreScrollPadding = () => {
        if (scrollTargetEl) {
            scrollTargetEl.style.paddingBottom = prevScrollPaddingBottom;
            scrollTargetEl = null;
            prevScrollPaddingBottom = '';
        }
    };

    const findScrollParent = (el) => {
        let cur = el?.parentElement || null;
        while (cur && cur !== document.body && cur !== document.documentElement) {
            const cs = getComputedStyle(cur);
            if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && cur.clientHeight > 120) {
                return cur;
            }
            cur = cur.parentElement;
        }
        return null;
    };

    const ensureInputVisibleAboveSheet = (inp) => {
        void inp;
        restoreScrollPadding();
    };

    const ensureCalcSheetDom = () => {
        if (!backdropEl) {
            backdropEl = document.createElement('div');
            backdropEl.id = 'lumen-calc-backdrop';
            backdropEl.setAttribute('aria-hidden', 'true');
            document.body.appendChild(backdropEl);

            backdropEl.addEventListener('pointerdown', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
            });
            backdropEl.addEventListener('click', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                closeCalcSheet(true);
            });
        }

        if (sheetEl) return sheetEl;
        sheetEl = document.createElement('div');
        sheetEl.id = 'lumen-calc-sheet';
        sheetEl.setAttribute('role', 'dialog');
        sheetEl.setAttribute('aria-modal', 'true');
        sheetEl.setAttribute('aria-label', 'Calculadora num\u00E9rica Lumen');
        sheetEl.inert = true;
        sheetEl.setAttribute('aria-hidden', 'true');
        sheetEl.innerHTML = `
            <div class="lcs-head">
                <div class="lcs-head-left">
                    <button type="button" id="lcs-tip10-btn" class="lcs-tip-btn hidden">+10% Serv.</button>
                    <span id="lcs-field-pill" class="lcs-field-pill">Monto</span>
                </div>
                <div class="lcs-head-right">
                    <button type="button" class="lcs-pct-pill" data-lcs-key="%" aria-label="Porcentaje">%</button>
                    <button type="button" id="lcs-close-btn" class="lcs-close-btn" aria-label="Cerrar calculadora">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </button>
                </div>
            </div>
            <div class="lcs-display">
                <span id="lcs-expr" class="lcs-expr">0</span>
                <strong id="lcs-res" class="lcs-res">$ 0</strong>
            </div>
            <div class="lcs-grid">
                <button type="button" class="lcs-key is-util is-clear" data-lcs-key="C" aria-label="Limpiar todo">AC</button>
                <button type="button" class="lcs-key is-util" data-lcs-key="BACK" aria-label="Borrar">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><line x1="18" y1="9" x2="12" y2="15"/><line x1="12" y1="9" x2="18" y2="15"/></svg>
                </button>
                <button type="button" class="lcs-key is-op" data-lcs-key="\u00F7" aria-label="Dividir">\u00F7</button>
                <button type="button" class="lcs-key is-op" data-lcs-key="\u00D7" aria-label="Multiplicar">\u00D7</button>
                <button type="button" class="lcs-key is-num" data-lcs-key="7">7</button>
                <button type="button" class="lcs-key is-num" data-lcs-key="8">8</button>
                <button type="button" class="lcs-key is-num" data-lcs-key="9">9</button>
                <button type="button" class="lcs-key is-op" data-lcs-key="-" aria-label="Restar">\u2212</button>
                <button type="button" class="lcs-key is-num" data-lcs-key="4">4</button>
                <button type="button" class="lcs-key is-num" data-lcs-key="5">5</button>
                <button type="button" class="lcs-key is-num" data-lcs-key="6">6</button>
                <button type="button" class="lcs-key is-op" data-lcs-key="+" aria-label="Sumar">+</button>
                <button type="button" class="lcs-key is-num" data-lcs-key="1">1</button>
                <button type="button" class="lcs-key is-num" data-lcs-key="2">2</button>
                <button type="button" class="lcs-key is-num" data-lcs-key="3">3</button>
                <button type="button" class="lcs-key is-ok" data-lcs-key="OK" aria-label="Confirmar">
                    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                </button>
                <button type="button" class="lcs-key is-num is-zero3" data-lcs-key="000">000</button>
                <button type="button" class="lcs-key is-num" data-lcs-key="0">0</button>
                <button type="button" class="lcs-key is-num" data-lcs-key=",">,</button>
            </div>
        `;
        document.body.appendChild(sheetEl);

        sheetEl.addEventListener('pointerdown', (ev) => {
            ev.stopPropagation();
        });

        sheetEl.addEventListener('click', (ev) => {
            const keyBtn = ev.target.closest('[data-lcs-key]');
            if (keyBtn) {
                ev.preventDefault();
                handleCalcKey(keyBtn.getAttribute('data-lcs-key') || '');
                return;
            }
            if (ev.target.closest('#lcs-tip10-btn')) {
                ev.preventDefault();
                toggleTip10();
                return;
            }
            if (ev.target.closest('#lcs-close-btn')) {
                ev.preventDefault();
                closeCalcSheet(true);
            }
        });

        return sheetEl;
    };

    const syncDisplayAndInput = ({ syncInput = true, popResult = false } = {}) => {
        if (!sheetEl) return;
        const exprEl = sheetEl.querySelector('#lcs-expr');
        const resEl = sheetEl.querySelector('#lcs-res');
        const tipBtn = sheetEl.querySelector('#lcs-tip10-btn');
        const pctBtn = sheetEl.querySelector('.lcs-pct-pill');

        const evalRes = evalCalc(calcExpr);
        const prettyExpr = formatExprPretty(calcExpr);
        const currSym = resolveCurrencySymbol(activeInput);
        const hasCompoundExpr = /[+\-\u00D7\u00F7%]/.test(calcExpr.replace(/^-/, ''));
        const hasPendingDecimalTyping = !hasCompoundExpr && /,(?:0)?$/.test(calcExpr);

        if (exprEl) {
            if (hasCompoundExpr) {
                exprEl.textContent = prettyExpr;
                exprEl.classList.add('is-active-expr');
            } else if (calcExpr) {
                exprEl.textContent = resolveFieldLabel(activeInput);
                exprEl.classList.remove('is-active-expr');
            } else {
                exprEl.textContent = '0';
                exprEl.classList.remove('is-active-expr');
            }
            exprEl.scrollLeft = exprEl.scrollWidth;
        }

        if (resEl) {
            let displayVal = `${currSym} 0`;
            if (!evalRes.valid) {
                displayVal = 'Error';
            } else if (calcExpr) {
                if (hasPendingDecimalTyping) {
                    const [iPart, dPart] = calcExpr.split(',');
                    displayVal = `${currSym} ${formatThousands(iPart || '0')},${dPart || ''}`;
                } else {
                    const eqPrefix = hasCompoundExpr ? '= ' : '';
                    displayVal = `${eqPrefix}${currSym} ${formatForField(evalRes.value)}`;
                }
            }
            resEl.textContent = displayVal;
            resEl.classList.toggle('is-long', displayVal.length > 12 && displayVal.length <= 16);
            resEl.classList.toggle('is-long-xl', displayVal.length > 16);

            if (popResult && !document.body.classList.contains('no-animations')) {
                resEl.classList.remove('is-pop');
                void resEl.offsetWidth;
                resEl.classList.add('is-pop');
            }
        }

        let activeOp = '';
        for (let i = calcExpr.length - 1; i >= 0; i--) {
            const ch = calcExpr[i];
            if (OPS.includes(ch)) {
                if (ch === '-' && i === 0) continue;
                activeOp = ch;
                break;
            }
        }
        sheetEl.querySelectorAll('.lcs-key.is-op[data-lcs-key]').forEach((b) => {
            b.classList.toggle('is-active-op', Boolean(activeOp) && b.getAttribute('data-lcs-key') === activeOp);
        });
        if (tipBtn) {
            tipBtn.classList.toggle('is-active', /\+10%$/.test(calcExpr));
        }
        if (pctBtn) {
            pctBtn.classList.toggle('is-active', calcExpr.endsWith('%') && !/\+10%$/.test(calcExpr));
        }

        if (syncInput && activeInput && evalRes.valid) {
            let nextFieldVal = '';
            if (!calcExpr) {
                nextFieldVal = '';
            } else if (hasPendingDecimalTyping) {
                const [iPart, dPart] = calcExpr.split(',');
                nextFieldVal = `${formatThousands(iPart || '0')},${dPart || ''}`;
            } else {
                nextFieldVal = formatForField(evalRes.value);
            }

            if (activeInput.value !== nextFieldVal) {
                activeInput.value = nextFieldVal;
                activeInput.dispatchEvent(new Event('input', { bubbles: true }));
            }
        }
    };

    const toggleTip10 = () => {
        if (!calcExpr) return;
        if (/\+10%$/.test(calcExpr)) {
            calcExpr = calcExpr.slice(0, -4);
            syncDisplayAndInput({ syncInput: true, popResult: true });
            return;
        }
        const cleaned = calcExpr.replace(/[+\-\u00D7\u00F7,]+$/, '');
        const ev = evalCalc(cleaned);
        if (!ev.valid || ev.value <= 0) return;
        const baseStr = formatForField(ev.value).replace(/\./g, '');
        calcExpr = `${baseStr}+10%`;
        syncDisplayAndInput({ syncInput: true, popResult: true });
    };

    const handleCalcKey = (rawKey) => {
        let key = rawKey;
        if (!key) return;
        if (key === '.') key = ',';
        if (key === '*') key = '\u00D7';
        if (key === '/') key = '\u00F7';

        if (key === 'C') {
            calcExpr = '';
            syncDisplayAndInput({ syncInput: true, popResult: true });
            return;
        }
        if (key === 'BACK') {
            calcExpr = calcExpr.slice(0, -1);
            syncDisplayAndInput({ syncInput: true, popResult: true });
            return;
        }
        if (key === '=') {
            const ev = evalCalc(calcExpr);
            if (ev.valid && calcExpr) {
                calcExpr = ev.value > 0 ? formatForField(ev.value).replace(/\./g, '') : '0';
                syncDisplayAndInput({ syncInput: true, popResult: true });
            }
            return;
        }
        if (key === 'OK') {
            closeCalcSheet(true);
            return;
        }
        if (OPS.includes(key)) {
            if (!calcExpr) {
                if (key === '-') {
                    calcExpr = '-';
                    syncDisplayAndInput({ syncInput: false, popResult: false });
                }
                return;
            }
            const lastCh = calcExpr.slice(-1);
            calcExpr = OPS.includes(lastCh) ? calcExpr.slice(0, -1) + key : calcExpr + key;
            syncDisplayAndInput({ syncInput: false, popResult: false });
            return;
        }
        if (key === '%') {
            if (!calcExpr || OPS.includes(calcExpr.slice(-1)) || calcExpr.endsWith('%')) return;
            calcExpr += '%';
            syncDisplayAndInput({ syncInput: true, popResult: true });
            return;
        }
        if (key === ',') {
            const lastSegment = calcExpr.split(/[+\-\u00D7\u00F7]/).pop() || '';
            if (lastSegment.includes(',') || lastSegment.includes('%')) return;
            calcExpr += lastSegment ? ',' : '0,';
            syncDisplayAndInput({ syncInput: true, popResult: false });
            return;
        }
        if (calcExpr.endsWith('%')) return;
        if (key === '000' && (!calcExpr || OPS.includes(calcExpr.slice(-1)))) return;

        const lastSeg = calcExpr.split(/[+\-\u00D7\u00F7]/).pop() || '';
        if (lastSeg === '0') {
            if (key === '0' || key === '000') return;
            calcExpr = calcExpr.slice(0, -1) + key;
            syncDisplayAndInput({ syncInput: true, popResult: true });
            return;
        }
        if (lastSeg.includes(',')) {
            const decDigits = lastSeg.split(',')[1] || '';
            if (decDigits.length >= 2) return;
            if (key === '000') return;
        }

        if (calcExpr.length >= 26) return;
        calcExpr += key;
        syncDisplayAndInput({ syncInput: true, popResult: true });
    };

    const detachModalObserver = () => {
        if (modalObs) {
            modalObs.disconnect();
            modalObs = null;
        }
    };

    const closeCalcSheet = (commit = true) => {
        if (!sheetEl || !sheetEl.classList.contains('is-open')) {
            backdropEl?.classList.remove('is-open');
            if (sheetEl) sheetEl.inert = true;
            return;
        }

        const prevInput = activeInput;
        if (commit && prevInput) {
            const evalRes = evalCalc(calcExpr);
            if (evalRes.valid) {
                const finalVal = calcExpr ? formatForField(evalRes.value) : '';
                if (prevInput.value !== finalVal) {
                    prevInput.value = finalVal;
                    prevInput.dispatchEvent(new Event('input', { bubbles: true }));
                }
                prevInput.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }

        if (prevInput) prevInput.classList.remove('lumen-calc-target-active');
        activeInput = null;
        calcExpr = '';
        detachModalObserver();
        restoreScrollPadding();

        if (document.activeElement && sheetEl.contains(document.activeElement)) {
            try { document.activeElement.blur(); } catch (_) {}
        }
        backdropEl?.classList.remove('is-open');
        sheetEl.classList.remove('is-open');
        sheetEl.inert = true;
        sheetEl.setAttribute('aria-hidden', 'true');
        const exprEl = sheetEl.querySelector('#lcs-expr');
        const resEl = sheetEl.querySelector('#lcs-res');
        if (exprEl) {
            exprEl.textContent = '0';
            exprEl.classList.remove('is-active-expr');
        }
        if (resEl) {
            resEl.textContent = '$ 0';
            resEl.classList.remove('is-long', 'is-long-xl');
        }
    };

    const openCalcSheetFor = (inp) => {
        if (!isLumenMoneyInput(inp)) return;
        if (document.body?.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.()) return;

        ensureCalcSheetDom();

        if (activeInput && activeInput !== inp) {
            activeInput.classList.remove('lumen-calc-target-active');
            const prevEv = evalCalc(calcExpr);
            if (prevEv.valid) {
                const prevFinal = calcExpr ? formatForField(prevEv.value) : '';
                if (activeInput.value !== prevFinal) {
                    activeInput.value = prevFinal;
                    activeInput.dispatchEvent(new Event('input', { bubbles: true }));
                }
                activeInput.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }

        activeInput = inp;
        inp.setAttribute('inputmode', 'none');
        inp.dataset.lumenCalcManaged = '1';
        inp.classList.add('lumen-calc-target-active');
        try { inp.blur(); } catch (_) {}

        const curVal = typeof parseMoneyInput === 'function' ? parseMoneyInput(inp.value) : (parseFloat(String(inp.value || '').replace(/\./g, '').replace(',', '.')) || 0);
        calcExpr = curVal > 0
            ? formatForField(curVal).replace(/\./g, '')
            : (String(inp.value || '').trim() === '0' ? '0' : '');

        const calcMode = resolveCalcTxMode(inp);
        sheetEl.setAttribute('data-tx-mode', calcMode);
        sheetEl.style.setProperty('--calc-accent', resolveCalcAccent(inp));
        const showTip = inp.id === 'amount' || inp.id === 'shared-owed-amount';
        const tipBtn = sheetEl.querySelector('#lcs-tip10-btn');
        if (tipBtn) {
            tipBtn.classList.toggle('hidden', !showTip);
        }
        const pillEl = sheetEl.querySelector('#lcs-field-pill');
        if (pillEl) {
            pillEl.textContent = resolveFieldLabel(inp);
            pillEl.classList.toggle('hidden', inp.id === 'amount');
        }

        syncDisplayAndInput({ syncInput: false, popResult: false });

        backdropEl?.classList.add('is-open');
        sheetEl.inert = false;
        sheetEl.classList.add('is-open');
        sheetEl.setAttribute('aria-hidden', 'false');
        try { sheetEl.querySelector('#lcs-close-btn')?.focus({ preventScroll: true }); } catch (_) {}

        detachModalObserver();
        const ownerModal = inp.closest('.modal');
        if (ownerModal) {
            modalObs = new MutationObserver(() => {
                if (ownerModal.classList.contains('hidden')) closeCalcSheet(false);
            });
            modalObs.observe(ownerModal, { attributes: true, attributeFilter: ['class'] });
        }

        ensureInputVisibleAboveSheet(inp);
    };

    const isCalcOpen = () => Boolean(sheetEl && sheetEl.classList.contains('is-open'));

    // Suprimir teclado del sistema en todos los campos de dinero al tocar o enfocar
    document.addEventListener('pointerdown', (ev) => {
        const t = ev.target;
        if (isLumenMoneyInput(t)) {
            t.setAttribute('inputmode', 'none');
            t.dataset.lumenCalcManaged = '1';
            return;
        }
        if (backdropEl && (t === backdropEl || backdropEl.contains(t))) {
            ev.preventDefault();
            ev.stopPropagation();
            return;
        }
        if (isCalcOpen() && sheetEl && !sheetEl.contains(t)) {
            closeCalcSheet(true);
        }
    }, true);

    document.addEventListener('click', (ev) => {
        const t = ev.target;
        if (!isLumenMoneyInput(t)) return;
        ev.preventDefault();
        openCalcSheetFor(t);
    }, true);

    document.addEventListener('focusin', (ev) => {
        const t = ev.target;
        if (!isLumenMoneyInput(t)) return;
        t.setAttribute('inputmode', 'none');
        t.dataset.lumenCalcManaged = '1';
        if (window.matchMedia?.('(pointer: coarse)')?.matches) {
            try { t.blur(); } catch (_) {}
        }
    }, true);

    // Soporte completo de teclado físico en Escritorio mientras la calculadora está abierta
    document.addEventListener('keydown', (ev) => {
        if (!isCalcOpen()) return;
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;

        const k = ev.key;
        if (k === 'Escape') {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            closeCalcSheet(true);
            return;
        }
        if (k === 'Enter') {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            handleCalcKey('OK');
            return;
        }
        if (k === 'Backspace') {
            ev.preventDefault();
            handleCalcKey('BACK');
            return;
        }
        if (k === 'Delete') {
            ev.preventDefault();
            handleCalcKey('C');
            return;
        }
        if (/^[0-9]$/.test(k)) {
            ev.preventDefault();
            handleCalcKey(k);
            return;
        }
        if (k === ',' || k === '.') {
            ev.preventDefault();
            handleCalcKey(',');
            return;
        }
        if (k === '+' || k === '-' || k === '%') {
            ev.preventDefault();
            handleCalcKey(k);
            return;
        }
        if (k === '*' || k === 'x' || k === 'X') {
            ev.preventDefault();
            handleCalcKey('×');
            return;
        }
        if (k === '/') {
            ev.preventDefault();
            handleCalcKey('÷');
        }
    }, true);

    window.addEventListener('lumen:vault-locked', () => closeCalcSheet(false));

    const bootGlobalMoneyCalc = () => {
        prepareMoneyInputs(document);
        if (document.body) {
            let mutTimer = null;
            new MutationObserver(() => {
                if (mutTimer) return;
                mutTimer = setTimeout(() => {
                    mutTimer = null;
                    prepareMoneyInputs(document);
                }, 120);
            }).observe(document.body, { childList: true, subtree: true });
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootGlobalMoneyCalc, { once: true });
    } else {
        bootGlobalMoneyCalc();
    }

    window.LumenCalcSheet = Object.freeze({
        open: openCalcSheetFor,
        close: closeCalcSheet,
        isOpen: isCalcOpen
    });
})();

// ============================================================
// ENTREGA 4 (V2.3.2): RECEPTOR LOCAL DE PAGOS MOVILES
// Apple Pay / Atajos iOS (App instalada ?qd=1) + Android Compartir / Deep Link
// 100% Local-First | Fail-Closed en RAM | Cero permisos SMS
// ============================================================
(() => {
    'use strict';

    const DRAFT_TTL_MS = 120000;
    const BLOCKED_ALIAS_KEYS = new Set([
        '__proto__', 'proto', 'prototype', 'constructor',
        'tostring', 'valueof', 'hasownproperty', 'isprototypeof',
        'propertyisenumerable', 'tolocalestring',
        '__definegetter__', '__definesetter__', '__lookupgetter__', '__lookupsetter__'
    ]);

    const isBlockedAlias = (rawVal, normVal = '') => {
        const rLow = String(rawVal || '').trim().toLowerCase();
        const nLow = String(normVal || '').trim().toLowerCase();
        if (!rLow) return true;
        if (/__/.test(rLow) || (nLow && /__/.test(nLow))) return true;
        return BLOCKED_ALIAS_KEYS.has(rLow) || (nLow ? BLOCKED_ALIAS_KEYS.has(nLow) : false);
    };

    let _queuedDraft = null;
    let _queuedAtMs = 0;
    let _draftObserver = null;
    let _draftPollTimer = null;
    let _draftExpireTimer = null;
    let _activeUnmatchedAlias = '';
    let _wasReadyOnce = false;
    const INBOX_TTL_MS = 30 * 60 * 1000;
    const MAX_INBOX_ITEMS = 12;
    const MAX_RECENT_LOG = 10;
    let _pendingInbox = [];
    let _recentCapturesLog = [];
    let _activeInboxDraftId = '';
    let _inboxSeq = 0;

    const SOURCE_BADGES = Object.freeze({
        apple_pay: 'Apple Pay',
        ios_sms: 'SMS (iPhone)',
        ios_mail: 'Correo (iPhone)',
        android_share: 'Comprobante',
        android_deeplink: 'Rutina Android',
        android_notif: 'Notificación local',
        shortcut: 'Atajo local',
        external: 'Captura móvil'
    });

    const DEFAULT_QC_SOURCES = Object.freeze({
        apple_pay: true,
        ios_sms: true,
        ios_mail: true,
        android_share: true,
        android_deeplink: true,
        android_notif: true
    });

    const getQuickCapturePrefs = () => {
        if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) {
            return { deliveryMode: 'auto', sources: { ...DEFAULT_QC_SOURCES } };
        }
        const raw = financeData.preferences?.quickCapturePrefs;
        const rawSrc = (raw && typeof raw.sources === 'object' && !Array.isArray(raw.sources)) ? raw.sources : {};
        const sources = {};
        Object.keys(DEFAULT_QC_SOURCES).forEach((k) => {
            sources[k] = rawSrc[k] !== false;
        });
        return {
            deliveryMode: raw?.deliveryMode === 'inbox' ? 'inbox' : 'auto',
            sources
        };
    };

    const saveQuickCapturePrefs = (patch = {}) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) return false;
        const cur = getQuickCapturePrefs();
        const next = {
            deliveryMode: (patch.deliveryMode === 'inbox' || patch.deliveryMode === 'auto') ? patch.deliveryMode : cur.deliveryMode,
            sources: { ...cur.sources }
        };
        if (patch.sources && typeof patch.sources === 'object') {
            Object.keys(DEFAULT_QC_SOURCES).forEach((k) => {
                if (Object.prototype.hasOwnProperty.call(patch.sources, k)) {
                    next.sources[k] = Boolean(patch.sources[k]);
                }
            });
        }
        if (!financeData.preferences || typeof financeData.preferences !== 'object') financeData.preferences = {};
        financeData.preferences.quickCapturePrefs = next;
        if (!financeData.isDemoMode) {
            try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
        }
        return true;
    };

    const isSourceAllowedByPrefs = (sourceKey) => {
        const k = String(sourceKey || '').trim();
        if (!Object.prototype.hasOwnProperty.call(DEFAULT_QC_SOURCES, k)) return true;
        const prefs = getQuickCapturePrefs();
        return prefs.sources[k] !== false;
    };

    const prunePendingInbox = () => {
        const now = Date.now();
        _pendingInbox = _pendingInbox.filter((it) => it && (now - it.createdAt) <= INBOX_TTL_MS);
    };

    const recordCaptureLog = (inboxId, draft, statusLabel = 'En bandeja', reason = '') => {
        const existing = _recentCapturesLog.find((r) => r.inboxId === inboxId);
        if (existing) {
            existing.status = statusLabel;
            if (reason) existing.reason = reason;
            existing.updatedAt = Date.now();
            return;
        }
        _recentCapturesLog.unshift({
            inboxId,
            source: draft.source || 'external',
            merchant: draft.merchant || draft.description || 'Movimiento',
            amount: Number(draft.amount || 0),
            currency: draft.currency || 'COP',
            status: statusLabel,
            reason: reason || '',
            updatedAt: Date.now()
        });
        if (_recentCapturesLog.length > MAX_RECENT_LOG) {
            _recentCapturesLog.length = MAX_RECENT_LOG;
        }
    };

    const esc = (s) => (typeof window.escapeHtml === 'function'
        ? window.escapeHtml(String(s ?? ''))
        : String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

    const cleanField = (raw, maxLen = 80) => String(raw ?? '')
        .replace(/[\u0000-\u001F\u007F]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLen);

    const normalizeAliasKey = (raw) => cleanField(raw, 60)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s*.-]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    const parseAmountFlexible = (rawVal, currency = 'COP') => {
        if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
            return rawVal > 0 ? Math.min(1e13, Math.round(rawVal * 100) / 100) : 0;
        }
        let s = String(rawVal ?? '').trim().replace(/[^\d.,]/g, '');
        if (!s) return 0;

        const hasComma = s.includes(',');
        const hasDot = s.includes('.');

        if (hasComma && hasDot) {
            const lastComma = s.lastIndexOf(',');
            const lastDot = s.lastIndexOf('.');
            if (lastComma > lastDot) {
                s = s.replace(/\./g, '').replace(',', '.');
            } else {
                s = s.replace(/,/g, '');
            }
        } else if (hasComma) {
            const parts = s.split(',');
            if (parts.length === 2 && parts[1].length <= 2) {
                s = parts[0] + '.' + parts[1];
            } else {
                s = s.replace(/,/g, '');
            }
        } else if (hasDot) {
            const parts = s.split('.');
            const lastLen = parts[parts.length - 1].length;
            if (parts.length > 2 || (lastLen === 3 && currency === 'COP')) {
                s = s.replace(/\./g, '');
            } else if (lastLen === 3 && Number(parts[0]) >= 1) {
                s = s.replace(/\./g, '');
            }
        }

        const n = parseFloat(s);
        return (Number.isFinite(n) && n > 0) ? Math.min(1e13, Math.round(n * 100) / 100) : 0;
    };

    const fallbackParseRawBankText = (rawText) => {
        const text = cleanField(rawText, 1000);
        if (!text) return { amount: 0, merchant: '', accountHint: '', inferredType: 'expense', currency: 'COP', dateStr: '' };

        let currency = 'COP';
        if (/\b(USD|US\$|D[O\u00d3]LARES?)\b/i.test(text)) currency = 'USD';
        else if (/\b(EUR|\u20ac|EUROS?)\b/i.test(text)) currency = 'EUR';

        let amount = 0;
        const amtMatch = text.match(/(?:COP|USD|US\$|EUR|\$|\u20ac)\s*([0-9]{1,3}(?:[.,][0-9]{3})*(?:[.,][0-9]{1,2})?|[0-9]+(?:[.,][0-9]{1,2})?)/i)
            || text.match(/\bpor\s+\$?\s*([0-9]{1,3}(?:[.,][0-9]{3})*(?:[.,][0-9]{1,2})?)/i);
        if (amtMatch && amtMatch[1]) {
            amount = parseAmountFlexible(amtMatch[1], currency);
        }

        const isIncome = /\b(recibiste|te\s+envi[o\u00f3]|abono\s+a\s+tu\s+cuenta|consignaci[o\u00f3]n|reembolso|devoluci[o\u00f3]n|pago\s+de\s+n[o\u00f3]mina|transferencia\s+recibida)\b/i.test(text)
            && !/\b(compra|pagaste|retiro|enviaste)\b/i.test(text);

        let merchant = '';
        const mMatch = text.match(/\b(?:en|a|comercio|establecimiento)\s+([A-Z\u00c1\u00c9\u00cd\u00d3\u00da\u00d1a-z\u00e1\u00e9\u00ed\u00f3\u00fa\u00f10-9&'.\- ]{2,44}?)(?=\s+(?:el\s+\d|con\s+|desde\s+|por\s+|el\s+d[i\u00ed]a|tarj|t\.|cta|cuenta|ref|aprob)|[.,;\n]|$)/i);
        if (mMatch && mMatch[1]) merchant = cleanField(mMatch[1], 56);

        let accountHint = '';
        const bankPatterns = [
            [/\bnu(?:\s*bank|\s*gold|\s*pl[a\u00e1]stica)?\b/i, 'Nu'],
            [/\bnequi\b/i, 'Nequi'],
            [/\bdaviplata\b/i, 'DaviPlata'],
            [/\bbancolombia\b/i, 'Bancolombia'],
            [/\bdavivienda\b/i, 'Davivienda'],
            [/\brappi\s*card|rappipay\b/i, 'Rappi'],
            [/\bfalabella\b/i, 'Falabella'],
            [/\bbbva\b/i, 'BBVA'],
            [/\buala|ual[a\u00e1]\b/i, 'Uala'],
            [/\blulo\b/i, 'Lulo'],
            [/\bbogot[a\u00e1]\b/i, 'Bogota'],
            [/\boccidente\b/i, 'Occidente'],
            [/\bscotiabank|colpatria\b/i, 'Colpatria']
        ];
        for (const [re, label] of bankPatterns) {
            if (re.test(text)) { accountHint = label; break; }
        }

        return {
            amount,
            merchant,
            accountHint,
            inferredType: isIncome ? 'income' : 'expense',
            currency,
            dateStr: ''
        };
    };

    const parseExternalQuickDraftParams = (searchStr = '') => {
        const raw = String(searchStr || '').trim();
        if (!raw) return null;
        const q = raw.startsWith('?') ? raw.slice(1) : raw;
        let params;
        try { params = new URLSearchParams(q); } catch (_) { return null; }

        const hasSmsParam = params.has('sms');
        const hasMailParam = params.has('mail');
        const hasTrigger = params.get('qd') === '1'
            || params.get('quickDraft') === '1'
            || params.has('amt')
            || params.has('amount')
            || params.has('raw')
            || hasSmsParam
            || hasMailParam
            || params.has('shareText');
        if (!hasTrigger) return null;

        const rawText = cleanField(params.get('raw') || params.get('sms') || params.get('mail') || params.get('shareText') || params.get('text') || '', 1000);
        const currRaw = String(params.get('curr') || params.get('currency') || '').toUpperCase().trim();
        const currency = (currRaw === 'USD' || currRaw === 'EUR' || currRaw === 'COP') ? currRaw : '';
        const typeRaw = String(params.get('type') || '').toLowerCase().trim();
        const type = (typeRaw === 'income' || typeRaw === 'transfer' || typeRaw === 'expense') ? typeRaw : '';
        const amount = parseAmountFlexible(params.get('amt') || params.get('amount') || '', currency || 'COP');
        const merchant = cleanField(params.get('m') || params.get('merchant') || '', 60);
        const card = cleanField(params.get('card') || params.get('account') || '', 60);
        const description = cleanField(params.get('desc') || params.get('description') || merchant, 80);
        const fallbackSrc = hasSmsParam ? 'ios_sms' : (hasMailParam ? 'ios_mail' : 'apple_pay');
        const source = cleanField(params.get('src') || params.get('source') || fallbackSrc, 24) || fallbackSrc;
        const queueOnly = params.get('queue') === '1' || params.get('inbox') === '1';

        if (!rawText && amount <= 0 && !merchant) return null;

        return parseExternalReceiptPayload({
            source,
            rawText,
            type,
            currency,
            amount,
            merchant,
            card,
            description,
            queueOnly
        });
    };

    const parseExternalReceiptPayload = (inputObj) => {
        if (!inputObj || typeof inputObj !== 'object') return null;
        const source = cleanField(inputObj.source || 'external', 24) || 'external';
        const rawText = cleanField(inputObj.rawText || inputObj.text || '', 1000);

        let parsedRaw = null;
        if (rawText) {
            if (typeof globalThis.parseBankNotificationText === 'function') {
                try { parsedRaw = globalThis.parseBankNotificationText(rawText); } catch (_) { parsedRaw = null; }
            }
            const fb = fallbackParseRawBankText(rawText);
            if (!parsedRaw || (!parsedRaw.amount && !parsedRaw.merchant)) {
                parsedRaw = fb;
            } else {
                if (!parsedRaw.amount && fb.amount) parsedRaw.amount = fb.amount;
                if (!parsedRaw.merchant && fb.merchant) parsedRaw.merchant = fb.merchant;
                if (!parsedRaw.accountHint && fb.accountHint) parsedRaw.accountHint = fb.accountHint;
                if (!parsedRaw.currency && fb.currency) parsedRaw.currency = fb.currency;
            }
        }

        const currRaw = String(inputObj.currency || parsedRaw?.currency || 'COP').toUpperCase().trim();
        const currency = (currRaw === 'USD' || currRaw === 'EUR') ? currRaw : 'COP';
        const explicitAmount = parseAmountFlexible(inputObj.amount ?? 0, currency);
        const amount = explicitAmount > 0 ? explicitAmount : parseAmountFlexible(parsedRaw?.amount ?? 0, currency);
        const merchant = cleanField(inputObj.merchant || parsedRaw?.merchant || '', 60);
        const card = cleanField(inputObj.card || inputObj.accountHint || parsedRaw?.accountHint || '', 60);
        const typeRaw = String(inputObj.type || parsedRaw?.inferredType || 'expense').toLowerCase().trim();
        const type = (typeRaw === 'income' || typeRaw === 'transfer') ? typeRaw : 'expense';
        const description = cleanField(inputObj.description || merchant || (rawText ? rawText.slice(0, 56) : ''), 80);
        const dateStr = cleanField(inputObj.dateStr || parsedRaw?.dateStr || '', 16);

        if (amount <= 0 && !merchant && !rawText) return null;

        return {
            source,
            type,
            currency,
            amount,
            merchant,
            card,
            description,
            dateStr,
            rawText: rawText.slice(0, 320),
            queueOnly: Boolean(inputObj.queueOnly)
        };
    };

    const resolveWalletCardAccountId = (cardHint = '') => {
        const cleanHint = cleanField(cardHint, 60);
        if (!cleanHint || typeof financeData === 'undefined' || !financeData) return '';
        const accs = (Array.isArray(financeData.customAccounts) ? financeData.customAccounts : [])
            .filter((a) => a && !a.isArchived && (a.category === 'credit_card' || a.category === 'asset'));
        if (accs.length === 0) return '';

        const normHint = normalizeAliasKey(cleanHint);
        const aliases = financeData.preferences?.walletCardAliases;
        if (aliases && typeof aliases === 'object' && !Array.isArray(aliases)) {
            if (Object.prototype.hasOwnProperty.call(aliases, normHint)) {
                const mappedId = String(aliases[normHint] || '');
                if (accs.some((a) => String(a.id) === mappedId)) return mappedId;
            }
            for (const [k, v] of Object.entries(aliases)) {
                if (normalizeAliasKey(k) === normHint && accs.some((a) => String(a.id) === String(v))) {
                    return String(v);
                }
            }
        }

        const stripFn = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
        const exact = accs.find((a) => normalizeAliasKey(stripFn(a.name || '')) === normHint);
        if (exact) return String(exact.id);

        const containsMatch = accs.find((a) => {
            const normAcc = normalizeAliasKey(stripFn(a.name || ''));
            return normAcc.length >= 2 && (normHint.includes(normAcc) || normAcc.includes(normHint));
        });
        if (containsMatch) return String(containsMatch.id);

        const hintTokens = normHint.split(' ').filter((w) => w.length >= 2);
        if (hintTokens.length > 0) {
            let best = null;
            let bestScore = 0;
            accs.forEach((a) => {
                const normAcc = normalizeAliasKey(stripFn(a.name || ''));
                let score = 0;
                hintTokens.forEach((tok) => { if (normAcc.includes(tok)) score += 1; });
                if (a.category === 'credit_card' && score > 0) score += 0.25;
                if (score > bestScore) { bestScore = score; best = a; }
            });
            if (best && bestScore >= 1) return String(best.id);
        }
        return '';
    };

    const saveWalletCardAlias = (cardHint, accountId) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) return false;
        const normKey = normalizeAliasKey(cardHint);
        const cleanAccId = cleanField(accountId, 80);
        if (!normKey || !cleanAccId || isBlockedAlias(cardHint, normKey) || isBlockedAlias(cleanAccId, cleanAccId)) return false;
        if (!financeData.preferences || typeof financeData.preferences !== 'object') financeData.preferences = {};
        if (!financeData.preferences.walletCardAliases || typeof financeData.preferences.walletCardAliases !== 'object' || Array.isArray(financeData.preferences.walletCardAliases)) {
            financeData.preferences.walletCardAliases = {};
        }
        Object.defineProperty(financeData.preferences.walletCardAliases, normKey, {
            value: cleanAccId,
            enumerable: true,
            configurable: true,
            writable: true
        });
        try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
        return true;
    };

    const removeWalletCardAlias = (aliasKey) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) return false;
        const map = financeData.preferences?.walletCardAliases;
        if (!map || typeof map !== 'object') return false;
        const cleanK = String(aliasKey || '');
        if (isBlockedAlias(cleanK, cleanK)) return false;
        if (Object.prototype.hasOwnProperty.call(map, cleanK)) {
            delete map[cleanK];
            try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
            return true;
        }
        return false;
    };

    const clearQueuedDraft = () => {
        _queuedDraft = null;
        _queuedAtMs = 0;
        if (_draftObserver) { _draftObserver.disconnect(); _draftObserver = null; }
        if (_draftPollTimer) { clearInterval(_draftPollTimer); _draftPollTimer = null; }
        if (_draftExpireTimer) { clearTimeout(_draftExpireTimer); _draftExpireTimer = null; }
    };

    const isAppReadyForExternalDraft = () => {
        if (typeof document === 'undefined' || !document.body || document.readyState !== 'complete') return false;
        const splashEl = document.getElementById('lumen-splash-screen');
        if (splashEl && splashEl.dataset.dismissed !== '1') return false;
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return false;
        if (document.body.classList.contains('app-locked')) return false;
        const authOverlay = document.getElementById('auth-overlay');
        if (authOverlay && !authOverlay.classList.contains('hidden')) return false;
        return typeof window.openOmniModal === 'function';
    };

    const renderAliasLearnPillInOmni = (cardAliasRaw) => {
        if (typeof document === 'undefined') { _activeUnmatchedAlias = ''; return; }
        const txForm = document.getElementById('transaction-form');
        if (!txForm) return;
        let box = document.getElementById('tx-wallet-alias-learn-box');
        const cleanAlias = cleanField(cardAliasRaw, 50);
        if (!cleanAlias) {
            _activeUnmatchedAlias = '';
            if (box) { box.innerHTML = ''; box.classList.add('hidden'); }
            return;
        }
        _activeUnmatchedAlias = cleanAlias;
        if (!box) {
            box = document.createElement('div');
            box.id = 'tx-wallet-alias-learn-box';
            box.className = 'eqc-alias-learn-box';
            const accGroup = document.getElementById('account')?.closest('.form-group');
            if (accGroup && accGroup.parentElement) accGroup.insertAdjacentElement('afterend', box);
            else txForm.prepend(box);
        }
        box.classList.remove('hidden');
        box.innerHTML = `
            <label class="eqc-alias-learn-label">
                <input type="checkbox" id="tx-wallet-alias-learn-check" checked />
                <span>Recordar <b>"${esc(cleanAlias)}"</b> para la cuenta elegida en pr\u00f3ximos pagos m\u00f3viles</span>
            </label>
        `;
    };

    const explainExternalDraftClassification = (draft) => {
        if (!draft || globalThis.LumenSecurity?.isVaultLocked?.()) {
            return { categoryFull: '', categoryLabel: '', accountId: '', accountName: '', tag: '', matchedRuleId: '', reason: '' };
        }
        const stripFn = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
        let categoryFull = '';
        let categoryLabel = '';
        let accountId = '';
        let tag = '';
        let matchedRuleId = '';
        const reasons = [];

        if (draft.type !== 'transfer' && typeof globalThis.LumenRules?.evaluateRulesForDraft === 'function') {
            const rHit = globalThis.LumenRules.evaluateRulesForDraft({
                type: draft.type,
                merchant: draft.merchant || '',
                description: draft.description || '',
                rawText: draft.rawText || ''
            });
            if (rHit && rHit.matched) {
                matchedRuleId = rHit.ruleId || 'rule';
                if (rHit.category) {
                    categoryFull = `${rHit.category}::${rHit.subcategory || 'General'}`;
                    categoryLabel = rHit.subcategory && rHit.subcategory !== 'General'
                        ? `${stripFn(rHit.category)} › ${rHit.subcategory}`
                        : stripFn(rHit.category);
                }
                if (rHit.accountId) accountId = rHit.accountId;
                if (rHit.tag) tag = rHit.tag;
                reasons.push(rHit.reason || 'Regla local aplicada');
            }
        }

        if (!accountId && draft.card) {
            accountId = resolveWalletCardAccountId(draft.card);
            if (accountId) {
                const accObj = typeof getAccountObj === 'function' ? getAccountObj(accountId) : null;
                const cleanAcc = accObj ? stripFn(accObj.name || accountId) : accountId;
                reasons.push(`Medio vinculado: ${cleanAcc}`);
            }
        }

        if (draft.type !== 'transfer' && !categoryFull && draft.merchant) {
            if (typeof predictTxDefaultsFromMerchant === 'function') {
                try {
                    const pred = predictTxDefaultsFromMerchant(draft.merchant, draft.type);
                    if (pred && pred.category) {
                        categoryFull = `${pred.category}::${pred.subcategory || 'General'}`;
                        categoryLabel = pred.subcategory && pred.subcategory !== 'General'
                            ? `${stripFn(pred.category)} › ${pred.subcategory}`
                            : stripFn(pred.category);
                        reasons.push(`Sugerido por tu historial · ${categoryLabel}`);
                    }
                    if (!accountId && pred?.account) accountId = pred.account;
                } catch (_) {}
            }
            if (!categoryFull && typeof predictCategory === 'function') {
                try {
                    const pCat = predictCategory(draft.merchant, draft.type) || '';
                    if (pCat) {
                        categoryFull = pCat;
                        const [cN, sN] = pCat.split('::');
                        categoryLabel = (sN && sN !== 'General') ? `${stripFn(cN)} › ${sN}` : stripFn(cN);
                        reasons.push(`Clasificación sugerida · ${categoryLabel}`);
                    }
                } catch (_) {}
            }
        }

        const accObjFinal = accountId && typeof getAccountObj === 'function' ? getAccountObj(accountId) : null;
        const accountName = accObjFinal ? stripFn(accObjFinal.name || accountId) : accountId;
        if (reasons.length === 0) {
            reasons.push(draft.merchant ? 'Comercio nuevo · elige categoría en (+)' : 'Borrador listo · confirma los datos en (+)');
        }

        return {
            categoryFull,
            categoryLabel,
            accountId,
            accountName,
            tag,
            matchedRuleId,
            reason: reasons.join(' · ')
        };
    };

    const renderCaptureReasonInOmni = (draft, explanation) => {
        const txForm = document.getElementById('transaction-form');
        if (!txForm) return;
        let box = document.getElementById('tx-capture-reason-box');
        if (!draft || !explanation || !explanation.reason) {
            box?.remove();
            return;
        }
        if (!box) {
            box = document.createElement('div');
            box.id = 'tx-capture-reason-box';
            box.className = 'tx-capture-reason-box';
            const heroCard = document.getElementById('tx-hero-amount-card');
            if (heroCard && heroCard.parentElement) heroCard.insertAdjacentElement('afterend', box);
            else txForm.prepend(box);
        }
        const srcLabel = SOURCE_BADGES[draft.source] || 'Captura móvil';
        const canCreateRule = Boolean(draft.merchant && !explanation.matchedRuleId && typeof window.openClassificationRulesModal === 'function');
        box.innerHTML = `
            <div class="tx-capture-reason-copy">
                <span class="tx-capture-src-badge">${esc(srcLabel)}</span>
                <small>${esc(explanation.reason)}</small>
            </div>
            ${canCreateRule ? `<button type="button" class="mini-action-btn tx-capture-rule-btn" data-make-rule="1">+ Regla</button>` : ''}
        `;
        box.querySelector('[data-make-rule]')?.addEventListener('click', () => {
            window.openClassificationRulesModal?.({
                pattern: draft.merchant,
                txType: draft.type === 'income' ? 'income' : 'expense',
                field: 'any',
                categoryFull: explanation.categoryFull || ''
            });
        });
    };

    const renderCaptureInboxCard = () => {
        if (typeof document === 'undefined') return;
        const dashContainer = document.getElementById('dashboard-widgets-container');
        let card = document.getElementById('lumen-capture-inbox-card');

        if (
            !dashContainer ||
            globalThis.LumenSecurity?.isVaultLocked?.() ||
            (typeof activeMainTab !== 'undefined' && activeMainTab !== 'home') ||
            (typeof isDashboardEditMode !== 'undefined' && isDashboardEditMode)
        ) {
            card?.remove();
            return;
        }

        prunePendingInbox();
        if (_pendingInbox.length === 0) {
            card?.remove();
            return;
        }

        if (!card && dashContainer.parentElement) {
            card = document.createElement('section');
            card.id = 'lumen-capture-inbox-card';
            card.className = 'capture-inbox-card';
            dashContainer.parentElement.insertBefore(card, dashContainer);
        }
        if (!card) return;

        const fmtAmt = (d) => {
            const val = Number(d.amount || 0);
            if (val <= 0) return 'Sin monto';
            if (d.currency && d.currency !== 'COP') {
                return `${d.currency} ${val.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            }
            return typeof formatMoney === 'function' ? formatMoney(val) : `$ ${Math.round(val).toLocaleString('es-CO')}`;
        };

        const rowsHtml = _pendingInbox.map((item) => {
            const d = item.draft;
            const ex = explainExternalDraftClassification(d);
            item.explanation = ex;
            const title = d.merchant || d.description || 'Captura recibida';
            const srcBadge = SOURCE_BADGES[d.source] || 'Captura';
            const showRuleBtn = Boolean(d.merchant && !ex.matchedRuleId && typeof window.openClassificationRulesModal === 'function');
            return `
                <div class="capture-inbox-row" data-inbox-id="${esc(item.inboxId)}">
                    <div class="capture-inbox-row-top">
                        <div class="capture-inbox-row-title">
                            <span class="tx-capture-src-badge">${esc(srcBadge)}</span>
                            <strong>${esc(title)}</strong>
                        </div>
                        <strong class="capture-inbox-amt privacy-sensitive ${d.type === 'income' ? 'positive' : ''}">${esc(fmtAmt(d))}</strong>
                    </div>
                    <small class="capture-inbox-reason">${esc(ex.reason)}</small>
                    <div class="capture-inbox-actions">
                        <button type="button" class="mini-action-btn capture-inbox-btn-primary" data-inbox-act="review">Revisar en (+)</button>
                        ${showRuleBtn ? `<button type="button" class="mini-action-btn" data-inbox-act="rule">+ Regla</button>` : ''}
                        <button type="button" class="mini-action-btn capture-inbox-btn-muted" data-inbox-act="dismiss">Descartar</button>
                    </div>
                </div>
            `;
        }).join('');

        card.innerHTML = `
            <div class="capture-inbox-head">
                <div class="capture-inbox-head-left">
                    <span class="capture-inbox-count">${_pendingInbox.length}</span>
                    <div>
                        <strong>Capturas por confirmar</strong>
                        <small>Borradores locales en memoria · ningún saldo cambia hasta confirmar</small>
                    </div>
                </div>
                <button type="button" class="mini-action-btn" data-inbox-clear="1" style="font-size:0.6562rem; padding:4px 8px;">Limpiar</button>
            </div>
            <div class="capture-inbox-list">${rowsHtml}</div>
        `;

        card.onclick = (ev) => {
            if (ev.target.closest('[data-inbox-clear]')) {
                ev.stopPropagation();
                _pendingInbox.forEach((it) => recordCaptureLog(it.inboxId, it.draft, 'Descartado'));
                _pendingInbox = [];
                _activeInboxDraftId = '';
                card.remove();
                return;
            }
            const btn = ev.target.closest('[data-inbox-act]');
            if (!btn) return;
            ev.stopPropagation();
            const row = btn.closest('[data-inbox-id]');
            const id = row?.getAttribute('data-inbox-id') || '';
            const item = _pendingInbox.find((it) => it.inboxId === id);
            if (!item) return;
            const act = btn.getAttribute('data-inbox-act');
            if (act === 'review') {
                applyExternalDraftToOmniModal(item.draft, item.inboxId);
            } else if (act === 'rule') {
                window.openClassificationRulesModal?.({
                    pattern: item.draft.merchant || item.draft.description || '',
                    txType: item.draft.type === 'income' ? 'income' : 'expense',
                    field: 'any'
                });
            } else if (act === 'dismiss') {
                _pendingInbox = _pendingInbox.filter((it) => it.inboxId !== id);
                if (_activeInboxDraftId === id) _activeInboxDraftId = '';
                recordCaptureLog(id, item.draft, 'Descartado');
                renderCaptureInboxCard();
            }
        };
    };

    window.renderCaptureInboxCard = renderCaptureInboxCard;

    const applyExternalDraftToOmniModal = (draft, inboxId = '') => {
        if (!draft || typeof window.openOmniModal !== 'function' || globalThis.LumenSecurity?.isVaultLocked?.()) return false;
        _wasReadyOnce = true;
        _activeInboxDraftId = inboxId || '';

        if (document.visibilityState === 'visible') {
            document.body?.classList.remove('app-bg-shield');
        }
        if (typeof closeSideDrawer === 'function') closeSideDrawer();

        const explanation = explainExternalDraftClassification(draft);
        const matchedAccId = explanation.accountId || '';
        const isFx = Boolean(draft.currency && draft.currency !== 'COP');
        const predictedCat = explanation.categoryFull || '';

        const sourceTitles = {
            apple_pay: 'Pago con Apple Pay',
            ios_sms: 'Alerta SMS (iPhone)',
            ios_mail: 'Correo bancario (iPhone)',
            android_share: 'Comprobante compartido',
            android_deeplink: 'Captura r\u00e1pida m\u00f3vil',
            shortcut: 'Atajo r\u00e1pido'
        };

        window.openOmniModal({
            mode: 'create',
            type: draft.type,
            title: sourceTitles[draft.source] || 'Captura r\u00e1pida',
            amount: (!isFx && draft.amount > 0) ? draft.amount : '',
            account: matchedAccId || '',
            category: predictedCat || '',
            description: draft.description || draft.merchant || '',
            merchant: draft.merchant || '',
            status: 'closed',
            installments: 1
        });

        if (isFx) {
            if (typeof window.setActiveTxCurrency === 'function') {
                window.setActiveTxCurrency(draft.currency, { preserveAmount: false, clearOnSwitch: false });
            }
            const amtEl = document.getElementById('amount');
            if (amtEl && draft.amount > 0) {
                amtEl.value = typeof formatNumberInput === 'function' ? formatNumberInput(draft.amount, 2) : String(draft.amount);
                amtEl.dispatchEvent(new Event('input', { bubbles: true }));
            }
        }

        if (explanation.tag) {
            const tagInp = document.getElementById('trans-tags');
            if (tagInp) {
                const curT = String(tagInp.value || '').trim();
                const tok = `#${explanation.tag}`;
                if (!curT.toLowerCase().includes(tok.toLowerCase())) {
                    tagInp.value = curT ? `${curT} ${tok}` : tok;
                    tagInp.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }
        }

        if (draft.merchant) {
            const descEl = document.getElementById('description');
            if (descEl) descEl.dispatchEvent(new Event('input', { bubbles: true }));
        }

        if (draft.dateStr) {
            const dateEl = document.getElementById('trans-date');
            if (dateEl) {
                dateEl.value = draft.dateStr;
                dateEl.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }

        if (draft.card && !matchedAccId) {
            renderAliasLearnPillInOmni(draft.card);
        } else {
            renderAliasLearnPillInOmni('');
        }

        renderCaptureReasonInOmni(draft, explanation);

        if (typeof window.showToast === 'function') {
            const via = SOURCE_BADGES[draft.source] || 'captura móvil';
            window.showToast(`Borrador listo (${via}). Revisa y guarda.`);
        }
        return true;
    };

    const pushDraftToInbox = (draft) => {
        prunePendingInbox();
        const now = Date.now();
        const dup = _pendingInbox.find((it) => (now - it.createdAt) < 4000
            && it.draft.source === draft.source
            && it.draft.amount === draft.amount
            && it.draft.merchant === draft.merchant);
        if (dup) return dup;

        const inboxId = `cap_${++_inboxSeq}_${Math.random().toString(36).slice(2, 6)}`;
        const explanation = explainExternalDraftClassification(draft);
        const item = { inboxId, draft, explanation, createdAt: now };
        _pendingInbox.unshift(item);
        if (_pendingInbox.length > MAX_INBOX_ITEMS) _pendingInbox.length = MAX_INBOX_ITEMS;
        recordCaptureLog(inboxId, draft, 'En bandeja', explanation.reason);
        return item;
    };

    const tryFlushQueuedDraft = () => {
        if (!isAppReadyForExternalDraft()) return;
        renderCaptureInboxCard();
        if (!_queuedDraft) return;
        if ((Date.now() - _queuedAtMs) > DRAFT_TTL_MS) {
            clearQueuedDraft();
            return;
        }
        const nextItem = _queuedDraft;
        clearQueuedDraft();
        if (nextItem.draft && !nextItem.draft.queueOnly) {
            setTimeout(() => applyExternalDraftToOmniModal(nextItem.draft, nextItem.inboxId || ''), 160);
        }
    };

    const enqueueExternalDraft = (payloadOrJson, opts = {}) => {
        let obj = payloadOrJson;
        if (typeof payloadOrJson === 'string') {
            try { obj = JSON.parse(payloadOrJson); } catch (_) { obj = { source: 'android_share', rawText: payloadOrJson }; }
        }
        const draft = parseExternalReceiptPayload(obj);
        if (!draft) return false;
        if (opts && opts.queueOnly) draft.queueOnly = true;
        if (!(opts && opts.bypassSourceFilter) && !isSourceAllowedByPrefs(draft.source)) {
            recordCaptureLog(`skip_${++_inboxSeq}`, draft, 'Omitido por filtro', 'Canal pausado en Captura rápida');
            return false;
        }
        if (getQuickCapturePrefs().deliveryMode === 'inbox') {
            draft.queueOnly = true;
        }

        const item = pushDraftToInbox(draft);
        const readyNow = isAppReadyForExternalDraft();

        if (readyNow) {
            renderCaptureInboxCard();
            const txModalOpen = Boolean(document.getElementById('transaction-modal') && !document.getElementById('transaction-modal').classList.contains('hidden'));
            if (draft.queueOnly || txModalOpen) {
                window.showLumenToast?.('Captura agregada a tu bandeja en Inicio.', 'info');
                return true;
            }
            requestAnimationFrame(() => applyExternalDraftToOmniModal(item.draft, item.inboxId));
            return true;
        }

        clearQueuedDraft();
        _queuedDraft = item;
        _queuedAtMs = Date.now();
        _draftExpireTimer = setTimeout(clearQueuedDraft, DRAFT_TTL_MS);

        if (typeof MutationObserver === 'function' && typeof document !== 'undefined') {
            _draftObserver = new MutationObserver(tryFlushQueuedDraft);
            if (document.body) _draftObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
            const authOv = document.getElementById('auth-overlay');
            if (authOv) _draftObserver.observe(authOv, { attributes: true, attributeFilter: ['class'] });
        }
        _draftPollTimer = setInterval(tryFlushQueuedDraft, 220);
        return true;
    };

    const captureUrlQuickDraftOnBoot = () => {
        if (typeof window === 'undefined' || !window.location) return false;
        const searchStr = String(window.location.search || '');
        if (!searchStr) return false;
        const draft = parseExternalQuickDraftParams(searchStr);
        if (!draft) return false;

        try {
            if (typeof window.history?.replaceState === 'function') {
                const cleanUrl = `${window.location.pathname || '/'}${window.location.hash || ''}`;
                window.history.replaceState(null, '', cleanUrl);
            }
        } catch (_) {}

        return enqueueExternalDraft(draft);
    };

    // Punto de entrada directo con ACK para MainActivity.java (Android Share / Deep Link)
    window.__lumenReceiveExternalDraft = (rawJson) => {
        return enqueueExternalDraft(rawJson) ? 'ACK' : 'IGNORED';
    };

    window.openPendingExternalDraftFlow = () => {
        tryFlushQueuedDraft();
    };

    // Guardar alias aprendido al confirmar el formulario (+)
    if (typeof document !== 'undefined') {
        document.addEventListener('submit', (ev) => {
            if (!ev.target || ev.target.id !== 'transaction-form') return;
            if (_activeUnmatchedAlias) {
                const chk = document.getElementById('tx-wallet-alias-learn-check');
                const accSel = document.getElementById('account');
                if (chk?.checked && accSel?.value) {
                    saveWalletCardAlias(_activeUnmatchedAlias, accSel.value);
                }
                renderAliasLearnPillInOmni('');
            }
            if (_activeInboxDraftId) {
                const doneId = _activeInboxDraftId;
                const doneItem = _pendingInbox.find((it) => it.inboxId === doneId);
                _pendingInbox = _pendingInbox.filter((it) => it.inboxId !== doneId);
                _activeInboxDraftId = '';
                if (doneItem) recordCaptureLog(doneId, doneItem.draft, 'Confirmado');
                document.getElementById('tx-capture-reason-box')?.remove();
                setTimeout(renderCaptureInboxCard, 60);
            }
        }, true);

        document.addEventListener('lumen:tx-modal-close', () => {
            renderAliasLearnPillInOmni('');
            document.getElementById('tx-capture-reason-box')?.remove();
            _activeInboxDraftId = '';
            renderCaptureInboxCard();
        });
    }

    const detectQuickCapturePlatform = () => {
        try {
            const capPlat = String(window.Capacitor?.getPlatform?.() || '').toLowerCase();
            if (capPlat === 'android') return 'android';
            if (capPlat === 'ios') return 'ios';
        } catch (_) {}
        const ua = String(navigator?.userAgent || '');
        const platStr = String(navigator?.platform || '');
        const touchPts = Number(navigator?.maxTouchPoints || 0);
        if ((typeof IS_ANDROID_ENV !== 'undefined' && IS_ANDROID_ENV) || /android/i.test(ua)) return 'android';
        if ((typeof IS_IOS_ENV !== 'undefined' && IS_IOS_ENV) || /iphone|ipad|ipod/i.test(ua) || (platStr === 'MacIntel' && touchPts > 1)) return 'ios';
        return 'desktop';
    };

    const syncQuickCaptureMenuSubtitle = () => {
        if (typeof document === 'undefined') return;
        const subEl = document.getElementById('menu-quick-capture-sub');
        if (!subEl) return;
        const p = detectQuickCapturePlatform();
        if (p === 'ios') subEl.textContent = 'Apple Pay autom\u00e1tico con Atajos (iPhone)';
        else if (p === 'android') subEl.textContent = 'Compartir comprobantes y rutinas en Android';
        else subEl.textContent = 'Apple Pay (iPhone) y Compartir en Android';
    };

    const resolveShortcutBaseUrl = () => {
        try {
            const loc = window.location;
            if (loc && loc.protocol === 'https:' && loc.hostname && loc.hostname !== 'localhost') {
                return `${loc.origin}${loc.pathname}`;
            }
        } catch (_) {}
        return 'https://funcionif.co/lumen/';
    };

    /* === IOS 27 SHORTCUT PROMPT BUILDER V2.3.2 === */
    const IOS_GUIDE_MODE_KEY = 'lumen_eqc_ios_guide_mode';

    const detectIosMajorVersion = (uaOverride = null) => {
        const ua = String(uaOverride !== null ? uaOverride : (typeof navigator !== 'undefined' ? (navigator.userAgent || '') : ''));
        let best = 0;
        const mOs = ua.match(/(?:CPU (?:iPhone )?OS|iPh(?:one)? OS)\s+(\d+)[._]/i);
        if (mOs) best = Math.max(best, parseInt(mOs[1], 10) || 0);
        const isIosLike = /iphone|ipad|ipod/i.test(ua)
            || (uaOverride === null && typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && Number(navigator.maxTouchPoints || 0) > 1);
        const mVer = ua.match(/\bVersion\/(\d+)\./i);
        if (mVer && isIosLike) best = Math.max(best, parseInt(mVer[1], 10) || 0);
        return best;
    };

    const resolveDefaultIosGuideMode = (uaOverride = null) => {
        if (uaOverride === null) {
            try {
                const saved = localStorage.getItem(IOS_GUIDE_MODE_KEY);
                if (saved === 'prompt' || saved === 'steps') return saved;
            } catch (_) {}
        }
        return detectIosMajorVersion(uaOverride) >= 27 ? 'prompt' : 'steps';
    };

    const buildIosShortcutTemplates = (rawBaseUrl, deliveryMode = 'auto') => {
        const bUrl = String(rawBaseUrl || 'https://funcionif.co/lumen/').trim();
        const isInbox = deliveryMode === 'inbox';
        const qMid = isInbox ? '&queue=1' : '';
        const payPrefix = `${bUrl}?qd=1&src=apple_pay${qMid}`;
        const smsPrefix = `${bUrl}?qd=1&src=ios_sms${qMid}&sms=`;
        const mailPrefix = `${bUrl}?qd=1&src=ios_mail${qMid}&mail=`;

        const payUrl = `${payPrefix}&amt=[Monto]&m=[Comercio]&card=[Tarjeta]`;
        const smsUrl = `${smsPrefix}[Texto del mensaje]`;
        const mailUrl = `${mailPrefix}[Contenido del correo]`;

        const payPrompt = `De la transacci\u00f3n recibida en la Entrada del atajo, pasa el Monto, el Comercio y la Tarjeta o pase por la acci\u00f3n "Codificar URL", y luego usa la acci\u00f3n "Abrir URLs" con la direcci\u00f3n: ${payPrefix}&amt=[Monto codificado]&m=[Comercio codificado]&card=[Tarjeta codificada]`;
        const smsPrompt = `Pasa el texto recibido en la Entrada del atajo por la acci\u00f3n "Codificar URL" y luego usa la acci\u00f3n "Abrir URLs" con la direcci\u00f3n: ${smsPrefix}[URL codificada]`;
        const mailPrompt = `Pasa el texto recibido en la Entrada del atajo por la acci\u00f3n "Codificar URL" y luego usa la acci\u00f3n "Abrir URLs" con la direcci\u00f3n: ${mailPrefix}[URL codificada]`;

        return { isInbox, payUrl, smsUrl, mailUrl, payPrompt, smsPrompt, mailPrompt };
    };

    window.openExternalQuickCaptureGuide = () => {
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return;
        const detectedPlat = detectQuickCapturePlatform();
        const detectedIosVer = detectIosMajorVersion();
        const baseUrl = resolveShortcutBaseUrl();
        const androidTemplate = 'lumen://quick-draft?amt=[Monto]&m=[Comercio]&card=[Tarjeta]';

        const helpIcon = typeof window.renderIcon === 'function'
            ? window.renderIcon('help', 14)
            : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';

        let modalEl = document.getElementById('external-quick-capture-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'external-quick-capture-modal';
            modalEl.className = 'modal hidden';
            modalEl.style.zIndex = '1480';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            modalEl.innerHTML = `
                <div class="modal-content sim-modal-shell" style="max-width:470px;">
                    <div class="sim-sheet-head">
                        <button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                        <div class="sim-sheet-head-copy">
                            <h3>Captura r\u00e1pida m\u00f3vil</h3>
                            <small id="eqc-modal-subtitle">100% local \u00b7 Sin nube ni servidores</small>
                        </div>
                        <div class="rules-head-actions">
                            <button type="button" id="eqc-help-toggle-btn" class="sim-close-x rules-help-btn" title="\u00bfC\u00f3mo funciona?" aria-label="\u00bfC\u00f3mo funciona la captura r\u00e1pida m\u00f3vil?">?</button>
                            <button type="button" id="close-eqc-modal-btn" class="sim-close-x btn-close-modal" aria-label="Cerrar">\u2715</button>
                        </div>
                    </div>
                    <div class="sim-sheet-body" style="gap:12px;">
                        <details id="eqc-how-it-works-guide" class="pe-ia-guide rules-guide-accordion">
                            <summary>
                                <span style="display:inline-flex; align-items:center; gap:6px;">
                                    ${helpIcon}
                                    <span>\u00bfC\u00f3mo funciona?</span>
                                </span>
                                <span style="color:var(--text-muted);">\u25be</span>
                            </summary>
                            <div class="rules-guide-content">
                                <p class="rules-guide-lead">
                                    Recibe alertas de compras directamente en tu tel\u00e9fono sin conectar contrase\u00f1as bancarias ni subir tus mensajes a servidores externos.
                                </p>
                                <div class="rules-example-card">
                                    <span class="rules-example-kicker">Ejemplo paso a paso</span>
                                    <div class="rules-example-step">
                                        <span class="rules-example-num">1</span>
                                        <div>
                                            <strong>Llega una compra o alerta local</strong>
                                            <small id="eqc-guide-step1-desc">Desde <b>Compartir</b>, <b>Rutinas</b> o el <b>Lector local de alertas</b> entra el aviso: <i>"Compra por $ 36.400 en Supermercado Central con Tarjeta Digital"</i>.</small>
                                        </div>
                                    </div>
                                    <div class="rules-example-step">
                                        <span class="rules-example-num">2</span>
                                        <div>
                                            <strong>Lumen clasifica en tu dispositivo</strong>
                                            <small>Aplica primero tus <b>Reglas de clasificaci\u00f3n</b>, luego tus alias de tarjeta y tu historial, y te explica el motivo exacto.</small>
                                        </div>
                                    </div>
                                    <div class="rules-example-step">
                                        <span class="rules-example-num">3</span>
                                        <div>
                                            <strong>T\u00fa confirmas antes de tocar saldos</strong>
                                            <small>Abre <b>(+)</b> prellenado o espera en <b>Capturas por confirmar</b> en Inicio. Ning\u00fan saldo cambia sin tu toque final.</small>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </details>

                        <section class="eqc-card eqc-prefs-card">
                            <div class="eqc-card-head">
                                <h4>Preferencias de recepci\u00f3n local</h4>
                                <small class="eqc-desc" style="margin:0;">Elige c\u00f3mo entregar las capturas y qu\u00e9 canales mantener activos.</small>
                            </div>
                            <div class="segmented-control" id="eqc-delivery-switch" role="tablist" aria-label="Modo de entrega de capturas">
                                <button type="button" class="segmented-btn active" data-eqc-delivery="auto" role="tab" aria-selected="true">Abrir (+) al instante</button>
                                <button type="button" class="segmented-btn" data-eqc-delivery="inbox" role="tab" aria-selected="false">Bandeja en Inicio</button>
                            </div>
                            <small id="eqc-delivery-hint" class="eqc-delivery-hint"></small>
                            <div class="eqc-source-toggles" id="eqc-source-toggles-row"></div>
                        </section>

                        <div id="eqc-desktop-switcher" class="eqc-plat-bar hidden">
                            <div class="eqc-plat-tabs" role="tablist">
                                <button type="button" class="eqc-plat-btn active" data-eqc-tab="android">Android</button>
                                <button type="button" class="eqc-plat-btn" data-eqc-tab="ios">iPhone (Atajos)</button>
                            </div>
                            <small class="eqc-plat-note">En tu celular, Lumen muestra autom\u00e1ticamente solo la gu\u00eda de tu dispositivo.</small>
                        </div>

                        <section id="eqc-card-ios" class="eqc-card">
                            <div class="eqc-card-head">
                                <span class="eqc-badge" id="eqc-ios-plat-badge">iPhone \u00b7 3 canales locales</span>
                                <h4>Atajos autom\u00e1ticos (Sin servidores)</h4>
                            </div>

                            <div class="eqc-ios-guide-bar">
                                <div class="eqc-ios-guide-switch" id="eqc-ios-guide-switch" role="tablist" aria-label="M\u00e9todo para crear el atajo en iPhone">
                                    <button type="button" class="eqc-ios-gmode-btn" data-ios-gmode="prompt" role="tab">Con texto (iOS 27+)</button>
                                    <button type="button" class="eqc-ios-gmode-btn active" data-ios-gmode="steps" role="tab">Paso a paso</button>
                                </div>
                            </div>

                            <div class="eqc-ios-subtabs" role="tablist" aria-label="Canales de Atajos iPhone">
                                <button type="button" class="eqc-ios-subtab active" data-ios-ch="pay" role="tab" aria-selected="true">Apple Pay</button>
                                <button type="button" class="eqc-ios-subtab" data-ios-ch="sms" role="tab" aria-selected="false">SMS bancario</button>
                                <button type="button" class="eqc-ios-subtab" data-ios-ch="mail" role="tab" aria-selected="false">Correo bancario</button>
                            </div>

                            <div id="eqc-ios-panel-pay" class="eqc-ios-panel">
                                <div class="eqc-ios-mode-view hidden" data-ios-view="prompt">
                                    <ol class="eqc-steps">
                                        <li>En <b>Atajos</b> \u2192 <b>Automatizaci\u00f3n</b> \u2192 <b>+</b> \u2192 <b>Transacci\u00f3n</b> (Wallet), marca tus tarjetas, activa <b>Ejecutar de inmediato</b> y toca <b>Crear nuevo atajo</b>.</li>
                                        <li>En <b>"Describir un atajo"</b>, pega este mensaje (verifica que <i>Monto</i>, <i>Comercio</i> y <i>Tarjeta</i> queden ligados a la transacci\u00f3n):</li>
                                    </ol>
                                    <div class="eqc-code-box eqc-prompt-box" id="eqc-ios-pay-prompt"></div>
                                    <div class="eqc-btn-row" style="flex-wrap:wrap;">
                                        <button type="button" id="btn-eqc-copy-pay-prompt" class="btn btn-primary" style="flex:1; min-width:140px; font-size:0.76rem; padding:9px 10px;">Copiar mensaje Atajo</button>
                                        <button type="button" id="btn-eqc-copy-pay-url-alt" class="mini-action-btn" style="padding:9px 10px;">Solo URL</button>
                                        <button type="button" class="mini-action-btn btn-eqc-test-ios-trigger" data-ios-test="pay" style="padding:9px 10px;">Probar</button>
                                    </div>
                                </div>
                                <div class="eqc-ios-mode-view" data-ios-view="steps">
                                    <ol class="eqc-steps">
                                        <li>Abre <b>Atajos</b> en tu iPhone \u2192 <b>Automatizaci\u00f3n</b> \u2192 <b>+</b> \u2192 <b>Transacci\u00f3n</b> (Wallet).</li>
                                        <li>Marca tus tarjetas y activa <b>Ejecutar de inmediato</b>.</li>
                                        <li>Agrega <b>Abrir URL</b> y pega esta plantilla reemplazando las variables de la transacci\u00f3n:</li>
                                    </ol>
                                    <div class="eqc-code-box" id="eqc-ios-url-code"></div>
                                    <div class="eqc-btn-row">
                                        <button type="button" id="btn-eqc-copy-ios" class="btn btn-primary" style="flex:1; font-size:0.78rem; padding:9px 10px;">Copiar URL Apple Pay</button>
                                        <button type="button" id="btn-eqc-test-ios" class="mini-action-btn btn-eqc-test-ios-trigger" data-ios-test="pay" style="padding:9px 11px;">Probar</button>
                                    </div>
                                </div>
                            </div>

                            <div id="eqc-ios-panel-sms" class="eqc-ios-panel hidden">
                                <div class="eqc-ios-mode-view hidden" data-ios-view="prompt">
                                    <ol class="eqc-steps">
                                        <li>En <b>Atajos</b> \u2192 <b>Automatizaci\u00f3n</b> \u2192 <b>+</b> \u2192 <b>Mensaje</b>, filtra tu banco o palabras como <i>Compra / Pagaste</i>, elige <b>Ejecutar de inmediato</b> y toca <b>Crear nuevo atajo</b>.</li>
                                        <li>En <b>"Describir un atajo"</b>, pega este mensaje para que cree autom\u00e1ticamente la codificaci\u00f3n y apertura local:</li>
                                    </ol>
                                    <div class="eqc-code-box eqc-prompt-box" id="eqc-ios-sms-prompt"></div>
                                    <div class="eqc-btn-row" style="flex-wrap:wrap;">
                                        <button type="button" id="btn-eqc-copy-sms-prompt" class="btn btn-primary" style="flex:1; min-width:140px; font-size:0.76rem; padding:9px 10px;">Copiar mensaje Atajo</button>
                                        <button type="button" id="btn-eqc-copy-sms-url-alt" class="mini-action-btn" style="padding:9px 10px;">Solo URL</button>
                                        <button type="button" class="mini-action-btn btn-eqc-test-ios-trigger" data-ios-test="sms" style="padding:9px 10px;">Probar</button>
                                    </div>
                                </div>
                                <div class="eqc-ios-mode-view" data-ios-view="steps">
                                    <ol class="eqc-steps">
                                        <li>En <b>Atajos</b> \u2192 <b>Automatizaci\u00f3n</b> \u2192 <b>Mensaje</b>, filtra los remitentes de tu banco (ej. palabra <i>Compra</i> o <i>Pagaste</i>).</li>
                                        <li>Agrega <b>Codificar URL</b> sobre el contenido del mensaje (para cuidar signos <code>$</code> y espacios).</li>
                                        <li>Agrega <b>Abrir URL</b> con esta plantilla local:</li>
                                    </ol>
                                    <div class="eqc-code-box" id="eqc-ios-sms-code"></div>
                                    <div class="eqc-btn-row">
                                        <button type="button" id="btn-eqc-copy-ios-sms" class="btn btn-primary" style="flex:1; font-size:0.78rem; padding:9px 10px;">Copiar URL SMS</button>
                                        <button type="button" id="btn-eqc-test-ios-sms" class="mini-action-btn btn-eqc-test-ios-trigger" data-ios-test="sms" style="padding:9px 11px;">Probar</button>
                                    </div>
                                </div>
                            </div>

                            <div id="eqc-ios-panel-mail" class="eqc-ios-panel hidden">
                                <div class="eqc-ios-mode-view hidden" data-ios-view="prompt">
                                    <ol class="eqc-steps">
                                        <li>En <b>Atajos</b> \u2192 <b>Automatizaci\u00f3n</b> \u2192 <b>+</b> \u2192 <b>Correo electr\u00f3nico</b>, elige los remitentes de tu banco, activa <b>Ejecutar de inmediato</b> y toca <b>Crear nuevo atajo</b>.</li>
                                        <li>En <b>"Describir un atajo"</b>, pega este mensaje listo con tu enlace privado <span class="eqc-ios-mail-mode-note">(abre (+) al instante)</span>:</li>
                                    </ol>
                                    <div class="eqc-code-box eqc-prompt-box" id="eqc-ios-mail-prompt"></div>
                                    <div class="eqc-btn-row" style="flex-wrap:wrap;">
                                        <button type="button" id="btn-eqc-copy-mail-prompt" class="btn btn-primary" style="flex:1; min-width:140px; font-size:0.76rem; padding:9px 10px;">Copiar mensaje Atajo</button>
                                        <button type="button" id="btn-eqc-copy-mail-url-alt" class="mini-action-btn" style="padding:9px 10px;">Solo URL</button>
                                        <button type="button" class="mini-action-btn btn-eqc-test-ios-trigger" data-ios-test="mail" style="padding:9px 10px;">Probar</button>
                                    </div>
                                </div>
                                <div class="eqc-ios-mode-view" data-ios-view="steps">
                                    <ol class="eqc-steps">
                                        <li>En <b>Atajos</b> \u2192 <b>Automatizaci\u00f3n</b> \u2192 <b>Correo electr\u00f3nico</b>, elige los remitentes de alertas de tus bancos.</li>
                                        <li>Agrega <b>Codificar URL</b> con el contenido del correo y luego <b>Abrir URL</b> con esta plantilla <span id="eqc-ios-mail-mode-note" class="eqc-ios-mail-mode-note">(llega directo a tu bandeja en Inicio)</span>:</li>
                                    </ol>
                                    <div class="eqc-code-box" id="eqc-ios-mail-code"></div>
                                    <div class="eqc-btn-row">
                                        <button type="button" id="btn-eqc-copy-ios-mail" class="btn btn-primary" style="flex:1; font-size:0.78rem; padding:9px 10px;">Copiar URL Correo</button>
                                        <button type="button" id="btn-eqc-test-ios-mail" class="mini-action-btn btn-eqc-test-ios-trigger" data-ios-test="mail" style="padding:9px 11px;">Probar</button>
                                    </div>
                                </div>
                            </div>
                        </section>

                        <section id="eqc-card-android" class="eqc-card">
                            <div class="eqc-card-head">
                                <span class="eqc-badge is-android">Android \u00b7 100% en tu dispositivo</span>
                                <h4>Compartir comprobantes y Rutinas</h4>
                            </div>
                            <ol class="eqc-steps">
                                <li><b>Compartir directo:</b> en cualquier mensaje o comprobante de tu banco o billetera digital, toca <b>Compartir \u2192 Lumen</b>.</li>
                                <li><b>Rutinas y automatizaciones del tel\u00e9fono:</b> dispara este enlace profundo local sin usar internet:</li>
                            </ol>
                            <div class="eqc-code-box" id="eqc-and-url-code"></div>
                            <div class="eqc-btn-row">
                                <button type="button" id="btn-eqc-test-and" class="btn btn-primary" style="flex:1; font-size:0.75rem; padding:9px 10px;">Probar comprobante</button>
                                <button type="button" id="btn-eqc-test-inbox" class="mini-action-btn" style="padding:9px 10px;">A bandeja</button>
                                <button type="button" id="btn-eqc-copy-and" class="mini-action-btn" style="padding:9px 10px;">Copiar</button>
                            </div>
                            <div id="eqc-android-notif-slot"></div>
                        </section>

                        <section class="eqc-card">
                            <div class="eqc-card-head">
                                <h4>Tarjetas vinculadas (Alias guardados)</h4>
                                <small class="eqc-desc" style="margin:0;">Lumen aprende el nombre de tus tarjetas en pagos m\u00f3viles la primera vez que confirmas una compra.</small>
                            </div>
                            <div id="eqc-aliases-list" class="eqc-aliases-list"></div>
                        </section>

                        <section class="eqc-card">
                            <div class="eqc-card-head">
                                <h4>Actividad reciente de esta sesi\u00f3n</h4>
                                <small class="eqc-desc" style="margin:0;">Historial vol\u00e1til en memoria RAM \u00b7 se borra autom\u00e1ticamente al bloquear Lumen.</small>
                            </div>
                            <div id="eqc-recent-log-list" class="eqc-aliases-list"></div>
                        </section>
                    </div>
                </div>
            `;
            document.body.appendChild(modalEl);

            const closeEqc = () => modalEl.classList.add('hidden');
            modalEl.addEventListener('click', (e) => {
                if (e.target === modalEl) closeEqc();
            });
            modalEl.querySelector('#close-eqc-modal-btn')?.addEventListener('click', closeEqc);
            modalEl.querySelector('#eqc-help-toggle-btn')?.addEventListener('click', () => {
                const guide = modalEl.querySelector('#eqc-how-it-works-guide');
                if (guide) {
                    const willOpen = !guide.hasAttribute('open');
                    if (willOpen) guide.setAttribute('open', '');
                    else guide.removeAttribute('open');
                    if (willOpen) guide.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            });

            const notifyEqc = (msg, tone = 'info') => {
                if (typeof window.showLumenToast === 'function') window.showLumenToast(msg, tone);
                else if (typeof window.showToast === 'function') window.showToast(msg);
            };

            const copyText = async (txt, msg) => {
                try {
                    if (navigator.clipboard && window.isSecureContext) {
                        await navigator.clipboard.writeText(txt);
                    } else {
                        const ta = document.createElement('textarea');
                        ta.value = txt;
                        ta.style.cssText = 'position:fixed;opacity:0;';
                        document.body.appendChild(ta);
                        ta.select();
                        document.execCommand('copy');
                        document.body.removeChild(ta);
                    }
                    notifyEqc(msg, 'success');
                } catch (_) {}
            };

            /* === FIX EQC DELIVERY FEEDBACK V2.3.2 === */
            modalEl.querySelector('#eqc-delivery-switch')?.addEventListener('click', (ev) => {
                const btn = ev.target.closest('[data-eqc-delivery]');
                if (!btn) return;
                const prevMode = getQuickCapturePrefs().deliveryMode === 'inbox' ? 'inbox' : 'auto';
                const nextMode = btn.getAttribute('data-eqc-delivery') === 'inbox' ? 'inbox' : 'auto';
                saveQuickCapturePrefs({ deliveryMode: nextMode });
                modalEl._renderPrefsUI?.();
                if (nextMode !== prevMode) {
                    notifyEqc(nextMode === 'inbox'
                        ? 'Modo actualizado: Bandeja en Inicio (&queue=1)'
                        : 'Modo actualizado: Abrir (+) al instante');
                }
            });

            modalEl.querySelector('#eqc-source-toggles-row')?.addEventListener('click', (ev) => {
                const chip = ev.target.closest('[data-eqc-src-toggle]');
                if (!chip) return;
                const key = chip.getAttribute('data-eqc-src-toggle') || '';
                const cur = getQuickCapturePrefs();
                const nextOn = !(cur.sources[key] !== false);
                saveQuickCapturePrefs({ sources: { [key]: nextOn } });
                modalEl._renderPrefsUI?.();
                const lblClean = String(chip.textContent || '').replace(/^\s*\u2713\s*/, '').trim();
                if (lblClean) notifyEqc(`Canal ${lblClean}: ${nextOn ? 'activo' : 'pausado'}`);
            });

            modalEl.querySelector('#eqc-desktop-switcher')?.addEventListener('click', (ev) => {
                const tabBtn = ev.target.closest('[data-eqc-tab]');
                if (!tabBtn) return;
                const chosen = tabBtn.getAttribute('data-eqc-tab') === 'ios' ? 'ios' : 'android';
                modalEl._applyPlatformView?.('desktop', chosen);
            });

            modalEl.querySelector('#eqc-ios-guide-switch')?.addEventListener('click', (ev) => {
                const gBtn = ev.target.closest('[data-ios-gmode]');
                if (!gBtn) return;
                const chosenMode = gBtn.getAttribute('data-ios-gmode') === 'prompt' ? 'prompt' : 'steps';
                try { localStorage.setItem(IOS_GUIDE_MODE_KEY, chosenMode); } catch (_) {}
                modalEl._applyIosGuideMode?.(chosenMode);
            });

            modalEl.querySelector('.eqc-ios-subtabs')?.addEventListener('click', (ev) => {
                const b = ev.target.closest('[data-ios-ch]');
                if (!b) return;
                const ch = b.getAttribute('data-ios-ch') || 'pay';
                modalEl.querySelectorAll('.eqc-ios-subtab').forEach((x) => {
                    const isAct = x.getAttribute('data-ios-ch') === ch;
                    x.classList.toggle('active', isAct);
                    x.setAttribute('aria-selected', isAct ? 'true' : 'false');
                });
                ['pay', 'sms', 'mail'].forEach((k) => {
                    modalEl.querySelector(`#eqc-ios-panel-${k}`)?.classList.toggle('hidden', k !== ch);
                });
            });

            modalEl.querySelector('#btn-eqc-copy-ios')?.addEventListener('click', () => copyText(modalEl.dataset.iosTpl || '', 'Plantilla URL Apple Pay copiada.'));
            modalEl.querySelector('#btn-eqc-copy-pay-url-alt')?.addEventListener('click', () => copyText(modalEl.dataset.iosTpl || '', 'Plantilla URL Apple Pay copiada.'));
            modalEl.querySelector('#btn-eqc-copy-ios-sms')?.addEventListener('click', () => copyText(modalEl.dataset.iosSmsTpl || '', 'Plantilla URL SMS copiada.'));
            modalEl.querySelector('#btn-eqc-copy-sms-url-alt')?.addEventListener('click', () => copyText(modalEl.dataset.iosSmsTpl || '', 'Plantilla URL SMS copiada.'));
            modalEl.querySelector('#btn-eqc-copy-ios-mail')?.addEventListener('click', () => copyText(modalEl.dataset.iosMailTpl || '', 'Plantilla URL Correo copiada.'));
            modalEl.querySelector('#btn-eqc-copy-mail-url-alt')?.addEventListener('click', () => copyText(modalEl.dataset.iosMailTpl || '', 'Plantilla URL Correo copiada.'));

            modalEl.querySelector('#btn-eqc-copy-pay-prompt')?.addEventListener('click', () => copyText(modalEl.dataset.iosPayPrompt || '', 'Mensaje para Atajos (Apple Pay) copiado.'));
            modalEl.querySelector('#btn-eqc-copy-sms-prompt')?.addEventListener('click', () => copyText(modalEl.dataset.iosSmsPrompt || '', 'Mensaje para Atajos (SMS) copiado.'));
            modalEl.querySelector('#btn-eqc-copy-mail-prompt')?.addEventListener('click', () => copyText(modalEl.dataset.iosMailPrompt || '', 'Mensaje para Atajos (Correo) copiado.'));
            modalEl.querySelector('#btn-eqc-copy-and')?.addEventListener('click', () => copyText(androidTemplate, 'Enlace local lumen:// copiado.'));

            const runIosSampleDraft = (kind) => {
                const isInboxMode = getQuickCapturePrefs().deliveryMode === 'inbox';
                closeEqc();
                document.getElementById('profile-modal')?.classList.add('hidden');
                if (isInboxMode) window.switchMainTab?.('home');
                const samplePayloads = {
                    pay: { source: 'apple_pay', type: 'expense', currency: 'COP', amount: 27000, merchant: 'Cafeter\u00eda Central', card: 'Tarjeta Digital' },
                    sms: { source: 'ios_sms', rawText: 'Banco: Compra aprobada por $ 36.400 en Supermercado Central CHAPINERO con Tarjeta Digital.' },
                    mail: { source: 'ios_mail', rawText: 'Alerta bancaria: Pagaste $ 68.900 en FARMATODO con tu tarjeta Banco Central.' }
                };
                const basePayload = samplePayloads[kind] || samplePayloads.pay;
                enqueueExternalDraft({ ...basePayload, queueOnly: isInboxMode }, { queueOnly: isInboxMode, bypassSourceFilter: true });
            };

            modalEl.querySelector('#eqc-card-ios')?.addEventListener('click', (ev) => {
                const testBtn = ev.target.closest('.btn-eqc-test-ios-trigger');
                if (!testBtn) return;
                runIosSampleDraft(testBtn.getAttribute('data-ios-test') || 'pay');
            });

            modalEl.querySelector('#btn-eqc-test-and')?.addEventListener('click', () => {
                closeEqc();
                document.getElementById('profile-modal')?.classList.add('hidden');
                enqueueExternalDraft({ source: 'android_share', rawText: 'Tu banco informa Compra por $ 48.500 en SUPERMERCADO CENTRAL con su tarjeta.' }, { bypassSourceFilter: true });
            });
            modalEl.querySelector('#btn-eqc-test-inbox')?.addEventListener('click', () => {
                closeEqc();
                document.getElementById('profile-modal')?.classList.add('hidden');
                window.switchMainTab?.('home');
                enqueueExternalDraft({ source: 'android_share', rawText: 'Billetera Digital: Pagaste $ 24.900 en Cafeter\u00eda Central el 27/12/2026.', queueOnly: true }, { queueOnly: true, bypassSourceFilter: true });
            });

            modalEl.querySelector('#eqc-aliases-list')?.addEventListener('click', (ev) => {
                const delBtn = ev.target.closest('[data-del-alias]');
                if (!delBtn) return;
                const key = delBtn.getAttribute('data-del-alias') || '';
                if (removeWalletCardAlias(key)) {
                    modalEl._renderAliasesList?.();
                    notifyEqc('Alias eliminado.');
                }
            });
        }

        const applyIosGuideMode = (modeVal) => {
            const m = modeVal === 'prompt' ? 'prompt' : 'steps';
            modalEl.dataset.iosGuideMode = m;
            modalEl.querySelectorAll('[data-ios-gmode]').forEach((btn) => {
                const isAct = btn.getAttribute('data-ios-gmode') === m;
                btn.classList.toggle('active', isAct);
                btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
            });
            modalEl.querySelectorAll('#eqc-card-ios [data-ios-view]').forEach((pane) => {
                pane.classList.toggle('hidden', pane.getAttribute('data-ios-view') !== m);
            });
        };

        const renderPrefsUI = () => {
            const prefs = getQuickCapturePrefs();
            const tpls = buildIosShortcutTemplates(modalEl.dataset.baseUrl || baseUrl, prefs.deliveryMode);
            const isInbox = tpls.isInbox;

            modalEl.querySelectorAll('[data-eqc-delivery]').forEach((b) => {
                const isAct = b.getAttribute('data-eqc-delivery') === (isInbox ? 'inbox' : 'auto');
                b.classList.toggle('active', isAct);
                b.setAttribute('aria-selected', isAct ? 'true' : 'false');
            });

            const hintEl = modalEl.querySelector('#eqc-delivery-hint');
            if (hintEl) {
                hintEl.textContent = isInbox
                    ? 'Se guarda en Inicio \u203a Capturas por confirmar sin interrumpirte. Las plantillas iOS incluyen &queue=1.'
                    : 'Abre (+) prellenado apenas desbloquees Lumen para confirmar en 1 toque.';
            }

            modalEl.dataset.iosTpl = tpls.payUrl;
            modalEl.dataset.iosSmsTpl = tpls.smsUrl;
            modalEl.dataset.iosMailTpl = tpls.mailUrl;
            modalEl.dataset.iosPayPrompt = tpls.payPrompt;
            modalEl.dataset.iosSmsPrompt = tpls.smsPrompt;
            modalEl.dataset.iosMailPrompt = tpls.mailPrompt;

            const setTxt = (sel, val) => {
                const el = modalEl.querySelector(sel);
                if (el) el.textContent = val;
            };
            setTxt('#eqc-ios-url-code', tpls.payUrl);
            setTxt('#eqc-ios-sms-code', tpls.smsUrl);
            setTxt('#eqc-ios-mail-code', tpls.mailUrl);
            setTxt('#eqc-ios-pay-prompt', tpls.payPrompt);
            setTxt('#eqc-ios-sms-prompt', tpls.smsPrompt);
            setTxt('#eqc-ios-mail-prompt', tpls.mailPrompt);

            modalEl.querySelectorAll('.eqc-ios-mail-mode-note').forEach((n) => {
                n.textContent = isInbox
                    ? '(llega directo a tu bandeja en Inicio)'
                    : '(abre (+) al instante para confirmar)';
            });

            const testLbl = isInbox ? 'Probar en bandeja' : 'Probar en (+)';
            modalEl.querySelectorAll('.btn-eqc-test-ios-trigger').forEach((tb) => {
                const isPromptRow = Boolean(tb.closest('[data-ios-view="prompt"]'));
                tb.textContent = isPromptRow ? 'Probar' : testLbl;
                tb.setAttribute('title', testLbl);
            });

            const chToSrc = { pay: 'apple_pay', sms: 'ios_sms', mail: 'ios_mail' };
            modalEl.querySelectorAll('.eqc-ios-subtab').forEach((tabEl) => {
                const chKey = tabEl.getAttribute('data-ios-ch') || '';
                const srcKey = chToSrc[chKey];
                const paused = Boolean(srcKey && prefs.sources[srcKey] === false);
                tabEl.classList.toggle('is-paused', paused);
                tabEl.setAttribute('title', paused ? 'Canal pausado arriba' : '');
            });

            const row = modalEl.querySelector('#eqc-source-toggles-row');
            if (!row) return;
            const visibleSources = detectedPlat === 'ios'
                ? [['apple_pay', 'Apple Pay'], ['ios_sms', 'SMS'], ['ios_mail', 'Correo']]
                : (detectedPlat === 'android'
                    ? [['android_share', 'Compartir'], ['android_deeplink', 'Rutinas'], ['android_notif', 'Notificaciones']]
                    : [['apple_pay', 'Apple Pay'], ['ios_sms', 'SMS iOS'], ['ios_mail', 'Correo iOS'], ['android_share', 'Compartir'], ['android_notif', 'Notif. Android']]);

            row.innerHTML = visibleSources.map(([k, lbl]) => {
                const on = prefs.sources[k] !== false;
                return `<button type="button" class="eqc-src-chip ${on ? 'is-on' : ''}" data-eqc-src-toggle="${esc(k)}" aria-pressed="${on ? 'true' : 'false'}">${on ? '\u2713 ' : ''}${esc(lbl)}</button>`;
            }).join('');
        };

        const applyPlatformView = (plat, desktopTab = 'android') => {
            const swEl = modalEl.querySelector('#eqc-desktop-switcher');
            const iosCard = modalEl.querySelector('#eqc-card-ios');
            const andCard = modalEl.querySelector('#eqc-card-android');
            const subEl = modalEl.querySelector('#eqc-modal-subtitle');
            const activePlat = plat === 'desktop' ? (desktopTab === 'ios' ? 'ios' : 'android') : plat;
            const step1El = modalEl.querySelector('#eqc-guide-step1-desc');
            if (step1El) {
                step1El.innerHTML = activePlat === 'ios'
                    ? 'Desde <b>Apple Pay</b> o tus <b>Atajos</b> locales (SMS / Correo) entra el aviso: <i>"Compra por $ 36.400 en Supermercado Central con Tarjeta Digital"</i>.'
                    : 'Desde <b>Compartir</b>, <b>Rutinas</b> o el <b>Lector local de alertas</b> entra el aviso: <i>"Compra por $ 36.400 en Supermercado Central con Tarjeta Digital"</i>.';
            }
            const badgeEl = modalEl.querySelector('#eqc-ios-plat-badge');

            if (badgeEl) {
                badgeEl.textContent = (plat === 'ios' && detectedIosVer >= 27)
                    ? `iPhone \u00b7 iOS ${detectedIosVer} detectado`
                    : 'iPhone \u00b7 3 canales locales';
            }

            if (plat === 'ios') {
                swEl?.classList.add('hidden');
                iosCard?.classList.remove('hidden');
                andCard?.classList.add('hidden');
                if (subEl) subEl.textContent = 'Detectado: iPhone \u00b7 Apple Pay, SMS y Correo 100% local';
            } else if (plat === 'android') {
                swEl?.classList.add('hidden');
                iosCard?.classList.add('hidden');
                andCard?.classList.remove('hidden');
                if (subEl) subEl.textContent = 'Detectado: Android \u00b7 100% local sin nube';
            } else {
                swEl?.classList.remove('hidden');
                const showIos = desktopTab === 'ios';
                iosCard?.classList.toggle('hidden', !showIos);
                andCard?.classList.toggle('hidden', showIos);
                swEl?.querySelectorAll('[data-eqc-tab]').forEach((b) => {
                    b.classList.toggle('active', b.getAttribute('data-eqc-tab') === (showIos ? 'ios' : 'android'));
                });
                if (subEl) subEl.textContent = 'Vista escritorio \u00b7 100% local sin servidores';
            }
        };

        const renderAliasesList = () => {
            const listEl = modalEl.querySelector('#eqc-aliases-list');
            if (!listEl) return;
            const aliases = financeData?.preferences?.walletCardAliases || {};
            const entries = Object.entries(aliases);
            if (entries.length === 0) {
                listEl.innerHTML = '<small class="eqc-empty">A\u00fan no tienes alias vinculados. Aparecer\u00e1n aqu\u00ed cuando confirmes tu primer pago m\u00f3vil.</small>';
                return;
            }
            const stripFn = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
            listEl.innerHTML = entries.map(([alias, accId]) => {
                const acc = typeof getAccountObj === 'function' ? getAccountObj(accId) : null;
                const accName = acc ? stripFn(acc.name || accId) : accId;
                return `
                    <div class="eqc-alias-row">
                        <span><b>${esc(alias)}</b> \u2192 ${esc(accName)}</span>
                        <button type="button" class="mini-action-btn" data-del-alias="${esc(alias)}">Quitar</button>
                    </div>
                `;
            }).join('');
        };

        const renderRecentLog = () => {
            const logEl = modalEl.querySelector('#eqc-recent-log-list');
            if (!logEl) return;
            if (_recentCapturesLog.length === 0) {
                logEl.innerHTML = '<small class="eqc-empty">A\u00fan no se han recibido capturas externas en esta sesi\u00f3n.</small>';
                return;
            }
            logEl.innerHTML = _recentCapturesLog.map((r) => {
                const tStr = new Date(r.updatedAt).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
                const aStr = r.amount > 0 ? (typeof formatMoney === 'function' ? formatMoney(r.amount) : `$ ${Math.round(r.amount).toLocaleString('es-CO')}`) : '';
                return `<div class="eqc-alias-row"><span><b>${esc(r.merchant)}</b>${aStr ? ` \u00b7 <span class="privacy-sensitive">${esc(aStr)}</span>` : ''}<br><small style="color:var(--text-muted);">${esc(SOURCE_BADGES[r.source] || 'Captura')} \u00b7 ${esc(tStr)}</small></span><span class="tx-capture-src-badge">${esc(r.status)}</span></div>`;
            }).join('');
        };

        modalEl._applyPlatformView = applyPlatformView;
        modalEl._applyIosGuideMode = applyIosGuideMode;
        modalEl._renderAliasesList = renderAliasesList;
        modalEl._renderPrefsUI = renderPrefsUI;
        modalEl.dataset.baseUrl = baseUrl;
        modalEl.querySelector('#eqc-and-url-code').textContent = androidTemplate;

        renderPrefsUI();
        applyIosGuideMode(resolveDefaultIosGuideMode());
        applyPlatformView(detectedPlat, 'android');
        renderAliasesList();
        renderRecentLog();
        if (typeof window._mountAndroidNotifListenerCard === 'function') {
            window._mountAndroidNotifListenerCard(modalEl.querySelector('#eqc-android-notif-slot'));
        }
        modalEl.classList.remove('hidden');
    };
    const bootExternalDraftReceiver = async () => {
        syncQuickCaptureMenuSubtitle();
        captureUrlQuickDraftOnBoot();
        const plugin = window.Capacitor?.Plugins?.LumenWidgets || null;
        if (plugin && typeof plugin.consumePendingExternalDraft === 'function') {
            try {
                const res = await plugin.consumePendingExternalDraft();
                if (res && res.payload) enqueueExternalDraft(res.payload);
            } catch (_) {}
        }
        tryFlushQueuedDraft();
    };

    globalThis.addEventListener?.('lumen:vault-unlocked', tryFlushQueuedDraft);
    globalThis.addEventListener?.('lumen:vault-locked', () => {
        renderAliasLearnPillInOmni('');
        if (typeof document !== 'undefined') {
            document.getElementById('tx-capture-reason-box')?.remove();
            document.getElementById('lumen-capture-inbox-card')?.remove();
            document.getElementById('external-quick-capture-modal')?.classList.add('hidden');
        }
        _pendingInbox = [];
        _recentCapturesLog = [];
        _activeInboxDraftId = '';
        if (_wasReadyOnce) clearQueuedDraft();
    });

    if (typeof window !== 'undefined' && typeof window.updateDashboard === 'function' && !window.updateDashboard._captureInboxWrapped) {
        const _prevDashInbox = window.updateDashboard;
        const wrappedInboxDash = function (...args) {
            const res = _prevDashInbox.apply(this, args);
            renderCaptureInboxCard();
            return res;
        };
        wrappedInboxDash._captureInboxWrapped = true;
        window.updateDashboard = wrappedInboxDash;
    }
    window.addEventListener?.('focus', tryFlushQueuedDraft);
    if (typeof document !== 'undefined') {
        if (document.readyState === 'complete') {
            setTimeout(bootExternalDraftReceiver, 140);
        } else {
            window.addEventListener('load', () => setTimeout(bootExternalDraftReceiver, 140), { once: true });
        }
    }

    const externalCaptureApi = Object.freeze({
        detectQuickCapturePlatform,
        detectIosMajorVersion,
        resolveDefaultIosGuideMode,
        buildIosShortcutTemplates,
        parseExternalQuickDraftParams,
        parseExternalReceiptPayload,
        resolveWalletCardAccountId,
        saveWalletCardAlias,
        removeWalletCardAlias,
        enqueueExternalDraft,
        explainExternalDraftClassification,
        getPendingInboxSnapshot: () => _pendingInbox.map((it) => ({ ...it })),
        renderCaptureInboxCard,
        getQuickCapturePrefs,
        saveQuickCapturePrefs,
        isSourceAllowedByPrefs
    });
    globalThis.LumenExternalCapture = externalCaptureApi;
})();
/* === BLOQUE 1C: VITRINA WIDGETS ANDROID EN PERFIL === */
(() => {
    'use strict';

    const detectWidgetsPlatform = (uaOverride = null, isCapOverride = null) => {
        const ua = String(uaOverride !== null ? uaOverride : (typeof navigator !== 'undefined' ? navigator.userAgent : '')).toLowerCase();
        const isCap = isCapOverride !== null ? Boolean(isCapOverride) : Boolean(typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.());
        if (isCap) return /iphone|ipad|ipod/.test(ua) ? 'ios' : 'android';
        if (/iphone|ipad|ipod/.test(ua)) return 'ios';
        if (/android/.test(ua)) return 'android';
        return 'desktop';
    };

    const LUMEN_ANDROID_WIDGETS_CATALOG = Object.freeze([
        Object.freeze({
            id: 'quick_actions',
            size: '4×1',
            title: 'Accesos rápidos',
            desc: 'Registra un gasto, ingreso o abre Lumi con un toque desde tu pantalla de inicio sin exponer cifras.',
            badge: 'Sin saldos visibles'
        }),
        Object.freeze({
            id: 'safe_today',
            size: '4×2',
            title: 'Pulso diario · Libre Seguro Hoy',
            desc: 'Muestra tu margen diario seguro con botón de ojo discreto para ocultar o revelar la cifra al instante.',
            badge: 'Ojo discreto'
        }),
        Object.freeze({
            id: 'budget_pulse',
            size: '4×2',
            title: 'Presupuesto del mes',
            desc: 'Visualiza tu avance mensual de gastos frente al tope activo y entra directo a Presupuesto.',
            badge: 'Tiempo real'
        }),
        Object.freeze({
            id: 'upcoming_bills',
            size: '4×2',
            title: 'Próximos vencimientos',
            desc: 'Recuerda tus pagos fijos y tarjetas cercanas para evitar recargos de mora.',
            badge: 'Calendario local'
        })
    ]);

    const syncAndroidWidgetsProfileRow = () => {
        const btn = document.getElementById('menu-android-widgets-btn');
        const sub = document.getElementById('menu-android-widgets-sub');
        if (!btn) return;
        const plat = detectWidgetsPlatform();
        if (plat === 'ios') {
            btn.classList.add('hidden');
            return;
        }
        btn.classList.remove('hidden');
        if (sub) {
            sub.textContent = plat === 'android'
                ? 'Fija tus 4 widgets privados de Lumen en tu escritorio'
                : 'Vista previa de los 4 widgets nativos de Lumen en Android';
        }
    };

    window.openAndroidWidgetsShowcase = () => {
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return;
        const plat = detectWidgetsPlatform();
        const esc = window.escapeHtml || ((s) => String(s ?? ''));

        let modalEl = document.getElementById('android-widgets-showcase-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'android-widgets-showcase-modal';
            modalEl.className = 'modal hidden';
            modalEl.style.zIndex = '1485';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            document.body.appendChild(modalEl);
        }

        const cardsHtml = LUMEN_ANDROID_WIDGETS_CATALOG.map((w) => `
            <div class="aw-card">
                <div class="aw-card-top">
                    <strong>${esc(w.title)}</strong>
                    <span class="aw-size-pill">${esc(w.size)}</span>
                </div>
                <p>${esc(w.desc)}</p>
                <span class="aw-priv-pill">${esc(w.badge)}</span>
            </div>
        `).join('');

        const desktopBanner = plat === 'desktop'
            ? `<div class="lumen-inline-guide-tip" style="margin-bottom:10px;"><strong>Solo en app Android:</strong> estos widgets se agregan desde la pantalla de inicio de tu celular Android con Lumen instalado.</div>`
            : '';

        modalEl.innerHTML = `
        <div class="modal-content sim-modal-shell aw-modal-shell">
            <div class="sim-sheet-head">
                <button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                <div class="sim-sheet-head-copy">
                    <h3>Widgets en pantalla de inicio</h3>
                    <small>4 widgets nativos privados · almacenamiento local</small>
                </div>
                <button type="button" id="close-android-widgets-showcase" class="sim-close-x" aria-label="Cerrar">✕</button>
            </div>
            <div class="sim-sheet-body aw-sheet-body">
                ${desktopBanner}
                <div class="aw-grid">${cardsHtml}</div>
                <div class="aw-steps-box">
                    <strong>Cómo agregarlos en tu teléfono Android</strong>
                    <ol>
                        <li>Mantén presionado un espacio libre en la pantalla de inicio.</li>
                        <li>Toca <b>Widgets</b> y busca <b>Lumen</b> en la lista.</li>
                        <li>Arrastra el widget que prefieras y usa el ícono de ojo si deseas ocultar tus cifras.</li>
                    </ol>
                </div>
                <div class="aw-privacy-note">
                    Los widgets operan en espacio privado de tu dispositivo, nunca suben datos a la nube y respetan tu Modo Privacidad.
                </div>
            </div>
        </div>
    `;

        modalEl.querySelector('#close-android-widgets-showcase')?.addEventListener('click', () => {
            modalEl.classList.add('hidden');
        });
        if (modalEl.dataset.bgBound !== '1') {
            modalEl.dataset.bgBound = '1';
            modalEl.addEventListener('click', (ev) => {
                if (ev.target === modalEl) modalEl.classList.add('hidden');
            });
        }
        modalEl.classList.remove('hidden');
    };

    const bootAndroidWidgetsShowcase = () => {
        syncAndroidWidgetsProfileRow();
        window.addEventListener('lumen:vault-locked', () => {
            document.getElementById('android-widgets-showcase-modal')?.remove();
        });
    };

    globalThis.LumenAndroidWidgetsHelper = Object.freeze({
        detectWidgetsPlatform,
        LUMEN_ANDROID_WIDGETS_CATALOG,
        syncAndroidWidgetsProfileRow
    });

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootAndroidWidgetsShowcase, { once: true });
        else bootAndroidWidgetsShowcase();
    }
})();
/* === BLOQUE 6B: PUENTE LECTOR LOCAL DE NOTIFICACIONES ANDROID === */
(() => {
    'use strict';

    const esc = (s) => (window.escapeHtml
        ? window.escapeHtml(String(s ?? ''))
        : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

    const getNotifPlugin = () => window.Capacitor?.Plugins?.LumenNotifCapture || null;

    const consumeAndroidNotifQueueIfUnlocked = async () => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return 0;
        const plugin = getNotifPlugin();
        if (!plugin || typeof plugin.consumeEncryptedQueue !== 'function') return 0;
        try {
            const st = typeof plugin.getStatus === 'function' ? await plugin.getStatus() : { enabled: true };
            if (!st || !st.enabled) return 0;
            const res = await plugin.consumeEncryptedQueue();
            const drafts = Array.isArray(res?.drafts) ? res.drafts : [];
        const copyToNotes = st?.copyToNotes !== false;
        const customIgnore = String(st?.ignoreKeywords || '')
            .split(/[,;\n]+/)
            .map((w) => w.trim().toLowerCase())
            .filter((w) => w.length >= 2);
        let ingested = 0;
        drafts.forEach((it) => {
            if (!it || !it.rawText) return;
            const rawStr = String(it.rawText);
            const lowStr = rawStr.toLowerCase();
            if (customIgnore.some((kw) => lowStr.includes(kw))) return;
            const ok = window.LumenExternalCapture?.enqueueExternalDraft?.({
                source: 'android_notif',
                rawText: rawStr,
                omitRawNote: !copyToNotes,
                queueOnly: true
            }, { queueOnly: true });
            if (ok) ingested += 1;
        });
            if (ingested > 0) {
                window.renderCaptureInboxCard?.();
                window.showLumenToast?.(
                    ingested === 1
                        ? '1 alerta bancaria lista en Capturas por confirmar.'
                        : `${ingested} alertas bancarias listas en Capturas por confirmar.`,
                    'info'
                );
            }
            return ingested;
        } catch (_) {
            return 0;
        }
    };

    const openNotificationDisclosureModal = (onProceed) => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        let modal = document.getElementById('lumen-notif-disclosure-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'lumen-notif-disclosure-modal';
            modal.className = 'modal hidden';
            modal.style.zIndex = '2400';
            modal.setAttribute('role', 'dialog');
            modal.setAttribute('aria-modal', 'true');
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div class="modal-content sim-modal-shell" style="max-width:440px;">
                <div class="sim-sheet-head">
                    <button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                    <div class="sim-sheet-head-copy">
                        <h3>Permiso local de notificaciones</h3>
                        <small>Opcional · 100% dentro de tu teléfono Android</small>
                    </div>
                    <button type="button" id="close-notif-disc-modal" class="sim-close-x" aria-label="Cerrar">✕</button>
                </div>
                <div class="sim-sheet-body" style="gap:11px;">
                    <div class="rules-example-card">
                        <span class="rules-example-kicker">Qué lee y qué ignora Lumen</span>
                        <div class="rules-example-step">
                            <span class="rules-example-num">1</span>
                            <div>
                                <strong>Solo alertas financieras con monto</strong>
                                <small>Reconoce avisos de <b>SMS bancarios</b>, <b>pagos sin contacto (NFC)</b>, apps bancarias, billeteras digitales y correos transaccionales.</small>
                            </div>
                        </div>
                        <div class="rules-example-step">
                            <span class="rules-example-num">2</span>
                            <div>
                                <strong>Chats y claves descartados en RAM</strong>
                                <small>Chats, mensajería instantánea, redes sociales, códigos OTP y notificaciones personales se ignoran al instante sin tocar disco.</small>
                            </div>
                        </div>
                        <div class="rules-example-step">
                            <span class="rules-example-num">3</span>
                            <div>
                                <strong>Cifrado con Android Keystore y cero nube</strong>
                                <small>Si tu bóveda está bloqueada, el borrador se cifra en el chip de seguridad de tu teléfono y pasa a <b>Capturas por confirmar</b> cuando desbloqueas Lumen. Jamás sale del dispositivo.</small>
                            </div>
                        </div>
                    </div>
                    <small class="rules-guide-footnote">- En la pantalla de Android que se abrirá, activa <b>Lumen | Lectura local de alertas</b> y regresa aquí para encender el interruptor. Puedes revocarlo en cualquier momento.</small>
                    <div style="display:flex; gap:8px;">
                        <button type="button" id="btn-cancel-notif-disc" class="btn btn-secondary" style="min-height:40px; padding:0 14px; font-size:0.7812rem;">Ahora no</button>
                        <button type="button" id="btn-accept-notif-disc" class="btn btn-primary" style="flex:1; min-height:40px; font-size:0.8125rem;">Entendido, abrir ajustes</button>
                    </div>
                </div>
            </div>
        `;

        const closeM = () => modal.classList.add('hidden');
        modal.querySelector('#close-notif-disc-modal')?.addEventListener('click', closeM);
        modal.querySelector('#btn-cancel-notif-disc')?.addEventListener('click', closeM);
        modal.querySelector('#btn-accept-notif-disc')?.addEventListener('click', () => {
            closeM();
            if (typeof onProceed === 'function') onProceed();
        });
        if (modal.dataset.bgBound !== '1') {
            modal.dataset.bgBound = '1';
            modal.addEventListener('click', (ev) => { if (ev.target === modal) closeM(); });
        }
        modal.classList.remove('hidden');
    };

    window._mountAndroidNotifListenerCard = async (slotEl) => {
        if (!slotEl || window.LumenSecurity?.isVaultLocked?.()) return;
        const plugin = getNotifPlugin();

        if (!plugin) {
            slotEl.innerHTML = `
                <div class="eqc-notif-native-box">
                    <div class="eqc-notif-native-head">
                        <strong>Lectura automática local (App Android)</strong>
                        <span class="tx-capture-src-badge">Opcional</span>
                    </div>
                    <small>En la app instalada de Android puedes activar opcionalmente el lector local cifrado con <b>Android Keystore</b> para capturar SMS, pagos sin contacto (NFC), notificaciones bancarias y correos sin servidores ni permiso <code>READ_SMS</code>.</small>
                </div>
            `;
            return;
        }

        const renderStatusCard = async () => {
            let st = { permissionGranted: false, enabled: false, queuedCount: 0, ignoreKeywords: '', copyToNotes: true };
        try { st = { ...st, ...(await plugin.getStatus()) }; } catch (_) {}

            const badgeTxt = st.enabled
                ? (st.queuedCount > 0 ? `Activo · ${st.queuedCount} en cola` : 'Activo · Cifrado')
                : (st.permissionGranted ? 'Pausado' : 'Desactivado');

            slotEl.innerHTML = `
                <div class="eqc-notif-native-box ${st.enabled ? 'is-active' : ''}">
                    <div class="eqc-notif-native-head">
                        <div>
                            <strong>Lector local de alertas bancarias</strong>
                            <small>SMS, pagos sin contacto, bancos y correo · Android Keystore</small>
                        </div>
                        <span class="tx-capture-src-badge">${esc(badgeTxt)}</span>
                    </div>
                    <div class="eqc-btn-row" style="margin-top:8px;">
                        ${!st.permissionGranted
                            ? `<button type="button" id="btn-eqc-grant-notif" class="btn btn-primary" style="flex:1; font-size:0.75rem; padding:8px 10px;">Activar lectura local</button>`
                            : `<button type="button" id="btn-eqc-toggle-notif" class="btn ${st.enabled ? 'btn-secondary' : 'btn-primary'}" style="flex:1; font-size:0.75rem; padding:8px 10px;">${st.enabled ? 'Pausar lectura local' : 'Reanudar lectura local'}</button>
                               <button type="button" id="btn-eqc-open-notif-sys" class="mini-action-btn" style="padding:8px 10px;">Ajustes Android</button>`}
                    </div>
                <details class="eqc-notif-filter-details">
                    <summary>Filtros de alertas y notas</summary>
                    <div class="eqc-notif-filter-body">
                        <label class="eqc-notif-check-row">
                            <input type="checkbox" id="eqc-notif-copy-notes" ${st.copyToNotes !== false ? 'checked' : ''}>
                            <span>Incluir texto del aviso en Notas del borrador</span>
                        </label>
                        <label class="eqc-notif-filter-lbl" for="eqc-notif-ignore-kw">Ignorar avisos que contengan (separados por coma)</label>
                        <input type="text" id="eqc-notif-ignore-kw" class="eqc-notif-filter-input" value="${esc(st.ignoreKeywords || '')}" placeholder="Ej. preaprobado, sorteo, cashback, publicidad">
                        <div class="eqc-btn-row" style="margin-top:4px;">
                            <button type="button" id="btn-eqc-save-notif-filters" class="mini-action-btn" style="flex:1; padding:7px 10px;">Guardar filtros locales</button>
                        </div>
                    </div>
                </details>
            </div>
            `;

            slotEl.querySelector('#btn-eqc-grant-notif')?.addEventListener('click', () => {
                openNotificationDisclosureModal(async () => {
                    try {
                        await plugin.openNotificationAccessSettings();
                        setTimeout(async () => {
                            try {
                                const check = await plugin.getStatus();
                                if (check?.permissionGranted) {
                                    await plugin.setEnabled({ enabled: true });
                                }
                                renderStatusCard();
                            } catch (_) {}
                        }, 1200);
                    } catch (_) {
                        window.showLumenToast?.('Abre Ajustes › Acceso a notificaciones y habilita Lumen.', 'info');
                    }
                });
            });

            slotEl.querySelector('#btn-eqc-toggle-notif')?.addEventListener('click', async () => {
                try {
                    const nextOn = !st.enabled;
                    const upd = await plugin.setEnabled({ enabled: nextOn });
                    if (upd?.enabled) {
                        window.showLumenToast?.('Lectura local activada (100% cifrada en tu equipo).', 'success');
                        consumeAndroidNotifQueueIfUnlocked();
                    } else {
                        window.showLumenToast?.('Lectura local pausada y cola temporal purgada.', 'info');
                    }
                    renderStatusCard();
                } catch (_) {}
            });

            slotEl.querySelector('#btn-eqc-open-notif-sys')?.addEventListener('click', () => {
            plugin.openNotificationAccessSettings().catch(() => {});
        });

        slotEl.querySelector('#btn-eqc-save-notif-filters')?.addEventListener('click', async () => {
            try {
                const kwVal = String(slotEl.querySelector('#eqc-notif-ignore-kw')?.value || '').trim();
                const copyVal = !!slotEl.querySelector('#eqc-notif-copy-notes')?.checked;
                if (typeof plugin.setFilterConfig === 'function') {
                    await plugin.setFilterConfig({ ignoreKeywords: kwVal, copyToNotes: copyVal });
                }
                window.showLumenToast?.('Filtros locales de alertas guardados', 'success');
                renderStatusCard();
            } catch (_) {
                window.showLumenToast?.('No se pudieron guardar los filtros locales', 'warning');
            }
        });
        };

        await renderStatusCard();
    };

    window.addEventListener?.('lumen:vault-unlocked', () => {
        setTimeout(consumeAndroidNotifQueueIfUnlocked, 250);
    });
    window.addEventListener?.('focus', () => {
        setTimeout(consumeAndroidNotifQueueIfUnlocked, 250);
    });
    window.addEventListener?.('lumen:vault-locked', () => {
        document.getElementById('lumen-notif-disclosure-modal')?.remove();
    });

    if (typeof document !== 'undefined') {
        if (document.readyState === 'complete') setTimeout(consumeAndroidNotifQueueIfUnlocked, 400);
        else window.addEventListener('load', () => setTimeout(consumeAndroidNotifQueueIfUnlocked, 400), { once: true });
    }

    globalThis.LumenAndroidNotifBridge = Object.freeze({
        consumeAndroidNotifQueueIfUnlocked,
        openNotificationDisclosureModal
    });
})();

/* === ENRUTADOR UNIVERSAL DE BOTON ATRAS (<) PARA HOJAS .sim-sheet-head === */
(() => {
    'use strict';
    if (window._lumenAutoBackRouterInit) return;
    window._lumenAutoBackRouterInit = true;

    let lastOrigin = null;

    document.addEventListener('click', (ev) => {
        const tgt = ev.target;
        if (!tgt || typeof tgt.closest !== 'function') return;
        if (tgt.closest('[data-lumen-auto-back="1"]')) return;

        const drawer = document.getElementById('side-drawer');
        if (drawer && !drawer.classList.contains('closed') && tgt.closest('#side-drawer')) {
            lastOrigin = { type: 'drawer', at: Date.now() };
            return;
        }

        const fromModal = tgt.closest('.modal:not(.hidden)');
        if (fromModal && fromModal.id) {
            lastOrigin = { type: 'modal', id: fromModal.id, at: Date.now() };
        }
    }, true);

    const stampOriginIfOpened = (modalEl) => {
        if (!modalEl || !modalEl.classList?.contains('modal')) return;
        const isVis = !modalEl.classList.contains('hidden');
        const wasVis = modalEl.dataset.lumenAutoBackVis === '1';
        modalEl.dataset.lumenAutoBackVis = isVis ? '1' : '0';
        if (isVis && !wasVis) {
            if (lastOrigin && (Date.now() - lastOrigin.at) < 1500 && lastOrigin.id !== modalEl.id) {
                modalEl._lumenAutoBackOrigin = { ...lastOrigin };
            } else {
                modalEl._lumenAutoBackOrigin = null;
            }
        }
    };

    const observedModals = new WeakSet();
    const classObs = new MutationObserver((muts) => {
        muts.forEach((m) => {
            if (m.type === 'attributes' && m.target) {
                stampOriginIfOpened(m.target);
            }
        });
    });

    const watchModal = (el) => {
        if (!el || el.nodeType !== 1 || !el.classList?.contains('modal') || observedModals.has(el)) return;
        observedModals.add(el);
        stampOriginIfOpened(el);
        classObs.observe(el, { attributes: true, attributeFilter: ['class'] });
    };

    const bootObserver = () => {
        document.querySelectorAll('.modal').forEach(watchModal);
        if (!document.body) return;
        new MutationObserver((muts) => {
            muts.forEach((m) => {
                m.addedNodes?.forEach((node) => {
                    if (node && node.nodeType === 1) {
                        if (node.classList?.contains('modal')) watchModal(node);
                        node.querySelectorAll?.('.modal').forEach(watchModal);
                    }
                });
            });
        }).observe(document.body, { childList: true, subtree: true });
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootObserver, { once: true });
    else bootObserver();

    document.addEventListener('click', (ev) => {
        const backBtn = ev.target?.closest?.('[data-lumen-auto-back="1"]');
        if (!backBtn) return;
        ev.preventDefault();
        ev.stopPropagation();

        const modalEl = backBtn.closest('.modal');
        if (!modalEl) return;

        if (typeof hasUnsavedChanges !== 'undefined') {
            try { hasUnsavedChanges = false; } catch (_) {}
        }

        modalEl.classList.add('hidden');
        modalEl.dataset.lumenAutoBackVis = '0';

        const origin = modalEl._lumenAutoBackOrigin;
        modalEl._lumenAutoBackOrigin = null;

        if (origin?.type === 'drawer' && typeof window.openSideDrawer === 'function') {
            window.openSideDrawer();
        } else if (origin?.type === 'modal' && origin.id && origin.id !== modalEl.id) {
            const parentEl = document.getElementById(origin.id);
            if (parentEl && parentEl.classList.contains('hidden')) {
                parentEl.classList.remove('hidden');
            }
        }
    });
})();

/* === LUMEN GLOBAL VALIDATION POPOVER === */
(() => {
    if (window._lumenGlobalValidationInit) return;
    window._lumenGlobalValidationInit = true;

    let popEl = null;
    let activeField = null;
    let activeAnchor = null;
    let activeRingEl = null;
    let modalObs = null;
    let hideTimer = null;
    let scrollSyncRaf = null;
    let shownAt = 0;
    let batchLocked = false;

    const ensurePopoverDom = () => {
        if (popEl && document.body.contains(popEl)) return popEl;
        popEl = document.createElement('div');
        popEl.id = 'lumen-validation-popover';
        popEl.className = 'lumen-val-popover';
        popEl.setAttribute('role', 'alert');
        popEl.setAttribute('aria-live', 'assertive');
        popEl.setAttribute('aria-hidden', 'true');
        popEl.innerHTML = `
            <span class="lvp-arrow" aria-hidden="true"></span>
            <span class="lvp-icon" aria-hidden="true">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="12" y1="6" x2="12" y2="14"></line>
                    <circle cx="12" cy="18.2" r="0.9" fill="currentColor" stroke="none"></circle>
                </svg>
            </span>
            <span class="lvp-text"></span>
        `;
        document.body.appendChild(popEl);
        return popEl;
    };

    const resolveFriendlyMessage = (el, customMsg = '') => {
        if (customMsg && String(customMsg).trim()) return String(customMsg).trim();
        const v = el?.validity;
        if (!v) return 'Completa este campo';
        if (v.customError && el.validationMessage) return el.validationMessage;
        if (v.valueMissing) {
            if (el.tagName === 'SELECT') return 'Selecciona una opci\u00F3n';
            if (el.type === 'checkbox' || el.type === 'radio') return 'Marca esta opci\u00F3n para continuar';
            return 'Completa este campo';
        }
        if (v.typeMismatch) {
            if (el.type === 'email') return 'Ingresa un correo v\u00E1lido';
            if (el.type === 'url') return 'Ingresa un enlace v\u00E1lido';
            return 'Revisa el formato de este campo';
        }
        if (v.rangeUnderflow && el.min !== '') return `El valor m\u00EDnimo es ${el.min}`;
        if (v.rangeOverflow && el.max !== '') return `El valor m\u00E1ximo es ${el.max}`;
        if (v.tooShort && el.minLength > 0) return `Escribe al menos ${el.minLength} caracteres`;
        if (v.tooLong && el.maxLength > 0) return `M\u00E1ximo ${el.maxLength} caracteres`;
        if (v.stepMismatch) return 'Ingresa un valor v\u00E1lido';
        if (v.patternMismatch) return el.title ? el.title : 'El formato no es v\u00E1lido';
        return el.validationMessage || 'Completa este campo';
    };

    const isVisibleRect = (el) => {
        if (!el || typeof el.getBoundingClientRect !== 'function') return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
    };

    const ensureAncestorsOpen = (el) => {
        if (!el) return;
        let cur = el.parentElement;
        while (cur && cur !== document.body) {
            if (cur.tagName === 'DETAILS' && !cur.open) {
                cur.open = true;
            }
            if (cur.id === 'tx-advanced-drawer-body' && cur.classList.contains('hidden')) {
                document.getElementById('tx-advanced-toggle-btn')?.click();
            }
            cur = cur.parentElement;
        }
    };

    const resolveVisualAnchor = (el) => {
        if (!el) return null;
        ensureAncestorsOpen(el);

        // Si es un <select> oculto con disparador Bento visible, anclar al disparador
        if (el.tagName === 'SELECT' && el.id && (!isVisibleRect(el) || el.classList.contains('hidden'))) {
            const bentoBtn = document.querySelector(`[data-target-select="${CSS.escape(el.id)}"]`);
            if (bentoBtn && isVisibleRect(bentoBtn)) return bentoBtn;
        }

        if (isVisibleRect(el)) return el;

        // Respaldo: contenedor visible mas cercano del campo
        const wrap = el.closest('.form-group, label, .bento-select-trigger, .tx-hero-amount-card');
        return (wrap && isVisibleRect(wrap)) ? wrap : el;
    };

    const resolveRingTarget = (el, anchor) => {
        if (!el) return anchor;
        if (el.id === 'amount') {
            return el.closest('#tx-hero-amount-card') || anchor;
        }
        return anchor;
    };

    const detachObservers = () => {
        if (modalObs) {
            modalObs.disconnect();
            modalObs = null;
        }
        if (hideTimer) {
            clearTimeout(hideTimer);
            hideTimer = null;
        }
        if (scrollSyncRaf) {
            cancelAnimationFrame(scrollSyncRaf);
            scrollSyncRaf = null;
        }
    };

    const hidePopover = () => {
        detachObservers();
        if (activeRingEl) {
            activeRingEl.classList.remove('lumen-field-invalid-ring');
            activeRingEl = null;
        }
        activeField = null;
        activeAnchor = null;
        if (popEl) {
            popEl.classList.remove('is-open');
            popEl.setAttribute('aria-hidden', 'true');
        }
    };

    const positionPopover = () => {
        if (!popEl || !activeAnchor || !popEl.classList.contains('is-open')) return;
        if (!document.body.contains(activeAnchor) || !isVisibleRect(activeAnchor)) {
            hidePopover();
            return;
        }

        const rect = activeAnchor.getBoundingClientRect();
        const vw = window.innerWidth || document.documentElement.clientWidth || 390;
        const vh = window.innerHeight || document.documentElement.clientHeight || 844;
        const margin = 12;

        // Ocultar si el campo salio completamente del area visible
        if (rect.bottom < 20 || rect.top > vh - 20) {
            hidePopover();
            return;
        }

        const popW = Math.min(popEl.offsetWidth || 220, vw - margin * 2);
        const popH = popEl.offsetHeight || 42;

        let targetX = rect.left + Math.min(rect.width * 0.42, 92);
        if (activeField && activeField.id === 'amount') {
            targetX = rect.left + Math.min(rect.width * 0.24, 54);
        }
        targetX = Math.max(rect.left + 18, Math.min(rect.right - 18, targetX));

        let left = targetX - Math.min(popW * 0.26, 56);
        left = Math.max(margin, Math.min(vw - popW - margin, left));

        const gap = 10;
        const safeBottomLimit = vh - 76;
        let placement = 'bottom';
        let top = rect.bottom + gap;

        if (top + popH > safeBottomLimit && (rect.top - popH - gap) >= 56) {
            placement = 'top';
            top = rect.top - popH - gap;
        } else if (top + popH > vh - margin) {
            top = Math.max(margin, vh - popH - margin);
        }

        const arrowLeft = Math.max(20, Math.min(popW - 20, targetX - left));

        popEl.setAttribute('data-placement', placement);
        popEl.style.left = `${Math.round(left)}px`;
        popEl.style.top = `${Math.round(top)}px`;
        popEl.style.setProperty('--lvp-arrow-left', `${Math.round(arrowLeft)}px`);
    };

    const showValidationPopover = (el, customMsg = '') => {
        if (!(el instanceof HTMLElement)) return;
        const anchor = resolveVisualAnchor(el);
        if (!anchor) return;

        hidePopover();

        const pop = ensurePopoverDom();
        const textEl = pop.querySelector('.lvp-text');
        if (textEl) textEl.textContent = resolveFriendlyMessage(el, customMsg);

        activeField = el;
        activeAnchor = anchor;
        activeRingEl = resolveRingTarget(el, anchor);
        shownAt = Date.now();

        if (activeRingEl) {
            activeRingEl.classList.remove('lumen-field-invalid-ring');
            void activeRingEl.offsetWidth;
            activeRingEl.classList.add('lumen-field-invalid-ring');
        }

        try {
            anchor.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        } catch (_) {}

        // Enfocar suavemente sin abrir teclado OS en campos money-input en movil
        const isMoneyManaged = el.matches?.('input.money-input, input.qs-inline-money-input, input.shared-extra-amount, input.split-item-amount, input.sim-money-input');
        if (!isMoneyManaged) {
            try {
                if (anchor === el && typeof el.focus === 'function') {
                    el.focus({ preventScroll: true });
                } else if (typeof anchor.focus === 'function') {
                    anchor.focus({ preventScroll: true });
                }
            } catch (_) {}
        }

        pop.classList.add('is-open');
        pop.setAttribute('aria-hidden', 'false');
        positionPopover();

        // Reajustar durante la animacion de scrollIntoView
        const syncUntil = Date.now() + 420;
        const tickPos = () => {
            if (!popEl || !popEl.classList.contains('is-open')) return;
            positionPopover();
            if (Date.now() < syncUntil) {
                scrollSyncRaf = requestAnimationFrame(tickPos);
            }
        };
        scrollSyncRaf = requestAnimationFrame(tickPos);

        // Ocultar si el modal dueno se cierra
        const ownerModal = anchor.closest('.modal');
        if (ownerModal) {
            modalObs = new MutationObserver(() => {
                if (ownerModal.classList.contains('hidden')) hidePopover();
            });
            modalObs.observe(ownerModal, { attributes: true, attributeFilter: ['class'] });
        }

        hideTimer = setTimeout(hidePopover, 6000);
    };

    // 1. Captura global de TODOS los eventos HTML5 invalid en cualquier formulario de la app
    document.addEventListener('invalid', (ev) => {
        const el = ev.target;
        if (!(el instanceof HTMLElement)) return;
        ev.preventDefault();
        if (batchLocked) return;
        batchLocked = true;
        Promise.resolve().then(() => { batchLocked = false; });
        showValidationPopover(el);
    }, true);

    // 2. Cierre automatico al corregir el campo, interactuar, pulsar Esc o bloquear boveda
    const onFieldEdit = (ev) => {
        if (!activeField) return;
        if (ev.target === activeField || ev.target === activeAnchor) {
            hidePopover();
        }
    };
    document.addEventListener('input', onFieldEdit, true);
    document.addEventListener('change', onFieldEdit, true);

    document.addEventListener('pointerdown', (ev) => {
        if (!popEl || !popEl.classList.contains('is-open')) return;
        if (Date.now() - shownAt < 140) return;
        if (popEl.contains(ev.target)) {
            hidePopover();
            return;
        }
        hidePopover();
    }, true);

    document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && popEl?.classList.contains('is-open')) {
            hidePopover();
        }
    }, true);

    window.addEventListener('resize', () => {
        if (popEl?.classList.contains('is-open')) positionPopover();
    });

    document.addEventListener('scroll', () => {
        if (popEl?.classList.contains('is-open')) positionPopover();
    }, true);

    window.addEventListener('lumen:vault-locked', hidePopover);
    document.addEventListener('lumen:tx-modal-close', hidePopover);

    window.showLumenFieldValidation = (el, msg = '') => showValidationPopover(el, msg);
    window.hideLumenFieldValidation = hidePopover;
})();
/* === END LUMEN GLOBAL VALIDATION POPOVER === */
