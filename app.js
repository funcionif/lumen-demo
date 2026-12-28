// ==========================================
// app.js (v2.3.0) - Fintech Editorial
// EL PINTOR: INTERFAZ, EVENTOS Y RENDERIZADO
// ==========================================

let isDashboardEditMode = false;
let activeMainTab = 'home';
let historySearchQuery = '';

window.switchMainTab = (tab = 'home', options = {}) => {
    const next = (tab === 'movements' || tab === 'budget') ? tab : 'home';
    const changed = activeMainTab !== next;
    activeMainTab = next;

    if (next !== 'home' && isDashboardEditMode && typeof toggleDashboardEditMode === 'function') {
        toggleDashboardEditMode(false);
    }
    if (next !== 'movements' && typeof isBatchSelectMode !== 'undefined' && isBatchSelectMode && typeof setBatchSelectMode === 'function') {
        setBatchSelectMode(false);
    }
    if (next !== 'budget' && typeof window.resetBudgetEditMode === 'function') {
        window.resetBudgetEditMode();
    }

    document.getElementById('quick-calendar-popover')?.classList.add('hidden');
    document.body?.classList.toggle('movements-view-active', next === 'movements');
    document.body?.classList.toggle('budget-view-active', next === 'budget');

    document.getElementById('home-month-bar')?.classList.toggle('hidden', next !== 'home');
    document.getElementById('dashboard-widgets-container')?.classList.toggle('hidden', next !== 'home');
    document.getElementById('movements-page-view')?.classList.toggle('hidden', next !== 'movements');
    document.getElementById('budget-page-view')?.classList.toggle('hidden', next !== 'budget');

    if (next === 'movements' && window._pendingTxHistoryArgs && typeof window.renderTransactionHistory === 'function') {
        const pendingArgs = window._pendingTxHistoryArgs;
        window._pendingTxHistoryArgs = null;
        window.renderTransactionHistory(...pendingArgs);
    }

    if (next === 'budget' && typeof renderBudgetView === 'function') {
        renderBudgetView();
    }

    if (typeof setActiveNav === 'function') {
        const navId = next === 'movements' ? 'nav-movements' : (next === 'budget' ? 'nav-budget' : 'nav-home');
        setActiveNav(document.getElementById(navId));
    }
    window.syncDesktopPrimaryNavUI?.(next);

    if (!options.preserveScroll && changed) {
        window.scrollTo({ top: 0, behavior: 'auto' });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
    }

    window._schedulePwaBackSync?.();
};
let lastPlannerScheduleText = '';
let isPrivacyMode = localStorage.getItem('myFinancesPrivacyMode') === 'true';
let lastGeneratedRecoveryCode = '';

const IS_ANDROID_ENV = Boolean(
    window.Capacitor?.getPlatform?.() === 'android' ||
    /Android/i.test(navigator.userAgent || '')
);
if (IS_ANDROID_ENV) {
    document.documentElement.classList.add('is-android');
}

const getLumenBiometricUI = () => {
    const cap = window.Capacitor?.getPlatform?.();
    const ua = navigator.userAgent || '';
    const isAndroid = cap === 'android' || (cap !== 'ios' && (IS_ANDROID_ENV || /Android/i.test(ua)));
    const isIOS = cap === 'ios' || (!isAndroid && (
        /iPhone|iPad|iPod/i.test(ua) ||
        (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1)
    ));

    const faceIdSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><rect x="7" y="7" width="10" height="10" rx="2" ry="2"/></svg>`;
    const fingerprintSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/></svg>`;

    if (isIOS) {
        return {
            buttonLabel: 'Face ID',
            settingLabel: 'Face ID',
            inlineLabel: 'Face ID',
            recoveryLabel: 'Usar Face ID en su lugar',
            svg: faceIdSvg
        };
    }
    if (isAndroid) {
        return {
            buttonLabel: 'Huella',
            settingLabel: 'Huella dactilar',
            inlineLabel: 'tu Huella',
            recoveryLabel: 'Usar Huella en su lugar',
            svg: fingerprintSvg
        };
    }
    return {
        buttonLabel: 'Face ID / Huella',
        settingLabel: 'Face ID / Huella',
        inlineLabel: 'Face ID o Huella',
        recoveryLabel: 'Usar Biometría en su lugar',
        svg: faceIdSvg
    };
};
window.getLumenBiometricUI = getLumenBiometricUI;

const syncLumenBiometricLabels = () => {
    const bioUi = getLumenBiometricUI();
    const replaceSvg = (container, defaultSize = '18') => {
        const svg = container?.querySelector('svg');
        if (!svg || !bioUi.svg) return;
        const tmp = document.createElement('div');
        tmp.innerHTML = bioUi.svg;
        const nextSvg = tmp.firstElementChild;
        if (nextSvg) {
            nextSvg.setAttribute('width', svg.getAttribute('width') || defaultSize);
            nextSvg.setAttribute('height', svg.getAttribute('height') || defaultSize);
            svg.replaceWith(nextSvg);
        }
    };

    const loginBioBtn = document.getElementById('btn-login-biometric');
    if (loginBioBtn) {
        const span = loginBioBtn.querySelector('span');
        if (span) span.textContent = bioUi.buttonLabel;
        replaceSvg(loginBioBtn, '18');
    }

    const recBioBtn = document.getElementById('btn-recovery-biometric');
    if (recBioBtn) {
        let span = recBioBtn.querySelector('span');
        if (!span) {
            Array.from(recBioBtn.childNodes).forEach((node) => {
                if (node.nodeType === Node.TEXT_NODE) node.remove();
            });
            span = document.createElement('span');
            recBioBtn.appendChild(span);
        }
        span.textContent = bioUi.recoveryLabel;
        replaceSvg(recBioBtn, '15');
    }

    const forgotBox = document.getElementById('forgot-pin-confirm-box');
    if (forgotBox) {
        forgotBox.querySelectorAll('span').forEach((sp) => {
            if (/Face ID\s*\/\s*Huella/i.test(sp.textContent || '')) {
                sp.textContent = `Ingresa la clave de recuperación que obtuviste al activar el PIN, o autentica con ${bioUi.inlineLabel}. Tus datos quedarán intactos.`;
            }
        });
        const fallbackSmall = forgotBox.querySelector('#btn-wipe-data-fallback')?.previousElementSibling;
        if (fallbackSmall && fallbackSmall.tagName === 'SMALL') {
            fallbackSmall.textContent = `Si no tienes la clave ni ${bioUi.buttonLabel}:`;
        }
    }

    const welcomePinHint = document.getElementById('welcome-use-pin')?.closest('.switch-row')?.querySelector('small');
    if (welcomePinHint) {
        welcomePinHint.textContent = bioUi.buttonLabel === 'Face ID / Huella'
            ? 'PIN, Face ID o Huella (Opcional)'
            : `PIN o ${bioUi.buttonLabel} (Opcional)`;
    }

    const bioRows = [
        document.getElementById('welcome-biometric-row'),
        document.getElementById('profile-biometric-row') || document.getElementById('profile-use-biometric')?.closest('.switch-row')
    ];
    bioRows.forEach((row) => {
        if (!row) return;
        const strong = row.querySelector('strong');
        if (strong) strong.textContent = bioUi.settingLabel;
        replaceSvg(row, '18');
    });
};

// --- ICONOGRAFÍA VECTORIAL ---
const getAccountIcon = (category) => {
    const icons = { 'asset': 'bank', 'credit_card': 'card', 'debt': 'scale', 'pocket': 'piggy' };
    return renderIcon(icons[category] || 'bank', 16);
};

const getCategoryIcon = (categoryName, type) => {
    if (!categoryName) return renderIcon(type === 'income' ? 'trending-up' : 'shopping-bag', 16);
    const list = financeData.categories[type] || [];
    const cat = list.find(c => c.name === categoryName);
    if (cat && cat.icon) return renderIcon(cat.icon, 16);
    return renderIcon(inferCategoryIcon(categoryName, type), 16);
};

const cleanCatName = (name) => stripLeadingEmoji(name);

const getAssetVectorIcon = (cat) => {
    const map = { 'Inmueble': 'home', 'Vehículo': 'car', 'Inversión': 'trending-up', 'Tecnología': 'laptop', 'Coleccionable': 'diamond', 'Otro': 'layers' };
    return renderIcon(map[cat] || 'layers', 16);
};

// --- 1. REFERENCIAS PRINCIPALES DEL DOM ---
const modal = document.getElementById('transaction-modal');
const fabBtn = document.getElementById('fab-btn');
const fabMenu = document.getElementById('fab-menu');
const form = document.getElementById('transaction-form');
const typeSelect = document.getElementById('type');
const toAccountGroup = document.getElementById('group-to-account');
const categoryGroup = document.getElementById('group-category');
const ccInstallmentsBox = document.getElementById('cc-installments-box');
const transferAllocBox = document.getElementById('transfer-debt-allocation-box');
const sideDrawer = document.getElementById('side-drawer');
const sideDrawerBackdrop = document.getElementById('side-drawer-backdrop');

// --- 1.5 FORMATO VISUAL FINTECH Y PRIVACIDAD GLOBAL ---
const fitAmountTextSize = (el, numericValue, maxPx, minPx) => {
    if (!el) return;
    const len = formatMoney(numericValue).length;
    const targetPx = len <= 13
        ? maxPx
        : Math.max(minPx, Math.round(maxPx * (13 / len) * 10) / 10);
    const targetRem = Math.round((targetPx / 16) * 1000) / 1000;
    el.style.fontSize = `${targetRem}rem`;
};

window.maskInlineCurrency = (text) => {
    const str = String(text ?? '');
    const privActive = (typeof isPrivacyMode !== 'undefined' && isPrivacyMode)
        || localStorage.getItem('myFinancesPrivacyMode') === 'true';
    if (!privActive || !str) return str;
    return str.replace(/([+-]\s*)?(?:(?:COP|USD|EUR|MXN|ARS|CLP|PEN|BRL|GBP|US)\s*\$?|\$)\s*\d[\d.,]*/gi, '$1****');
};

const PRIVACY_STRING = '****';
const formatMoneyHtml = (amount) => {
    if (isPrivacyMode) {
        return amount < 0 ? `<span style="font-weight:700;">-${PRIVACY_STRING}</span>` : `<span style="font-weight:700;">${PRIVACY_STRING}</span>`;
    }
    const rawFormat = formatMoney(amount);
    const isCompact = financeData.useCompactNumbers && Math.abs(amount) >= 1000;
    if (isCompact) return formatCompact(amount);
    if (rawFormat.includes(',')) {
        const parts = rawFormat.split(',');
        return `${parts[0]}<span style="font-size: 0.66em; opacity: 0.58; font-weight: 600;">,${parts[1]}</span>`;
    }
    return rawFormat;
};

// --- 2. FORMATEO NUMÉRICO EN VIVO ---
window.applyLiveDecimalFormatting = (inputEl, inputEvent = null) => {
    if (!inputEl) return;
    let rawVal = inputEl.value;
    let selStart = inputEl.selectionStart;
    const isRateInput = !inputEl.classList.contains('money-input')
        && /(^|-)rate($|-)|-pct($|-)|^cdt-(tasa|retefuente)$/.test(inputEl.id || '');

    if (isRateInput) {
        const allowNeg = inputEl.id === 'raise-pct-input';
        let sigBefore = 0;
        if (typeof selStart === 'number') {
            for (let i = 0; i < selStart; i++) {
                const ch = rawVal[i];
                if ((ch >= '0' && ch <= '9') || ch === ',' || ch === '.' || (allowNeg && ch === '-' && i === 0)) {
                    sigBefore++;
                }
            }
        }

        let clean = String(rawVal || '').replace(/[^0-9.,-]/g, '');
        const isNeg = allowNeg && clean.startsWith('-');
        clean = clean.replace(/-/g, '').replace(/\./g, ',');

        let formattedRate = '';
        if (clean.includes(',')) {
            const firstComma = clean.indexOf(',');
            let intPart = clean.slice(0, firstComma).replace(/\D/g, '');
            const decPart = clean.slice(firstComma + 1).replace(/\D/g, '').slice(0, 4);
            if (intPart.length > 1) intPart = intPart.replace(/^0+/, '') || '0';
            if (!intPart) intPart = '0';
            formattedRate = `${isNeg ? '-' : ''}${intPart},${decPart}`;
        } else {
            let intPart = clean.replace(/\D/g, '');
            if (intPart.length > 1) intPart = intPart.replace(/^0+/, '') || '0';
            formattedRate = intPart ? `${isNeg ? '-' : ''}${intPart}` : (isNeg ? '-' : '');
        }

        if (formattedRate === rawVal) return;
        inputEl.value = formattedRate;

        if (typeof selStart === 'number') {
            const leadZeroShift = (rawVal.startsWith(',') || rawVal.startsWith('.')) ? 1 : 0;
            const newPos = Math.min(formattedRate.length, sigBefore + leadZeroShift);
            try { inputEl.setSelectionRange(newPos, newPos); } catch (err) {}
        }
        return;
    }

    const prevFmt = inputEl._lastMoneyFmt || '';
    const isBackwardDelete = !inputEvent || inputEvent.inputType === 'deleteContentBackward';
    if (
        isBackwardDelete &&
        typeof selStart === 'number' &&
        selStart > 0 &&
        prevFmt.length === rawVal.length + 1 &&
        prevFmt[selStart] === '.' &&
        (prevFmt.slice(0, selStart) + prevFmt.slice(selStart + 1)) === rawVal
    ) {
        rawVal = rawVal.slice(0, selStart - 1) + rawVal.slice(selStart);
        selStart -= 1;
    }

    let sigCharsBefore = 0;
    if (typeof selStart === 'number') {
        const mixedUsFormat = rawVal.includes(',') && rawVal.includes('.') && rawVal.lastIndexOf('.') > rawVal.lastIndexOf(',');
        const decIdx = mixedUsFormat ? rawVal.lastIndexOf('.') : rawVal.indexOf(',');
        for (let i = 0; i < selStart; i++) {
            const ch = rawVal[i];
            if ((ch >= '0' && ch <= '9') || (ch === '-' && i === 0) || i === decIdx) {
                sigCharsBefore++;
            }
        }
    }

    const formatted = formatNumberInput(rawVal);
    inputEl._lastMoneyFmt = formatted;
    if (formatted === inputEl.value) return;

    inputEl.value = formatted;

    if (typeof selStart === 'number') {
        let newCursor = 0;
        let seenSig = 0;
        while (newCursor < formatted.length && seenSig < sigCharsBefore) {
            const ch = formatted[newCursor];
            if ((ch >= '0' && ch <= '9') || ch === ',' || ch === '-') seenSig++;
            newCursor++;
        }
        try { inputEl.setSelectionRange(newCursor, newCursor); } catch (err) {}
    }
};

const RESILIENT_GUARD_FORM_IDS = new Set([
    'transaction-form',
    'new-debt-form',
    'edit-debt-form',
    'new-card-form',
    'edit-card-form',
    'salary-config-form',
    'new-account-form',
    'new-subscription-form',
    'new-pocket-form',
    'new-asset-form',
    'new-recv-form'
]);

const shouldTrackUnsavedForm = (formEl) => Boolean(
    formEl &&
    formEl.id !== 'safe-delete-form' &&
    (formEl.classList.contains('data-form') || RESILIENT_GUARD_FORM_IDS.has(formEl.id))
);

document.addEventListener('input', (e) => {
    if (e.target && (e.target.matches('input[inputmode="decimal"]') || e.target.classList.contains('money-input'))) {
        applyLiveDecimalFormatting(e.target, e);
    }
    const parentForm = e.target?.closest?.('form');
    if (e.isTrusted && shouldTrackUnsavedForm(parentForm) && isAnyModalOpen()) {
        hasUnsavedChanges = true;
    }
}, true);
document.addEventListener('change', (e) => {
    const parentForm = e.target?.closest?.('form');
    if (e.isTrusted && shouldTrackUnsavedForm(parentForm) && isAnyModalOpen()) {
        hasUnsavedChanges = true;
    }
});

document.addEventListener('focusin', (e) => {
    if (e.target && e.target.classList.contains('money-input')) {
        setTimeout(() => { try { e.target.setSelectionRange(0, e.target.value.length); } catch (err) {} }, 10);
    }
});

document.addEventListener('touchstart', (e) => {
    const active = document.activeElement;
    if (active && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)) {
        if (!e.target.closest('input, textarea, select, button, .calc-key, .fab-option, .fab-btn, a, summary, label')) {
            active.blur();
        }
    }
}, { passive: true });

// --- 4.5 AUTO-BLOQUEO Y CORTINA INSTANTANEA GESTIONADOS EN SECURITY.JS (30s + .app-bg-shield) ---

// --- 5. GESTIÓN INTELIGENTE DE MODALES ---
function setActiveNav(activeEl) {
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    if (activeEl) activeEl.classList.add('active');
}

function isAnyModalOpen() {
    return Array.from(document.querySelectorAll('.modal')).some(m => !m.classList.contains('hidden'));
}

window.openSideDrawer = () => {
    if (fabMenu && !fabMenu.classList.contains('hidden')) {
        fabMenu.classList.add('hidden');
        fabBtn?.classList.remove('active');
    }
    document.getElementById('quick-calendar-popover')?.classList.add('hidden');
    document.body.classList.add('drawer-open');
    sideDrawerBackdrop?.classList.remove('hidden');
    if (sideDrawer) {
        sideDrawer.inert = false;
        sideDrawer.classList.remove('closed');
        sideDrawer.setAttribute('aria-hidden', 'false');
    }
    const scrollArea = sideDrawer?.querySelector('.drawer-scroll');
    if (scrollArea) scrollArea.scrollTop = 0;
};

const isDesktopPinnedViewport = () => Boolean(window.matchMedia?.('(min-width: 1024px)')?.matches);

const syncSideDrawerViewportAccessibility = () => {
    if (!sideDrawer) return;
    if (isDesktopPinnedViewport()) {
        document.body.classList.remove('drawer-open');
        sideDrawerBackdrop?.classList.add('hidden');
        sideDrawer.inert = false;
        sideDrawer.setAttribute('aria-hidden', 'false');
    } else if (sideDrawer.classList.contains('closed')) {
        sideDrawer.inert = true;
        sideDrawer.setAttribute('aria-hidden', 'true');
    }
};

window.closeSideDrawer = () => {
    const pinnedDesktop = isDesktopPinnedViewport();
    if (!pinnedDesktop && sideDrawer && document.activeElement && sideDrawer.contains(document.activeElement)) {
        document.activeElement.blur?.();
    }
    document.body.classList.remove('drawer-open');
    if (sideDrawer) {
        sideDrawer.classList.add('closed');
        sideDrawer.inert = !pinnedDesktop;
        sideDrawer.setAttribute('aria-hidden', pinnedDesktop ? 'false' : 'true');
    }
    sideDrawerBackdrop?.classList.add('hidden');
    if (!pinnedDesktop) {
        document.querySelectorAll('#side-drawer .drawer-accordion-group').forEach(group => {
            group.classList.remove('open');
            group.querySelector('.drawer-accordion-content')?.classList.add('hidden');
            const chev = group.querySelector('.drawer-chevron');
            if (chev) chev.style.transform = 'rotate(-90deg)';
        });
    }
};

syncSideDrawerViewportAccessibility();
window.matchMedia?.('(min-width: 1024px)')?.addEventListener?.('change', syncSideDrawerViewportAccessibility);

