// ============================================================
// security.js (v2.3.0) - NUCLEO INTEGRAL DE SEGURIDAD LUMEN
// Cifrado AES-256-GCM + PBKDF2 (210.000 iteraciones), Boveda RAM,
// Escudo Anti-XSS compatible con CSP estricto, Rate-Limit,
// Sanitizacion Anti-Prototype-Pollution y Cortafuegos Local-First.
// ============================================================
(function () {
    'use strict';

    // --- 1. ESCAPADO Y SANITIZACION DE DATOS ---
    const HTML_ESCAPE_MAP = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
        '`': '&#96;'
    };

    const escapeHtml = (val) => {
        if (val === null || val === undefined) return '';
        return String(val).replace(/[&<>"'`]/g, (ch) => HTML_ESCAPE_MAP[ch]);
    };

    const escapeAttr = (val) => escapeHtml(val).replace(/[\r\n]/g, ' ');

    // Previene Path Traversal, nombres reservados de Windows y caracteres de control en descargas
    const sanitizeFileName = (rawName, fallback = 'archivo_lumen.txt') => {
        const cleaned = String(rawName || '')
            .replace(/[\x00-\x1f\x80-\x9f]/g, '')
            .replace(/\.\.+/g, '_')
            .replace(/[\/\\:*?"<>|]/g, '_')
            .replace(/^\.+/, '')
            .trim()
            .slice(0, 90)
            .replace(/[. ]+$/, '');
        if (!cleaned || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(cleaned)) {
            return fallback;
        }
        return cleaned;
    };

    // Previene inyeccion CRLF y escapes truncados en propiedades iCalendar (.ics)
    const sanitizeIcsField = (rawText, maxLen = 250) => {
        return String(rawText || '')
            .replace(/[\r\n]+/g, ' - ')
            .replace(/[\x00-\x1f]/g, '')
            .replace(/([,;\\])/g, '\\$1')
            .trim()
            .slice(0, maxLen)
            .replace(/\\+$/, '');
    };

    // Previene CSV Formula Injection (=, +, -, @, |, tab, CR) en hojas de calculo
    const sanitizeCsvCell = (rawVal) => {
        const str = String(rawVal ?? '').replace(/[\r\n]+/g, ' ').trim();
        if (/^[=+\-@|\t]/.test(str) && !/^-[\d.,]+$/.test(str)) {
            return "'" + str;
        }
        return str;
    };

    // Comparacion en tiempo constante para evitar oraculos de temporizacion
    const timingSafeEqual = (a, b) => {
        const strA = String(a || '');
        const strB = String(b || '');
        const len = Math.max(strA.length, strB.length);
        let diff = strA.length ^ strB.length;
        for (let i = 0; i < len; i++) {
            diff |= (strA.charCodeAt(i) || 0) ^ (strB.charCodeAt(i) || 0);
        }
        return diff === 0;
    };

    globalThis.escapeHtml = escapeHtml;
    globalThis.escapeAttr = escapeAttr;
    globalThis.sanitizeFileName = sanitizeFileName;
    globalThis.sanitizeIcsField = sanitizeIcsField;
    globalThis.sanitizeCsvCell = sanitizeCsvCell;

    // --- 2. ESCUDO REACTIVO DEL DOM Y CONVERSOR CSP-SAFE (SIN EVAL NI LISTENERS SUELTOS) ---
    const BLOCKED_TAGS = new Set(['SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'APPLET', 'BASE', 'META', 'LINK', 'FOREIGNOBJECT', 'ANIMATE', 'SET']);
    const ALLOWED_CMD_NAMES = new Set([
        'openDiagnosticBaselineModal',
        'jumpFromDiagnosticAction',
        'toggleHealthWhatIfLab',
        'applyHealthWhatIfSelection',
        'openCardPurchaseMutationModal',
        'openExternalQuickCaptureGuide',
        'openAndroidWidgetsShowcase',
        'openClassificationRulesModal',
        'openQuickLoansModal',
        'openHouseholdSpaceModal',
        'openPendingExternalDraftFlow',
            'openTaxYearTransitionModal',
        'previewTax2027PushFlow',
        'setLumenMode',
        'switchLumenModeFlow',
        'openLumenModeSelector',
        'openProfileAccountView',
        'showHealthTip',
        'openSavingsSection',
        'openBentoMonthPicker',
        'openAccountDetail',
        'deleteAccount',
        'toggleArchiveAccount',
        'markAccountReconciledToday',
        'creditRemuneratedYieldNow',
        'toggleGroupAccountsByBank',
        'openMonthlyBudgetConfig',
        'openSubcatMonthsConfig',
        'deleteCategory',
        'deleteSubcategory',
        'setBudgetDisplayScale',
        'openSavingsGoalModal',
        'promoteSubcategoryToCategory',
        'moveSubcategoryModal',
        'demoteCategoryToSubcategory',
        'toggleArchiveSubcategory',
        'setMovementsPeriodView',
        'toggleCardExpenseViewMode',
        'toggleCarryOverBalance',
        'removePlannerExtra',
        'processSubscriptionPayment',
        'toggleSubscriptionPause',
        'editSubscription',
        'openPocketHistoryModal',
        'openEditPocket',
        'deletePocket',
        'openPocketAction',
        'openAssetDetail',
        'filterByTxTag',
        'openTagsManagerModal',
        'openTxReceiptViewer',
        'restoreTxFromTrash',
        'permanentlyDeleteTx',
        'removeSplitItem',
        'openEditModal',
        'openReceivablesModal',
        'openCxcCollectAction',
        'shareCxcReminder',
        'openCxcWriteOffAction',
        'openNotificationsCenter',
        'openCashProjectionFlow',
        'openQuickTxFlow',
        'openLumiDraftTxFlow',
        'confirmLumiAliasFlow',
        'openQuickGmfTxFlow',
        'openAccountsOverviewFlow',
        'openCardsOverviewFlow',
        'openDebtsOverviewFlow',
        'openDebtPlannerFlow',
        'openPortfolioBuyoutFlow',
        'openPortfolioBuyoutModal',
        'openDebtRefinanceFlow',
        'openDebtRefinanceModal',
        'openCreditScoreFlow',
        'openCreditScoreModal',
        'openCreditCompareFlow',
        'openCreditCompareModal',
        'openGmfCalculatorFlow',
        'openSavingsCalcFlow',
        'openCardAdvisorModal',
        'openSmartPurchaseModal',
        'openCreditSimulatorModal',
        'openBudgetFlow',
        'openCdtPortfolioFlow',
        'openPocketsFlow',
        'openSubscriptionsFlow',
        'openHealthFlow',
        'openAssetsFlow',
        'openHistoryFilterFlow',
        'openMonthlyRecapModal',
        'openLumiPulseTopic',
        'dismissDailyPulseSignal',
        'selectTxAccountFromTip',
        'retryDashboardWidget',
        'setThemeColorMode',
        'setHeroPaletteBase',
        'setHarmonyAccent',
        'setCanvasPreset',
        'setSemanticColor',
        'setEntityMateColor',
        'openEntityColorSheet',
        'resetHarmonyStudio',
        'openPcBridgeModal',
        'togglePcBridgeServer',
        'regeneratePcBridgeCode',
        'copyPcBridgeUrl',
        'disconnectPcClientSession'
    ]);

    const SAFE_ONCLICK_REGEX = /^((?:event\.stopPropagation\(\);\s*)?)((?:forceCloseAllModals\(\);\s*)?)(?:window\.)?([a-zA-Z0-9_]+)\s*\(([^;{}()]*)\)\s*;?\s*$/;

    const parsePrimitiveArgs = (rawArgsStr) => {
        const trimmed = String(rawArgsStr || '').trim();
        if (!trimmed) return [];
        const args = [];
        let i = 0;
        while (i < trimmed.length) {
            while (i < trimmed.length && /\s/.test(trimmed[i])) i++;
            if (i >= trimmed.length) break;

            const ch = trimmed[i];
            if (ch === "'" || ch === '"') {
                const quote = ch;
                i++;
                let val = '';
                while (i < trimmed.length && trimmed[i] !== quote) {
                    if (trimmed[i] === '\\' && i + 1 < trimmed.length) {
                        i++;
                        val += trimmed[i];
                    } else {
                        val += trimmed[i];
                    }
                    i++;
                }
                if (trimmed[i] !== quote) return null;
                i++;
                args.push(val);
            } else {
                let token = '';
                while (i < trimmed.length && trimmed[i] !== ',') {
                    token += trimmed[i];
                    i++;
                }
                const cleanTok = token.trim();
                if (cleanTok === 'this') args.push('__LUMEN_SELF__');
                else if (cleanTok === 'true') args.push(true);
                else if (cleanTok === 'false') args.push(false);
                else if (cleanTok === 'null') args.push(null);
                else if (/^-?\d+(?:\.\d+)?$/.test(cleanTok)) args.push(Number(cleanTok));
                else return null;
            }

            while (i < trimmed.length && /\s/.test(trimmed[i])) i++;
            if (i < trimmed.length) {
                if (trimmed[i] !== ',') return null;
                i++;
            }
        }
        return args;
    };

    const upgradeSafeInlineOnclick = (node, rawVal) => {
        const match = SAFE_ONCLICK_REGEX.exec(String(rawVal || '').trim());
        if (!match) return false;
        const stopProp = Boolean(match[1]);
        const closeModals = Boolean(match[2]);
        const fnName = match[3];
        if (!ALLOWED_CMD_NAMES.has(fnName)) return false;
        const parsedArgs = parsePrimitiveArgs(match[4]);
        if (parsedArgs === null) return false;

        node.setAttribute('data-lumen-cmd', fnName);
        node.setAttribute('data-lumen-args', JSON.stringify(parsedArgs));
        if (stopProp) node.setAttribute('data-lumen-stop', '1');
        if (closeModals) node.setAttribute('data-lumen-close', '1');
        return true;
    };

    const MAX_SAFE_CMD_ARGS = 5;
    const MAX_SAFE_CMD_STR_LEN = 240;

    const isSafeCommandPrimitive = (val) => {
        if (val === null || typeof val === 'boolean') return true;
        if (typeof val === 'number') return Number.isFinite(val);
        if (typeof val === 'string') return val.length <= MAX_SAFE_CMD_STR_LEN;
        return false;
    };

    // Invocado exclusivamente desde el enrutador global unico de app.js
    const dispatchSafeCommand = (cmdEl, event) => {
        if (!cmdEl || cmdEl.nodeType !== 1) return false;
        if (
            (isPinConfigured() && !vaultUnlocked) ||
            (typeof document !== 'undefined' && document.body?.classList?.contains('app-locked'))
        ) {
            return false;
        }
        const fnName = cmdEl.getAttribute('data-lumen-cmd');
        if (!fnName || !ALLOWED_CMD_NAMES.has(fnName)) return false;

        let args = [];
        try {
            const rawAttr = cmdEl.getAttribute('data-lumen-args');
            const raw = rawAttr ? JSON.parse(rawAttr) : [];
            if (!Array.isArray(raw) || raw.length > MAX_SAFE_CMD_ARGS || !raw.every(isSafeCommandPrimitive)) {
                return false;
            }
            args = raw.map((item) => (item === '__LUMEN_SELF__' ? cmdEl : item));
        } catch {
            return false;
        }

        if (cmdEl.getAttribute('data-lumen-stop') === '1' && event?.stopPropagation) {
            event.stopPropagation();
        }
        if (cmdEl.getAttribute('data-lumen-close') === '1' && typeof globalThis.forceCloseAllModals === 'function') {
            globalThis.forceCloseAllModals();
        }

        const targetFn = globalThis[fnName];
        if (typeof targetFn === 'function') {
            targetFn.apply(null, args);
            return true;
        }
        return false;
    };

    const ALLOWED_LOCAL_SCRIPTS = new Set([
        'security.js',
        'theme.js',
        'core.js',
        'calculations.js',
        'db.js',
        'view-transactions.js',
        'view-onboarding.js',
        'view-perfil.js',
        'telemetry.js',
        'view-bento-ui.js',
        'view-viajes.js',
        'view-nomina.js',
        'view-ahorro.js',
        'view-recurrentes.js',
        'view-presupuesto.js',
        'view-cuentas.js',
        'view-simuladores.js',
        'view-activos.js',
        'view-analitica.js',
        'app-auth-modals.js',
        'app-dashboard.js',
        'app-native-fx.js',
        'app-cdt-lumi.js',
        'app-tx-packs.js',
        'app-history.js',
        'app-omnimodal.js',
        'nomina-co.js',
        'creditos.js',
        'rotativos.js',
        'estadisticas.js',
        'proyecciones.js',
        'recurrentes.js',
        'cxc.js',
        'viajes.js',
        'banca-co.js',
        'onboarding.js',
        'reglas.js',
        'view-reglas.js',
        'hogar.js',
        'view-hogar.js',
        'info.js',
        'ui.js',
        'app.js',
        'modules.js',
        'puntaje-crediticio.js',
        'view-puntaje-crediticio.js',
        'lumi-security.js',
        'lumi-nlp.js',
        'lumi-memory.js',
        'lumi-drafts.js',
        'lumi-evolution.js',
        'lumi-analytics.js',
        'lumi-decisions.js',
        'lumi-planner.js',
        'assistant.js',
        'pc-bridge-boot.js',
        'pc-bridge-crypto.js',
        'jsqr.min.js',
        'pc-bridge-webrtc.js',
        'pc-bridge-host.js',
        'pc-bridge-client.js'
    ]);

    const IS_AUTHORIZED_WEB_DEMO = Boolean(
        globalThis.LUMEN_IS_WEB_DEMO === true &&
        !globalThis.Capacitor?.isNativePlatform?.() &&
        /^(?:(?:www\.)?funcionif\.co|funcionif\.github\.io|localhost|127\.0\.0\.1)$/i.test(globalThis.location?.hostname || '')
    );

    const DEMO_GA4_HOSTS = new Set([
        'www.google-analytics.com',
        'region1.google-analytics.com',
        'analytics.google.com',
        'www.googletagmanager.com'
    ]);

    const isAllowedDemoAnalyticsUrl = (parsed) => Boolean(
        IS_AUTHORIZED_WEB_DEMO &&
        parsed &&
        parsed.protocol === 'https:' &&
        DEMO_GA4_HOSTS.has(parsed.hostname)
    );

    const DEMO_ONLY_LOCAL_SCRIPTS = new Set([
        'demo-analytics.js',
        'demo-data.js',
        'demo-showcase.js'
    ]);

    const isTrustedLocalScript = (node) => {
        const rawSrc = node.getAttribute && node.getAttribute('src');
        if (!rawSrc) return false;
        try {
            const parsed = new URL(rawSrc, globalThis.location?.href || 'https://localhost/');
            if (IS_AUTHORIZED_WEB_DEMO && parsed.protocol === 'https:' && parsed.hostname === 'www.googletagmanager.com') {
                return true;
            }
            if (
                parsed.origin !== globalThis.location?.origin &&
                parsed.origin !== 'https://localhost' &&
                parsed.origin !== 'capacitor://localhost'
            ) {
                return false;
            }
            const fileName = (parsed.pathname.split('/').pop() || '').toLowerCase();
            return ALLOWED_LOCAL_SCRIPTS.has(fileName) || (IS_AUTHORIZED_WEB_DEMO && DEMO_ONLY_LOCAL_SCRIPTS.has(fileName));
        } catch {
            return false;
        }
    };

    const scrubNodeSelf = (node) => {
        if (!node || node.nodeType !== 1) return false;
        const tag = node.tagName ? node.tagName.toUpperCase() : '';
        if (BLOCKED_TAGS.has(tag)) {
            if ((tag === 'META' || tag === 'LINK') && node.parentElement === document.head) return true;
            if (tag === 'SCRIPT' && isTrustedLocalScript(node)) return true;
            node.remove();
            return false;
        }
        if (node.attributes) {
            const attrs = Array.from(node.attributes);
            for (const attr of attrs) {
                const name = attr.name.toLowerCase();
                const val = String(attr.value || '').trim();
                if (name.startsWith('on')) {
                    if (name === 'onclick') {
                        upgradeSafeInlineOnclick(node, val);
                    }
                    node.removeAttribute(attr.name);
                } else if (['href', 'src', 'xlink:href', 'action', 'formaction'].includes(name)) {
                    const compactVal = val.replace(/[\s\x00-\x1f]+/g, '');
                    const isUnsafeProtocol = /^(?:javascript:|vbscript:|data:(?:text\/html|image\/svg\+xml|application\/xhtml\+xml))/i.test(compactVal)
                        || ((name === 'action' || name === 'formaction') && /^data:/i.test(compactVal));
                    if (isUnsafeProtocol) {
                        node.removeAttribute(attr.name);
                    }
                }
            }
        }
        return true;
    };

    const scrubNode = (node) => {
        if (!scrubNodeSelf(node)) return;
        const children = node.children ? Array.from(node.children) : [];
        for (let i = 0; i < children.length; i++) {
            scrubNode(children[i]);
        }
    };

    const installDomShield = () => {
        if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
        const root = document.documentElement;
        if (!root) return;

        if (document.body) scrubNode(document.body);

        const obs = new MutationObserver((mutations) => {
            for (const m of mutations) {
                if (m.type === 'childList') {
                    m.addedNodes.forEach((n) => {
                        if (n && n.nodeType === 1) scrubNode(n);
                    });
                } else if (m.type === 'attributes' && m.target && m.target.nodeType === 1) {
                    scrubNodeSelf(m.target);
                }
            }
        });
        obs.observe(root, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['onclick', 'onerror', 'onload', 'ontoggle', 'onfocus', 'onmouseover', 'onanimationstart', 'oninput', 'href', 'xlink:href', 'src', 'action', 'formaction']
        });
    };

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                if (document.body) scrubNode(document.body);
            }, { once: true });
        }
        installDomShield();
    }

    // --- 3. CORTAFUEGOS DE RED SALIENTE (SOLO LECTURA A APIS PUBLICAS TRM) ---
    const ALLOWED_EXTERNAL_HOSTS = new Set([
        'www.datos.gov.co',
        'open.er-api.com',
        'api.frankfurter.app'
    ]);

    const isLocalAppOrigin = (originStr) => {
        const curOrigin = globalThis.location?.origin || '';
        if (originStr === curOrigin) return true;
        const isNativeOrLocal = Boolean(globalThis.Capacitor?.isNativePlatform?.())
            || curOrigin === 'https://localhost'
            || curOrigin === 'capacitor://localhost';
        if (globalThis.LUMEN_IS_PC_CLIENT === true && originStr && originStr === curOrigin) {
            return true;
        }
        return isNativeOrLocal && (originStr === 'https://localhost' || originStr === 'capacitor://localhost');
    };

    const resolveFetchRawUrl = (input) => {
        if (typeof input === 'string') return input;
        if (typeof URL !== 'undefined' && input instanceof URL) return input.href;
        if (input && typeof input === 'object' && typeof input.url === 'string') return input.url;
        return String(input ?? '');
    };

    const origFetch = globalThis.fetch ? globalThis.fetch.bind(globalThis) : null;
    if (origFetch) {
        globalThis.fetch = async function (input, init = {}) {
            const rawUrl = resolveFetchRawUrl(input);
            if (!rawUrl) {
                throw new Error('Solicitud de red vacia bloqueada.');
            }
            if (rawUrl.startsWith('blob:') || rawUrl.startsWith('data:')) {
                return origFetch(input, init);
            }
            const parsed = new URL(rawUrl, globalThis.location?.origin || 'https://localhost');
            if (isLocalAppOrigin(parsed.origin) || isAllowedDemoAnalyticsUrl(parsed)) {
                return origFetch(input, init);
            }
            const method = String(init?.method || (typeof input === 'object' && input?.method) || 'GET').toUpperCase();
            if (
                parsed.protocol !== 'https:' ||
                method !== 'GET' ||
                !ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname) ||
                parsed.search.length > 120 ||
                init?.body ||
                (typeof Request !== 'undefined' && input instanceof Request && input.body)
            ) {
                throw new Error(`Conexion externa bloqueada por politica Local-First: ${parsed.hostname}`);
            }
            return origFetch(parsed.toString(), {
                method: 'GET',
                credentials: 'omit',
                referrerPolicy: 'no-referrer',
                cache: 'no-store',
                mode: 'cors'
            });
        };
    }

    if (typeof XMLHttpRequest !== 'undefined') {
        const origXhrOpen = XMLHttpRequest.prototype.open;
        const origXhrSend = XMLHttpRequest.prototype.send;
        const origXhrSetHeader = XMLHttpRequest.prototype.setRequestHeader;

        XMLHttpRequest.prototype.open = function (method, url, ...rest) {
            this._lumenExternalReadOnly = false;
            const rawUrl = typeof URL !== 'undefined' && url instanceof URL ? url.href : String(url ?? '');
            if (!rawUrl.startsWith('blob:') && !rawUrl.startsWith('data:')) {
                const parsed = new URL(rawUrl, globalThis.location?.origin || 'https://localhost');
                const upperMethod = String(method || 'GET').toUpperCase();
                if (!isLocalAppOrigin(parsed.origin) && !isAllowedDemoAnalyticsUrl(parsed)) {
                    if (
                        parsed.protocol !== 'https:' ||
                        upperMethod !== 'GET' ||
                        !ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname) ||
                        parsed.search.length > 120
                    ) {
                        throw new Error(`XHR externo bloqueado por politica Local-First: ${parsed.hostname}`);
                    }
                    this._lumenExternalReadOnly = true;
                    this.withCredentials = false;
                }
            }
            return origXhrOpen.call(this, method, rawUrl, ...rest);
        };

        XMLHttpRequest.prototype.setRequestHeader = function (header, value) {
            if (this._lumenExternalReadOnly) {
                const h = String(header || '').toLowerCase();
                if (h !== 'accept') {
                    throw new Error('Cabecera personalizada bloqueada en consulta externa de solo lectura.');
                }
            }
            return origXhrSetHeader.call(this, header, value);
        };

        XMLHttpRequest.prototype.send = function (body) {
            if (this._lumenExternalReadOnly) {
                this.withCredentials = false;
                if (body !== undefined && body !== null && body !== '') {
                    throw new Error('Envio de cuerpo bloqueado en consulta externa de solo lectura.');
                }
                return origXhrSend.call(this, null);
            }
            return origXhrSend.call(this, body);
        };
    }

    if (typeof WebSocket !== 'undefined') {
        const OrigWebSocket = WebSocket;
        globalThis.WebSocket = function (url, protocols) {
            const parsed = new URL(String(url || ''), globalThis.location?.href || 'https://localhost');
            const currentHost = globalThis.location?.hostname || '';
            const isLocalDevSocket = (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') && parsed.hostname === currentHost;
            if (!isLocalDevSocket) {
                throw new Error(`WebSocket externo bloqueado por politica Local-First: ${parsed.hostname}`);
            }
            return protocols !== undefined ? new OrigWebSocket(url, protocols) : new OrigWebSocket(url);
        };
        globalThis.WebSocket.prototype = OrigWebSocket.prototype;
        ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach((k) => {
            if (k in OrigWebSocket) globalThis.WebSocket[k] = OrigWebSocket[k];
        });
    }

    if (typeof EventSource !== 'undefined') {
        globalThis.EventSource = function () {
            throw new Error('EventSource bloqueado por politica Local-First.');
        };
    }

    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
        const origSendBeacon = navigator.sendBeacon.bind(navigator);
        navigator.sendBeacon = (url, data) => {
            if (IS_AUTHORIZED_WEB_DEMO) {
                try {
                    const parsed = new URL(String(url ?? ''), globalThis.location?.origin || 'https://localhost');
                    if (isAllowedDemoAnalyticsUrl(parsed)) {
                        return origSendBeacon(parsed.toString(), data);
                    }
                } catch {}
            }
            return false;
        };
    }

    // --- 4. VALIDADOR Y SANITIZADOR DE RESPALDOS JSON (ANTI-PROTOTYPE POLLUTION) ---
    const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

    const deepCleanObject = (input, depth = 0) => {
        if (depth > 10) return null;
        if (input === null || input === undefined) return input;
        if (typeof input === 'number') return Number.isFinite(input) ? input : 0;
        if (typeof input === 'boolean') return input;
        if (typeof input === 'string') return input.slice(0, 4000);
        if (Array.isArray(input)) {
            return input.slice(0, 50000).map((item) => deepCleanObject(item, depth + 1));
        }
        if (typeof input === 'object') {
            const clean = Object.create(null);
            for (const key of Object.keys(input)) {
                if (FORBIDDEN_KEYS.has(key)) continue;
                clean[key.slice(0, 120)] = deepCleanObject(input[key], depth + 1);
            }
            return Object.assign({}, clean);
        }
        return null;
    };

    const sanitizeFinancePayload = (rawJsonStringOrObj, alreadyCleaned = false) => {
        let parsed = rawJsonStringOrObj;
        if (typeof rawJsonStringOrObj === 'string') {
            if (rawJsonStringOrObj.length > 15 * 1024 * 1024) {
                throw new Error('El archivo excede el limite maximo seguro (15 MB).');
            }
            parsed = JSON.parse(rawJsonStringOrObj);
        }
        const cleaned = alreadyCleaned ? parsed : deepCleanObject(parsed);
        if (!cleaned || typeof cleaned !== 'object' || Array.isArray(cleaned)) {
            throw new Error('Estructura de datos financieros invalida.');
        }
        ['transactions', 'customAccounts', 'pockets', 'subscriptions', 'fixedAssets', 'templates', 'dismissedAlerts', 'plannerExtras', 'classificationRules'].forEach((arrKey) => {
            if (!Array.isArray(cleaned[arrKey])) {
                cleaned[arrKey] = [];
            }
        });
        if (cleaned.customAccounts.length === 0) {
            cleaned.customAccounts = [{ id: 'Efectivo', name: 'Efectivo', category: 'asset', isDefault: false, showWhenZero: false }];
        }
        if (!cleaned.categoryBudgets || typeof cleaned.categoryBudgets !== 'object' || Array.isArray(cleaned.categoryBudgets)) {
            cleaned.categoryBudgets = {};
        }
        if (!cleaned.preferences || typeof cleaned.preferences !== 'object' || Array.isArray(cleaned.preferences)) {
            cleaned.preferences = {};
        }
        if (!cleaned.tripMode || typeof cleaned.tripMode !== 'object' || Array.isArray(cleaned.tripMode)) {
            cleaned.tripMode = { active: false, name: '', tag: '', budget: 0, isolateBudget: true };
        }
        if (!cleaned.householdSpace || typeof cleaned.householdSpace !== 'object' || Array.isArray(cleaned.householdSpace)) {
            cleaned.householdSpace = { active: false, name: 'Nuestro Hogar', myName: '', partnerName: '', scheme: 'split_50_50', mySharePct: 50, myMonthlyIncomeRef: 0, partnerMonthlyIncomeRef: 0, fundMonthlyTarget: 0, deviceMode: 'single_device', partnerEntries: [], settlements: [] };
        }
        if (!cleaned.exchangeRates || typeof cleaned.exchangeRates !== 'object' || Array.isArray(cleaned.exchangeRates)) {
            cleaned.exchangeRates = { USD: 4150, EUR: 4420 };
        }
        if (cleaned.diagnosticBaseline !== undefined) {
            const db = cleaned.diagnosticBaseline;
            if (!db || typeof db !== 'object' || Array.isArray(db)) {
                delete cleaned.diagnosticBaseline;
            } else {
                const clampCop = (v) => {
                    const n = Number(v);
                    return (Number.isFinite(n) && n >= 0) ? Math.min(1e13, Math.round(n * 100) / 100) : 0;
                };
                cleaned.diagnosticBaseline = {
                    declaredIncome: clampCop(db.declaredIncome),
                    declaredExpenses: clampCop(db.declaredExpenses),
                    declaredDiscretionary: clampCop(db.declaredDiscretionary),
                    declaredSavings: clampCop(db.declaredSavings),
                    monthId: typeof db.monthId === 'string' ? db.monthId.slice(0, 12) : '',
                    source: typeof db.source === 'string' ? db.source.slice(0, 24) : 'manual',
                    updatedAt: typeof db.updatedAt === 'string' ? db.updatedAt.slice(0, 32) : ''
                };
            }
        }
        if (cleaned.preferences && cleaned.preferences.walletCardAliases !== undefined) {
            const rawMap = cleaned.preferences.walletCardAliases;
            const safeMap = {};
            const blockedKeys = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty']);
            if (rawMap && typeof rawMap === 'object' && !Array.isArray(rawMap)) {
                Object.keys(rawMap).slice(0, 40).forEach((k) => {
                    const cleanK = String(k || '').trim().slice(0, 60);
                    const cleanV = typeof rawMap[k] === 'string' ? rawMap[k].trim().slice(0, 80) : '';
                    if (cleanK && cleanV && !blockedKeys.has(cleanK) && !blockedKeys.has(cleanV)) {
                        Object.defineProperty(safeMap, cleanK, { value: cleanV, enumerable: true, configurable: true, writable: true });
                    }
                });
            }
            cleaned.preferences.walletCardAliases = safeMap;
        }
        if (Array.isArray(cleaned.transactions)) {
            const allowedMutKinds = new Set(['extra_capital', 'settle_item', 'reterm']);
            cleaned.transactions.forEach((tx) => {
                if (!tx || typeof tx !== 'object' || tx.installmentMutations === undefined) return;
                if (!Array.isArray(tx.installmentMutations)) {
                    delete tx.installmentMutations;
                    return;
                }
                const validMuts = [];
                tx.installmentMutations.slice(0, 40).forEach((m) => {
                    if (!m || typeof m !== 'object' || Array.isArray(m)) return;
                    const kind = String(m.kind || '');
                    if (!allowedMutKinds.has(kind)) return;
                    const amt = Number(m.amount);
                    const newRem = parseInt(m.newRemainingInstallments, 10);
                    const newRate = Number(m.newRate);
                    const basePaid = parseInt(m.basePaid, 10);
                    const baseExtra = Number(m.baseExtra);
                    validMuts.push({
                        id: typeof m.id === 'string' ? m.id.slice(0, 48) : '',
                        date: typeof m.date === 'string' ? m.date.slice(0, 16) : '',
                        effectiveMonthId: typeof m.effectiveMonthId === 'string' ? m.effectiveMonthId.slice(0, 10) : '',
                        kind,
                        amount: (Number.isFinite(amt) && amt >= 0) ? Math.min(1e13, Math.round(amt * 100) / 100) : 0,
                        basePaid: (Number.isFinite(basePaid) && basePaid >= 0) ? Math.min(240, basePaid) : 0,
                        baseExtra: (Number.isFinite(baseExtra) && baseExtra >= 0) ? Math.min(1e13, Math.round(baseExtra * 100) / 100) : 0,
                        mode: m.mode === 'reduce_quota' ? 'reduce_quota' : 'reduce_term',
                        linkedTransferId: (m.linkedTransferId !== undefined && m.linkedTransferId !== null) ? String(m.linkedTransferId).slice(0, 64) : '',
                        newRemainingInstallments: (Number.isFinite(newRem) && newRem >= 1) ? Math.min(240, newRem) : 0,
                        newRate: (Number.isFinite(newRate) && newRate >= 0) ? Math.min(300, Math.round(newRate * 10000) / 10000) : 0,
                        newRateType: m.newRateType === 'annual' ? 'annual' : 'monthly'
                    });
                });
                if (validMuts.length > 0) tx.installmentMutations = validMuts;
                else delete tx.installmentMutations;
            });
        }
        if (cleaned.categories !== undefined) {
            if (!cleaned.categories || typeof cleaned.categories !== 'object' || Array.isArray(cleaned.categories)) {
                delete cleaned.categories;
            } else {
                if (!Array.isArray(cleaned.categories.income)) cleaned.categories.income = [];
                if (!Array.isArray(cleaned.categories.expense)) cleaned.categories.expense = [];
            }
        }
        return cleaned;
    };
    // --- 5. CONTROL DE INTENTOS FALLIDOS (BLOQUEO TEMPORAL PROGRESIVO + ANTI-PARALELISMO) ---
    const rawStorage = globalThis.localStorage;
    const rawGet = Storage.prototype.getItem.bind(rawStorage);
    const rawSet = Storage.prototype.setItem.bind(rawStorage);
    const rawRemove = Storage.prototype.removeItem.bind(rawStorage);

    // Sincronización instantánea (0 ms) del tema Claro / Oscuro antes de pintar el Splash
    try {
        const bootColorMode = rawGet('myFinancesColorMode');
        if (bootColorMode === 'light' || bootColorMode === 'dark' || bootColorMode === 'black') {
            document.documentElement.setAttribute('data-color-mode', bootColorMode);
        } else {
            document.documentElement.removeAttribute('data-color-mode');
        }
    } catch (_) {}

    const LOCKOUT_KEY = 'lumen_auth_guard_v1';
    const MAX_FREE_ATTEMPTS = 4;
    const monoNow = () => (typeof performance !== 'undefined' && typeof performance.now === 'function')
        ? performance.now()
        : Date.now();

    const memGuard = { fails: 0, monoUntil: 0 };
    let authAttemptChain = Promise.resolve();

    const runSerializedAuth = (taskFn) => {
        const next = authAttemptChain.then(taskFn, taskFn);
        authAttemptChain = next.then(() => {}, () => {});
        return next;
    };

    const getGuardState = () => {
        try {
            const disk = JSON.parse(rawGet(LOCKOUT_KEY) || '{"fails":0,"until":0}');
            return {
                fails: Math.max(Number(disk?.fails) || 0, memGuard.fails),
                until: Number(disk?.until) || 0
            };
        } catch {
            return { fails: memGuard.fails, until: 0 };
        }
    };

    const MAX_LOCKOUT_CAP_MS = Math.pow(2, 6) * 15000 + 5000;

    const checkAuthLockout = () => {
        const st = getGuardState();
        const now = Date.now();
        const diskRemMs = Math.min(MAX_LOCKOUT_CAP_MS, Math.max(0, st.until - now));
        const memRemMs = Math.min(MAX_LOCKOUT_CAP_MS, Math.max(0, memGuard.monoUntil - monoNow()));
        const effectiveRemMs = Math.max(diskRemMs, memRemMs);
        if (effectiveRemMs > 0) {
            return { locked: true, remainingSec: Math.ceil(effectiveRemMs / 1000), fails: st.fails };
        }
        return { locked: false, remainingSec: 0, fails: st.fails };
    };

    const recordAuthFailure = () => {
        const st = getGuardState();
        st.fails = (st.fails || 0) + 1;
        memGuard.fails = st.fails;
        if (st.fails > MAX_FREE_ATTEMPTS) {
            const penaltyExponent = Math.min(6, st.fails - MAX_FREE_ATTEMPTS);
            const waitMs = Math.pow(2, penaltyExponent) * 15000; // 30s, 60s, 120s, 240s...
            st.until = Date.now() + waitMs;
            memGuard.monoUntil = monoNow() + waitMs;
        }
        try { rawSet(LOCKOUT_KEY, JSON.stringify(st)); } catch {}
        return checkAuthLockout();
    };

    const resetAuthLockout = () => {
        memGuard.fails = 0;
        memGuard.monoUntil = 0;
        try { rawRemove(LOCKOUT_KEY); } catch {}
    };

    // --- 5B. VALIDACION ANTI-PIN TRIVIAL Y CAJA NEGRA LOCAL SANITIZADA (0 TELEMETRIA) ---
    const COMMON_WEAK_PINS = new Set([
        '0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999',
        '1234', '4321', '1212', '1010', '2020', '2580', '0852', '1122', '6969', '1004',
        '00000', '12345', '54321', '000000', '123456', '654321', '112233', '121212', '123123'
    ]);

    const isWeakPin = (rawPin) => {
        const p = String(rawPin ?? '').trim();
        if (!/^\d{4,6}$/.test(p)) return false;
        if (COMMON_WEAK_PINS.has(p)) return true;
        if (/^(\d)\1+$/.test(p)) return true;

        let isAsc = true;
        let isDesc = true;
        for (let i = 1; i < p.length; i++) {
            const diff = p.charCodeAt(i) - p.charCodeAt(i - 1);
            if (diff !== 1) isAsc = false;
            if (diff !== -1) isDesc = false;
        }
        if (isAsc || isDesc) return true;

        if (p.length === 4 && p[0] === p[2] && p[1] === p[3]) return true;
        if (p.length === 6 && p.slice(0, 3) === p.slice(3, 6)) return true;
        return false;
    };

    const TECH_DIAG_LOG_KEY = 'lumen_tech_diag_v1';
    const MAX_TECH_DIAG_ITEMS = 5;
    let memTechDiagLog = [];

    try {
        const parsedLog = JSON.parse(rawGet(TECH_DIAG_LOG_KEY) || '[]');
        if (Array.isArray(parsedLog)) {
            memTechDiagLog = parsedLog
                .filter((it) => it && typeof it === 'object')
                .slice(-MAX_TECH_DIAG_ITEMS);
        }
    } catch {
        memTechDiagLog = [];
    }

    const extractSafeScriptOrigin = (rawSourceOrStack) => {
        const str = String(rawSourceOrStack || '');
        const re = /(?:^|[\/\\(\s])([a-z0-9_-]+\.js)(?:\?[^:\s)]*)?:(\d{1,6})(?::(\d{1,5}))?/gi;
        let m;
        while ((m = re.exec(str)) !== null) {
            const file = m[1].toLowerCase();
            if (ALLOWED_LOCAL_SCRIPTS.has(file)) {
                return `${file}:${m[2]}`;
            }
        }
        return 'runtime:0';
    };

    const extractSafeErrorName = (errObj) => {
        const rawName = (errObj && typeof errObj === 'object' && typeof errObj.name === 'string')
            ? errObj.name
            : (typeof errObj === 'string' ? 'RuntimeError' : 'Error');
        const cleaned = rawName.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 28);
        return cleaned || 'Error';
    };

    const recordTechError = (errObj, contextTag = 'global') => {
        try {
            if (!errObj) return;
            const errName = extractSafeErrorName(errObj);
            if (errName === 'AbortError') return;
            if (errObj && typeof errObj === 'object' && errObj.code === 'PASSWORD_REQUIRED') return;

            const safeCtx = String(contextTag || 'global').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 28) || 'global';
            const stackOrSrc = (errObj && typeof errObj === 'object')
                ? `${errObj.filename || ''} ${errObj.stack || ''}`
                : '';
            const loc = extractSafeScriptOrigin(stackOrSrc);
            const sig = `${safeCtx}|${loc}|${errName}`;

            const nowIsoShort = new Date().toISOString().slice(5, 16).replace('T', ' ');
            const prev = memTechDiagLog[memTechDiagLog.length - 1];
            if (prev && prev.sig === sig) {
                prev.ts = nowIsoShort;
                prev.n = Math.min(99, (Number(prev.n) || 1) + 1);
            } else {
                memTechDiagLog.push({ sig, ctx: safeCtx, loc, err: errName, ts: nowIsoShort, n: 1 });
                if (memTechDiagLog.length > MAX_TECH_DIAG_ITEMS) {
                    memTechDiagLog = memTechDiagLog.slice(-MAX_TECH_DIAG_ITEMS);
                }
            }
            try { rawSet(TECH_DIAG_LOG_KEY, JSON.stringify(memTechDiagLog)); } catch {}
        } catch {}
    };

    const getTechErrorLog = () => memTechDiagLog.map((item) => ({
        ctx: String(item.ctx || 'global'),
        loc: String(item.loc || 'runtime:0'),
        err: String(item.err || 'Error'),
        ts: String(item.ts || ''),
        n: Number(item.n) || 1
    }));

    const clearTechErrorLog = () => {
        memTechDiagLog = [];
        try { rawRemove(TECH_DIAG_LOG_KEY); } catch {}
    };

    if (typeof globalThis.addEventListener === 'function') {
        globalThis.addEventListener('error', (ev) => {
            if (!ev) return;
            const errPayload = ev.error || {
                name: 'UncaughtError',
                filename: ev.filename || '',
                stack: ev.filename ? `${ev.filename}:${ev.lineno || 0}:${ev.colno || 0}` : ''
            };
            recordTechError(errPayload, 'window');
        });

        globalThis.addEventListener('unhandledrejection', (ev) => {
            const reason = ev?.reason;
            if (!reason) return;
            recordTechError(reason, 'promise');
        });
    }

    // --- 6. MOTOR CRIPTOGRAFICO (PBKDF2-SHA256 210.000 ITERACIONES + AES-256-GCM) ---
    const PBKDF2_ITERATIONS = 210000;
    const VAULT_STORAGE_KEY = 'lumen_vault_v1';
    const VAULT_IDB_SENTINEL = '__LUMEN_IDB_ONLY__';
    let cachedVaultCipherStr = null;

    const isQuotaStorageError = (err) => Boolean(
        err && (
            err.name === 'QuotaExceededError' ||
            err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
            err.code === 22 ||
            err.code === 1014
        )
    );

    const hasVaultOnDisk = () => {
        if (rawGet(VAULT_STORAGE_KEY)) return true;
        if (cachedVaultCipherStr) return true;
        return Boolean(globalThis.LumenDB?.getVaultCipherSync?.());
    };

    const readVaultStrSync = () => {
        const fromDb = globalThis.LumenDB?.getVaultCipherSync?.();
        if (fromDb && fromDb !== VAULT_IDB_SENTINEL) {
            cachedVaultCipherStr = fromDb;
            return fromDb;
        }
        const raw = rawGet(VAULT_STORAGE_KEY);
        if (raw && raw !== VAULT_IDB_SENTINEL) {
            cachedVaultCipherStr = raw;
            return raw;
        }
        return cachedVaultCipherStr;
    };

    const readVaultStrAsync = async () => {
        const syncVal = readVaultStrSync();
        if (syncVal) return syncVal;
        if (globalThis.LumenDB) {
            try { await globalThis.LumenDB.ready; } catch {}
            const afterReady = globalThis.LumenDB.getVaultCipherSync?.()
                || (await globalThis.LumenDB.get?.(VAULT_STORAGE_KEY));
            if (afterReady && afterReady !== VAULT_IDB_SENTINEL) {
                cachedVaultCipherStr = afterReady;
                return afterReady;
            }
        }
        return null;
    };

    const removeVaultFromDisk = () => {
        cachedVaultCipherStr = null;
        rawRemove(VAULT_STORAGE_KEY);
        try { globalThis.LumenDB?.clearVaultCipher?.(); } catch {}
    };
    const BIO_IDB_NAME = 'LumenBioKeyStore';
    const BIO_STORE_NAME = 'hw_keys';
    const ARCHIVE_IDB_NAME = 'MisFinanzasDB';
    const ARCHIVE_STORE_NAME = 'archived_transactions';

    const SENSITIVE_KEYS = new Set([
        'myFinances',
        'myFinancesSalary',
        'myFinancesTaxParams',
        'myFinancesTaxParamsByYear',
        'lumen_cdts_v1',
        'lumenPayrollQuincenaAlert',
        'lumen_tx_last_acc_by_type_v1'
    ]);

    const toB64 = (buf) => {
        const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
        let bin = '';
        const step = 0x4000;
        for (let i = 0; i < bytes.byteLength; i += step) {
            bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
        }
        return btoa(bin);
    };

    const fromB64 = (b64) => {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
    };

    const randomBytes = (len) => {
        if (!globalThis.crypto?.getRandomValues) {
            throw new Error('Entorno inseguro: generador criptografico no disponible.');
        }
        const out = new Uint8Array(len);
        globalThis.crypto.getRandomValues(out);
        return out;
    };

    const deriveKekFromSecret = async (secret, saltBytes, iterations = PBKDF2_ITERATIONS) => {
        if (!globalThis.crypto?.subtle) {
            throw new Error('Web Crypto API requiere contexto seguro (HTTPS o localhost).');
        }
        const enc = new TextEncoder().encode(String(secret));
        const baseKey = await globalThis.crypto.subtle.importKey('raw', enc, 'PBKDF2', false, ['deriveKey']);
        return globalThis.crypto.subtle.deriveKey(
            { name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' },
            baseKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt']
        );
    };

    const aesGcmEncryptBytes = async (aesKey, plainBytes) => {
        const iv = randomBytes(12);
        const ct = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, plainBytes);
        return { iv: toB64(iv), ct: toB64(ct) };
    };

    const aesGcmDecryptBytes = async (aesKey, payload) => {
        const iv = fromB64(payload.iv);
        const ct = fromB64(payload.ct);
        const pt = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, ct);
        return new Uint8Array(pt);
    };

    // Almacen de CryptoKey no-exportable en IndexedDB para desbloqueo biometrico PWA
    const openBioKeyDB = () => new Promise((resolve, reject) => {
        const req = indexedDB.open(BIO_IDB_NAME, 1);
        req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(BIO_STORE_NAME)) db.createObjectStore(BIO_STORE_NAME);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });

    const saveNonExtractableBioKey = async (cryptoKey) => {
        const db = await openBioKeyDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(BIO_STORE_NAME, 'readwrite');
            tx.objectStore(BIO_STORE_NAME).put(cryptoKey, 'bio_kek');
            tx.oncomplete = () => { db.close(); resolve(true); };
            tx.onerror = () => { db.close(); reject(tx.error); };
        });
    };

    const loadNonExtractableBioKey = async () => {
        const db = await openBioKeyDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(BIO_STORE_NAME, 'readonly');
            const req = tx.objectStore(BIO_STORE_NAME).get('bio_kek');
            req.onsuccess = () => { db.close(); resolve(req.result || null); };
            req.onerror = () => { db.close(); reject(req.error); };
        });
    };

    const clearBioKeyStore = async () => {
        try {
            if (globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor?.Plugins?.NativeBiometric?.deleteCredentials) {
                await globalThis.Capacitor.Plugins.NativeBiometric.deleteCredentials({
                    server: 'lumen.funcionif.local'
                }).catch(() => {});
            }
        } catch {}
        return new Promise((resolve) => {
            try {
                const req = indexedDB.deleteDatabase(BIO_IDB_NAME);
                req.onsuccess = req.onerror = req.onblocked = () => resolve();
            } catch {
                resolve();
            }
        });
    };

    // Hash heredado v2.2.8 SOLO para migrar de forma transparente a usuarios actuales
    const legacyHashV1 = (str) => {
        let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
        for (let i = 0, ch; i < str.length; i++) {
            ch = str.charCodeAt(i);
            h1 = Math.imul(h1 ^ ch, 2654435761);
            h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
    };

    // --- 7. BOVEDA TRANSPARENTE EN MEMORIA (LUMEN VAULT) ---
    let activeDekCryptoKey = null;
    let activeRawDekBytes = null;
    const memoryStore = new Map();
    let persistQueue = Promise.resolve();
    let vaultEpoch = 0;
    let flushScheduled = false;

    const hasWebCryptoSubtle = () => Boolean(globalThis.crypto && globalThis.crypto.subtle && typeof globalThis.crypto.subtle.importKey === 'function');

    const getStoredAuth = () => {
        try { return JSON.parse(rawGet('myFinancesAuth') || 'null'); } catch { return null; }
    };

    // Autorrepara perfiles que hayan quedado con pinEnabled=true sin boveda ni hash por fallo previo en HTTP
    // Protege perfiles v2 cuya boveda cifrada haya desbordado a IndexedDB (LumenDB carga despues de <head>)
    const repairBrokenAuthIfNeeded = () => {
        const a = getStoredAuth();
        if (a && a.pinEnabled && !hasVaultOnDisk() && !a.pinHash && Number(a.vaultVersion || 0) < 2) {
            a.pinEnabled = false;
            a.vaultVersion = 0;
            a.pinLength = null;
            a.secretMode = null;
            try { rawSet('myFinancesAuth', JSON.stringify(a)); } catch {}
            resetAuthLockout();
        }
    };
    repairBrokenAuthIfNeeded();

    const isPinConfigured = () => {
        const a = getStoredAuth();
        return !!(a && a.pinEnabled && (hasVaultOnDisk() || a.pinHash));
    };

    const isEncryptedVaultActive = () => isPinConfigured() && hasVaultOnDisk();

    let vaultUnlocked = !isPinConfigured();

    // Testigo interno de ceremonia WebAuthn para impedir bypass de consola en idb_hw_key
    let webAuthnHookInstalled = false;
    let verifiedBioTokenUntil = 0;

    const normalizeB64Url = (s) => String(s || '').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

    const installWebAuthnWitness = () => {
        try {
            const proto = (typeof CredentialsContainer !== 'undefined' && CredentialsContainer.prototype?.get)
                ? CredentialsContainer.prototype
                : globalThis.navigator?.credentials;
            if (!proto || typeof proto.get !== 'function') return;
            const origGet = proto.get;
            proto.get = async function (options) {
                const cred = await origGet.call(this, options);
                if (cred && options?.publicKey) {
                    const expectedId = getStoredAuth()?.biometricCredId;
                    if (expectedId && cred.rawId) {
                        const gotId = normalizeB64Url(toB64(cred.rawId));
                        if (timingSafeEqual(gotId, normalizeB64Url(expectedId))) {
                            verifiedBioTokenUntil = monoNow() + 10000;
                        }
                    }
                }
                return cred;
            };
            webAuthnHookInstalled = true;
        } catch {
            webAuthnHookInstalled = false;
        }
    };
    installWebAuthnWitness();

    const notifyStorageQuotaError = () => {
        console.warn('Lumen: Limite de almacenamiento local alcanzado.');
        if (typeof globalThis.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
            globalThis.dispatchEvent(new CustomEvent('lumen:storage-quota-error'));
        }
        if (typeof globalThis.showBackupToast === 'function') {
            globalThis.showBackupToast('Memoria local llena. Exporta un respaldo y ejecuta Cierre de Ano.', true);
        }
    };

    // Interceptor transparente sobre localStorage para las 5 llaves sensibles
    Storage.prototype.getItem = function (key) {
        if (this === rawStorage && SENSITIVE_KEYS.has(key) && isPinConfigured()) {
            if (!vaultUnlocked) return null;
            if (isEncryptedVaultActive()) {
                return memoryStore.has(key) ? memoryStore.get(key) : null;
            }
        }
        return rawGet(key);
    };

    Storage.prototype.setItem = function (key, value) {
        if (this === rawStorage && SENSITIVE_KEYS.has(key) && isPinConfigured()) {
            if (!vaultUnlocked) return;
            if (isEncryptedVaultActive()) {
                memoryStore.set(key, String(value));
                scheduleEncryptedPersist();
                return;
            }
        }
        try {
            rawSet(key, value);
        } catch (err) {
            if (err?.name === 'QuotaExceededError' || err?.code === 22) {
                notifyStorageQuotaError();
            }
            throw err;
        }
    };

    Storage.prototype.removeItem = function (key) {
        if (this === rawStorage && isPinConfigured() && !vaultUnlocked) {
            if (SENSITIVE_KEYS.has(key) || key === 'lumen_vault_v1' || key === 'myFinancesAuth') return;
        }
        if (this === rawStorage && SENSITIVE_KEYS.has(key) && isPinConfigured()) {
            if (isEncryptedVaultActive()) {
                memoryStore.delete(key);
                scheduleEncryptedPersist();
                return;
            }
        }
        rawRemove(key);
    };

    const rawClear = Storage.prototype.clear.bind(rawStorage);
    Storage.prototype.clear = function () {
        if (this === rawStorage && isPinConfigured() && !vaultUnlocked) {
            return;
        }
        if (this === rawStorage) {
            memoryStore.clear();
        }
        rawClear();
    };

    let lastSelfVaultSerialized = null;

    const writeVaultToDisk = (serialized) => {
        const str = String(serialized ?? '');
        cachedVaultCipherStr = str;
        if (globalThis.LumenDB?.persistVaultCipher) {
            globalThis.LumenDB.persistVaultCipher(str);
            lastSelfVaultSerialized = rawGet(VAULT_STORAGE_KEY) || str;
            return;
        }
        try {
            lastSelfVaultSerialized = str;
            rawSet(VAULT_STORAGE_KEY, str);
        } catch (err) {
            if (isQuotaStorageError(err) && globalThis.LumenDB?.set) {
                lastSelfVaultSerialized = VAULT_IDB_SENTINEL;
                try { rawSet(VAULT_STORAGE_KEY, VAULT_IDB_SENTINEL); } catch {}
                globalThis.LumenDB.set(VAULT_STORAGE_KEY, str).catch(() => {});
                return;
            }
            throw err;
        }
    };

    const commitSnapshotToQueue = () => {
        flushScheduled = false;
        if (!vaultUnlocked || !activeDekCryptoKey) return;
        const capturedEpoch = vaultEpoch;
        const capturedDek = activeDekCryptoKey;
        const snapshotObj = {};
        memoryStore.forEach((v, k) => { snapshotObj[k] = v; });

        persistQueue = persistQueue.then(async () => {
            if (capturedEpoch !== vaultEpoch || !capturedDek) return;
            const rawVaultStr = await readVaultStrAsync();
            if (!rawVaultStr) return;
            const currentVault = JSON.parse(rawVaultStr);
            const encoded = new TextEncoder().encode(JSON.stringify(snapshotObj));
            const encryptedData = await aesGcmEncryptBytes(capturedDek, encoded);
            if (capturedEpoch !== vaultEpoch) return;
            currentVault.version = 2;
            currentVault.data = encryptedData;
            currentVault.updatedAt = Date.now();
            try {
                writeVaultToDisk(JSON.stringify(currentVault));
            } catch (err) {
                if (err?.name === 'QuotaExceededError' || err?.code === 22) {
                    notifyStorageQuotaError();
                }
            }
        }).catch(() => {});
    };

    const flushVault = async () => {
        if (flushScheduled) {
            commitSnapshotToQueue();
        }
        await persistQueue.catch(() => {});
    };

    const scheduleEncryptedPersist = () => {
        if (!vaultUnlocked || !activeDekCryptoKey || flushScheduled) return;
        flushScheduled = true;
        if (typeof queueMicrotask === 'function') {
            queueMicrotask(commitSnapshotToQueue);
        } else {
            Promise.resolve().then(commitSnapshotToQueue);
        }
    };

    const importDekBytes = async (dekBytes) => {
        if (!hasWebCryptoSubtle()) {
            throw new Error('Web Crypto API requiere HTTPS, localhost o app instalada.');
        }
        activeRawDekBytes = new Uint8Array(dekBytes);
        activeDekCryptoKey = await globalThis.crypto.subtle.importKey(
            'raw',
            activeRawDekBytes,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt']
        );
    };

    // Cifrado individual de transacciones en MisFinanzasDB (Cierre de ano - Fail-Closed)
    const encryptRecordForArchive = async (txObj) => {
        if (!txObj || txObj._encrypted) return txObj;
        if (!activeDekCryptoKey) {
            if (isPinConfigured()) {
                throw new Error('Boveda bloqueada o clave no disponible: escritura en archivo historico abortada.');
            }
            return txObj;
        }
        const plain = new TextEncoder().encode(JSON.stringify(txObj));
        const enc = await aesGcmEncryptBytes(activeDekCryptoKey, plain);
        return { id: txObj.id, _encrypted: true, iv: enc.iv, ct: enc.ct };
    };

    const decryptRecordFromArchive = async (record) => {
        if (!record || !record._encrypted) return record;
        if (!activeDekCryptoKey) throw new Error('Boveda bloqueada.');
        const pt = await aesGcmDecryptBytes(activeDekCryptoKey, record);
        return JSON.parse(new TextDecoder().decode(pt));
    };

    // Cifrado individual de comprobantes binarios en LumenStorageDB (Fail-Closed)
    const encryptAttachmentBytes = async (rawBytes) => {
        if (!rawBytes || !(rawBytes instanceof Uint8Array)) {
            throw new Error('Adjunto invalido para cifrado.');
        }
        if (!activeDekCryptoKey) {
            throw new Error('Boveda bloqueada o clave no disponible: adjunto rechazado.');
        }
        const enc = await aesGcmEncryptBytes(activeDekCryptoKey, rawBytes);
        return { _encrypted: true, iv: enc.iv, ct: enc.ct };
    };

    const decryptAttachmentBytes = async (record) => {
        if (!record || !record._encrypted) return null;
        if (!activeDekCryptoKey) throw new Error('Boveda bloqueada.');
        const ptBuf = await aesGcmDecryptBytes(activeDekCryptoKey, record);
        return ptBuf instanceof Uint8Array ? ptBuf : new Uint8Array(ptBuf);
    };

    const openArchiveDBInternal = () => new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined' || globalThis.LUMEN_IS_WEB_DEMO === true || globalThis.LUMEN_IS_PC_CLIENT === true) { resolve(null); return; }
        const req = indexedDB.open(ARCHIVE_IDB_NAME, 1);
        req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(ARCHIVE_STORE_NAME)) {
                db.createObjectStore(ARCHIVE_STORE_NAME, { keyPath: 'id' });
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });

    const readAllArchiveRecordsInternal = async () => {
        const db = await openArchiveDBInternal().catch(() => null);
        if (!db) return [];
        return new Promise((resolve) => {
            const tx = db.transaction(ARCHIVE_STORE_NAME, 'readonly');
            const req = tx.objectStore(ARCHIVE_STORE_NAME).getAll();
            req.onsuccess = () => { db.close(); resolve(req.result || []); };
            req.onerror = () => { db.close(); resolve([]); };
        });
    };

    const writeAllArchiveRecordsInternal = async (records) => {
        if (!records || records.length === 0) return true;
        const db = await openArchiveDBInternal();
        if (!db) return false;
        return new Promise((resolve, reject) => {
            const tx = db.transaction(ARCHIVE_STORE_NAME, 'readwrite');
            const store = tx.objectStore(ARCHIVE_STORE_NAME);
            records.forEach((r) => store.put(r));
            tx.oncomplete = () => { db.close(); resolve(true); };
            tx.onerror = () => { db.close(); reject(tx.error || new Error('Error escribiendo archivo historico.')); };
        });
    };

    // Asegura que registros historicos y comprobantes previos queden cifrados al activar boveda
    const migrateArchiveToEncrypted = async () => {
        if (!activeDekCryptoKey) return;
        const all = await readAllArchiveRecordsInternal();
        const plainOnes = all.filter((r) => r && !r._encrypted);
        if (plainOnes.length > 0) {
            const encryptedOnes = await Promise.all(
                plainOnes.map((r) => encryptRecordForArchive(r).catch(() => null))
            );
            await writeAllArchiveRecordsInternal(encryptedOnes.filter(Boolean));
        }
        if (typeof globalThis.LumenDB?.migrateAttachmentsEncryption === 'function') {
            await globalThis.LumenDB.migrateAttachmentsEncryption('encrypt').catch(() => {});
        }
    };

    // Asegura que MisFinanzasDB y comprobantes vuelvan a texto plano limpio antes de destruir la llave
    const migrateArchiveToPlaintext = async () => {
        if (!activeDekCryptoKey) return;
        const all = await readAllArchiveRecordsInternal();
        const encOnes = all.filter((r) => r && r._encrypted);
        if (encOnes.length > 0) {
            const decryptedOnes = await Promise.all(
                encOnes.map((r) => decryptRecordFromArchive(r))
            );
            const written = await writeAllArchiveRecordsInternal(decryptedOnes);
            if (!written) {
                throw new Error('No se pudo descifrar el archivo historico en IndexedDB.');
            }
        }
        if (typeof globalThis.LumenDB?.migrateAttachmentsEncryption === 'function') {
            await globalThis.LumenDB.migrateAttachmentsEncryption('decrypt');
        }
    };

    const enableVaultEncryption = async (pin, normalizedRecoveryCode) => {
        if (isPinConfigured() && !vaultUnlocked) {
            throw new Error('Debes desbloquear la boveda actual antes de modificar la seguridad.');
        }
        if (flushScheduled) {
            commitSnapshotToQueue();
        }
        flushScheduled = false;
        vaultEpoch++;
        await persistQueue.catch(() => {});

        const pinStrFallback = String(pin);
        if (!hasWebCryptoSubtle()) {
            vaultUnlocked = true;
            return {
                mode: 'http_fallback',
                pinHash: legacyHashV1(pinStrFallback),
                recoveryLegacyHash: legacyHashV1(String(normalizedRecoveryCode || ''))
            };
        }

        const snapshotObj = {};
        SENSITIVE_KEYS.forEach((k) => {
            const val = (vaultUnlocked && memoryStore.has(k)) ? memoryStore.get(k) : rawGet(k);
            if (val !== null && val !== undefined) snapshotObj[k] = val;
        });

        const dekBytes = activeRawDekBytes ? new Uint8Array(activeRawDekBytes) : randomBytes(32);
        await importDekBytes(dekBytes);

        const pinStr = String(pin);
        const secretMode = /^\d+$/.test(pinStr) ? 'pin' : 'passphrase';
        const pinSalt = randomBytes(16);
        const recSalt = randomBytes(16);
        const pinKek = await deriveKekFromSecret(pinStr, pinSalt, PBKDF2_ITERATIONS);
        const recKek = await deriveKekFromSecret(normalizedRecoveryCode, recSalt, PBKDF2_ITERATIONS);

        const wrappedPin = await aesGcmEncryptBytes(pinKek, dekBytes);
        const wrappedRec = await aesGcmEncryptBytes(recKek, dekBytes);
        const encryptedData = await aesGcmEncryptBytes(
            activeDekCryptoKey,
            new TextEncoder().encode(JSON.stringify(snapshotObj))
        );

        let existingVault = {};
        try { existingVault = JSON.parse(readVaultStrSync() || '{}') || {}; } catch { existingVault = {}; }

        const vaultRecord = {
            version: 2,
            pinWrap: { salt: toB64(pinSalt), iterations: PBKDF2_ITERATIONS, ...wrappedPin },
            recWrap: { salt: toB64(recSalt), iterations: PBKDF2_ITERATIONS, ...wrappedRec },
            bioWrap: existingVault.bioWrap || null,
            pinLength: pinStr.length,
            secretMode,
            data: encryptedData,
            updatedAt: Date.now()
        };

        const serializedVault = JSON.stringify(vaultRecord);
        try {
            writeVaultToDisk(serializedVault);
            SENSITIVE_KEYS.forEach((k) => rawRemove(k));
        } catch (err) {
            if (err?.name === 'QuotaExceededError' || err?.code === 22) {
                SENSITIVE_KEYS.forEach((k) => rawRemove(k));
                try {
                    writeVaultToDisk(serializedVault);
                } catch (retryErr) {
                    Object.entries(snapshotObj).forEach(([k, v]) => { try { rawSet(k, v); } catch {} });
                    notifyStorageQuotaError();
                    throw retryErr;
                }
            } else {
                throw err;
            }
        }

        memoryStore.clear();
        Object.entries(snapshotObj).forEach(([k, v]) => memoryStore.set(k, v));
        vaultUnlocked = true;

        await migrateArchiveToEncrypted().catch(() => {});
    };

    const bindBiometricWrapper = async () => {
        if (!activeRawDekBytes) return false;
        const vault = JSON.parse((await readVaultStrAsync()) || 'null');
        if (!vault) return false;

        if (globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor?.Plugins?.NativeBiometric?.setCredentials) {
            const bioSecret = toB64(randomBytes(32));
            const bioSalt = randomBytes(16);
            await globalThis.Capacitor.Plugins.NativeBiometric.setCredentials({
                username: 'lumen_vault_user',
                password: bioSecret,
                server: 'lumen.funcionif.local'
            });
            const bioKek = await deriveKekFromSecret(bioSecret, bioSalt, PBKDF2_ITERATIONS);
            const wrapped = await aesGcmEncryptBytes(bioKek, activeRawDekBytes);
            vault.bioWrap = { mode: 'capacitor_keystore', salt: toB64(bioSalt), iterations: PBKDF2_ITERATIONS, ...wrapped };
            writeVaultToDisk(JSON.stringify(vault));
            return true;
        }

        const hwKey = await globalThis.crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
        await saveNonExtractableBioKey(hwKey);
        const wrapped = await aesGcmEncryptBytes(hwKey, activeRawDekBytes);
        vault.bioWrap = { mode: 'idb_hw_key', ...wrapped };
        writeVaultToDisk(JSON.stringify(vault));
        return true;
    };

    const unbindBiometricWrapper = async () => {
        if (isPinConfigured() && !vaultUnlocked) {
            throw new Error('Debes desbloquear la boveda antes de desvincular la biometria.');
        }
        const vault = JSON.parse(readVaultStrSync() || 'null');
        if (vault && vault.bioWrap) {
            vault.bioWrap = null;
            writeVaultToDisk(JSON.stringify(vault));
        }
        verifiedBioTokenUntil = 0;
        await clearBioKeyStore();
    };

    const hydrateRuntimeState = () => {
        try {
            const loadedFin = rawStorage.getItem('myFinances') || rawGet('myFinances');
            if (loadedFin) {
                const safeData = sanitizeFinancePayload(loadedFin);
                if (typeof financeData !== 'undefined' && financeData) {
                    const fallbackCats = financeData.categories;
                    Object.keys(financeData).forEach((k) => delete financeData[k]);
                    Object.assign(financeData, safeData);
                    if (!financeData.categories && fallbackCats) financeData.categories = fallbackCats;
                    if (typeof syncCxcRealizedIncomes === 'function' && syncCxcRealizedIncomes()) {
                        rawStorage.setItem('myFinances', JSON.stringify(financeData));
                    }
                }
            }
            if (typeof getMonthId === 'function' && typeof currentDate !== 'undefined' && typeof viewDate !== 'undefined') {
                const [cy, cm] = getMonthId(currentDate).split('-').map(Number);
                if (cy && cm) viewDate = new Date(cy, cm - 1, 1);
            }
            window._lumenHydratedByVault = true;
            if (typeof syncCycleStartDayUI === 'function') syncCycleStartDayUI();
            if (typeof updateCycleRangeBadge === 'function') updateCycleRangeBadge();
            if (typeof updateTrashBadge === 'function') updateTrashBadge();
            if (typeof syncUserUI === 'function') syncUserUI();
            if (typeof updateDashboard === 'function') updateDashboard();
            if (typeof window.renderPayrollQuincenaBanner === 'function') window.renderPayrollQuincenaBanner();
            setTimeout(() => {
                if (!vaultUnlocked) return;
                if (typeof renderTaxParamsUI === 'function') renderTaxParamsUI();
                if (typeof renderSalaryUI === 'function') renderSalaryUI(false);
                if (typeof renderAccountSelects === 'function') renderAccountSelects();
                if (typeof renderCategoryOptions === 'function') renderCategoryOptions('expense');
            }, 120);
        } catch (err) {
            console.error('Error hidratando estado tras desbloqueo:', err);
        }
    };

    const unlockVaultWithDek = async (dekBytes, vaultObj, shouldHydrate = true) => {
        await importDekBytes(dekBytes);
        memoryStore.clear();
        if (vaultObj && vaultObj.data) {
            const plainBytes = await aesGcmDecryptBytes(activeDekCryptoKey, vaultObj.data);
            const parsed = JSON.parse(new TextDecoder().decode(plainBytes));
            Object.entries(parsed).forEach(([k, v]) => {
                if (SENSITIVE_KEYS.has(k) && typeof v === 'string') {
                    memoryStore.set(k, v);
                }
            });
        }
        vaultUnlocked = true;
        resetAuthLockout();
        if (shouldHydrate) hydrateRuntimeState();
        try { globalThis.dispatchEvent?.(new CustomEvent('lumen:vault-unlocked')); } catch {}
    };

    const syncDisabledAuthRecord = () => {
        const stored = getStoredAuth();
        if (stored) {
            stored.pinEnabled = false;
            delete stored.pinHash;
            delete stored.recoveryHash;
            delete stored.recoveryLegacyHash;
            stored.vaultVersion = 0;
            stored.pinLength = null;
            stored.secretMode = null;
            stored.biometricEnabled = false;
            stored.biometricCredId = null;
            try { rawSet('myFinancesAuth', JSON.stringify(stored)); } catch {}
        }
        if (typeof authData !== 'undefined' && authData) {
            authData.pinEnabled = false;
            delete authData.pinHash;
            delete authData.recoveryHash;
            delete authData.recoveryLegacyHash;
            authData.vaultVersion = 0;
            authData.pinLength = null;
            authData.secretMode = null;
            authData.biometricEnabled = false;
            authData.biometricCredId = null;
        }
    };

    const unlockWithPin = (pin) => runSerializedAuth(async () => {
        const lock = checkAuthLockout();
        if (lock.locked) return { ok: false, locked: true, remainingSec: lock.remainingSec };

        const storedAuth = getStoredAuth();
        if (!storedAuth || !storedAuth.pinEnabled) return { ok: true };

        const vaultStr = await readVaultStrAsync();
        if (vaultStr) {
            if (!hasWebCryptoSubtle()) {
                return {
                    ok: false,
                    locked: false,
                    remainingSec: 0,
                    envError: 'Abre Lumen en HTTPS o desde la app instalada para desbloquear tu bóveda cifrada.'
                };
            }
            try {
                const vault = JSON.parse(vaultStr);
                const salt = fromB64(vault.pinWrap.salt);
                const kek = await deriveKekFromSecret(pin, salt, vault.pinWrap.iterations || PBKDF2_ITERATIONS);
                const dekBytes = await aesGcmDecryptBytes(kek, vault.pinWrap);
                await unlockVaultWithDek(dekBytes, vault);
                return { ok: true, migratedRecoveryCode: null };
            } catch {
                const failState = recordAuthFailure();
                return { ok: false, locked: failState.locked, remainingSec: failState.remainingSec };
            }
        }

        // Desbloqueo en HTTP local sin WebCrypto o migracion automatica a AES-256-GCM al abrir en HTTPS
        if (storedAuth.pinHash && timingSafeEqual(legacyHashV1(String(pin)), storedAuth.pinHash)) {
            if (!hasWebCryptoSubtle()) {
                vaultUnlocked = true;
                resetAuthLockout();
                hydrateRuntimeState();
                return { ok: true, migratedRecoveryCode: null };
            }
            const newRecCode = typeof generateRecoveryCode === 'function' ? generateRecoveryCode() : null;
            if (!newRecCode) return { ok: false };
            vaultUnlocked = true;
            try {
                await enableVaultEncryption(pin, newRecCode);
            } catch (migErr) {
                vaultUnlocked = false;
                throw migErr;
            }
            delete storedAuth.pinHash;
            delete storedAuth.recoveryHash;
            delete storedAuth.recoveryLegacyHash;
            storedAuth.vaultVersion = 2;
            storedAuth.pinLength = String(pin).length;
            storedAuth.secretMode = /^\d+$/.test(String(pin)) ? 'pin' : 'passphrase';
            rawSet('myFinancesAuth', JSON.stringify(storedAuth));
            if (typeof authData !== 'undefined' && authData) {
                delete authData.pinHash;
                delete authData.recoveryHash;
                delete authData.recoveryLegacyHash;
                Object.assign(authData, storedAuth);
            }
            resetAuthLockout();
            hydrateRuntimeState();
            return { ok: true, migratedRecoveryCode: newRecCode };
        }

        const failState = recordAuthFailure();
        return { ok: false, locked: failState.locked, remainingSec: failState.remainingSec };
    });

    const disableVaultEncryption = async () => {
        if (!hasVaultOnDisk() && memoryStore.size === 0) {
            await clearBioKeyStore();
            return;
        }
        if (!vaultUnlocked) throw new Error('Debes desbloquear la boveda antes de desactivar el PIN.');

        flushScheduled = false;
        vaultEpoch++;
        await persistQueue.catch(() => {});
        await migrateArchiveToPlaintext();

        const vaultBackupStr = await readVaultStrAsync();
        const entries = Array.from(memoryStore.entries());
        try {
            entries.forEach(([key, val]) => rawSet(key, val));
            removeVaultFromDisk();
        } catch (err) {
            if (isQuotaStorageError(err) && vaultBackupStr) {
                removeVaultFromDisk();
                try {
                    entries.forEach(([key, val]) => rawSet(key, val));
                } catch (retryErr) {
                    try { writeVaultToDisk(vaultBackupStr); } catch {}
                    notifyStorageQuotaError();
                    throw retryErr;
                }
            } else {
                throw err;
            }
        }

        memoryStore.clear();
        if (activeRawDekBytes) activeRawDekBytes.fill(0);
        activeRawDekBytes = null;
        activeDekCryptoKey = null;
        verifiedBioTokenUntil = 0;
        await clearBioKeyStore();
    };

    const unlockWithRecoveryCode = (normalizedCode) => runSerializedAuth(async () => {
        const lock = checkAuthLockout();
        if (lock.locked) return { ok: false, locked: true, remainingSec: lock.remainingSec };

        const vaultStr = await readVaultStrAsync();
        if (vaultStr) {
            try {
                const vault = JSON.parse(vaultStr);
                const salt = fromB64(vault.recWrap.salt);
                const kek = await deriveKekFromSecret(normalizedCode, salt, vault.recWrap.iterations || PBKDF2_ITERATIONS);
                const dekBytes = await aesGcmDecryptBytes(kek, vault.recWrap);
                await unlockVaultWithDek(dekBytes, vault, false);
                await disableVaultEncryption();
                syncDisabledAuthRecord();
                hydrateRuntimeState();
                return { ok: true };
            } catch {
                const failState = recordAuthFailure();
                return { ok: false, locked: failState.locked, remainingSec: failState.remainingSec };
            }
        }

        const storedAuth = getStoredAuth();
        if (storedAuth?.recoveryLegacyHash && timingSafeEqual(legacyHashV1(normalizedCode), storedAuth.recoveryLegacyHash)) {
            vaultUnlocked = true;
            syncDisabledAuthRecord();
            await clearBioKeyStore();
            resetAuthLockout();
            hydrateRuntimeState();
            return { ok: true };
        }
        if (storedAuth?.recoveryHash && hasWebCryptoSubtle() && typeof sha256Hex === 'function') {
            const hashed = await sha256Hex(normalizedCode);
            if (timingSafeEqual(hashed, storedAuth.recoveryHash)) {
                vaultUnlocked = true;
                syncDisabledAuthRecord();
                await clearBioKeyStore();
                resetAuthLockout();
                hydrateRuntimeState();
                return { ok: true };
            }
        }

        const failState = recordAuthFailure();
        return { ok: false, locked: failState.locked, remainingSec: failState.remainingSec };
    });

    const unlockWithBiometricWrap = () => runSerializedAuth(async () => {
        const lock = checkAuthLockout();
        if (lock.locked) return { ok: false, locked: true, remainingSec: lock.remainingSec };

        const vault = JSON.parse((await readVaultStrAsync()) || 'null');
        if (!vault || !vault.bioWrap) return { ok: false };
        try {
            if (vault.bioWrap.mode === 'capacitor_keystore') {
                const creds = await globalThis.Capacitor.Plugins.NativeBiometric.getCredentials({
                    server: 'lumen.funcionif.local'
                });
                const kek = await deriveKekFromSecret(
                    creds.password,
                    fromB64(vault.bioWrap.salt),
                    vault.bioWrap.iterations || PBKDF2_ITERATIONS
                );
                const dekBytes = await aesGcmDecryptBytes(kek, vault.bioWrap);
                await unlockVaultWithDek(dekBytes, vault);
                return { ok: true };
            }
            if (vault.bioWrap.mode === 'idb_hw_key') {
                const hasValidCeremony = webAuthnHookInstalled && (verifiedBioTokenUntil > monoNow());
                verifiedBioTokenUntil = 0;
                if (!hasValidCeremony) return { ok: false };
                const hwKey = await loadNonExtractableBioKey();
                if (!hwKey) return { ok: false };
                const dekBytes = await aesGcmDecryptBytes(hwKey, vault.bioWrap);
                await unlockVaultWithDek(dekBytes, vault);
                return { ok: true };
            }
        } catch {
            return { ok: false };
        }
        return { ok: false };
    });

    const lockVaultSession = () => {
        if (!isPinConfigured()) return;
        if (flushScheduled) {
            commitSnapshotToQueue();
        }
        verifiedBioTokenUntil = 0;
        vaultUnlocked = false;
        memoryStore.clear();
        if (activeRawDekBytes) activeRawDekBytes.fill(0);
        activeRawDekBytes = null;
        activeDekCryptoKey = null;

        if (typeof financeData !== 'undefined' && financeData) {
            financeData.transactions = [];
            financeData.pockets = [];
            financeData.subscriptions = [];
            financeData.fixedAssets = [];
            financeData.templates = [];
            financeData.plannerExtras = [];
            financeData.dismissedAlerts = [];
            financeData.categoryBudgets = {};
            financeData.monthlyBudget = 0;
            delete financeData.sfcTibcRef;
            delete financeData.creditScoreCalibration;
            financeData.tripMode = { active: false };
            financeData.customAccounts = [{ id: 'Efectivo', name: 'Efectivo', category: 'asset', isDefault: false, showWhenZero: false }];
        }

        globalThis._lumenPulseBellSignals = [];
        globalThis._lumenActiveSmartAlerts = [];
        globalThis._latestAnalyticsRenderState = null;

        if (typeof currentBalances === 'object' && currentBalances) {
            Object.keys(currentBalances).forEach((k) => delete currentBalances[k]);
        }

        try {
            globalThis.LumiEngine?.purgeForLock?.();
        } catch (_) {}

        if (typeof document !== 'undefined') {
            [
                'transaction-list',
                'balance-sheet-list',
                'detail-account-history',
                'accounts-summary-list',
                'cards-breakdown-list',
                'debts-breakdown-list',
                'receivables-breakdown-list',
                'receivables-summary-meta',
                'detail-cxc-breakdown',
                'quick-action-cxc-preview',
                'dash-receivables-pill-amount',
                'expenses-category-list',
                'budget-categories-list',
                'subscriptions-list-container',
                'assets-list',
                'pockets-list-container',
                'cdt-list-container',
                'lumen-assistant-response',
                'lumen-assistant-thread',
                'lumen-daily-pulse',
                'tx-gmf-impact-box',
                'tx-live-tips-container',
                'lumi-quincena-tip-tx',
                'tx-unusual-expense-alert',
                'tx-duplicate-warning-box',
                'tx-gmf-impact-box',
                'tx-tc-advance-fee-box',
                'tx-bnpl-impact-box',
                'tx-budget-variance-box',
                'tx-budget-info-banner',
                'lumi-quincena-tip-cat',
                'lumi-quincena-tip-edit-cat',
                'lumi-quincena-tip-subcat',
                'lumi-quincena-tip-card',
                'lumi-quincena-tip-debt',
                'lumi-quincena-tip-sub',
                'card-detail-live-tips-slot',
                'account-detail-live-tips-slot',
                'expenses-lumi-tip-slot',
                'exp-cat-detail-body',
                'health-nba-slot',
                'budget-calibrator-body',
                'cat-median-hint-slot',
                'history-bento-filter-scroll',
                'full-cal-kpi-grid',
                'full-cal-grid',
                'full-cal-day-panel',
                'full-cal-milestones-list',
                'widget-preview-stage',
                'payroll-quincena-inapp-banner',
                'ios-alerts-container',
                'notifications-center-body',
                'print-report-container',
                'archive-search-summary',
                'archive-search-results',
                'cdt-total-capital',
                'cdt-total-net-return',
                'cdt-total-projected',
                'cdt-yields-detail-total',
                'cdt-yields-list',
                'cdt-yields-chart',
                'cdt-next-month-est',
                'cdt-chart-tooltip-val',
                'prev-cdt-bruto',
                'prev-cdt-ret',
                'prev-cdt-neto',
                'prev-cdt-total'
            ].forEach((id) => {
                const el = document.getElementById(id);
                if (el) {
                    el.innerHTML = '';
                    if (el.dataset && 'lumiTipsSig' in el.dataset) delete el.dataset.lumiTipsSig;
                }
            });
            document.getElementById('unassigned-surplus-banner')?.remove();
            [
                'tx-unusual-expense-alert',
                'tx-duplicate-warning-box',
                'tx-gmf-impact-box',
                'tx-tc-advance-fee-box',
                'tx-bnpl-impact-box',
                'tx-budget-variance-box'
            ].forEach((id) => {
                document.getElementById(id)?.classList.add('hidden');
            });
            document.getElementById('lumen-assistant-modal')?.classList.add('hidden');
            document.getElementById('tx-gmf-impact-box')?.classList.add('hidden');
            document.getElementById('budget-calibrator-modal')?.classList.add('hidden');
            document.getElementById('budget-agile-faq-modal')?.classList.add('hidden');
            document.getElementById('history-bento-filter-modal')?.classList.add('hidden');
            document.getElementById('full-calendar-modal')?.classList.add('hidden');
            document.getElementById('widget-preview-modal')?.classList.add('hidden');
            document.getElementById('health-modal')?.classList.add('hidden');
            document.getElementById('archive-search-modal')?.classList.add('hidden');
            document.getElementById('cdt-modal')?.classList.add('hidden');
            document.getElementById('btn-open-lumi')?.classList.remove('lumi-thinking');
            document.getElementById('notif-bell-badge')?.classList.add('hidden');
            document.getElementById('dash-receivables-pill')?.classList.add('hidden');
            document.getElementById('lumen-daily-pulse')?.classList.add('hidden');
            [
                'login-pin', 'recovery-code-input', 'profile-current-pin', 'profile-new-pin', 'profile-new-pin-confirm', 'profile-confirm-pin',
                'amount', 'description', 'trans-merchant', 'trans-tags', 'tx-sms-raw-input', 'lumen-assistant-input',
                'profile-basic-salary', 'cdt-capital', 'cdt-entidad', 'reconcile-real-amount',
                'new-recv-name', 'new-recv-amount', 'new-recv-due-date', 'detail-cxc-due-date',
                'quick-action-amount', 'quick-action-desc', 'archive-search-query'
            ].forEach((id) => {
                const inp = document.getElementById(id);
                if (inp) inp.value = '';
            });
        }

        if (typeof globalThis.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
            try {
                globalThis.dispatchEvent(new CustomEvent('lumen:vault-locked'));
            } catch (_) {}
        }
    };

    const lockNow = () => {
        if (!isPinConfigured()) return;
        lockVaultSession();
        if (typeof globalThis.forceCloseAllModals === 'function') {
            globalThis.forceCloseAllModals();
        }
        if (typeof document !== 'undefined') {
            document.body?.classList.add('app-locked');
            const authOverlay = document.getElementById('auth-overlay');
            if (authOverlay) authOverlay.classList.remove('hidden');
            document.getElementById('welcome-view')?.classList.add('hidden');
            document.getElementById('recovery-view')?.classList.add('hidden');
            document.getElementById('login-view')?.classList.remove('hidden');
            document.getElementById('login-error')?.classList.add('hidden');
        }
    };

    // --- 8. EXPORTACION E IMPORTACION DE RESPALDOS CIFRADOS (.lumen) Y RETROCOMPATIBILIDAD (.json) ---
    const safeParseOrFallback = (rawStr, fallbackVal) => {
        if (!rawStr) return fallbackVal;
        try { return JSON.parse(rawStr); } catch { return fallbackVal; }
    };

    const assertSafeLocalStoragePayloadSize = (financesObj) => {
        const serializedLen = JSON.stringify(financesObj || {}).length;
        const maxSafeBytes = globalThis.LumenDB ? (15 * 1024 * 1024) : (4.9 * 1024 * 1024);
        if (serializedLen > maxSafeBytes) {
            const mbLabel = globalThis.LumenDB ? '15 MB' : '~4.9 MB';
            throw new Error(`El respaldo principal supera la capacidad segura de almacenamiento local (${mbLabel}).`);
        }
    };

    const exportEncryptedBackup = async (password) => {
        if (!password || String(password).length < 6) {
            throw new Error('La contrasena del respaldo debe tener al menos 6 caracteres.');
        }
        if (isPinConfigured() && !vaultUnlocked) {
            throw new Error('Debes desbloquear la aplicacion antes de exportar un respaldo.');
        }

        const salt = randomBytes(16);
        const key = await deriveKekFromSecret(password, salt, PBKDF2_ITERATIONS);

        let plainArchived = [];
        if (globalThis.LUMEN_IS_PC_CLIENT === true && typeof globalThis.getArchivedTransactions === 'function') {
            plainArchived = await globalThis.getArchivedTransactions(null).catch(() => []);
        } else {
            const rawArchived = await readAllArchiveRecordsInternal();
            plainArchived = await Promise.all(
                rawArchived.map((r) => decryptRecordFromArchive(r).catch(() => null))
            );
        }

        const safeBytesToB64 = (u8) => {
            let bin = '';
            const step = 0x4000;
            for (let i = 0; i < u8.length; i += step) {
                bin += String.fromCharCode.apply(null, u8.subarray(i, i + step));
            }
            return btoa(bin);
        };

        const bundledAttachments = [];
        let bundledAttBytes = 0;
        let omittedAttachments = 0;
        const MAX_BACKUP_ATT_BYTES = 24 * 1024 * 1024;
        if (typeof globalThis.LumenDB?.listAttachments === 'function' && typeof globalThis.LumenDB?.getAttachment === 'function') {
            try {
                const attList = await globalThis.LumenDB.listAttachments();
                for (const meta of (attList || [])) {
                    if (!meta || !meta.id) continue;
                    const full = await globalThis.LumenDB.getAttachment(meta.id).catch(() => null);
                    if (!full || !full.blob) continue;
                    const ab = await full.blob.arrayBuffer();
                    const u8 = new Uint8Array(ab);
                    if (bundledAttBytes + u8.byteLength > MAX_BACKUP_ATT_BYTES) { omittedAttachments++; continue; }
                    bundledAttBytes += u8.byteLength;
                    bundledAttachments.push({
                        id: String(full.id),
                        txId: full.txId ? String(full.txId) : null,
                        name: String(full.name || full.id).slice(0, 120),
                        mimeType: String(full.mimeType || full.blob.type || 'image/jpeg').slice(0, 60),
                        sizeBytes: u8.byteLength,
                        createdAt: Number(full.createdAt) || Date.now(),
                        dataB64: safeBytesToB64(u8)
                    });
                }
            } catch (_) {}
        }

        const finSnapshot = safeParseOrFallback(rawStorage.getItem('myFinances'), {});
        const expCatList = Array.isArray(finSnapshot?.categories?.expense) ? finSnapshot.categories.expense : [];
        const incCatList = Array.isArray(finSnapshot?.categories?.income) ? finSnapshot.categories.income : [];
        const subcatTotal = [...expCatList, ...incCatList].reduce(
            (sum, c) => sum + (Array.isArray(c?.subcategories) ? c.subcategories.length : 0),
            0
        );

        const storedProfileName = String(getStoredAuth()?.name || '').trim().slice(0, 80);
        const bundle = {
            exportDate: new Date().toISOString(),
            app: 'Lumen',
            version: '2.3.2',
            ...(storedProfileName ? { auth: { name: storedProfileName } } : {}),
            finances: finSnapshot,
            salary: safeParseOrFallback(rawStorage.getItem('myFinancesSalary'), null),
            taxParams: safeParseOrFallback(rawStorage.getItem('myFinancesTaxParams'), null),
            taxParamsByYear: safeParseOrFallback(rawStorage.getItem('myFinancesTaxParamsByYear'), null),
            cdts: safeParseOrFallback(rawStorage.getItem('lumen_cdts_v1'), []),
            archivedTransactions: plainArchived.filter(Boolean),
            attachments: bundledAttachments,
            manifest: {
                categories: expCatList.length + incCatList.length,
                subcategories: subcatTotal,
                transactions: Array.isArray(finSnapshot?.transactions) ? finSnapshot.transactions.length : 0,
                attachments: bundledAttachments.length,
                omittedAttachments
            },
            theme: rawGet('myFinancesTheme') || 'lumen',
            colorMode: rawGet('myFinancesColorMode') || 'auto',
            navConfig: safeParseOrFallback(rawGet('myFinancesNavConfig'), null),
            widgetOrder: safeParseOrFallback(rawGet('myFinancesWidgetOrder'), null),
            analyticsOrder: safeParseOrFallback(rawGet('myFinancesAnalyticsOrder'), null)
        };

        const plainBytes = new TextEncoder().encode(JSON.stringify(bundle));
        const enc = await aesGcmEncryptBytes(key, plainBytes);
        return JSON.stringify({
            lumenEncryptedBackup: true,
            version: '2.3.2',
            kdf: 'PBKDF2-SHA256',
            iterations: PBKDF2_ITERATIONS,
            salt: toB64(salt),
            iv: enc.iv,
            ct: enc.ct
        });
    };

    const importEncryptedBackup = async (rawFileText, password = '') => {
        if (isPinConfigured() && !vaultUnlocked) {
            throw new Error('Debes desbloquear la aplicacion antes de importar un respaldo.');
        }
        if (typeof rawFileText !== 'string' || rawFileText.length > 75 * 1024 * 1024) {
            throw new Error('El archivo excede el tamano maximo permitido (75 MB).');
        }
        const envelope = JSON.parse(rawFileText);
        if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
            throw new Error('Formato de archivo invalido.');
        }

        // Retrocompatibilidad segura para respaldos .json antiguos (sanitizados contra Prototype Pollution)
        if (!envelope.lumenEncryptedBackup) {
            const cleanedLegacy = deepCleanObject(envelope);
            const finObj = (cleanedLegacy?.finances && typeof cleanedLegacy.finances === 'object')
                ? cleanedLegacy.finances
                : ((cleanedLegacy?.myFinances && typeof cleanedLegacy.myFinances === 'object') ? cleanedLegacy.myFinances : cleanedLegacy);
            const hasRecognizedKeys = Boolean(
                finObj && (
                    Array.isArray(finObj.transactions) ||
                    Array.isArray(finObj.customAccounts) ||
                    (finObj.categories && typeof finObj.categories === 'object') ||
                    Array.isArray(finObj.pockets) ||
                    Array.isArray(finObj.subscriptions) ||
                    Array.isArray(finObj.fixedAssets)
                )
            );
            if (!hasRecognizedKeys) {
                throw new Error('El archivo JSON seleccionado no corresponde a un respaldo valido de Lumen.');
            }
            const safeFinances = sanitizeFinancePayload(finObj || {}, true);
            if (!Array.isArray(safeFinances.transactions)) safeFinances.transactions = [];
            if (!Array.isArray(safeFinances.customAccounts)) {
                safeFinances.customAccounts = [{ id: 'Efectivo', name: 'Efectivo', category: 'asset', isDefault: false, showWhenZero: false }];
            }
            assertSafeLocalStoragePayloadSize(safeFinances);
            const legacyName = typeof cleanedLegacy?.auth?.name === 'string' ? cleanedLegacy.auth.name.trim().slice(0, 80) : '';
            return {
                encrypted: false,
                bundle: {
                    ...(legacyName ? { auth: { name: legacyName } } : {}),
                    finances: safeFinances,
                    salary: cleanedLegacy?.salary ? deepCleanObject(cleanedLegacy.salary) : null,
                    taxParams: cleanedLegacy?.taxParams ? deepCleanObject(cleanedLegacy.taxParams) : null,
                    taxParamsByYear: cleanedLegacy?.taxParamsByYear ? deepCleanObject(cleanedLegacy.taxParamsByYear) : null,
                    cdts: Array.isArray(cleanedLegacy?.cdts || cleanedLegacy?.lumen_cdts_v1)
                        ? deepCleanObject(cleanedLegacy.cdts || cleanedLegacy.lumen_cdts_v1)
                        : null,
                    archivedTransactions: Array.isArray(cleanedLegacy?.archivedTransactions)
                        ? deepCleanObject(cleanedLegacy.archivedTransactions)
                        : null,
                    theme: typeof cleanedLegacy?.theme === 'string' ? cleanedLegacy.theme.slice(0, 40) : null,
                    colorMode: typeof cleanedLegacy?.colorMode === 'string' ? cleanedLegacy.colorMode.slice(0, 20) : null,
                    navConfig: (cleanedLegacy?.navConfig && typeof cleanedLegacy.navConfig === 'object') ? deepCleanObject(cleanedLegacy.navConfig) : null,
                    widgetOrder: Array.isArray(cleanedLegacy?.widgetOrder) ? deepCleanObject(cleanedLegacy.widgetOrder) : null,
                    analyticsOrder: Array.isArray(cleanedLegacy?.analyticsOrder) ? deepCleanObject(cleanedLegacy.analyticsOrder) : null
                }
            };
        }

        if (!password) {
            const needPassErr = new Error('PASSWORD_REQUIRED');
            needPassErr.code = 'PASSWORD_REQUIRED';
            throw needPassErr;
        }

        let decoded;
        try {
            const salt = fromB64(envelope.salt);
            const iters = Math.min(600000, Math.max(100000, Number(envelope.iterations) || PBKDF2_ITERATIONS));
            const key = await deriveKekFromSecret(password, salt, iters);
            const plainBytes = await aesGcmDecryptBytes(key, envelope);
            decoded = JSON.parse(new TextDecoder().decode(plainBytes));
        } catch {
            throw new Error('Contrasena incorrecta o respaldo cifrado corrupto.');
        }

        const cleaned = deepCleanObject(decoded);
        const safeFinances = sanitizeFinancePayload(cleaned?.finances || cleaned?.myFinances || {}, true);
        assertSafeLocalStoragePayloadSize(safeFinances);
        const encName = typeof cleaned?.auth?.name === 'string' ? cleaned.auth.name.trim().slice(0, 80) : '';
        return {
            encrypted: true,
            bundle: {
                ...(encName ? { auth: { name: encName } } : {}),
                finances: safeFinances,
                salary: cleaned?.salary !== undefined ? cleaned.salary : (cleaned?.myFinancesSalary || null),
                taxParams: cleaned?.taxParams !== undefined ? cleaned.taxParams : (cleaned?.myFinancesTaxParams || null),
                taxParamsByYear: cleaned?.taxParamsByYear !== undefined ? cleaned.taxParamsByYear : (cleaned?.myFinancesTaxParamsByYear || null),
                cdts: Array.isArray(cleaned?.cdts || cleaned?.lumen_cdts_v1)
                    ? (cleaned.cdts || cleaned.lumen_cdts_v1)
                    : [],
                archivedTransactions: Array.isArray(cleaned?.archivedTransactions)
                    ? cleaned.archivedTransactions
                    : [],
                attachments: Array.isArray(cleaned?.attachments)
                    ? cleaned.attachments
                    : [],
                manifest: (cleaned?.manifest && typeof cleaned.manifest === 'object' && !Array.isArray(cleaned.manifest))
                    ? cleaned.manifest
                    : null,
                theme: typeof cleaned?.theme === 'string' ? cleaned.theme.slice(0, 40) : null,
                colorMode: typeof cleaned?.colorMode === 'string' ? cleaned.colorMode.slice(0, 20) : null,
                navConfig: (cleaned?.navConfig && typeof cleaned.navConfig === 'object') ? cleaned.navConfig : null,
                widgetOrder: Array.isArray(cleaned?.widgetOrder) ? cleaned.widgetOrder : null,
                analyticsOrder: Array.isArray(cleaned?.analyticsOrder) ? cleaned.analyticsOrder : null
            }
        };
    };

    // --- 9. BORRADO NUCLEAR 100% TOTAL ---
    const wipeAllStorageAndDBs = async () => {
        flushScheduled = false;
        vaultEpoch++;
        verifiedBioTokenUntil = 0;
        vaultUnlocked = false;
        cachedVaultCipherStr = null;
        lastSelfVaultSerialized = null;
        memTechDiagLog = [];
        memoryStore.clear();
        if (activeRawDekBytes) activeRawDekBytes.fill(0);
        activeRawDekBytes = null;
        activeDekCryptoKey = null;
        try {
            globalThis.LumiEngine?.purgeForLock?.();
        } catch (_) {}
        try {
            globalThis.AndroidNativeBridge?.setScreenshotsAllowed?.(false);
        } catch (_) {}
        try {
            globalThis.AndroidNativeBridge?.clearHomeWidgetsData?.();
        } catch (_) {}
        try {
            await globalThis.Capacitor?.Plugins?.LumenWidgets?.clearHomeWidgetsData?.();
        } catch (_) {}

        try {
            await globalThis.LumenDB?.clear?.();
        } catch (_) {}

        try { rawClear(); } catch {}
        try { sessionStorage.clear(); } catch {}

        await clearBioKeyStore();

        await new Promise((resolve) => {
            try {
                const req = indexedDB.deleteDatabase(ARCHIVE_IDB_NAME);
                req.onsuccess = req.onerror = req.onblocked = () => resolve();
            } catch {
                resolve();
            }
        });
    };

    // --- 10. CORTINA INSTANTANEA, GRACIA DE IMPORTACION Y ARRANQUE FAIL-CLOSED ---
    const AUTO_LOCK_DELAY_MS = 30000;
    const FILE_PICKER_GRACE_MS = 180000;
    let bgHiddenAt = 0;
    let bgLockTimer = null;
    let filePickerGraceUntil = 0;

    if (typeof document !== 'undefined') {
        document.addEventListener('click', (e) => {
            const target = e.target;
            const isFileInp = target && target.tagName === 'INPUT' && String(target.type).toLowerCase() === 'file';
            const isFileBtn = Boolean(target?.closest?.('#btn-import-trigger, #btn-import-csv-trigger, #btn-unlock-accountant-csv'));
            if (isFileInp || isFileBtn) {
                filePickerGraceUntil = monoNow() + FILE_PICKER_GRACE_MS;
            }
        }, true);

        const clearFilePickerGrace = () => {
            setTimeout(() => { filePickerGraceUntil = 0; }, 1500);
        };
        document.addEventListener('change', (e) => {
            if (e.target && e.target.tagName === 'INPUT' && String(e.target.type).toLowerCase() === 'file') {
                clearFilePickerGrace();
            }
        }, true);

        globalThis.addEventListener?.('pagehide', () => {
            if (flushScheduled) commitSnapshotToQueue();
        });

        globalThis.addEventListener?.('storage', (e) => {
            if (
                e &&
                e.key === VAULT_STORAGE_KEY &&
                e.newValue &&
                e.newValue !== lastSelfVaultSerialized &&
                isPinConfigured() &&
                vaultUnlocked
            ) {
                flushScheduled = false;
                vaultEpoch++;
                lockNow();
            }
        });

        const shouldApplyBgPrivacyCurtain = () => Boolean(
            globalThis.Capacitor ||
            globalThis.matchMedia?.('(display-mode: standalone)')?.matches ||
            globalThis.navigator?.standalone === true ||
            /Android|iPhone|iPad|iPod/i.test(globalThis.navigator?.userAgent || '')
        );

        const isNativeControlFocused = () => {
            const el = document.activeElement;
            if (!el || !el.tagName) return false;
            if (el.tagName === 'SELECT') return true;
            if (el.tagName === 'INPUT') {
                const t = String(el.type || '').toLowerCase();
                return t === 'date' || t === 'time' || t === 'month' || t === 'week' || t === 'datetime-local' || t === 'color' || t === 'file';
            }
            return false;
        };

        const engageBgShield = () => {
            if (shouldApplyBgPrivacyCurtain()) {
                document.body?.classList.add('app-bg-shield');
            }
        };

        const releaseBgShield = () => {
            if (document.visibilityState !== 'hidden') {
                document.body?.classList.remove('app-bg-shield');
            }
        };

        // Captura temprana: salta apenas inicia el gesto de multitarea en iOS/Android (antes de visibilitychange)
        globalThis.addEventListener?.('blur', () => {
            if (filePickerGraceUntil > monoNow() || isNativeControlFocused()) return;
            engageBgShield();
        });

        globalThis.addEventListener?.('focus', releaseBgShield);
        globalThis.addEventListener?.('pageshow', releaseBgShield);
        globalThis.addEventListener?.(' pagehide'.trim(), () => {
            engageBgShield();
        });

        // Red de seguridad táctil: si el usuario amaga el gesto en iOS y suelta sin salir, limpia al primer toque
        document.addEventListener('touchstart', releaseBgShield, { passive: true });
        document.addEventListener('pointerdown', releaseBgShield, { passive: true });

        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                if (flushScheduled) commitSnapshotToQueue();
                engageBgShield();
                if (isPinConfigured() && vaultUnlocked) {
                    const effectiveDelay = filePickerGraceUntil > monoNow()
                        ? Math.max(AUTO_LOCK_DELAY_MS, Math.ceil(filePickerGraceUntil - monoNow()))
                        : AUTO_LOCK_DELAY_MS;
                    bgHiddenAt = monoNow();
                    clearTimeout(bgLockTimer);
                    bgLockTimer = setTimeout(() => {
                        bgHiddenAt = 0;
                        filePickerGraceUntil = 0;
                        lockNow();
                    }, effectiveDelay);
                }
            } else {
                clearTimeout(bgLockTimer);
                bgLockTimer = null;
                const effectiveDelay = filePickerGraceUntil > monoNow() ? FILE_PICKER_GRACE_MS : AUTO_LOCK_DELAY_MS;
                if (bgHiddenAt > 0 && isPinConfigured() && (monoNow() - bgHiddenAt >= effectiveDelay)) {
                    bgHiddenAt = 0;
                    filePickerGraceUntil = 0;
                    lockNow();
                }
                bgHiddenAt = 0;
                clearFilePickerGrace();
                releaseBgShield();
            }
        });

        const enforceInitialBootLock = () => {
            if (!document.body) return;
            const storedAuth = getStoredAuth();
            const mustLock = !storedAuth || (Boolean(storedAuth.pinEnabled) && !vaultUnlocked);
            if (mustLock) {
                document.body.classList.add('app-locked');
                const authOverlay = document.getElementById('auth-overlay');
                if (authOverlay) authOverlay.classList.remove('hidden');
            }
        };

        const markAppReady = () => {
            if (!document.body) return;
            enforceInitialBootLock();
            document.body.classList.add('lumen-ready');
        };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(markAppReady), { once: true });
        } else {
            requestAnimationFrame(markAppReady);
        }
        setTimeout(markAppReady, 800);
    }

    const lumenSecurityApi = Object.freeze({
        escapeHtml,
        escapeAttr,
        sanitizeFileName,
        sanitizeIcsField,
        sanitizeCsvCell,
        deepCleanObject,
        sanitizeFinancePayload,
        isAllowedCommand: (cmdName) => typeof cmdName === 'string' && ALLOWED_CMD_NAMES.has(cmdName),
        dispatchSafeCommand,
        checkAuthLockout,
        recordAuthFailure,
        resetAuthLockout,
        isWeakPin,
        recordTechError,
        getTechErrorLog,
        clearTechErrorLog,
        isPinConfigured,
        isVaultLocked: () => isPinConfigured() && !vaultUnlocked,
        getConfiguredPinLength: () => {
            try {
                const v = JSON.parse(readVaultStrSync() || 'null');
                return v?.pinLength || getStoredAuth()?.pinLength || null;
            } catch {
                return getStoredAuth()?.pinLength || null;
            }
        },
        getConfiguredSecretMode: () => {
            try {
                const v = JSON.parse(readVaultStrSync() || 'null');
                return v?.secretMode || getStoredAuth()?.secretMode || 'pin';
            } catch {
                return getStoredAuth()?.secretMode || 'pin';
            }
        },
        enableVaultEncryption,
        bindBiometricWrapper,
        unbindBiometricWrapper,
        clearBioKeyStore,
        unlockWithPin,
        unlockWithRecoveryCode,
        unlockWithBiometricWrap,
        disableVaultEncryption,
        flushVault,
        lockVaultSession,
        lockNow,
        encryptRecordForArchive,
        decryptRecordFromArchive,
        encryptAttachmentBytes,
        decryptAttachmentBytes,
        exportEncryptedBackup,
        importEncryptedBackup,
        wipeAllStorageAndDBs
    });

    try {
        Object.defineProperty(globalThis, 'LumenSecurity', {
            value: lumenSecurityApi,
            writable: false,
            configurable: false,
            enumerable: true
        });
    } catch {
        globalThis.LumenSecurity = lumenSecurityApi;
    }
})();
