(function () {
    'use strict';

    var GA_ID = 'G-B2QMCM70LY';
    var CONSENT_KEY = 'lumen_web_cookie_consent';
    var gaLoaded = false;
    var consentState = null;

    // Captura localStorage nativo antes de que demo-showcase.js aísle los datos financieros en RAM
    var nativeStorage = null;
    var nativeGetItem = null;
    var nativeSetItem = null;
    try {
        nativeStorage = window.localStorage;
        nativeGetItem = Storage.prototype.getItem;
        nativeSetItem = Storage.prototype.setItem;
    } catch (err) {}

    window.dataLayer = window.dataLayer || [];
    function gtag() {
        if (consentState === 'granted') {
            window.dataLayer.push(arguments);
        }
    }
    window.gtag = gtag;

    function readConsent() {
        try {
            if (nativeStorage && nativeGetItem) {
                return nativeGetItem.call(nativeStorage, CONSENT_KEY);
            }
        } catch (err) {}
        return null;
    }

    function saveConsent(val) {
        try {
            if (nativeStorage && nativeSetItem) {
                nativeSetItem.call(nativeStorage, CONSENT_KEY, val);
            }
        } catch (err) {}
    }

    function clearGaCookies() {
        var names = ['_ga', '_gid', '_gat', '_ga_' + GA_ID.replace('G-', '')];
        var host = (window.location && window.location.hostname) ? window.location.hostname : '';
        var cleanHost = host.replace(/^www\./i, '');
        var domains = ['', host];
        if (cleanHost) domains.push('.' + cleanHost);
        names.forEach(function (name) {
            domains.forEach(function (dom) {
                var domPart = dom ? '; domain=' + dom : '';
                document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + domPart + '; SameSite=Lax';
            });
        });
    }

    function injectGtagScript() {
        if (document.getElementById('lumen-demo-gtag-js')) return;
        var s = document.createElement('script');
        s.id = 'lumen-demo-gtag-js';
        s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
        document.head.appendChild(s);
    }

    function loadGoogleAnalytics(isExplicitAccept) {
        if (gaLoaded) return;
        gaLoaded = true;
        window['ga-disable-' + GA_ID] = false;

        gtag('consent', 'default', {
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied',
            analytics_storage: 'granted'
        });
        gtag('js', new Date());
        gtag('config', GA_ID, {
            allow_google_signals: false,
            allow_ad_personalization_signals: false,
            anonymize_ip: true
        });

        if (isExplicitAccept) {
            gtag('event', 'lumen_cookie_consent', {
                consent_action: 'accept',
                asset_env: 'demo_web'
            });
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', injectGtagScript, { once: true });
        } else {
            injectGtagScript();
        }
    }

    function applyConsent(choice, isUserClick) {
        consentState = choice;
        saveConsent(choice);

        if (choice === 'granted') {
            if (gaLoaded) {
                window['ga-disable-' + GA_ID] = false;
                gtag('consent', 'update', { analytics_storage: 'granted' });
                if (isUserClick) {
                    gtag('event', 'lumen_cookie_consent', {
                        consent_action: 'accept',
                        asset_env: 'demo_web'
                    });
                }
            } else {
                loadGoogleAnalytics(Boolean(isUserClick));
            }
        } else {
            window['ga-disable-' + GA_ID] = true;
            if (gaLoaded) {
                window.dataLayer.push(['consent', 'update', { analytics_storage: 'denied' }]);
            }
            clearGaCookies();
        }
    }

    consentState = readConsent();
    if (consentState === 'granted') {
        loadGoogleAnalytics(false);
    } else {
        window['ga-disable-' + GA_ID] = true;
    }

    function mountDemoCookieBanner() {
        if (document.getElementById('lumen-demo-cookie-banner')) return;

        var styleEl = document.createElement('style');
        styleEl.id = 'lumen-demo-cookie-style';
        styleEl.textContent = [
            'html:has(#lumen-splash-screen:not(.splash-hide)) #lumen-demo-cookie-banner,',
            'body.app-locked #lumen-demo-cookie-banner {',
            '  opacity: 0 !important; visibility: hidden !important; pointer-events: none !important;',
            '}',
            '#lumen-demo-cookie-banner {',
            '  position: fixed; left: 50%; bottom: calc(78px + env(safe-area-inset-bottom, 0px)); z-index: 895;',
            '  width: calc(100% - 24px); max-width: 680px; padding: 14px 16px; border-radius: 18px;',
            '  background: rgba(11, 15, 25, 0.96); color: rgba(248, 250, 252, 0.90);',
            '  border: 1px solid rgba(255, 255, 255, 0.14); box-shadow: 0 20px 46px rgba(8, 12, 20, 0.34);',
            '  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);',
            '  display: flex; flex-direction: column; gap: 11px; box-sizing: border-box;',
            '  opacity: 0; visibility: hidden; pointer-events: none;',
            '  transform: translate3d(-50%, 14px, 0);',
            '  transition: opacity 0.25s ease, transform 0.28s ease, visibility 0.25s;',
            '}',
            '#lumen-demo-cookie-banner.is-visible {',
            '  opacity: 1; visibility: visible; pointer-events: auto; transform: translate3d(-50%, 0, 0);',
            '}',
            '@media (min-width: 1024px) {',
            '  #lumen-demo-cookie-banner {',
            '    bottom: 18px; flex-direction: row; align-items: center; justify-content: space-between; gap: 16px; padding: 15px 20px;',
            '  }',
            '}',
            '.lumen-demo-cookie-copy { margin: 0; font-size: 0.75rem; line-height: 1.48; color: rgba(248, 250, 252, 0.86); }',
            '.lumen-demo-cookie-copy strong { color: #FFFFFF; font-weight: 800; }',
            '.lumen-demo-cookie-copy a { color: #00C49F; font-weight: 700; text-decoration: underline; }',
            '.lumen-demo-cookie-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; flex-shrink: 0; }',
            '@media (min-width: 1024px) { .lumen-demo-cookie-actions { display: flex; align-items: center; } }',
            '.lumen-demo-cookie-btn {',
            '  appearance: none; -webkit-appearance: none; padding: 8px 14px; border-radius: 999px;',
            '  font-family: inherit; font-size: 0.74rem; font-weight: 700; cursor: pointer; white-space: nowrap;',
            '}',
            '#btn-demo-cookie-reject { background: transparent; border: 1px solid rgba(255, 255, 255, 0.26); color: #F8FAFC; }',
            '#btn-demo-cookie-accept { background: #00C49F; border: 1px solid #00C49F; color: #052E24; font-weight: 800; }'
        ].join('\n');
        document.head.appendChild(styleEl);

        var banner = document.createElement('div');
        banner.id = 'lumen-demo-cookie-banner';
        banner.setAttribute('role', 'region');
        banner.setAttribute('aria-label', 'Preferencias de cookies');
        banner.innerHTML =
            '<p class="lumen-demo-cookie-copy">' +
                '<strong>Cookies de analítica.</strong> Usamos Google Analytics 4 solo para medir qué módulos de la demo resultan más útiles (sin anuncios ni datos financieros). ' +
                '<a href="./privacidad.html" target="_blank" rel="noopener noreferrer">Política de Privacidad</a>.' +
            '</p>' +
            '<div class="lumen-demo-cookie-actions">' +
                '<button type="button" class="lumen-demo-cookie-btn" id="btn-demo-cookie-reject">Solo necesarias</button>' +
                '<button type="button" class="lumen-demo-cookie-btn" id="btn-demo-cookie-accept">Aceptar</button>' +
            '</div>';
        document.body.appendChild(banner);

        function showBanner() { banner.classList.add('is-visible'); }
        function hideBanner() { banner.classList.remove('is-visible'); }

        window.openLumenCookiePrefs = showBanner;

        if (consentState !== 'granted' && consentState !== 'denied') {
            showBanner();
        }

        document.getElementById('btn-demo-cookie-accept')?.addEventListener('click', function () {
            applyConsent('granted', true);
            hideBanner();
        });

        document.getElementById('btn-demo-cookie-reject')?.addEventListener('click', function () {
            applyConsent('denied', true);
            hideBanner();
        });

        document.addEventListener('click', function (e) {
            if (e.target && e.target.closest && e.target.closest('[data-lumen-cookie-prefs]')) {
                e.preventDefault();
                if (typeof window.closeSideDrawer === 'function') {
                    window.closeSideDrawer();
                }
                showBanner();
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountDemoCookieBanner);
    } else {
        mountDemoCookieBanner();
    }
})();