// ============================================================
// FASE 4: BENTO DESKTOP, ATAJOS (N, /, P, Esc) Y DRAG & DROP LOCAL
// ============================================================
(() => {
    const VIEW_TITLES = { home: 'Resumen', movements: 'Movimientos', budget: 'Presupuesto' };

    const syncDesktopPrimaryNavUI = (tabName = activeMainTab) => {
        const clean = (tabName === 'movements' || tabName === 'budget') ? tabName : 'home';
        const lbl = document.getElementById('desktop-active-view-label');
        if (lbl) lbl.textContent = VIEW_TITLES[clean] || 'Resumen';
        document.querySelectorAll('#desktop-primary-nav .desktop-nav-tab[data-desk-tab]').forEach((btn) => {
            btn.classList.toggle('active', btn.getAttribute('data-desk-tab') === clean);
        });
    };
    window.syncDesktopPrimaryNavUI = syncDesktopPrimaryNavUI;

    const triggerDesktopNewTx = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        const rawDef = financeData?.preferences?.fabDefaultType;
        const defType = ['expense', 'income', 'transfer'].includes(rawDef) ? rawDef : 'expense';
        if (typeof window.openOmniModal === 'function') window.openOmniModal({ type: defType });
    };

    const triggerDesktopSearchMovements = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        if (typeof attemptCloseModals === 'function' && isAnyModalOpen() && !attemptCloseModals()) return;
        window.switchMainTab?.('movements');
        setTimeout(() => {
            const inp = document.getElementById('history-search-input');
            if (inp) {
                inp.focus();
                inp.select?.();
            }
        }, 40);
    };

    document.getElementById('desktop-new-tx-btn')?.addEventListener('click', triggerDesktopNewTx);
    document.getElementById('desktop-primary-nav')?.addEventListener('click', (ev) => {
        const tabBtn = ev.target.closest('[data-desk-tab]');
        if (tabBtn) {
            const targetTab = tabBtn.getAttribute('data-desk-tab') || 'home';
            if (isAnyModalOpen() && typeof attemptCloseModals === 'function' && !attemptCloseModals()) return;
            window.switchMainTab?.(targetTab);
            return;
        }
        if (ev.target.closest('[data-desk-action="lumi"]')) {
            document.getElementById('btn-open-lumi')?.click();
        }
    });

    document.getElementById('desktop-topbar-context')?.addEventListener('click', (ev) => {
        const chip = ev.target.closest('[data-desk-shortcut]');
        if (!chip) return;
        const act = chip.getAttribute('data-desk-shortcut');
        if (act === 'new') triggerDesktopNewTx();
        else if (act === 'search') triggerDesktopSearchMovements();
        else if (act === 'privacy') document.getElementById('toggle-privacy-btn')?.click();
    });

    // Atajos globales seguros de escritorio: N (Nuevo), / (Buscar), P (Privacidad), Esc (Cerrar modal superior)
    document.addEventListener('keydown', (ev) => {
        if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;

        const trg = ev.target;
        const isTypingField = Boolean(
            trg && (
                ['INPUT', 'TEXTAREA', 'SELECT'].includes(trg.tagName)
                || trg.isContentEditable
            )
        );

        if (ev.key === 'Escape') {
            const waveEl = document.getElementById('tx-confirm-wave');
            if (waveEl && !waveEl.classList.contains('hidden')) return;

            if (isTypingField && typeof trg.blur === 'function') {
                trg.blur();
            }
            const openModals = Array.from(document.querySelectorAll('.modal:not(.hidden)'));
            if (openModals.length > 0) {
                ev.preventDefault();
                openModals.sort((a, b) => {
                    const za = parseInt(getComputedStyle(a).zIndex, 10) || 1000;
                    const zb = parseInt(getComputedStyle(b).zIndex, 10) || 1000;
                    return za - zb;
                });
                const topModal = openModals[openModals.length - 1];
                const closeBtn = topModal.querySelector('.sim-close-x, .btn-close-modal, .profile-close-x, [id^="close-"]');
                if (closeBtn && typeof closeBtn.click === 'function') {
                    closeBtn.click();
                } else if (typeof attemptCloseModals === 'function') {
                    attemptCloseModals();
                }
                return;
            }
            if (!isDesktopPinnedViewport() && sideDrawer && !sideDrawer.classList.contains('closed')) {
                ev.preventDefault();
                window.closeSideDrawer?.();
            }
            return;
        }

        if (isTypingField) return;

        if (ev.key === 'n' || ev.key === 'N') {
            if (isAnyModalOpen()) return;
            ev.preventDefault();
            triggerDesktopNewTx();
        } else if (ev.key === '/') {
            if (isAnyModalOpen()) return;
            ev.preventDefault();
            triggerDesktopSearchMovements();
        } else if (ev.key === 'p' || ev.key === 'P') {
            ev.preventDefault();
            document.getElementById('toggle-privacy-btn')?.click();
        }
    });

    // Drag & Drop local: Fotos de comprobantes (en Nuevo/Editar movimiento), CSV y Respaldos (.lumen / .lumen-pack)
    let dragDepth = 0;

    const ensureDropOverlay = () => {
        let ov = document.getElementById('lumen-file-drop-overlay');
        if (!ov) {
            ov = document.createElement('div');
            ov.id = 'lumen-file-drop-overlay';
            ov.className = 'lumen-file-drop-overlay hidden';
            ov.innerHTML = `
                <div class="lumen-file-drop-card">
                    <span class="lumen-file-drop-icon">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                    </span>
                    <strong id="lumen-drop-title" style="font-size:1rem; font-weight:800; color:var(--text-main);">Suelta tu archivo aquí</strong>
                    <small id="lumen-drop-sub" style="font-size:0.7812rem; color:var(--text-muted); line-height:1.4;">Procesamiento 100% local en tu dispositivo</small>
                </div>
            `;
            document.body.appendChild(ov);
        }
        return ov;
    };

    const hasDraggedFiles = (ev) => {
        const types = ev.dataTransfer?.types;
        if (!types) return false;
        return Array.from(types).includes('Files');
    };

    const dispatchFileToInput = (inputId, file) => {
        const inp = document.getElementById(inputId);
        if (!inp || typeof DataTransfer === 'undefined') return false;
        const dt = new DataTransfer();
        dt.items.add(file);
        inp.files = dt.files;
        inp.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    };

    window.addEventListener('dragenter', (ev) => {
        if (!hasDraggedFiles(ev)) return;
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        ev.preventDefault();
        dragDepth += 1;
        const ov = ensureDropOverlay();
        const txOpen = !document.getElementById('transaction-modal')?.classList.contains('hidden');
        const titleEl = ov.querySelector('#lumen-drop-title');
        const subEl = ov.querySelector('#lumen-drop-sub');
        if (titleEl && subEl) {
            if (txOpen) {
                titleEl.textContent = 'Suelta la foto del comprobante';
                subEl.textContent = 'Se optimizará y cifrará localmente junto a este movimiento';
            } else {
                titleEl.textContent = 'Suelta tu extracto .CSV o respaldo .lumen';
                subEl.textContent = 'También puedes soltar una foto para iniciar un movimiento con recibo';
            }
        }
        ov.classList.remove('hidden');
    });

    window.addEventListener('dragover', (ev) => {
        if (!hasDraggedFiles(ev)) return;
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        ev.preventDefault();
        if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
    });

    window.addEventListener('dragleave', (ev) => {
        if (!hasDraggedFiles(ev)) return;
        dragDepth = Math.max(0, dragDepth - 1);
        if (dragDepth === 0) {
            document.getElementById('lumen-file-drop-overlay')?.classList.add('hidden');
        }
    });

    window.addEventListener('drop', (ev) => {
        if (!hasDraggedFiles(ev)) return;
        ev.preventDefault();
        dragDepth = 0;
        document.getElementById('lumen-file-drop-overlay')?.classList.add('hidden');
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;

        const file = ev.dataTransfer?.files?.[0];
        if (!file) return;
        const fName = String(file.name || '').toLowerCase();
        const fType = String(file.type || '').toLowerCase();

        // 1. Imagen -> adjuntar comprobante (abre modal + si estaba cerrado)
        if (fType.startsWith('image/') || /\.(?:jpg|jpeg|png|webp)$/i.test(fName)) {
            const txModalNode = document.getElementById('transaction-modal');
            if (txModalNode?.classList.contains('hidden')) {
                triggerDesktopNewTx();
            }
            setTimeout(() => {
                window.LumenReceipts?.attachFile?.(file);
            }, 65);
            return;
        }

        // 2. Archivo CSV -> previsualizador de importación (Modo Experto)
        if (fName.endsWith('.csv') || fType === 'text/csv') {
            if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('import_csv')) {
                window.showLumenToast?.('La importación masiva de CSV está disponible en Modo Experto', 'info');
                return;
            }
            dispatchFileToInput('import-csv-input', file);
            return;
        }

        // 3. Paquete compartido parcial (.lumen-pack)
        if (fName.endsWith('.lumen-pack')) {
            dispatchFileToInput('import-lumen-pack-input', file);
            return;
        }

        // 4. Respaldo cifrado (.lumen / .json) o paquete contador (.lumen-csv)
        if (fName.endsWith('.lumen-csv') && typeof window.decryptAccountantLumenCsvFile === 'function') {
            window.decryptAccountantLumenCsvFile(file);
            return;
        }
        if (fName.endsWith('.lumen') || fName.endsWith('.json')) {
            dispatchFileToInput('import-file-input', file);
            return;
        }

        window.showLumenToast?.('Formato no reconocido. Usa imágenes (JPG/PNG/WebP), .CSV o respaldos .lumen', 'warning');
    });

    window.addEventListener('lumen:vault-locked', () => {
        dragDepth = 0;
        document.getElementById('lumen-file-drop-overlay')?.classList.add('hidden');
    });

    syncDesktopPrimaryNavUI(activeMainTab);
})();

