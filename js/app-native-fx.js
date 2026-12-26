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

        (financeData.customAccounts || []).filter(a => a.category === 'debt' && !a.payrollDeduction && a.paymentDay && a.notifRule !== 'off').forEach(debt => {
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

    const syncOpenModalBodyFlag = () => {
        if (openModalsSet.size > 0) {
            document.body?.classList.add('has-open-modal');
        } else {
            document.body?.classList.toggle('has-open-modal', Boolean(document.querySelector('.modal:not(.hidden)')));
        }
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
        if (!wasHidden) openModalsSet.add(modalEl);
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
                const isEditable = (el) => Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'));
                const isIosTouch = /iPad|iPhone|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
                document.addEventListener('focusin', (ev) => {
                    if (isEditable(ev.target)) document.body?.classList.add('has-input-focus');
                }, true);
                document.addEventListener('focusout', (ev) => {
                    const cameFromModal = Boolean(ev.target?.closest?.('.modal'));
                    requestAnimationFrame(() => {
                        if (!isEditable(document.activeElement)) {
                            document.body?.classList.remove('has-input-focus');
                            if (isIosTouch && (cameFromModal || document.body?.classList.contains('has-open-modal'))) {
                                setTimeout(() => {
                                    if (!isEditable(document.activeElement) && (window.scrollY || 0) !== 0) {
                                        window.scrollTo(0, 0);
                                    }
                                }, 85);
                            }
                        }
                    });
                }, true);
                document.addEventListener('visibilitychange', () => {
                    if (document.visibilityState === 'hidden' && isIosTouch && isEditable(document.activeElement) && document.activeElement?.closest?.('.modal')) {
                        try { document.activeElement.blur(); } catch (_) {}
                        if ((window.scrollY || 0) !== 0) window.scrollTo(0, 0);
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
                            <strong style="display:block; font-size:0.75rem; color:var(--text-main); ${step.done ? 'text-decoration:line-through;' : ''}">${esc(step.title)}</strong>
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

window.ensureLumenNativeNotifChannel = async (lnPlugin = null) => {
    const LN = lnPlugin || window.Capacitor?.Plugins?.LocalNotifications;
    if (!LN) return;
    for (const legacyId of ['lumen_alerts_v1', 'lumen_alerts_v2', 'lumen_alerts_v3']) {
        await LN.deleteChannel?.({ id: legacyId }).catch(() => {});
    }
    await LN.createChannel?.({
        id: LUMEN_NATIVE_CHANNEL_ID,
        name: 'Recordatorios Financieros',
        description: 'Alertas locales protegidas de tarjetas, créditos, servicios y CDTs',
        importance: 4,
        visibility: 0,
        vibration: true,
        sound: 'lumen_notify.wav'
    }).catch(() => {});
};

window.syncNativeLocalNotifications = async (opts = {}) => {
    if (!window.Capacitor?.isNativePlatform?.()) return;
    if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
    const LocalNotifications = window.Capacitor?.Plugins?.LocalNotifications;
    if (!LocalNotifications) return;

    try {
        const prefs = getNotificationPrefs();

        // Limpiar notificaciones previas solo con sesión activa; si el usuario apagó el switch maestro, salir en silencio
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

        const hideAmounts = localStorage.getItem('myFinancesPrivacyMode') === 'true';
        const now = new Date();
        const currSnap = computeBalancesUpTo(getMonthId(now));
        const toSchedule = [];
        let notifId = 1001;

        const scheduleSeriesForDueDate = (title, baseBody, dueDateObj, offsetsArr, kind = 'due') => {
            offsetsArr.forEach(daysBefore => {
                const fireDate = new Date(dueDateObj.getFullYear(), dueDateObj.getMonth(), dueDateObj.getDate() - daysBefore, fireHour, fireMin, 0);
                if (fireDate <= now || toSchedule.length >= 60) return;
                let whenPrefix;
                if (kind === 'income') {
                    whenPrefix = daysBefore === 0
                        ? '¡Llega hoy!'
                        : (daysBefore === 1 ? 'Llega mañana.' : `Llega en ${daysBefore} días.`);
                } else if (kind === 'receivable') {
                    whenPrefix = daysBefore === 0
                        ? '¡Cobro hoy!'
                        : (daysBefore === 1 ? 'Cobro mañana.' : `Cobro en ${daysBefore} días.`);
                } else {
                    whenPrefix = daysBefore === 0
                        ? '¡Vence hoy!'
                        : (daysBefore === 1 ? 'Vence mañana.' : `Faltan ${daysBefore} días.`);
                }
                toSchedule.push({
                    id: notifId++,
                    title,
                    body: `${whenPrefix} ${baseBody}`,
                    channelId: LUMEN_NATIVE_CHANNEL_ID,
                    sound: 'lumen_notify.wav',
                    iconColor: '#00C49F',
                    isExactNotification: false,
                    schedule: { at: fireDate, allowWhileIdle: true },
                    smallIcon: 'ic_stat_lumen'
                });
            });
        };

        // A. Tarjetas de Crédito y Préstamos NO descontados por nómina
        (financeData.customAccounts || []).filter(a => (a.category === 'credit_card' || (a.category === 'debt' && !a.payrollDeduction)) && a.paymentDay).forEach(acc => {
            const bal = round2(currSnap.bals[acc.id] || 0);
            const nextDue = typeof getNextUnpaidLiabilityCycle === 'function'
                ? getNextUnpaidLiabilityCycle(acc, bal, now, 0)
                : null;
            if (!nextDue || nextDue.amount <= 0) return;

            const offsets = resolveItemOffsets(acc.notifRule);
            if (offsets.length === 0) return;

            const cleanName = stripLeadingEmoji(acc.name);
            const isCard = acc.category === 'credit_card';
            const titleLabel = isCard
                ? (/^(tc\b|tarjeta\b)/i.test(cleanName) ? `Pago ${cleanName}` : `Pago Tarjeta ${cleanName}`)
                : `Cuota ${cleanName}`;
            const amtText = hideAmounts
                ? 'Revisa el detalle en Lumen.'
                : `${isCard ? 'Pago mín. estimado' : 'Cuota'}: ${formatMoney(nextDue.amount)} (día ${nextDue.dueDate.getDate()}).`;
            scheduleSeriesForDueDate(titleLabel, amtText, nextDue.dueDate, offsets);
        });

        // B. Pagos recurrentes / Servicios públicos activos (con pregunta amigable en registro automático)
        (financeData.subscriptions || []).filter(s => s.status === 'active' && !s.isPatrimonialOnly && s.nextBillingDate).forEach(sub => {
            if (typeof isRecurringExpiredAtDate === 'function' && isRecurringExpiredAtDate(sub, sub.nextBillingDate)) return;
            const [y, m, d] = sub.nextBillingDate.split('-').map(Number);
            if (!y || !m || !d) return;
            const dueDt = new Date(y, m - 1, d);
            const dueMId = getMonthId(dueDt);
            const currMId = getMonthId(now);
            if (sub.cycle !== 'weekly' && typeof isRecurringPaidInMonth === 'function' && (isRecurringPaidInMonth(sub, dueMId) || (sub.nextBillingDate.startsWith(currMId) && isRecurringPaidInMonth(sub, currMId)))) return;
            const offsets = resolveItemOffsets(sub.notifRule);
            if (offsets.length === 0 && !sub.autoPay) return;
            if (sub.notifRule === 'off') return;

            const cleanSubName = stripLeadingEmoji(sub.name);
            const isIncSub = sub.type === 'income';
            const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount);
            const prefix = isIncSub ? 'Ingreso' : 'Pago fijo';
            const notifKind = isIncSub ? 'income' : 'due';

            if (sub.autoPay) {
                const priorOffsets = offsets.filter(n => n > 0);
                if (priorOffsets.length > 0) {
                    const amtText = hideAmounts ? 'Registro automático activado.' : `Programado por ${formatMoney(amtCop)} (automático).`;
                    scheduleSeriesForDueDate(`${prefix}: ${cleanSubName}`, amtText, dueDt, priorOffsets, notifKind);
                }

                const dueFireDate = new Date(dueDt.getFullYear(), dueDt.getMonth(), dueDt.getDate(), fireHour, fireMin, 0);
                if (dueFireDate > now && toSchedule.length < 60) {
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
                        channelId: LUMEN_NATIVE_CHANNEL_ID,
                        sound: 'lumen_notify.wav',
                        iconColor: '#00C49F',
                        isExactNotification: false,
                        schedule: { at: dueFireDate, allowWhileIdle: true },
                        smallIcon: 'ic_stat_lumen'
                    });
                }
            } else {
                const amtText = hideAmounts
                    ? (isIncSub ? 'Ingreso programado.' : 'Movimiento programado.')
                    : `Valor: ${formatMoney(amtCop)}.`;
                scheduleSeriesForDueDate(`${prefix}: ${cleanSubName}`, amtText, dueDt, offsets, notifKind);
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
                    scheduleSeriesForDueDate(`Cuota de manejo: ${stripLeadingEmoji(acc.name)}`, amtText, st.dueDate, [2, 0]);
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
                    scheduleSeriesForDueDate(`Vencimiento ${t.tipo} ${t.entidad}`, amtText, matDate, [3, 0]);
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
                let shortOrigin = String(item.originSubtitle || '').replace(/\s*•\s*/g, ' · ');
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
                scheduleSeriesForDueDate(`Cobro a favor: ${item.name}`, amtText, dueDt, offsets, 'receivable');
            });
        }

        // E. Notificación Push Local para confirmar cambio de año tributario 2027 (Ley de Rescate Económico)
                         try {
                             const activeTaxYr = Number((typeof getTaxParams === 'function' ? getTaxParams()?.year : 2026) || 2026);
                             const trSt = JSON.parse(localStorage.getItem('lumen_tax_transition_2027_v1') || 'null');
                             if (activeTaxYr < 2027 && trSt?.status !== 'confirmed' && trSt?.status !== 'keep2026' && toSchedule.length < 60) {
                                 let fireTrDate = null;
                                 if (trSt?.status === 'snoozed' && /^\d{4}-\d{2}-\d{2}$/.test(String(trSt.snoozeUntilIso || ''))) {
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
                                         channelId: LUMEN_NATIVE_CHANNEL_ID,
                                         sound: 'lumen_notify.wav',
                                         iconColor: '#00C49F',
                                         isExactNotification: false,
                                         schedule: { at: fireTrDate, allowWhileIdle: true },
                                         smallIcon: 'ic_stat_lumen',
                                         extra: { lumenAction: 'tax_transition_2027' }
                                     });
                                 }
                             }
                             if (!window._lumenTaxTrPushTapBound && typeof LocalNotifications.addListener === 'function') {
                                 window._lumenTaxTrPushTapBound = true;
                                 LocalNotifications.addListener('localNotificationActionPerformed', (ev) => {
                                     const act = ev?.notification?.extra?.lumenAction;
                                     if (act === 'tax_transition_2027') {
                                         const tryOpen = () => {
                                             if (!window.LumenSecurity?.isVaultLocked?.() && !document.body?.classList?.contains('app-locked')) {
                                                 window.openTaxYearTransitionModal?.({ fromPush: true });
                                             } else {
                                                 setTimeout(tryOpen, 900);
                                             }
                                         };
                                         setTimeout(tryOpen, 500);
                                     }
                                 });
                             }
                         } catch (_) {}

                         if (toSchedule.length > 0) {
                             await LocalNotifications.schedule({ notifications: toSchedule });
                         }
    } catch (err) {
        console.warn('No se pudieron programar notificaciones locales:', err);
    }
};

// --- MOTOR ACÚSTICO SINTETIZADO LUMEN (UNIVERSAL iOS PWA / WEB / ANDROID, 0 KB, 100% OFFLINE) ---
let _lumenAudioCtx = null;

const _hasValidAudioUserGesture = () => (
        !navigator.userActivation || Boolean(navigator.userActivation.isActive)
    );

    const ensureUnlockedAudioCtx = () => {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!_lumenAudioCtx || _lumenAudioCtx.state === 'closed') {
            if (!_hasValidAudioUserGesture()) return null;
            _lumenAudioCtx = new AudioCtx();
        }
        // Cubre tanto 'suspended' (Android/Web) como 'interrupted' (exclusivo de iOS PWA al minimizar)
        if (_lumenAudioCtx.state !== 'running') {
            if (!_hasValidAudioUserGesture()) return null;
            return _lumenAudioCtx.resume().then(() => _lumenAudioCtx).catch(() => _lumenAudioCtx);
        }
        return Promise.resolve(_lumenAudioCtx);
    };

    // Despertar silencioso únicamente tras gesto con activación válida (cero advertencias Autoplay)
    const _audioUnlockEvents = ['click', 'touchend', 'keydown'];
    const _removeAudioUnlockListeners = () => {
        _audioUnlockEvents.forEach((evtName) => {
            document.removeEventListener(evtName, _unlockIosWebAudioOnce, true);
        });
    };
    function _unlockIosWebAudioOnce() {
        try {
            if (!_hasValidAudioUserGesture()) return;
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) {
                _removeAudioUnlockListeners();
                return;
            }
            if (!_lumenAudioCtx || _lumenAudioCtx.state === 'closed') {
                _lumenAudioCtx = new AudioCtx();
            }
            const finalizeUnlock = () => {
                try {
                    if (!_lumenAudioCtx || _lumenAudioCtx.state !== 'running') return;
                    const buf = _lumenAudioCtx.createBuffer(1, 1, 22050);
                    const src = _lumenAudioCtx.createBufferSource();
                    src.buffer = buf;
                    src.connect(_lumenAudioCtx.destination);
                    src.start(0);
                    _removeAudioUnlockListeners();
                } catch (_) {}
            };
            if (_lumenAudioCtx.state === 'running') {
                finalizeUnlock();
            } else {
                _lumenAudioCtx.resume().then(finalizeUnlock).catch(() => {});
            }
        } catch (_) {}
    }
    _audioUnlockEvents.forEach((evtName) => {
        document.addEventListener(evtName, _unlockIosWebAudioOnce, { capture: true, passive: true });
    });

