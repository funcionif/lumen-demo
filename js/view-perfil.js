// ============================================================
// JS/VIEW-PERFIL.JS — IDENTIDAD DE PERFIL, NIVEL DE USO Y CUENTA (v2.3.1)
// Propósito único: Separar Mi Perfil (Foto, Nombre, Modo de Uso y base
// extensible para Cuenta Google / Sincronización) de Personalización Visual.
// 100% Local-First · Cero <style> inyectados · 100% CSP-Safe.
// ============================================================
(() => {
    'use strict';

    const ACCOUNT_VIEW_ID = 'profile-account-view';
    const registeredProviders = new Map();
    let _syncingPerfil = false;

    const MODE_BADGE_LABELS = Object.freeze({
        essential: 'Esencial',
        intermediate: 'Intermedio',
        expert: 'Experto'
    });

    const isVaultLockedNow = () => Boolean(
        globalThis.LumenSecurity?.isVaultLocked?.() ||
        document.body?.classList?.contains('app-locked')
    );

    const getSafeCurrentMode = () => {
        if (typeof globalThis.getLumenMode === 'function') {
            return globalThis.getLumenMode();
        }
        return document.documentElement.getAttribute('data-lumen-mode') || 'expert';
    };

    const getStoredAuthSnapshot = () => {
        if (typeof authData !== 'undefined' && authData && typeof authData === 'object') {
            return authData;
        }
        try {
            const raw = localStorage.getItem('myFinancesAuth');
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    };

    const isValidAvatarUrl = (val) => (
        typeof val === 'string' &&
        /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(val) &&
        val.length <= 280000
    );

    const setAttrIfChanged = (el, attr, val) => {
        if (el && el.getAttribute(attr) !== val) {
            el.setAttribute(attr, val);
        }
    };

    const setTextIfChanged = (el, val) => {
        if (el && el.textContent !== val) {
            el.textContent = val;
        }
    };

    const getIdentitySnapshot = () => {
        const auth = getStoredAuthSnapshot();
        const fullName = String(auth?.name || 'Usuario').trim() || 'Usuario';
        const firstName = fullName.split(/\s+/)[0] || 'Usuario';
        const initial = fullName.charAt(0).toUpperCase() || 'U';
        const avatar = isValidAvatarUrl(auth?.avatar) ? auth.avatar : '';
        const uiMode = getSafeCurrentMode();
        const linkedProvider = (auth?.linkedProvider && typeof auth.linkedProvider === 'object')
            ? {
                id: String(auth.linkedProvider.id || 'local'),
                email: String(auth.linkedProvider.email || ''),
                lastSyncAt: Number(auth.linkedProvider.lastSyncAt || 0) || null
            }
            : { id: 'local', email: '', lastSyncAt: null };

        return Object.freeze({
            fullName,
            firstName,
            initial,
            hasAvatar: Boolean(avatar),
            uiMode,
            pinEnabled: Boolean(auth?.pinEnabled),
            biometricEnabled: Boolean(auth?.biometricEnabled),
            linkedProvider
        });
    };

    const containsVisualThemeControls = (el) => {
        if (!el || el.id === 'profile-theme-view') return true;
        return Boolean(
            el.querySelector(
                '#harmony-studio-mount, #profile-enable-animations, [data-color-mode], [data-theme], [id*="anim"], [id*="harmony"], [class*="theme-mode"], [class*="color-mode"]'
            )
        );
    };

    const findDedicatedIdentityBox = (controlEl, themeView) => {
        if (!controlEl || !themeView || !themeView.contains(controlEl)) return null;
        let candidate = null;
        let curr = controlEl.parentElement;
        while (curr && curr !== themeView) {
            if (containsVisualThemeControls(curr)) break;
            candidate = curr;
            curr = curr.parentElement;
        }
        return candidate;
    };

    const paintLargeAccountAvatar = () => {
        const host = document.getElementById('profile-account-avatar-preview');
        if (!host) return;

        const auth = getStoredAuthSnapshot();
        const fullName = String(auth?.name || 'Usuario').trim() || 'Usuario';
        const initial = fullName.charAt(0).toUpperCase() || 'U';
        const avatarUrl = isValidAvatarUrl(auth?.avatar) ? auth.avatar : '';

        let imgEl = host.querySelector('img.profile-avatar-img');
        let initEl = host.querySelector('.profile-account-avatar-initial');

        if (avatarUrl) {
            if (initEl && !initEl.classList.contains('hidden')) initEl.classList.add('hidden');
            if (!imgEl) {
                imgEl = document.createElement('img');
                imgEl.className = 'profile-avatar-img';
                imgEl.alt = 'Foto de perfil';
                host.appendChild(imgEl);
            }
            setAttrIfChanged(imgEl, 'src', avatarUrl);
            if (!host.classList.contains('has-photo')) host.classList.add('has-photo');
        } else {
            if (imgEl) imgEl.remove();
            if (!initEl) {
                initEl = document.createElement('span');
                initEl.className = 'profile-account-avatar-initial';
                host.appendChild(initEl);
            }
            setTextIfChanged(initEl, initial);
            if (initEl.classList.contains('hidden')) initEl.classList.remove('hidden');
            if (host.classList.contains('has-photo')) host.classList.remove('has-photo');
        }

        setTextIfChanged(document.getElementById('profile-account-display-title'), fullName);

        const removeBtn = document.getElementById('btn-remove-profile-photo');
        const changeBtn = document.getElementById('btn-change-profile-photo');
        if (removeBtn) removeBtn.classList.toggle('hidden', !avatarUrl);
        setTextIfChanged(changeBtn, avatarUrl ? 'Cambiar foto' : 'Elegir foto');
    };

    const syncThemeMenuSubtitleClean = () => {
        const themeSub = document.getElementById('menu-theme-sub');
        if (!themeSub) return;
        const modeMap = { auto: 'Automático', light: 'Claro', dark: 'Oscuro', black: 'AMOLED' };
        const curMode = localStorage.getItem('myFinancesColorMode') || 'auto';
        setTextIfChanged(themeSub, `Tema ${modeMap[curMode] || 'Automático'} · Colores, animaciones y sonido`);
    };

    const syncHeroEntryCardUI = () => {
        const heroCard = document.querySelector('#profile-modal .profile-hero-card');
        if (!heroCard) return;

        if (!heroCard.classList.contains('is-account-trigger')) {
            heroCard.classList.add('is-account-trigger');
        }
        setAttrIfChanged(heroCard, 'role', 'button');
        setAttrIfChanged(heroCard, 'tabindex', '0');
        setAttrIfChanged(heroCard, 'aria-label', 'Abrir Mi Perfil y Nivel de Uso');

        const nameEl = document.getElementById('profile-modal-name');
        setAttrIfChanged(nameEl, 'title', 'Abrir Mi Perfil');

        const hintEl = heroCard.querySelector('.profile-hero-edit-hint');
        setTextIfChanged(hintEl, 'Foto, nombre y modo');

        let endBox = document.getElementById('profile-hero-account-end');
        if (!endBox) {
            endBox = document.createElement('div');
            endBox.id = 'profile-hero-account-end';
            endBox.className = 'profile-hero-account-end';
            endBox.innerHTML = `
                <span id="profile-hero-mode-badge" class="profile-hero-mode-pill">Experto</span>
                <span class="profile-hero-chevron" aria-hidden="true">›</span>
            `;
            heroCard.appendChild(endBox);
        }

        const mode = getSafeCurrentMode();
        setTextIfChanged(
            document.getElementById('profile-hero-mode-badge'),
            MODE_BADGE_LABELS[mode] || 'Experto'
        );
    };

    const renderRegisteredProvidersSlot = () => {
        const slot = document.getElementById('profile-oauth-providers-slot');
        const statusBadge = document.getElementById('profile-account-sync-badge');
        const statusTitle = document.getElementById('profile-account-sync-title');
        const statusDesc = document.getElementById('profile-account-sync-desc');
        if (!slot) return;

        const snap = getIdentitySnapshot();
        if (snap.linkedProvider.id !== 'local' && snap.linkedProvider.email) {
            setTextIfChanged(statusBadge, 'Vinculada');
            setTextIfChanged(statusTitle, snap.linkedProvider.email);
            setTextIfChanged(statusDesc, 'Cuenta conectada con respaldo cifrado de extremo a extremo.');
        } else {
            setTextIfChanged(statusBadge, '100% Local');
            setTextIfChanged(statusTitle, 'Cuenta local en este dispositivo');
            setTextIfChanged(
                statusDesc,
                'Tus datos viven cifrados en tu teléfono sin depender de la nube. Base lista para vincular Google con respaldo cifrado opcional en próximas actualizaciones.'
            );
        }

        slot.innerHTML = '';
        if (registeredProviders.size === 0) {
            slot.classList.add('hidden');
            return;
        }

        slot.classList.remove('hidden');
        registeredProviders.forEach((prov) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn-secondary profile-provider-action-btn';
            btn.dataset.providerId = prov.id;
            btn.textContent = prov.buttonLabel;
            btn.addEventListener('click', (ev) => {
                ev.preventDefault();
                if (isVaultLockedNow()) return;
                prov.onAction?.(getIdentitySnapshot());
            });
            slot.appendChild(btn);
        });
    };

    const ensureProfileAccountView = () => {
        const profModal = document.getElementById('profile-modal');
        const modalContent = profModal?.querySelector('.modal-content');
        const mainView = document.getElementById('profile-main-view');
        const themeView = document.getElementById('profile-theme-view');
        if (!profModal || !modalContent || !mainView) return null;

        let accView = document.getElementById(ACCOUNT_VIEW_ID);
        if (!accView) {
            accView = document.createElement('div');
            accView.id = ACCOUNT_VIEW_ID;
            accView.className = 'profile-body hidden';
            accView.dataset.peChromeCleaned = '1';
            accView.innerHTML = `
                <p class="pe-lead">Gestiona tu nombre, tu foto, el nivel de herramientas visibles en Lumen y el estado de tu cuenta.</p>

                <section class="profile-account-section" aria-label="Identidad de perfil">
                    <div class="profile-identity-card">
                        <div class="profile-identity-top">
                            <button type="button" id="profile-account-avatar-btn" class="profile-account-avatar-lg" title="Cambiar foto de perfil" aria-label="Cambiar foto de perfil">
                                <span id="profile-account-avatar-preview" class="profile-account-avatar-inner"></span>
                                <span class="profile-account-cam-dot" aria-hidden="true">
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                                </span>
                            </button>
                            <div class="profile-identity-meta">
                                <strong id="profile-account-display-title">Usuario</strong>
                                <small>Visible en tu saludo, reportes PDF y pantalla de bloqueo</small>
                                <div id="profile-account-photo-actions" class="profile-photo-actions-row"></div>
                            </div>
                        </div>

                        <div class="profile-name-field-block">
                            <label for="profile-display-name-input">Tu nombre</label>
                            <div id="profile-account-name-row" class="profile-name-edit-row"></div>
                        </div>
                    </div>
                </section>

                <section id="profile-account-mode-host" class="profile-account-section" aria-label="Nivel de uso de Lumen"></section>

                <section id="profile-account-sync-section" class="profile-account-section" aria-label="Cuenta y sincronización">
                    <div class="profile-auth-provider-card">
                        <div class="profile-auth-provider-head">
                            <span class="profile-auth-provider-kicker">Cuenta y sincronización</span>
                            <span id="profile-account-sync-badge" class="lumen-matrix-core-tag">100% Local</span>
                        </div>
                        <strong id="profile-account-sync-title" class="profile-auth-provider-title">Cuenta local en este dispositivo</strong>
                        <p id="profile-account-sync-desc" class="profile-auth-provider-desc">
                            Tus datos viven cifrados en tu teléfono sin depender de la nube. Base lista para vincular Google con respaldo cifrado opcional en próximas actualizaciones.
                        </p>
                        <div id="profile-oauth-providers-slot" class="profile-oauth-providers-slot hidden"></div>
                    </div>
                </section>
            `;

            mainView.insertAdjacentElement('afterend', accView);

            accView.querySelector('#profile-account-avatar-btn')?.addEventListener('click', (ev) => {
                ev.preventDefault();
                if (isVaultLockedNow()) return;
                const fileInp = document.getElementById('profile-photo-input');
                if (fileInp) {
                    fileInp.value = '';
                    fileInp.click();
                }
            });
        }

        // 1. Reubicar controles de Foto y Nombre desde #profile-theme-view una sola vez
        const photoInput = document.getElementById('profile-photo-input');
        const changePhotoBtn = document.getElementById('btn-change-profile-photo');
        const removePhotoBtn = document.getElementById('btn-remove-profile-photo');
        const nameInput = document.getElementById('profile-display-name-input');
        const saveNameBtn = document.getElementById('btn-save-profile-name');

        const legacyIdentityBoxes = new Set();
        [photoInput, changePhotoBtn, removePhotoBtn, nameInput, saveNameBtn].forEach((el) => {
            const box = findDedicatedIdentityBox(el, themeView);
            if (box) legacyIdentityBoxes.add(box);
        });

        const photoActionsHost = document.getElementById('profile-account-photo-actions');
        if (photoActionsHost) {
            if (changePhotoBtn && changePhotoBtn.parentElement !== photoActionsHost) {
                changePhotoBtn.removeAttribute('style');
                changePhotoBtn.className = 'mini-action-btn profile-photo-action-btn is-primary';
                photoActionsHost.appendChild(changePhotoBtn);
            }
            if (removePhotoBtn && removePhotoBtn.parentElement !== photoActionsHost) {
                const wasHidden = removePhotoBtn.classList.contains('hidden');
                removePhotoBtn.removeAttribute('style');
                removePhotoBtn.className = `mini-action-btn profile-photo-action-btn is-danger${wasHidden ? ' hidden' : ''}`;
                photoActionsHost.appendChild(removePhotoBtn);
            }
            if (photoInput && photoInput.parentElement !== photoActionsHost) {
                photoInput.classList.add('hidden');
                photoActionsHost.appendChild(photoInput);
            }
        }

        const nameRowHost = document.getElementById('profile-account-name-row');
        if (nameRowHost) {
            if (nameInput && nameInput.parentElement !== nameRowHost) {
                nameInput.removeAttribute('style');
                nameInput.classList.add('modal-input', 'profile-account-name-input');
                nameRowHost.appendChild(nameInput);
            }
            if (saveNameBtn && saveNameBtn.parentElement !== nameRowHost) {
                saveNameBtn.removeAttribute('style');
                saveNameBtn.className = 'btn btn-primary profile-account-save-btn';
                nameRowHost.appendChild(saveNameBtn);
            }
        }

        legacyIdentityBoxes.forEach((box) => {
            const prev = box.previousElementSibling;
            if (prev && !containsVisualThemeControls(prev) && /^(H3|H4|SMALL|SPAN|HR)$/i.test(prev.tagName)) {
                if (prev.tagName === 'HR' || /perfil|identidad|nombre|foto/i.test(prev.textContent || '')) {
                    prev.remove();
                }
            }
            box.remove();
        });

        if (themeView) {
            const lead = themeView.querySelector(':scope > .pe-lead, :scope > p');
            if (lead && /foto|nombre/i.test(lead.textContent || '')) {
                setTextIfChanged(lead, 'Elige el modo de brillo, tu paleta de colores y la fluidez de las animaciones.');
            }

            // Limpiar encabezado residual en la tarjeta de Animaciones si venía de la estructura combinada anterior
            const animCard = document.getElementById('profile-enable-animations')?.closest('.harmony-step-card, .glass-sub-box, .card, section');
            if (animCard && animCard !== themeView) {
                const animTitle = animCard.querySelector('h4, h3');
                if (animTitle && /perfil\s+y\s+lectura/i.test(animTitle.textContent || '')) {
                    setTextIfChanged(animTitle, 'Movimiento y animaciones');
                }
                const animDesc = animCard.querySelector('p, small');
                if (animDesc && /foto|nombre\s+visible/i.test(animDesc.textContent || '')) {
                    setTextIfChanged(animDesc, 'Controla la fluidez, velocidad de transiciones y el aviso al guardar');
                }
            }

            // Acento en Modo Viaje solo aplica desde Modo Intermedio (donde existe Modo Viaje)
            const tripColorsCard = document.getElementById('trip-colors-grid')?.closest('.harmony-step-card, .glass-sub-box, .card, section');
            if (tripColorsCard && tripColorsCard !== themeView) {
                setAttrIfChanged(tripColorsCard, 'data-min-mode', 'intermediate');
            }
        }

        // 2. Reubicar #profile-mode-card desde #profile-main-view hacia #profile-account-view
        const modeCard = document.getElementById('profile-mode-card');
        const modeHost = document.getElementById('profile-account-mode-host');
        if (modeCard && modeHost && modeCard.parentElement !== modeHost) {
            modeHost.appendChild(modeCard);
        }

        return accView;
    };

    const syncProfileAccountUI = () => {
        if (_syncingPerfil) return;
        _syncingPerfil = true;
        try {
            ensureProfileAccountView();
            paintLargeAccountAvatar();
            syncHeroEntryCardUI();
            syncThemeMenuSubtitleClean();
            renderRegisteredProvidersSlot();
        } finally {
            _syncingPerfil = false;
        }
    };

    const openProfileAccountView = () => {
        if (isVaultLockedNow()) return false;
        const profModal = document.getElementById('profile-modal');
        const mainView = document.getElementById('profile-main-view');
        const accView = ensureProfileAccountView();
        if (!profModal || !mainView || !accView) return false;

        syncProfileAccountUI();
        mainView.classList.add('hidden');
        profModal.querySelectorAll('.profile-body').forEach((v) => {
            if (v !== accView) v.classList.add('hidden');
        });
        accView.classList.remove('hidden');
        profModal.classList.remove('hidden');
        accView.scrollTop = 0;

        if (typeof window.syncProfileDynamicHeader === 'function') {
            window.syncProfileDynamicHeader();
        }
        const titleEl = document.getElementById('profile-sheet-title');
        if (titleEl && !accView.classList.contains('hidden')) {
            setTextIfChanged(titleEl, 'Mi Perfil');
        }
        document.getElementById('profile-header-back-btn')?.classList.remove('hidden');
        document.getElementById('profile-header-action-btn')?.classList.add('hidden');
        return true;
    };

    const closeProfileAccountView = () => {
        const accView = document.getElementById(ACCOUNT_VIEW_ID);
        const mainView = document.getElementById('profile-main-view');
        if (!accView) return;
        accView.classList.add('hidden');
        if (mainView) mainView.classList.remove('hidden');
        if (typeof window.syncProfileDynamicHeader === 'function') {
            window.syncProfileDynamicHeader();
        }
        syncHeroEntryCardUI();
        syncThemeMenuSubtitleClean();
    };

    const registerAuthProvider = (config = {}) => {
        const id = String(config?.id || '').trim().toLowerCase();
        const buttonLabel = String(config?.buttonLabel || '').trim();
        if (!id || !buttonLabel || typeof config?.onAction !== 'function') return false;
        registeredProviders.set(id, Object.freeze({
            id,
            buttonLabel,
            onAction: config.onAction
        }));
        renderRegisteredProvidersSlot();
        return true;
    };

    const bindProfileAccountEvents = () => {
        if (window._lumenViewPerfilBound) return;
        window._lumenViewPerfilBound = true;

        document.addEventListener('click', (ev) => {
            if (ev.target?.closest?.('#profile-trigger-btn')) {
                const accView = document.getElementById(ACCOUNT_VIEW_ID);
                if (accView && !accView.classList.contains('hidden')) {
                    accView.classList.add('hidden');
                }
                requestAnimationFrame(syncProfileAccountUI);
                return;
            }

            if (ev.target?.closest?.('#drawer-salary, #drawer-tax, #drawer-backup')) {
                document.getElementById(ACCOUNT_VIEW_ID)?.classList.add('hidden');
                return;
            }

            if (ev.target?.closest?.('#btn-save-profile-name, #btn-remove-profile-photo, #btn-save-avatar-crop')) {
                setTimeout(syncProfileAccountUI, 50);
                return;
            }

            const heroCard = ev.target?.closest?.('#profile-modal .profile-hero-card');
            if (heroCard) {
                if (ev.target?.closest?.('#btn-avatar-cam-trigger')) return;
                ev.preventDefault();
                ev.stopImmediatePropagation();
                openProfileAccountView();
            }
        }, true);

        document.addEventListener('keydown', (ev) => {
            if (ev.key !== 'Enter' && ev.key !== ' ') return;
            const heroCard = ev.target?.closest?.('#profile-modal .profile-hero-card');
            if (heroCard && !ev.target?.closest?.('#btn-avatar-cam-trigger')) {
                ev.preventDefault();
                ev.stopImmediatePropagation();
                openProfileAccountView();
            }
        }, true);

        window.addEventListener('lumen:mode-changed', () => {
            syncHeroEntryCardUI();
        });

        window.addEventListener('lumen:vault-locked', () => {
            document.getElementById(ACCOUNT_VIEW_ID)?.classList.add('hidden');
        });

        // Único observer seguro: solo vigila class en #profile-main-view (sin tocar atributos observados)
        const attachMainViewObserver = () => {
            const mainView = document.getElementById('profile-main-view');
            if (mainView && !mainView.dataset.perfilObs) {
                mainView.dataset.perfilObs = '1';
                new MutationObserver(() => {
                    if (!mainView.classList.contains('hidden')) {
                        const accView = document.getElementById(ACCOUNT_VIEW_ID);
                        if (accView && !accView.classList.contains('hidden')) {
                            accView.classList.add('hidden');
                        }
                        syncProfileAccountUI();
                    }
                }).observe(mainView, { attributes: true, attributeFilter: ['class'] });
            }
        };

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                syncProfileAccountUI();
                attachMainViewObserver();
            }, { once: true });
        } else {
            syncProfileAccountUI();
            attachMainViewObserver();
        }
    };

    bindProfileAccountEvents();

    window.openProfileAccountView = openProfileAccountView;

    const api = Object.freeze({
        openProfileAccountView,
        closeProfileAccountView,
        syncProfileAccountUI,
        getIdentitySnapshot,
        registerAuthProvider
    });

    globalThis.LumenViewPerfil = api;
})();

