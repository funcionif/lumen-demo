// ============================================================
// theme.js — MOTOR DE ARMONIA VINCULADA Y TOKENS VISUALES LUMEN
// Proposito unico: Gestionar paletas armonicas, modos Claro/Oscuro/AMOLED,
// semantica financiera acotada, colores mate por entidad y contraste AA.
// 100% Local-First · Cero degradados · Compatible con CSP estricta.
// ============================================================
(function () {
    'use strict';

    const STORAGE_HARMONY_KEY = 'myFinancesHarmonyV1';
    const STORAGE_MODE_KEY = 'myFinancesColorMode';
    const STORAGE_LEGACY_THEME_KEY = 'myFinancesTheme';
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
            { id: 'jade', label: 'Verde Jade', hex: '#10B981' },
            { id: 'turquoise', label: 'Turquesa', hex: '#14B8A6' },
            { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
            { id: 'forest', label: 'Esmeralda Oscuro', hex: '#059669' },
            { id: 'petrol', label: 'Petróleo', hex: '#0F766E' }
        ],
        expense: [
            { id: 'slate', label: 'Gris Pizarra', hex: '#475569' },
            { id: 'coral', label: 'Coral Lumen', hex: '#F43F5E' },
            { id: 'graphite', label: 'Grafito', hex: '#334155' },
            { id: 'raspberry', label: 'Frambuesa', hex: '#E11D48' },
            { id: 'indigo_slate', label: 'Índigo Pizarra', hex: '#6366F1' },
            { id: 'night_slate', label: 'Noche Suave', hex: '#1E293B' }
        ],
        savings: [
            { id: 'violet', label: 'Violeta Tranquilidad', hex: '#8B5CF6' },
            { id: 'sapphire', label: 'Azul Lumen', hex: '#0033AA' },
            { id: 'emerald', label: 'Esmeralda Lumen', hex: '#00C49F' },
            { id: 'cyan', label: 'Cian Claridad', hex: '#06B6D4' },
            { id: 'indigo', label: 'Índigo', hex: '#4F46E5' },
            { id: 'royal', label: 'Zafiro Vivo', hex: '#2563EB' }
        ],
        alert: [
            { id: 'amber', label: 'Ámbar Alerta', hex: '#F59E0B' },
            { id: 'coral', label: 'Coral Lumen', hex: '#F43F5E' },
            { id: 'amber_deep', label: 'Ámbar Profundo', hex: '#D97706' },
            { id: 'violet', label: 'Violeta Tranquilidad', hex: '#8B5CF6' },
            { id: 'cyan_info', label: 'Cian Informativo', hex: '#0284C7' },
            { id: 'crimson', label: 'Carmín Mate', hex: '#DC2626' }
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

    const resolveHeroSpec = (stateObj = currentState) => {
        if (stateObj && stateObj.heroId === 'custom' && HEX_RE.test(String(stateObj.customHeroHex || ''))) {
            return buildCustomHeroSpec(stateObj.customHeroHex);
        }
        return HERO_BASES[stateObj?.heroId] || HERO_BASES[DEFAULT_STATE.heroId];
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

    const getEffectiveScreenMode = () => {
        const rawMode = getStoredColorMode();
        if (rawMode !== 'auto') return rawMode;
        return globalThis.matchMedia?.('(prefers-color-scheme: dark)')?.matches ? 'dark' : 'light';
    };

    const persistHarmonyState = (syncVault = true) => {
        try {
            globalThis.localStorage?.setItem(STORAGE_HARMONY_KEY, JSON.stringify(currentState));
            globalThis.localStorage?.setItem(STORAGE_LEGACY_THEME_KEY, currentState.accentHex);
        } catch (_) {}

        if (
            syncVault &&
            !globalThis.LumenSecurity?.isVaultLocked?.() &&
            typeof globalThis.financeData === 'object' &&
            globalThis.financeData !== null
        ) {
            try {
                if (!globalThis.financeData.preferences || typeof globalThis.financeData.preferences !== 'object') {
                    globalThis.financeData.preferences = {};
                }
                globalThis.financeData.preferences.harmonyTheme = { ...currentState, semantics: { ...currentState.semantics } };
                globalThis.localStorage?.setItem('myFinances', JSON.stringify(globalThis.financeData));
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
        const trip = (typeof globalThis.financeData === 'object' && globalThis.financeData?.tripMode) ? globalThis.financeData.tripMode : null;
        const rawTripHex = (trip?.active && globalThis.financeData?.preferences?.tripTheme)
            ? normalizeHex(globalThis.financeData.preferences.tripTheme, currentState.accentHex)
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
        const textMinRatio = effMode === 'light' ? 3.15 : 4.5;

        // Conservar fiel el color sólido oficial en botones/controles y garantizar legibilidad en texto
        const uiAccentFill = normalizeHex(uiAccentSeed, '#00C49F');
        const uiAccentText = ensureSurfaceAndPillTone(uiAccentFill, surfaceSpec.card, surfaceSpec.inner, softAlpha, textMinRatio, uiAccentFill);
        const maxHeroContrast = contrastRatio(heroInk, heroBg);
        const heroAccentMinRatio = Math.min(4.5, Math.max(3.15, Number((maxHeroContrast * 0.82).toFixed(2))));
        const heroAccent = ensureReadableTextTone(rawAccent, heroBg, heroAccentMinRatio);
        const uiAccentInk = getAccessibleInk(uiAccentFill);

        const incSeed = normalizeHex(currentState.semantics.income, '#00C49F');
        const expSeed = normalizeHex(currentState.semantics.expense, '#475569');
        const savSeed = normalizeHex(currentState.semantics.savings, '#8B5CF6');
        const altSeed = normalizeHex(currentState.semantics.alert, '#F59E0B');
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
            if (typeof updateDashboard === 'function') updateDashboard();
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
    const notifyThemeSubscribers = () => {
        if (typeof globalThis.applyNavBarUI === 'function') {
            try { globalThis.applyNavBarUI(); } catch (_) {}
        }
        if (typeof globalThis.LumenUI?.syncThemeStudioUI === 'function') {
            try { globalThis.LumenUI.syncThemeStudioUI(); } catch (_) {}
        }
        if (typeof globalThis.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
            try {
                globalThis.dispatchEvent(new CustomEvent('lumen:theme-updated', { detail: getPublicState() }));
            } catch (_) {}
        }
    };

    const setColorMode = (mode) => {
        const cleanMode = ['auto', 'light', 'dark', 'black'].includes(mode) ? mode : 'auto';
        try { globalThis.localStorage?.setItem(STORAGE_MODE_KEY, cleanMode); } catch (_) {}
        applyTokensToRoot();
        if (typeof document !== 'undefined') {
            document.querySelectorAll('#theme-mode-segmented .segmented-btn').forEach((btn) => {
                btn.classList.toggle('active', btn.getAttribute('data-mode') === cleanMode);
            });
        }
        notifyThemeSubscribers();
    };

    const setHeroPaletteBase = (heroIdOrHex) => {
        const raw = String(heroIdOrHex || '').trim();
        if (Object.prototype.hasOwnProperty.call(HERO_BASES, raw)) {
            currentState = sanitizeHarmonyState({ ...currentState, heroId: raw, customHeroHex: '' });
        } else if (HEX_RE.test(raw)) {
            const normHex = normalizeHex(raw, '#0033AA');
            const matched = Object.values(HERO_BASES).find((hb) => hb.swatch.toUpperCase() === normHex);
            currentState = matched
                ? sanitizeHarmonyState({ ...currentState, heroId: matched.id, customHeroHex: '' })
                : sanitizeHarmonyState({ ...currentState, heroId: 'custom', customHeroHex: normHex });
        } else {
            return false;
        }
        persistHarmonyState(true);
        applyTokensToRoot();
        notifyThemeSubscribers();
        return true;
    };

    const setHarmonyAccent = (accentHex) => {
        currentState = sanitizeHarmonyState({ ...currentState, accentHex });
        persistHarmonyState(true);
        applyTokensToRoot();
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
        persistHarmonyState(true);
        applyTokensToRoot();
        notifyThemeSubscribers();
        return true;
    };

    const setSemanticColor = (role, hex) => {
        if (!Object.prototype.hasOwnProperty.call(SEMANTIC_OPTIONS, role)) return false;
        if (!isAllowedSemanticHex(role, hex)) return false;
        currentState = sanitizeHarmonyState({
            ...currentState,
            semantics: { ...currentState.semantics, [role]: normalizeHex(hex) }
        });
        persistHarmonyState(true);
        applyTokensToRoot();
        if (typeof globalThis.updateDashboard === 'function' && !globalThis.LumenSecurity?.isVaultLocked?.()) {
            try { globalThis.updateDashboard(); } catch (_) {}
        }
        notifyThemeSubscribers();
        return true;
    };

    const resetHarmonyStudio = () => {
        currentState = sanitizeHarmonyState(DEFAULT_STATE);
        persistHarmonyState(true);
        applyTokensToRoot();
        if (typeof globalThis.updateDashboard === 'function' && !globalThis.LumenSecurity?.isVaultLocked?.()) {
            try { globalThis.updateDashboard(); } catch (_) {}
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
        root.style.setProperty('--hero-muted', isLightHero ? 'rgba(8, 12, 20, 0.68)' : 'rgba(248, 250, 252, 0.78)');
        root.style.setProperty('--hero-border', isLightHero ? surfaceSpec.border : 'rgba(255, 255, 255, 0.12)');
        root.style.setProperty('--hero-divider', isLightHero ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.14)');
        root.style.setProperty('--hero-pill-bg', isLightHero ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.12)');
        return true;
    };

    const hydrateFromVault = () => {
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return;
        const fd = typeof getLiveFinanceData === 'function'
            ? getLiveFinanceData()
            : globalThis.financeData;
        const savedHarmony = fd?.preferences?.harmonyTheme;
        if (savedHarmony && typeof savedHarmony === 'object') {
            currentState = sanitizeHarmonyState(savedHarmony);
            persistHarmonyState(false);
        }
        applyTokensToRoot();
        applyTripThemeOverride();
        notifyThemeSubscribers();
    };

    const getPublicState = () => {
        const activeHeroSpec = resolveHeroSpec(currentState);
        return {
            colorMode: getStoredColorMode(),
            effectiveMode: getEffectiveScreenMode(),
            heroId: currentState.heroId,
            customHeroHex: currentState.customHeroHex || '',
            heroSwatch: activeHeroSpec.swatch,
            heroLabel: activeHeroSpec.label,
            accentHex: currentState.accentHex,
            canvasLight: currentState.canvasLight,
            canvasDark: currentState.canvasDark,
            semantics: { ...currentState.semantics },
            compatibleAccents: activeHeroSpec.accents.map((a) => ({ ...a }))
        };
    };

    // Ejecucion inmediata en 0 ms al cargar el script
    loadBootState();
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
        setColorMode,
        setHeroBase: setHeroPaletteBase,
        setAccent: setHarmonyAccent,
        setCanvasPreset,
        setSemanticColor,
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