// --- ENRUTADOR GLOBAL ÚNICO (MODALES, MENÚ LATERAL, ACORDEONES Y PERFIL) ---
document.addEventListener('click', async (e) => {
    // 0. Despachador CSP-Safe para comandos data-lumen-cmd (reemplazo seguro de onclick sin eval)
    const safeCmdEl = e.target.closest('[data-lumen-cmd]');
    if (safeCmdEl && window.LumenSecurity?.dispatchSafeCommand) {
        window.LumenSecurity.dispatchSafeCommand(safeCmdEl, e);
        return;
    }

    // 0.1 Copiar y cerrar modal de Clave de Recuperacion
    const copyRecBtn = e.target.closest('#btn-copy-recovery-code');
    if (copyRecBtn && lastGeneratedRecoveryCode) {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(lastGeneratedRecoveryCode);
            } else {
                const textArea = document.createElement('textarea');
                textArea.value = lastGeneratedRecoveryCode;
                textArea.style.cssText = 'position:fixed;left:-999999px;';
                document.body.appendChild(textArea);
                textArea.select();
                document.execCommand('copy');
                textArea.remove();
            }
            copyRecBtn.textContent = 'Copiado';
            setTimeout(() => { copyRecBtn.textContent = 'Copiar'; }, 2000);
        } catch {
            copyRecBtn.textContent = 'Error';
            setTimeout(() => { copyRecBtn.textContent = 'Copiar'; }, 2000);
        }
        return;
    }
    if (e.target.closest('#btn-done-recovery-modal')) {
        lastGeneratedRecoveryCode = '';
        document.getElementById('recovery-success-modal')?.classList.add('hidden');
        const hasRealData = Array.isArray(financeData?.transactions) && financeData.transactions.some(t => !t.isDeleted) && !financeData.isDemoMode;
        if (hasRealData && typeof window.openBentoConfirmModal === 'function') {
            setTimeout(() => {
                window.openBentoConfirmModal({
                    title: 'Verifica tu copia de seguridad',
                    subtitle: 'Recomendación Local-First',
                    message: 'Acabas de actualizar la seguridad de tu bóveda. Te recomendamos exportar ahora un respaldo cifrado <b>.lumen</b> y guardar tu Clave de Recuperación fuera de este dispositivo.',
                    confirmText: 'Exportar respaldo (.lumen)',
                    cancelText: 'Más tarde',
                    danger: false,
                    onConfirm: () => {
                        window.runLumenEncryptedExport?.();
                    }
                });
            }, 260);
        }
        return;
    }

    // 0.2 Apertura de Lumi con sincronizacion dinamica del chip CDT (reemplaza script inline en index.html)
    if (e.target.closest('#btn-open-lumi')) {
        const chip = document.getElementById('lumen-cdt-dynamic-chip');
        const lbl = document.getElementById('lumen-cdt-dynamic-chip-label');
        if (chip && lbl && typeof getCDTPortfolioInsights === 'function') {
            const hasActive = getCDTPortfolioInsights().cantidadActivos > 0;
            const nextQ = hasActive ? '¿Cómo van los rendimientos de mis CDTs?' : '¿Qué diferencia hay entre un CDT y CDAT?';
            chip.setAttribute('data-q', nextQ);
            lbl.textContent = nextQ;
        }
        if (typeof window.openLumenAssistant === 'function') {
            window.openLumenAssistant();
        }
        return;
    }

    // 0.3 Acciones delegadas de Papelera, #Tags y Banner de Nomina
    const restoreTrashBtn = e.target.closest('[data-trash-restore]');
    if (restoreTrashBtn) {
        window.restoreTxFromTrash?.(restoreTrashBtn.getAttribute('data-trash-restore'));
        return;
    }
    const permDelTrashBtn = e.target.closest('[data-trash-perm-del]');
    if (permDelTrashBtn) {
        window.permanentlyDeleteTx?.(permDelTrashBtn.getAttribute('data-trash-perm-del'));
        return;
    }
    const filterTagBtn = e.target.closest('[data-filter-tag]');
    if (filterTagBtn) {
        window.filterByTxTag?.(filterTagBtn.getAttribute('data-filter-tag'), e);
        return;
    }
    if (e.target.closest('#dismiss-payroll-quincena-banner')) {
        localStorage.removeItem('lumenPayrollQuincenaAlert');
        document.getElementById('payroll-quincena-inapp-banner')?.remove();
        return;
    }

    // 1. Cierre unificado de modales (respeta sub-modales ya cerrados por su propio control)
    const closeBtnTarget = e.target.closest('.btn-close-modal');
    if (closeBtnTarget || e.target.id === 'universal-info-modal') {
        e.stopPropagation();
        const ownerModal = closeBtnTarget?.closest('.modal');
        if (ownerModal && ownerModal.classList.contains('hidden')) {
            return;
        }
        attemptCloseModals();
        return;
    }

    // 2. Abrir / Cerrar Menú Lateral
    if (e.target.closest('#open-drawer-btn')) {
        e.stopPropagation();
        openSideDrawer();
        return;
    }
    if (e.target.closest('#close-drawer-btn') || e.target.closest('#side-drawer-backdrop')) {
        e.stopPropagation();
        closeSideDrawer();
        return;
    }

    // 3. Acordeones del Menú Lateral (gestionado por handler táctil/clic directo arriba)
    if (e.target.closest('.drawer-accordion-trigger')) {
        return;
    }

    // 4. Ítems del Menú Lateral y Sub-ítems (incluye Ayuda y Legal)
    const drawerItem = e.target.closest('.drawer-item, .drawer-sub-item, #drawer-version-btn');
    if (drawerItem && !drawerItem.classList.contains('drawer-accordion-trigger')) {
        e.stopPropagation();
        const id = drawerItem.id;
        closeSideDrawer();

        if (id === 'drawer-accounts') { if (attemptCloseModals()) document.getElementById('accounts-modal')?.classList.remove('hidden'); }
        else if (id === 'drawer-cards') { if (attemptCloseModals()) { document.getElementById('cards-modal')?.classList.remove('hidden'); renderCardsBreakdown(currentBalances); } }
        else if (id === 'drawer-debts') { if (attemptCloseModals()) { document.getElementById('debts-modal')?.classList.remove('hidden'); let totalLoansDebt = 0; financeData.customAccounts.forEach(acc => { if (acc.category === 'debt' && currentBalances[acc.id] > 0) totalLoansDebt = round2(totalLoansDebt + currentBalances[acc.id]); }); renderDebtsBreakdown(currentBalances, totalLoansDebt); } }
        else if (id === 'drawer-receivables') { if (attemptCloseModals()) openReceivablesModal(); }
        else if (id === 'drawer-debt-planner') { if (attemptCloseModals()) { document.getElementById('debt-planner-modal')?.classList.remove('hidden'); renderDebtPlanner(); } }
        else if (id === 'drawer-pockets') { if (attemptCloseModals()) { openSavingsSection('pockets'); } }
        else if (id === 'drawer-savings-calc') { if (attemptCloseModals()) { openSavingsSection('simulator'); } }
        else if (id === 'drawer-card-advisor') { if (attemptCloseModals()) { openCardAdvisorModal(); } }
        else if (id === 'drawer-smart-purchase') { if (attemptCloseModals()) { openSmartPurchaseModal(); } }
        else if (id === 'drawer-credit-sim') { if (attemptCloseModals()) { openCreditSimulatorModal(); } }
        else if (id === 'drawer-credit-compare') { if (attemptCloseModals()) { openCreditCompareModal(); } }
        else if (id === 'drawer-month-recap') { if (attemptCloseModals()) { openMonthlyRecapModal(); } }
        else if (id === 'drawer-budget') { if (attemptCloseModals()) { window.switchMainTab('budget'); } }
        else if (id === 'drawer-expenses') { if (attemptCloseModals()) { document.getElementById('expenses-modal')?.classList.remove('hidden'); renderExpensesBreakdown(getMonthId(viewDate)); } }
        else if (id === 'drawer-subscriptions') { if (attemptCloseModals()) { document.getElementById('subscriptions-modal')?.classList.remove('hidden'); renderSubscriptionsView(); } }
        else if (id === 'drawer-trip-mode') { if (attemptCloseModals()) { document.getElementById('trip-mode-modal')?.classList.remove('hidden'); renderTripModeUI(); } }
        else if (id === 'drawer-salary') {
            if (attemptCloseModals()) {
                document.getElementById('profile-modal')?.classList.remove('hidden');
                document.getElementById('profile-main-view')?.classList.add('hidden');
                ['profile-dian-radar-view', 'profile-tax-params-view', 'profile-theme-view', 'profile-widgets-view', 'profile-lumi-view', 'profile-currency-view', 'profile-notifications-view', 'profile-backup-view', 'profile-security-view'].forEach(x => document.getElementById(x)?.classList.add('hidden'));
                document.getElementById('profile-salary-view')?.classList.remove('hidden');
                if (typeof renderSalaryUI === 'function') renderSalaryUI(true);
            }
        }
        else if (id === 'drawer-trash' || id === 'drawer-trash-btn') {
            if (attemptCloseModals()) {
                const trashModal = document.getElementById('trash-modal');
                if (trashModal) {
                    document.body.appendChild(trashModal);
                    trashModal.classList.remove('hidden');
                    if (typeof renderTrashModal === 'function') renderTrashModal();
                }
            }
        }
        else if (id === 'drawer-health') { if (attemptCloseModals()) document.getElementById('widget-financial-health')?.click(); }
        else if (id === 'drawer-analytics') { if (attemptCloseModals()) { document.getElementById('analytics-modal')?.classList.remove('hidden'); } }
        else if (id === 'drawer-annual') { if (attemptCloseModals()) { document.getElementById('annual-control-modal')?.classList.remove('hidden'); annualViewYear = viewDate.getFullYear(); renderAnnualControlTable(); } }
        else if (id === 'drawer-assets') { if (attemptCloseModals()) { document.getElementById('assets-modal')?.classList.remove('hidden'); renderAssetsBreakdown(); } }
        else if (id === 'drawer-dian-radar') {
            if (attemptCloseModals()) {
                hasUnsavedChanges = false;
                document.getElementById('profile-modal')?.classList.remove('hidden');
                document.getElementById('profile-main-view')?.classList.add('hidden');
                document.querySelectorAll('#profile-modal .profile-body').forEach(v => v.classList.add('hidden'));
                document.getElementById('profile-dian-radar-view')?.classList.remove('hidden');
                window.setDianEditorialPane?.('renta', true);
                renderTaxParamsUI();
                window.syncProfileDynamicHeader?.();
            }
        }
        else if (id === 'drawer-tax') {
            if (attemptCloseModals()) {
                hasUnsavedChanges = false;
                document.getElementById('profile-modal')?.classList.remove('hidden');
                document.getElementById('profile-main-view')?.classList.add('hidden');
                document.querySelectorAll('#profile-modal .profile-body').forEach(v => v.classList.add('hidden'));
                document.getElementById('profile-tax-params-view')?.classList.remove('hidden');
                window.setTaxParamsEditorialPane?.('base', true);
                renderTaxParamsUI();
                window.syncProfileDynamicHeader?.();
            }
        }
        else if (id === 'drawer-backup') {
            if (attemptCloseModals()) {
                document.getElementById('profile-modal')?.classList.remove('hidden');
                document.getElementById('profile-main-view')?.classList.add('hidden');
                document.querySelectorAll('#profile-modal .profile-body').forEach(v => v.classList.add('hidden'));
                document.getElementById('profile-backup-view')?.classList.remove('hidden');
            }
        }
        else if (id === 'drawer-version-btn' || id === 'drawer-help-about') { if (attemptCloseModals()) window.openUniversalInfoModal?.('about'); }
        else if (id === 'drawer-help-faq') { if (attemptCloseModals()) window.openUniversalInfoModal?.('faq'); }
        else if (id === 'drawer-help-terms') { if (attemptCloseModals()) window.openUniversalInfoModal?.('terms'); }
        else if (id === 'drawer-help-privacy') { if (attemptCloseModals()) window.openUniversalInfoModal?.('privacy'); }
        else if (id === 'drawer-system-storage') { if (attemptCloseModals()) window.openUniversalInfoModal?.('storage'); }
        else if (id === 'drawer-report-bug') { if (attemptCloseModals()) window.openUniversalInfoModal?.('bug'); }
        else if (id === 'drawer-share-app') {
            const demoUrl = 'https://funcionif.github.io/lumen-demo/';
            const shareTitle = 'Lumen • Función IF';
            const shareText = [
                'Gestiona tus finanzas personales, tarjetas, nómina y 4x1000 de forma 100% privada con *Lumen • Función IF* (sin conectar claves bancarias).',
                '',
                'Prueba aquí la demo interactiva sin registro:',
                demoUrl
            ].join('\n');

            const capShare = window.Capacitor?.Plugins?.Share;
            if (window.Capacitor?.isNativePlatform?.() && capShare && typeof capShare.share === 'function') {
                try {
                    await capShare.share({
                        title: shareTitle,
                        text: shareText,
                        dialogTitle: 'Compartir Lumen'
                    });
                    return;
                } catch (err) {
                    if (err && /cancel|abort/i.test(String(err.message || err.name || ''))) return;
                }
            }

            if (typeof navigator.share === 'function') {
                try {
                    await navigator.share({ title: shareTitle, text: shareText });
                    return;
                } catch (err) {
                    if (err && err.name === 'AbortError') return;
                }
            }

            try {
                if (navigator.clipboard && window.isSecureContext) {
                    await navigator.clipboard.writeText(shareText);
                } else {
                    const tmp = document.createElement('textarea');
                    tmp.value = shareText;
                    tmp.style.cssText = 'position:fixed;opacity:0;';
                    document.body.appendChild(tmp);
                    tmp.select();
                    document.execCommand('copy');
                    document.body.removeChild(tmp);
                }
                alert('Enlace de la demo interactiva copiado al portapapeles.');
            } catch (err) {
                const escP = window.escapeHtml || ((s) => String(s ?? ''));
                if (typeof window.openBentoConfirmModal === 'function') {
                    window.openBentoConfirmModal({
                        title: 'Compartir Lumen',
                        subtitle: 'Copiado manual',
                        message: `<p style="margin:0 0 8px 0; font-size:0.75rem; color:var(--text-muted);">Mantén pulsado el recuadro para copiar el mensaje:</p><textarea readonly rows="5" style="width:100%; border-radius:12px; border:1px solid var(--border-color); background:var(--card-bg); color:var(--text-main); padding:10px; font-size:max(16px, 0.875rem); resize:none;">${escP(shareText)}</textarea>`,
                        confirmText: 'Listo',
                        cancelText: '',
                        danger: false
                    });
                } else {
                    alert(shareText);
                }
            }
        }

        return;
    }

    // 4.5 Copiado de diagnóstico técnico (#btn-copy-bug-diag) gestionado exclusivamente por info.js

    // 5. Navegación Dock Inferior, Perfil y Footers de Versión
    const navBtn = e.target.closest('.nav-item, #profile-trigger-btn, #profile-hero-edit-hint, #menu-rate-app-btn, .profile-menu-btn, #shortcut-to-tax-params-btn, #shortcut-dian-to-tax-params-btn, #shortcut-tax-to-dian-radar-btn, #home-version-btn, #profile-version-btn, [id^="back-from-"]');
    if (navBtn) {
        const id = navBtn.id;
        if (id === 'nav-home') {
            if (!isAnyModalOpen()) {
                if (activeMainTab !== 'home') window.switchMainTab('home');
                else window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (attemptCloseModals()) {
                window.switchMainTab('home');
            }
        }
        else if (id === 'nav-movements') {
            if (!isAnyModalOpen()) {
                if (activeMainTab !== 'movements') window.switchMainTab('movements');
                else window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (attemptCloseModals()) {
                window.switchMainTab('movements');
            }
        }
        else if (id === 'nav-budget') {
            if (!isAnyModalOpen()) {
                if (activeMainTab !== 'budget') window.switchMainTab('budget');
                else window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (attemptCloseModals()) {
                window.switchMainTab('budget');
            }
        }
        else if (id === 'home-version-btn' || id === 'profile-version-btn') { window.openUniversalInfoModal?.('about'); }
        else if (id === 'profile-hero-edit-hint') {
        window.openProfileAccountView?.();
        requestAnimationFrame(() => {
            document.getElementById('profile-display-name-input')?.focus();
        });
    }
    else if (id === 'profile-trigger-btn') { if (attemptCloseModals()) { document.getElementById('profile-modal')?.classList.remove('hidden'); document.getElementById('profile-main-view')?.classList.remove('hidden'); ['profile-account-view', 'profile-accounts-budget-view', 'profile-lumi-view', 'profile-salary-view', 'profile-dian-radar-view', 'profile-tax-params-view', 'profile-calc-options-view', 'profile-theme-view', 'profile-widgets-view', 'profile-currency-view', 'profile-notifications-view', 'profile-backup-view', 'profile-security-view'].forEach(x => document.getElementById(x)?.classList.add('hidden')); window.LumenCalc?.syncProfileMenuSubtitle?.();
    window.LumenViewPerfil?.syncAccountsBudgetUI?.(); window.syncProfileMenuMeta?.(); } }
        else if (id === 'menu-salary-btn') { document.getElementById('profile-main-view')?.classList.add('hidden'); document.getElementById('profile-salary-view')?.classList.remove('hidden'); renderSalaryUI(true); }
        else if (id === 'menu-dian-radar-btn' || id === 'shortcut-tax-to-dian-radar-btn') {
            hasUnsavedChanges = false;
            document.getElementById('profile-main-view')?.classList.add('hidden');
            document.querySelectorAll('#profile-modal .profile-body').forEach(v => v.classList.add('hidden'));
            document.getElementById('profile-dian-radar-view')?.classList.remove('hidden');
            window.setDianEditorialPane?.('renta', true);
            renderTaxParamsUI();
            window.syncProfileDynamicHeader?.();
        }
        else if (id === 'menu-tax-params-btn' || id === 'shortcut-to-tax-params-btn' || id === 'shortcut-dian-to-tax-params-btn') {
            hasUnsavedChanges = false;
            document.getElementById('profile-main-view')?.classList.add('hidden');
            document.querySelectorAll('#profile-modal .profile-body').forEach(v => v.classList.add('hidden'));
            document.getElementById('profile-tax-params-view')?.classList.remove('hidden');
            window.setTaxParamsEditorialPane?.('base', true);
            renderTaxParamsUI();
            window.syncProfileDynamicHeader?.();
        }
        else if (id === 'menu-accounts-budget-btn') { window.openProfileAccountsBudgetView?.(); }
        else if (id === 'menu-lumi-btn') { window.openProfileLumiView?.(); }
        else if (id === 'menu-calc-options-btn') { document.getElementById('profile-main-view')?.classList.add('hidden'); document.getElementById('profile-calc-options-view')?.classList.remove('hidden'); window.LumenCalc?.renderCalcOptionsUI?.(); }
        else if (id === 'menu-theme-btn') { document.getElementById('profile-main-view')?.classList.add('hidden'); document.getElementById('profile-theme-view')?.classList.remove('hidden'); const sndEl = document.getElementById('pref-tx-sound-enabled'); if (sndEl) sndEl.checked = financeData.preferences?.txSoundEnabled !== false; }
        else if (id === 'menu-currency-btn') { document.getElementById('profile-main-view')?.classList.add('hidden'); document.getElementById('profile-currency-view')?.classList.remove('hidden'); syncCurrencyPrefs(); }
        else if (id === 'menu-notifications-btn') { 
            document.getElementById('profile-main-view')?.classList.add('hidden'); 
            document.getElementById('profile-notifications-view')?.classList.remove('hidden'); 
            const prefs = getNotificationPrefs(); 
            if (document.getElementById('notif-push-enabled')) document.getElementById('notif-push-enabled').checked = prefs.pushEnabled !== false;
            if (document.getElementById('pref-tx-sound-enabled')) document.getElementById('pref-tx-sound-enabled').checked = financeData.preferences?.txSoundEnabled !== false;
            if (document.getElementById('notif-fire-time')) document.getElementById('notif-fire-time').value = prefs.fireTime || '08:00';
            document.getElementById('notif-days-before').value = prefs.daysBefore; 
            document.getElementById('notif-budget-pct').value = prefs.budgetPct; 
            document.getElementById('notif-pending-enabled').checked = !!prefs.pendingEnabled;
            if (document.getElementById('notif-daily-enabled')) document.getElementById('notif-daily-enabled').checked = !!prefs.dailyReminderEnabled;
            if (document.getElementById('notif-daily-time')) document.getElementById('notif-daily-time').value = prefs.dailyReminderTime || '19:30';
            if (document.getElementById('notif-overdue-enabled')) document.getElementById('notif-overdue-enabled').checked = prefs.overdueEnabled !== false;
            if (document.getElementById('notif-cc-payment-enabled')) document.getElementById('notif-cc-payment-enabled').checked = prefs.ccPaymentReminder !== false;
            if (document.getElementById('notif-cc-cutoff-enabled')) document.getElementById('notif-cc-cutoff-enabled').checked = !!prefs.ccCutoffReminder;
            if (typeof window.syncNotifLockPrivacyUI === 'function') window.syncNotifLockPrivacyUI(prefs.lockScreenPrivacy || 'private');
            if (typeof window.syncDailyReminderTimeUI === 'function') window.syncDailyReminderTimeUI(); 
            const activeDays = new Set(Array.isArray(prefs.reminderOffsets) ? prefs.reminderOffsets.map(Number) : [prefs.daysBefore || 5, 1, 0]);
            document.querySelectorAll('#notif-multi-days-chips [data-nday]').forEach(chip => {
                chip.classList.toggle('active', activeDays.has(Number(chip.getAttribute('data-nday'))));
            });
            if(document.getElementById('pref-show-projections')) document.getElementById('pref-show-projections').checked = financeData.preferences?.showProjections !== false;
            if(document.getElementById('pref-remember-account')) document.getElementById('pref-remember-account').checked = financeData.preferences?.rememberAccount !== false;
            if(document.getElementById('pref-remember-category')) document.getElementById('pref-remember-category').checked = financeData.preferences?.rememberCategory !== false;
            syncDismissedAlertsButton(); 
        }
        else if (id === 'menu-backup-btn') { document.getElementById('profile-main-view')?.classList.add('hidden'); document.getElementById('profile-backup-view')?.classList.remove('hidden'); }
        else if (id === 'menu-security-btn') { document.getElementById('profile-main-view')?.classList.add('hidden'); document.getElementById('profile-security-view')?.classList.remove('hidden'); syncUserUI(); }
        else if (id === 'menu-rate-app-btn') { window.openRateLumenModal?.(); }
        else if (id.startsWith('back-from-')) { hasUnsavedChanges = false; document.querySelectorAll('#profile-modal .profile-body').forEach(v => v.classList.add('hidden')); document.getElementById('profile-main-view')?.classList.remove('hidden'); window.syncProfileDynamicHeader?.(); window.syncProfileMenuMeta?.(); }
        return;
    }

});

// Sincronizar indicadores contextuales en vivo en el menú editorial de Mi Perfil
window.syncProfileMenuMeta = () => {
    if (window.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined') return;

    // 1. Salario y Proyecciones
    const salSub = document.getElementById('menu-salary-sub');
    if (salSub) {
        try {
            const sal = JSON.parse(localStorage.getItem('myFinancesSalary') || 'null');
            if (sal && Number(sal.basicSalary) > 0) {
                const freqTxt = sal.frequency === 'biweekly' ? 'Quincenal' : 'Mensual';
                const contractTxt = sal.isIntegral ? 'Integral' : 'Ordinario';
                salSub.textContent = `${freqTxt} · ${contractTxt} · Prestaciones y Retefuente`;
            } else {
                salSub.textContent = 'Nómina, FSP, Retefuente y liquidación';
            }
        } catch (_) {}
    }

    // 2. Parámetros Legales (UVT)
    const taxParams = typeof getTaxParams === 'function' ? getTaxParams() : null;
    const taxBadge = document.getElementById('menu-tax-uvt-badge');
    const taxSub = document.getElementById('menu-tax-params-sub');
    if (taxParams) {
        const yr = taxParams.year || new Date().getFullYear();
        if (taxBadge) taxBadge.textContent = `UVT ${yr}`;
        if (taxSub && taxParams.uvt) {
            taxSub.textContent = `UVT $\u00A0${Math.round(taxParams.uvt).toLocaleString('es-CO')} · SMMLV y SFC`;
        }
        const dianBadge = document.getElementById('menu-dian-status-badge');
        const dianSub = document.getElementById('menu-dian-radar-sub');
        if (dianBadge && typeof checkRentaDeclaration === 'function') {
            try {
                const rentaSt = checkRentaDeclaration(yr);
                dianBadge.textContent = rentaSt.mustDeclare ? `Topes ${yr}` : `Exento ${yr}`;
                dianBadge.classList.toggle('is-good', !rentaSt.mustDeclare);
                dianBadge.classList.toggle('is-accent', !!rentaSt.mustDeclare);
                if (dianSub) {
                    dianSub.textContent = `Renta ${yr}, Cédula General y Paquete Contador`;
                }
            } catch (_) {}
        }
    }

    // 3. Opciones de Cálculo
    window.LumenCalc?.syncProfileMenuSubtitle?.();
    window.LumenViewPerfil?.syncAccountsBudgetUI?.();

    // 4. Formato de Moneda
    const currSub = document.getElementById('menu-currency-sub');
    if (currSub) {
        const prefs = financeData.preferences || {};
        const dec = prefs.decimals !== undefined ? prefs.decimals : 2;
        const decTxt = dec === 0 ? 'Sin decimales' : `${dec} decimales`;
        const compTxt = financeData.useCompactNumbers ? 'Abreviado (k, M)' : 'Cifras completas';
        currSub.textContent = `COP · ${decTxt} · ${compTxt}`;
    }

    // 5. Personalización Visual
    const themeSub = document.getElementById('menu-theme-sub');
    if (themeSub) {
        const modeMap = { auto: 'Automático', light: 'Claro', dark: 'Oscuro', black: 'AMOLED' };
        const curMode = localStorage.getItem('myFinancesColorMode') || 'auto';
        themeSub.textContent = `Tema ${modeMap[curMode] || 'Automático'} · Colores, animaciones y sonido`;
    }

    // 6. Widgets de Resumen (etiqueta compacta 20/20 junto al chevron)
    const widBtn = document.getElementById('menu-widgets-btn');
    const widSub = document.getElementById('menu-widgets-sub-count');
    if (widBtn && widSub) {
        const m = (widSub.textContent || '').match(/(\d+)\s+de\s+(\d+)/i);
        if (m) {
            let endWrap = widBtn.querySelector('.profile-row-end');
            const arrow = widBtn.querySelector('.profile-menu-arrow');
            if (!endWrap && arrow) {
                endWrap = document.createElement('div');
                endWrap.className = 'profile-row-end';
                const pill = document.createElement('span');
                pill.id = 'menu-widgets-pill';
                pill.className = 'profile-row-pill is-good';
                endWrap.appendChild(pill);
                arrow.parentNode.insertBefore(endWrap, arrow);
                endWrap.appendChild(arrow);
            }
            const pillEl = document.getElementById('menu-widgets-pill');
            if (pillEl) pillEl.textContent = `${m[1]}/${m[2]}`;
            widSub.textContent = 'Vista previa y orden en inicio';
        }
    }

    // 7. Alertas y Calendario
    const notifSub = document.getElementById('menu-notifications-sub');
    if (notifSub) {
        const startDay = typeof getMonthStartDay === 'function' ? getMonthStartDay() : 1;
        const nPrefs = typeof getNotificationPrefs === 'function' ? getNotificationPrefs() : { pushEnabled: true };
        const pushTxt = nPrefs.pushEnabled !== false
            ? (nPrefs.dailyReminderEnabled ? `Activas · Diario ${nPrefs.dailyReminderTime || '19:30'}` : 'Avisos activos')
            : 'Avisos silenciados';
        notifSub.textContent = `Ciclo día ${startDay} · ${pushTxt}`;
    }

    // 8. Respaldo e Importación
    const backSub = document.getElementById('menu-backup-sub');
    if (backSub) {
        const lastTs = Number(financeData.lastBackupDate) || 0;
        if (lastTs > 0) {
            const diffDays = Math.floor((Date.now() - lastTs) / 86400000);
            const whenTxt = diffDays <= 0 ? 'hoy' : (diffDays === 1 ? 'hace 1 día' : `hace ${diffDays} días`);
            backSub.textContent = `Última copia: ${whenTxt} · .lumen, JSON o CSV`;
        } else {
            backSub.textContent = 'Respaldo cifrado (.lumen), JSON o CSV';
        }
    }

    // 9. Seguridad y PIN
    const secBadge = document.getElementById('menu-security-badge');
    const secSub = document.getElementById('menu-security-sub');
    const pinOn = Boolean(typeof authData !== 'undefined' && authData?.pinEnabled);
    const vaultOn = Boolean(pinOn && localStorage.getItem('lumen_vault_v1'));

    if (secBadge) {
        secBadge.textContent = pinOn ? 'Activa' : 'Sin PIN';
        secBadge.classList.toggle('is-good', pinOn);
    }
    if (secSub) {
        secSub.textContent = vaultOn
            ? 'Bóveda cifrada activa y bloqueo local'
            : (pinOn ? 'Bloqueo con PIN activo' : 'Bloqueo de Lumen y gestión de clave');
    }
};

// Cabecera dinámica única + sincronización automática en todas las subvistas de Perfil
(() => {
    const profModal = document.getElementById('profile-modal');
    const mainView = document.getElementById('profile-main-view');
    if (!profModal || !mainView || mainView.dataset.metaSyncObs) return;
    mainView.dataset.metaSyncObs = '1';

    const SUBVIEW_META = Object.freeze({
        'profile-salary-view': {
            title: 'Nómina y Prestaciones',
            actionLabel: 'Topes y UVT',
            actionSelector: '#shortcut-to-tax-params-btn'
        },
        'profile-dian-radar-view': {
            title: 'Radar DIAN y Contador',
            actionLabel: 'UVT y SFC',
            actionSelector: '#shortcut-dian-to-tax-params-btn'
        },
        'profile-tax-params-view': {
            title: 'Parámetros Legales',
            actionLabel: 'Valores base',
            actionSelector: '#btn-reset-tax-params-2026, [id^="btn-reset-tax"]'
        },
        'profile-calc-options-view': {
            title: 'Opciones de Cálculo'
        },
        'profile-account-view': {
            title: 'Mi Perfil'
        },
        'profile-theme-view': {
            title: 'Personalización Visual',
            actionLabel: 'Restaurar',
            actionSelector: '[data-lumen-cmd="resetHarmonyStudio"]'
        },
        'profile-widgets-view': {
            title: 'Widgets de Resumen',
            actionLabel: 'Por defecto',
            actionSelector: '#btn-profile-widgets-reset'
        },
        'profile-lumi-view': {
            title: 'Copiloto Lumi',
            actionLabel: 'Restaurar',
            actionSelector: '#btn-reset-lumi-prefs'
        },
        'profile-currency-view': {
            title: 'Moneda y Divisas'
        },
        'profile-notifications-view': {
            title: 'Alertas y Calendario'
        },
        'profile-backup-view': {
            title: 'Copia de Seguridad'
        },
        'profile-security-view': {
            title: 'Seguridad y PIN'
        }
    });

    let activeActionTargetEl = null;

    const markLegacyHeaderChrome = (viewEl) => {
        if (!viewEl || viewEl.dataset.peChromeCleaned === '1') return;
        viewEl.dataset.peChromeCleaned = '1';

        const backBtn = viewEl.querySelector('[id^="back-from-"]');
        const backRow = backBtn && backBtn.parentElement && backBtn.parentElement !== viewEl
            ? backBtn.parentElement
            : backBtn;

        if (backRow) {
            backRow.classList.add('pe-legacy-hidden');
            const nextEl = backRow.nextElementSibling;
            if (nextEl) {
                if (nextEl.tagName === 'H3') {
                    nextEl.classList.add('pe-legacy-hidden');
                } else {
                    const innerH3 = nextEl.querySelector(':scope > h3');
                    if (innerH3 && !nextEl.querySelector('input, select, textarea, button')) {
                        if (viewEl.id === 'profile-salary-view') {
                            nextEl.classList.add('pe-legacy-hidden');
                        } else {
                            innerH3.classList.add('pe-legacy-hidden');
                        }
                    }
                }
            }
        }
    };

    const syncProfileDynamicHeader = () => {
        const titleEl = document.getElementById('profile-sheet-title');
        const backBtn = document.getElementById('profile-header-back-btn');
        const actionBtn = document.getElementById('profile-header-action-btn');
        if (!titleEl || !backBtn || !actionBtn) return;

        const isMainVisible = !mainView.classList.contains('hidden');
        const activeSub = isMainVisible
            ? null
            : Array.from(profModal.querySelectorAll('.profile-body')).find((el) => !el.classList.contains('hidden'));

        if (!activeSub) {
            titleEl.textContent = 'Perfil y Configuración';
            backBtn.classList.add('hidden');
            actionBtn.classList.add('hidden');
            activeActionTargetEl = null;
            profModal.removeAttribute('data-active-subview');
            return;
        }

        markLegacyHeaderChrome(activeSub);
        const meta = activeSub.id === 'profile-accounts-budget-view' ? { title: 'Cuentas y Presupuesto' } : SUBVIEW_META[activeSub.id] || { title: 'Configuración' };
        titleEl.textContent = meta.title;
        backBtn.classList.remove('hidden');
        profModal.setAttribute('data-active-subview', activeSub.id);
    window.syncProfileEditorialHeroes?.(); /* r25 */

        const targetAct = meta.actionSelector ? activeSub.querySelector(meta.actionSelector) : null;
        if (meta.actionLabel && targetAct) {
            activeActionTargetEl = targetAct;
            actionBtn.textContent = meta.actionLabel;
            actionBtn.classList.remove('hidden');
        } else {
            activeActionTargetEl = null;
            actionBtn.classList.add('hidden');
        }
    };

    window.syncProfileDynamicHeader = syncProfileDynamicHeader;

    window.syncProfileEditorialHeroes = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined') return;

        // 1. Hero Moneda y Divisas
        const usdEl = document.getElementById('curr-hero-usd');
        const eurEl = document.getElementById('curr-hero-eur');
        const baseEl = document.getElementById('curr-hero-base');
        if (usdEl || eurEl || baseEl) {
            const usdInputVal = parseFloat(String(document.getElementById('rate-usd-input')?.value || '').replace(/\./g, '').replace(',', '.'));
            const eurInputVal = parseFloat(String(document.getElementById('rate-eur-input')?.value || '').replace(/\./g, '').replace(',', '.'));
            const usdVal = Number.isFinite(usdInputVal) && usdInputVal > 0 ? usdInputVal : (Number(financeData.exchangeRates?.USD) || 0);
            const eurVal = Number.isFinite(eurInputVal) && eurInputVal > 0 ? eurInputVal : (Number(financeData.exchangeRates?.EUR) || 0);
            if (baseEl) baseEl.textContent = 'COP';
            if (usdEl) usdEl.textContent = usdVal > 0 ? `$ ${Math.round(usdVal).toLocaleString('es-CO')}` : 'Sin fijar';
            if (eurEl) eurEl.textContent = eurVal > 0 ? `$ ${Math.round(eurVal).toLocaleString('es-CO')}` : 'Sin fijar';
        }

        // 2. Hero Alertas y Calendario
        const cycEl = document.getElementById('notif-hero-cycle');
        const stEl  = document.getElementById('notif-hero-status');
        const budEl = document.getElementById('notif-hero-budget');
        if (cycEl || stEl || budEl) {
            const startDay = typeof getMonthStartDay === 'function' ? getMonthStartDay() : (financeData.preferences?.monthStartDay || 1);
            const nPrefs = typeof getNotificationPrefs === 'function' ? getNotificationPrefs() : { pushEnabled: true, budgetPct: 85 };
            if (cycEl) cycEl.textContent = `Día ${startDay}`;
            if (stEl)  stEl.textContent  = nPrefs.pushEnabled !== false ? 'Activas' : 'Silencio';
            if (budEl) budEl.textContent = `${Number(nPrefs.budgetPct) || 85}%`;
        }

        // 3. Hero Copia de Seguridad
        const lastEl = document.getElementById('backup-hero-last');
        const cntEl  = document.getElementById('backup-hero-count');
        if (lastEl || cntEl) {
            const lastTs = Number(financeData.lastBackupDate) || 0;
            let whenTxt = 'Sin copia';
            if (lastTs > 0) {
                const d = Math.floor((Date.now() - lastTs) / 86400000);
                whenTxt = d <= 0 ? 'Hoy' : (d === 1 ? 'Ayer' : `Hace ${d}d`);
            }
            const activeCount = Array.isArray(financeData.transactions)
                ? financeData.transactions.filter(t => t && !t.isDeleted).length
                : 0;
            if (lastEl) lastEl.textContent = whenTxt;
            if (cntEl)  cntEl.textContent  = `${activeCount} mov.`;
        }

        // 4. Reubicar "Estadísticas de uso anónimas" (cualquier clase/wrapper) en fila plana arriba de Zona de Peligro
        const secView = document.getElementById('profile-security-view');
        const privSec = document.getElementById('security-privacy-section');
        const privSlot = document.getElementById('security-privacy-slot');
        if (secView && privSec && privSlot) {
            const checks = Array.from(secView.querySelectorAll('input[type="checkbox"]'));
            let foundRow = null;
            for (const chk of checks) {
                let node = chk.parentElement;
                while (node && node !== secView) {
                    const txt = node.textContent || '';
                    if (/estad[ií]sticas\s+de\s+uso\s+an[oó]nimas/i.test(txt) && txt.length < 280) {
                        foundRow = node;
                        break;
                    }
                    node = node.parentElement;
                }
                if (foundRow) break;
            }
            if (foundRow) {
                if (foundRow.parentElement !== privSlot) {
                    foundRow.classList.add('pe-flat-row');
                    foundRow.removeAttribute('style');
                    privSlot.appendChild(foundRow);
                }
                privSec.classList.remove('hidden');
            }
            if (!secView.dataset.telRelocObs) {
                secView.dataset.telRelocObs = '1';
                new MutationObserver(() => {
                    if (privSlot.children.length === 0) {
                        setTimeout(() => window.syncProfileEditorialHeroes?.(), 30);
                    }
                }).observe(secView, { childList: true, subtree: true });
            }
        }
    };

    // Ejecutar sincronizacion al abrir subvistas y al modificar tasas/notificaciones
    document.addEventListener('click', (ev) => {
        if (ev.target?.closest?.('#menu-currency-btn, #menu-notifications-btn, #menu-backup-btn, #menu-security-btn, #drawer-backup')) {
            setTimeout(() => window.syncProfileEditorialHeroes?.(), 40);
        }
    });
    ['rate-usd-input', 'rate-eur-input', 'pref-month-start-day', 'notif-push-enabled', 'notif-budget-pct'].forEach((id) => {
        const el = document.getElementById(id);
        el?.addEventListener('input', () => window.syncProfileEditorialHeroes?.());
        el?.addEventListener('change', () => window.syncProfileEditorialHeroes?.());
    });

    document.getElementById('profile-header-back-btn')?.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const activeSub = Array.from(profModal.querySelectorAll('.profile-body')).find((el) => !el.classList.contains('hidden'));
        const nativeBack = activeSub?.querySelector('[id^="back-from-"]');
        if (nativeBack) {
            nativeBack.click();
            return;
        }
        profModal.querySelectorAll('.profile-body').forEach((v) => v.classList.add('hidden'));
        mainView.classList.remove('hidden');
        syncProfileDynamicHeader();
        window.syncProfileMenuMeta?.();
    });

    document.getElementById('profile-header-action-btn')?.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (activeActionTargetEl && typeof activeActionTargetEl.click === 'function') {
            activeActionTargetEl.click();
        }
    });

    const observedViews = new WeakSet();
    const classObs = new MutationObserver(() => {
        requestAnimationFrame(() => {
            syncProfileDynamicHeader();
            if (!mainView.classList.contains('hidden')) {
                window.syncProfileMenuMeta?.();
            }
        });
    });

    const attachViewObserver = (el) => {
        if (!el || observedViews.has(el)) return;
        observedViews.add(el);
        classObs.observe(el, { attributes: true, attributeFilter: ['class'] });
    };

    attachViewObserver(mainView);
    profModal.querySelectorAll('.profile-body').forEach(attachViewObserver);

    const modalContent = profModal.querySelector('.modal-content');
    if (modalContent) {
        new MutationObserver((mutations) => {
            mutations.forEach((m) => {
                m.addedNodes.forEach((node) => {
                    if (node.nodeType === 1 && node.classList?.contains('profile-body')) {
                        attachViewObserver(node);
                    }
                });
            });
            syncProfileDynamicHeader();
        }).observe(modalContent, { childList: true });
    }

    syncProfileDynamicHeader();

    // Selector editorial de 2 pestañas en Nómina y Prestaciones (Mi Desprendible · Configurar)
    const dianViewEl = document.getElementById('profile-dian-radar-view');
    const dianSwEl = document.getElementById('dian-editorial-switcher');
    if (dianViewEl && dianSwEl && !dianSwEl.dataset.bound) {
        dianSwEl.dataset.bound = '1';
        const setDianPane = (paneName, scrollTop = false) => {
            const target = (paneName === 'compare' || paneName === 'accountant') ? paneName : 'renta';
            dianViewEl.setAttribute('data-dian-pane', target);
            dianSwEl.querySelectorAll('[data-dian-pane]').forEach((btn) => {
                const isAct = btn.getAttribute('data-dian-pane') === target;
                btn.classList.toggle('active', isAct);
                btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
            });
            if (target === 'accountant') window.injectAccountantPackageCard?.();
            if (scrollTop) dianViewEl.scrollTop = 0;
        };
        window.setDianEditorialPane = setDianPane;
        dianSwEl.addEventListener('click', (ev) => {
            const btn = ev.target.closest('[data-dian-pane]');
            if (!btn) return;
            setDianPane(btn.getAttribute('data-dian-pane'), true);
        });
    }

    const taxViewEl = document.getElementById('profile-tax-params-view');
    const taxSwEl = document.getElementById('tax-params-editorial-switcher');
    if (taxViewEl && taxSwEl && !taxSwEl.dataset.bound) {
        taxSwEl.dataset.bound = '1';
        const setTaxPane = (paneName, scrollTop = false) => {
            const target = (paneName === 'sfc' || paneName === 'caps') ? paneName : 'base';
            taxViewEl.setAttribute('data-tax-pane', target);
            taxSwEl.querySelectorAll('[data-tax-pane]').forEach((btn) => {
                const isAct = btn.getAttribute('data-tax-pane') === target;
                btn.classList.toggle('active', isAct);
                btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
            });
            if (scrollTop) taxViewEl.scrollTop = 0;
        };
        window.setTaxParamsEditorialPane = setTaxPane;
        taxSwEl.addEventListener('click', (ev) => {
            const btn = ev.target.closest('[data-tax-pane]');
            if (!btn) return;
            setTaxPane(btn.getAttribute('data-tax-pane'), true);
        });
    }

    const salaryView = document.getElementById('profile-salary-view');
    const salaryForm = document.getElementById('salary-config-form');
    if (salaryView && salaryForm && !document.getElementById('salary-editorial-switcher')) {
        const stickyWrap = document.createElement('div');
        stickyWrap.className = 'pe-salary-sticky-bar';

        const switcher = document.createElement('div');
        switcher.id = 'salary-editorial-switcher';
        switcher.className = 'segmented-control pe-salary-switcher';
        switcher.setAttribute('role', 'tablist');
        switcher.setAttribute('aria-label', 'Vista de nómina');
        switcher.innerHTML = `
            <button type="button" class="segmented-btn active" role="tab" data-sal-pane="summary" aria-selected="true">Mi Desprendible</button>
            <button type="button" class="segmented-btn" role="tab" data-sal-pane="config" aria-selected="false">Configurar</button>
        `;
        stickyWrap.appendChild(switcher);
        salaryForm.insertAdjacentElement('beforebegin', stickyWrap);

        // Corregir espacio faltante en etiquetas estáticas ("Art.387" -> "Art. 387")
        salaryView.querySelectorAll('span, small, strong, label').forEach((el) => {
            if (el.children.length === 0 && /Art\.387/i.test(el.textContent || '')) {
                el.textContent = el.textContent.replace(/Art\.387/gi, 'Art. 387');
            }
        });

        const setSalaryPane = (paneName, scrollTop = false) => {
            const target = paneName === 'config' ? 'config' : 'summary';
            salaryView.setAttribute('data-salary-pane', target);
            switcher.querySelectorAll('[data-sal-pane]').forEach((btn) => {
                const isAct = btn.getAttribute('data-sal-pane') === target;
                btn.classList.toggle('active', isAct);
                btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
            });
            if (scrollTop) salaryView.scrollTop = 0;
        };
        window.setSalaryEditorialPane = setSalaryPane;

        const resolveDefaultSalaryPane = () => {
            try {
                const raw = JSON.parse(localStorage.getItem('myFinancesSalary') || 'null');
                return raw && Number(raw.basicSalary) > 0 ? 'summary' : 'config';
            } catch (_) {
                return 'config';
            }
        };

        switcher.addEventListener('click', (ev) => {
            const btn = ev.target.closest('[data-sal-pane]');
            if (!btn) return;
            setSalaryPane(btn.getAttribute('data-sal-pane'), true);
        });

        salaryForm.addEventListener('submit', () => {
            setTimeout(() => setSalaryPane('summary', true), 60);
        });

        new MutationObserver(() => {
            if (!salaryView.classList.contains('hidden')) {
                setSalaryPane(resolveDefaultSalaryPane(), true);
            }
        }).observe(salaryView, { attributes: true, attributeFilter: ['class'] });

        setSalaryPane(resolveDefaultSalaryPane(), false);
    }
})();