// ============================================================
// SUBVISTA: CUENTAS Y PRESUPUESTO (#profile-accounts-budget-view)
// ============================================================
(() => {
    'use strict';
    const AB_VIEW_ID = 'profile-accounts-budget-view';
    let _profileAbReturnCtx = null;

    const esc = (s) => (window.escapeHtml ? window.escapeHtml(s) : String(s ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));

    const isLocked = () => Boolean(
        globalThis.LumenSecurity?.isVaultLocked?.() ||
        document.body?.classList?.contains('app-locked')
    );

    const clearDrawerFlagsOnModals = () => {
        ['accounts-modal', 'cards-modal', 'debts-modal', 'receivables-modal', 'assets-modal', 'cdt-modal', 'health-modal', 'annual-control-modal', 'expenses-modal', 'trash-modal', 'full-calendar-modal', 'cash-projection-modal'].forEach((mId) => {
            const el = document.getElementById(mId);
            if (el) el.dataset.returnDrawer = '0';
        });
    };

    const restoreAccountsBudgetOrigin = () => {
        const ctx = _profileAbReturnCtx;
        _profileAbReturnCtx = null;
        if (!ctx || isLocked()) return false;
        openProfileAccountsBudgetView();
        const applyScroll = () => {
            const v = document.getElementById(AB_VIEW_ID);
            if (v) v.scrollTop = ctx.scrollTop || 0;
        };
        applyScroll();
        requestAnimationFrame(applyScroll);
        return true;
    };

    const launchToolFromAccountsBudget = ({ explicitModalId = '', returnOnAnyClose = false, openFn }) => {
        const viewEl = document.getElementById(AB_VIEW_ID);
        const savedScroll = viewEl ? viewEl.scrollTop : 0;
        const alreadyVisible = new Set(
            Array.from(document.querySelectorAll('.modal:not(.hidden)')).map((m) => m.id)
        );

        clearDrawerFlagsOnModals();
        document.getElementById('profile-modal')?.classList.add('hidden');
        openFn?.();
        clearDrawerFlagsOnModals();

        const attachReturnWatcher = () => {
            let targetModal = explicitModalId ? document.getElementById(explicitModalId) : null;
            if (!targetModal || targetModal.classList.contains('hidden')) {
                targetModal = Array.from(document.querySelectorAll('.modal:not(.hidden)'))
                    .find((m) => m.id !== 'profile-modal' && !alreadyVisible.has(m.id)) || targetModal;
            }
            if (!targetModal || targetModal.classList.contains('hidden')) {
                _profileAbReturnCtx = { scrollTop: savedScroll, modalId: '' };
                restoreAccountsBudgetOrigin();
                return;
            }

            _profileAbReturnCtx = {
                scrollTop: savedScroll,
                modalId: targetModal.id || explicitModalId,
                returnOnAnyClose
            };

            if (returnOnAnyClose) {
                let cleaned = false;
                const finish = () => {
                    if (cleaned) return;
                    cleaned = true;
                    attrObs.disconnect();
                    bodyObs.disconnect();
                    if (_profileAbReturnCtx && _profileAbReturnCtx.modalId === (targetModal.id || explicitModalId)) {
                        restoreAccountsBudgetOrigin();
                    }
                };
                const attrObs = new MutationObserver(() => {
                    if (targetModal.classList.contains('hidden')) finish();
                });
                attrObs.observe(targetModal, { attributes: true, attributeFilter: ['class'] });

                const bodyObs = new MutationObserver(() => {
                    if (!document.body.contains(targetModal)) finish();
                });
                if (document.body) bodyObs.observe(document.body, { childList: true });
            }
        };

        requestAnimationFrame(attachReturnWatcher);
    };

    const fmtCompactSafe = (val) => {
        const n = Number(val) || 0;
        if (typeof window.formatCompact === 'function') return window.formatCompact(n);
        if (typeof window.formatMoney === 'function') return window.formatMoney(n);
        return '$ ' + Math.round(n).toLocaleString('es-CO');
    };

    const isCardCashModeActive = () => {
        const prefMode = typeof financeData !== 'undefined' ? financeData?.preferences?.cardExpenseViewMode : '';
        if (prefMode === 'payment') return true;
        const btn = document.getElementById('btn-mov-card-mode');
        return Boolean(btn && (/pago|caja/i.test(btn.textContent || '') || btn.classList.contains('active')));
    };

    const isCarryOverActive = () => {
        if (typeof financeData !== 'undefined' && (financeData?.preferences?.carryOverBalance || financeData?.preferences?.enableBalanceCarryOver)) {
            return true;
        }
        const btn = document.getElementById('btn-mov-carryover');
        const banner = document.getElementById('movements-carryover-banner');
        return Boolean((btn && btn.classList.contains('active')) || (banner && !banner.classList.contains('hidden')));
    };

    const syncMovementsMinimalToggles = () => {
        const wrap = document.getElementById('movements-expert-toggles');
        const cardBtn = document.getElementById('btn-mov-card-mode');
        const carryBtn = document.getElementById('btn-mov-carryover');
        if (!wrap) return;
        const showCard = isCardCashModeActive();
        const showCarry = isCarryOverActive();
        if (cardBtn) cardBtn.classList.toggle('hidden', !showCard);
        if (carryBtn) carryBtn.classList.toggle('hidden', !showCarry);
        const anyOn = showCard || showCarry;
        wrap.classList.toggle('hidden', !anyOn);
        wrap.style.display = anyOn ? 'inline-flex' : 'none';
    };

    const countActiveAutocompleteItems = () => {
        if (typeof financeData === 'undefined' || !financeData) return { concepts: 0, merchants: 0 };
        const prefs = financeData.preferences || {};
        if (prefs.autocompleteEnabled === false) return { concepts: 0, merchants: 0 };
        const clearedAt = Number(prefs.autocompleteClearedAt || 0);
        const conceptSet = new Set();
        const merchSet = new Set();
        const sysRe = /^(recurrente:\s*|demo\s*[\u00b7\u2022:\-]|saldo inicial|ajuste\b|reconcil|conciliaci[o\u00f3]n|redondeo|ahorro de monedas|4x1000|intereses\s*\(|comisi[o\u00f3]n avance|cuota de manejo|venta activo:|gasto activo:)/i;

        (financeData.transactions || []).forEach((t) => {
            if (!t || t.acMuted || t.isDeleted || t.isAdjustment || t.isGmfTax || t.isAccountMgmtFee || t.isInterestCharge || t.linkedToTransfer || t.parentId) return;
            const ts = Number(t.id || 0);
            if (clearedAt > 0 && ts > 0 && ts <= clearedAt) return;
            const rawDesc = String(t.description || '').trim();
            if (rawDesc.length >= 2 && rawDesc.length <= 34 && !sysRe.test(rawDesc)) {
                conceptSet.add(rawDesc.toLowerCase());
            }
            const rawMerch = String(t.merchant || '').trim();
            if (rawMerch.length >= 2) {
                merchSet.add(rawMerch.toLowerCase());
            }
        });
        return { concepts: conceptSet.size, merchants: merchSet.size };
    };

    const ensureAccountsBudgetView = () => {
        const profModal = document.getElementById('profile-modal');
        const mainView = document.getElementById('profile-main-view');
        if (!profModal || !mainView) return null;

        let viewEl = document.getElementById(AB_VIEW_ID);
        if (!viewEl) {
            viewEl = document.createElement('div');
            viewEl.id = AB_VIEW_ID;
            viewEl.className = 'profile-body hidden';
            viewEl.style.overflowY = 'auto';
            viewEl.dataset.peChromeCleaned = '1';
            viewEl.innerHTML = `
                <div class="pe-ab-hero-card" aria-label="Resumen activo">
                    <span class="pe-ab-hero-kicker">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                        <span>Centro de Control Operativo</span>
                    </span>
                    <div class="pe-ab-kpi-grid">
                        <div class="pe-ab-kpi-box">
                            <small>Cuentas</small>
                            <strong id="pe-ab-kpi-accounts" style="color:#3b82f6;">0 activas</strong>
                        </div>
                        <div class="pe-ab-kpi-box">
                            <small>Presupuesto</small>
                            <strong id="pe-ab-kpi-budget" style="color:var(--accent);">Modo libre</strong>
                        </div>
                        <div class="pe-ab-kpi-box">
                            <small>Meta ahorro</small>
                            <strong id="pe-ab-kpi-goal" style="color:var(--positive);">Opcional</strong>
                        </div>
                    </div>
                </div>

                <div class="pe-stack">
                    <!-- 1. CUENTAS, LIQUIDEZ Y REGLAS -->
                    <section class="pe-section" aria-label="Cuentas, Liquidez y Reglas">
                        <div class="pe-section-head">
                            <span class="pe-section-label">
                                <span class="pe-sec-icon" style="background:rgba(59,130,246,0.14); color:#3b82f6;">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
                                </span>
                                <span>Cuentas, Liquidez y Reglas</span>
                            </span>
                            <button type="button" id="btn-ab-open-accounts" class="mini-action-btn" style="padding:4px 10px; font-size:0.6875rem; font-weight:800; color:#3b82f6;">Directorio \u203a</button>
                        </div>

                        <div class="pe-flat-list">
                            <div class="pe-ab-stacked-row">
                                <div class="pe-ab-stacked-head">
                                    <strong>Cuenta o tarjeta predeterminada en (+)</strong>
                                    <small>Se preselecciona al crear un nuevo gasto o ingreso cuando no hay memoria previa</small>
                                </div>
                                <select id="pref-ab-default-account" class="modal-input" style="width:100%; min-height:40px; padding:7px 10px; border-radius:11px; font-size:max(16px, 1rem) !important; font-weight:700;" aria-label="Cuenta predeterminada"></select>
                            </div>

                            <div class="pe-flat-row" data-min-mode="intermediate">
                                <div>
                                    <strong>Agrupar cuentas por entidad financiera</strong>
                                    <small>Anida cuentas, tarjetas, bolsillos y CDTs de la misma instituci\u00f3n</small>
                                </div>
                                <label class="switch"><input type="checkbox" id="pref-ab-group-banks"><span class="slider"></span></label>
                            </div>

                            <div class="pe-flat-row">
                                <div>
                                    <strong>Ocultar cuentas y tarjetas en $ 0 en Inicio</strong>
                                    <small>Despeja la Hoja de Balance escondiendo productos sin saldo ni deuda</small>
                                </div>
                                <label class="switch"><input type="checkbox" id="pref-ab-hide-zero"><span class="slider"></span></label>
                            </div>

                            <div class="pe-ab-stacked-row">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <div class="pe-ab-stacked-head">
                                        <strong>Reglas contables activas por cuenta</strong>
                                        <small>Tasas % E.A., aislamiento de liquidez, gasto por transferencia y archivadas</small>
                                    </div>
                                </div>
                                <div id="pref-ab-account-rules-badges" class="pe-ab-badges-wrap"></div>
                                <div id="pref-ab-archived-restore-box" class="hidden" style="display:flex; flex-direction:column; gap:6px; margin-top:2px;"></div>
                            </div>
                        </div>
                    </section>

                    <!-- 2. PRESUPUESTO MENSUAL Y AHORRO -->
                    <section class="pe-section" aria-label="Presupuesto Mensual y Ahorro">
                        <div class="pe-section-head">
                            <span class="pe-section-label">
                                <span class="pe-sec-icon" style="background:rgba(139,92,246,0.14); color:#8b5cf6;">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>
                                </span>
                                <span>Presupuesto Mensual y Ahorro</span>
                            </span>
                        </div>

                        <div class="pe-flat-list">
                            <div class="pe-ab-stacked-row">
                                <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
                                    <div class="pe-ab-stacked-head" style="flex:1; min-width:0;">
                                        <strong>Usar tope mensual global</strong>
                                        <small>Fija un techo general del mes independiente de la suma de categor\u00edas</small>
                                    </div>
                                    <label class="switch"><input type="checkbox" id="pref-ab-global-cap-switch"><span class="slider"></span></label>
                                </div>
                                <div id="pref-ab-global-cap-editor" class="pe-ab-inline-box hidden">
                                    <input type="text" id="pref-ab-global-cap-input" class="money-input modal-input" inputmode="decimal" placeholder="Monto tope mensual ($)" style="flex:1; min-width:0; min-height:36px; padding:6px 10px; border-radius:10px; font-size:max(16px, 1rem) !important; font-weight:800;">
                                    <button type="button" id="btn-ab-save-global-cap" class="btn btn-primary" style="min-height:36px; padding:6px 14px; font-size:0.75rem; border-radius:10px; width:auto; flex-shrink:0;">Aplicar</button>
                                </div>
                            </div>

                            <div class="pe-ab-stacked-row">
                                <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px;">
                                    <div class="pe-ab-stacked-head" style="flex:1; min-width:0;">
                                        <strong>M\u00e9todo o regla de presupuesto (opcional)</strong>
                                        <small>Elige una de las 5 gu\u00edas m\u00e1s usadas o mant\u00e9n el modo libre</small>
                                    </div>
                                    <button type="button" id="btn-ab-open-budget-rules-guide" class="mini-action-btn" style="padding:4px 10px; font-size:0.6875rem; font-weight:800; color:#8b5cf6; border-color:rgba(139,92,246,0.32); background:rgba(139,92,246,0.1); flex-shrink:0;">? Qu\u00e9 son y ejemplos</button>
                                </div>
                                <div class="pe-ab-grid-3" role="radiogroup" aria-label="M\u00e9todo de presupuesto">
                                    <button type="button" class="pe-ab-seg-btn" data-ab-brule="none">Libre (Off)</button>
                                    <button type="button" class="pe-ab-seg-btn" data-ab-brule="zero_based">Base Cero</button>
                                    <button type="button" class="pe-ab-seg-btn" data-ab-brule="rule_50_30_20">50 / 30 / 20</button>
                                    <button type="button" class="pe-ab-seg-btn" data-ab-brule="pay_yourself_first">P\u00e1gate 1\u00b0</button>
                                    <button type="button" class="pe-ab-seg-btn" data-ab-brule="biweekly_halves">Quincenas</button>
                                    <button type="button" class="pe-ab-seg-btn" data-ab-brule="bare_bones_layers">Piso y Capas</button>
                                </div>
                                <div id="pref-ab-brule-live-desc" style="font-size:0.7188rem; color:var(--text-muted); line-height:1.4; padding:8px 10px; border-radius:11px; background:var(--surface-subtle); border:1px solid var(--border-color);"></div>
                                <div id="pref-ab-barebones-floor-box" class="pe-ab-inline-box hidden">
                                    <input type="text" id="pref-ab-barebones-floor-input" class="money-input modal-input" inputmode="decimal" placeholder="Piso vital opcional ($ \u00b7 vac\u00edo = auto)" style="flex:1; min-width:0; min-height:36px; padding:6px 10px; border-radius:10px; font-size:max(16px, 1rem) !important; font-weight:800;">
                                    <button type="button" id="btn-ab-save-barebones-floor" class="btn btn-primary" style="min-height:36px; padding:6px 12px; font-size:0.7188rem; border-radius:10px; width:auto; flex-shrink:0;">Fijar piso</button>
                                    <button type="button" id="btn-ab-auto-barebones-floor" class="mini-action-btn" style="min-height:36px; padding:6px 10px; font-size:0.6875rem;">Auto</button>
                                </div>
                            </div>

                            <div class="pe-flat-row">
                                <div>
                                    <strong>Meta de ahorro del mes</strong>
                                    <small id="pref-ab-savings-goal-sub">Permanece oculta en Presupuesto hasta que fijes un objetivo</small>
                                </div>
                                <button type="button" id="btn-ab-open-savings-goal" class="mini-action-btn" style="padding:5px 11px; font-size:0.6875rem; font-weight:800; color:var(--sem-income); border-color:color-mix(in srgb, var(--sem-income) 35%, var(--border-color)); background:var(--sem-income-soft);">Configurar</button>
                            </div>

                            <div class="pe-flat-row" data-min-mode="intermediate">
                                <div>
                                    <strong>Descontar pagos pendientes del disponible</strong>
                                    <small>Resta tus gastos programados del mes para mostrar tu margen real libre</small>
                                </div>
                                <label class="switch"><input type="checkbox" id="pref-ab-deduct-pending"><span class="slider"></span></label>
                            </div>

                            <div class="pe-flat-row" data-min-mode="intermediate">
                                <div>
                                    <strong>Agrupar categor\u00edas por macrogrupos (50/30/20)</strong>
                                    <small>Organiza en Esenciales, Estilo de vida, Financieros y Ahorro</small>
                                </div>
                                <label class="switch"><input type="checkbox" id="pref-ab-macro-groups"><span class="slider"></span></label>
                            </div>

                            <div class="pe-flat-row">
                                <div>
                                    <strong>Mostrar categor\u00edas archivadas</strong>
                                    <small id="pref-ab-archived-cats-sub">Incluye categor\u00edas inactivas en la vista de Presupuesto</small>
                                </div>
                                <label class="switch"><input type="checkbox" id="pref-ab-show-archived-cats"><span class="slider"></span></label>
                            </div>

                            <div class="pe-ab-stacked-row" data-min-mode="intermediate">
                                <div class="pe-ab-stacked-head">
                                    <strong>Escala de lectura del presupuesto</strong>
                                    <small>En modo Mensual la barra superior permanece oculta para despejar la vista</small>
                                </div>
                                <div class="pe-ab-grid-4" role="radiogroup" aria-label="Escala de lectura">
                                    <button type="button" class="pe-ab-seg-btn" data-ab-scale="monthly">Mensual</button>
                                    <button type="button" class="pe-ab-seg-btn" data-ab-scale="daily">Diaria</button>
                                    <button type="button" class="pe-ab-seg-btn" data-ab-scale="weekly">Semanal</button>
                                    <button type="button" class="pe-ab-seg-btn" data-ab-scale="annual">Anual</button>
                                </div>
                            </div>

                            <div class="pe-ab-stacked-row" data-min-mode="expert">
                                <div class="pe-ab-stacked-head">
                                    <strong>Herramientas anal\u00edticas de Presupuesto</strong>
                                    <small>Ajusta topes con estad\u00edstica real o edita los 12 meses del a\u00f1o en bloque</small>
                                </div>
                                <div class="pe-choice-grid-2">
                                    <button type="button" id="btn-ab-open-calibrator" class="pe-choice-card">
                                        <div class="pe-choice-top">
                                            <strong>Calibrador</strong>
                                            <span id="pe-ab-calibrator-pill" class="pe-choice-pill">Medianas</span>
                                        </div>
                                        <small>Sugiere topes reales seg\u00fan tu historial reciente</small>
                                    </button>
                                    <button type="button" id="btn-ab-open-annual-12m" class="pe-choice-card">
                                        <div class="pe-choice-top">
                                            <strong>Matriz 12M</strong>
                                            <span class="pe-choice-pill">Anual</span>
                                        </div>
                                        <small>Vista panor\u00e1mica de los 12 meses por categor\u00eda</small>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- 3. MOVIMIENTOS Y CRITERIO DE FLUJO -->
                    <section class="pe-section" aria-label="Movimientos y Criterio de Flujo">
                        <div class="pe-section-head">
                            <span class="pe-section-label">
                                <span class="pe-sec-icon" style="background:rgba(16,185,129,0.14); color:var(--positive);">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                                </span>
                                <span>Movimientos y Criterio de Flujo</span>
                            </span>
                        </div>

                        <div class="pe-flat-list">
                            <div class="pe-flat-row">
                                <div>
                                    <strong>Mostrar proyecciones y cuotas futuras</strong>
                                    <small>Incluye gastos programados y cuotas virtuales del mes en vistas de flujo</small>
                                </div>
                                <label class="switch"><input type="checkbox" id="pref-ab-show-projections"><span class="slider"></span></label>
                            </div>

                            <div class="pe-ab-stacked-row" data-min-mode="expert">
                                <div class="pe-ab-stacked-head">
                                    <strong>Criterio contable de Tarjetas de Cr\u00e9dito</strong>
                                    <small>Elige cu\u00e1ndo impactan las compras con tarjeta en tu Flujo y Movimientos</small>
                                </div>
                                <div class="pe-choice-grid-2">
                                    <button type="button" class="pe-choice-card" data-ab-card-mode="purchase">
                                        <div class="pe-choice-top">
                                            <strong>Al comprar</strong>
                                            <span class="pe-choice-pill">Consumo</span>
                                        </div>
                                        <small>Registra el gasto el d\u00eda exacto de la compra</small>
                                    </button>
                                    <button type="button" class="pe-choice-card" data-ab-card-mode="payment">
                                        <div class="pe-choice-top">
                                            <strong>Al pagar TC</strong>
                                            <span class="pe-choice-pill">Caja</span>
                                        </div>
                                        <small>Cuenta la salida de efectivo cuando pagas el extracto</small>
                                    </button>
                                </div>
                            </div>

                            <div class="pe-flat-row" data-min-mode="expert">
                                <div>
                                    <strong>Arrastre de saldo acumulado entre meses</strong>
                                    <small>Muestra en Movimientos el cierre arrastrado de periodos anteriores</small>
                                </div>
                                <label class="switch"><input type="checkbox" id="pref-ab-carryover"><span class="slider"></span></label>
                            </div>

                            <div class="pe-ab-stacked-row">
                                <div class="pe-ab-stacked-head">
                                    <strong>Vista temporal inicial en Movimientos</strong>
                                    <small>Agrupaci\u00f3n activa por defecto al abrir tu historial</small>
                                </div>
                                <div class="sim-chips-wrap" role="radiogroup" aria-label="Vista temporal predeterminada">
                                    <button type="button" class="pe-ab-seg-btn" data-ab-mov-view="daily" style="flex:1;">Diario</button>
                                    <button type="button" class="pe-ab-seg-btn" data-min-mode="intermediate" data-ab-mov-view="calendar" style="flex:1;">Calendario</button>
                                    <button type="button" class="pe-ab-seg-btn" data-ab-mov-view="weekly" style="flex:1;">Semanal</button>
                                    <button type="button" class="pe-ab-seg-btn" data-ab-mov-view="monthly" style="flex:1;">Mensual</button>
                                    <button type="button" class="pe-ab-seg-btn" data-min-mode="intermediate" data-ab-mov-view="total" style="flex:1;">Total</button>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- 4. CAPTURA RÁPIDA (+) Y MEMORIA PREDICTIVA -->
                    <section class="pe-section" aria-label="Captura y Memoria Predictiva">
                        <div class="pe-section-head">
                            <span class="pe-section-label">
                                <span class="pe-sec-icon" style="background:rgba(245,158,11,0.14); color:#d97706;">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
                                </span>
                                <span>Captura R\u00e1pida (+) y Memoria</span>
                            </span>
                        </div>

                        <div class="pe-flat-list">
                            <div class="pe-ab-stacked-row" data-min-mode="intermediate">
                                <div class="pe-ab-stacked-head">
                                    <strong>Pesta\u00f1a inicial al tocar el bot\u00f3n (+)</strong>
                                    <small>Tipo de movimiento seleccionado al iniciar un registro</small>
                                </div>
                                <div class="pe-ab-grid-3" role="radiogroup" aria-label="Pesta\u00f1a inicial">
                                    <button type="button" class="pe-ab-seg-btn is-exp" data-ab-fab-type="expense">\u2193 Gasto</button>
                                    <button type="button" class="pe-ab-seg-btn is-inc" data-ab-fab-type="income">\u2191 Ingreso</button>
                                    <button type="button" class="pe-ab-seg-btn" data-ab-fab-type="transfer">\u21c4 Transf.</button>
                                </div>
                            </div>

                            <div class="pe-flat-row" data-min-mode="intermediate">
                                <div>
                                    <strong>Abrir (+) directo en teclado de monto</strong>
                                    <small>Enfoca el importe de inmediato para escribir en menos de 3 segundos</small>
                                </div>
                                <label class="switch"><input type="checkbox" id="pref-ab-quick-amount"><span class="slider"></span></label>
                            </div>

                            <div class="pe-flat-row" data-min-mode="intermediate">
                                <div>
                                    <strong>Mostrar \u00abComercio / Lugar\u00bb afuera en (+)</strong>
                                    <small>Apagado por defecto para mantenerlo dentro de Opciones adicionales</small>
                                </div>
                                <label class="switch"><input type="checkbox" id="pref-ab-always-merchant"><span class="slider"></span></label>
                            </div>

                            <div class="pe-flat-row">
                                <div>
                                    <strong>Mostrar aviso de nuevo saldo al guardar</strong>
                                    <small>Confirma visualmente en cu\u00e1nto qued\u00f3 la cuenta tras cada registro</small>
                                </div>
                                <label class="switch"><input type="checkbox" id="pref-ab-balance-toast"><span class="slider"></span></label>
                            </div>

                            <div class="pe-flat-row">
                                <div>
                                    <strong>Recordar \u00faltima cuenta utilizada</strong>
                                    <small>Memoriza la \u00faltima cuenta elegida por tipo de movimiento</small>
                                </div>
                                <label class="switch"><input type="checkbox" id="pref-ab-remember-acc"><span class="slider"></span></label>
                            </div>

                            <div class="pe-flat-row">
                                <div>
                                    <strong>Recordar \u00faltima categor\u00eda en gastos</strong>
                                    <small>Mantiene preseleccionada la \u00faltima categor\u00eda usada</small>
                                </div>
                                <label class="switch"><input type="checkbox" id="pref-ab-remember-cat"><span class="slider"></span></label>
                            </div>

                            <div class="pe-ab-stacked-row">
                                <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
                                    <div class="pe-ab-stacked-head" style="flex:1; min-width:0;">
                                        <strong>Autocompletar inteligente de conceptos y comercios</strong>
                                        <small id="pref-ab-ac-memory-sub">Sugiere chips r\u00e1pidos basados en tus registros recientes</small>
                                    </div>
                                    <label class="switch"><input type="checkbox" id="pref-ab-ac-enabled"><span class="slider"></span></label>
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding-top:2px;">
                                    <small id="pref-ab-ac-count-pill" class="pe-ab-stat-pill is-amber">Calculando memoria...</small>
                                    <button type="button" id="btn-ab-clear-autocomplete" class="mini-action-btn" style="padding:5px 12px; font-size:0.6875rem; font-weight:800; color:var(--sem-danger); border-color:color-mix(in srgb, var(--sem-danger) 30%, var(--border-color));">Limpiar sugerencias</button>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>
            `;
            mainView.insertAdjacentElement('afterend', viewEl);

            // --- EVENTOS CHANGE ---
            viewEl.addEventListener('change', (ev) => {
                if (isLocked() || typeof financeData === 'undefined') return;
                const t = ev.target;
                if (!t) return;
                if (!financeData.preferences) financeData.preferences = {};

                if (t.id === 'pref-ab-default-account') {
                    const chosenId = t.value;
                    if (chosenId) {
                        if (typeof window.setDefaultAccount === 'function') {
                            window.setDefaultAccount(chosenId, false);
                        } else {
                            (financeData.customAccounts || []).forEach((a) => {
                                if (a) a.isDefault = String(a.id) === String(chosenId);
                            });
                            localStorage.setItem('myFinances', JSON.stringify(financeData));
                        }
                        if (typeof window.renderAccountSelects === 'function') window.renderAccountSelects();
                        window.updateDashboard?.();
                        window.showLumenToast?.('Cuenta predeterminada actualizada', 'success');
                    }
                    syncAccountsBudgetUI();
                } else if (t.id === 'pref-ab-group-banks') {
                    if (typeof window.toggleGroupAccountsByBank === 'function') {
                        if (Boolean(financeData.preferences.groupAccountsByBank) !== Boolean(t.checked)) {
                            window.toggleGroupAccountsByBank();
                        }
                    } else {
                        financeData.preferences.groupAccountsByBank = Boolean(t.checked);
                        localStorage.setItem('myFinances', JSON.stringify(financeData));
                        window.updateDashboard?.();
                    }
                    syncAccountsBudgetUI();
                } else if (t.id === 'pref-ab-hide-zero') {
                    financeData.hideZeroAccounts = Boolean(t.checked);
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    window.updateDashboard?.();
                    syncAccountsBudgetUI();
                } else if (t.id === 'pref-ab-global-cap-switch') {
                    const turnOn = Boolean(t.checked);
                    const editor = document.getElementById('pref-ab-global-cap-editor');
                    if (turnOn) {
                        editor?.classList.remove('hidden');
                        if ((Number(financeData.monthlyBudget) || 0) > 0) {
                            financeData.preferences.useGlobalMonthlyBudget = true;
                            localStorage.setItem('myFinances', JSON.stringify(financeData));
                            window.updateDashboard?.();
                            window.renderBudgetView?.();
                        } else {
                            setTimeout(() => document.getElementById('pref-ab-global-cap-input')?.focus(), 30);
                        }
                    } else {
                        financeData.preferences.useGlobalMonthlyBudget = false;
                        editor?.classList.add('hidden');
                        localStorage.setItem('myFinances', JSON.stringify(financeData));
                        window.updateDashboard?.();
                        window.renderBudgetView?.();
                    }
                    syncAccountsBudgetUI();
                } else if (t.id === 'pref-ab-deduct-pending') {
                    financeData.preferences.deductPendingFromBudget = Boolean(t.checked);
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    window.updateDashboard?.();
                    window.renderBudgetView?.();
                    syncAccountsBudgetUI();
                } else if (t.id === 'pref-ab-macro-groups') {
                    financeData.preferences.groupBudgetByMacro = Boolean(t.checked);
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    window.renderBudgetView?.();
                    syncAccountsBudgetUI();
                } else if (t.id === 'pref-ab-show-archived-cats') {
                    const archToggle = document.getElementById('toggle-archived-cats');
                    if (archToggle) {
                        archToggle.checked = Boolean(t.checked);
                        archToggle.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    syncAccountsBudgetUI();
                } else if (t.id === 'pref-ab-show-projections') {
                    financeData.preferences.showProjections = Boolean(t.checked);
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    window.updateDashboard?.();
                    syncAccountsBudgetUI();
                } else if (t.id === 'pref-ab-carryover') {
                    if (isCarryOverActive() !== Boolean(t.checked)) {
                        window.toggleCarryOverBalance?.();
                    }
                    setTimeout(() => {
                        syncMovementsMinimalToggles();
                        syncAccountsBudgetUI();
                    }, 20);
                } else if (t.id === 'pref-ab-quick-amount') {
                    financeData.preferences.quickEntryFocus = t.checked ? 'amount' : 'default';
                    const legacyChk = document.getElementById('pref-quick-entry-amount');
                    if (legacyChk) legacyChk.checked = Boolean(t.checked);
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    syncAccountsBudgetUI();
                } else if (t.id === 'pref-ab-always-merchant') {
                    financeData.preferences.alwaysShowMerchantInTx = Boolean(t.checked);
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    window.LumenTxView?.refresh?.();
                    syncAccountsBudgetUI();
                } else if (t.id === 'pref-ab-balance-toast') {
                    financeData.preferences.showBalanceAfterSave = Boolean(t.checked);
                    const legacyBal = document.getElementById('pref-show-balance-after-save');
                    if (legacyBal) legacyBal.checked = Boolean(t.checked);
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    syncAccountsBudgetUI();
                } else if (t.id === 'pref-ab-remember-acc') {
                    financeData.preferences.rememberAccount = Boolean(t.checked);
                    const legacyAcc = document.getElementById('pref-remember-account');
                    if (legacyAcc) legacyAcc.checked = Boolean(t.checked);
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                } else if (t.id === 'pref-ab-remember-cat') {
                    financeData.preferences.rememberCategory = Boolean(t.checked);
                    const legacyCat = document.getElementById('pref-remember-category');
                    if (legacyCat) legacyCat.checked = Boolean(t.checked);
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                } else if (t.id === 'pref-ab-ac-enabled') {
                    financeData.preferences.autocompleteEnabled = Boolean(t.checked);
                    const legacyAc = document.getElementById('pref-autocomplete-enabled');
                    if (legacyAc) legacyAc.checked = Boolean(t.checked);
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    if (!t.checked) {
                        ['tx-freq-desc-chips', 'tx-recent-merchants-chips'].forEach((cid) => {
                            const el = document.getElementById(cid);
                            if (el) { el.innerHTML = ''; el.classList.add('hidden'); }
                        });
                    }
                    syncAccountsBudgetUI();
                }
            });

            // --- EVENTOS CLICK ---
            viewEl.addEventListener('click', (ev) => {
                if (isLocked() || typeof financeData === 'undefined') return;
                if (!financeData.preferences) financeData.preferences = {};

                const restoreBtn = ev.target.closest('[data-ab-unarchive-acc]');
                if (restoreBtn) {
                    const accId = restoreBtn.getAttribute('data-ab-unarchive-acc') || '';
                    if (accId && typeof window.toggleArchiveAccount === 'function') {
                        window.toggleArchiveAccount(accId);
                        syncAccountsBudgetUI();
                    }
                    return;
                }

                if (ev.target.closest('#btn-ab-save-global-cap')) {
                    const inp = document.getElementById('pref-ab-global-cap-input');
                    const rawVal = typeof window.parseMoneyInput === 'function'
                        ? window.parseMoneyInput(inp?.value || '0')
                        : (parseFloat(String(inp?.value || '0').replace(/\./g, '').replace(',', '.')) || 0);
                    if (rawVal <= 0) {
                        window.showLumenToast?.('Ingresa un tope mensual mayor a $ 0', 'info');
                        return;
                    }
                    financeData.monthlyBudget = rawVal;
                    financeData.preferences.useGlobalMonthlyBudget = true;
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    window.updateDashboard?.();
                    window.renderBudgetView?.();
                    syncAccountsBudgetUI();
                    window.showLumenToast?.('Tope mensual global aplicado', 'success');
                    return;
                }

                const bruleBtn = ev.target.closest('[data-ab-brule]');
                if (bruleBtn) {
                    const rKey = bruleBtn.getAttribute('data-ab-brule') || 'none';
                    window.setBudgetRuleMode?.(rKey);
                    syncAccountsBudgetUI();
                    return;
                }

                if (ev.target.closest('#btn-ab-open-budget-rules-guide')) {
                    const activeR = financeData?.preferences?.budgetRuleMode || 'none';
                    window.openBudgetRulesGuideModal?.(activeR);
                    return;
                }

                if (ev.target.closest('#btn-ab-save-barebones-floor')) {
                    const fInp = document.getElementById('pref-ab-barebones-floor-input');
                    const rawVal = typeof window.parseMoneyInput === 'function'
                        ? window.parseMoneyInput(fInp?.value || '0')
                        : (parseFloat(String(fInp?.value || '0').replace(/\./g, '').replace(',', '.')) || 0);
                    window.setBareBonesFloorAmount?.(rawVal);
                    syncAccountsBudgetUI();
                    return;
                }

                if (ev.target.closest('#btn-ab-auto-barebones-floor')) {
                    window.setBareBonesFloorAmount?.(0);
                    syncAccountsBudgetUI();
                    return;
                }

                const scBtn = ev.target.closest('[data-ab-scale]');
                if (scBtn) {
                    const sc = scBtn.getAttribute('data-ab-scale') || 'monthly';
                    window.setBudgetDisplayScale?.(sc);
                    syncAccountsBudgetUI();
                    return;
                }

                const cardModeBtn = ev.target.closest('[data-ab-card-mode]');
                if (cardModeBtn) {
                    const desired = cardModeBtn.getAttribute('data-ab-card-mode') || 'purchase';
                    const currentlyPayment = isCardCashModeActive();
                    if ((desired === 'payment') !== currentlyPayment) {
                        window.toggleCardExpenseViewMode?.();
                    }
                    setTimeout(() => {
                        syncMovementsMinimalToggles();
                        syncAccountsBudgetUI();
                    }, 20);
                    return;
                }

                const movViewBtn = ev.target.closest('[data-ab-mov-view]');
                if (movViewBtn) {
                    const mv = movViewBtn.getAttribute('data-ab-mov-view') || 'daily';
                    if (typeof window.setMovementsPeriodView === 'function') {
                        window.setMovementsPeriodView(mv);
                    } else {
                        financeData.preferences.defaultMovementsView = mv;
                        localStorage.setItem('myFinances', JSON.stringify(financeData));
                    }
                    syncAccountsBudgetUI();
                    return;
                }

                const fabBtn = ev.target.closest('[data-ab-fab-type]');
                if (fabBtn) {
                    const ft = fabBtn.getAttribute('data-ab-fab-type') || 'expense';
                    financeData.preferences.fabDefaultType = ft;
                    const legacySel = document.getElementById('pref-fab-default-type');
                    if (legacySel) {
                        legacySel.value = ft;
                        legacySel.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    syncAccountsBudgetUI();
                    return;
                }

                if (ev.target.closest('#btn-ab-open-savings-goal')) {
                    launchToolFromAccountsBudget({
                        returnOnAnyClose: true,
                        openFn: () => window.openSavingsGoalModal?.()
                    });
                    return;
                }

                if (ev.target.closest('#btn-ab-open-accounts')) {
                    launchToolFromAccountsBudget({
                        explicitModalId: 'accounts-modal',
                        returnOnAnyClose: false,
                        openFn: () => {
                            const accModal = document.getElementById('accounts-modal');
                            if (accModal) {
                                document.getElementById('account-detail-view')?.classList.add('hidden');
                                document.getElementById('accounts-list-view')?.classList.remove('hidden');
                                const renderFn = window.renderAccountsBreakdown
                                    || window.LumenViewCuentas?.renderAccountsBreakdown
                                    || (typeof renderAccountsBreakdown === 'function' ? renderAccountsBreakdown : null);
                                if (typeof renderFn === 'function') {
                                    renderFn(typeof currentBalances !== 'undefined' ? currentBalances : {});
                                }
                                accModal.classList.remove('hidden');
                            }
                        }
                    });
                    return;
                }

                if (ev.target.closest('#btn-ab-open-calibrator')) {
                    launchToolFromAccountsBudget({
                        explicitModalId: 'budget-calibrator-modal',
                        returnOnAnyClose: true,
                        openFn: () => window.openBudgetCalibratorModal?.()
                    });
                    return;
                }

                if (ev.target.closest('#btn-ab-open-annual-12m')) {
                    launchToolFromAccountsBudget({
                        explicitModalId: 'annual-control-modal',
                        returnOnAnyClose: false,
                        openFn: () => {
                            const annBtn = document.getElementById('open-annual-from-budget-btn');
                            if (annBtn) {
                                annBtn.click();
                            } else {
                                const annModal = document.getElementById('annual-control-modal');
                                annModal?.classList.remove('hidden');
                                window.renderAnnualControlTable?.();
                            }
                        }
                    });
                    return;
                }

                if (ev.target.closest('#btn-ab-clear-autocomplete')) {
                    if (typeof window.clearLumenAutocompleteMemory === 'function') {
                        window.clearLumenAutocompleteMemory();
                    }
                    syncAccountsBudgetUI();
                    window.showLumenToast?.('Memoria de sugerencias limpiada al 100%', 'success');
                }
            });
        }
        return viewEl;
    };

    const syncAccountsBudgetUI = () => {
        if (isLocked() || typeof financeData === 'undefined' || !financeData) return;
        syncMovementsMinimalToggles();

        const prefs = financeData.preferences || {};
        const scaleMap = { monthly: 'Escala mensual', daily: 'Escala diaria', weekly: 'Escala semanal', annual: 'Escala anual' };
        const curScale = prefs.budgetDisplayScale || 'monthly';
        const gCard = document.getElementById('budget-savings-goal-card');
        const goalTxt = (gCard?.textContent || '').trim();
        const goalOn = Boolean(gCard && goalTxt.length > 0 && !/fija un objetivo/i.test(goalTxt));

        const allAccs = (financeData.customAccounts || []).filter((a) => a && !String(a.id).startsWith('CxC_'));
        const archAccs = allAccs.filter((a) => a.isArchived);
        const activeAccs = allAccs.filter((a) => !a.isArchived);
        const remunAccs = activeAccs.filter((a) => a.category === 'asset' && a.isRemunerated && Number(a.remuneratedRateEA) > 0);
        const isolatedAccs = activeAccs.filter((a) => a.category === 'asset' && a.excludeFromLiquidity === true);
        const trAsExpAccs = activeAccs.filter((a) => a.category === 'asset' && a.excludeFromLiquidity === true && a.transferAsExpense === true);
        const exclStatsAccs = activeAccs.filter((a) => a.excludeFromStats === true);

        const globalCapAmt = Math.max(0, Number(financeData.monthlyBudget) || 0);
        const isGlobalOn = Boolean(prefs.useGlobalMonthlyBudget && globalCapAmt > 0);
        const curRuleMode = prefs.budgetRuleMode || 'none';
        const ruleCatObj = (typeof window.getBudgetRulesCatalog === 'function' ? window.getBudgetRulesCatalog() : []).find((r) => r.id === curRuleMode) || null;

        const menuSub = document.getElementById('menu-accounts-budget-sub');
        if (menuSub) {
            const parts = [
                isGlobalOn ? ('Global ' + fmtCompactSafe(globalCapAmt)) : (activeAccs.length + ' cuentas'),
                ruleCatObj ? ruleCatObj.shortLabel : (goalOn ? 'Meta activa' : (scaleMap[curScale] || 'Escala mensual')),
                prefs.groupAccountsByBank ? 'Agrupadas' : 'Captura limpia'
            ];
            menuSub.textContent = parts.join(' \u00b7 ');
        }

        const viewEl = document.getElementById(AB_VIEW_ID);
        if (!viewEl) return;

        // 1. KPIs superiores con color
        const kpiAcc = document.getElementById('pe-ab-kpi-accounts');
        if (kpiAcc) {
            kpiAcc.textContent = remunAccs.length > 0
                ? (activeAccs.length + ' \u00b7 ' + remunAccs.length + ' %E.A.')
                : (activeAccs.length + ' activas');
        }
        const kpiBud = document.getElementById('pe-ab-kpi-budget');
        if (kpiBud) {
            kpiBud.textContent = ruleCatObj
                ? ruleCatObj.shortLabel
                : (isGlobalOn ? fmtCompactSafe(globalCapAmt) : 'Modo libre');
        }
        const kpiGoal = document.getElementById('pe-ab-kpi-goal');
        if (kpiGoal) {
            kpiGoal.textContent = goalOn ? 'Activa \u2713' : 'Sin fijar';
            kpiGoal.style.color = goalOn ? 'var(--positive)' : 'var(--text-muted)';
        }

        // 2. Selector de Cuenta Predeterminada
        const defSel = document.getElementById('pref-ab-default-account');
        if (defSel) {
            const stripEm = typeof window.stripLeadingEmoji === 'function' ? window.stripLeadingEmoji : ((x) => String(x || ''));
            const selectable = activeAccs.filter((a) => a.category === 'asset' || a.category === 'credit_card');
            const curDef = selectable.find((a) => a.isDefault)?.id || selectable[0]?.id || '';
            defSel.innerHTML = selectable.map((a) => {
                const tag = a.category === 'credit_card' ? ' (TC)' : '';
                return '<option value="' + esc(a.id) + '">' + esc(stripEm(a.name) + tag) + '</option>';
            }).join('');
            if (curDef) defSel.value = String(curDef);
        }

        // 3. Switches de Cuentas y Reglas
        const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = Boolean(val); };
        setChk('pref-ab-group-banks', prefs.groupAccountsByBank);
        setChk('pref-ab-hide-zero', financeData.hideZeroAccounts);

        const badgesBox = document.getElementById('pref-ab-account-rules-badges');
        if (badgesBox) {
            const pills = [];
            pills.push('<span class="pe-ab-stat-pill is-green">' + remunAccs.length + ' remunerada' + (remunAccs.length === 1 ? '' : 's') + ' % E.A.</span>');
            pills.push('<span class="pe-ab-stat-pill is-blue">' + isolatedAccs.length + ' aislada' + (isolatedAccs.length === 1 ? '' : 's') + ' de liquidez</span>');
            if (trAsExpAccs.length > 0) {
                pills.push('<span class="pe-ab-stat-pill is-purple">' + trAsExpAccs.length + ' transf. = gasto</span>');
            }
            if (exclStatsAccs.length > 0) {
                pills.push('<span class="pe-ab-stat-pill is-amber">' + exclStatsAccs.length + ' fuera de gr\u00e1ficas</span>');
            }
            pills.push('<span class="pe-ab-stat-pill">' + archAccs.length + ' archivada' + (archAccs.length === 1 ? '' : 's') + '</span>');
            badgesBox.innerHTML = pills.join('');
        }

        const archBox = document.getElementById('pref-ab-archived-restore-box');
        if (archBox) {
            if (archAccs.length === 0) {
                archBox.classList.add('hidden');
                archBox.innerHTML = '';
            } else {
                const stripEm = typeof window.stripLeadingEmoji === 'function' ? window.stripLeadingEmoji : ((x) => String(x || ''));
                archBox.classList.remove('hidden');
                archBox.innerHTML = archAccs.map((a) => (
                    '<div class="pe-ab-inline-box" style="justify-content:space-between; padding:7px 10px;">' +
                        '<span style="font-size:0.75rem; font-weight:700; color:var(--text-main);">' + esc(stripEm(a.name)) + ' <small style="color:var(--text-muted);">(archivada)</small></span>' +
                        '<button type="button" class="mini-action-btn" data-ab-unarchive-acc="' + esc(a.id) + '" style="padding:3px 9px; font-size:0.6562rem; font-weight:800; color:var(--accent);">Restaurar</button>' +
                    '</div>'
                )).join('');
            }
        }

        // 4. Presupuesto, Reglas y Ahorro
        setChk('pref-ab-global-cap-switch', prefs.useGlobalMonthlyBudget);
        const capEditor = document.getElementById('pref-ab-global-cap-editor');
        const capInp = document.getElementById('pref-ab-global-cap-input');
        if (capEditor) capEditor.classList.toggle('hidden', !prefs.useGlobalMonthlyBudget);
        if (capInp && document.activeElement !== capInp) {
            capInp.value = globalCapAmt > 0
                ? (typeof window.formatNumberInput === 'function' ? window.formatNumberInput(globalCapAmt) : String(Math.round(globalCapAmt)))
                : '';
        }

        viewEl.querySelectorAll('[data-ab-brule]').forEach((btn) => {
            btn.classList.toggle('active', btn.getAttribute('data-ab-brule') === curRuleMode);
        });
        const ruleDescBox = document.getElementById('pref-ab-brule-live-desc');
        if (ruleDescBox) {
            if (!ruleCatObj) {
                ruleDescBox.innerHTML = '<b style="color:var(--text-main);">Modo Libre activo:</b> sin tarjetas adicionales en Presupuesto. Toca <b>? Qu\u00e9 son y ejemplos</b> para comparar los 5 m\u00e9todos.';
            } else {
                ruleDescBox.innerHTML = '<b style="color:var(--text-main);">' + esc(ruleCatObj.title) + ':</b> ' + esc(ruleCatObj.whatIs);
            }
        }
        const bbBox = document.getElementById('pref-ab-barebones-floor-box');
        const bbInp = document.getElementById('pref-ab-barebones-floor-input');
        if (bbBox) bbBox.classList.toggle('hidden', curRuleMode !== 'bare_bones_layers');
        if (bbInp && document.activeElement !== bbInp) {
            const cFloor = Math.max(0, Number(prefs.bareBonesFloorAmount) || 0);
            bbInp.value = cFloor > 0
                ? (typeof window.formatNumberInput === 'function' ? window.formatNumberInput(cFloor) : String(Math.round(cFloor)))
                : '';
        }

        const goalSub = document.getElementById('pref-ab-savings-goal-sub');
        if (goalSub) {
            goalSub.textContent = goalOn
                ? 'Meta activa y visible con barra de progreso en Presupuesto'
                : 'Sin meta fija (oculta en Presupuesto para mantenerlo limpio)';
        }

        setChk('pref-ab-deduct-pending', prefs.deductPendingFromBudget);
        setChk('pref-ab-macro-groups', prefs.groupBudgetByMacro);
        const archCatsChk = document.getElementById('toggle-archived-cats');
        setChk('pref-ab-show-archived-cats', archCatsChk?.checked);
        const archCatsCnt = ((financeData.categories?.expense || []).filter((c) => c?.isArchived).length) +
            ((financeData.categories?.income || []).filter((c) => c?.isArchived).length);
        const archCatsSub = document.getElementById('pref-ab-archived-cats-sub');
        if (archCatsSub) {
            archCatsSub.textContent = archCatsCnt > 0
                ? (archCatsCnt + ' categor\u00eda' + (archCatsCnt === 1 ? '' : 's') + ' archivada' + (archCatsCnt === 1 ? '' : 's') + ' actualmente')
                : 'No tienes categor\u00edas archivadas en este momento';
        }

        viewEl.querySelectorAll('[data-ab-scale]').forEach((btn) => {
            btn.classList.toggle('active', btn.getAttribute('data-ab-scale') === curScale);
        });

        const calPill = document.getElementById('pe-ab-calibrator-pill');
        if (calPill && typeof window.getCachedBudgetCalibrationCount === 'function' && typeof window.getMonthId === 'function') {
            const refDt = typeof currentDate !== 'undefined' ? currentDate : new Date();
            const cCnt = window.getCachedBudgetCalibrationCount(window.getMonthId(refDt));
            calPill.textContent = cCnt > 0 ? (cCnt + ' ajustes') : 'Al d\u00eda';
        }

        // 5. Movimientos y Flujo
        setChk('pref-ab-show-projections', prefs.showProjections !== false);
        const cardCashOn = isCardCashModeActive();
        viewEl.querySelectorAll('[data-ab-card-mode]').forEach((card) => {
            const m = card.getAttribute('data-ab-card-mode');
            card.classList.toggle('is-active', (m === 'payment') === cardCashOn);
        });
        setChk('pref-ab-carryover', isCarryOverActive());

        const curMovView = prefs.defaultMovementsView || 'daily';
        viewEl.querySelectorAll('[data-ab-mov-view]').forEach((btn) => {
            btn.classList.toggle('active', btn.getAttribute('data-ab-mov-view') === curMovView);
        });

        // 6. Captura (+) y Memoria
        const curFab = ['expense', 'income', 'transfer'].includes(prefs.fabDefaultType) ? prefs.fabDefaultType : 'expense';
        viewEl.querySelectorAll('[data-ab-fab-type]').forEach((btn) => {
            btn.classList.toggle('active', btn.getAttribute('data-ab-fab-type') === curFab);
        });
        setChk('pref-ab-quick-amount', prefs.quickEntryFocus === 'amount');
        setChk('pref-ab-always-merchant', prefs.alwaysShowMerchantInTx);
        setChk('pref-ab-balance-toast', prefs.showBalanceAfterSave !== false);
        setChk('pref-ab-remember-acc', prefs.rememberAccount !== false);
        setChk('pref-ab-remember-cat', prefs.rememberCategory !== false);
        setChk('pref-ab-ac-enabled', prefs.autocompleteEnabled !== false);

        const acStats = countActiveAutocompleteItems();
        const acPill = document.getElementById('pref-ab-ac-count-pill');
        if (acPill) {
            if (prefs.autocompleteEnabled === false) {
                acPill.textContent = 'Autocompletar pausado';
                acPill.className = 'pe-ab-stat-pill';
            } else if (acStats.concepts === 0 && acStats.merchants === 0) {
                acPill.textContent = 'Memoria limpia (0 sugerencias)';
                acPill.className = 'pe-ab-stat-pill is-green';
            } else {
                acPill.textContent = acStats.concepts + ' conceptos \u00b7 ' + acStats.merchants + ' comercios activos';
                acPill.className = 'pe-ab-stat-pill is-amber';
            }
        }

        if (typeof window.syncLumenModeDomMarkers === 'function') {
            window.syncLumenModeDomMarkers();
        }
    };

    const openProfileAccountsBudgetView = () => {
        if (isLocked()) return false;
        const profModal = document.getElementById('profile-modal');
        const mainView = document.getElementById('profile-main-view');
        const viewEl = ensureAccountsBudgetView();
        if (!profModal || !mainView || !viewEl) return false;

        syncAccountsBudgetUI();
        mainView.classList.add('hidden');
        profModal.querySelectorAll('.profile-body').forEach((v) => {
            if (v !== viewEl) v.classList.add('hidden');
        });
        viewEl.classList.remove('hidden');
        profModal.classList.remove('hidden');
        viewEl.scrollTop = 0;

        if (typeof window.syncProfileDynamicHeader === 'function') {
            window.syncProfileDynamicHeader();
        }
        const titleEl = document.getElementById('profile-sheet-title');
        if (titleEl) titleEl.textContent = 'Cuentas y Presupuesto';
        document.getElementById('profile-header-back-btn')?.classList.remove('hidden');
        document.getElementById('profile-header-action-btn')?.classList.add('hidden');
        return true;
    };

    document.addEventListener('click', (ev) => {
        if (_profileAbReturnCtx && !_profileAbReturnCtx.returnOnAnyClose) {
            const activeMId = _profileAbReturnCtx.modalId;
            const backHit = (activeMId === 'accounts-modal' && ev.target?.closest?.('#back-accounts-modal-btn'))
                || (activeMId === 'annual-control-modal' && ev.target?.closest?.('#back-annual-control-btn'));
            if (backHit) {
                ev.preventDefault();
                ev.stopPropagation();
                ev.stopImmediatePropagation();
                document.getElementById(activeMId)?.classList.add('hidden');
                restoreAccountsBudgetOrigin();
                return;
            }
            const activeModalEl = activeMId ? document.getElementById(activeMId) : null;
            if (activeModalEl && (ev.target === activeModalEl || ev.target?.closest?.(`#${activeMId} .btn-close-modal`))) {
                _profileAbReturnCtx = null;
            }
        }
        if (ev.target?.closest?.('#open-drawer-btn, #side-drawer, #dashboard-widgets-container, #budget-page-view')) {
            _profileAbReturnCtx = null;
        }
        if (ev.target?.closest?.('#btn-mov-card-mode, #btn-mov-carryover, #nav-movements, #toggle-zero-accounts-btn')) {
            setTimeout(() => {
                syncMovementsMinimalToggles();
                syncAccountsBudgetUI();
            }, 25);
        }
    }, true);

    window.addEventListener('lumen:vault-locked', () => {
        _profileAbReturnCtx = null;
        document.getElementById(AB_VIEW_ID)?.classList.add('hidden');
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            syncMovementsMinimalToggles();
            syncAccountsBudgetUI();
        }, { once: true });
    } else {
        syncMovementsMinimalToggles();
        syncAccountsBudgetUI();
    }

    window.openProfileAccountsBudgetView = openProfileAccountsBudgetView;
    if (globalThis.LumenViewPerfil && typeof globalThis.LumenViewPerfil === 'object') {
        globalThis.LumenViewPerfil = Object.freeze({
            ...globalThis.LumenViewPerfil,
            openProfileAccountsBudgetView,
            syncAccountsBudgetUI,
            syncMovementsMinimalToggles
        });
    }
})();

// ============================================================
// GUARDADO INMEDIATO DE SONIDO EN PERSONALIZACIÓN VISUAL
// ============================================================
(() => {
    'use strict';
    if (window._lumenThemeSoundBound) return;
    window._lumenThemeSoundBound = true;

    const ensureSoundInThemeView = () => {
        const themeView = document.getElementById('profile-theme-view');
        const animInp = document.getElementById('profile-enable-animations');
        if (!themeView || !animInp) return;

        let row = document.getElementById('theme-tx-sound-row');
        const motionWrap = document.getElementById('profile-motion-prefs-wrap');
        const animRow = animInp.closest('.switch-row, .pe-flat-row');
        const anchorEl = motionWrap || animRow;

        if (!row && anchorEl && anchorEl.parentElement) {
            row = document.createElement('div');
            row.id = 'theme-tx-sound-row';
            anchorEl.insertAdjacentElement('afterend', row);
        }

        if (row) {
            if (!row.classList.contains('lumen-motion-subblock') || !row.querySelector('.lumen-motion-head')) {
                row.className = 'lumen-motion-subblock';
                row.innerHTML = `
                    <div class="lumen-motion-head">
                        <div style="min-width:0; flex:1;">
                            <strong>Sonido al registrar</strong>
                            <small>Tono sutil al guardar ingresos, gastos o transferencias</small>
                        </div>
                        <div style="display:inline-flex; align-items:center; gap:8px; flex-shrink:0;">
                            <button type="button" id="btn-test-tx-sound" class="mini-action-btn" style="padding:4px 10px; font-size:0.6875rem; flex-shrink:0;">Probar</button>
                            <label class="switch" style="margin:0; flex-shrink:0;"><input type="checkbox" id="pref-tx-sound-enabled" checked><span class="slider"></span></label>
                        </div>
                    </div>
                `;
            }
            if (motionWrap && row.previousElementSibling !== motionWrap) {
                motionWrap.insertAdjacentElement('afterend', row);
            }
        }

        const sndInp = document.getElementById('pref-tx-sound-enabled');
        if (sndInp && typeof financeData !== 'undefined') {
            sndInp.checked = financeData?.preferences?.txSoundEnabled !== false;
        }
    };

    document.addEventListener('change', (ev) => {
        if (ev.target?.id === 'pref-tx-sound-enabled') {
            if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined') return;
            if (!financeData.preferences) financeData.preferences = {};
            financeData.preferences.txSoundEnabled = Boolean(ev.target.checked);
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            window.syncProfileMenuMeta?.();
        }
    }, true);

    document.addEventListener('click', (ev) => {
        if (ev.target?.closest?.('#btn-test-tx-sound')) {
            if (typeof window.playLumenTxSound === 'function') {
                window.playLumenTxSound('income', true);
            }
        } else if (ev.target?.closest?.('#menu-theme-btn')) {
            requestAnimationFrame(ensureSoundInThemeView);
        }
    }, true);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(ensureSoundInThemeView, 40), { once: true });
    } else {
        setTimeout(ensureSoundInThemeView, 40);
    }
})();
