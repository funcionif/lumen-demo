// ============================================================
// JS/TELEMETRY.JS — TELEMETRÍA DE PRODUCTO PRIVADA (GA4 / FIREBASE)
// Lista blanca estricta: cero saldos, cero montos, cero textos libres.
// ============================================================
(() => {
    'use strict';

    const IS_DEMO = Boolean(globalThis.LUMEN_IS_WEB_DEMO);
    const IS_NATIVE = Boolean(globalThis.Capacitor?.isNativePlatform?.());
    const ENV_LABEL = IS_DEMO ? 'demo_web' : (IS_NATIVE ? 'app_android' : 'app_pwa');
    const OPT_IN_KEY = 'myFinancesAnalyticsOptIn';

    const TRACKED_CLICK_TARGETS = Object.freeze({
        // Navegación principal y cabecera
        'nav-home':                { event: 'lumen_nav_click',    feature: 'tab_resumen',             surface: 'dock' },
        'nav-movements':           { event: 'lumen_nav_click',    feature: 'tab_movimientos',         surface: 'dock' },
        'nav-budget':              { event: 'lumen_nav_click',    feature: 'tab_presupuesto',         surface: 'dock' },
        'fab-btn':                 { event: 'lumen_nav_click',    feature: 'btn_nuevo_movimiento',    surface: 'dock' },
        'open-drawer-btn':         { event: 'lumen_nav_click',    feature: 'menu_lateral',            surface: 'topbar' },
        'profile-trigger-btn':     { event: 'lumen_nav_click',    feature: 'mi_perfil_modal',         surface: 'topbar' },
        'btn-toggle-privacy':      { event: 'lumen_feature_open', feature: 'modo_privacidad_ojo',     surface: 'topbar' },
        'toggle-privacy-btn':      { event: 'lumen_feature_open', feature: 'modo_privacidad_ojo',     surface: 'topbar' },

        // Módulos del Menú Lateral
        'drawer-accounts':         { event: 'lumen_feature_open', feature: 'cuentas_liquidez',        surface: 'drawer' },
        'drawer-cards':            { event: 'lumen_feature_open', feature: 'tarjetas_credito',        surface: 'drawer' },
        'drawer-debts':            { event: 'lumen_feature_open', feature: 'prestamos_deudas',        surface: 'drawer' },
        'drawer-receivables':      { event: 'lumen_feature_open', feature: 'deudas_a_favor_cxc',      surface: 'drawer' },
        'drawer-debt-planner':     { event: 'lumen_feature_open', feature: 'plan_avalancha_nieve',    surface: 'drawer' },
        'drawer-subscriptions':    { event: 'lumen_feature_open', feature: 'recurrentes',             surface: 'drawer' },
        'drawer-pockets':          { event: 'lumen_feature_open', feature: 'bolsillos_ahorro',        surface: 'drawer' },
        'drawer-cdt':              { event: 'lumen_feature_open', feature: 'portafolio_cdt',          surface: 'drawer' },
        'drawer-calendar':         { event: 'lumen_feature_open', feature: 'super_calendario',        surface: 'drawer' },
        'drawer-assets':           { event: 'lumen_feature_open', feature: 'activos_fijos',           surface: 'drawer' },
        'drawer-health':           { event: 'lumen_feature_open', feature: 'salud_financiera',        surface: 'drawer' },
        'drawer-analytics':        { event: 'lumen_feature_open', feature: 'analitica_graficos',      surface: 'drawer' },
        'drawer-trip-mode':        { event: 'lumen_feature_open', feature: 'modo_viaje',              surface: 'drawer' },
        'drawer-mode-pill':        { event: 'lumen_feature_open', feature: 'selector_modo_uso',       surface: 'drawer_footer' },

        // Los 10 Asesores Inteligentes
        'drawer-debt-refinance':   { event: 'lumen_feature_open', feature: 'asesor_refinanciacion',    surface: 'advisors' },
        'drawer-credit-score':     { event: 'lumen_feature_open', feature: 'asesor_perfil_crediticio', surface: 'advisors' },
        'drawer-card-advisor':     { event: 'lumen_feature_open', feature: 'asesor_mejor_tarjeta',     surface: 'advisors' },
        'drawer-smart-purchase':   { event: 'lumen_feature_open', feature: 'asesor_compra_intelig',   surface: 'advisors' },
        'drawer-credit-sim':       { event: 'lumen_feature_open', feature: 'simulador_credito',       surface: 'advisors' },
        'drawer-credit-compare':   { event: 'lumen_feature_open', feature: 'comparador_bancos',       surface: 'advisors' },
        'drawer-portfolio-buyout': { event: 'lumen_feature_open', feature: 'compra_cartera',          surface: 'advisors' },
        'drawer-savings-calc':     { event: 'lumen_feature_open', feature: 'calculadora_ahorro',      surface: 'advisors' },
        'drawer-gmf-calc':         { event: 'lumen_feature_open', feature: 'calculadora_4x1000',      surface: 'advisors' },
        'drawer-month-recap':      { event: 'lumen_feature_open', feature: 'resumen_del_mes',         surface: 'advisors' },

        // Subvistas de Perfil
        'menu-salary-btn':         { event: 'lumen_feature_open', feature: 'nomina_prestaciones',     surface: 'profile' },
        'menu-tax-params-btn':     { event: 'lumen_feature_open', feature: 'parametros_uvt_dian',     surface: 'profile' },
        'menu-calc-options-btn':   { event: 'lumen_feature_open', feature: 'opciones_calculo',        surface: 'profile' },
        'menu-theme-btn':          { event: 'lumen_feature_open', feature: 'personalizacion_visual',  surface: 'profile' },
        'menu-widgets-btn':        { event: 'lumen_feature_open', feature: 'gestor_widgets',          surface: 'profile' },
        'menu-backup-btn':         { event: 'lumen_feature_open', feature: 'copia_seguridad',         surface: 'profile' }
    });

    const ALLOWED_PARAM_KEYS = new Set([
        'asset_env', 'app_version', 'ui_mode', 'prev_mode', 'origin',
        'feature_id', 'surface', 'cmd_name', 'tx_type', 'action', 'cta_id'
    ]);

    const sanitizeToken = (val) => String(val ?? '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_:-]/g, '_')
        .slice(0, 40);

    const getOptInPref = () => {
        if (IS_DEMO) return true;
        try {
            const raw = localStorage.getItem(OPT_IN_KEY);
            return raw === null ? true : raw === 'true';
        } catch (_) {
            return true;
        }
    };

    const setOptInPref = (enabled) => {
        const flag = Boolean(enabled);
        try { localStorage.setItem(OPT_IN_KEY, flag ? 'true' : 'false'); } catch (_) {}
        try {
            const fb = globalThis.Capacitor?.Plugins?.FirebaseAnalytics;
            if (IS_NATIVE && fb?.setEnabled) {
                fb.setEnabled({ enabled: flag }).catch(() => {});
            }
        } catch (_) {}
    };

    const isTelemetryEnabled = () => {
        if (IS_DEMO) return true;
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return false;
        if (typeof globalThis.hasAcceptedLumenLegalV231 === 'function' && !globalThis.hasAcceptedLumenLegalV231()) return false;
        return getOptInPref();
    };

    const getCurrentModeSafe = () => {
        const m = typeof globalThis.getLumenMode === 'function' ? globalThis.getLumenMode() : 'expert';
        return ['essential', 'intermediate', 'expert'].includes(m) ? m : 'expert';
    };

    const sendUserProperty = (key, value) => {
        if (!isTelemetryEnabled()) return;
        const cleanVal = sanitizeToken(value);
        try {
            const fb = globalThis.Capacitor?.Plugins?.FirebaseAnalytics;
            if (IS_NATIVE && fb?.setUserProperty) {
                fb.setUserProperty({ key, value: cleanVal }).catch(() => {});
                return;
            }
            if (typeof globalThis.gtag === 'function') {
                globalThis.gtag('set', 'user_properties', { [key]: cleanVal });
            }
        } catch (_) {}
    };

    const track = (eventName, rawParams = {}) => {
        if (!isTelemetryEnabled()) return;
        const safeEvent = sanitizeToken(eventName);
        if (!safeEvent) return;

        const cleanParams = {
            asset_env: ENV_LABEL,
            ui_mode: getCurrentModeSafe(),
            app_version: typeof APP_VERSION === 'string' ? sanitizeToken(APP_VERSION) : '2_3_2'
        };

        Object.entries(rawParams || {}).forEach(([k, v]) => {
            if (ALLOWED_PARAM_KEYS.has(k) && v !== undefined && v !== null) {
                cleanParams[k] = sanitizeToken(v);
            }
        });

        try {
            const fb = globalThis.Capacitor?.Plugins?.FirebaseAnalytics;
            if (IS_NATIVE && fb?.logEvent) {
                fb.logEvent({ name: safeEvent, params: cleanParams }).catch(() => {});
                return;
            }
            if (typeof globalThis.gtag === 'function') {
                globalThis.gtag('event', safeEvent, cleanParams);
            }
        } catch (_) {}
    };

    // 1. Cambios de Modo de Uso (Esencial / Intermedio / Experto)
    window.addEventListener('lumen:mode-changed', (ev) => {
        const detail = ev?.detail || {};
        const nextMode = detail.mode || getCurrentModeSafe();
        sendUserProperty('lumen_ui_mode', nextMode);
        if (detail.source && detail.source !== 'boot' && detail.source !== 'vault_reload') {
            track('lumen_mode_select', {
                ui_mode: nextMode,
                prev_mode: detail.previousMode || 'unknown',
                origin: detail.source
            });
        }
    });

    // 2. Delegación única de clics (data-track, IDs mapeados y data-lumen-cmd)
    document.addEventListener('click', (ev) => {
        if (!isTelemetryEnabled()) return;

        const manualEl = ev.target?.closest?.('[data-track]');
        if (manualEl) {
            track('lumen_feature_open', {
                feature_id: manualEl.getAttribute('data-track'),
                surface: manualEl.getAttribute('data-track-surface') || 'custom'
            });
            return;
        }

        const idEl = ev.target?.closest?.('[id]');
        if (idEl && Object.prototype.hasOwnProperty.call(TRACKED_CLICK_TARGETS, idEl.id)) {
            const cfg = TRACKED_CLICK_TARGETS[idEl.id];
            track(cfg.event, { feature_id: cfg.feature, surface: cfg.surface });
            return;
        }

        const cmdEl = ev.target?.closest?.('[data-lumen-cmd]');
        if (cmdEl) {
            track('lumen_cmd_click', {
                cmd_name: cmdEl.getAttribute('data-lumen-cmd'),
                surface: cmdEl.closest('.modal')?.id || 'main'
            });
        }
    }, true);

    // 3. Interruptor de privacidad en Seguridad y PIN (solo fuera de Demo)
    const mountPrivacyToggle = () => {
        if (IS_DEMO || document.getElementById('pref-analytics-opt-in')) return;
        const host = document.getElementById('profile-security-view');
        if (!host) return;

        const row = document.createElement('div');
        row.className = 'switch-row';
        row.style.marginTop = '12px';
        row.innerHTML = `
            <div>
                <strong>Estadísticas de uso anónimas</strong>
                <small>Ayuda a mejorar Lumen compartiendo qué botones y modos se usan (sin saldos ni datos financieros)</small>
            </div>
            <label class="switch">
                <input type="checkbox" id="pref-analytics-opt-in">
                <span class="slider"></span>
            </label>
        `;
        host.appendChild(row);

        const chk = row.querySelector('#pref-analytics-opt-in');
        if (chk) {
            chk.checked = getOptInPref();
            chk.addEventListener('change', (e) => {
                setOptInPref(e.target.checked);
                if (e.target.checked) sendUserProperty('lumen_ui_mode', getCurrentModeSafe());
            });
        }
    };

    const bootTelemetry = () => {
        setOptInPref(getOptInPref());
        mountPrivacyToggle();
        setTimeout(() => sendUserProperty('lumen_ui_mode', getCurrentModeSafe()), 600);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootTelemetry, { once: true });
    } else {
        bootTelemetry();
    }

    globalThis.LumenTelemetry = Object.freeze({
        track,
        isEnabled: isTelemetryEnabled,
        setEnabled: setOptInPref,
        syncModeProperty: () => sendUserProperty('lumen_ui_mode', getCurrentModeSafe())
    });
})();