// Sincronizar placeholder de Sueldo Básico con el SMMLV configurado en Parámetros Legales
const syncSalaryBasicPlaceholder = () => {
    const basicInput = document.getElementById('profile-basic-salary');
    if (!basicInput) return;
    const params = typeof getTaxParams === 'function' ? getTaxParams() : null;
    const smmlv = Number(params?.smmlv) || 1750905;
    basicInput.placeholder = `Ej. ${formatNumberInput(smmlv)}`;
};

const salaryViewEl = document.getElementById('profile-salary-view');
if (salaryViewEl) {
    new MutationObserver(() => {
        if (!salaryViewEl.classList.contains('hidden')) {
            syncSalaryBasicPlaceholder();
        }
    }).observe(salaryViewEl, { attributes: true, attributeFilter: ['class'] });
}

// Controlador único en fase de captura para apertura directa desde el botón flotante (+)
document.addEventListener('click', (e) => {
    const clickedFabBtn = e.target.closest('#fab-btn');
    if (clickedFabBtn) {
        e.preventDefault();
        e.stopImmediatePropagation();
        clickedFabBtn.classList.remove('active');
        if (typeof openOmniModal === 'function') {
            const rawDef = financeData?.preferences?.fabDefaultType;
            const defType = ['expense', 'income', 'transfer'].includes(rawDef) ? rawDef : 'expense';
            openOmniModal({ type: defType });
        }
    }
}, true);

const getNotificationPrefs = () => {
    const base = {
        pushEnabled: true,
        fireTime: '08:00',
        reminderOffsets: [5, 1, 0],
        daysBefore: 5,
        budgetPct: 85,
        pendingEnabled: true,
        dailyReminderEnabled: false,
        dailyReminderTime: '19:30',
        overdueEnabled: true,
        ccPaymentReminder: true,
        ccCutoffReminder: false,
        lockScreenPrivacy: 'private',
        dailyNoSpendDate: ''
    };
    return { ...base, ...(financeData.notificationPrefs || {}) };
};

const downloadIcsEvent = async (title, description, dateObj) => {
    const blob = generateICSBlob(title, description, dateObj);
    const rawFile = `${String(title || 'Recordatorio').replace(/[^a-zA-Z0-9_-]/g, '_')}.ics`;
    const safeFile = window.LumenSecurity?.sanitizeFileName
        ? window.LumenSecurity.sanitizeFileName(rawFile, 'recordatorio_lumen.ics')
        : rawFile;

    if (typeof window.downloadLumenFile === 'function') {
        await window.downloadLumenFile({
            blob,
            fileName: safeFile,
            mimeType: blob.type || 'text/calendar;charset=utf-8',
            fallbackName: 'recordatorio_lumen.ics'
        });
        return;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeFile;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 10000);
};

const parseCardExpiryMonthsLeft = (rawExpiry, refDate = currentDate) => {
    const m = /^(\d{1,2})\s*\/\s*(\d{2}|\d{4})$/.exec(String(rawExpiry || '').trim());
    if (!m) return null;
    const expMonth = parseInt(m[1], 10);
    let expYear = parseInt(m[2], 10);
    if (expMonth < 1 || expMonth > 12) return null;
    if (expYear < 100) expYear += 2000;
    const curY = refDate.getFullYear();
    const curM = refDate.getMonth() + 1;
    return ((expYear - curY) * 12) + (expMonth - curM);
};
globalThis.parseCardExpiryMonthsLeft = parseCardExpiryMonthsLeft;