window.playLumenTxSound = (txType = 'expense', forcePlay = false) => {
    try {
        if (!forcePlay && financeData?.preferences?.txSoundEnabled === false) return;
        const p = ensureUnlockedAudioCtx();
        if (!p) return;
        p.then((ctx) => {
            if (!ctx || ctx.state !== 'running') return;
            const now = ctx.currentTime + 0.005;
            const playTone = (freq, startOffset, duration, wave = 'sine', peakGain = 0.12) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = wave;
                osc.frequency.setValueAtTime(freq, now + startOffset);
                gain.gain.setValueAtTime(0.0001, now + startOffset);
                gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.014);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + startOffset);
                osc.stop(now + startOffset + duration + 0.015);
            };

            if (txType === 'income') {
                playTone(587.33, 0.00, 0.13, 'triangle', 0.13); // Re5
                playTone(880.00, 0.075, 0.20, 'sine', 0.14);    // La5 (ascendente luminoso)
            } else if (txType === 'transfer') {
                playTone(523.25, 0.00, 0.11, 'sine', 0.11);     // Do5
                playTone(659.25, 0.065, 0.15, 'triangle', 0.11);// Mi5 (paso fluido)
            } else {
                playTone(523.25, 0.00, 0.085, 'triangle', 0.11);// Do5
                playTone(392.00, 0.055, 0.12, 'sine', 0.10);    // Sol4 (pulso sobrio)
            }
        });
    } catch (_) {}
};

