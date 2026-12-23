// ============================================================
// theme.js — MOTOR DE ARMONIA VINCULADA Y TOKENS VISUALES LUMEN
// Proposito unico: Gestionar paletas armonicas, modos Claro/Oscuro/AMOLED,
// semantica financiera acotada, colores mate por entidad y contraste AA.
// 100% Local-First · Cero degradados · Compatible con CSP estricta.
// ============================================================
(function () {
    'use strict';
    if (window.Capacitor?.getPlatform?.() === 'android' || /Android/i.test(navigator.userAgent || '')) {
        document.documentElement.classList.add('is-android');
    }

    const STORAGE_HARMONY_KEY = 'myFinancesHarmonyV1';
    const STORAGE_MODE_KEY = 'myFinancesColorMode';
    const STORAGE_DOCK_KEY = 'myFinancesDockContrast';
    const STORAGE_LEGACY_THEME_KEY = 'myFinancesTheme';
    const DOCK_CONTRAST_MODES = Object.freeze(['subtle', 'medium', 'high', 'hero']);
    const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

    // --- 1. MATRIZ NIVEL 1: 12 COLORES SÓLIDOS (MARCA LUMEN + GAMA PRODUCCIÓN · 0 DEGRADADOS) ---
    const HERO_BASES = Object.freeze({
        sapphire: {
            id: 'sapphire',
            label: 'Azul Lumen',
            swatch: '#0033AA',
            bgLight: '#0033AA',
            bgDark: '#002B8F',
            bgBlack: '#00247A',
            inkLight: '#FFFFFF',
            inkDark: '#FFFFFF',
            accents: [
                { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
                { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
                { id: 'ice_blue', label: 'Azul Hielo', hex: '#38BDF8' },
                { id: 'lavender', label: 'Violeta Suave', hex: '#A78BFA' },
                { id: 'amber', label: 'Ámbar Alerta', hex: '#F59E0B' },
                { id: 'snow', label: 'Blanco Nieve', hex: '#F8FAFC' }
            ]
        },
        emerald: {
            id: 'emerald',
            label: 'Esmeralda Lumen',
            swatch: '#00C49F',
            bgLight: '#00C49F',
            bgDark: '#00997D',
            bgBlack: '#00876E',
            inkLight: '#FFFFFF',
            inkDark: '#FFFFFF',
            accents: [
                { id: 'snow', label: 'Blanco Nieve', hex: '#F8FAFC' },
                { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' },
                { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
                { id: 'violet', label: 'Violeta Tranquilidad', hex: '#8B5CF6' },
                { id: 'amber', label: 'Ámbar Alerta', hex: '#F59E0B' },
                { id: 'obsidian', label: 'Noche Profunda', hex: '#080C14' }
            ]
        },
        cyan: {
            id: 'cyan',
            label: 'Cian Claridad',
            swatch: '#06B6D4',
            bgLight: '#06B6D4',
            bgDark: '#059AB5',
            bgBlack: '#0589A1',
            inkLight: '#FFFFFF',
            inkDark: '#FFFFFF',
            accents: [
                { id: 'snow', label: 'Blanco Nieve', hex: '#F8FAFC' },
                { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' },
                { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
                { id: 'violet', label: 'Violeta Tranquilidad', hex: '#8B5CF6' },
                { id: 'amber', label: 'Ámbar Alerta', hex: '#F59E0B' },
                { id: 'obsidian', label: 'Noche Profunda', hex: '#080C14' }
            ]
        },
        violet: {
            id: 'violet',
            label: 'Violeta Tranquilidad',
            swatch: '#8B5CF6',
            bgLight: '#8B5CF6',
            bgDark: '#7C3AED',
            bgBlack: '#6D28D9',
            inkLight: '#FFFFFF',
            inkDark: '#FFFFFF',
            accents: [
                { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
                { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
                { id: 'snow', label: 'Blanco Nieve', hex: '#F8FAFC' },
                { id: 'ice_blue', label: 'Azul Hielo', hex: '#38BDF8' },
                { id: 'amber', label: 'Ámbar Alerta', hex: '#F59E0B' },
                { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' }
            ]
        },
        royal: {
            id: 'royal',
            label: 'Azul Zafiro',
            swatch: '#007AFF',
            bgLight: '#007AFF',
            bgDark: '#0066D6',
            bgBlack: '#0055B8',
            inkLight: '#FFFFFF',
            inkDark: '#FFFFFF',
            accents: [
                { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
                { id: 'snow', label: 'Blanco Nieve', hex: '#F8FAFC' },
                { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
                { id: 'amber', label: 'Ámbar Alerta', hex: '#F59E0B' },
                { id: 'lavender', label: 'Violeta Suave', hex: '#A78BFA' },
                { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' }
            ]
        },
        forest: {
            id: 'forest',
            label: 'Verde Jade',
            swatch: '#10B981',
            bgLight: '#10B981',
            bgDark: '#059669',
            bgBlack: '#047857',
            inkLight: '#FFFFFF',
            inkDark: '#FFFFFF',
            accents: [
                { id: 'snow', label: 'Blanco Nieve', hex: '#F8FAFC' },
                { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
                { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
                { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' },
                { id: 'amber', label: 'Ámbar Alerta', hex: '#F59E0B' },
                { id: 'obsidian', label: 'Noche Profunda', hex: '#080C14' }
            ]
        },
        amber: {
            id: 'amber',
            label: 'Ámbar Alerta',
            swatch: '#F59E0B',
            bgLight: '#F59E0B',
            bgDark: '#D97706',
            bgBlack: '#B45309',
            inkLight: '#FFFFFF',
            inkDark: '#FFFFFF',
            accents: [
                { id: 'snow', label: 'Blanco Nieve', hex: '#F8FAFC' },
                { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' },
                { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
                { id: 'violet', label: 'Violeta Tranquilidad', hex: '#8B5CF6' },
                { id: 'coral', label: 'Coral Lumen', hex: '#F43F5E' },
                { id: 'obsidian', label: 'Noche Profunda', hex: '#080C14' }
            ]
        },
        pink: {
            id: 'pink',
            label: 'Rosa Vivo',
            swatch: '#EC4899',
            bgLight: '#EC4899',
            bgDark: '#DB2777',
            bgBlack: '#BE185D',
            inkLight: '#FFFFFF',
            inkDark: '#FFFFFF',
            accents: [
                { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
                { id: 'snow', label: 'Blanco Nieve', hex: '#F8FAFC' },
                { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
                { id: 'amber', label: 'Ámbar Alerta', hex: '#F59E0B' },
                { id: 'ice_blue', label: 'Azul Hielo', hex: '#38BDF8' },
                { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' }
            ]
        },
        coral: {
            id: 'coral',
            label: 'Coral Lumen',
            swatch: '#F43F5E',
            bgLight: '#F43F5E',
            bgDark: '#E11D48',
            bgBlack: '#BE123C',
            inkLight: '#FFFFFF',
            inkDark: '#FFFFFF',
            accents: [
                { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
                { id: 'snow', label: 'Blanco Nieve', hex: '#F8FAFC' },
                { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
                { id: 'amber', label: 'Ámbar Alerta', hex: '#F59E0B' },
                { id: 'ice_blue', label: 'Azul Hielo', hex: '#38BDF8' },
                { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' }
            ]
        },
        slate: {
            id: 'slate',
            label: 'Pizarra Bento',
            swatch: '#1E293B',
            bgLight: '#1E293B',
            bgDark: '#1E293B',
            bgBlack: '#161E2B',
            inkLight: '#F8FAFC',
            inkDark: '#F8FAFC',
            accents: [
                { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
                { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
                { id: 'violet', label: 'Violeta Tranquilidad', hex: '#8B5CF6' },
                { id: 'royal', label: 'Azul Zafiro', hex: '#007AFF' },
                { id: 'amber', label: 'Ámbar Alerta', hex: '#F59E0B' },
                { id: 'coral', label: 'Coral Lumen', hex: '#F43F5E' }
            ]
        },
        obsidian: {
            id: 'obsidian',
            label: 'Noche Profunda',
            swatch: '#080C14',
            bgLight: '#080C14',
            bgDark: '#0B0F19',
            bgBlack: '#080C14',
            inkLight: '#F8FAFC',
            inkDark: '#F8FAFC',
            accents: [
                { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
                { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
                { id: 'violet', label: 'Violeta Tranquilidad', hex: '#8B5CF6' },
                { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' },
                { id: 'amber', label: 'Ámbar Alerta', hex: '#F59E0B' },
                { id: 'coral', label: 'Coral Lumen', hex: '#F43F5E' }
            ]
        },
        white: {
            id: 'white',
            label: 'Blanco Editorial',
            swatch: '#FFFFFF',
            bgLight: '#FFFFFF',
            bgDark: '#1E293B',
            bgBlack: '#111827',
            inkLight: '#080C14',
            inkDark: '#F8FAFC',
            accents: [
                { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' },
                { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
                { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
                { id: 'violet', label: 'Violeta Tranquilidad', hex: '#8B5CF6' },
                { id: 'slate', label: 'Gris Pizarra', hex: '#475569' },
                { id: 'coral', label: 'Coral Lumen', hex: '#F43F5E' }
            ]
        }
    });

    const CANVAS_PRESETS = Object.freeze({
        light: {
            pearl: { id: 'pearl', label: 'Gris Perla', bg: '#F8FAFC', card: '#FFFFFF', inner: '#F1F5F9', modal: '#FFFFFF', text: '#080C14', muted: '#475569', border: 'rgba(15, 23, 42, 0.08)', hover: 'rgba(15, 23, 42, 0.04)' },
            ice: { id: 'ice', label: 'Gris Hielo', bg: '#F1F5F9', card: '#FFFFFF', inner: '#E8EEF5', modal: '#FFFFFF', text: '#080C14', muted: '#475569', border: 'rgba(15, 23, 42, 0.09)', hover: 'rgba(15, 23, 42, 0.045)' },
            warm: { id: 'warm', label: 'Papel Cálido', bg: '#F7F6F2', card: '#FFFFFF', inner: '#EFECE6', modal: '#FFFFFF', text: '#080C14', muted: '#575651', border: 'rgba(20, 22, 25, 0.08)', hover: 'rgba(20, 22, 25, 0.04)' }
        },
        dark: {
            slate_night: { id: 'slate_night', label: 'Medianoche', bg: '#0B0F19', card: '#161F30', inner: '#1E293B', modal: '#111827', text: '#F8FAFC', muted: '#94A3B8', border: 'rgba(255, 255, 255, 0.09)', hover: 'rgba(255, 255, 255, 0.05)' },
            deep_night: { id: 'deep_night', label: 'Noche Profunda', bg: '#080C14', card: '#111827', inner: '#1B2436', modal: '#0D1320', text: '#F8FAFC', muted: '#94A3B8', border: 'rgba(255, 255, 255, 0.10)', hover: 'rgba(255, 255, 255, 0.05)' },
            graphite: { id: 'graphite', label: 'Grafito', bg: '#121418', card: '#1B1E24', inner: '#242830', modal: '#181B20', text: '#F8FAFC', muted: '#9CA3AF', border: 'rgba(255, 255, 255, 0.09)', hover: 'rgba(255, 255, 255, 0.05)' }
        },
        black: {
            amoled: { id: 'amoled', label: 'Negro AMOLED', bg: '#000000', card: '#0B0C0F', inner: '#13151A', modal: '#08090C', text: '#FFFFFF', muted: '#A1A1AA', border: 'rgba(255, 255, 255, 0.09)', hover: 'rgba(255, 255, 255, 0.05)' }
        }
    });

    // --- 2. MATRIZ NIVEL 2: SEMANTICA FINANCIERA AMPLIADA Y COMPATIBLE (6 TONOS POR ROL) ---
    const SEMANTIC_OPTIONS = Object.freeze({
        income: [
            { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
            { id: 'forest', label: 'Verde Bosque', hex: '#16A34A' },
            { id: 'olive', label: 'Verde Lima', hex: '#65A30D' },
            { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
            { id: 'ocean', label: 'Azul Océano', hex: '#0284C7' },
            { id: 'royal', label: 'Zafiro Vivo', hex: '#2563EB' },
            { id: 'sage', label: 'Verde Salvia', hex: '#3D8B1C' },
            { id: 'indigo', label: 'Índigo', hex: '#4F46E5' },
            { id: 'amethyst', label: 'Amatista', hex: '#7C3AED' }
        ],
        expense: [
            { id: 'slate', label: 'Gris Pizarra', hex: '#475569', neutral: true },
            { id: 'coral', label: 'Coral Lumen', hex: '#F43F5E' },
            { id: 'graphite', label: 'Grafito', hex: '#334155', neutral: true },
            { id: 'raspberry', label: 'Frambuesa', hex: '#E11D48' },
            { id: 'indigo_slate', label: 'Índigo Pizarra', hex: '#6366F1' },
            { id: 'night_slate', label: 'Noche Suave', hex: '#1E293B', neutral: true },
            { id: 'terracotta', label: 'Terracota Suave', hex: '#C2410C' },
            { id: 'plum', label: 'Ciruela Mate', hex: '#7E22CE' },
            { id: 'petrol_slate', label: 'Petróleo Mate', hex: '#0F766E' }
        ],
        savings: [
            { id: 'violet', label: 'Violeta Tranquilidad', hex: '#8B5CF6' },
            { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' },
            { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
            { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
            { id: 'indigo', label: 'Índigo', hex: '#4F46E5' },
            { id: 'royal', label: 'Zafiro Vivo', hex: '#2563EB' },
            { id: 'orchid', label: 'Orquídea Real', hex: '#C026D3' },
            { id: 'forest_goal', label: 'Bosque Meta', hex: '#15803D' },
            { id: 'gold_goal', label: 'Dorado Meta', hex: '#CA8A04' }
        ],
        alert: [
            { id: 'amber', label: 'Ámbar Alerta', hex: '#F59E0B' },
            { id: 'coral', label: 'Coral Lumen', hex: '#F43F5E' },
            { id: 'amber_deep', label: 'Ámbar Profundo', hex: '#D97706' },
            { id: 'violet', label: 'Violeta Tranquilidad', hex: '#8B5CF6' },
            { id: 'cyan_info', label: 'Cian Informativo', hex: '#0284C7' },
            { id: 'crimson', label: 'Carmín Mate', hex: '#DC2626' },
            { id: 'copper', label: 'Cobre Vivo', hex: '#EA580C' },
            { id: 'orchid_alert', label: 'Magenta Aviso', hex: '#C026D3' },
            { id: 'teal_info', label: 'Turquesa Aviso', hex: '#0891B2' }
        ]
    });

    // --- 3. MATRIZ NIVEL 3: GALERIA SOLIDA DE 18 TONOS POR ENTIDAD ---
    const MATE_PALETTE = Object.freeze([
        { id: 'lumen_blue', label: 'Azul Lumen', hex: '#0033AA' },
        { id: 'lumen_emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
        { id: 'lumen_cyan', label: 'Cian Claridad', hex: '#06B6D4' },
        { id: 'lumen_violet', label: 'Violeta', hex: '#8B5CF6' },
        { id: 'lumen_amber', label: 'Ámbar', hex: '#F59E0B' },
        { id: 'lumen_coral', label: 'Coral', hex: '#F43F5E' },
        { id: 'lumen_slate', label: 'Pizarra', hex: '#475569' },
        { id: 'lumen_night', label: 'Noche', hex: '#080C14' },
        { id: 'indigo', label: 'Índigo', hex: '#4F46E5' },
        { id: 'royal', label: 'Zafiro', hex: '#2563EB' },
        { id: 'jade', label: 'Jade', hex: '#059669' },
        { id: 'petrol', label: 'Petróleo', hex: '#0F766E' },
        { id: 'gold', label: 'Oro', hex: '#D97706' },
        { id: 'crimson', label: 'Rojo Carmín', hex: '#DC2626' },
        { id: 'nu_purple', label: 'Morado Vivo', hex: '#7C3AED' },
        { id: 'fuchsia', label: 'Fucsia', hex: '#DB2777' },
        { id: 'forest', label: 'Bosque', hex: '#15803D' },
        { id: 'titanium', label: 'Titanio', hex: '#334155' }
    ]);

    const DEFAULT_STATE = Object.freeze({
        heroId: 'sapphire',
        customHeroHex: '',
        accentHex: '#00C49F',
        canvasLight: 'pearl',
        canvasDark: 'slate_night',
        semantics: {
            income: '#00C49F',
            expense: '#475569',
            savings: '#8B5CF6',
            alert: '#F59E0B'
        }
    });

    // --- 4. UTILIDADES MATEMATICAS DE COLOR Y CONTRASTE WCAG AA ---
    const normalizeHex = (val, fallback = '#00C49F') => {
        const s = String(val || '').trim();
        return HEX_RE.test(s) ? s.toUpperCase() : fallback.toUpperCase();
    };

    const hexToRgb = (hex) => {
        const clean = normalizeHex(hex).slice(1);
        return {
            r: parseInt(clean.slice(0, 2), 16),
            g: parseInt(clean.slice(2, 4), 16),
            b: parseInt(clean.slice(4, 6), 16)
        };
    };

    const rgbToHex = ({ r, g, b }) => {
        const clamp = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
        return `#${clamp(r)}${clamp(g)}${clamp(b)}`.toUpperCase();
    };

    const mixHex = (hexA, hexB, weightA = 0.5) => {
        const a = hexToRgb(hexA);
        const b = hexToRgb(hexB);
        const w = Math.max(0, Math.min(1, weightA));
        return rgbToHex({
            r: a.r * w + b.r * (1 - w),
            g: a.g * w + b.g * (1 - w),
            b: a.b * w + b.b * (1 - w)
        });
    };

    const relativeLuminance = (hex) => {
        const { r, g, b } = hexToRgb(hex);
        const [lr, lg, lb] = [r, g, b].map((v) => {
            const c = v / 255;
            return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
    };

    const contrastRatio = (hexA, hexB) => {
        const l1 = relativeLuminance(hexA);
        const l2 = relativeLuminance(hexB);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    // Tinta blanca en todos los colores de marca/saturados; oscura solo en blanco y tonos pastel muy claros
    const getAccessibleInk = (bgHex) => (
        contrastRatio('#FFFFFF', bgHex) >= 2.05 ? '#FFFFFF' : '#080C14'
    );

    const rgbaString = (hex, alpha) => {
        const { r, g, b } = hexToRgb(hex);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };

    // Garantiza contraste legible sobre una superficie respetando tinta blanca en tarjetas cromáticas
    const ensureReadableTextTone = (toneHex, surfaceHex, minRatio = 4.65) => {
        const cleanTone = normalizeHex(toneHex);
        const cleanSurface = normalizeHex(surfaceHex, '#FFFFFF');
        if (contrastRatio(cleanTone, cleanSurface) >= minRatio) return cleanTone;

        const targetPole = contrastRatio('#FFFFFF', cleanSurface) >= 2.05 ? '#FFFFFF' : '#080C14';
        let adjusted = cleanTone;
        for (let step = 1; step <= 22; step++) {
            adjusted = mixHex(cleanTone, targetPole, Math.max(0, 1 - step * 0.045));
            if (contrastRatio(adjusted, cleanSurface) >= minRatio) return adjusted;
        }
        return targetPole;
    };

    // Garantiza contraste WCAG AA simultaneo sobre tarjeta, caja sutil e insignia suave (softBg)
    const ensureSurfaceAndPillTone = (toneHex, cardHex, innerHex, softAlpha = 0.14, minRatio = 4.65, tintSeedHex = '') => {
        const cleanTone = normalizeHex(toneHex);
        const cleanCard = normalizeHex(cardHex, '#FFFFFF');
        const cleanInner = normalizeHex(innerHex, cleanCard);
        const targetPole = relativeLuminance(cleanCard) < 0.25 ? '#F8FAFC' : '#0B0F19';

        const passesAll = (cand) => {
            const seed = tintSeedHex ? normalizeHex(tintSeedHex, cand) : cand;
            const pillCard = mixHex(seed, cleanCard, softAlpha);
            const pillInner = mixHex(seed, cleanInner, softAlpha);
            return (
                contrastRatio(cand, cleanCard) >= minRatio &&
                contrastRatio(cand, cleanInner) >= minRatio &&
                contrastRatio(cand, pillCard) >= minRatio &&
                contrastRatio(cand, pillInner) >= minRatio
            );
        };

        if (passesAll(cleanTone)) return cleanTone;

        let adjusted = cleanTone;
        for (let step = 1; step <= 22; step++) {
            adjusted = mixHex(cleanTone, targetPole, Math.max(0, 1 - step * 0.045));
            if (passesAll(adjusted)) return adjusted;
        }
        return targetPole;
    };

    // --- 5. SANITIZACION ESTRICTA DEL ESTADO DE ARMONIA ---
    const isAllowedSemanticHex = (role, hex) => {
        const list = SEMANTIC_OPTIONS[role] || [];
        const norm = normalizeHex(hex, '');
        return list.some((item) => item.hex.toUpperCase() === norm);
    };

    const buildCustomHeroSpec = (hex) => {
        const clean = normalizeHex(hex, '#0033AA');
        const lum = relativeLuminance(clean);
        const isLight = lum > 0.62;
        const inkLight = isLight ? '#080C14' : '#FFFFFF';
        const bgDark = isLight ? mixHex(clean, '#080C14', 0.84) : mixHex(clean, '#080C14', 0.86);
        const bgBlack = isLight ? mixHex(clean, '#080C14', 0.78) : mixHex(clean, '#000000', 0.78);
        const inkDark = relativeLuminance(bgDark) > 0.62 ? '#080C14' : '#FFFFFF';
        const accents = isLight
            ? [
                { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' },
                { id: 'obsidian', label: 'Noche Profunda', hex: '#080C14' },
                { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
                { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
                { id: 'violet', label: 'Violeta Tranquilidad', hex: '#8B5CF6' },
                { id: 'coral', label: 'Coral Lumen', hex: '#F43F5E' }
            ]
            : [
                { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
                { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
                { id: 'snow', label: 'Blanco Nieve', hex: '#F8FAFC' },
                { id: 'violet', label: 'Violeta Tranquilidad', hex: '#8B5CF6' },
                { id: 'amber', label: 'Ámbar Alerta', hex: '#F59E0B' },
                { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' }
            ];
        return {
            id: 'custom',
            label: `Personalizado (${clean})`,
            swatch: clean,
            bgLight: clean,
            bgDark,
            bgBlack,
            inkLight,
            inkDark,
            accents
        };
    };

    const _r30OrigResolveHeroSpec = (stateObj = currentState) => {
        if (stateObj && stateObj.heroId === 'custom' && HEX_RE.test(String(stateObj.customHeroHex || ''))) {
            return buildCustomHeroSpec(stateObj.customHeroHex);
        }
        return HERO_BASES[stateObj?.heroId] || HERO_BASES[DEFAULT_STATE.heroId];
    };
    const _R30_LIGHT_SNOW_FALLBACKS = Object.freeze([
        { id: 'rose_coral', label: 'Rosa Coral', hex: '#E11D48' },
        { id: 'indigo_vivo', label: 'Índigo Vivo', hex: '#4F46E5' },
        { id: 'emerald_deep', label: 'Verde Bosque', hex: '#059669' },
        { id: 'amber_gold', label: 'Ámbar Alerta', hex: '#D97706' },
        { id: 'obsidian_ink', label: 'Noche Profunda', hex: '#0F172A' }
    ]);
    const _r30IsLightModeNow = () => {
        let rawM = 'auto';
        try { rawM = globalThis.localStorage?.getItem(STORAGE_MODE_KEY) || 'auto'; } catch (_) {}
        return rawM === 'light' || (rawM === 'auto' && !globalThis.matchMedia?.('(prefers-color-scheme: dark)')?.matches);
    };
    const resolveHeroSpec = (stateObj) => {
        const raw = _r30OrigResolveHeroSpec(stateObj);
        if (!raw || !Array.isArray(raw.accents) || !_r30IsLightModeNow()) return raw;
        const used = new Set(raw.accents.map((a) => String(a?.hex || '').toUpperCase()));
        if (raw.swatch) used.add(String(raw.swatch).toUpperCase());
        const nextAccents = raw.accents.map((acc) => {
            if (String(acc?.hex || '').toUpperCase() !== '#F8FAFC') return acc;
            const rep = _R30_LIGHT_SNOW_FALLBACKS.find((fb) => !used.has(fb.hex.toUpperCase())) || _R30_LIGHT_SNOW_FALLBACKS[0];
            used.add(rep.hex.toUpperCase());
            return rep;
        });
        return { ...raw, accents: nextAccents };
    };

    const sanitizeHarmonyState = (raw) => {
        const src = (raw && typeof raw === 'object') ? raw : {};
        const rawHeroId = src.heroId === 'deep_violet' ? 'violet' : src.heroId;
        let heroId = DEFAULT_STATE.heroId;
        let customHeroHex = '';

        if (rawHeroId === 'custom' && HEX_RE.test(String(src.customHeroHex || ''))) {
            heroId = 'custom';
            customHeroHex = normalizeHex(src.customHeroHex, '#0033AA');
        } else if (Object.prototype.hasOwnProperty.call(HERO_BASES, rawHeroId)) {
            heroId = rawHeroId;
        }

        const heroSpec = resolveHeroSpec({ heroId, customHeroHex });

        const reqAccent = normalizeHex(src.accentHex, '');
        const validAccent = heroSpec.accents.find((a) => a.hex.toUpperCase() === reqAccent);
        const accentHex = validAccent ? validAccent.hex.toUpperCase() : heroSpec.accents[0].hex.toUpperCase();

        const canvasLight = Object.prototype.hasOwnProperty.call(CANVAS_PRESETS.light, src.canvasLight)
            ? src.canvasLight
            : DEFAULT_STATE.canvasLight;
        const canvasDark = Object.prototype.hasOwnProperty.call(CANVAS_PRESETS.dark, src.canvasDark)
            ? src.canvasDark
            : DEFAULT_STATE.canvasDark;

        const rawSem = (src.semantics && typeof src.semantics === 'object') ? src.semantics : {};
        const semantics = {
            income: isAllowedSemanticHex('income', rawSem.income) ? normalizeHex(rawSem.income) : DEFAULT_STATE.semantics.income,
            expense: isAllowedSemanticHex('expense', rawSem.expense) ? normalizeHex(rawSem.expense) : DEFAULT_STATE.semantics.expense,
            savings: isAllowedSemanticHex('savings', rawSem.savings) ? normalizeHex(rawSem.savings) : DEFAULT_STATE.semantics.savings,
            alert: isAllowedSemanticHex('alert', rawSem.alert) ? normalizeHex(rawSem.alert) : DEFAULT_STATE.semantics.alert
        };

        return { heroId, customHeroHex, accentHex, canvasLight, canvasDark, semantics };
    };

    let currentState = sanitizeHarmonyState(null);
    let activeEntityPickerTarget = null;

    const loadBootState = () => {
        try {
            const rawStr = globalThis.localStorage?.getItem(STORAGE_HARMONY_KEY);
            if (rawStr) {
                currentState = sanitizeHarmonyState(JSON.parse(rawStr));
                return;
            }
            // Migracion suave desde myFinancesTheme legado (v2.2.8)
            const legacy = String(globalThis.localStorage?.getItem(STORAGE_LEGACY_THEME_KEY) || '').trim();
            const low = legacy.toLowerCase();
            if (low === 'zafiro' || low === 'blue' || low === 'lumen') {
                currentState = sanitizeHarmonyState({ heroId: 'sapphire', accentHex: '#00C49F' });
            } else if (low === 'claridad' || low === 'cian') {
                currentState = sanitizeHarmonyState({ heroId: 'cyan', accentHex: '#0033AA' });
            } else if (low === 'tranquilidad' || low === 'violeta' || low === 'purple') {
                currentState = sanitizeHarmonyState({ heroId: 'violet', accentHex: '#00C49F' });
            } else if (low === 'forest' || low === 'green') {
                currentState = sanitizeHarmonyState({ heroId: 'forest', accentHex: '#0033AA' });
            } else if (low === 'orange') {
                currentState = sanitizeHarmonyState({ heroId: 'amber', accentHex: '#0033AA' });
            } else if (low === 'pink') {
                currentState = sanitizeHarmonyState({ heroId: 'pink', accentHex: '#00C49F' });
            } else if (low === 'rose') {
                currentState = sanitizeHarmonyState({ heroId: 'coral', accentHex: '#00C49F' });
            } else if (HEX_RE.test(legacy)) {
                currentState = sanitizeHarmonyState({ heroId: 'custom', customHeroHex: legacy });
            }
        } catch (_) {
            currentState = sanitizeHarmonyState(null);
        }
    };

    const getStoredColorMode = () => {
        try {
            const m = globalThis.localStorage?.getItem(STORAGE_MODE_KEY) || 'auto';
            return ['auto', 'light', 'dark', 'black'].includes(m) ? m : 'auto';
        } catch (_) {
            return 'auto';
        }
    };

    const getStoredDockContrast = () => {
        try {
            const d = globalThis.localStorage?.getItem(STORAGE_DOCK_KEY) || 'medium';
            return DOCK_CONTRAST_MODES.includes(d) ? d : 'medium';
        } catch (_) {
            return 'medium';
        }
    };

    const getEffectiveScreenMode = () => {
        const rawMode = getStoredColorMode();
        if (rawMode !== 'auto') return rawMode;
        return globalThis.matchMedia?.('(prefers-color-scheme: dark)')?.matches ? 'dark' : 'light';
    };

    const resolveLiveFinanceRef = () => {
        try {
            if (typeof financeData === 'object' && financeData) return financeData;
        } catch (_) {}
        return (typeof globalThis.financeData === 'object' && globalThis.financeData)
            ? globalThis.financeData
            : null;
    };

    const resolveHeroSemanticAA = (pastelHex, deepHex, bgHex, minRatio = 4.5) => {
        const cleanBg = normalizeHex(bgHex, '#0033AA');
        if (contrastRatio(pastelHex, cleanBg) >= minRatio) return pastelHex;

        if (contrastRatio('#FFFFFF', cleanBg) >= minRatio) {
            for (let step = 1; step <= 20; step++) {
                const cand = mixHex(pastelHex, '#FFFFFF', Math.max(0, 1 - step * 0.05));
                if (contrastRatio(cand, cleanBg) >= minRatio) return cand;
            }
            return '#FFFFFF';
        }

        if (contrastRatio(deepHex, cleanBg) >= minRatio) return deepHex;
        for (let step = 1; step <= 20; step++) {
            const cand = mixHex(deepHex, '#080C14', Math.max(0, 1 - step * 0.05));
            if (contrastRatio(cand, cleanBg) >= minRatio) return cand;
        }
        return contrastRatio('#080C14', cleanBg) >= minRatio ? '#080C14' : '#000000';
    };

    const applyHeroSemanticTokens = (styleTarget, bgHex, isLightHeroSurface) => {
        if (!styleTarget) return;
        const cleanBg = normalizeHex(bgHex, '#0033AA');
        const heroPos = resolveHeroSemanticAA('#6EE7B7', '#065F46', cleanBg, 4.5);
        const heroDan = resolveHeroSemanticAA('#FCA5A5', '#9F1239', cleanBg, 4.5);
        const heroWarn = resolveHeroSemanticAA('#FDE68A', '#78350F', cleanBg, 4.5);
        const useLightAlpha = isLightHeroSurface || contrastRatio('#FFFFFF', cleanBg) < 4.5;

        styleTarget.setProperty('--hero-positive', heroPos);
        styleTarget.setProperty('--hero-positive-soft', rgbaString(heroPos, useLightAlpha ? 0.13 : 0.18));
        styleTarget.setProperty('--hero-danger', heroDan);
        styleTarget.setProperty('--hero-danger-soft', rgbaString(heroDan, useLightAlpha ? 0.13 : 0.18));
        styleTarget.setProperty('--hero-warning', heroWarn);
        styleTarget.setProperty('--hero-warning-soft', rgbaString(heroWarn, useLightAlpha ? 0.14 : 0.18));
    };

    const applyDockContrastTokens = (styleTarget, ctx) => {
        if (!styleTarget || !ctx) return;
        const dockMode = getStoredDockContrast();
        const {
            effMode,
            surfaceSpec,
            heroBg,
            heroSurface,
            isLightHero,
            heroAccent,
            rawAccent,
            uiAccentFill,
            uiAccentText,
            uiAccentInk,
            softAlpha
        } = ctx;

        let dockBg = surfaceSpec.card;
        let dockSurface = 'none';
        let dockBorderW = '1px';
        let dockBorder = surfaceSpec.border;
        let dockShadow = effMode === 'light' ? '0 6px 20px rgba(15, 23, 42, 0.08)' : 'none';
        let dockMuted = surfaceSpec.muted;
        let dockPillBg = rgbaString(uiAccentFill, softAlpha);
        let dockActiveFg = uiAccentText;
        let dockFabBorder = `1px solid ${rgbaString(uiAccentInk, 0.14)}`;
        let dockFabShadow = effMode === 'light' ? '0 6px 18px rgba(15, 23, 42, 0.14)' : 'none';

        if (dockMode === 'medium') {
            dockBorderW = '1.5px';
            if (effMode === 'light') {
                dockBg = mixHex(surfaceSpec.inner, '#0F172A', 0.94);
                dockBorder = 'rgba(15, 23, 42, 0.18)';
                dockShadow = '0 12px 28px rgba(15, 23, 42, 0.16), 0 2px 6px rgba(15, 23, 42, 0.08)';
                dockMuted = ensureReadableTextTone(mixHex(surfaceSpec.muted, surfaceSpec.text, 0.55), dockBg, 4.5);
                dockPillBg = mixHex('#FFFFFF', uiAccentFill, 0.84);
                dockActiveFg = ensureReadableTextTone(uiAccentFill, dockPillBg, 4.5);
                dockFabBorder = '1.5px solid rgba(255, 255, 255, 0.86)';
                dockFabShadow = '0 10px 24px rgba(15, 23, 42, 0.22)';
            } else {
                dockBg = mixHex(surfaceSpec.inner, '#FFFFFF', 0.90);
                dockBorder = 'rgba(255, 255, 255, 0.22)';
                dockShadow = '0 12px 28px rgba(0, 0, 0, 0.56)';
                dockMuted = ensureReadableTextTone(surfaceSpec.muted, dockBg, 4.5);
                dockPillBg = mixHex(dockBg, uiAccentFill, 0.78);
                dockActiveFg = ensureReadableTextTone(uiAccentFill, dockPillBg, 4.5);
                dockFabBorder = '1.5px solid rgba(255, 255, 255, 0.24)';
                dockFabShadow = '0 10px 26px rgba(0, 0, 0, 0.56)';
            }
        } else if (dockMode === 'high') {
            dockBorderW = '1.5px';
            if (effMode === 'light') {
                dockBg = '#0F172A';
                dockSurface = 'linear-gradient(160deg, #1E293B 0%, #0F172A 100%)';
                dockBorder = 'rgba(255, 255, 255, 0.16)';
                dockShadow = '0 14px 32px rgba(15, 23, 42, 0.28), 0 3px 8px rgba(15, 23, 42, 0.14)';
                dockMuted = 'rgba(248, 250, 252, 0.76)';
                const pillSeed = relativeLuminance(rawAccent) < 0.06 ? '#F8FAFC' : rawAccent;
                dockPillBg = mixHex('#0F172A', pillSeed, 0.78);
                dockActiveFg = ensureReadableTextTone(pillSeed, dockPillBg, 4.5);
                dockFabBorder = '1.5px solid rgba(255, 255, 255, 0.88)';
                dockFabShadow = '0 12px 28px rgba(15, 23, 42, 0.28)';
            } else {
                dockBg = '#E2E8F0';
                dockSurface = 'linear-gradient(160deg, #F1F5F9 0%, #DCE4EE 100%)';
                dockBorder = 'rgba(255, 255, 255, 0.45)';
                dockShadow = '0 14px 34px rgba(0, 0, 0, 0.70)';
                dockMuted = '#334155';
                const lightSeed = relativeLuminance(rawAccent) > 0.72
                    ? (heroBg.toUpperCase() !== '#FFFFFF' ? heroBg : '#0F172A')
                    : uiAccentFill;
                dockPillBg = mixHex('#FFFFFF', lightSeed, 0.82);
                dockActiveFg = ensureReadableTextTone(lightSeed, dockPillBg, 4.5);
                dockFabBorder = '1.5px solid rgba(255, 255, 255, 0.34)';
                dockFabShadow = '0 12px 28px rgba(0, 0, 0, 0.65)';
            }
        } else if (dockMode === 'hero') {
            dockBorderW = '1.5px';
            dockBg = heroBg;
            dockSurface = heroSurface || 'none';
            dockBorder = isLightHero ? 'rgba(15, 23, 42, 0.18)' : 'rgba(255, 255, 255, 0.22)';
            dockShadow = effMode === 'light'
                ? '0 14px 32px rgba(15, 23, 42, 0.26), 0 3px 8px rgba(15, 23, 42, 0.12)'
                : '0 14px 34px rgba(0, 0, 0, 0.66)';
            dockMuted = isLightHero ? 'rgba(8, 12, 20, 0.70)' : 'rgba(248, 250, 252, 0.78)';
            const pillApproxBg = isLightHero
                ? mixHex(heroBg, '#080C14', 0.90)
                : mixHex(heroBg, '#FFFFFF', 0.82);
            dockPillBg = isLightHero ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.18)';
            dockActiveFg = ensureReadableTextTone(heroAccent, pillApproxBg, 4.5);
            dockFabBorder = isLightHero
                ? '1.5px solid rgba(15, 23, 42, 0.16)'
                : '1.5px solid rgba(255, 255, 255, 0.86)';
            dockFabShadow = effMode === 'light'
                ? '0 12px 28px rgba(15, 23, 42, 0.25)'
                : '0 12px 28px rgba(0, 0, 0, 0.64)';
        }

        styleTarget.setProperty('--dock-bg', dockBg);
        styleTarget.setProperty('--dock-surface', dockSurface);
        styleTarget.setProperty('--dock-border-w', dockBorderW);
        styleTarget.setProperty('--dock-border', dockBorder);
        styleTarget.setProperty('--dock-shadow', dockShadow);
        styleTarget.setProperty('--dock-muted', dockMuted);
        styleTarget.setProperty('--dock-pill-bg', dockPillBg);
        styleTarget.setProperty('--dock-active-fg', dockActiveFg);
        styleTarget.setProperty('--dock-fab-border', dockFabBorder);
        styleTarget.setProperty('--dock-fab-shadow', dockFabShadow);
    };

    let _harmonyVaultFlushTimer = null;
    let _harmonyVaultFlushPending = false;
    const flushHarmonyVaultNow = () => {
        if (!_harmonyVaultFlushPending) return;
        _harmonyVaultFlushPending = false;
        if (_harmonyVaultFlushTimer) {
            clearTimeout(_harmonyVaultFlushTimer);
            _harmonyVaultFlushTimer = null;
        }
        const fd = resolveLiveFinanceRef();
        if (!globalThis.LumenSecurity?.isVaultLocked?.() && fd && typeof fd === 'object') {
            try { globalThis.localStorage?.setItem('myFinances', JSON.stringify(fd)); } catch (_) {}
        }
    };
    const scheduleHarmonyVaultFlush = () => {
        _harmonyVaultFlushPending = true;
        if (_harmonyVaultFlushTimer) clearTimeout(_harmonyVaultFlushTimer);
        _harmonyVaultFlushTimer = setTimeout(flushHarmonyVaultNow, 350);
    };
    if (typeof globalThis.addEventListener === 'function') {
        globalThis.addEventListener('pagehide', flushHarmonyVaultNow);
        globalThis.document?.addEventListener?.('visibilitychange', () => {
            if (globalThis.document.visibilityState === 'hidden') flushHarmonyVaultNow();
        });
    }

    let _themeDashDirty = false;
    let _themeDashTimer = null;
    let _themeModalCloseObsBound = false;
    const runThemeDashboardSyncNow = () => {
        if (!_themeDashDirty) return;
        _themeDashDirty = false;
        if (_themeDashTimer) { clearTimeout(_themeDashTimer); _themeDashTimer = null; }
        const _nowSync = Date.now();
        if (_nowSync - (globalThis._lumenLastThemeDashSyncAt || 0) < 150) return;
        if (typeof globalThis.updateDashboard === 'function' && !globalThis.LumenSecurity?.isVaultLocked?.()) {
            globalThis._lumenLastThemeDashSyncAt = _nowSync;
            try { globalThis.updateDashboard(); } catch (_) {}
        }
    };
    const scheduleThemeDashboardSync = () => {
        _themeDashDirty = true;
        const profModal = globalThis.document?.getElementById?.('profile-modal');
        if (profModal && !profModal.classList.contains('hidden')) {
            if (!_themeModalCloseObsBound && typeof MutationObserver === 'function') {
                _themeModalCloseObsBound = true;
                new MutationObserver(() => {
                    if (profModal.classList.contains('hidden') && _themeDashDirty) {
                        requestAnimationFrame(runThemeDashboardSyncNow);
                    }
                }).observe(profModal, { attributes: true, attributeFilter: ['class'] });
            }
            return;
        }
        if (_themeDashTimer) clearTimeout(_themeDashTimer);
        _themeDashTimer = setTimeout(runThemeDashboardSyncNow, 260);
    };

    const persistHarmonyState = (syncVault = true) => {
        try {
            globalThis.localStorage?.setItem(STORAGE_HARMONY_KEY, JSON.stringify(currentState));
            globalThis.localStorage?.setItem(STORAGE_LEGACY_THEME_KEY, currentState.accentHex);
        } catch (_) {}

        const fd = resolveLiveFinanceRef();
        if (
            syncVault &&
            !globalThis.LumenSecurity?.isVaultLocked?.() &&
            fd &&
            typeof fd === 'object'
        ) {
            try {
                if (!fd.preferences || typeof fd.preferences !== 'object') {
                    fd.preferences = {};
                }
                fd.preferences.harmonyTheme = {
                    ...currentState,
                    dockContrast: getStoredDockContrast(),
                    semantics: { ...currentState.semantics }
                };
                scheduleHarmonyVaultFlush();
            } catch (_) {}
        }
    };

    // --- 6. APLICACION ATOMICA DE VARIABLES CSS EN :ROOT (0 DEGRADADOS) ---
    const syncSystemStatusBarColor = () => {
        if (typeof document === 'undefined') return;
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (!metaTheme) return;
        const eff = getEffectiveScreenMode();
        const surface = eff === 'black'
            ? CANVAS_PRESETS.black.amoled.bg
            : (eff === 'dark'
                ? (CANVAS_PRESETS.dark[currentState.canvasDark] || CANVAS_PRESETS.dark.slate_night).bg
                : (CANVAS_PRESETS.light[currentState.canvasLight] || CANVAS_PRESETS.light.pearl).bg);
        metaTheme.setAttribute('content', surface);
    };

    const applyTokensToRoot = () => {
        const _r30DocRoot = typeof document !== 'undefined' ? document.documentElement : null;
        if (_r30DocRoot) {
            _r30DocRoot.classList.add('lumen-theme-switching');
            clearTimeout(globalThis._r30ThemeSwitchTimer);
            globalThis._r30ThemeSwitchTimer = setTimeout(() => _r30DocRoot.classList.remove('lumen-theme-switching'), 48);
        }
        if (typeof document === 'undefined' || !document.documentElement) return;
        const root = document.documentElement;
        const rawMode = getStoredColorMode();
        const effMode = getEffectiveScreenMode();

        if (rawMode === 'auto') root.removeAttribute('data-color-mode');
        else root.setAttribute('data-color-mode', rawMode);

        root.setAttribute('data-hero-base', currentState.heroId);

        const surfaceSpec = effMode === 'black'
            ? CANVAS_PRESETS.black.amoled
            : (effMode === 'dark'
                ? (CANVAS_PRESETS.dark[currentState.canvasDark] || CANVAS_PRESETS.dark.slate_night)
                : (CANVAS_PRESETS.light[currentState.canvasLight] || CANVAS_PRESETS.light.pearl));

        const heroSpec = resolveHeroSpec(currentState);
        const heroBg = effMode === 'black' ? heroSpec.bgBlack : (effMode === 'dark' ? heroSpec.bgDark : heroSpec.bgLight);
        const heroInk = effMode === 'light' ? heroSpec.inkLight : heroSpec.inkDark;
        const isLightHero = relativeLuminance(heroInk) < 0.25;

        // Soporte Modo Viaje activo sin romper armonia
        const liveFd = resolveLiveFinanceRef();
        const trip = (liveFd && typeof liveFd.tripMode === 'object') ? liveFd.tripMode : null;
        const rawTripHex = (trip?.active && liveFd?.preferences?.tripTheme)
            ? normalizeHex(liveFd.preferences.tripTheme, currentState.accentHex)
            : null;
        const rawAccent = rawTripHex || currentState.accentHex;

        // Si en modo Claro el acento elegido para el Hero es blanco/plata neutro, usar la identidad sólida del Hero en la UI
        const rawRgb = hexToRgb(rawAccent);
        const isPaleNeutralOnLight = (
            effMode === 'light' &&
            !rawTripHex &&
            relativeLuminance(rawAccent) > 0.45 &&
            (Math.max(rawRgb.r, rawRgb.g, rawRgb.b) - Math.min(rawRgb.r, rawRgb.g, rawRgb.b)) < 34
        );
        const uiAccentSeed = isPaleNeutralOnLight
            ? (heroSpec.swatch !== '#FFFFFF' ? heroSpec.swatch : '#0033AA')
            : rawAccent;

        const softAlpha = effMode === 'light' ? 0.11 : 0.18;
        const alertAlpha = effMode === 'light' ? 0.13 : 0.20;
        const textMinRatio = 4.5;

        // Conservar fiel el color sólido oficial en botones/controles y garantizar legibilidad en texto
        const uiAccentFill = normalizeHex(uiAccentSeed, '#00C49F');
        const uiAccentText = ensureSurfaceAndPillTone(uiAccentFill, surfaceSpec.card, surfaceSpec.inner, softAlpha, textMinRatio, uiAccentFill);
        const maxHeroContrast = contrastRatio(heroInk, heroBg);
        const heroAccentMinRatio = Math.min(4.5, Math.max(3.15, Number((maxHeroContrast * 0.82).toFixed(2))));
        const heroAccent = ensureReadableTextTone(rawAccent, heroBg, heroAccentMinRatio);
        const uiAccentInk = getAccessibleInk(uiAccentFill);

        const incSeed = resolveSemanticDisplayHex('income', currentState.semantics.income, heroSpec.swatch, '#00C49F');
        const expSeed = resolveSemanticDisplayHex('expense', currentState.semantics.expense, heroSpec.swatch, '#475569');
        const savSeed = resolveSemanticDisplayHex('savings', currentState.semantics.savings, heroSpec.swatch, '#8B5CF6');
        const altSeed = resolveSemanticDisplayHex('alert', currentState.semantics.alert, heroSpec.swatch, '#F59E0B');
        const dangerSeed = effMode === 'light' ? '#F43F5E' : '#FB7185';

        const incText = ensureSurfaceAndPillTone(incSeed, surfaceSpec.card, surfaceSpec.inner, softAlpha, textMinRatio, incSeed);
        const expText = ensureSurfaceAndPillTone(expSeed, surfaceSpec.card, surfaceSpec.inner, softAlpha, textMinRatio, expSeed);
        const savText = ensureSurfaceAndPillTone(savSeed, surfaceSpec.card, surfaceSpec.inner, softAlpha, textMinRatio, savSeed);
        const altText = ensureSurfaceAndPillTone(altSeed, surfaceSpec.card, surfaceSpec.inner, alertAlpha, textMinRatio, altSeed);
        const dangerHex = ensureSurfaceAndPillTone(dangerSeed, surfaceSpec.card, surfaceSpec.inner, softAlpha, textMinRatio, dangerSeed);

        const st = root.style;

        // Nivel 1A: Superficies globales (nuevas + retrocompatibles)
        st.setProperty('--bg-canvas', surfaceSpec.bg);
        st.setProperty('--surface-card', surfaceSpec.card);
        st.setProperty('--surface-subtle', surfaceSpec.inner);
        st.setProperty('--bg-base', surfaceSpec.bg);
        st.setProperty('--card-bg', surfaceSpec.card);
        st.setProperty('--card-inner-bg', surfaceSpec.inner);
        st.setProperty('--modal-bg', surfaceSpec.modal);
        st.setProperty('--text-main', surfaceSpec.text);
        st.setProperty('--text-muted', surfaceSpec.muted);
        st.setProperty('--border-color', surfaceSpec.border);
        st.setProperty('--card-border', surfaceSpec.border);
        st.setProperty('--hover-bg', surfaceSpec.hover);

        // Nivel 1B: Bloque Principal (Hero) con degradado tonal monocromático visible y sutil
        const heroLum = relativeLuminance(heroBg);
        let heroSurface = heroBg;
        if (heroBg.toUpperCase() === '#FFFFFF') {
            heroSurface = 'linear-gradient(160deg, #FFFFFF 0%, #E9EFF7 100%)';
        } else if (heroLum < 0.03) {
            const topDark = mixHex(heroBg, '#000000', 0.82);
            const botLift = mixHex(heroBg, '#FFFFFF', 0.84);
            heroSurface = `linear-gradient(160deg, ${topDark} 0%, ${heroBg} 48%, ${botLift} 100%)`;
        } else if (isLightHero) {
            const topDeep = mixHex(heroBg, '#080C14', 0.88);
            const botBright = mixHex(heroBg, '#FFFFFF', 0.80);
            heroSurface = `linear-gradient(160deg, ${topDeep} 0%, ${heroBg} 52%, ${botBright} 100%)`;
        } else if (heroLum < 0.14) {
            const topDeep = mixHex(heroBg, '#040914', 0.64);
            const botBright = mixHex(heroBg, '#FFFFFF', 0.84);
            heroSurface = `linear-gradient(160deg, ${topDeep} 0%, ${heroBg} 54%, ${botBright} 100%)`;
        } else {
            const topDeep = mixHex(heroBg, '#080C14', 0.66);
            heroSurface = `linear-gradient(160deg, ${topDeep} 0%, ${heroBg} 100%)`;
        }

        st.setProperty('--hero-bg', heroBg);
        st.setProperty('--hero-surface', heroSurface);
        st.setProperty('--hero-ink', heroInk);
        st.setProperty('--hero-muted', isLightHero ? 'rgba(8, 12, 20, 0.66)' : 'rgba(248, 250, 252, 0.72)');
        st.setProperty('--hero-divider', isLightHero ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.10)');
        st.setProperty('--hero-pill-bg', isLightHero ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.08)');
        const heroAlert = isLightHero
            ? ensureReadableTextTone(altSeed, heroBg, 4.5)
            : (contrastRatio(altSeed, heroBg) >= 3.2 ? altSeed : heroInk);
        st.setProperty('--hero-accent', heroAccent);
        st.setProperty('--hero-alert', heroAlert);
        st.setProperty('--hero-border', isLightHero ? surfaceSpec.border : 'rgba(255, 255, 255, 0.08)');
        applyHeroSemanticTokens(st, heroBg, isLightHero);

        // Acento UI y botones (100% sólido fiel al Brand Book, cero degradados)
        st.setProperty('--accent', uiAccentFill);
        st.setProperty('--accent-text', uiAccentText);
        st.setProperty('--accent-ink', uiAccentInk);
        st.setProperty('--accent-soft', rgbaString(uiAccentFill, softAlpha));
        st.setProperty('--accent-medium', rgbaString(uiAccentFill, effMode === 'light' ? 0.18 : 0.24));
        st.setProperty('--accent-border', rgbaString(uiAccentFill, effMode === 'light' ? 0.30 : 0.42));
        st.setProperty('--chart', uiAccentFill);
        st.setProperty('--theme-gradient', uiAccentFill);
        st.setProperty('--theme-shadow', 'transparent');
        applyDockContrastTokens(st, {
            effMode,
            surfaceSpec,
            heroBg,
            heroSurface,
            isLightHero,
            heroAccent,
            rawAccent,
            uiAccentFill,
            uiAccentText,
            uiAccentInk,
            softAlpha
        });

        // Nivel 2: Semántica Financiera + mapeo limpio a variables legadas
        st.setProperty('--sem-income', incText);
        st.setProperty('--sem-income-soft', rgbaString(incSeed, softAlpha));
        st.setProperty('--sem-expense', expText);
        st.setProperty('--sem-expense-soft', rgbaString(expSeed, softAlpha));
        st.setProperty('--sem-savings', savText);
        st.setProperty('--sem-savings-soft', rgbaString(savSeed, softAlpha));
        st.setProperty('--sem-alert', altText);
        st.setProperty('--sem-alert-soft', rgbaString(altSeed, alertAlpha));
        st.setProperty('--sem-danger', dangerHex);
        st.setProperty('--sem-danger-soft', rgbaString(dangerSeed, softAlpha));

        st.setProperty('--positive', incText);
        st.setProperty('--positive-bg', rgbaString(incSeed, softAlpha));
        st.setProperty('--negative', dangerHex);
        st.setProperty('--negative-bg', rgbaString(dangerSeed, softAlpha));
        st.setProperty('--warning', altText);

        // Variables limpias de Splash Screen solido
        st.setProperty('--sp-bg', surfaceSpec.bg);
        st.setProperty('--sp-bg-solid', surfaceSpec.bg);
        st.setProperty('--sp-tile-bg', surfaceSpec.card);
        st.setProperty('--sp-tile-border', surfaceSpec.border);
        st.setProperty('--sp-tile-shadow', 'none');
        st.setProperty('--sp-word', surfaceSpec.text);
        st.setProperty('--sp-foot', surfaceSpec.muted);
        st.setProperty('--sp-dot', incText);
        st.setProperty('--sp-stroke', incText);

        syncSystemStatusBarColor();
    };

    // --- 7. RESOLUCION Y GUARDADO DE COLOR MATE POR ENTIDAD (NIVEL 3) ---
    const hashStringIndex = (str) => {
        const s = String(str || 'lumen');
        let h = 0;
        for (let i = 0; i < s.length; i++) {
            h = ((h << 5) - h + s.charCodeAt(i)) | 0;
        }
        return Math.abs(h) % MATE_PALETTE.length;
    };

    const getLiveFinanceData = () => {
        try {
            if (typeof financeData === 'object' && financeData) return financeData;
        } catch (_) {}
        return (typeof globalThis.financeData === 'object' && globalThis.financeData)
            ? globalThis.financeData
            : null;
    };

    const refreshEntityColorViews = () => {
        try {
            const bals = (typeof currentBalances === 'object' && currentBalances) ? currentBalances : null;
            if (typeof updateDashboard === 'function') scheduleThemeDashboardSync();
            if (bals && typeof renderAccountsBreakdown === 'function' && !document.getElementById('accounts-modal')?.classList.contains('hidden')) {
                renderAccountsBreakdown(bals);
            }
            if (bals && typeof renderCardsBreakdown === 'function' && !document.getElementById('cards-modal')?.classList.contains('hidden')) {
                renderCardsBreakdown(bals);
            }
            if (bals && typeof renderDebtsBreakdown === 'function' && !document.getElementById('debts-modal')?.classList.contains('hidden')) {
                const fd = getLiveFinanceData();
                const totalLoansDebt = (fd?.customAccounts || []).reduce((sum, a) => {
                    const b = (a && a.category === 'debt') ? (Number(bals[a.id]) || 0) : 0;
                    return b > 0 ? sum + b : sum;
                }, 0);
                renderDebtsBreakdown(bals, Math.round(totalLoansDebt * 100) / 100);
            }
            if (typeof renderReceivablesBreakdown === 'function' && !document.getElementById('receivables-modal')?.classList.contains('hidden')) {
                renderReceivablesBreakdown();
            }
            if (typeof renderPocketsView === 'function' && !document.getElementById('pockets-modal')?.classList.contains('hidden')) {
                renderPocketsView();
            }
            if (typeof renderBudgetView === 'function' && !document.getElementById('budget-page-view')?.classList.contains('hidden')) {
                renderBudgetView();
            }
            if (typeof renderExpensesBreakdown === 'function' && !document.getElementById('expenses-modal')?.classList.contains('hidden')) {
                const refMId = (typeof getMonthId === 'function' && typeof viewDate !== 'undefined') ? getMonthId(viewDate) : '';
                if (refMId) renderExpensesBreakdown(refMId);
            }
            if (typeof renderSubscriptionsView === 'function' && !document.getElementById('subscriptions-modal')?.classList.contains('hidden')) {
                renderSubscriptionsView();
            }
            if (typeof renderAllAnalyticsCharts === 'function' && !document.getElementById('analytics-modal')?.classList.contains('hidden')) {
                renderAllAnalyticsCharts();
            }
            if (typeof renderAnnualControlTable === 'function' && !document.getElementById('annual-control-modal')?.classList.contains('hidden')) {
                renderAnnualControlTable();
            }
        } catch (_) {}
    };

    const resolveEntityTokens = (hexOrEntity, fallbackKey = '') => {
        const effMode = getEffectiveScreenMode();
        const surfaceSpec = effMode === 'black'
            ? CANVAS_PRESETS.black.amoled
            : (effMode === 'dark'
                ? (CANVAS_PRESETS.dark[currentState.canvasDark] || CANVAS_PRESETS.dark.slate_night)
                : (CANVAS_PRESETS.light[currentState.canvasLight] || CANVAS_PRESETS.light.pearl));

        let chosenHex = '';
        if (typeof hexOrEntity === 'string' && HEX_RE.test(hexOrEntity.trim())) {
            chosenHex = hexOrEntity.trim().toUpperCase();
        } else if (hexOrEntity && typeof hexOrEntity === 'object' && HEX_RE.test(String(hexOrEntity.customColor || ''))) {
            chosenHex = String(hexOrEntity.customColor).toUpperCase();
        } else {
            const key = fallbackKey || (hexOrEntity && (hexOrEntity.id || hexOrEntity.name)) || 'item';
            chosenHex = MATE_PALETTE[hashStringIndex(key)].hex;
        }

        const rawStyle = (hexOrEntity && typeof hexOrEntity === 'object') ? String(hexOrEntity.cardStyle || '') : '';
        const defaultStyle = (hexOrEntity && typeof hexOrEntity === 'object' && hexOrEntity.category === 'credit_card') ? 'solid' : 'outline';
        const cardStyle = ['solid', 'soft', 'outline'].includes(rawStyle) ? rawStyle : defaultStyle;

        const entitySoftAlpha = effMode === 'light' ? 0.13 : 0.20;
        const readableFg = ensureSurfaceAndPillTone(
            chosenHex,
            surfaceSpec.card,
            surfaceSpec.inner,
            entitySoftAlpha,
            4.65,
            chosenHex
        );

        return {
            solid: chosenHex,
            inkOnSolid: getAccessibleInk(chosenHex),
            fgOnCard: readableFg,
            softBg: rgbaString(chosenHex, entitySoftAlpha),
            softBorder: rgbaString(chosenHex, effMode === 'light' ? 0.26 : 0.36),
            cardStyle
        };
    };

    const setEntityMateColor = (entityType, entityId, mateHex) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return false;
        const fd = getLiveFinanceData();
        if (!fd) return false;

        const isReset = String(mateHex || '').trim() === '__RESET__';
        const normalized = isReset ? '' : normalizeHex(mateHex, '');
        if (!isReset && !normalized) return false;
        const targetId = String(entityId || '').trim();
        if (!targetId) return false;

        const applyToTarget = (obj) => {
            if (!obj) return false;
            if (isReset) {
                delete obj.customColor;
                delete obj.cardStyle;
            } else {
                obj.customColor = normalized;
            }
            return true;
        };

        let changed = false;
        if (entityType === 'account') {
            const acc = (fd.customAccounts || []).find((a) => a && String(a.id) === targetId);
            changed = applyToTarget(acc);
        } else if (entityType === 'pocket') {
            const pk = (fd.pockets || []).find((p) => p && String(p.id) === targetId);
            changed = applyToTarget(pk);
        } else if (entityType === 'category') {
            const allCats = [
                ...(fd.categories?.expense || []),
                ...(fd.categories?.income || [])
            ];
            const cat = allCats.find((c) => c && String(c.name) === targetId);
            changed = applyToTarget(cat);
        }

        if (changed) {
            try {
                globalThis.localStorage?.setItem('myFinances', JSON.stringify(fd));
            } catch (_) {}
            notifyThemeSubscribers();
            refreshEntityColorViews();
        }
        return changed;
    };

    // --- 8. SUSCRIPTORES Y RETROCOMPATIBILIDAD CON APP.JS / MODULES.JS ---
    let _themeNotifyRaf = 0;
    let _themeEventTimer = null;
    const notifyThemeSubscribers = () => {
        if (!_themeNotifyRaf) {
            const runVisualSync = () => {
                _themeNotifyRaf = 0;
                if (typeof globalThis.LumenUI?.syncThemeStudioUI === 'function') {
                    try { globalThis.LumenUI.syncThemeStudioUI(); } catch (_) {}
                }
                if (typeof globalThis.applyNavBarUI === 'function') {
                    try { globalThis.applyNavBarUI(); } catch (_) {}
                }
            };
            if (typeof globalThis.requestAnimationFrame === 'function') {
                _themeNotifyRaf = globalThis.requestAnimationFrame(runVisualSync);
            } else {
                runVisualSync();
            }
        }
        if (_themeEventTimer) clearTimeout(_themeEventTimer);
        _themeEventTimer = setTimeout(() => {
            _themeEventTimer = null;
            if (typeof globalThis.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
                try {
                    globalThis.dispatchEvent(new CustomEvent('lumen:theme-updated', { detail: getPublicState() }));
                } catch (_) {}
            }
        }, 180);
    };

    const setColorMode = (mode) => {
        const cleanMode = ['auto', 'light', 'dark', 'black'].includes(mode) ? mode : 'auto';
        try { globalThis.localStorage?.setItem(STORAGE_MODE_KEY, cleanMode); } catch (_) {}
        const isEffectiveLight = cleanMode === 'light' || (cleanMode === 'auto' && !globalThis.matchMedia?.('(prefers-color-scheme: dark)')?.matches);
        if (isEffectiveLight && String(currentState?.accentHex || '').toUpperCase() === '#F8FAFC') {
            const hSpec = resolveHeroSpec(currentState);
            const safeAcc = (hSpec?.accents || []).find((a) => String(a?.hex || '').toUpperCase() !== '#F8FAFC');
            currentState = sanitizeHarmonyState({ ...currentState, accentHex: safeAcc?.hex || '#00C49F' });
            persistHarmonyState(true);
        }
        applyTokensToRoot();
        if (typeof document !== 'undefined') {
            document.querySelectorAll('#theme-mode-segmented .segmented-btn').forEach((btn) => {
                btn.classList.toggle('active', btn.getAttribute('data-mode') === cleanMode);
            });
        }
        notifyThemeSubscribers();
    };

    const hexToHslMeta = (hex) => {
        const rgb = hexToRgb(normalizeHex(hex, '#0033AA')) || { r: 0, g: 51, b: 170 };
        const r = rgb.r / 255;
        const g = rgb.g / 255;
        const b = rgb.b / 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const c = max - min;
        const l = (max + min) / 2;
        if (c === 0) return { h: 0, s: 0, l, c: 0 };
        const s = l > 0.5 ? c / (2 - max - min) : c / (max + min);
        let h = 0;
        if (max === r) h = ((g - b) / c + (g < b ? 6 : 0)) * 60;
        else if (max === g) h = ((b - r) / c + 2) * 60;
        else h = ((r - g) / c + 4) * 60;
        return { h, s, l, c };
    };

    const hslToHex = (h, s, l) => {
        const hue = ((Number(h) % 360) + 360) % 360;
        const sat = Math.max(0, Math.min(1, Number(s) || 0));
        const lig = Math.max(0, Math.min(1, Number(l) || 0));
        const c = (1 - Math.abs(2 * lig - 1)) * sat;
        const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
        const m = lig - c / 2;
        let r1 = 0, g1 = 0, b1 = 0;
        if (hue < 60) { r1 = c; g1 = x; }
        else if (hue < 120) { r1 = x; g1 = c; }
        else if (hue < 180) { g1 = c; b1 = x; }
        else if (hue < 240) { g1 = x; b1 = c; }
        else if (hue < 300) { r1 = x; b1 = c; }
        else { r1 = c; b1 = x; }
        const toByte = (v) => Math.max(0, Math.min(255, Math.round((v + m) * 255))).toString(16).padStart(2, '0');
        return `#${toByte(r1)}${toByte(g1)}${toByte(b1)}`.toUpperCase();
    };

    const circularHueDistance = (hA, hB) => {
        const diff = Math.abs(Number(hA) - Number(hB)) % 360;
        return diff > 180 ? 360 - diff : diff;
    };

    const isChromaticHsl = (m) => Boolean(m && m.c >= 0.22 && m.l >= 0.10 && m.l <= 0.92);

    const doesSemanticClashWithHero = (opt, heroHex) => {
        const cleanOpt = normalizeHex(typeof opt === 'string' ? opt : opt?.hex, '');
        const cleanHero = normalizeHex(heroHex, '#0033AA');
        if (!cleanOpt) return false;
        if (typeof opt === 'object' && opt?.neutral) return false;
        if (cleanOpt === cleanHero) return true;
        const optM = hexToHslMeta(cleanOpt);
        const heroM = hexToHslMeta(cleanHero);
        if (isChromaticHsl(optM) && isChromaticHsl(heroM)) {
            return circularHueDistance(optM.h, heroM.h) < 25;
        }
        return false;
    };

    const doSemanticsCollide = (hexA, hexB) => {
        const a = normalizeHex(hexA, '');
        const b = normalizeHex(hexB, '');
        if (!a || !b) return false;
        if (a === b) return true;
        const mA = hexToHslMeta(a);
        const mB = hexToHslMeta(b);
        if (isChromaticHsl(mA) && isChromaticHsl(mB)) {
            return circularHueDistance(mA.h, mB.h) < 18;
        }
        return false;
    };

    const adaptSemanticHexToHero = (opt, heroHex) => {
        const baseHex = normalizeHex(opt?.hex, '#475569');
        const cleanHero = normalizeHex(heroHex, '#0033AA');
        const heroM = hexToHslMeta(cleanHero);
        if (!isChromaticHsl(heroM)) return baseHex;

        const optM = hexToHslMeta(baseHex);
        const isNeutral = Boolean(opt?.neutral) || !isChromaticHsl(optM);
        if (isNeutral) {
            return mixHex(baseHex, cleanHero, 0.87);
        }

        const dist = circularHueDistance(optM.h, heroM.h);
        if (dist < 26) {
            let diff = ((optM.h - heroM.h + 540) % 360) - 180;
            if (Math.abs(diff) < 1) diff = 1;
            return hslToHex(heroM.h + (diff >= 0 ? 30 : -30), optM.s, optM.l);
        }
        if (dist <= 125) {
            return mixHex(baseHex, cleanHero, 0.94);
        }
        const satBridge = optM.s * 0.94 + Math.min(0.88, heroM.s) * 0.06;
        return hslToHex(optM.h, satBridge, optM.l);
    };

    const buildHarmonizedRoleOptions = (role, heroHex) => {
        const cleanHero = normalizeHex(heroHex, '#0033AA');
        const heroM = hexToHslMeta(cleanHero);
        const heroChromatic = isChromaticHsl(heroM);
        const pool = SEMANTIC_OPTIONS[role] || [];

        const scored = pool.map((opt, idx) => {
            const canonHex = normalizeHex(opt.hex);
            const optM = hexToHslMeta(canonHex);
            const isNeutral = Boolean(opt.neutral) || !isChromaticHsl(optM);
            const dist = circularHueDistance(optM.h, heroM.h);
            const clash = doesSemanticClashWithHero(opt, cleanHero);
            let score = -idx * 10;
            if (clash) {
                score -= (1000 - dist * 4);
            } else if (heroChromatic && !isNeutral) {
                score += Math.min(dist, 140) * 0.08;
            } else if (isNeutral) {
                score += 12;
            }
            return { opt, idx, canonHex, score };
        });

        scored.sort((a, b) => b.score - a.score);
        const topSix = scored.slice(0, 6).sort((a, b) => a.idx - b.idx);

        return topSix.map(({ opt, canonHex }) => ({
            id: opt.id,
            label: opt.label,
            canonicalHex: canonHex,
            hex: adaptSemanticHexToHero(opt, cleanHero)
        }));
    };

    const _r30OrigBuildAllHarmonizedPalettes = (heroHex) => ({
        income: buildHarmonizedRoleOptions('income', heroHex),
        expense: buildHarmonizedRoleOptions('expense', heroHex),
        savings: buildHarmonizedRoleOptions('savings', heroHex),
        alert: buildHarmonizedRoleOptions('alert', heroHex)
    });
    const _r30HarmonizedCache = new Map();
    const buildAllHarmonizedPalettes = (heroHex) => {
        const key = String(heroHex || '').toUpperCase();
        if (_r30HarmonizedCache.has(key)) return _r30HarmonizedCache.get(key);
        const res = _r30OrigBuildAllHarmonizedPalettes(heroHex);
        if (_r30HarmonizedCache.size > 24) _r30HarmonizedCache.clear();
        _r30HarmonizedCache.set(key, res);
        return res;
    };

    const resolveSemanticDisplayHex = (role, storedCanonicalHex, heroHex, fallbackHex) => {
        const cleanStored = normalizeHex(storedCanonicalHex, fallbackHex);
        const activeSix = buildHarmonizedRoleOptions(role, heroHex);
        const found = activeSix.find((o) => o.canonicalHex === cleanStored);
        if (found) return found.hex;
        const rawOpt = (SEMANTIC_OPTIONS[role] || []).find((o) => normalizeHex(o.hex) === cleanStored);
        return rawOpt ? adaptSemanticHexToHero(rawOpt, heroHex) : cleanStored;
    };

    const computeRecommendedSemantics = (heroHex) => {
        const cleanHero = normalizeHex(heroHex, '#0033AA');
        const palettes = buildAllHarmonizedPalettes(cleanHero);
        const picked = {};
        const usedCanonical = [];
        const evalOrder = ['alert', 'income', 'savings', 'expense'];

        evalOrder.forEach((role) => {
            const opts = palettes[role] || [];
            let bestHex = opts[0]?.canonicalHex || normalizeHex(SEMANTIC_OPTIONS[role]?.[0]?.hex);
            let bestScore = -Infinity;

            opts.forEach((opt, idx) => {
                const candCanon = opt.canonicalHex;
                const rawRef = (SEMANTIC_OPTIONS[role] || []).find((x) => normalizeHex(x.hex) === candCanon);
                let score = -idx * 12;
                if (role === 'expense' && rawRef?.neutral) score += 24;
                if (usedCanonical.some((u) => u === candCanon)) score -= 900;
                else if (usedCanonical.some((u) => doSemanticsCollide(candCanon, u))) score -= 420;

                if (score > bestScore) {
                    bestScore = score;
                    bestHex = candCanon;
                }
            });

            picked[role] = bestHex;
            usedCanonical.push(bestHex);
        });

        return {
            income: picked.income,
            expense: picked.expense,
            savings: picked.savings,
            alert: picked.alert
        };
    };

    const ensureCurrentSemanticsHarmonized = () => {
        const heroSpec = resolveHeroSpec(currentState);
        const palettes = buildAllHarmonizedPalettes(heroSpec.swatch);
        const rec = computeRecommendedSemantics(heroSpec.swatch);
        const nextSem = { ...currentState.semantics };

        ['income', 'expense', 'savings', 'alert'].forEach((role) => {
            const cur = normalizeHex(nextSem[role], '');
            const inActiveSix = (palettes[role] || []).some((o) => o.canonicalHex === cur);
            if (!inActiveSix) {
                nextSem[role] = rec[role];
            }
        });

        currentState = sanitizeHarmonyState({ ...currentState, semantics: nextSem });
    };

    const setHeroPaletteBase = (heroIdOrHex) => {
        const raw = String(heroIdOrHex || '').trim();
        const prevHeroSpec = resolveHeroSpec(currentState);
        const prevRec = computeRecommendedSemantics(prevHeroSpec.swatch);

        let nextBaseState = null;
        if (Object.prototype.hasOwnProperty.call(HERO_BASES, raw)) {
            nextBaseState = sanitizeHarmonyState({ ...currentState, heroId: raw, customHeroHex: '' });
        } else if (HEX_RE.test(raw)) {
            const normHex = normalizeHex(raw, '#0033AA');
            const matched = Object.values(HERO_BASES).find((hb) => hb.swatch.toUpperCase() === normHex);
            nextBaseState = matched
                ? sanitizeHarmonyState({ ...currentState, heroId: matched.id, customHeroHex: '' })
                : sanitizeHarmonyState({ ...currentState, heroId: 'custom', customHeroHex: normHex });
        } else {
            return false;
        }

        const nextHeroSpec = resolveHeroSpec(nextBaseState);
        const nextPalettes = buildAllHarmonizedPalettes(nextHeroSpec.swatch);
        const nextRec = computeRecommendedSemantics(nextHeroSpec.swatch);
        const nextSem = {};

        ['income', 'expense', 'savings', 'alert'].forEach((role) => {
            const curHex = normalizeHex(currentState.semantics?.[role]);
            const wasAuto = curHex === prevRec[role];
            const stillAvailable = (nextPalettes[role] || []).some((o) => o.canonicalHex === curHex);
            nextSem[role] = (!wasAuto && stillAvailable) ? curHex : nextRec[role];
        });

        currentState = sanitizeHarmonyState({
            ...nextBaseState,
            semantics: nextSem
        });
        applyTokensToRoot();
        persistHarmonyState(true);
        if (typeof globalThis.updateDashboard === 'function' && !globalThis.LumenSecurity?.isVaultLocked?.()) {
            try { scheduleThemeDashboardSync(); } catch (_) {}
        }
        notifyThemeSubscribers();
        return true;
    };

    const setHarmonyAccent = (accentHex) => {
        currentState = sanitizeHarmonyState({ ...currentState, accentHex });
        applyTokensToRoot();
        persistHarmonyState(true);
        notifyThemeSubscribers();
        return true;
    };

    const setCanvasPreset = (modeGroup, presetId) => {
        if (modeGroup === 'light' && Object.prototype.hasOwnProperty.call(CANVAS_PRESETS.light, presetId)) {
            currentState = sanitizeHarmonyState({ ...currentState, canvasLight: presetId });
        } else if (modeGroup === 'dark' && Object.prototype.hasOwnProperty.call(CANVAS_PRESETS.dark, presetId)) {
            currentState = sanitizeHarmonyState({ ...currentState, canvasDark: presetId });
        } else {
            return false;
        }
        applyTokensToRoot();
        persistHarmonyState(true);
        notifyThemeSubscribers();
        return true;
    };

    const setSemanticColor = (role, hex) => {
        if (!Object.prototype.hasOwnProperty.call(SEMANTIC_OPTIONS, role)) return false;
        const norminput = normalizeHex(hex, '');
        const heroSpec = resolveHeroSpec(currentState);
        const roleOpts = buildHarmonizedRoleOptions(role, heroSpec.swatch);
        const matchedDisplay = roleOpts.find((o) => o.hex === norminput || o.canonicalHex === norminput);
        const targetCanonical = matchedDisplay ? matchedDisplay.canonicalHex : norminput;
        if (!isAllowedSemanticHex(role, targetCanonical)) return false;

        currentState = sanitizeHarmonyState({
            ...currentState,
            semantics: { ...currentState.semantics, [role]: targetCanonical }
        });
        applyTokensToRoot();
        persistHarmonyState(true);
        if (typeof globalThis.updateDashboard === 'function' && !globalThis.LumenSecurity?.isVaultLocked?.()) {
            try { scheduleThemeDashboardSync(); } catch (_) {}
        }
        notifyThemeSubscribers();
        return true;
    };

    const harmonizeSemantics = () => {
        const heroSpec = resolveHeroSpec(currentState);
        currentState = sanitizeHarmonyState({
            ...currentState,
            semantics: computeRecommendedSemantics(heroSpec.swatch)
        });
        applyTokensToRoot();
        persistHarmonyState(true);
        if (typeof globalThis.updateDashboard === 'function' && !globalThis.LumenSecurity?.isVaultLocked?.()) {
            try { scheduleThemeDashboardSync(); } catch (_) {}
        }
        notifyThemeSubscribers();
        return true;
    };

    const setDockContrast = (mode) => {
        const cleanMode = DOCK_CONTRAST_MODES.includes(mode) ? mode : 'medium';
        try { globalThis.localStorage?.setItem(STORAGE_DOCK_KEY, cleanMode); } catch (_) {}
        applyTokensToRoot();
        persistHarmonyState(true);
        applyTripThemeOverride();
        notifyThemeSubscribers();
        return true;
    };

    const resetHarmonyStudio = () => {
        currentState = sanitizeHarmonyState(DEFAULT_STATE);
        try { globalThis.localStorage?.setItem(STORAGE_DOCK_KEY, 'medium'); } catch (_) {}
        ensureCurrentSemanticsHarmonized();
        applyTokensToRoot();
        persistHarmonyState(true);
        if (typeof globalThis.updateDashboard === 'function' && !globalThis.LumenSecurity?.isVaultLocked?.()) {
            try { scheduleThemeDashboardSync(); } catch (_) {}
        }
        notifyThemeSubscribers();
        return true;
    };

    const applyTripThemeOverride = () => {
        if (typeof document === 'undefined') return false;
        const root = document.documentElement;
        if (!root) return false;

        if (globalThis.LumenSecurity?.isVaultLocked?.()) {
            delete root.dataset.tripThemeActive;
            return false;
        }

        const fd = typeof getLiveFinanceData === 'function'
            ? getLiveFinanceData()
            : (typeof globalThis.financeData === 'object' ? globalThis.financeData : null);

        if (!fd?.tripMode?.active) {
            delete root.dataset.tripThemeActive;
            return false;
        }

        const rawTripHex = String(fd.preferences?.tripTheme || '#06B6D4').trim();
        const tripHex = normalizeHex(rawTripHex, '#06B6D4');
        const effMode = getEffectiveScreenMode();
        const surfaceSpec = effMode === 'black'
            ? CANVAS_PRESETS.black.amoled
            : (effMode === 'dark'
                ? (CANVAS_PRESETS.dark[currentState.canvasDark] || CANVAS_PRESETS.dark.slate_night)
                : (CANVAS_PRESETS.light[currentState.canvasLight] || CANVAS_PRESETS.light.pearl));

        const softAlpha = effMode === 'light' ? 0.11 : 0.18;
        const textMinRatio = effMode === 'light' ? 3.15 : 4.5;
        const readableAccent = ensureSurfaceAndPillTone(
            tripHex,
            surfaceSpec.card,
            surfaceSpec.inner,
            softAlpha,
            textMinRatio,
            tripHex
        );
        const accentInk = getAccessibleInk(tripHex);

        const tripHeroBg = effMode === 'black'
            ? mixHex(tripHex, '#000000', 0.80)
            : (effMode === 'dark' ? mixHex(tripHex, '#080C14', 0.86) : tripHex);
        const heroInk = getAccessibleInk(tripHeroBg);
        const isLightHero = relativeLuminance(heroInk) < 0.25;
        const heroLum = relativeLuminance(tripHeroBg);

        let tripHeroSurface = tripHeroBg;
        if (tripHeroBg.toUpperCase() === '#FFFFFF') {
            tripHeroSurface = 'linear-gradient(160deg, #FFFFFF 0%, #E9EFF7 100%)';
        } else if (heroLum < 0.03) {
            tripHeroSurface = `linear-gradient(160deg, ${mixHex(tripHeroBg, '#000000', 0.82)} 0%, ${tripHeroBg} 48%, ${mixHex(tripHeroBg, '#FFFFFF', 0.84)} 100%)`;
        } else if (isLightHero) {
            tripHeroSurface = `linear-gradient(160deg, ${mixHex(tripHeroBg, '#080C14', 0.88)} 0%, ${tripHeroBg} 52%, ${mixHex(tripHeroBg, '#FFFFFF', 0.80)} 100%)`;
        } else if (heroLum < 0.14) {
            tripHeroSurface = `linear-gradient(160deg, ${mixHex(tripHeroBg, '#040914', 0.64)} 0%, ${tripHeroBg} 54%, ${mixHex(tripHeroBg, '#FFFFFF', 0.84)} 100%)`;
        } else {
            tripHeroSurface = `linear-gradient(160deg, ${mixHex(tripHeroBg, '#080C14', 0.66)} 0%, ${tripHeroBg} 100%)`;
        }

        root.dataset.tripThemeActive = '1';
        root.style.setProperty('--accent', tripHex);
        root.style.setProperty('--accent-text', readableAccent);
        root.style.setProperty('--accent-ink', accentInk);
        root.style.setProperty('--accent-soft', rgbaString(tripHex, softAlpha));
        root.style.setProperty('--accent-medium', rgbaString(tripHex, effMode === 'light' ? 0.18 : 0.24));
        root.style.setProperty('--accent-border', rgbaString(tripHex, effMode === 'light' ? 0.30 : 0.42));
        root.style.setProperty('--chart', tripHex);
        root.style.setProperty('--theme-gradient', tripHex);

        root.style.setProperty('--hero-bg', tripHeroBg);
        root.style.setProperty('--hero-surface', tripHeroSurface);
        root.style.setProperty('--hero-ink', heroInk);
        root.style.setProperty('--hero-accent', heroInk);
        root.style.setProperty('--hero-alert', heroInk);
        applyHeroSemanticTokens(root.style, tripHeroBg, isLightHero);
        root.style.setProperty('--hero-muted', isLightHero ? 'rgba(8, 12, 20, 0.68)' : 'rgba(248, 250, 252, 0.78)');
        root.style.setProperty('--hero-border', isLightHero ? surfaceSpec.border : 'rgba(255, 255, 255, 0.12)');
        root.style.setProperty('--hero-divider', isLightHero ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.14)');
        root.style.setProperty('--hero-pill-bg', isLightHero ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.12)');
        applyDockContrastTokens(root.style, {
            effMode,
            surfaceSpec,
            heroBg: tripHeroBg,
            heroSurface: tripHeroSurface,
            isLightHero,
            heroAccent: heroInk,
            rawAccent: tripHex,
            uiAccentFill: tripHex,
            uiAccentText: readableAccent,
            uiAccentInk: accentInk,
            softAlpha
        });
        return true;
    };

    const hydrateFromVault = () => {
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return;
        const fd = typeof getLiveFinanceData === 'function'
            ? getLiveFinanceData()
            : globalThis.financeData;
        const savedHarmony = fd?.preferences?.harmonyTheme;
        if (savedHarmony && typeof savedHarmony === 'object') {
            if (DOCK_CONTRAST_MODES.includes(savedHarmony.dockContrast)) {
                try { globalThis.localStorage?.setItem(STORAGE_DOCK_KEY, savedHarmony.dockContrast); } catch (_) {}
            }
            currentState = sanitizeHarmonyState(savedHarmony);
            ensureCurrentSemanticsHarmonized();
            persistHarmonyState(false);
        } else {
            ensureCurrentSemanticsHarmonized();
        }
        applyTokensToRoot();
        applyTripThemeOverride();
        notifyThemeSubscribers();
    };

    const getPublicState = () => {
        const activeHeroSpec = resolveHeroSpec(currentState);
        const semanticPalettes = buildAllHarmonizedPalettes(activeHeroSpec.swatch);
        const recommendedSemantics = computeRecommendedSemantics(activeHeroSpec.swatch);
        const isSemanticsHarmonized = ['income', 'expense', 'savings', 'alert'].every(
            (k) => normalizeHex(currentState.semantics[k]) === normalizeHex(recommendedSemantics[k])
        );

        return {
            colorMode: getStoredColorMode(),
            effectiveMode: getEffectiveScreenMode(),
            dockContrast: getStoredDockContrast(),
            heroId: currentState.heroId,
            customHeroHex: currentState.customHeroHex || '',
            heroSwatch: activeHeroSpec.swatch,
            heroLabel: activeHeroSpec.label,
            accentHex: currentState.accentHex,
            canvasLight: currentState.canvasLight,
            canvasDark: currentState.canvasDark,
            semantics: { ...currentState.semantics },
            semanticPalettes,
            recommendedSemantics,
            isSemanticsHarmonized,
            compatibleAccents: activeHeroSpec.accents.map((a) => ({ ...a }))
        };
    };

    // Ejecucion inmediata en 0 ms al cargar el script
    loadBootState();
    ensureCurrentSemanticsHarmonized();
    applyTokensToRoot();

    if (globalThis.matchMedia) {
        globalThis.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
            if (getStoredColorMode() === 'auto') {
                applyTokensToRoot();
                notifyThemeSubscribers();
            }
        });
    }

    globalThis.addEventListener?.('lumen:theme-updated', () => {
        applyTripThemeOverride();
    });

    globalThis.addEventListener?.('lumen:vault-locked', () => {
        activeEntityPickerTarget = null;
        if (typeof document !== 'undefined' && document.documentElement) {
            delete document.documentElement.dataset.tripThemeActive;
        }
        applyTokensToRoot();
    });

    // API publica limpia para ui.js, app.js y modules.js
    const lumenThemeApi = Object.freeze({
        HERO_BASES,
        CANVAS_PRESETS,
        SEMANTIC_OPTIONS,
        MATE_PALETTE,
        getState: getPublicState,
        apply: applyTokensToRoot,
        hydrateFromVault,
        DOCK_CONTRAST_MODES,
        setColorMode,
        setDockContrast,
        setHeroBase: setHeroPaletteBase,
        setAccent: setHarmonyAccent,
        setCanvasPreset,
        setSemanticColor,
        harmonizeSemantics,
        resolveEntityTokens,
        setEntityColor: setEntityMateColor,
        getActiveEntityTarget: () => activeEntityPickerTarget ? { ...activeEntityPickerTarget } : null,
        setActiveEntityTarget: (type, id, label) => {
            if (!type || !id) { activeEntityPickerTarget = null; return; }
            activeEntityPickerTarget = { type: String(type), id: String(id), label: String(label || id) };
        },
        getAccessibleInk,
        ensureReadableTextTone,
        rgbaString,
        reset: resetHarmonyStudio
    });

    globalThis.LumenTheme = lumenThemeApi;

    // Puentes globales CSP-safe (registrados en ALLOWED_CMD_NAMES) y retrocompatibilidad
    globalThis.syncSystemStatusBarColor = syncSystemStatusBarColor;
    globalThis.applyColorModeUI = setColorMode;
    globalThis.setThemeColorMode = setColorMode;
    globalThis.setHeroPaletteBase = setHeroPaletteBase;
    globalThis.setHarmonyAccent = setHarmonyAccent;
    globalThis.setCanvasPreset = setCanvasPreset;
    globalThis.setSemanticColor = setSemanticColor;
    globalThis.setEntityMateColor = setEntityMateColor;
    globalThis.resetHarmonyStudio = resetHarmonyStudio;
    globalThis.applyThemeUI = (legacyOrAccent = null) => {
        if (typeof legacyOrAccent === 'string' && legacyOrAccent.trim()) {
            const val = legacyOrAccent.trim();
            if (Object.prototype.hasOwnProperty.call(HERO_BASES, val)) {
                setHeroPaletteBase(val);
                return;
            }
            if (HEX_RE.test(val)) {
                setHarmonyAccent(val);
                return;
            }
        }
        applyTokensToRoot();
        notifyThemeSubscribers();
    };
})();