const renderSmartAlerts = (monthId, snap) => {
    const container = document.getElementById('ios-alerts-container');
    if (!container) return;
    const prefs = getNotificationPrefs();
    const alerts = [];
    const escAl = window.escapeHtml || ((s) => String(s ?? ''));

    // Alertas Pro de Tarjetas: Sobrecupo y Vencimiento del plástico (MM/AA)
    (financeData.customAccounts || []).forEach((card) => {
        if (!card || card.category !== 'credit_card' || card.isArchived) return;
        const cleanCard = stripLeadingEmoji(card.name || 'Tarjeta');
        const debtNow = round2(snap?.bals?.[card.id] || 0);
        const limNow = round2(card.creditLimit || 0);

        if (limNow > 0 && debtNow > round2(limNow + 1)) {
            const overAmt = round2(debtNow - limNow);
            alerts.push({
                id: `card_overlimit_${card.id}_${monthId}`,
                isUrgent: true,
                dueDays: 0,
                urgentAmount: overAmt,
                shortTitle: `Sobrecupo en ${cleanCard}`,
                title: `Sobrecupo en ${escAl(cleanCard)}`,
                desc: `La deuda actual supera tu cupo aprobado por <b class="privacy-sensitive">${formatMoney(overAmt)}</b>. Realiza un abono para evitar bloqueo o cargos extra.`,
                actionLabel: 'Revisar',
                onAction: () => { if (typeof openAccountDetail === 'function') openAccountDetail(card.id, 'home'); }
            });
        }

        if (card.expiryMMYY) {
            const mLeft = parseCardExpiryMonthsLeft(card.expiryMMYY, currentDate);
            if (mLeft !== null && mLeft <= 1) {
                const linkedSubs = (financeData.subscriptions || []).filter(s => s && s.status === 'active' && String(s.accountId) === String(card.id)).length;
                const subNote = linkedSubs > 0 ? ` Tienes <b>${linkedSubs} cobro${linkedSubs === 1 ? '' : 's'} recurrente${linkedSubs === 1 ? '' : 's'}</b> vinculado${linkedSubs === 1 ? '' : 's'} a este plástico.` : '';
                alerts.push({
                    id: `card_expiry_${card.id}_${card.expiryMMYY}`,
                    isUrgent: mLeft <= 0,
                    dueDays: mLeft <= 0 ? 0 : 15,
                    urgentAmount: 0,
                    shortTitle: mLeft < 0 ? `Plástico vencido: ${cleanCard}` : `Renovación ${cleanCard} (${card.expiryMMYY})`,
                    title: mLeft < 0 ? `Plástico vencido · ${escAl(cleanCard)}` : `Tu tarjeta ${escAl(cleanCard)} vence (${escAl(card.expiryMMYY)})`,
                    desc: `${mLeft < 0 ? 'La fecha impresa del plástico ya expiró.' : 'El plástico vence pronto.'}${subNote} Actualiza la nueva fecha MM/AA cuando recibas la renovación.`,
                    actionLabel: 'Actualizar',
                    onAction: () => { if (typeof openAccountDetail === 'function') openAccountDetail(card.id, 'home'); }
                });
            }
        }
    });

    // --- ALERTA DE MEMORIA LOCAL-FIRST ---
    let totalBytes = 0;
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
            const rawVal = localStorage.getItem(key) ?? localStorage[key] ?? '';
            totalBytes += ((String(rawVal).length + key.length) * 2);
        }
    }
    const storageKB = totalBytes / 1024;
    const storagePct = (storageKB / 5120) * 100;
    
    const currRealMonthId = getMonthId(currentDate);

    if (storagePct >= 80) {
        alerts.push({
            id: `storage_${currRealMonthId}`,
            title: `${renderIcon('database', 14)} Espacio Crítico`,
            desc: `Tu base de datos está al ${storagePct.toFixed(1)}%. Realiza un Cierre de Año pronto.`,
            actionLabel: 'Ver Memoria',
            onAction: () => { if (typeof openUniversalInfoModal === 'function') openUniversalInfoModal('storage'); }
        });
    }

    if (!financeData.isDemoMode && financeData.transactions.length > 0 && storagePct < 80) {
        const hasBackup = Boolean(financeData.lastBackupDate);
        const daysSinceBackup = hasBackup
            ? Math.floor((Date.now() - financeData.lastBackupDate) / (1000 * 3600 * 24))
            : null;

        if (!hasBackup || daysSinceBackup >= 30) {
            alerts.push({
                id: `backup_${currRealMonthId}`,
                title: `${renderIcon('archive', 14)} Respaldo preventivo`,
                desc: hasBackup
                    ? `Han pasado ${daysSinceBackup} días desde tu última copia.`
                    : 'Aún no has creado tu primera copia de seguridad.',
                actionLabel: 'Exportar Respaldo',
                onAction: () => document.getElementById('btn-export-data')?.click()
            });
        }
    }

    const resolveMaxWindowForAcc = (acc, fallbackDays) => {
        if (prefs.pushEnabled === false) return -999;
        if (!acc?.notifRule || acc.notifRule === 'default') return fallbackDays;
        if (acc.notifRule === 'off') return -999;
        const parsed = String(acc.notifRule).split(',').map(Number).filter(n => !Number.isNaN(n));
        return parsed.length > 0 ? Math.max(...parsed) : fallbackDays;
    };

    financeData.customAccounts.filter(a => a.category === 'credit_card').forEach(c => {
        const cardWindow = resolveMaxWindowForAcc(c, prefs.daysBefore);
        if (cardWindow < 0) return;
        const bal = round2(snap.bals[c.id] || 0);
        const nextDue = typeof getNextUnpaidLiabilityCycle === 'function'
            ? getNextUnpaidLiabilityCycle(c, bal, currentDate, 3)
            : null;
        if (nextDue && nextDue.diffDays <= cardWindow) {
            const payDate = new Date(nextDue.dueDate.getFullYear(), nextDue.dueDate.getMonth(), nextDue.dueDate.getDate(), 8, 0, 0);
            const daysLine = nextDue.diffDays < 0
                ? `Venció hace ${Math.abs(nextDue.diffDays)} día(s)`
                : (nextDue.diffDays === 0 ? `Hoy (día ${c.paymentDay})` : `En ${nextDue.diffDays} día(s) (día ${c.paymentDay})`);
            const balanceLine = `Saldo: ${formatMoney(bal)}`;
            const quotaLine = nextDue.amount > 0
                ? `<span style="display:block; margin-top:2px; color:var(--text-main); font-weight:700;">Mínimo: <b style="font-size:0.7812rem; font-weight:800;">${formatMoneyHtml(nextDue.amount)}</b></span>`
                : '';

            const cleanCard = stripLeadingEmoji(c.name);
            const escCard = window.escapeHtml ? window.escapeHtml(cleanCard) : cleanCard;
            alerts.push({
            id: `card_${c.id}_${toLocalIsoDateStr(payDate)}`,
            title: `${renderIcon('card', 14)} ${/^(tc\b|tarjeta\b)/i.test(cleanCard) ? escCard : `Tarjeta ${escCard}`}`,
            shortTitle: cleanCard,
            desc: `<span style="display:block; margin-top:2px;">${daysLine}</span><span style="display:block; margin-top:2px;">${balanceLine}</span>${quotaLine}`,
            dueDays: nextDue.diffDays,
            isUrgent: nextDue.diffDays <= 3,
            urgentAmount: round2(nextDue.amount || 0),
            actionLabel: `${renderIcon('calendar', 12)} Calendario`,
            onAction: () => downloadIcsEvent(`Pagar ${cleanCard}`, `Pago ${cleanCard} • Cuota mínima estimada: ${formatMoney(nextDue.amount)} • Saldo vigente: ${formatMoney(bal)}.`, payDate)
        });
        }
    });

    financeData.customAccounts.filter(a => a.category === 'debt' && !a.payrollDeduction && a.paymentDay).forEach(debt => {
        const bal = round2(snap.bals[debt.id] || 0);
        const baseWin = debt.debtType === 'education' ? Math.max(7, prefs.daysBefore) : prefs.daysBefore;
        const maxWindow = resolveMaxWindowForAcc(debt, baseWin);
        if (maxWindow < 0) return;
        const nextDue = typeof getNextUnpaidLiabilityCycle === 'function'
            ? getNextUnpaidLiabilityCycle(debt, bal, currentDate, 5)
            : null;
        if (nextDue && nextDue.diffDays <= maxWindow) {
            const escDebt = window.escapeHtml ? window.escapeHtml(stripLeadingEmoji(debt.name)) : stripLeadingEmoji(debt.name);
            const iconKey = debt.debtType === 'education' ? 'award' : 'scale';
            const prefix = debt.debtType === 'education' ? 'Universidad' : 'Cuota';
            alerts.push({
            id: `debt_${debt.id}_${toLocalIsoDateStr(nextDue.dueDate)}`,
            title: `${renderIcon(iconKey, 14)} ${prefix}: ${escDebt}`,
            shortTitle: stripLeadingEmoji(debt.name),
            desc: nextDue.diffDays < 0
                ? `Atrasada ${Math.abs(nextDue.diffDays)} día(s) • ${formatMoney(nextDue.amount)}`
                : (nextDue.diffDays === 0 ? `¡Vence HOY! • ${formatMoney(nextDue.amount)}` : `Vence en ${nextDue.diffDays} día(s) • ${formatMoney(nextDue.amount)}`),
            dueDays: nextDue.diffDays,
            isUrgent: nextDue.diffDays <= 3,
            urgentAmount: round2(nextDue.amount || 0),
            actionLabel: 'Ver Detalle',
            onAction: () => { openAccountDetail(debt.id, 'home'); document.getElementById('open-pay-installment-btn')?.click(); }
        });
        }
    });

    if (financeData.subscriptions) {
        const escAlert = window.escapeHtml || ((s) => String(s ?? ''));
        financeData.subscriptions.filter(s => s.status === 'active').forEach(sub => {
            if (!sub.nextBillingDate) return;
            if (typeof isRecurringExpiredAtDate === 'function' && isRecurringExpiredAtDate(sub, sub.nextBillingDate)) return;

            const [y, m, d] = sub.nextBillingDate.split('-').map(Number);
            if (!y || !m || !d) return;
            const nextDate = new Date(y, m - 1, d, 8, 30, 0);
            const dueMonthId = getMonthId(nextDate);
            if (typeof isRecurringPaidInMonth === 'function' && (isRecurringPaidInMonth(sub, dueMonthId) || (sub.nextBillingDate.startsWith(currRealMonthId) && isRecurringPaidInMonth(sub, currRealMonthId)))) {
                return;
            }

            const diffDays = Math.ceil((nextDate - currentDate) / (1000 * 3600 * 24));
            const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount);
            const cleanSubTitle = escAlert(stripLeadingEmoji(sub.name));
            const isPatrimonial = !!sub.isPatrimonialOnly;
            const isInc = !isPatrimonial && sub.type === 'income';
            const windowDays = isPatrimonial ? Math.max(sub.reminderDays || 7, 7) : Math.max(sub.reminderDays || 3, prefs.daysBefore || 3);

            if (diffDays >= -5 && diffDays <= windowDays) {
                if (isPatrimonial) {
                    alerts.push({
                        id: `sub_${sub.id}_${sub.nextBillingDate}`,
                        title: `${renderIcon('piggy', 14)} Fondo Cesantías: ${cleanSubTitle}`,
                        shortTitle: stripLeadingEmoji(sub.name),
                        desc: diffDays < 0
                            ? `Pendiente consignar al fondo • ${formatMoney(amtCop)}`
                            : (diffDays === 0 ? `Plazo legal hoy (14 feb.) • ${formatMoney(amtCop)}` : `Consignación legal en ${diffDays} día(s) • ${formatMoney(amtCop)}`),
                        dueDays: diffDays,
                        isUrgent: false,
                        urgentAmount: 0,
                        actionLabel: `${renderIcon('check', 12)} Consignar`,
                        onAction: () => {
                            if (typeof processSubscriptionPayment === 'function') processSubscriptionPayment(sub.id);
                        }
                    });
                } else if (isInc) {
                    alerts.push({
                        id: `sub_${sub.id}_${sub.nextBillingDate}`,
                        title: `${renderIcon('trending-up', 14)} Ingreso rec.: ${cleanSubTitle}`,
                        shortTitle: stripLeadingEmoji(sub.name),
                        desc: diffDays < 0
                            ? `Pendiente recibir hace ${Math.abs(diffDays)} día(s) • +${formatMoney(amtCop)}`
                            : (diffDays === 0 ? `Programado para hoy • +${formatMoney(amtCop)}` : `Por recibir en ${diffDays} día(s) • +${formatMoney(amtCop)}`),
                        dueDays: diffDays,
                        isUrgent: false,
                        urgentAmount: 0,
                        actionLabel: `${renderIcon('check', 12)} Recibir`,
                        onAction: () => {
                            if (sub.isPayrollAuto) {
                                if (typeof processSubscriptionPayment === 'function') processSubscriptionPayment(sub.id);
                                return;
                            }
                            if (typeof window.openBentoConfirmModal === 'function') {
                                window.openBentoConfirmModal({
                                    title: 'Confirmar ingreso recurrente',
                                    subtitle: stripLeadingEmoji(sub.name),
                                    message: `¿Registrar el ingreso de <b>${cleanSubTitle}</b> por <b>+${formatMoney(amtCop)}</b> y actualizar la próxima fecha?`,
                                    confirmText: 'Registrar ingreso',
                                    cancelText: 'Cancelar',
                                    danger: false,
                                    onConfirm: () => {
                                        if (typeof processSubscriptionPayment === 'function') processSubscriptionPayment(sub.id);
                                    }
                                });
                            }
                        }
                    });
                } else {
                    alerts.push({
                        id: `sub_${sub.id}_${sub.nextBillingDate}`,
                        title: `${renderIcon('repeat', 14)} Recurrente: ${cleanSubTitle}`,
                        shortTitle: stripLeadingEmoji(sub.name),
                        desc: diffDays < 0
                            ? `Vencido hace ${Math.abs(diffDays)} día(s) • ${formatMoney(amtCop)}`
                            : (diffDays === 0 ? `Vence hoy • ${formatMoney(amtCop)}` : `Vence en ${diffDays} día(s) • ${formatMoney(amtCop)}`),
                        dueDays: diffDays,
                        isUrgent: diffDays <= 3,
                        urgentAmount: amtCop,
                        actionLabel: `${renderIcon('check', 12)} Pagar`,
                        onAction: () => {
                            if (typeof window.openBentoConfirmModal === 'function') {
                                window.openBentoConfirmModal({
                                    title: 'Confirmar pago recurrente',
                                    subtitle: stripLeadingEmoji(sub.name),
                                    message: `¿Registrar el pago de <b>${cleanSubTitle}</b> por <b>${formatMoney(amtCop)}</b> e imputarlo a su subcategoría actualizando el próximo cobro?`,
                                    confirmText: 'Registrar pago',
                                    cancelText: 'Cancelar',
                                    danger: false,
                                    onConfirm: () => {
                                        if (typeof processSubscriptionPayment === 'function') processSubscriptionPayment(sub.id);
                                    }
                                });
                            }
                        }
                    });
                }
            }
        });
    }

    // --- ALERTAS DE CDT Y CDAT ---
    if (typeof getCDTPortfolioInsights === 'function') {
        const escCdt = window.escapeHtml || ((s) => String(s ?? ''));
        const hideCdtAmounts = localStorage.getItem('myFinancesPrivacyMode') === 'true';
        const cdtInfo = getCDTPortfolioInsights(currentDate);
        
        cdtInfo.alertas.forEach(alerta => {
            if (alerta.tipo === 'vencido' || alerta.tipo === 'proximo_vencer' || alerta.tipo === 'corte_intereses') {
                const isVencido = alerta.tipo === 'vencido';
                
                // Id único combinando tipo, mes y una firma de la alerta
                const alertId = `cdt_${alerta.tipo}_${currRealMonthId}_${String(alerta.titulo || '').replace(/[^a-zA-Z0-9]/g, '').substring(0,8)}`;
                
                let iconName = 'clock';
                if (isVencido) iconName = 'alert';
                if (alerta.tipo === 'corte_intereses') iconName = 'trending-up';

                const rawMsg = hideCdtAmounts
                    ? String(alerta.mensaje || '').replace(/\+?\$\s?[\d.,]+/g, '$ ****')
                    : String(alerta.mensaje || '');

                const cdtDays = typeof alerta.diasRestantes === 'number' ? alerta.diasRestantes : (isVencido ? 0 : 7);
            alerts.push({
                id: alertId,
                title: `${renderIcon(iconName, 14)} ${escCdt(alerta.titulo)}`,
                shortTitle: String(alerta.titulo || 'CDT'),
                desc: escCdt(rawMsg),
                dueDays: cdtDays,
                isUrgent: isVencido || cdtDays <= 3,
                urgentAmount: 0,
                actionLabel: 'Ver CDT',
                onAction: () => {
                    document.getElementById('drawer-cdt')?.click();
                }
            });
            }
        });
    }

    // --- ALERTAS DE CUOTA DE MANEJO EN CUENTAS BANCARIAS ---
    if (typeof evaluateAccountMgmtFeeCycle === 'function') {
        const escFee = window.escapeHtml || ((s) => String(s ?? ''));
        const todayStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());
        (financeData.customAccounts || []).filter(a => isAccountMgmtFeeEligible(a) && a.hasMgmtFee).forEach(acc => {
            const st = evaluateAccountMgmtFeeCycle(acc, currRealMonthId, snap, currentDate);
            if (!st.enabled || st.status !== 'pending' || !st.dueDate) return;
            const cleanDue = new Date(st.dueDate.getFullYear(), st.dueDate.getMonth(), st.dueDate.getDate());
            const diffDays = Math.round((cleanDue.getTime() - todayStart.getTime()) / 86400000);
            const showInsuff = st.insufficientFunds && st.isDueOrPast && !st.isBeforeConfig;
            if (!showInsuff && (diffDays < -5 || diffDays > (prefs.daysBefore || 3))) return;

            const cleanAcc = stripLeadingEmoji(acc.name);
            const absDays = Math.abs(diffDays);
            const dayWord = absDays === 1 ? 'día' : 'días';
            const whenTxt = diffDays < 0 ? `venció hace ${absDays} ${dayWord}` : (diffDays === 0 ? 'se cobra hoy' : `se cobra en ${absDays} ${dayWord}`);
            const descTxt = showInsuff
                ? `Saldo insuficiente en ${escFee(cleanAcc)} (${formatMoney(st.balance)}) para debitar ${formatMoney(st.amount)}.`
                : `Cuota de manejo de ${escFee(cleanAcc)} (${formatMoney(st.amount)}) ${whenTxt}.`;

            alerts.push({
            id: `accmgmt_${acc.id}_${currRealMonthId}`,
            title: `${renderIcon(showInsuff ? 'alert' : 'bank', 14)} ${showInsuff ? 'Saldo insuficiente • Manejo' : 'Cuota de manejo próxima'}`,
            shortTitle: `Manejo ${cleanAcc}`,
            desc: descTxt,
            dueDays: diffDays,
            isUrgent: showInsuff || diffDays <= 3,
            urgentAmount: round2(st.amount || 0),
            actionLabel: 'Cobrar',
                onAction: () => {
                    window.openBentoConfirmModal?.({
                        title: 'Descontar cuota de manejo',
                        subtitle: cleanAcc,
                        message: `¿Descontar <b>${formatMoney(st.amount)}</b> de <b>${escFee(cleanAcc)}</b> correspondiente a ${currRealMonthId}?`,
                        confirmText: 'Descontar ahora',
                        cancelText: 'Cancelar',
                        danger: false,
                        onConfirm: () => {
                            const res = chargeAccountMgmtFee(acc.id, currRealMonthId, { allowManualOverride: true });
                            if (res.ok) updateDashboard();
                        }
                    });
                }
            });
        });
    }

    // --- ALERTA PREVENTIVA TOPE EXENTO 4x1000 (80% DE 350 / 65 UVT) ---
    if (typeof getGmfAccountInfo === 'function' && typeof getMonthlyGmfUsedOutflows === 'function') {
        const escGmf = window.escapeHtml || ((s) => String(s ?? ''));
        (financeData.customAccounts || []).forEach(acc => {
            if (acc.category !== 'asset' || acc.id === 'Efectivo' || String(acc.id).startsWith('CxC_')) return;
            const info = getGmfAccountInfo(acc);
            if (!info.applies || !info.isExempt || info.monthlyCapCop <= 0) return;

            const used = getMonthlyGmfUsedOutflows(acc.id, currentDate);
            const pct = Math.round((used / info.monthlyCapCop) * 100);
            if (pct >= 80) {
                const rem = Math.max(0, round2(info.monthlyCapCop - used));
                const safeAccName = escGmf(stripLeadingEmoji(acc.name));
                alerts.push({
                    id: `gmf_cap_${acc.id}_${currRealMonthId}_${pct >= 100 ? '100' : '80'}`,
                    title: pct >= 100
                        ? `${renderIcon('alert', 14)} Tope 4x1000 superado (${safeAccName})`
                        : `${renderIcon('shield', 14)} Tope 4x1000 al ${pct}% (${safeAccName})`,
                    desc: pct >= 100
                        ? `Superaste las ${info.capUvt} UVT exentas este mes (${formatMoney(used)}). Los próximos retiros gravarán 0,4%.`
                        : `Has movido ${formatMoney(used)} de ${formatMoney(info.monthlyCapCop)} (${info.capUvt} UVT). Te quedan ${formatMoney(rem)} libres de 4x1000.`,
                    actionLabel: 'Ver cuenta',
                    onAction: () => openAccountDetail(acc.id, 'home')
                });
            }
        });
    }

    if (typeof getAllUpcomingAssetObligations === 'function') {
        const escAsset = window.escapeHtml || ((s) => String(s ?? ''));
        getAllUpcomingAssetObligations(30, currentDate).forEach(({ assetId, assetName, obligation, metrics }) => {
            // Si ya está sincronizada como recurrente activo, evita duplicar la alerta
            const hasActiveRec = obligation.linkedSubscriptionId && (financeData.subscriptions || []).some(
                s => String(s.id) === String(obligation.linkedSubscriptionId) && s.status === 'active'
            );
            if (hasActiveRec) return;

            const isDiscountUrgent = metrics.hasActiveDiscount && metrics.daysToDiscount <= 15;
            const descTxt = isDiscountUrgent
                ? `Pronto pago (-${metrics.discPct}%) en ${metrics.daysToDiscount}d • ${formatMoney(metrics.discAmount)}`
                : (metrics.daysToDue < 0
                    ? `Venció hace ${Math.abs(metrics.daysToDue)}d • ${formatMoney(metrics.effectiveTargetAmount)}`
                    : (metrics.daysToDue === 0
                        ? `Vence hoy • ${formatMoney(metrics.effectiveTargetAmount)}`
                        : `Vence en ${metrics.daysToDue}d • ${formatMoney(metrics.effectiveTargetAmount)}`));

            const obDueDays = isDiscountUrgent ? metrics.daysToDiscount : metrics.daysToDue;
        alerts.push({
            id: `asset_ob_${obligation.id}_${obligation.dueDate}`,
            title: `${renderIcon('calendar', 14)} ${escAsset(obligation.label)} (${escAsset(stripLeadingEmoji(assetName))})`,
            shortTitle: `${obligation.label} (${stripLeadingEmoji(assetName)})`,
            desc: descTxt,
            dueDays: obDueDays,
            isUrgent: obDueDays <= 3,
            urgentAmount: round2((isDiscountUrgent ? metrics.discAmount : metrics.effectiveTargetAmount) || 0),
            actionLabel: 'Ver Activo',
            onAction: () => { if (typeof openAssetDetail === 'function') openAssetDetail(assetId); }
        });
        });
    }

    // --- ALERTAS DE COBROS A FAVOR CON FECHA ESTIMADA Y ESCUDO DATACRÉDITO (CxC_) ---
    if (typeof getAllActiveReceivablesSummary === 'function') {
        const escCxc = window.escapeHtml || ((s) => String(s ?? ''));
        const cxcSummary = getAllActiveReceivablesSummary(snap, currentDate);
        cxcSummary.items.forEach(item => {
            if (!item.dueInfo?.hasDueDate || !item.dueDateStr) return;
            const cxcWin = resolveMaxWindowForAcc(item.acc, Math.max(3, prefs.daysBefore || 5));
            if (cxcWin < 0 || item.dueInfo.diffDays > cxcWin) return;

            const dDays = item.dueInfo.diffDays;
            const b = item.bridgeInfo;
            const isDirectBridge = Boolean(b?.hasActiveBridge && b.defaultRepaymentMode === 'direct_to_lender');
            const targetQuotaAmt = b?.hasActiveBridge && b.suggestedCollectAmount > 0 ? b.suggestedCollectAmount : item.balance;

            let descTxt = '';
            if (isDirectBridge) {
                const entLbl = escCxc(b.primaryLiabilityName || 'Crédito');
                descTxt = dDays < 0
                    ? `Venció hace ${Math.abs(dDays)}d en <b>${entLbl}</b> (a tu nombre) • Verifica pago de ${formatMoney(targetQuotaAmt)}`
                    : (dDays === 0
                        ? `¡Vence HOY en <b>${entLbl}</b>! • Confirma que ${escCxc(item.name)} pague ${formatMoney(targetQuotaAmt)}`
                        : `Vence en ${dDays}d en <b>${entLbl}</b> (a tu nombre) • Cuota ${formatMoney(targetQuotaAmt)}`);
            } else {
                descTxt = dDays < 0
                    ? `Cobro vencido hace ${Math.abs(dDays)} día${Math.abs(dDays) === 1 ? '' : 's'} • ${formatMoney(targetQuotaAmt)}`
                    : (dDays === 0
                        ? `Cobro acordado para HOY • ${formatMoney(targetQuotaAmt)}`
                        : `Cobro en ${dDays} día${dDays === 1 ? '' : 's'} • ${formatMoney(targetQuotaAmt)}`);
            }

            alerts.push({
                id: `cxc_due_${item.id}_${item.dueDateStr}`,
                title: `${renderIcon(isDirectBridge && dDays <= 2 ? 'shield' : 'users', 14)} ${isDirectBridge ? `Cupo prestado: ${escCxc(item.name)}` : `Por cobrar: ${escCxc(item.name)}`}`,
                shortTitle: isDirectBridge ? `${item.name} (${b.primaryLiabilityName})` : `Cobrar a ${item.name}`,
                desc: descTxt,
                dueDays: dDays,
                isUrgent: isDirectBridge ? dDays <= 2 : dDays <= 1,
                urgentAmount: isDirectBridge && dDays <= 2 ? round2(targetQuotaAmt) : 0,
                actionLabel: isDirectBridge ? 'Confirmar' : 'Cobrar',
                onAction: () => window.openCxcCollectAction?.(item.id, 'home')
            });
        });
    }

    let totalPlannedExp = 0, totalSpentExp = 0, totalRefundAlertExp = 0;
    const globalSummary = typeof computeGlobalExpenseBudgetSummary === 'function'
        ? computeGlobalExpenseBudgetSummary(monthId)
        : null;
    if (globalSummary && globalSummary.status === 'ready' && (globalSummary.isGlobalMode || globalSummary.deductPending)) {
        totalPlannedExp = globalSummary.effectiveLimit;
        totalSpentExp = globalSummary.effectiveSpent;
    } else {
        const [mYrStr, mMoStr] = String(monthId || getMonthId(viewDate)).split('-');
        const vYear = parseInt(mYrStr, 10) || viewDate.getFullYear();
        const mIdx = Math.max(0, Math.min(11, (parseInt(mMoStr, 10) || (viewDate.getMonth() + 1)) - 1));
        financeData.categories.expense.forEach(cat => { if (!cat.isArchived) totalPlannedExp = round2(totalPlannedExp + getCategoryLimitForMonth(cat, mIdx, vYear)); });
        financeData.transactions.forEach(t => {
            if (t.isDeleted || (t.isSharedTrip && t.paidBy === 'companion') || t.isTripIsolated || getTxMonthId(t) !== monthId || t.isAdjustment || !isTxClosed(t)) return;
            if (t.type === 'expense' && !t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_')) {
                totalSpentExp = round2(totalSpentExp + round2(t.amount));
            } else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) {
                totalRefundAlertExp = round2(totalRefundAlertExp + round2(t.amount));
            }
        });
        totalSpentExp = Math.max(0, round2(totalSpentExp - totalRefundAlertExp));
    }
    
    if (totalPlannedExp > 0) {
        const pct = Math.round((totalSpentExp / totalPlannedExp) * 100);
        if (pct >= prefs.budgetPct) {
            alerts.push({
                id: `budget_${monthId}_${pct >= 100 ? '100' : prefs.budgetPct}`,
                title: pct >= 100 ? `${renderIcon('alert', 14)} Presupuesto global excedido` : `${renderIcon('alert', 14)} Presupuesto global al ${pct}%`,
                desc: `Has gastado ${formatMoney(totalSpentExp)} de ${formatMoney(totalPlannedExp)} este mes.`,
                actionLabel: 'Ver detalle',
                onAction: () => { if (attemptCloseModals()) window.switchMainTab?.('budget'); }
            });
        }
    }

    // Alertas proactivas por categoría individual (umbral configurado / 100% excedido)
    if (monthId === currRealMonthId) {
        const [alYr, alMo] = String(monthId).split('-').map(Number);
        const warnThreshold = Math.max(50, Math.min(100, Number(prefs.budgetPct) || 80));
        const catAlerts = [];
        (financeData.categories?.expense || []).forEach((catObj) => {
            if (!catObj || catObj.isArchived) return;
            const catLim = getCategoryLimitForMonth(catObj, (alMo || 1) - 1, alYr || currentDate.getFullYear());
            if (catLim <= 0) return;
            let rawCatSpent = 0;
            let refCatSpent = 0;
            (financeData.transactions || []).forEach((t) => {
                if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || !isTxClosed(t)) return;
                if (getTxMonthId(t) !== monthId) return;
                if (t.type === 'expense' && !t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_') && t.category === catObj.name) {
                    rawCatSpent = round2(rawCatSpent + round2(t.amount));
                } else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === catObj.name) {
                    refCatSpent = round2(refCatSpent + round2(t.amount));
                }
            });
            const netSpent = Math.max(0, round2(rawCatSpent - refCatSpent));
            const catPct = Math.round((netSpent / catLim) * 100);
            if (catPct >= warnThreshold) {
                catAlerts.push({ catObj, catLim, netSpent, catPct });
            }
        });

        catAlerts
            .sort((a, b) => b.catPct - a.catPct)
            .slice(0, 3)
            .forEach(({ catObj, catLim, netSpent, catPct }) => {
                const cleanName = cleanCatName(catObj.name);
                const bucket = catPct >= 100 ? '100' : String(warnThreshold);
                alerts.push({
                    id: `cat_budget_${monthId}_${catObj.name}_${bucket}`,
                    isUrgent: false,
                    shortTitle: catPct >= 100 ? `${cleanName} excedido (${catPct}%)` : `${cleanName} al ${catPct}%`,
                    title: `${renderIcon('alert', 14)} ${escAl(cleanName)} ${catPct >= 100 ? `excedido (${catPct}%)` : `al ${catPct}%`}`,
                    desc: `Llevas <b class="privacy-sensitive">${formatMoney(netSpent)}</b> de <b class="privacy-sensitive">${formatMoney(catLim)}</b> planeados este mes.`,
                    actionLabel: 'Presupuesto',
                    onAction: () => { if (attemptCloseModals()) window.switchMainTab?.('budget'); }
                });
            });
    }

    if (prefs.pendingEnabled) {
        const pendingCount = financeData.transactions.filter(t => !t.isDeleted && getTxMonthId(t) === currRealMonthId && t.status === 'pending').length;
        if (pendingCount > 0) {
            const realFlowNow = getMonthlyFlow(currRealMonthId, false);
            const projFlowNow = getMonthlyFlow(currRealMonthId, true);
            const realNetNow = round2(realFlowNow.inc - realFlowNow.exp);
            const projNetNow = round2(projFlowNow.inc - projFlowNow.exp);
            const realColor = realNetNow >= 0 ? 'var(--positive)' : 'var(--negative)';
            const projColor = projNetNow >= 0 ? 'var(--positive)' : 'var(--negative)';

            alerts.push({
                id: `pending_${currRealMonthId}_${pendingCount}`,
                title: `${renderIcon('clock', 14)} ${pendingCount} movimiento${pendingCount === 1 ? '' : 's'} pendiente${pendingCount === 1 ? '' : 's'}`,
                desc: `
                    <div style="display:flex; flex-direction:column; gap:3px; margin-top:4px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <span>Balance realizado:</span>
                            <strong style="color:${realColor};">${formatMoney(realNetNow)}</strong>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <span>Si confirmas pendientes:</span>
                            <strong style="color:${projColor};">${formatMoney(projNetNow)}</strong>
                        </div>
                    </div>
                `,
                actionLabel: 'Ver pendientes',
                    onAction: () => {
                        if (getMonthId(viewDate) !== currRealMonthId && typeof goToday === 'function') {
                            goToday();
                        }
                        activeHistoryFilter = 'pending';
                        document.querySelectorAll('.pill-btn[data-filter]').forEach(b => b.classList.toggle('active', b.getAttribute('data-filter') === 'pending'));
                        if (attemptCloseModals()) window.switchMainTab?.('movements');
                        updateDashboard();
                    }
                });
            }
        }

        // --- CIERRE MENSUAL / ANUAL (SOLO EN CAMPANA DE NOTIFICACIONES) ---
        document.getElementById('proactive-recap-banner')?.remove();
        {
            const [currCycleY, currCycleM] = currRealMonthId.split('-').map(Number);
            const isJanuary = currCycleM === 1;
            const dismissedRecapMonth = localStorage.getItem('myFinancesRecapDismissedMonth');
            const closedDate = new Date(currCycleY, currCycleM - 2, 1);
            const closedMonthId = `${closedDate.getFullYear()}-${String(closedDate.getMonth() + 1).padStart(2, '0')}`;
            const prevYear = currCycleY - 1;

            const hasClosedPeriodData = (financeData.transactions || []).some(t => {
                if (!t || t.isDeleted || !isTxClosed(t)) return false;
                const txMId = getTxMonthId(t);
                return isJanuary
                    ? (txMId === closedMonthId || txMId.startsWith(`${prevYear}-`))
                    : (txMId === closedMonthId);
            });

            if (hasClosedPeriodData && dismissedRecapMonth !== currRealMonthId) {
                const closedName = closedDate.toLocaleDateString('es-CO', { month: 'long' });
                const closedCap = closedName.charAt(0).toUpperCase() + closedName.slice(1);
                const incomingName = currentDate.toLocaleDateString('es-CO', { month: 'long' });
                const incomingCap = incomingName.charAt(0).toUpperCase() + incomingName.slice(1);

                alerts.push({
                    id: `recap_${currRealMonthId}`,
                    title: `${renderIcon('award', 14)} ${isJanuary ? `Cierre de ${closedCap} y Año ${prevYear} listos` : `Cierre de ${closedCap} listo`}`,
                    desc: isJanuary
                        ? `Revisa tu cierre de diciembre y el balance anual de ${prevYear}.`
                        : `Revisa tus logros, gráficas y plan para ${incomingCap}.`,
                    isUrgent: false,
                    actionLabel: 'Ver resumen',
                    onAction: () => {
                        if (typeof window.openMonthlyRecapModal === 'function') {
                            window.openMonthlyRecapModal('monthly', false);
                        }
                    }
                });
            }
        }

        // --- SOBRANTE DEL MES ANTERIOR (SOLO EN CAMPANA SI NO VIENE YA EN PULSO) ---
        if (typeof computeUnassignedPreviousSurplus === 'function') {
            const surInfo = computeUnassignedPreviousSurplus(currentDate);
            const alreadyInPulse = Array.isArray(window._lumenPulseBellSignals)
                && window._lumenPulseBellSignals.some(s => String(s?.dismissKey || '') === surInfo?.alertDismissId);
            if (surInfo?.available && !alreadyInPulse) {
                const escSur = window.escapeHtml || ((s) => String(s ?? ''));
                alerts.push({
                    id: surInfo.alertDismissId,
                    title: `${renderIcon('piggy', 14)} Sobrante de ${escSur(surInfo.prevMonthCap)} disponible`,
                    desc: `Cerraste con <b class="positive">${formatMoneyHtml(surInfo.rawSurplus)}</b> a favor. Asigna <b>${formatMoneyHtml(surInfo.suggestedAmount)}</b> a ahorro o deuda.`,
                    isUrgent: false,
                    actionLabel: surInfo.targetPocket ? `Guardar en ${escSur(surInfo.targetPocket.name)}` : 'Asignar sobrante',
                    onAction: () => {
                        if (surInfo.targetPocket) {
                            openOmniModal({
                                type: 'transfer',
                                title: `Asignar sobrante de ${surInfo.prevMonthCap}`,
                                account: getDefaultAccountId(true),
                                toAccount: surInfo.targetPocket.id,
                                amount: surInfo.suggestedAmount,
                                description: `Sobrante de ${surInfo.prevMonthCap}`,
                                lockType: true,
                                hideRecurrence: true
                            });
                            pendingSurplusSourceMonth = surInfo.prevMonthId;
                        } else {
                            document.getElementById('drawer-pockets')?.click();
                        }
                    }
                });
            }
        }

        const dismissedList = Array.isArray(financeData.dismissedAlerts) ? financeData.dismissedAlerts : [];
