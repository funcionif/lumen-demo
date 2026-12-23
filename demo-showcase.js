// ============================================================================
// LUMEN - MODO VITRINA / DEMO INTERACTIVA WEB (v2.3.1 Editorial)
// Cargar SOLO en el sitio web de demostración, justo después de demo-data.js
// y ANTES de security.js, theme.js y core.js. NUNCA incluir en Android/iOS.
// ============================================================================
(function initLumenWebShowcase() {
    'use strict';

    const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.funcionif.lumen';
    const IS_LAUNCH_PROMO_ACTIVE = Date.now() < Date.UTC(2027, 0, 6, 0, 0, 0);
    const PLAY_STORE_CTA_TEXT = IS_LAUNCH_PROMO_ACTIVE
        ? 'Obtener Lumen ($14.900 · 50% OFF)'
        : 'Obtener Lumen ($29.900)';
    const DEMO_BAR_TITLE_TEXT = IS_LAUNCH_PROMO_ACTIVE ? 'Modo Demo • 50% OFF' : 'Modo Demo • v2.3.1';
    const DEMO_BAR_SUB_TEXT = IS_LAUNCH_PROMO_ACTIVE ? 'Antes $29.900 · Hasta 5 ene 2027' : 'Datos ficticios en memoria';
    const DEMO_BAR_CTA_TEXT = IS_LAUNCH_PROMO_ACTIVE ? 'Obtener ($14.900)' : 'Obtener App';
    const DEMO_CARD_SUB_TEXT = IS_LAUNCH_PROMO_ACTIVE ? '$14.900 hasta 5 ene (antes $29.900)' : 'Un solo pago de por vida';
    const DEMO_CARD_CTA_TEXT = IS_LAUNCH_PROMO_ACTIVE ? '50% OFF' : 'Obtener App';
    const DEMO_APP_VERSION = '2.3.1.1';

    if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) {
        return;
    }

    const bundle = window.LUMEN_DEMO_BUNDLE;
    if (!bundle || typeof bundle !== 'object') {
        console.warn('[Lumen Demo] No se encontró window.LUMEN_DEMO_BUNDLE.');
        return;
    }

    window.LUMEN_IS_WEB_DEMO = true;

    // 1. SANDBOX 100% EN MEMORIA RAM (no persiste en localStorage ni en IndexedDB)
    const ramStore = new Map();

    const getCurrMonthId = () => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    };

    const seedRamStore = () => {
        ramStore.clear();
        const currMonthId = getCurrMonthId();
        const basePrefs = (bundle.finances && typeof bundle.finances.preferences === 'object')
            ? bundle.finances.preferences
            : {};

        const demoFinances = Object.assign({}, bundle.finances || {}, {
            tripMode: {
                active: false,
                name: '',
                tag: '',
                budget: 0,
                isolateBudget: true,
                linkedPocketId: null,
                isShared: false,
                companionName: ''
            },
            preferences: Object.assign({}, basePrefs, {
                starterGuideDismissed: true,
                showStarterGuide: false,
                hasExportedBackup: true
            })
        });

        ramStore.set('myFinances', JSON.stringify(demoFinances));
        if (bundle.salary) ramStore.set('myFinancesSalary', JSON.stringify(bundle.salary));
        if (bundle.taxParams) ramStore.set('myFinancesTaxParams', JSON.stringify(bundle.taxParams));
        if (Array.isArray(bundle.cdts)) ramStore.set('lumen_cdts_v1', JSON.stringify(bundle.cdts));

        ramStore.set('myFinancesAuth', JSON.stringify({
            name: (bundle.auth && bundle.auth.name) ? bundle.auth.name : 'Lumi Demo',
            pinEnabled: false,
            vaultVersion: 0,
            pinLength: null,
            secretMode: null,
            biometricEnabled: false,
            biometricCredId: null
        }));

        ramStore.set('myFinancesTheme', bundle.theme || 'lumen');
        ramStore.set('myFinancesColorMode', bundle.colorMode || 'auto');

        // Aterrizar directo en el Dashboard v2.3.1 sin modales promocionales ni guías iniciales
        ramStore.set('myFinancesAutoRecapSeenMonth', currMonthId);
        ramStore.set('myFinancesRecapDismissedMonth', currMonthId);
        ramStore.set('myFinancesLastSeenVersion', DEMO_APP_VERSION);
        ramStore.set('lumenRebrandSeen_v1', 'true');
        ramStore.set('myFinancesBioBannerSeen', 'true');
        ramStore.set('myFinancesCoachmarksDone', 'true');
        ramStore.set('lumen_release_lumi_v1', '1');
        ramStore.set('lumiReleaseBannerSeen_v1', '1');
        ramStore.set('lumi_release_banner_seen_v1', '1');
        ramStore.set('lumen_lumi_bubble_seen', '1');
    };

    seedRamStore();

    try {
        const nativeLocal = window.localStorage;
        const proto = Storage.prototype;
        const origGet = proto.getItem;
        const origSet = proto.setItem;
        const origRem = proto.removeItem;
        const origClr = proto.clear;
        const origKey = proto.key;
        const origLenDesc = Object.getOwnPropertyDescriptor(proto, 'length');

        proto.getItem = function (k) {
            if (this === nativeLocal) {
                const keyStr = String(k);
                return ramStore.has(keyStr) ? ramStore.get(keyStr) : null;
            }
            return origGet.call(this, k);
        };

        proto.setItem = function (k, v) {
            if (this === nativeLocal) {
                ramStore.set(String(k), String(v));
                return;
            }
            return origSet.call(this, k, v);
        };

        proto.removeItem = function (k) {
            if (this === nativeLocal) {
                ramStore.delete(String(k));
                return;
            }
            return origRem.call(this, k);
        };

        proto.clear = function () {
            if (this === nativeLocal) {
                ramStore.clear();
                return;
            }
            return origClr.call(this);
        };

        proto.key = function (idx) {
            if (this === nativeLocal) {
                const keys = Array.from(ramStore.keys());
                return keys[idx] !== undefined ? keys[idx] : null;
            }
            return origKey.call(this, idx);
        };

        if (origLenDesc && origLenDesc.configurable) {
            Object.defineProperty(proto, 'length', {
                configurable: true,
                get: function () {
                    if (this === nativeLocal) return ramStore.size;
                    return origLenDesc.get ? origLenDesc.get.call(this) : 0;
                }
            });
        }
    } catch (err) {
        console.warn('[Lumen Demo] Fallback de sandbox:', err);
    }

    // 2. DESACTIVAR SERVICE WORKER Y CACHÉ OFFLINE EN LA DEMO WEB
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations()
            .then((regs) => regs.forEach((r) => r.unregister().catch(() => {})))
            .catch(() => {});
        try {
            const dummyReg = {
                waiting: null,
                installing: null,
                active: null,
                addEventListener: function () {},
                removeEventListener: function () {},
                update: function () { return Promise.resolve(); },
                unregister: function () { return Promise.resolve(true); }
            };
            navigator.serviceWorker.register = function () {
                return Promise.resolve(dummyReg);
            };
        } catch (_) {}
    }
    if ('caches' in window) {
        caches.keys()
            .then((names) => names.forEach((n) => {
                if (/^lumen-/i.test(n)) caches.delete(n).catch(() => {});
            }))
            .catch(() => {});
    }

    // 3. HOOKS DE DEMO: ARCHIVO 2025 EN RAM + SILENCIAR REVISIÓN AUTOMÁTICA Y SOBRANTES
    const demoArchived2025 = Array.isArray(bundle.archivedTransactions) ? bundle.archivedTransactions : [];
    const applyDemoRuntimeHooks = () => {
        if (demoArchived2025.length > 0) {
            window.getArchivedTransactions = async (targetYear = null) => {
                if (!targetYear) return demoArchived2025.map((t) => ({ ...t }));
                const prefix = `${targetYear}-`;
                return demoArchived2025
                    .filter((t) => String(t.monthId || '').startsWith(prefix))
                    .map((t) => ({ ...t }));
            };
        }

        window.renderUnassignedSurplusBanner = () => {
            document.getElementById('unassigned-surplus-banner')?.remove();
        };
        window.scheduleAutoRecurringReviewModal = () => {
            document.getElementById('auto-recurring-review-modal')?.remove();
        };

        document.getElementById('unassigned-surplus-banner')?.remove();
        document.getElementById('proactive-recap-banner')?.remove();
        document.getElementById('auto-recurring-review-modal')?.remove();
        document.getElementById('lumen-starter-guide-card')?.remove();
    };

    // 4. INVITACIÓN A GOOGLE PLAY PARA FUNCIONES EXCLUSIVAS DE LA APP COMPLETA
    const openDemoPlayPrompt = (featureLabel) => {
        const title = 'Disponible en la App Lumen';
        const promoClause = IS_LAUNCH_PROMO_ACTIVE
            ? 'Por lanzamiento llévala con <b>50% OFF por $14.900 COP</b> (antes $29.900 · único pago de por vida hasta el 5 de enero de 2027, sin suscripciones).'
            : '(<b>un solo pago de por vida</b>, sin suscripciones ni mensualidades).';
        const message = `Estás explorando la demo interactiva con datos ficticios que se reinician al recargar.<br><br>La función <b>${featureLabel}</b> y la bóveda cifrada local están incluidas en la <b>App Lumen</b>. ${promoClause}`;

        if (typeof window.openBentoConfirmModal === 'function') {
            window.openBentoConfirmModal({
                title,
                subtitle: 'Modo Demo • Datos temporales de prueba',
                message,
                confirmText: PLAY_STORE_CTA_TEXT,
                cancelText: 'Seguir probando',
                danger: false,
                onConfirm: () => {
                    window.open(PLAY_STORE_URL, '_blank', 'noopener,noreferrer');
                }
            });
        } else {
            window.open(PLAY_STORE_URL, '_blank', 'noopener,noreferrer');
        }
    };

    // 5. BARRA EDITORIAL SÓLIDA DEBAJO DE .top-bar (z-index 890: debajo de modales y menú lateral)
    const mountDemoShowcaseUI = () => {
        applyDemoRuntimeHooks();

        [
            'lumi-release-banner-overlay',
            'bio-update-modal',
            'gmf-welcome-modal',
            'lumen-update-modal',
            'auto-recurring-review-modal'
        ].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.classList.add('hidden');
        });

        if (document.getElementById('lumen-demo-showcase-bar')) return;

        const styleEl = document.createElement('style');
        styleEl.id = 'lumen-demo-showcase-style';
        styleEl.textContent = `
            #unassigned-surplus-banner,
            #proactive-recap-banner,
            #auto-recurring-review-modal,
            #lumi-release-banner-overlay,
            #lumen-starter-guide-card {
                display: none !important;
            }

            body:not(.app-locked) {
                padding-top: calc(var(--lumen-demo-top, calc(var(--header-h, 58px) + env(safe-area-inset-top, 0px))) + var(--lumen-demo-bar-h, 46px) + 0.5rem) !important;
            }

            #lumen-demo-showcase-bar {
                position: fixed;
                top: var(--lumen-demo-top, calc(var(--header-h, 58px) + env(safe-area-inset-top, 0px)));
                left: 0;
                right: 0;
                z-index: 890;
                background-color: var(--hero-bg, #0B0F19);
                background-image: var(--hero-surface, none);
                color: var(--hero-ink, #F8FAFC);
                border-bottom: 1px solid var(--hero-divider, rgba(255, 255, 255, 0.14));
                font-family: inherit;
                box-sizing: border-box;
                padding: 7px 14px;
            }

            html:has(#lumen-splash-screen:not(.splash-hide)) #lumen-demo-showcase-bar,
            body.app-locked #lumen-demo-showcase-bar {
                opacity: 0 !important;
                visibility: hidden !important;
                pointer-events: none !important;
            }

            .lumen-demo-inner {
                width: 100%;
                max-width: 540px;
                margin: 0 auto;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
            }

            .lumen-demo-left {
                display: flex;
                align-items: center;
                gap: 8px;
                min-width: 0;
                flex: 1;
            }

            .lumen-demo-dot {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                background-color: #00C49F;
                flex-shrink: 0;
            }

            .lumen-demo-copy {
                display: flex;
                flex-direction: column;
                min-width: 0;
                line-height: 1.18;
            }

            .lumen-demo-title {
                font-size: 0.75rem;
                font-weight: 800;
                color: var(--hero-ink, #F8FAFC);
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .lumen-demo-sub {
                font-size: 0.6562rem;
                font-weight: 600;
                color: var(--hero-muted, rgba(248, 250, 252, 0.76));
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .lumen-demo-actions {
                display: flex;
                align-items: center;
                gap: 6px;
                flex-shrink: 0;
            }

            #btn-lumen-demo-reset {
                appearance: none;
                -webkit-appearance: none;
                background-color: var(--hero-pill-bg, rgba(255, 255, 255, 0.14));
                color: var(--hero-ink, #F8FAFC);
                border: 1px solid var(--hero-divider, rgba(255, 255, 255, 0.24));
                border-radius: 999px;
                padding: 5px 10px;
                font-family: inherit;
                font-size: 0.6875rem;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
            }

            #btn-lumen-demo-cta {
                background-color: #00C49F;
                color: #052E24;
                border: 1px solid rgba(5, 46, 36, 0.12);
                border-radius: 999px;
                padding: 6px 12px;
                font-size: 0.7188rem;
                font-weight: 800;
                text-decoration: none;
                white-space: nowrap;
            }

            #lumen-demo-drawer-card,
            #lumen-demo-profile-card {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 10px 12px;
                border-radius: 14px;
                background-color: var(--surface-subtle);
                border: 1px solid var(--border-color);
                border-left: 3px solid var(--accent);
                box-sizing: border-box;
                width: 100%;
                flex-shrink: 0;
            }

            #lumen-demo-drawer-card {
                margin: 8px 0 4px 0;
            }

            #lumen-demo-profile-card {
                margin: 0 0 10px 0;
            }

            .lumen-demo-drawer-left {
                display: flex;
                align-items: center;
                gap: 8px;
                min-width: 0;
                flex: 1;
            }

            .lumen-demo-drawer-title {
                display: block;
                font-size: 0.75rem;
                font-weight: 800;
                color: var(--text-main);
                line-height: 1.2;
            }

            .lumen-demo-drawer-sub {
                display: block;
                font-size: 0.6562rem;
                font-weight: 600;
                color: var(--text-muted);
                line-height: 1.25;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            #btn-lumen-demo-drawer-cta,
            #btn-lumen-demo-profile-cta {
                background-color: var(--accent-soft);
                color: var(--accent-text, var(--accent));
                border: 1px solid var(--accent-border);
                border-radius: 999px;
                padding: 5px 10px;
                font-size: 0.6875rem;
                font-weight: 800;
                text-decoration: none;
                white-space: nowrap;
                flex-shrink: 0;
            }

            .lumen-demo-cookie-link {
                appearance: none;
                -webkit-appearance: none;
                background: none;
                border: 0;
                padding: 0;
                margin: 0;
                font: inherit;
                color: var(--accent);
                text-decoration: underline;
                cursor: pointer;
            }
        `;
        document.head.appendChild(styleEl);

        const bar = document.createElement('div');
        bar.id = 'lumen-demo-showcase-bar';
        bar.setAttribute('role', 'region');
        bar.setAttribute('aria-label', 'Barra fija de demostración interactiva');
        bar.innerHTML = `
            <div class="lumen-demo-inner">
                <div class="lumen-demo-left">
                    <span class="lumen-demo-dot"></span>
                    <div class="lumen-demo-copy">
                        <span class="lumen-demo-title">${DEMO_BAR_TITLE_TEXT}</span>
                        <span class="lumen-demo-sub">${DEMO_BAR_SUB_TEXT}</span>
                    </div>
                </div>
                <div class="lumen-demo-actions">
                    <button type="button" id="btn-lumen-demo-reset" title="Restaurar datos de prueba">Reiniciar</button>
                    <a id="btn-lumen-demo-cta" href="${PLAY_STORE_URL}" target="_blank" rel="noopener noreferrer">${DEMO_BAR_CTA_TEXT}</a>
                </div>
            </div>
        `;
        document.body.appendChild(bar);

        const syncDemoBarMetrics = () => {
            const topBar = document.querySelector('.top-bar');
            if (topBar) {
                const rect = topBar.getBoundingClientRect();
                if (rect.height > 0) {
                    const bottomPx = Math.round(rect.bottom > 0 ? rect.bottom : rect.height);
                    document.documentElement.style.setProperty('--lumen-demo-top', `${bottomPx}px`);
                }
            }
            const barRect = bar.getBoundingClientRect();
            if (barRect.height > 0) {
                document.documentElement.style.setProperty('--lumen-demo-bar-h', `${Math.round(barRect.height)}px`);
            }
        };

        syncDemoBarMetrics();
        requestAnimationFrame(syncDemoBarMetrics);
        setTimeout(syncDemoBarMetrics, 150);
        setTimeout(syncDemoBarMetrics, 500);
        window.addEventListener('resize', syncDemoBarMetrics, { passive: true });
        window.addEventListener('orientationchange', () => setTimeout(syncDemoBarMetrics, 120), { passive: true });

        if (typeof ResizeObserver === 'function') {
            const ro = new ResizeObserver(syncDemoBarMetrics);
            const topBarEl = document.querySelector('.top-bar');
            if (topBarEl) ro.observe(topBarEl);
            ro.observe(bar);
        }

        const drawerScrollEl = document.querySelector('#side-drawer .drawer-scroll');
        if (drawerScrollEl && !document.getElementById('lumen-demo-drawer-card')) {
            const drawerCard = document.createElement('div');
            drawerCard.id = 'lumen-demo-drawer-card';
            drawerCard.innerHTML = `
                <div class="lumen-demo-drawer-left">
                    <span class="lumen-demo-dot"></span>
                    <div style="min-width:0;">
                        <span class="lumen-demo-drawer-title">Modo Demo</span>
                        <span class="lumen-demo-drawer-sub">${DEMO_CARD_SUB_TEXT} · <button type="button" class="lumen-demo-cookie-link" data-lumen-cookie-prefs="1">Cookies</button></span>
                    </div>
                </div>
                <a id="btn-lumen-demo-drawer-cta" href="${PLAY_STORE_URL}" target="_blank" rel="noopener noreferrer">${DEMO_CARD_CTA_TEXT}</a>
            `;
            drawerScrollEl.prepend(drawerCard);
        }

        const profileMainViewEl = document.getElementById('profile-main-view');
        if (profileMainViewEl && !document.getElementById('lumen-demo-profile-card')) {
            const profileCard = document.createElement('div');
            profileCard.id = 'lumen-demo-profile-card';
            profileCard.innerHTML = `
                <div class="lumen-demo-drawer-left">
                    <span class="lumen-demo-dot"></span>
                    <div style="min-width:0;">
                        <span class="lumen-demo-drawer-title">Perfil en Modo Demo</span>
                        <span class="lumen-demo-drawer-sub">${DEMO_CARD_SUB_TEXT} · <button type="button" class="lumen-demo-cookie-link" data-lumen-cookie-prefs="1">Cookies</button></span>
                    </div>
                </div>
                <a id="btn-lumen-demo-profile-cta" href="${PLAY_STORE_URL}" target="_blank" rel="noopener noreferrer">${DEMO_CARD_CTA_TEXT}</a>
            `;
            profileMainViewEl.prepend(profileCard);
        }

        document.getElementById('btn-lumen-demo-reset')?.addEventListener('click', () => {
            window.location.reload();
        });

        const blockedButtons = {
            '#btn-export-data': 'Exportar respaldos cifrados (.lumen)',
            '#btn-import-trigger': 'Importar respaldos personales',
            'label[for="import-file-input"]': 'Importar respaldos personales',
            '#btn-import-csv-trigger': 'Importar extractos CSV',
            'label[for="import-csv-input"]': 'Importar extractos CSV',
            '#btn-export-accountant-csv': 'Paquete Contador DIAN (.lumen-csv)',
            '#btn-decrypt-accountant-csv': 'Desbloquear Paquete Contador',
            '#btn-archive-year': 'Cierre y archivado de año',
            '#btn-wipe-data': 'Reiniciar base de datos local',
            '#btn-wipe-data-fallback': 'Reiniciar base de datos local',
            '#btn-lock-app-profile': 'Bloqueo con PIN y Biometría',
            '#btn-continue-trip-setup': 'Modo Viaje Multi-Destino y Gastos en Grupo'
        };

        document.addEventListener('click', (e) => {
            if (e.target.closest('#drawer-share-app')) {
                e.preventDefault();
                e.stopImmediatePropagation();
                if (typeof window.closeSideDrawer === 'function') {
                    window.closeSideDrawer();
                } else {
                    document.getElementById('side-drawer')?.classList.add('closed');
                    document.getElementById('side-drawer-backdrop')?.classList.add('hidden');
                    document.body.classList.remove('drawer-open');
                }

                const demoShareUrl = 'https://www.funcionif.co/lumen-demo/';
                const sharePromoLine = IS_LAUNCH_PROMO_ACTIVE
                    ? 'Descarga la App Lumen en Google Play (50% OFF de lanzamiento por $14.900 COP hasta el 5 de enero de 2027 · único pago de por vida):'
                    : 'Descarga la App Lumen en Google Play (un solo pago de por vida, sin suscripciones):';
                const shareText = `Conoce *Lumen*, una app colombiana para manejar tus finanzas personales, tarjetas, nómina y 4x1000 de forma 100% privada (sin conectar claves bancarias).\n\nPrueba la demo interactiva aquí (sin registro):\n${demoShareUrl}\n\n${sharePromoLine}\n${PLAY_STORE_URL}`;

                if (navigator.share) {
                    navigator.share({
                        title: 'Lumen • Finanzas Personales',
                        text: shareText
                    }).catch(() => {});
                } else if (navigator.clipboard) {
                    navigator.clipboard.writeText(shareText)
                        .then(() => window.showLumenToast?.('Mensaje de invitación copiado al portapapeles.', 'success'))
                        .catch(() => {});
                }
                return;
            }

            for (const [selector, label] of Object.entries(blockedButtons)) {
                if (e.target.closest(selector)) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    if (selector === '#btn-continue-trip-setup') {
                        document.getElementById('trip-mode-modal')?.classList.add('hidden');
                    }
                    openDemoPlayPrompt(label);
                    return;
                }
            }
        }, true);

        document.addEventListener('submit', (e) => {
            if (e.target && e.target.id === 'profile-pin-form') {
                e.preventDefault();
                e.stopImmediatePropagation();
                openDemoPlayPrompt('Bóveda cifrada AES-256 con PIN y Biometría');
            } else if (e.target && e.target.id === 'trip-mode-form') {
                e.preventDefault();
                e.stopImmediatePropagation();
                document.getElementById('trip-mode-modal')?.classList.add('hidden');
                openDemoPlayPrompt('Modo Viaje Multi-Destino y Gastos en Grupo');
            }
        }, true);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            mountDemoShowcaseUI();
            setTimeout(applyDemoRuntimeHooks, 150);
            setTimeout(applyDemoRuntimeHooks, 550);
        });
    } else {
        mountDemoShowcaseUI();
        setTimeout(applyDemoRuntimeHooks, 150);
        setTimeout(applyDemoRuntimeHooks, 550);
    }
})();