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
        setTextIfChanged(themeSub, `Tema ${modeMap[curMode] || 'Automático'} · Colores y animaciones`);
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