const activeAlerts = alerts
    .filter(al => !dismissedList.includes(al.id))
    .sort((a, b) => {
        const ua = a.isUrgent ? 0 : 1;
        const ub = b.isUrgent ? 0 : 1;
        if (ua !== ub) return ua - ub;
        const da = typeof a.dueDays === 'number' ? a.dueDays : 999;
        const db = typeof b.dueDays === 'number' ? b.dueDays : 999;
        return da - db;
    });

window._lumenActiveSmartAlerts = activeAlerts;

const urgentAlerts = activeAlerts.filter(al => al.isUrgent);
const hasOverdue = urgentAlerts.some(al => typeof al.dueDays === 'number' && al.dueDays <= 0);

// Sincronizar campana in-app, Centro de Notificaciones (si está abierto) y globo del ícono PWA
window.syncNotificationBellBadge?.(prefs);
if (!document.getElementById('notifications-center-modal')?.classList.contains('hidden')) {
    window.renderNotificationsCenter?.();
}

// En el Inicio: SOLO una barra compacta de 1 línea cuando hay urgencias (≤ 3 días o vencidas)
if (urgentAlerts.length === 0) {
    container.classList.add('hidden');
    container.innerHTML = '';
    return;
}

container.classList.remove('hidden');
container.innerHTML = '';

const escU = window.escapeHtml || ((s) => String(s ?? ''));
const strip = document.createElement('div');
strip.className = `urgent-alerts-strip ${hasOverdue ? '' : 'is-soon'}`;

if (urgentAlerts.length === 1) {
    const only = urgentAlerts[0];
    const dayTag = typeof only.dueDays === 'number'
        ? (only.dueDays < 0 ? `Venció hace ${Math.abs(only.dueDays)}d` : (only.dueDays === 0 ? 'Vence hoy' : `Vence en ${only.dueDays}d`))
        : 'Urgente';
    const amtTxt = (only.urgentAmount || 0) > 0 ? ` · ${formatMoney(only.urgentAmount)}` : '';

    strip.innerHTML = `
        <span class="urgent-strip-dot" aria-hidden="true"></span>
        <div class="urgent-strip-text">
            <strong>${escU(only.shortTitle || 'Vencimiento próximo')}</strong>
            <small class="privacy-sensitive">${escU(dayTag)}${escU(amtTxt)}</small>
        </div>
        <div class="urgent-strip-actions">
            <button type="button" class="btn-download-ics" data-strip-act="run" style="display:inline-flex; align-items:center; gap:4px;">${only.actionLabel}</button>
            <button type="button" class="btn-dismiss-alert" data-strip-act="dismiss" title="Marcar como gestionada" aria-label="Marcar como gestionada">${renderIcon('check', 13)}</button>
        </div>
    `;
    strip.addEventListener('click', (e) => {
        const actBtn = e.target.closest('[data-strip-act]');
        if (actBtn) {
            e.stopPropagation();
            const act = actBtn.getAttribute('data-strip-act');
            if (act === 'dismiss') {
                dismissSmartAlert(only.id);
                updateDashboard();
            } else {
                only.onAction?.();
            }
            return;
        }
        window.openNotificationsCenter?.();
    });
} else {
    const sumUrgent = round2(urgentAlerts.reduce((s, a) => s + (a.urgentAmount || 0), 0));
    const namesPreview = urgentAlerts.slice(0, 2).map(a => a.shortTitle).filter(Boolean).join(', ');
    const moreSuffix = urgentAlerts.length > 2 ? ` y +${urgentAlerts.length - 2}` : '';
    const subLine = sumUrgent > 0
        ? `${formatMoney(sumUrgent)} · ${namesPreview}${moreSuffix}`
        : `${namesPreview}${moreSuffix}`;

    strip.innerHTML = `
        <span class="urgent-strip-dot" aria-hidden="true"></span>
        <div class="urgent-strip-text">
            <strong>${urgentAlerts.length} vencimientos en ≤ 3 días</strong>
            <small class="privacy-sensitive">${escU(subLine)}</small>
        </div>
        <div class="urgent-strip-actions">
            <button type="button" class="btn-download-ics" data-strip-act="open">Revisar ›</button>
        </div>
    `;
    strip.addEventListener('click', () => window.openNotificationsCenter?.());
}

container.appendChild(strip);
};
const syncDismissedAlertsButton = () => {
    const restoreBtn = document.getElementById('btn-restore-dismissed-alerts');
    if (!restoreBtn) return;
    const count = Array.isArray(financeData.dismissedAlerts) ? financeData.dismissedAlerts.length : 0;
    restoreBtn.classList.toggle('hidden', count === 0);
    if (count > 0) {
        restoreBtn.innerText = `Restaurar avisos silenciados (${count})`;
    }
};

document.getElementById('btn-restore-dismissed-alerts')?.addEventListener('click', () => {
    financeData.dismissedAlerts = [];
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    syncDismissedAlertsButton();
    updateDashboard();
});

// --- 8. SELECTORES DE CUENTAS (CON BOLSILLOS) Y CATEGORÍAS ---
const renderAccountSelects = (onlyAssetsForMain = false, forcedSelectedId = null) => {
    const accountSelect = document.getElementById('account');
    const toAccountSelect = document.getElementById('to-account');
    if (!accountSelect) return;

    const prevFrom = forcedSelectedId || accountSelect.value;
    const prevTo = toAccountSelect ? toAccountSelect.value : '';

    const editTxId = document.getElementById('edit-id')?.value || '';
    const editingTx = editTxId ? (financeData.transactions || []).find(t => String(t.id) === String(editTxId)) : null;
    const keepEditingAccIds = new Set([editingTx?.account, editingTx?.toAccount].filter(Boolean).map(String));
    const isVisibleInSelect = (a) => Boolean(a && (!a.isArchived || keepEditingAccIds.has(String(a.id))));

    const allAssets = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'asset' && isVisibleInSelect(a)));
    const standardAssets = allAssets.filter(a => !a.id.startsWith('CxC_'));
    const keepCxcIds = new Set(
        [editingTx?.account, editingTx?.toAccount].filter(id => id && String(id).startsWith('CxC_'))
    );
    const cxcAssetsActive = allAssets.filter(a =>
        a.id.startsWith('CxC_') &&
        (a.id !== 'CxC_Gastos_Acompanante' || keepCxcIds.has(a.id)) &&
        (round2(currentBalances[a.id] || 0) > 0.01 || keepCxcIds.has(a.id))
    );
    
    const cards = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'credit_card' && isVisibleInSelect(a)));
    const revolvingDebts = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'debt' && a.debtType === 'revolving' && isVisibleInSelect(a)));
    const activeFixedDebts = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'debt' && a.debtType !== 'revolving' && currentBalances[a.id] > 0 && isVisibleInSelect(a)));
    const pockets = [...(financeData.pockets || [])].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));

    const buildOptionsHtml = (includeLiabilities = true, includePockets = false, forExpenseOrigin = false) => {
        const escOpt = window.escapeHtml || ((s) => String(s ?? ''));
        const escAttr = window.escapeAttr || escOpt;
        const cxcList = cxcAssetsActive;
        let html = '';
        if (standardAssets.length > 0) {
            html += `<optgroup label="Liquidez (Cuentas y Efectivo)">`;
            standardAssets.forEach(a => { html += `<option value="${escAttr(a.id)}">${escOpt(stripLeadingEmoji(a.name))}${a.isDefault ? ' ★' : ''}</option>`; });
            html += `</optgroup>`;
        }
        if (cxcList.length > 0) {
            html += `<optgroup label="Deudas a Favor (Por Cobrar)">`;
            cxcList.forEach(a => { html += `<option value="${escAttr(a.id)}">${escOpt(stripLeadingEmoji(a.name))}</option>`; });
            html += `</optgroup>`;
        }
        if (includePockets && pockets.length > 0) {
            html += `<optgroup label="Bolsillos de Ahorro">`;
            const privOn = (typeof isPrivacyMode !== 'undefined' && isPrivacyMode)
                || localStorage.getItem('myFinancesPrivacyMode') === 'true';
            pockets.forEach(p => {
                const bal = round2((p.principal || 0) + (p.yields || 0));
                const balTag = privOn ? '****' : formatCompact(bal);
                html += `<option value="${escAttr(p.id)}">${escOpt(stripLeadingEmoji(p.name))} (${escOpt(balTag)})</option>`;
            });
            html += `</optgroup>`;
        }
        if (includeLiabilities && cards.length > 0) {
            html += `<optgroup label="Tarjetas de Crédito">`;
            cards.forEach(c => { html += `<option value="${escAttr(c.id)}">${escOpt(stripLeadingEmoji(c.name))}${c.isDefault ? ' ★' : ''}</option>`; });
            html += `</optgroup>`;
        }
        if (includeLiabilities && revolvingDebts.length > 0) {
            const visibleRev = forExpenseOrigin ? revolvingDebts : revolvingDebts.filter(d => currentBalances[d.id] > 0 || !forExpenseOrigin);
            if (visibleRev.length > 0) {
                html += `<optgroup label="Cupos Rotativos / BNPL">`;
                visibleRev.forEach(d => { html += `<option value="${escAttr(d.id)}">${escOpt(stripLeadingEmoji(d.name))}</option>`; });
                html += `</optgroup>`;
            }
        }
        if (includeLiabilities && !forExpenseOrigin && activeFixedDebts.length > 0) {
            html += `<optgroup label="Préstamos">`;
            activeFixedDebts.forEach(d => { html += `<option value="${escAttr(d.id)}">${escOpt(stripLeadingEmoji(d.name))}</option>`; });
            html += `</optgroup>`;
        }
        return html;
    };

    const isTransfer = typeSelect && typeSelect.value === 'transfer';
    const isExpense = typeSelect && typeSelect.value === 'expense';
    const isIncome = typeSelect && typeSelect.value === 'income';
    accountSelect.innerHTML = buildOptionsHtml(!onlyAssetsForMain, isTransfer || isExpense || isIncome, isExpense);
    if (prevFrom && Array.from(accountSelect.options).some(o => o.value === String(prevFrom))) {
        accountSelect.value = String(prevFrom);
    }

    if (toAccountSelect) {
        toAccountSelect.innerHTML = '<option value="">Seleccionar destino...</option>' + buildOptionsHtml(true, true, false);
        const fromIdStr = String(accountSelect.value || '');
        const hasValidPrevTo = Boolean(prevTo) && Array.from(toAccountSelect.options).some(o => o.value === String(prevTo));
        if (hasValidPrevTo && (editTxId || !isTransfer || String(prevTo) !== fromIdStr)) {
            toAccountSelect.value = String(prevTo);
        } else {
            toAccountSelect.value = '';
        }
    }
};

const renderCategoryOptions = (type = 'expense') => {
    const catSelect = document.getElementById('trans-category');
    if (!catSelect || type === 'transfer') return;
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const list = [...(financeData.categories[type] || [])].filter(c => !c.isArchived).sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
    let html = '';

    if (list.length === 0) {
        html = `<option value="">Crea una categoría en la pestaña Presupuesto</option>`;
    } else {
        html = `<option value="">Seleccionar categoría...</option>`;
        list.forEach(cat => {
            const labelCat = esc(cleanCatName(cat.name));
            const labelCatAttr = escA(cleanCatName(cat.name));
            const rawCatAttr = escA(cat.name);
            const activeSubs = Array.isArray(cat.subcategories)
                ? [...cat.subcategories].filter(s => !s.isArchived).sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }))
                : [];
            if (activeSubs.length > 0) {
                html += `<optgroup label="${labelCatAttr}">`;
                html += `<option value="${rawCatAttr}::General">${labelCat} (General)</option>`;
                activeSubs.forEach(sub => {
                    html += `<option value="${rawCatAttr}::${escA(sub.name)}">↳ ${esc(cleanCatName(sub.name))}</option>`;
                });
                html += `</optgroup>`;
            } else {
                html += `<option value="${rawCatAttr}::General">${labelCat}</option>`;
            }
        });
    }
    catSelect.innerHTML = html;
};

// ==========================================
// 11B. PRIVACIDAD, CICLOS, PAPELERA, #TAGS Y MULTIMONEDA
// ==========================================

// --- MODO PRIVACIDAD (OJITO HEADER) ---
document.getElementById('toggle-privacy-btn')?.addEventListener('click', () => {
    isPrivacyMode = !isPrivacyMode;
    localStorage.setItem('myFinancesPrivacyMode', isPrivacyMode);
    document.body?.classList.toggle('privacy-mode-active', isPrivacyMode);

    const iconOpen = document.querySelector('#toggle-privacy-btn .privacy-icon-open');
    const iconClosed = document.querySelector('#toggle-privacy-btn .privacy-icon-closed');

    if (isPrivacyMode) {
        iconOpen?.classList.add('hidden');
        iconClosed?.classList.remove('hidden');
    } else {
        iconOpen?.classList.remove('hidden');
        iconClosed?.classList.add('hidden');
    }

    updateDashboard();
    if (typeof renderAccountSelects === 'function') renderAccountSelects();
    window.renderPayrollQuincenaBanner?.();
    if (typeof renderSalaryUI === 'function') renderSalaryUI(false);
    if (typeof renderRentaProjection === 'function') renderRentaProjection();
    window.renderCDTModule?.();
    if (!document.getElementById('pockets-modal')?.classList.contains('hidden')) window.renderPocketsView?.();
    if (!document.getElementById('subscriptions-modal')?.classList.contains('hidden')) window.renderSubscriptionsView?.();
    if (!document.getElementById('assets-modal')?.classList.contains('hidden')) window.renderAssetsBreakdown?.();
    if (!document.getElementById('annual-control-modal')?.classList.contains('hidden')) window.renderAnnualControlTable?.();
    const detailViewEl = document.getElementById('account-detail-view');
    const accModalEl = document.getElementById('accounts-modal');
    if (accModalEl && !accModalEl.classList.contains('hidden') && detailViewEl && !detailViewEl.classList.contains('hidden') && window._lumenCurrentDetailCtx?.accountId) {
        window.openAccountDetail?.(window._lumenCurrentDetailCtx.accountId, window._lumenCurrentDetailCtx.originType || 'home');
    }
});