document.addEventListener('click', (e) => {
    const chip = e.target.closest('#notif-multi-days-chips [data-nday]');
    if (chip) {
        chip.classList.toggle('active');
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

            const hideAmounts = localStorage.getItem('myFinancesPrivacyMode') === 'true';
            await LN.schedule({
                notifications: [{
                    id: 9991,
                    title: 'Aviso de prueba · Lumen',
                    body: hideAmounts
                        ? 'Notificación activa con Modo Privacidad protegido.'
                        : 'Sonido e ícono de Lumen verificados en tu teléfono.',
                    channelId: LUMEN_NATIVE_CHANNEL_ID,
                    sound: 'lumen_notify.wav',
                    iconColor: '#00C49F',
                    isExactNotification: false,
                    schedule: { at: new Date(Date.now() + 3500), allowWhileIdle: true },
                    smallIcon: 'ic_stat_lumen'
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

    const resolveCalcAccent = (inp) => {
        const txModal = inp?.closest?.('#transaction-modal');
        if (txModal) {
            const mode = txModal.getAttribute('data-tx-mode')
                || txModal.querySelector('.tx-type-btn.active')?.getAttribute('data-type')
                || 'expense';
            if (mode === 'expense') return '#E11D48';
            if (mode === 'income') return '#059669';
            if (mode === 'transfer') return '#0033AA';
        }
        return 'var(--accent)';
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
        if (!inp || !sheetEl) return;
        restoreScrollPadding();
        const scroller = findScrollParent(inp);
        const sheetH = Math.max(sheetEl.offsetHeight || 0, 320);

        if (scroller) {
            scrollTargetEl = scroller;
            prevScrollPaddingBottom = scroller.style.paddingBottom || '';
            const basePad = parseFloat(getComputedStyle(scroller).paddingBottom) || 0;
            scroller.style.paddingBottom = `${Math.max(basePad, sheetH + 24)}px`;
        }

        requestAnimationFrame(() => {
            if (!inp || !sheetEl?.classList.contains('is-open')) return;
            const rect = inp.getBoundingClientRect();
            const safeBottom = window.innerHeight - sheetH - 18;
            if (rect.bottom > safeBottom) {
                const delta = rect.bottom - safeBottom;
                if (scroller) {
                    scroller.scrollBy({ top: delta, behavior: 'smooth' });
                } else {
                    window.scrollBy({ top: delta, behavior: 'smooth' });
                }
            } else if (rect.top < 70 && scroller) {
                scroller.scrollBy({ top: rect.top - 90, behavior: 'smooth' });
            }
        });
    };

    const ensureCalcSheetDom = () => {
        if (sheetEl) return sheetEl;
        sheetEl = document.createElement('div');
        sheetEl.id = 'lumen-calc-sheet';
        sheetEl.setAttribute('role', 'dialog');
        sheetEl.setAttribute('aria-label', 'Calculadora numérica Lumen');
        sheetEl.setAttribute('aria-hidden', 'true');
        sheetEl.innerHTML = `
            <div class="lcs-head">
                <div class="lcs-head-left">
                    <span id="lcs-field-pill" class="lcs-field-pill">Monto</span>
                    <button type="button" id="lcs-tip10-btn" class="lcs-tip-btn hidden">+10% Serv.</button>
                </div>
                <button type="button" id="lcs-close-btn" class="lcs-close-btn" aria-label="Cerrar calculadora">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
                </button>
            </div>
            <div class="lcs-display">
                <span id="lcs-expr" class="lcs-expr">0</span>
                <strong id="lcs-res" class="lcs-res">$ 0</strong>
            </div>
            <div class="lcs-grid">
                <button type="button" class="lcs-key is-util" data-lcs-key="BACK" aria-label="Borrar">⌫</button>
                <button type="button" class="lcs-key is-clear" data-lcs-key="C" aria-label="Limpiar todo">AC</button>
                <button type="button" class="lcs-key is-util" data-lcs-key="%">%</button>
                <button type="button" class="lcs-key is-op" data-lcs-key="÷">÷</button>
                <button type="button" class="lcs-key" data-lcs-key="7">7</button>
                <button type="button" class="lcs-key" data-lcs-key="8">8</button>
                <button type="button" class="lcs-key" data-lcs-key="9">9</button>
                <button type="button" class="lcs-key is-op" data-lcs-key="×">×</button>
                <button type="button" class="lcs-key" data-lcs-key="4">4</button>
                <button type="button" class="lcs-key" data-lcs-key="5">5</button>
                <button type="button" class="lcs-key" data-lcs-key="6">6</button>
                <button type="button" class="lcs-key is-op" data-lcs-key="-">−</button>
                <button type="button" class="lcs-key" data-lcs-key="1">1</button>
                <button type="button" class="lcs-key" data-lcs-key="2">2</button>
                <button type="button" class="lcs-key" data-lcs-key="3">3</button>
                <button type="button" class="lcs-key is-op" data-lcs-key="+">+</button>
                <button type="button" class="lcs-key is-zero3" data-lcs-key="000">000</button>
                <button type="button" class="lcs-key" data-lcs-key="0">0</button>
                <button type="button" class="lcs-key" data-lcs-key=",">,</button>
                <button type="button" class="lcs-key is-ok" data-lcs-key="OK" aria-label="Confirmar">✓</button>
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

        const evalRes = evalCalc(calcExpr);
        const prettyExpr = formatExprPretty(calcExpr);

        if (exprEl) exprEl.textContent = prettyExpr;
        if (resEl) {
            resEl.textContent = evalRes.valid
                ? (calcExpr ? `$ ${formatForField(evalRes.value)}` : '$ 0')
                : 'Error';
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

        if (syncInput && activeInput && evalRes.valid) {
            let nextFieldVal = '';
            const hasPendingDecimalTyping = !/[+\-×÷%]/.test(calcExpr.replace(/^-/, ''))
                && /,(?:0)?$/.test(calcExpr);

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
        const cleaned = calcExpr.replace(/[+\-×÷,]+$/, '');
        const ev = evalCalc(cleaned);
        if (!ev.valid || ev.value <= 0) return;
        const baseStr = formatForField(ev.value).replace(/\./g, '');
        calcExpr = `${baseStr}+10%`;
        syncDisplayAndInput({ syncInput: true, popResult: true });
    };

    const handleCalcKey = (key) => {
        if (!key) return;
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
            const lastSegment = calcExpr.split(/[+\-×÷]/).pop() || '';
            if (lastSegment.includes(',') || lastSegment.includes('%')) return;
            calcExpr += lastSegment ? ',' : '0,';
            syncDisplayAndInput({ syncInput: true, popResult: false });
            return;
        }
        if (calcExpr.endsWith('%')) return;
        if (key === '000' && (!calcExpr || OPS.includes(calcExpr.slice(-1)))) return;

        // Evitar más de 2 decimales tras la coma en el segmento activo
        const lastSeg = calcExpr.split(/[+\-×÷]/).pop() || '';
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
        if (!sheetEl || !sheetEl.classList.contains('is-open')) return;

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

        sheetEl.classList.remove('is-open');
        sheetEl.setAttribute('aria-hidden', 'true');
        const exprEl = sheetEl.querySelector('#lcs-expr');
        const resEl = sheetEl.querySelector('#lcs-res');
        if (exprEl) exprEl.textContent = '0';
        if (resEl) resEl.textContent = '$ 0';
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

        sheetEl.style.setProperty('--calc-accent', resolveCalcAccent(inp));
        const pillEl = sheetEl.querySelector('#lcs-field-pill');
        if (pillEl) pillEl.textContent = resolveFieldLabel(inp);

        const tipBtn = sheetEl.querySelector('#lcs-tip10-btn');
        if (tipBtn) {
            const showTip = inp.id === 'amount' || inp.id === 'shared-owed-amount';
            tipBtn.classList.toggle('hidden', !showTip);
        }

        syncDisplayAndInput({ syncInput: false, popResult: false });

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