if (isPrivacyMode) {
    document.body?.classList.add('privacy-mode-active');
    document.querySelector('#toggle-privacy-btn .privacy-icon-open')?.classList.add('hidden');
    document.querySelector('#toggle-privacy-btn .privacy-icon-closed')?.classList.remove('hidden');
}

// --- CICLOS DE FECHA PERSONALIZADOS ---
window.syncCycleStartDayUI = () => {
    const sel = document.getElementById('pref-month-start-day');
    const hint = document.getElementById('pref-month-start-hint');
    const currentDay = getMonthStartDay();
    if (sel) sel.value = String(currentDay);
    if (hint) {
        hint.innerText = currentDay === 1
            ? 'Tus presupuestos y gráficos van del día 1 al último día del mes.'
            : `Ejemplo: Tu ciclo actual va del ${getCycleRangeText(getMonthId(viewDate))}.`;
    }
};

window.updateCycleRangeBadge = () => {
    const rangeTxt = getCycleRangeText(getMonthId(viewDate));
    ['cycle-range-pill', 'mov-cycle-range-pill', 'bud-cycle-range-pill'].forEach(pId => {
        const pill = document.getElementById(pId);
        if (!pill) return;
        if (rangeTxt) {
            pill.innerText = rangeTxt;
            pill.classList.remove('hidden');
        } else {
            pill.classList.add('hidden');
        }
    });
};

document.getElementById('menu-notifications-btn')?.addEventListener('click', syncCycleStartDayUI);

document.getElementById('pref-month-start-day')?.addEventListener('change', (e) => {
    if (!financeData.preferences) financeData.preferences = {};
    financeData.preferences.monthStartDay = parseInt(e.target.value, 10) || 1;
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    syncCycleStartDayUI();
    updateCycleRangeBadge();
    updateDashboard();
});

['prev-month', 'next-month', 'today-month-btn', 'mov-prev-month', 'mov-next-month', 'mov-today-month-btn', 'bud-prev-month', 'bud-next-month', 'bud-today-month-btn'].forEach(btnId => {
    document.getElementById(btnId)?.addEventListener('click', () => setTimeout(updateCycleRangeBadge, 20));
});
document.getElementById('quick-month-input')?.addEventListener('change', () => setTimeout(updateCycleRangeBadge, 20));

// ============================================================
// CONTROLADOR UI DE MODOS DE USO PROGRESIVOS (v2.3.1)
// Capa declarativa en vivo: Esencial · Intermedio · Experto
// ============================================================
(() => {
    'use strict';

    const LUMEN_DOM_MIN_MODES = Object.freeze({
        // Menú lateral (#side-drawer)
        'drawer-subscriptions': 'intermediate',
        'drawer-calendar': 'intermediate',
        'drawer-advisors-group': 'intermediate',
        'drawer-card-advisor': 'intermediate',
        'drawer-smart-purchase': 'intermediate',
        'drawer-savings-calc': 'intermediate',
        'drawer-month-recap': 'intermediate',
        'drawer-trip-mode': 'intermediate',
        'drawer-receivables': 'expert',
        'drawer-debt-planner': 'expert',
        'drawer-cdt': 'expert',
        'drawer-assets': 'expert',
        'drawer-credit-sim': 'expert',
        'drawer-credit-compare': 'expert',
        'drawer-portfolio-buyout': 'intermediate',
        'drawer-debt-refinance': 'intermediate',
        'drawer-credit-score': 'intermediate',
        'drawer-gmf-calc': 'expert',
        'open-portfolio-buyout-from-debts': 'intermediate',
        'drawer-salary': 'expert',
        'drawer-dian-radar': 'expert',
        'drawer-tax': 'expert',
        'drawer-annual': 'expert',
        'drawer-annual-control': 'expert',
        'drawer-cash-projection': 'expert',
        'drawer-pdf-report': 'expert',
        'drawer-executive-pdf': 'expert',

        // Mi Perfil (#profile-modal)
        'menu-salary-btn': 'intermediate',
        'menu-dian-radar-btn': 'expert',
        'menu-tax-params-btn': 'expert',
        'menu-calc-options-btn': 'expert',
        'currency-rates-form': 'expert',
        'btn-generate-monthly-ics': 'expert',
        'btn-restore-dismissed-alerts': 'intermediate',
        'btn-download-csv-template': 'expert',
        'btn-import-csv-trigger': 'expert',
        'btn-export-accountant-csv': 'expert',
        'btn-decrypt-accountant-csv': 'expert',
        'archive-year-input': 'expert',
        'btn-archive-year': 'expert',
        'btn-open-archive-search': 'expert',

        // Formularios y módulos internos
        'new-account-gmf-box': 'expert',
        'new-account-mgmt-box': 'expert',
        'new-card-advanced-accordion': 'expert',
        'edit-card-advanced-accordion': 'expert',
        'new-debt-revolving-commerce-group': 'expert',
        'new-debt-revolving-limit-section': 'expert',
        'new-debt-fianza-group': 'expert',
        'new-debt-fianza-mode-group': 'expert',
        'new-debt-disburse-wrap': 'expert',
        'new-debt-fixed-fees-wrap': 'expert',
        'new-debt-education-period-group': 'expert',
        'health-goals-form': 'expert',
        'health-nba-slot': 'expert',
        'trip-legs-section': 'expert',
        'trip-shared-section': 'expert',
        'pockets-savings-ladder-box': 'intermediate',
        'pockets-mode-tabs': 'intermediate',
        'budget-rebalance-banner': 'intermediate',
        'btn-open-budget-calibrator': 'expert',

        // Omni-Modal y banners dinámicos
        'tx-templates-strip': 'intermediate',
        'tx-pending-toggle-row': 'intermediate',
        'tx-advanced-disclosure': 'intermediate',
        'btn-toggle-sms-importer': 'expert',
        'tx-sms-importer-wrap': 'expert',
        'group-tags': 'expert',
        'tx-gmf-impact-box': 'expert',
        'lumen-daily-pulse': 'intermediate',
        'unassigned-surplus-banner': 'intermediate'
    });

    const MODE_COPY = Object.freeze({
        essential: Object.freeze({
            shortLabel: 'Esencial',
            label: 'Modo Esencial',
            drawerCta: 'Ampliar',
            cardNote: 'Modo Esencial activo. Muestra las funciones diarias clave; tus datos avanzados siguen intactos.'
        }),
        intermediate: Object.freeze({
            shortLabel: 'Intermedio',
            label: 'Modo Intermedio',
            drawerCta: 'Ampliar',
            cardNote: 'Modo Intermedio activo. Suma cuotas, recurrentes, calendario, modo viaje y 7 asesores.'
        }),
        expert: Object.freeze({
            shortLabel: 'Experto',
            label: 'Modo Experto',
            drawerCta: 'Cambiar',
            cardNote: 'Modo Experto activo. Todas las herramientas financieras, patrimoniales y tributarias visibles.'
        })
    });

    let _selectedModalMode = 'expert';

    const resolveSafeMode = (rawMode = null) => {
        if (window.LumenModes?.normalizeMode) {
            const fallback = window.LumenModes.getMode ? window.LumenModes.getMode() : 'expert';
            return rawMode ? window.LumenModes.normalizeMode(rawMode, fallback) : fallback;
        }
        const clean = String(rawMode || '').trim().toLowerCase();
        return Object.prototype.hasOwnProperty.call(MODE_COPY, clean) ? clean : 'expert';
    };

    const getModeRankSafe = (mode) => {
        if (window.LumenModes?.getRank) return window.LumenModes.getRank(mode);
        return mode === 'essential' ? 1 : (mode === 'intermediate' ? 2 : 3);
    };

    const isElementAllowedInRank = (el, activeRank) => {
        if (!el) return false;
        const minMode = el.getAttribute('data-min-mode');
        if (minMode && getModeRankSafe(minMode) > activeRank) return false;
        const maxMode = el.getAttribute('data-max-mode');
        if (maxMode && getModeRankSafe(maxMode) < activeRank) return false;
        return true;
    };

    const showModeToast = (message) => {
        if (typeof window.showLumenToast === 'function') {
            window.showLumenToast(message, 'success');
            return;
        }
        const prev = document.getElementById('lumen-mode-toast');
        if (prev) prev.remove();
        const toast = document.createElement('div');
        toast.id = 'lumen-mode-toast';
        toast.className = 'sw-toast';
        toast.textContent = String(message || '');
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 2400);
    };

    const syncLumenModeDomMarkers = () => {
        Object.entries(LUMEN_DOM_MIN_MODES).forEach(([id, minMode]) => {
            const el = document.getElementById(id);
            if (el && el.getAttribute('data-min-mode') !== minMode) {
                el.setAttribute('data-min-mode', minMode);
            }
        });

        // Opciones multidivisa (USD / EUR) en el Omni-Modal solo en Experto
        document.querySelectorAll('#tx-currency-pills .pill-btn[data-curr]').forEach((btn) => {
            const curr = String(btn.getAttribute('data-curr') || '').toUpperCase();
            if (curr && curr !== 'COP') {
                btn.setAttribute('data-min-mode', 'expert');
            }
        });

        // Alertas y Calendario: ciclo de mes, inicio de semana y pendientes (Intermedio) + proyecciones (Experto)
        [
            ['pref-month-start-day', 'intermediate'],
            ['pref-week-start-day', 'intermediate'],
            ['notif-pending-enabled', 'intermediate'],
            ['pref-show-projections', 'expert']
        ].forEach(([fieldId, minM]) => {
            const box = document.getElementById(fieldId)?.closest('.form-group, .pe-flat-row, .switch-row');
            if (box) box.setAttribute('data-min-mode', minM);
        });
        const monthHint = document.getElementById('pref-month-start-hint');
        if (monthHint) monthHint.setAttribute('data-min-mode', 'intermediate');

        // Copia de Seguridad: ocultar secciones completas de CSV y Archivo Histórico fuera de Experto
        ['btn-import-csv-trigger', 'btn-archive-year'].forEach((btnId) => {
            const sec = document.getElementById(btnId)?.closest('.pe-section, .glass-sub-box, .card');
            if (sec && !sec.querySelector('#btn-export-data, #btn-import-trigger')) {
                sec.setAttribute('data-min-mode', 'expert');
            }
        });

        // Evaluar secciones y acordeones vacíos dentro del menú lateral
        const activeRank = getModeRankSafe(resolveSafeMode());
        const drawerEl = document.getElementById('side-drawer');
        if (drawerEl) {
            drawerEl.querySelectorAll('.drawer-accordion-group').forEach((grp) => {
                const subItems = Array.from(grp.querySelectorAll('.drawer-accordion-content .drawer-sub-item'));
                if (subItems.length === 0) return;
                const anySubVisible = subItems.some((item) => isElementAllowedInRank(item, activeRank));
                grp.classList.toggle('lumen-mode-empty-group', !anySubVisible);
            });

            drawerEl.querySelectorAll('.drawer-sec-group').forEach((sec) => {
                const directItems = Array.from(sec.querySelectorAll('.drawer-sec-items > .drawer-item, .drawer-sec-items > .drawer-accordion-group'));
                if (directItems.length === 0) return;
                const anyVisible = directItems.some((item) =>
                    !item.classList.contains('lumen-mode-empty-group') && isElementAllowedInRank(item, activeRank)
                );
                sec.classList.toggle('lumen-mode-empty-group', !anyVisible);
            });
        }
    };

    const syncModeModalSelectionUI = (selectedMode = _selectedModalMode, currentMode = resolveSafeMode()) => {
        const modalEl = document.getElementById('lumen-mode-modal');
        if (!modalEl) return;

        const cleanSel = resolveSafeMode(selectedMode);
        const cleanCur = resolveSafeMode(currentMode);
        _selectedModalMode = cleanSel;

        const defaultBadges = {
            essential: 'Básico',
            intermediate: 'Control',
            expert: 'Completo'
        };

        modalEl.querySelectorAll('#lumen-mode-modal-options [data-mode-card]').forEach((card) => {
            const cardMode = card.getAttribute('data-mode-card');
            const isSel = cardMode === cleanSel;
            const isCur = cardMode === cleanCur;
            card.classList.toggle('is-selected', isSel);
            card.setAttribute('aria-checked', isSel ? 'true' : 'false');

            const badge = document.getElementById(`lumen-mode-badge-${cardMode}`);
            if (badge) {
                badge.classList.remove('is-active', 'is-recommended');
                if (isCur) {
                    badge.textContent = 'Activo';
                    badge.classList.add('is-active');
                } else {
                    badge.textContent = defaultBadges[cardMode] || '';
                }
            }
        });

        modalEl.querySelectorAll('[data-mode-pane]').forEach((pane) => {
            pane.classList.toggle('hidden', pane.getAttribute('data-mode-pane') !== cleanSel);
        });

        const applyBtn = document.getElementById('btn-apply-lumen-mode');
        if (applyBtn) {
            const meta = MODE_COPY[cleanSel] || MODE_COPY.expert;
            applyBtn.textContent = cleanSel === cleanCur
                ? `Mantener ${meta.label}`
                : `Cambiar a ${meta.label}`;
        }
    };

    const syncModeControlsUI = (mode) => {
        const meta = MODE_COPY[mode] || MODE_COPY.expert;

        // 1. Píldora al pie del Menú Lateral (#side-drawer)
        const pillBtn = document.getElementById('drawer-mode-pill');
        const pillLbl = document.getElementById('drawer-mode-pill-label');
        const pillCta = document.getElementById('drawer-mode-pill-cta');
        if (pillBtn) {
            pillBtn.classList.remove('is-essential', 'is-intermediate', 'is-expert');
            pillBtn.classList.add(`is-${mode}`);
        }
        if (pillLbl) pillLbl.textContent = `Modo: ${meta.shortLabel}`;
        if (pillCta) pillCta.textContent = meta.drawerCta;

        // 2. Tarjeta en Mi Perfil (#profile-mode-card)
        const segWrap = document.getElementById('profile-mode-segmented');
        if (segWrap) {
            segWrap.querySelectorAll('[data-mode-opt]').forEach((btn) => {
                const isAct = btn.getAttribute('data-mode-opt') === mode;
                btn.classList.toggle('active', isAct);
                btn.setAttribute('aria-checked', isAct ? 'true' : 'false');
            });
        }
        const noteEl = document.getElementById('profile-mode-card-note');
        if (noteEl) noteEl.textContent = meta.cardNote;

        // 3. Modal comparativo si está abierto
        const modalEl = document.getElementById('lumen-mode-modal');
        if (modalEl && !modalEl.classList.contains('hidden')) {
            syncModeModalSelectionUI(mode, mode);
        }
    };

    window.syncLumenModeDomMarkers = syncLumenModeDomMarkers;

    window.applyLumenMode = (rawMode = null, meta = {}) => {
        const mode = resolveSafeMode(rawMode);
        document.documentElement.setAttribute('data-lumen-mode', mode);
        syncLumenModeDomMarkers();
        syncModeControlsUI(mode);

        const isLocked = Boolean(window.LumenSecurity?.isVaultLocked?.());
        if (!isLocked && meta?.source !== 'boot_early') {
            if (meta?.changed || meta?.refreshDashboard) {
                if (typeof window.LumenAppDashboard?.applyWidgetOrder === 'function') {
                    window.LumenAppDashboard.applyWidgetOrder();
                } else if (typeof applyWidgetOrder === 'function') {
                    applyWidgetOrder();
                }
                if (typeof window.syncProfileWidgetsEntryAndView === 'function') {
                    window.syncProfileWidgetsEntryAndView();
                }
                if (typeof window.syncProfileMenuMeta === 'function') {
                    window.syncProfileMenuMeta();
                }
                if (typeof window.syncLumiContextualChips === 'function') {
                    window.syncLumiContextualChips();
                }
                if (typeof window.updateDashboard === 'function') {
                    window.updateDashboard();
                }
            }
        }

        try {
            window.dispatchEvent(new CustomEvent('lumen:mode-changed', {
                detail: { mode, changed: Boolean(meta?.changed), source: String(meta?.source || 'sync') }
            }));
        } catch (_) {}

        return mode;
    };

    const closeModeModal = (returnToOrigin = false) => {
        const modalEl = document.getElementById('lumen-mode-modal');
        if (!modalEl) return;
        const origin = modalEl.dataset.returnOrigin || '';
        modalEl.classList.add('hidden');
        if (returnToOrigin) {
            if (origin === 'drawer' && typeof window.openSideDrawer === 'function') {
                window.openSideDrawer();
            } else if (origin === 'profile') {
                document.getElementById('profile-modal')?.classList.remove('hidden');
            }
        }
    };

    const LUMEN_MODE_MATRIX_ROWS = Object.freeze([
        {
            title: '1. Privacidad, Bóveda y Diseño',
            core: true,
            ess: '100% Local-First, cifrado AES-256 (PIN, Clave Maestra y biometría), Claro/Oscuro/AMOLED, Estudio de Color, foto, Modo Privacidad y respaldos .lumen.',
            int: 'Todo lo de Esencial + barra inferior personalizable y widgets informativos de escritorio.',
            exp: 'Todo lo de Intermedio + Harmony Studio avanzado, Restauración Selectiva y Cierre de Año.'
        },
        {
            title: '2. Tablero de Inicio (21 Widgets)',
            ess: '9 widgets disponibles (4 activos por defecto: Flujo + Libre Seguro Hoy, Presupuesto, Balance simple y Movimientos recientes).',
            int: '14 widgets (+ Próximos 7 Días, Recurrentes, Gasto Hormiga, Mapa de Calor, Asesor de Tarjeta y Pulso del Día).',
            exp: 'Los 21/21 widgets (+ Proyección 30d, Nómina, CDTs, Activos Fijos, Radar 4x1000/DIAN, CxC y #Tags/Viajes).'
        },
        {
            title: '3. Registro Rápido (+) y Calculadora',
            ess: 'Gasto, Ingreso y Transferencia en COP, calculadora automática (+10% Serv.), botón + Otro y alerta de duplicados.',
            int: 'Plantillas en 1 toque, cuotas TC, Pagar tarjeta/cuota, Pendientes, Split (dividir), Compartido, Reembolso, Repetir y Vuelto.',
            exp: 'Lector local de SMS, Multidivisa (USD/EUR), chips Nómina/Anticipo, #Etiquetas, Fianza + IVA, CxC y cálculo inverso 4x1000.'
        },
        {
            title: '4. Movimientos e Historial',
            ess: 'Listado mensual con totales en vivo, buscador de texto y filtros por tipo.',
            int: 'Filtro de Pendientes agrupados, confirmación y borrado por lote con selección múltiple.',
            exp: 'Filtro combinable por #Etiquetas y Buscador de Años Archivados en IndexedDB.'
        },
        {
            title: '5. Cuentas y Liquidez',
            ess: 'Ahorros, Billetera digital y Efectivo con saldo al día, cuenta favorita y conciliación básica.',
            int: 'Conciliación dual (ajuste silencioso vs. movimiento real) y conversión de ajustes pasados.',
            exp: 'Cuentas Corrientes, gestión del 4x1000 (350 / 65 UVT), modal GMF y cuotas de manejo condicionales.'
        },
        {
            title: '6. Tarjetas de Crédito',
            ess: 'Formulario simple (cupo, saldo y día de pago) con vista clara de disponible y próximo pago.',
            int: 'Fechas de corte, pago mínimo/total, compras diferidas a cuotas y proyección de extractos mensuales.',
            exp: 'Cuadre rápido de extracto, simulador de abono extra, amortización Francesa/Alemana, seguros y exoneraciones.'
        },
        {
            title: '7. Préstamos, Deudas y Cobros',
            ess: 'Préstamos simples (monto, cuota y día de pago) con barra de progreso y registro de pago.',
            int: 'Seguimiento de cuotas pagadas/totales, intereses acumulados e histórico Capital vs. Intereses.',
            exp: 'Deudas a Favor (CxC), cupos rotativos (BNPL con Fianza + IVA), libranzas, educativos, Plan Avalancha y Compra de Cartera.'
        },
        {
            title: '8. Pagos Recurrentes',
            ess: 'Oculto para mantener el tablero simple.',
            int: 'Agenda de gastos fijos, suscripciones e ingresos con reserva en presupuesto y confirmación automática.',
            exp: 'Prorrateo mensual vs. mes de cobro, recurrentes en USD/EUR con TRM y alertas de alza igual o mayor al 10%.'
        },
        {
            title: '9. Ahorro, Bolsillos y CDTs',
            ess: 'Bolsillos de ahorro simples con meta, aportes, retiros y barra de progreso.',
            int: 'Rendimientos de bolsillos, cuota sugerida, ocultar del Balance y Escalera de Emergencia (1–3–6 meses).',
            exp: 'Portafolio de Renta Fija CDT/CDAT (E.A. 360/365 días, retención 4%, causación diaria) y descuento por nómina.'
        },
        {
            title: '10. Presupuesto y Gastos del Mes',
            ess: 'Modo Rápido (tope mensual global o límites simples por categoría) y desglose de gastos del mes.',
            int: 'Subcategorías, Macrogrupos, Rollover, Rebalanceo en 1 toque ("Cubrir sobregiro") e Incluir programados.',
            exp: 'Calibrador automático por medianas históricas y Control Anual Matricial 12M.'
        },
        {
            title: '11. Calendario y Proyección de Caja',
            ess: 'Selector de mes simple en la cabecera de Inicio.',
            int: 'Super-Calendario interactivo con vista de Calor (gastos) y Flujo (+/- diario).',
            exp: 'Vista de Saldo Proyectado futuro, filtro Liquidez vs. Tarjetas y Proyección de Efectivo 30 días.'
        },
        {
            title: '12. Salud Financiera y Cupo',
            ess: 'Puntaje 0–100 con 2 pilares claros: Flujo (ingresos vs. gastos) y Liquidez básica.',
            int: 'Suma el 3.er pilar (Carga de Deuda) y tendencia mensual contra el mes anterior.',
            exp: '4 pilares completos (+ Patrimonio), metas editables, Capacidad de Endeudamiento y Siguiente Mejor Acción (NBA).'
        },
        {
            title: '13. Analítica y Reportes (7 Gráficas)',
            ess: '2 tarjetas clave: Flujo de Caja y Distribución de Gastos.',
            int: '4 tarjetas (+ Resumen Diario 7d/30d y Gasto Hormiga) + exportación PDF simple.',
            exp: 'Las 7 tarjetas (+ Patrimonio Neto, Hoja de Balance y #Tags), PDF Ejecutivo, Paquete Contador DIAN e Importar CSV.'
        },
        {
            title: '14. Asesores y Simuladores (10)',
            ess: 'Resumen de Cierre del Mes.',
            int: '7 asesores: ¿Con qué tarjeta pago?, Compra Inteligente, Refinanciación, Compra de Cartera, Perfil Crediticio, Calculadora de Ahorro y Resumen del Mes.',
            exp: 'Los 10 completos (+ Simulador de Crédito, Banco A vs. Banco B y Simulador/Ruteador del 4x1000).'
        },
        {
            title: '15. Nómina CO, DIAN y Activos Fijos',
            ess: 'Oculto (opera con parámetros legales 2026 seguros internamente).',
            int: 'Vista simplificada de salario mensual/quincenal para alimentar Libre Seguro Hoy.',
            exp: 'Nómina CO completa (Art. 383, Ley 1393, FSP, Salario Integral, Liquidación), Radar DIAN (UVT) y Activos Fijos (SOAT/Predial).'
        },
        {
            title: '16. Modo Viaje, Lumi (57+) y Android',
            ess: 'Lumi con consultas diarias + 2 widgets Android rápidos (4×1 y 2×2).',
            int: 'Modo Viaje aislado + Lumi de tarjetas/cuotas/recurrentes + 4 widgets Android (+ Vencimientos y Pulso 4×2).',
            exp: 'Modo Viaje Pro (35 divisas, multi-destino y gastos en grupo) + Lumi con las 57+ habilidades forenses y tributarias.'
        }
    ]);

    const closeModeMatrixModal = () => {
        const m = document.getElementById('lumen-mode-matrix-modal');
        if (!m) return;
        m.classList.add('hidden');
        m.style.removeProperty('visibility');
        m.style.removeProperty('opacity');
        m.style.removeProperty('pointer-events');
    };

    window.openLumenModeMatrixModal = (initialFilter = 'all') => {
        const welcomeOpen = !document.getElementById('welcome-view')?.classList.contains('hidden');
        if (!welcomeOpen && (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked'))) return;

        let modal = document.getElementById('lumen-mode-matrix-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'lumen-mode-matrix-modal';
            modal.className = 'modal hidden';
            modal.setAttribute('role', 'dialog');
            modal.setAttribute('aria-modal', 'true');
            modal.setAttribute('aria-labelledby', 'lumen-mode-matrix-title');

            modal.innerHTML = `
                <div class="modal-content sim-modal-shell">
                    <div class="sim-sheet-head">
                        <button type="button" id="back-lumen-matrix-btn" class="sim-back-btn" aria-label="Volver" title="Volver">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                        </button>
                        <div class="sim-sheet-head-copy">
                            <h3 id="lumen-mode-matrix-title">Mapa completo de Lumen</h3>
                            <small>16 módulos · Todo es acumulativo y sin borrar datos</small>
                        </div>
                        <button type="button" id="close-lumen-matrix-x" class="sim-close-x" aria-label="Cerrar">✕</button>
                    </div>
                    <div class="sim-sheet-body">
                        <div id="lumen-matrix-filters" class="lumen-matrix-filter-row" role="tablist" aria-label="Filtrar comparativa por nivel">
                            <button type="button" class="lumen-matrix-filter-btn is-active" data-matrix-filter="all" role="tab" aria-selected="true">Todos (16)</button>
                            <button type="button" class="lumen-matrix-filter-btn" data-matrix-filter="essential" role="tab" aria-selected="false">Esencial</button>
                            <button type="button" class="lumen-matrix-filter-btn" data-matrix-filter="intermediate" role="tab" aria-selected="false">+ Interm.</button>
                            <button type="button" class="lumen-matrix-filter-btn" data-matrix-filter="expert" role="tab" aria-selected="false">+ Experto</button>
                        </div>
                        <div id="lumen-matrix-list" class="lumen-matrix-list"></div>
                        <button type="button" id="btn-close-lumen-matrix-footer" class="btn btn-primary" style="width:100%; margin-top:4px;">Entendido, volver a elegir</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);

            modal.addEventListener('click', (ev) => {
                if (ev.target === modal || ev.target.closest('#back-lumen-matrix-btn, #close-lumen-matrix-x, #btn-close-lumen-matrix-footer')) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    closeModeMatrixModal();
                    return;
                }
                const fBtn = ev.target.closest('[data-matrix-filter]');
                if (fBtn) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    renderMatrixRows(fBtn.getAttribute('data-matrix-filter') || 'all');
                }
            });
        }

        const renderMatrixRows = (filterKey) => {
            const cleanFilter = ['all', 'essential', 'intermediate', 'expert'].includes(filterKey) ? filterKey : 'all';
            modal.querySelectorAll('[data-matrix-filter]').forEach((b) => {
                const act = b.getAttribute('data-matrix-filter') === cleanFilter;
                b.classList.toggle('is-active', act);
                b.setAttribute('aria-selected', act ? 'true' : 'false');
            });

            const listEl = modal.querySelector('#lumen-matrix-list');
            if (!listEl) return;
            const esc = window.escapeHtml || ((s) => String(s ?? ''));

            listEl.innerHTML = LUMEN_MODE_MATRIX_ROWS.map((row) => {
                const showEss = cleanFilter === 'all' || cleanFilter === 'essential';
                const showInt = cleanFilter === 'all' || cleanFilter === 'intermediate';
                const showExp = cleanFilter === 'all' || cleanFilter === 'expert';
                const essMuted = /^oculto/i.test(row.ess);
                return `
                    <article class="lumen-matrix-card">
                        <div class="lumen-matrix-card-head">
                            <strong class="lumen-matrix-card-title">${esc(row.title)}</strong>
                            ${row.core ? '<span class="lumen-matrix-core-tag">100% desde Día 1</span>' : ''}
                        </div>
                        <div class="lumen-matrix-tiers">
                            ${showEss ? `<div class="lumen-matrix-tier-row ${essMuted ? 'is-muted' : ''}"><span class="lumen-matrix-tier-pill is-essential">Esencial</span><span>${esc(row.ess)}</span></div>` : ''}
                            ${showInt ? `<div class="lumen-matrix-tier-row"><span class="lumen-matrix-tier-pill is-intermediate">+ Intermedio</span><span>${esc(row.int)}</span></div>` : ''}
                            ${showExp ? `<div class="lumen-matrix-tier-row"><span class="lumen-matrix-tier-pill is-expert">+ Experto</span><span>${esc(row.exp)}</span></div>` : ''}
                        </div>
                    </article>
                `;
            }).join('');

            const scrollBody = modal.querySelector('.sim-sheet-body');
            if (scrollBody) scrollBody.scrollTop = 0;
        };

        renderMatrixRows(initialFilter);
        modal.classList.remove('hidden');
        modal.style.setProperty('z-index', '2920', 'important');
        modal.style.setProperty('visibility', 'visible', 'important');
        modal.style.setProperty('opacity', '1', 'important');
        modal.style.setProperty('pointer-events', 'auto', 'important');
    };

    if (!window._lumenModeMatrixClickBound) {
        window._lumenModeMatrixClickBound = true;
        document.addEventListener('click', (ev) => {
            const matrixBtn = ev.target?.closest?.('[data-open-mode-matrix]');
            if (!matrixBtn) return;
            ev.preventDefault();
            ev.stopPropagation();
            const modeHint = matrixBtn.getAttribute('data-open-mode-matrix');
            window.openLumenModeMatrixModal(modeHint === '1' ? 'all' : (modeHint || 'all'));
        }, true);
    }

    window.openLumenModeSelector = (origin = '') => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        const modalEl = document.getElementById('lumen-mode-modal');
        if (!modalEl) return;

        if (origin === 'drawer' && typeof window.closeSideDrawer === 'function') {
            window.closeSideDrawer();
        }
        const curMode = resolveSafeMode();
        modalEl.dataset.returnOrigin = String(origin || '');
        syncModeModalSelectionUI(curMode, curMode);
        modalEl.classList.remove('hidden');
        const bodyScroll = modalEl.querySelector('.sim-sheet-body');
        if (bodyScroll) bodyScroll.scrollTop = 0;
    };

    window.switchLumenModeFlow = (rawTargetMode, opts = {}) => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) {
            return { ok: false, reason: 'vault_locked' };
        }
        const currentMode = resolveSafeMode();
        const nextMode = resolveSafeMode(rawTargetMode);
        const targetMeta = MODE_COPY[nextMode] || MODE_COPY.expert;
        const curMeta = MODE_COPY[currentMode] || MODE_COPY.expert;

        if (nextMode === currentMode) {
            closeModeModal(false);
            return { ok: true, changed: false, mode: currentMode };
        }

        const commitSwitch = () => {
            const res = typeof window.setLumenMode === 'function'
                ? window.setLumenMode(nextMode, { source: String(opts?.source || 'user') })
                : { ok: false };
            if (res?.ok) {
                closeModeModal(false);
                if (opts?.source === 'lumi') {
                    document.getElementById('lumen-assistant-modal')?.classList.add('hidden');
                }
                showModeToast(`${targetMeta.label} activado`);
            }
            return res;
        };

        const impact = (!opts?.skipConfirm && typeof window.LumenModes?.getDowngradeImpact === 'function')
            ? window.LumenModes.getDowngradeImpact(nextMode)
            : { isDowngrade: false, hasHiddenData: false, hiddenModules: [] };

        if (impact.isDowngrade && impact.hasHiddenData && typeof window.openBentoConfirmModal === 'function') {
            const esc = window.escapeHtml || ((s) => String(s ?? ''));
            const itemsHtml = impact.hiddenModules
                .map((m) => `• <b>${esc(m.label)}</b>${m.count > 1 ? ` (${m.count})` : ''}`)
                .join('<br>');

            window.openBentoConfirmModal({
                title: `Cambiar a ${targetMeta.label}`,
                subtitle: 'Tus datos y saldos permanecen intactos',
                message: `Tienes información registrada en módulos que solo se muestran en niveles superiores:<br><br>${itemsHtml}<br><br><b>No se borrará ningún dato</b> ni cambiarán tus saldos. Esos módulos quedarán ocultos y volverán a aparecer cuando subas de modo.`,
                confirmText: `Cambiar a ${targetMeta.shortLabel}`,
                cancelText: `Seguir en ${curMeta.shortLabel}`,
                danger: false,
                onConfirm: () => {
                    commitSwitch();
                }
            });
            return { ok: true, pendingConfirm: true, mode: currentMode };
        }

        return commitSwitch();
    };

    // Eventos CSP-safe (sin manejadores inline)
    document.addEventListener('click', (ev) => {
        if (ev.target.closest('#drawer-mode-pill')) {
            ev.preventDefault();
            ev.stopPropagation();
            window.openLumenModeSelector('drawer');
            return;
        }
        const matrixBtn = ev.target.closest('[data-open-mode-matrix]');
        if (matrixBtn) {
            ev.preventDefault();
            ev.stopPropagation();
            const modeHint = matrixBtn.getAttribute('data-open-mode-matrix');
            window.openLumenModeMatrixModal(modeHint === '1' ? 'all' : (modeHint || 'all'));
            return;
        }
        if (ev.target.closest('#btn-open-mode-compare')) {
            ev.preventDefault();
            ev.stopPropagation();
            window.openLumenModeSelector('profile');
            return;
        }
        const segBtn = ev.target.closest('#profile-mode-segmented [data-mode-opt]');
        if (segBtn) {
            ev.preventDefault();
            ev.stopPropagation();
            const chosen = segBtn.getAttribute('data-mode-opt');
            if (chosen) window.switchLumenModeFlow(chosen, { source: 'profile' });
            return;
        }
        const cardBtn = ev.target.closest('#lumen-mode-modal-options [data-mode-card]');
        if (cardBtn) {
            if (ev.target.closest('.lumen-mode-details')) return;
            ev.preventDefault();
            ev.stopPropagation();
            syncModeModalSelectionUI(cardBtn.getAttribute('data-mode-card'), resolveSafeMode());
            return;
        }
        if (ev.target.closest('#btn-apply-lumen-mode')) {
            ev.preventDefault();
            ev.stopPropagation();
            window.switchLumenModeFlow(_selectedModalMode, { source: 'modal' });
            return;
        }
        if (ev.target.closest('#back-lumen-mode-btn')) {
            ev.preventDefault();
            ev.stopPropagation();
            closeModeModal(true);
            return;
        }
        if (ev.target.closest('#close-lumen-mode-x')) {
            ev.preventDefault();
            ev.stopPropagation();
            closeModeModal(false);
            return;
        }
        const modeModal = document.getElementById('lumen-mode-modal');
        if (modeModal && ev.target === modeModal) {
            ev.stopPropagation();
            closeModeModal(false);
        }
    });

    // Sincronización automática al abrir menú lateral o Perfil, y cierre Fail-Closed al bloquear bóveda
    document.addEventListener('click', (ev) => {
        if (ev.target.closest('#open-drawer-btn, #profile-trigger-btn')) {
            requestAnimationFrame(() => {
                syncLumenModeDomMarkers();
                syncModeControlsUI(resolveSafeMode());
            });
        }
    }, true);

    window.addEventListener('lumen:vault-locked', () => {
        closeModeMatrixModal();
        closeModeModal(false);
    });

    // Aplicación temprana para evitar destellos y segunda pasada tras bootApp()
    window.applyLumenMode(resolveSafeMode(), { source: 'boot_early' });
    const runBootModeSync = () => {
        window.applyLumenMode(resolveSafeMode(), { source: 'boot' });
        [80, 550].forEach((ms) => {
            setTimeout(() => {
                syncLumenModeDomMarkers();
                syncModeControlsUI(resolveSafeMode());
            }, ms);
        });
    };
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', runBootModeSync, { once: true });
    } else {
        runBootModeSync();
    }
})();

/* === LUMEN R26: UNIVERSAL SCROLL RESET + SURCHARGE IN DRAWER === */
(() => {
    // 0. Limpiar registro tecnico de errores de compilaciones anteriores (evita mostrar logs viejos ya corregidos)
    try {
        const CUR_BUILD_TAG = '2.3.2';
        if (localStorage.getItem('lumen_diag_build_ver') !== CUR_BUILD_TAG) {
            window.LumenSecurity?.clearTechErrorLog?.();
            try { localStorage.removeItem('lumen_tech_diag_v1'); } catch (_) {}
            Object.keys(localStorage).forEach((k) => {
                if (/^lumen.*(diag|err|error)/i.test(k) && k !== 'lumen_diag_build_ver') {
                    try { localStorage.removeItem(k); } catch (_) {}
                }
            });
            localStorage.setItem('lumen_diag_build_ver', CUR_BUILD_TAG);
        }
    } catch (_) {}

    // 1. Reset silencioso de scroll: se ejecuta SOLO cuando la ventana YA quedo oculta (cero auto-scroll visible al cerrar)
    //    y al reabrir #profile-modal reinicia #profile-main-view antes del primer pintado.
    const SCROLL_CHILD_SEL = '.modal-content, .sim-sheet-body, .tx-form-scroll, .profile-body, .profile-menu-list, .bento-picker-scroll, .full-cal-scroll, .qs-wizard-body, .qs-body-scroll, #account-detail-view, #accounts-list-view';
    const resetElScrollQuiet = (rootEl) => {
        if (!rootEl || rootEl.id === 'lumen-assistant-modal') return;
        if (typeof rootEl.scrollTop === 'number' && rootEl.scrollTop !== 0) rootEl.scrollTop = 0;
        rootEl.querySelectorAll(SCROLL_CHILD_SEL).forEach((sc) => {
            if (sc.closest('#lumen-assistant-modal')) return;
            if (sc.scrollTop !== 0) sc.scrollTop = 0;
        });
    };

    const trackedScrollNodes = new WeakMap();
    const scrollClassObs = new MutationObserver((mutations) => {
        for (const m of mutations) {
            const el = m.target;
            if (!el || el.nodeType !== 1 || el.id === 'lumen-assistant-modal') continue;
            const wasHidden = trackedScrollNodes.get(el);
            const isHidden = el.classList.contains('hidden');
            if (wasHidden !== isHidden) {
                trackedScrollNodes.set(el, isHidden);
                if (isHidden) {
                    // Al ocultarse ya no se ve: dejar todo en 0 para la proxima apertura
                    resetElScrollQuiet(el);
                } else {
                    // Al abrirse, corregir sincronamente en el mismo tick (sin rAF visible)
                    resetElScrollQuiet(el);
                }
            }
        }
    });

    const observeScrollLayer = (el) => {
        if (!el || el.nodeType !== 1 || el.id === 'lumen-assistant-modal' || trackedScrollNodes.has(el)) return;
        trackedScrollNodes.set(el, el.classList.contains('hidden'));
        scrollClassObs.observe(el, { attributes: true, attributeFilter: ['class'] });
    };

    const bindAllScrollLayers = () => {
        document.querySelectorAll('.modal, #profile-modal .profile-body, #profile-main-view, #account-detail-view, #accounts-list-view').forEach(observeScrollLayer);
    };
    bindAllScrollLayers();

    if (document.body) {
        new MutationObserver((muts) => {
            for (const m of muts) {
                m.addedNodes.forEach((n) => {
                    if (n && n.nodeType === 1 && n.classList?.contains('modal')) {
                        observeScrollLayer(n);
                    }
                });
            }
        }).observe(document.body, { childList: true });
    }
    const profContentForScroll = document.querySelector('#profile-modal .modal-content');
    if (profContentForScroll) {
        new MutationObserver((muts) => {
            for (const m of muts) {
                m.addedNodes.forEach((n) => {
                    if (n && n.nodeType === 1 && n.classList?.contains('profile-body')) {
                        observeScrollLayer(n);
                    }
                });
            }
        }).observe(profContentForScroll, { childList: true });
    }

    // 2. Reubicar "#tx-expense-surcharge-box" dentro de "Opciones adicionales" para despejar el registro rapido
    const relocateExpenseSurchargeIntoDrawer = () => {
        const surBox = document.getElementById('tx-expense-surcharge-box');
        const advBody = document.querySelector('#transaction-modal .tx-advanced-drawer-body');
        if (surBox && advBody && !advBody.contains(surBox)) {
            let grp = document.getElementById('tx-adv-surcharge-group');
            if (!grp) {
                grp = document.createElement('div');
                grp.id = 'tx-adv-surcharge-group';
                grp.className = 'tx-adv-group';
                advBody.appendChild(grp);
            }
            grp.appendChild(surBox);
        }
        const grpEl = document.getElementById('tx-adv-surcharge-group');
        if (grpEl && surBox) {
            const isExp = (document.getElementById('type')?.value || 'expense') === 'expense';
            grpEl.classList.toggle('hidden', !isExp);
        }
    };

    const scheduleRelocate = () => setTimeout(relocateExpenseSurchargeIntoDrawer, 40);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scheduleRelocate, { once: true });
    } else {
        scheduleRelocate();
    }
    document.addEventListener('lumen:tx-modal-open', scheduleRelocate);
    document.getElementById('type')?.addEventListener('change', scheduleRelocate);

    // 3. Refrescar Hero Card de Moneda tras Guardar Valores o Consultar USD/EUR
    document.getElementById('btn-save-rates')?.addEventListener('click', () => setTimeout(() => window.syncProfileEditorialHeroes?.(), 60));
    document.getElementById('btn-sync-rates')?.addEventListener('click', () => {
        setTimeout(() => window.syncProfileEditorialHeroes?.(), 900);
        setTimeout(() => window.syncProfileEditorialHeroes?.(), 2600);
    });
})();

window.addEventListener('lumen:autocomplete-cleared', () => {
    ['tx-freq-desc-chips', 'tx-recent-merchants-chips'].forEach((cid) => {
        const el = document.getElementById(cid);
        if (el) { el.innerHTML = ''; el.classList.add('hidden'); }
    });
});
