// ==========================================
// INICIO DE ARCHIVO: core.js (v2.3.0)
// EL CEREBRO: LOGICA PURA, MATEMATICAS Y BASE DE DATOS
// Arquitectura Estricta: Cero interaccion con el DOM (HTML).
// ==========================================

// --- 1. ESTADO GLOBAL DE LA APLICACIÓN ---
let currentDate = new Date();
let viewDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
let currentBalances = {};
let lastAccountViewOrigin = 'home';
let selectedCalendarDay = null;
let activeHistoryFilter = 'all';
let currentBudgetType = 'expense';
let currentAssetType = 'active';
let annualViewYear = currentDate.getFullYear();
let annualViewTab = 'summary';
let activeAmortizationSchedule = [];
let hasUnsavedChanges = false;
let widgetOrder = [];
let projectionMode = 'plan';

// Función para normalizar nombres de categorías (ignorar mayúsculas y tildes)
const normalizeCategoryName = (name) => {
    if (!name) return '';
    return name.toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
};

// --- 1B. CATÁLOGO DE ICONOGRAFÍA VECTORIAL PLANA (SVG) ---
const ICONS = {
    'wallet': '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    'bank': '<line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
    'card': '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>',
    'piggy': '<path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z"/><path d="M2 9v1c0 1.1.9 2 2 2h1"/><circle cx="16" cy="11" r="1"/>',
    'diamond': '<path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>',
    'coins': '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
    'receipt': '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
    'transfer': '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    'arrow-up-right': '<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>',
    'arrow-down-left': '<line x1="17" y1="7" x2="7" y2="17"/><polyline points="17 17 7 17 7 7"/>',
    'plus': '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    'check': '<polyline points="20 6 9 17 4 12"/>',
    'clock': '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    'home': '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    'chart': '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    'trending-up': '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    'target': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    'calendar': '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    'repeat': '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    'briefcase': '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    'scale': '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
    'shield': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    'heart-pulse': '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>',
    'sliders': '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    'database': '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
    'help': '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    'info': '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>',
    'bug': '<rect x="8" y="6" width="8" height="14" rx="4"/><path d="m19 7-3 2"/><path d="m5 7 3 2"/><path d="m19 19-3-2"/><path d="m5 19 3-2"/><path d="M20 13h-4"/><path d="M4 13h4"/><path d="m10 4 1 2"/><path d="m14 4-1 2"/>',
    'share': '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
    'search': '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    'edit': '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    'trash': '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    'archive': '<polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/>',
    'eye': '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
    'alert': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    'printer': '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    'utensils': '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    'car': '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
    'shopping-bag': '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    'film': '<rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/>',
    'stethoscope': '<path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3"/><path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4"/><circle cx="20" cy="10" r="2"/>',
    'layers': '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    'laptop': '<rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="2" y1="20" x2="22" y2="20"/>',
    'award': '<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>',
    'users': '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    'pin': '<line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>',
    'bell': '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    'palette': '<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
    'lock': '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'calculator': '<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="16" y1="14" x2="16" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>'
};

const renderIcon = (name, size = 18, extraClass = '') => {
    const body = ICONS[name] || ICONS['layers'];
    const safeSize = Math.max(8, Math.min(128, Number(size) || 18));
    const safeExtra = String(extraClass || '').replace(/[^a-zA-Z0-9_\-\s]/g, '').trim();
    const cls = safeExtra ? `ui-icon ${safeExtra}` : 'ui-icon';
    return `<svg class="${cls}" width="${safeSize}" height="${safeSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
};

const stripLeadingEmoji = (str) => {
    if (!str) return '';
    const cleaned = String(str).replace(/^[\s\uFE0F\u200D\p{Extended_Pictographic}]+/gu, '').trim();
    return cleaned || String(str).trim();
};

const inferCategoryIcon = (name, type = 'expense') => {
    const clean = stripLeadingEmoji(name).toLowerCase();
    if (/aliment|comida|mercado|restaurante|café/.test(clean)) return 'utensils';
    if (/vivienda|arriendo|servicio|hogar|agua|luz|internet/.test(clean)) return 'home';
    if (/transporte|gasolina|moto|carro|uber|pasaje/.test(clean)) return 'car';
    if (/compra|ropa|hogar|tienda/.test(clean)) return 'shopping-bag';
    if (/entretenimiento|cine|ocio|juego|suscrip/.test(clean)) return 'film';
    if (/salud|médic|medic|farmacia|gym/.test(clean)) return 'stethoscope';
    if (/cuota|interés|interes|tarjeta|crédito|credito|deuda/.test(clean)) return 'card';
    if (/salario|nómina|nomina|sueldo/.test(clean)) return 'briefcase';
    if (/prima|bono|regalo/.test(clean)) return 'award';
    if (/cesant|ahorro/.test(clean)) return 'piggy';
    if (/honorario|venta|freelance|tecnolog/.test(clean)) return 'laptop';
    if (/rendimiento|inversi/.test(clean)) return 'trending-up';
    return type === 'income' ? 'trending-up' : 'layers';
};

const inferCategoryFromName = (text, type = 'expense') => {
    const clean = stripLeadingEmoji(String(text || ''))
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
    if (!clean) return null;

    if (type === 'expense') {
        if (/\b(d1|ara|olimpica|jumbo|exito|carulla|makro|alkosto|mercado|supermercado|minimercado|tienda|fruver|carniceria|verdur\w*)\b/i.test(clean)) return 'Alimentaci\u00f3n';
        if (/\b(crepes|mcdonalds|burger|kfc|pizza\w*|restaurante\w*|cafe\w*|cafeteria|starbucks|juan\s+valdez|tostao|oma|panaderia|pasteleri\w*|reposteri\w*|desayuno\w*|almuerzo\w*|cena\w*|corrientazo\w*|onces|merienda|comida\w*|tamal\w*|empanad\w*|arepa\w*|bunuelo\w*|pandebono\w*|lechona|bandeja|asadero|pollo\w*|hamburgues\w*|perro\s+caliente|salchipap\w*|sanduche|sandwich|sushi|taco\w*|burrito\w*|helad\w*|postre\w*|gaseosa\w*|jugo\w*|bebida\w*|domicilio\w*|rappi|didifood)\b/i.test(clean)) return 'Alimentaci\u00f3n';
        if (/\b(uber|didi|cabify|indrive|picap|taxi\w*|gasolina|combustible|eds|terpel|primax|biomax|texaco|peaje\w*|soat|tecnomecanica|parqueadero\w*|parking|metro|transmilenio|sitp|mio|pasaje\w*|bus|flota)\b/i.test(clean)) return 'Transporte';
        if (/\b(netflix|spotify|hbo|max|disney|prime|amazon|youtube|apple\s*tv|crunchyroll|cine\w*|cinecolombia|cinemark|procinal|juego\w*|xbox|playstation|psn|nintendo|steam|concierto|boleta\w*|bar|cerveza\w*|licor\w*)\b/i.test(clean)) return 'Entretenimiento';
        if (/\b(arriendo|alquiler|hipoteca|agua|acueducto|luz|energia|codensa|enel|epm|gas|vanti|internet|claro|tigo|movistar|wom|etb|administracion|aseo)\b/i.test(clean)) return 'Vivienda y Servicios';
        if (/\b(farmatodo|cruz\s+verde|drogueria\w*|farmacia\w*|pasteur|colsubsidio|locatel|medico\w*|consulta|odontolog\w*|eps|prepagada|medicamento\w*|vitamina\w*|examen\w*|laboratorio|gym|gimnasio|smartfit|bodytech)\b/i.test(clean)) return 'Salud';
        if (/\b(zara|h&m|hm|bershka|pull|stradivarius|arturo\s+calle|koaj|gef|punto\s+blanco|offcorss|adidas|nike|puma|ropa|zapatos|tenis|falabella|homecenter|miniso|dollarcity|mercadolibre|aliexpress|temu|shein)\b/i.test(clean)) return 'Compras';
        if (/\b(banco|cuota|interes\w*|manejo|seguro\s+vida|4x1000|gmf|comision\s+bancaria)\b/i.test(clean)) return 'Cuotas / Intereses';
    }

    if (type === 'income') {
        if (/\b(nomina|salario|quincena|pago\s+nomina|sueldo|honorario\w*)\b/i.test(clean)) return 'Salario / N\u00f3mina';
        if (/\b(dividendo\w*|accion\w*|bvc|etf)\b/i.test(clean)) return 'Rendimientos';
        if (/\b(rendimiento\w*|interes\w*|inversion\w*|cdt)\b/i.test(clean)) return 'Rendimientos';
        if (/\b(prima)\b/i.test(clean)) return 'Prima de Servicios';
    }

    return null;
};

// --- 2. SISTEMA DE SEGURIDAD, BIOMETRIA (WEBAUTHN) Y BOVEDA AES-256-GCM ---
const hashSecret = (str) => {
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

const sha256Hex = async (str) => {
    const clean = String(str || '');
    if (!globalThis.crypto?.subtle || typeof TextEncoder === 'undefined') {
        throw new Error('Contexto criptografico seguro requerido.');
    }
    const buf = new TextEncoder().encode(clean);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
};

const generateRecoveryCode = () => {
    const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    if (!globalThis.crypto?.getRandomValues) {
        throw new Error('Generador aleatorio seguro no disponible.');
    }
    const bytes = new Uint8Array(6);
    globalThis.crypto.getRandomValues(bytes);
    const chars = Array.from(bytes).map(b => alphabet[b % alphabet.length]).join('');
    return `IF-${chars.slice(0, 4)}-${chars.slice(4, 6)}`;
};

const normalizeRecoveryInput = (code) => {
    const raw = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (raw.startsWith('IF') && raw.length === 8) {
        return `IF-${raw.slice(2, 6)}-${raw.slice(6, 8)}`;
    }
    if (raw.length === 6) {
        return `IF-${raw.slice(0, 4)}-${raw.slice(4, 6)}`;
    }
    return String(code || '').trim().toUpperCase();
};

const bufferToBase64Url = (buffer) => {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const base64UrlToBuffer = (base64url) => {
    const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (base64.length % 4)) % 4;
    const padded = base64 + '='.repeat(padLen);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
};

let authData = null;
try {
    authData = JSON.parse(localStorage.getItem('myFinancesAuth') || 'null');
} catch {
    authData = null;
}
if (authData) {
    let migrated = false;
    if (authData.pinEnabled === undefined) { authData.pinEnabled = !!authData.pinHash; migrated = true; }
    if (authData.biometricEnabled === undefined) { authData.biometricEnabled = false; migrated = true; }
    if (migrated) localStorage.setItem('myFinancesAuth', JSON.stringify(authData));
}

const verifyPin = async (pin) => {
    if (!globalThis.LumenSecurity?.unlockWithPin) {
        return { ok: false, locked: false, remainingSec: 0 };
    }
    return await globalThis.LumenSecurity.unlockWithPin(String(pin || ''));
};

const verifyRecoveryCode = async (inputCode) => {
    if (!authData) return { ok: false, locked: false, remainingSec: 0 };
    const normalized = normalizeRecoveryInput(inputCode);
    if (!normalized || !globalThis.LumenSecurity?.unlockWithRecoveryCode) {
        return { ok: false, locked: false, remainingSec: 0 };
    }
    return await globalThis.LumenSecurity.unlockWithRecoveryCode(normalized);
};

const isBiometricHardwareAvailable = async () => {
    try {
        if (globalThis.Capacitor?.isNativePlatform?.()) {
            const nativeBio = globalThis.Capacitor?.Plugins?.NativeBiometric;
            if (!nativeBio || typeof nativeBio.isAvailable !== 'function') return false;
            const res = await Promise.race([
                nativeBio.isAvailable(),
                new Promise((resolve) => setTimeout(() => resolve({ isAvailable: false }), 1200))
            ]);
            return !!res?.isAvailable;
        }
        if (!globalThis.PublicKeyCredential || typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') {
            return false;
        }
        return await Promise.race([
            PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(),
            new Promise((resolve) => setTimeout(() => resolve(false), 1200))
        ]);
    } catch {
        return false;
    }
};

const registerBiometricCredential = async (userName = 'Usuario') => {
    const available = await isBiometricHardwareAvailable();
    if (!available) return { ok: false, reason: 'unavailable' };

    if (globalThis.Capacitor?.isNativePlatform?.()) {
        try {
            const nativeBio = globalThis.Capacitor?.Plugins?.NativeBiometric;
            await nativeBio.verifyIdentity({
                reason: 'Confirma tu huella o rostro para activar el desbloqueo biometrico',
                title: 'Activar Biometria',
                subtitle: 'Lumen | Funcion IF',
                negativeButtonText: 'Cancelar'
            });
            const credId = 'capacitor_native_biometric';
            await globalThis.LumenSecurity?.bindBiometricWrapper?.();
            if (authData) {
                authData.biometricEnabled = true;
                authData.biometricCredId = credId;
                localStorage.setItem('myFinancesAuth', JSON.stringify(authData));
            }
            return { ok: true, credId };
        } catch {
            return { ok: false, reason: 'cancelled' };
        }
    }

    try {
        const challenge = new Uint8Array(32);
        const userId = new Uint8Array(16);
        globalThis.crypto.getRandomValues(challenge);
        globalThis.crypto.getRandomValues(userId);

        const credential = await globalThis.navigator.credentials.create({
            publicKey: {
                challenge,
                rp: { name: 'Lumen | Funcion IF' },
                user: {
                    id: userId,
                    name: `${String(userName).trim() || 'usuario'}@misfinanzas.local`,
                    displayName: String(userName).trim() || 'Usuario'
                },
                pubKeyCredParams: [
                    { type: 'public-key', alg: -7 },
                    { type: 'public-key', alg: -257 }
                ],
                authenticatorSelection: {
                authenticatorAttachment: 'platform',
                userVerification: 'required',
                residentKey: /Android/i.test(globalThis.navigator?.userAgent || '') ? 'discouraged' : 'preferred'
                },
                timeout: 60000,
                attestation: 'none'
            }
        });

        if (!credential || !credential.rawId) return { ok: false, reason: 'cancelled' };

        const credId = bufferToBase64Url(credential.rawId);
        await globalThis.LumenSecurity?.bindBiometricWrapper?.();
        if (authData) {
            authData.biometricEnabled = true;
            authData.biometricCredId = credId;
            localStorage.setItem('myFinancesAuth', JSON.stringify(authData));
        }
        return { ok: true, credId };
    } catch (err) {
        return { ok: false, reason: err?.name || 'error' };
    }
};

const verifyBiometricCredential = async () => {
    if (!authData || !authData.biometricEnabled || !authData.biometricCredId) {
        return { ok: false, reason: 'not_configured' };
    }
    const lock = globalThis.LumenSecurity?.checkAuthLockout?.();
    if (lock?.locked) {
        return { ok: false, locked: true, remainingSec: lock.remainingSec, reason: 'lockout' };
    }

    if (globalThis.Capacitor?.isNativePlatform?.()) {
        try {
            const nativeBio = globalThis.Capacitor?.Plugins?.NativeBiometric;
            if (!nativeBio || typeof nativeBio.verifyIdentity !== 'function') {
                return { ok: false, reason: 'unavailable' };
            }
            await nativeBio.verifyIdentity({
                reason: 'Desbloquea tu boveda financiera',
                title: 'Lumen | Funcion IF',
                subtitle: 'Autenticacion biometrica',
                negativeButtonText: 'Usar PIN'
            });
            const unwrapRes = await globalThis.LumenSecurity?.unlockWithBiometricWrap?.();
            if (!unwrapRes?.ok) return { ok: false, reason: 'vault_needs_pin' };
            return { ok: true };
        } catch {
            return { ok: false, reason: 'cancelled' };
        }
    }

    try {
        const challenge = new Uint8Array(32);
        globalThis.crypto.getRandomValues(challenge);

        const assertion = await globalThis.navigator.credentials.get({
            publicKey: {
                challenge,
                allowCredentials: [{
                    id: base64UrlToBuffer(authData.biometricCredId),
                    type: 'public-key',
                    transports: ['internal']
                }],
                userVerification: 'required',
                timeout: 60000
            }
        });

        if (!assertion) return { ok: false, reason: 'cancelled' };
        const unwrapRes = await globalThis.LumenSecurity?.unlockWithBiometricWrap?.();
        if (!unwrapRes?.ok) return { ok: false, reason: 'vault_needs_pin' };
        return { ok: true };
    } catch (err) {
        return { ok: false, reason: err?.name || 'cancelled' };
    }
};

const registerUser = async (name, pin, usePin, biometricCredId = null) => {
    let recoveryCode = null;
    const cleanName = String(name || '').trim().slice(0, 80);

    if (usePin) {
        if (!globalThis.crypto?.subtle || !globalThis.LumenSecurity?.enableVaultEncryption) {
            throw new Error('El cifrado AES-256-GCM requiere abrir Lumen en HTTPS, localhost o en la app instalada.');
        }
        recoveryCode = generateRecoveryCode();
        const encRes = await globalThis.LumenSecurity.enableVaultEncryption(String(pin), recoveryCode);
        if (encRes?.mode === 'http_fallback' || !localStorage.getItem('lumen_vault_v1')) {
            if (globalThis.LumenSecurity?.disableVaultEncryption) {
                await globalThis.LumenSecurity.disableVaultEncryption().catch(() => {});
            }
            throw new Error('No se pudo inicializar el motor criptográfico seguro (AES-256-GCM). Usa HTTPS o la app instalada.');
        }
    }

    authData = {
        name: cleanName,
        pinEnabled: !!usePin,
        vaultVersion: usePin ? 2 : 0,
        pinLength: usePin ? String(pin).length : null,
        secretMode: usePin ? (/^\d+$/.test(String(pin)) ? 'pin' : 'passphrase') : null,
        biometricEnabled: !!(usePin && biometricCredId),
        biometricCredId: usePin ? biometricCredId : null
    };
    localStorage.setItem('myFinancesAuth', JSON.stringify(authData));

    if (usePin && biometricCredId && globalThis.LumenSecurity?.bindBiometricWrapper) {
        await globalThis.LumenSecurity.bindBiometricWrapper();
    }

    return { authData, recoveryCode };
};

const disableSecurityLock = async () => {
    if (!authData) return;
    if (globalThis.LumenSecurity?.isVaultLocked?.()) {
        throw new Error('Debes desbloquear la boveda antes de desactivar el bloqueo.');
    }
    if (globalThis.LumenSecurity?.disableVaultEncryption) {
        await globalThis.LumenSecurity.disableVaultEncryption();
    }
    authData.pinEnabled = false;
    delete authData.pinHash;
    delete authData.recoveryHash;
    delete authData.recoveryLegacyHash;
    authData.vaultVersion = 0;
    authData.pinLength = null;
    authData.secretMode = null;
    authData.biometricEnabled = false;
    authData.biometricCredId = null;
    localStorage.setItem('myFinancesAuth', JSON.stringify(authData));
};

const safeJsonParse = (rawStr, fallback = null) => {
    if (!rawStr || typeof rawStr !== 'string') return fallback;
    try { return JSON.parse(rawStr); } catch { return fallback; }
};

const wipeAllLocalFinanceData = async () => {
    await window.LumenDB?.clear?.();
    if (globalThis.LumenSecurity?.wipeAllStorageAndDBs) {
        await globalThis.LumenSecurity.wipeAllStorageAndDBs();
        authData = null;
        return;
    }
    localStorage.clear();
    sessionStorage.clear();
    authData = null;
};

// --- 3. BASE DE DATOS LOCAL Y MIGRACION DE ESTRUCTURAS ---
const loadInitialFinanceData = () => {
    try {
        const raw = localStorage.getItem('myFinances');
        if (!raw) return null;
        return globalThis.LumenSecurity?.sanitizeFinancePayload
            ? globalThis.LumenSecurity.sanitizeFinancePayload(raw)
            : JSON.parse(raw);
    } catch {
        return null;
    }
};

let financeData = loadInitialFinanceData() || {
    transactions: [],
    customAccounts: [],
    monthlyBudget: 0,
    fixedAssets: [],
    pockets: [],
    subscriptions: [],
    hideZeroAccounts: false,
    preferences: { disableAnimations: false }
};

const normalizeLumenPreferences = (prefsObj) => {
    const p = (prefsObj && typeof prefsObj === 'object' && !Array.isArray(prefsObj)) ? prefsObj : {};
    if (p.disableAnimations === undefined) p.disableAnimations = false;
    if (p.decimals === undefined) p.decimals = 2;
    if (p.showCurrencySymbol === undefined) p.showCurrencySymbol = true;
    if (p.negativeFormat === undefined) p.negativeFormat = 'minus';
    if (p.rememberAccount === undefined) p.rememberAccount = true;
    if (p.rememberCategory === undefined) p.rememberCategory = true;
    if (p.showProjections === undefined) p.showProjections = true;
    if (p.monthStartDay === undefined) p.monthStartDay = 1;

    // Preferencias de entrada rápida, autocompletado, formatos y vistas (v2.3.1)
    if (p.autocompleteEnabled === undefined) p.autocompleteEnabled = true;
    const clearedMs = Number(p.autocompleteClearedAt);
    p.autocompleteClearedAt = Number.isFinite(clearedMs) && clearedMs > 0 ? Math.floor(clearedMs) : 0;
    if (p.quickEntryFocus !== 'amount') p.quickEntryFocus = 'default';
    if (!['expense', 'income', 'transfer'].includes(p.fabDefaultType)) p.fabDefaultType = 'expense';
    if (p.csvDelimiter !== ',') p.csvDelimiter = ';';
    if (!['', 'USD', 'EUR'].includes(p.secondaryCurrency)) p.secondaryCurrency = '';
    if (!['daily', 'calendar', 'weekly', 'monthly', 'total'].includes(p.defaultMovementsView)) p.defaultMovementsView = 'daily';
    if (!['daily', 'weekly', 'monthly', 'annual'].includes(p.budgetDisplayScale)) p.budgetDisplayScale = 'monthly';
    if (!['none', 'zero_based', 'rule_50_30_20', 'pay_yourself_first', 'biweekly_halves', 'bare_bones_layers'].includes(p.budgetRuleMode)) p.budgetRuleMode = 'none';
    p.bareBonesFloorAmount = Math.max(0, Math.round((Number(p.bareBonesFloorAmount) || 0) * 100) / 100);
    if (p.cardExpenseViewMode !== 'payment') p.cardExpenseViewMode = 'purchase';
    if (p.carryOverBalance === undefined) p.carryOverBalance = false;

    if (!p.calcOptions || typeof p.calcOptions !== 'object') {
        p.calcOptions = { cardAmortMethod: 'german', oneInstallmentZeroInterest: true, cardUnassignedPaymentRule: 'fifo', cdtYearBase: 360 };
    } else {
        if (p.calcOptions.cardAmortMethod !== 'french') p.calcOptions.cardAmortMethod = 'german';
        if (p.calcOptions.oneInstallmentZeroInterest === undefined) p.calcOptions.oneInstallmentZeroInterest = true;
        if (p.calcOptions.cardUnassignedPaymentRule !== 'single_first') p.calcOptions.cardUnassignedPaymentRule = 'fifo';
        if (Number(p.calcOptions.cdtYearBase) !== 365) p.calcOptions.cdtYearBase = 360;
    }
    if (p.showPerceptionCard === undefined) p.showPerceptionCard = true;
    if (p.walletCardAliases !== undefined && (!p.walletCardAliases || typeof p.walletCardAliases !== 'object' || Array.isArray(p.walletCardAliases))) {
        p.walletCardAliases = {};
    }
    if (!p.txModalLayout || typeof p.txModalLayout !== 'object' || Array.isArray(p.txModalLayout)) {
        p.txModalLayout = { expense: {}, income: {}, transfer: {} };
    } else {
        ['expense', 'income', 'transfer'].forEach((tKey) => {
            const branch = p.txModalLayout[tKey];
            if (!branch || typeof branch !== 'object' || Array.isArray(branch)) {
                p.txModalLayout[tKey] = {};
            } else {
                Object.keys(branch).forEach((fKey) => {
                    if (typeof branch[fKey] !== 'boolean') delete branch[fKey];
                });
            }
        });
    }
    return p;
};

const sanitizeMerchantName = (raw) => String(raw || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);

const getRecentMerchantsCatalog = (limit = 40, dataObj = financeData) => {
    const prefs = dataObj?.preferences || {};
    if (prefs.autocompleteEnabled === false) return [];
    const clearedAt = Number(prefs.autocompleteClearedAt || 0);
    const txs = Array.isArray(dataObj?.transactions) ? dataObj.transactions : [];
    const byKey = new Map();

    for (let i = 0; i < txs.length; i++) {
        const tx = txs[i];
        if (!tx || tx.acMuted || tx.isDeleted || tx.isAdjustment) continue;
        const txMs = Number(tx.id || 0);
        if (clearedAt > 0 && txMs > 0 && txMs <= clearedAt) continue;
        const clean = sanitizeMerchantName(tx.merchant || '');
        if (!clean) continue;
        const key = clean.toLocaleLowerCase('es-CO');
        let entry = byKey.get(key);
        if (!entry) {
            entry = { name: clean, key, count: 0, lastUsed: 0 };
            byKey.set(key, entry);
        }
        entry.count += 1;
        if (txMs >= entry.lastUsed) {
            entry.lastUsed = txMs;
            entry.name = clean;
        }
    }

    return Array.from(byKey.values())
        .sort((a, b) => (b.count - a.count) || (b.lastUsed - a.lastUsed))
        .slice(0, Math.max(1, Number(limit) || 40));
};

const predictTxDefaultsFromMerchant = (merchantRaw, txType = 'expense', dataObj = financeData) => {
    const prefs = dataObj?.preferences || {};
    if (prefs.autocompleteEnabled === false) return null;
    const clean = sanitizeMerchantName(merchantRaw);
    if (clean.length < 2) return null;
    const targetKey = clean.toLocaleLowerCase('es-CO');
    const clearedAt = Number(prefs.autocompleteClearedAt || 0);
    const txs = Array.isArray(dataObj?.transactions) ? dataObj.transactions : [];

    const catMap = new Map();
    const accMap = new Map();
    let hits = 0;

    for (let i = 0; i < txs.length; i++) {
        const tx = txs[i];
        if (!tx || tx.acMuted || tx.isDeleted || tx.isAdjustment || tx.type !== txType) continue;
        const txMs = Number(tx.id || 0);
        if (clearedAt > 0 && txMs > 0 && txMs <= clearedAt) continue;
        const m = sanitizeMerchantName(tx.merchant || '');
        if (!m || m.toLocaleLowerCase('es-CO') !== targetKey) continue;

        hits += 1;
        if (tx.category) {
            const cKey = `${tx.category}::${tx.subcategory || 'General'}`;
            catMap.set(cKey, (catMap.get(cKey) || 0) + 1);
        }
        if (tx.account && !String(tx.account).startsWith('CxC_')) {
            accMap.set(tx.account, (accMap.get(tx.account) || 0) + 1);
        }
    }

    if (hits === 0) return null;
    const topCatEntry = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1])[0];
    const topAccEntry = Array.from(accMap.entries()).sort((a, b) => b[1] - a[1])[0];
    const [category = '', subcategory = 'General'] = topCatEntry ? topCatEntry[0].split('::') : ['', 'General'];
    return {
        merchant: clean,
        category,
        subcategory,
        account: topAccEntry ? topAccEntry[0] : '',
        hits
    };
};

globalThis.normalizeLumenPreferences = normalizeLumenPreferences;
globalThis.sanitizeMerchantName = sanitizeMerchantName;
globalThis.getRecentMerchantsCatalog = getRecentMerchantsCatalog;
globalThis.predictTxDefaultsFromMerchant = predictTxDefaultsFromMerchant;

financeData.preferences = normalizeLumenPreferences(financeData.preferences);
if (!financeData.tripMode) financeData.tripMode = { active: false, name: '', tag: '', budget: 0, isolateBudget: true };
if (!financeData.exchangeRates) financeData.exchangeRates = { USD: 4150, EUR: 4420 };

// ============================================================
// MOTOR DECLARATIVO DE MODOS DE USO PROGRESIVOS (v2.3.1)
// 100% puro (cero DOM) · Capa de visibilidad sin borrado de datos
// ============================================================
const LUMEN_UI_MODE_CACHE_KEY = 'myFinancesUiMode';
const LUMEN_MODE_ORDER = Object.freeze(['essential', 'intermediate', 'expert']);
const LUMEN_MODE_RANK = Object.freeze({ essential: 1, intermediate: 2, expert: 3 });

const LUMEN_ESSENTIAL_WIDGETS = Object.freeze([
    'cash-flow',
    'recent-movements',
    'budget-preview',
    'balance-sheet',
    'savings-goals',
    'top-expenses',
    'financial-health',
    'credit-cards',
    'debts-summary'
]);

const LUMEN_INTERMEDIATE_WIDGETS = Object.freeze([
    ...LUMEN_ESSENTIAL_WIDGETS,
    'upcoming-7d',
    'recurring-summary',
    'ant-expenses',
    'calendar-heatmap',
    'card-advisor-today'
]);

const LUMEN_EXPERT_WIDGETS = Object.freeze([
    ...LUMEN_INTERMEDIATE_WIDGETS,
    'cash-projection',
    'payroll-benefits',
    'cdt-portfolio',
    'fixed-assets-ob',
    'tax-gmf-radar',
    'receivables-summary',
    'tags-and-trips'
]);

const LUMEN_ESSENTIAL_ANALYTICS = Object.freeze([
    'analytics-cashflow',
    'analytics-donut'
]);

const LUMEN_INTERMEDIATE_ANALYTICS = Object.freeze([
    ...LUMEN_ESSENTIAL_ANALYTICS,
    'analytics-daily',
    'analytics-ant'
]);

const LUMEN_EXPERT_ANALYTICS = Object.freeze([
    'analytics-networth',
    'analytics-cashflow',
    'analytics-balancesheet',
    'analytics-daily',
    'analytics-donut',
    'analytics-tags',
    'analytics-ant'
]);

const LUMEN_UI_MODES = Object.freeze({
    essential: Object.freeze({
        id: 'essential',
        rank: 1,
        label: 'Modo Esencial',
        shortLabel: 'Esencial',
        tagline: 'Control diario simple y sin ruido',
        description: 'Cuentas, tarjetas, préstamos, bolsillos, presupuesto rápido y salud financiera clara.',
        defaultWidgets: Object.freeze(['cash-flow', 'budget-preview', 'balance-sheet', 'recent-movements']),
        allowedWidgets: LUMEN_ESSENTIAL_WIDGETS,
        allowedAnalytics: LUMEN_ESSENTIAL_ANALYTICS
    }),
    intermediate: Object.freeze({
        id: 'intermediate',
        rank: 2,
        label: 'Modo Intermedio',
        shortLabel: 'Intermedio',
        tagline: 'Cuotas, pagos fijos, calendario y asesores',
        description: 'Suma pagos recurrentes, cuotas y tasas, calendario financiero, modo viaje simple y 7 asesores.',
        defaultWidgets: Object.freeze(['cash-flow', 'upcoming-7d', 'budget-preview', 'balance-sheet', 'recent-movements']),
        allowedWidgets: LUMEN_INTERMEDIATE_WIDGETS,
        allowedAnalytics: LUMEN_INTERMEDIATE_ANALYTICS
    }),
    expert: Object.freeze({
        id: 'expert',
        rank: 3,
        label: 'Modo Experto',
        shortLabel: 'Experto',
        tagline: 'Motor financiero, patrimonial y tributario completo',
        description: 'Todas las funciones de Lumen: Nómina CO, 4x1000, CDTs, activos fijos, CxC, Radar DIAN y 10 asesores.',
        defaultWidgets: Object.freeze(['cash-flow', 'financial-health', 'budget-preview', 'balance-sheet']),
        allowedWidgets: LUMEN_EXPERT_WIDGETS,
        allowedAnalytics: LUMEN_EXPERT_ANALYTICS
    })
});

const LUMEN_FEATURE_MIN_MODE = Object.freeze({
    // Nivel 1 — Esencial
    accounts_basic: 'essential',
    accounts_reconcile_stamp: 'essential',
    cards_basic: 'essential',
    debts_basic: 'essential',
    pockets_basic: 'essential',
    expenses_basic: 'essential',
    tx_attachments: 'essential',
    budget_basic: 'essential',
    budget_savings_goal: 'essential',
    health_basic: 'essential',
    health_perception_reality: 'essential',
    quick_external_capture: 'essential',
    classification_rules: 'essential',
    quick_loans: 'essential',
    household_space: 'essential',
    trash: 'essential',
    backup_core: 'essential',
    security_core: 'essential',

    // Nivel 2 — Intermedio
    accounts_dual_reconcile: 'intermediate',
    accounts_groups: 'intermediate',
    accounts_archived: 'intermediate',
    accounts_exclude_stats: 'intermediate',
    cards_intermediate: 'intermediate',
    debts_intermediate: 'intermediate',
    recurring: 'intermediate',
    pockets_yields: 'intermediate',
    pockets_ladder: 'intermediate',
    calendar_basic: 'intermediate',
    budget_subcategories: 'intermediate',
    budget_percent_income: 'intermediate',
    budget_scales_annual: 'intermediate',
    budget_rollover: 'intermediate',
    budget_rebalance: 'intermediate',
    advisors_basic: 'intermediate',
    debt_restructure: 'intermediate',
    credit_score_estimator: 'intermediate',
    health_pillars: 'intermediate',
    health_what_if_lab: 'essential',
    cards_item_mutations: 'intermediate',
    analytics_intermediate: 'intermediate',
    trip_basic: 'intermediate',
    tx_templates: 'intermediate',
    tx_pending: 'intermediate',
    tx_merchant: 'intermediate',
    tx_entry_prefs: 'intermediate',
    tx_advanced_drawer: 'intermediate',
    tx_split_shared_repeat: 'intermediate',
    history_pending_batch: 'intermediate',
    profile_salary_basic: 'intermediate',
    profile_cycle_day: 'intermediate',
    profile_navbar_custom: 'intermediate',
    daily_pulse: 'intermediate',
    surplus_banner: 'intermediate',
    pc_bridge: 'intermediate',

    // Nivel 3 — Experto
    gmf_tax: 'expert',
    accounts_mgmt_fee: 'expert',
    accounts_remunerated: 'expert',
    cards_expert: 'expert',
    debts_revolving_bnpl: 'expert',
    debts_education: 'expert',
    debts_payroll_deduction: 'expert',
    debt_planner: 'expert',
    portfolio_buyout: 'expert',
    receivables_cxc: 'expert',
    recurring_fx_prorate: 'expert',
    cdt_portfolio: 'expert',
    calendar_projected_balance: 'expert',
    budget_calibrator: 'expert',
    annual_matrix_12m: 'expert',
    advisors_expert: 'expert',
    health_goals_nba: 'expert',
    fixed_assets: 'expert',
    analytics_expert: 'expert',
    cash_projection_30d: 'expert',
    reports_executive_pdf: 'expert',
    accountant_dian_csv: 'expert',
    import_csv: 'expert',
    selective_restore: 'expert',
    archive_year_idb: 'expert',
    trip_multileg_group: 'expert',
    tx_sms_importer: 'expert',
    tx_multicurrency: 'expert',
    tx_defer_income: 'expert',
    transfer_as_expense_cfg: 'expert',
    card_view_mode_toggle: 'expert',
    balance_carryover: 'expert',
    lumen_pack_share: 'expert',
    tags: 'expert',
    profile_salary_full: 'expert',
    profile_tax_params: 'expert',
    profile_calc_options: 'expert',
    harmony_studio_advanced: 'expert',
    lumi_full_skills: 'expert'
});

const _safeParseModeStorage = (raw, fallback = null) => {
    if (typeof safeJsonParse === 'function') return safeJsonParse(raw, fallback);
    if (!raw) return fallback;
    try { return JSON.parse(raw); } catch (_) { return fallback; }
};

const normalizeLumenMode = (rawMode, fallback = 'essential') => {
    const clean = String(rawMode || '').trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(LUMEN_UI_MODES, clean) ? clean : fallback;
};

const getLumenModeRank = (mode) => LUMEN_MODE_RANK[normalizeLumenMode(mode)] || 1;

const hasExistingUserDataForModeMigration = (dataObj = financeData) => {
    if (globalThis.LUMEN_IS_WEB_DEMO === true || dataObj?.isDemoMode === true) return true;
    if (!dataObj || typeof dataObj !== 'object') return false;

    const txs = Array.isArray(dataObj.transactions) ? dataObj.transactions : [];
    if (txs.length > 0) return true;

    const accs = Array.isArray(dataObj.customAccounts) ? dataObj.customAccounts : [];
    if (accs.some((a) => a && String(a.id || '') !== 'Efectivo')) return true;

    if ((Array.isArray(dataObj.pockets) && dataObj.pockets.length > 0) ||
        (Array.isArray(dataObj.subscriptions) && dataObj.subscriptions.length > 0) ||
        (Array.isArray(dataObj.fixedAssets) && dataObj.fixedAssets.length > 0)) {
        return true;
    }

    if (Number(dataObj.monthlyBudget || 0) > 0 ||
        (dataObj.categoryBudgets && Object.keys(dataObj.categoryBudgets).length > 0)) {
        return true;
    }

    if (dataObj.preferences?.quickStartCompleted === true) return true;

    try {
        const sal = _safeParseModeStorage(localStorage.getItem('myFinancesSalary'), null);
        if (sal && Number(sal.basicSalary || 0) > 0) return true;
        const cdts = _safeParseModeStorage(localStorage.getItem('lumen_cdts_v1'), []);
        if (Array.isArray(cdts) && cdts.length > 0) return true;
    } catch (_) {}

    return false;
};

const ensureLumenUiModePreference = ({ persist = false } = {}) => {
    const vaultLocked = Boolean(globalThis.LumenSecurity?.isVaultLocked?.());
    if (vaultLocked) {
        try {
            const cached = localStorage.getItem(LUMEN_UI_MODE_CACHE_KEY);
            if (cached && Object.prototype.hasOwnProperty.call(LUMEN_UI_MODES, cached)) return cached;
        } catch (_) {}
        return 'expert';
    }

    if (!financeData || typeof financeData !== 'object') return 'essential';
    if (!financeData.preferences || typeof financeData.preferences !== 'object') {
        financeData.preferences = {};
    }

    const currentRaw = financeData.preferences.uiMode;
    let resolved = Object.prototype.hasOwnProperty.call(LUMEN_UI_MODES, String(currentRaw || '').trim().toLowerCase())
        ? normalizeLumenMode(currentRaw)
        : null;

    let migrated = false;
    if (!resolved) {
        resolved = hasExistingUserDataForModeMigration(financeData) ? 'expert' : 'essential';
        financeData.preferences.uiMode = resolved;
        migrated = true;
    } else if (financeData.preferences.uiMode !== resolved) {
        financeData.preferences.uiMode = resolved;
    }

    try {
        if (localStorage.getItem(LUMEN_UI_MODE_CACHE_KEY) !== resolved) {
            localStorage.setItem(LUMEN_UI_MODE_CACHE_KEY, resolved);
        }
        // Solo persistimos myFinances en migracion si ya habia registro previo en disco (evita alterar deteccion de instalacion limpia)
        if ((persist || migrated) && localStorage.getItem('myFinances') !== null) {
            localStorage.setItem('myFinances', JSON.stringify(financeData));
        }
    } catch (_) {}

    return resolved;
};

const getLumenMode = () => {
    if (globalThis.LumenSecurity?.isVaultLocked?.()) {
        try {
            const cached = localStorage.getItem(LUMEN_UI_MODE_CACHE_KEY);
            if (cached && Object.prototype.hasOwnProperty.call(LUMEN_UI_MODES, cached)) return cached;
        } catch (_) {}
        return 'expert';
    }
    const raw = financeData?.preferences?.uiMode;
    if (Object.prototype.hasOwnProperty.call(LUMEN_UI_MODES, String(raw || '').trim().toLowerCase())) {
        return normalizeLumenMode(raw);
    }
    return ensureLumenUiModePreference({ persist: false });
};

const getLumenModeMeta = (mode = getLumenMode()) => LUMEN_UI_MODES[normalizeLumenMode(mode)] || LUMEN_UI_MODES.essential;

const getLumenFeatureRequiredMode = (featureKey) => {
    const key = String(featureKey || '').trim();
    if (!key) return 'essential';
    return LUMEN_FEATURE_MIN_MODE[key] || 'expert';
};

const hasLumenFeature = (featureKey, mode = getLumenMode()) => {
    const reqMode = getLumenFeatureRequiredMode(featureKey);
    return getLumenModeRank(mode) >= getLumenModeRank(reqMode);
};

const isWidgetAllowedInMode = (widgetId, mode = getLumenMode()) => {
    const meta = getLumenModeMeta(mode);
    return meta.allowedWidgets.includes(String(widgetId || ''));
};

const filterWidgetsForLumenMode = (widgetIds, mode = getLumenMode()) => {
    const meta = getLumenModeMeta(mode);
    const allowed = new Set(meta.allowedWidgets);
    const input = Array.isArray(widgetIds) ? widgetIds : [];
    const filtered = input.filter((id) => allowed.has(String(id || '')));
    return filtered.length > 0 ? filtered : [...meta.defaultWidgets];
};

const isAnalyticsCardAllowedInMode = (cardId, mode = getLumenMode()) => {
    const meta = getLumenModeMeta(mode);
    return meta.allowedAnalytics.includes(String(cardId || ''));
};

const getLumenModeDowngradeImpact = (targetMode) => {
    const nextMode = normalizeLumenMode(targetMode, getLumenMode());
    const currentMode = getLumenMode();
    const isDowngrade = getLumenModeRank(nextMode) < getLumenModeRank(currentMode);
    if (!isDowngrade || globalThis.LumenSecurity?.isVaultLocked?.() || !financeData) {
        return { isDowngrade, hasHiddenData: false, hiddenModules: [] };
    }

    const hiddenModules = [];
    const nextRank = getLumenModeRank(nextMode);
    const accs = Array.isArray(financeData.customAccounts) ? financeData.customAccounts : [];

    if (nextRank < LUMEN_MODE_RANK.intermediate) {
        const activeSubs = (financeData.subscriptions || []).filter((s) => s && s.status !== 'cancelled').length;
        if (activeSubs > 0) hiddenModules.push({ key: 'recurring', label: 'Pagos recurrentes', count: activeSubs });
        if (financeData.tripMode?.active) hiddenModules.push({ key: 'trip', label: 'Modo Viaje activo', count: 1 });
    }

    if (nextRank < LUMEN_MODE_RANK.expert) {
        const cxcCount = accs.filter((a) => a && String(a.id || '').startsWith('CxC_') && a.id !== 'CxC_Gastos_Acompanante').length;
        if (cxcCount > 0) hiddenModules.push({ key: 'receivables_cxc', label: 'Deudas a Favor (CxC)', count: cxcCount });

        const advDebts = accs.filter((a) => a && a.category === 'debt' && (a.debtType === 'revolving' || a.debtType === 'education' || a.payrollDeduction)).length;
        if (advDebts > 0) hiddenModules.push({ key: 'debts_advanced', label: 'Cupos rotativos / educativos / libranzas', count: advDebts });

        const assetsCount = (financeData.fixedAssets || []).filter((fa) => fa && fa.status !== 'sold').length;
        if (assetsCount > 0) hiddenModules.push({ key: 'fixed_assets', label: 'Activos Fijos', count: assetsCount });

        try {
            const cdts = _safeParseModeStorage(localStorage.getItem('lumen_cdts_v1'), []);
            if (Array.isArray(cdts) && cdts.length > 0) hiddenModules.push({ key: 'cdt_portfolio', label: 'CDT / CDAT', count: cdts.length });
            const sal = _safeParseModeStorage(localStorage.getItem('myFinancesSalary'), null);
            if (sal && Number(sal.basicSalary || 0) > 0 && nextRank < LUMEN_MODE_RANK.intermediate) {
                hiddenModules.push({ key: 'salary', label: 'Configuración de Nómina', count: 1 });
            }
        } catch (_) {}
    }

    return {
        isDowngrade,
        hasHiddenData: hiddenModules.length > 0,
        hiddenModules
    };
};

const setLumenMode = (rawMode, options = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.()) {
        return { ok: false, reason: 'vault_locked', mode: getLumenMode() };
    }
    const clean = String(rawMode || '').trim().toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(LUMEN_UI_MODES, clean)) {
        return { ok: false, reason: 'invalid_mode', mode: getLumenMode() };
    }
    if (!financeData || typeof financeData !== 'object') {
        return { ok: false, reason: 'no_data', mode: clean };
    }

    const previousMode = getLumenMode();
    const changed = previousMode !== clean;
    const downgraded = getLumenModeRank(clean) < getLumenModeRank(previousMode);
    const impact = downgraded ? getLumenModeDowngradeImpact(clean) : { isDowngrade: false, hasHiddenData: false, hiddenModules: [] };

    if (!financeData.preferences || typeof financeData.preferences !== 'object') {
        financeData.preferences = {};
    }
    financeData.preferences.uiMode = clean;

    try {
        localStorage.setItem(LUMEN_UI_MODE_CACHE_KEY, clean);
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    } catch (_) {}

    const result = {
        ok: true,
        mode: clean,
        previousMode,
        changed,
        downgraded,
        impact,
        source: String(options?.source || 'user')
    };

    if (!options?.silent && typeof globalThis.applyLumenMode === 'function') {
        try { globalThis.applyLumenMode(clean, result); } catch (_) {}
    }

    return result;
};

// Inicializacion segura en arranque (sin sobrescribir instalaciones nuevas)
ensureLumenUiModePreference({ persist: false });

const lumenModesApi = Object.freeze({
    MODES: LUMEN_UI_MODES,
    ORDER: LUMEN_MODE_ORDER,
    RANK: LUMEN_MODE_RANK,
    FEATURES: LUMEN_FEATURE_MIN_MODE,
    normalizeMode: normalizeLumenMode,
    getRank: getLumenModeRank,
    getMode: getLumenMode,
    getModeMeta: getLumenModeMeta,
    getFeatureRequiredMode: getLumenFeatureRequiredMode,
    hasFeature: hasLumenFeature,
    isWidgetAllowed: isWidgetAllowedInMode,
    filterWidgets: filterWidgetsForLumenMode,
    isAnalyticsAllowed: isAnalyticsCardAllowedInMode,
    getDowngradeImpact: getLumenModeDowngradeImpact,
    ensurePreference: ensureLumenUiModePreference,
    setMode: setLumenMode
});

globalThis.LumenModes = lumenModesApi;
globalThis.LUMEN_UI_MODES = LUMEN_UI_MODES;
globalThis.getLumenMode = getLumenMode;
globalThis.hasLumenFeature = hasLumenFeature;
globalThis.setLumenMode = setLumenMode;

window.reloadFinanceDataFromStorage = () => {
    if (globalThis.LumenSecurity?.isVaultLocked?.()) return false;
    try {
        const freshAuth = JSON.parse(localStorage.getItem('myFinancesAuth') || 'null');
        if (freshAuth && typeof freshAuth === 'object') {
            authData = freshAuth;
        }
    } catch (_) {}
    const recovered = loadInitialFinanceData();
    if (!recovered || typeof recovered !== 'object') return false;
    const fallbackCategories = financeData?.categories;
    financeData = recovered;
    if (!financeData.categories && fallbackCategories) financeData.categories = fallbackCategories;
    financeData.preferences = normalizeLumenPreferences(financeData.preferences);
    if (!Array.isArray(financeData.transactions)) financeData.transactions = [];
    if (!Array.isArray(financeData.customAccounts) || financeData.customAccounts.length === 0) {
        financeData.customAccounts = [{ id: 'Efectivo', name: 'Efectivo', category: 'asset', isDefault: false, showWhenZero: false }];
    }
    if (!Array.isArray(financeData.fixedAssets)) financeData.fixedAssets = [];
    if (!Array.isArray(financeData.pockets)) financeData.pockets = [];
    if (!Array.isArray(financeData.subscriptions)) financeData.subscriptions = [];
    if (!Array.isArray(financeData.templates)) financeData.templates = [];
    if (!Array.isArray(financeData.dismissedAlerts)) financeData.dismissedAlerts = [];
    if (!Array.isArray(financeData.plannerExtras)) financeData.plannerExtras = [];
    if (!Array.isArray(financeData.classificationRules)) financeData.classificationRules = [];
    if (!financeData.householdSpace || typeof financeData.householdSpace !== 'object' || Array.isArray(financeData.householdSpace)) financeData.householdSpace = { active: false, name: 'Nuestro Hogar', myName: '', partnerName: '', scheme: 'split_50_50', mySharePct: 50, myMonthlyIncomeRef: 0, partnerMonthlyIncomeRef: 0, fundMonthlyTarget: 0, deviceMode: 'single_device', partnerEntries: [], settlements: [] };
    if (!financeData.categoryBudgets || typeof financeData.categoryBudgets !== 'object') financeData.categoryBudgets = {};
    if (!financeData.healthGoals || typeof financeData.healthGoals !== 'object') {
        financeData.healthGoals = { margin: 15, liquidity: 3, debt: 30, networth: 10 };
    }
    if (!financeData.tripMode || typeof financeData.tripMode !== 'object') {
        financeData.tripMode = { active: false, name: '', tag: '', budget: 0, isolateBudget: true };
    }
    if (!financeData.exchangeRates || typeof financeData.exchangeRates !== 'object') {
                        financeData.exchangeRates = { USD: 4150, EUR: 4420 };
                    }
                    if (typeof ensureDividendsIncomeSubcategory === 'function') {
                        ensureDividendsIncomeSubcategory(financeData);
                    }
                    ensureLumenUiModePreference({ persist: true });
    if (typeof globalThis.applyLumenMode === 'function') {
        try { globalThis.applyLumenMode(getLumenMode(), { source: 'vault_reload', silent: !globalThis.LUMEN_IS_PC_CLIENT }); } catch (_) {}
    }
    if (typeof syncCxcRealizedIncomes === 'function') { try { syncCxcRealizedIncomes(); } catch (_) {} }
    if (typeof window.updateDashboard === 'function' && !globalThis.LumenSecurity?.isVaultLocked?.()) {
        try { window.updateDashboard(); } catch (_) {}
    }
    return true;
};

if (!financeData.fixedAssets) financeData.fixedAssets = [];
if (!financeData.pockets) financeData.pockets = [];
if (!financeData.subscriptions) financeData.subscriptions = [];
if (!Array.isArray(financeData.templates)) financeData.templates = [];
if (!financeData.lastBackupDate) financeData.lastBackupDate = new Date().getTime();
if (!Array.isArray(financeData.dismissedAlerts)) financeData.dismissedAlerts = [];

const dismissSmartAlert = (alertId) => {
    if (!alertId) return;
    if (!Array.isArray(financeData.dismissedAlerts)) financeData.dismissedAlerts = [];
    if (!financeData.dismissedAlerts.includes(alertId)) {
        financeData.dismissedAlerts.push(alertId);
        if (financeData.dismissedAlerts.length > 60) {
            financeData.dismissedAlerts = financeData.dismissedAlerts.slice(-60);
        }
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    }
};
if (!financeData.customAccounts || financeData.customAccounts.length === 0) {
    financeData.customAccounts = [
        { id: 'Efectivo', name: 'Efectivo', category: 'asset', isDefault: false, showWhenZero: false }
    ];
}
if (financeData.monthlyBudget === undefined) financeData.monthlyBudget = 0;
if (financeData.hideZeroAccounts === undefined) financeData.hideZeroAccounts = false;

if (
    !financeData.categories ||
    (financeData.categories.expense && financeData.categories.expense.length === 0 && financeData.categories.income && financeData.categories.income.length === 0) ||
    (financeData.categories.expense.length > 0 && typeof financeData.categories.expense[0] === 'string')
) {
    financeData.categories = {
        expense: [
            { name: 'Alimentación', icon: 'utensils', archived: false, isFixed: false, rollover: 'none', subcategories: [] },
            { name: 'Vivienda y Servicios', icon: 'home', archived: false, isFixed: true, rollover: 'none', subcategories: [] },
            { name: 'Transporte', icon: 'car', archived: false, isFixed: false, rollover: 'none', subcategories: [] },
            { name: 'Compras', icon: 'shopping-bag', archived: false, isFixed: false, rollover: 'none', subcategories: [] },
            { name: 'Entretenimiento', icon: 'film', archived: false, isFixed: false, rollover: 'none', subcategories: [] },
            { name: 'Salud', icon: 'stethoscope', archived: false, isFixed: false, rollover: 'none', subcategories: [] },
            { name: 'Cuotas / Intereses', icon: 'card', archived: false, isFixed: true, rollover: 'none', subcategories: [] },
            { name: 'Otros Gastos', icon: 'layers', archived: false, isFixed: false, rollover: 'none', subcategories: [] }
        ],
        income: [
            { name: 'Salario / Nómina', icon: 'briefcase', archived: false, isFixed: true, rollover: 'none', subcategories: [] },
            { name: 'Prima de Servicios', icon: 'award', archived: false, isFixed: false, rollover: 'none', subcategories: [] },
            { name: 'Cesantías e Intereses', icon: 'piggy', archived: false, isFixed: false, rollover: 'none', subcategories: [] },
            { name: 'Honorarios / Ventas', icon: 'laptop', archived: false, isFixed: false, rollover: 'none', subcategories: [] },
            { name: 'Rendimientos', icon: 'trending-up', archived: false, isFixed: false, rollover: 'none', subcategories: [{ name: 'Dividendos', icon: 'trending-up', limit: 0, isArchived: false, isFixed: false, frequency: 'monthly', startMonth: 0, rollover: 'none', isMonthly: false, months: [] }] },
            { name: 'Otros Ingresos', icon: 'layers', archived: false, isFixed: false, rollover: 'none', subcategories: [] }
        ]
    };
} else {
    ['expense', 'income'].forEach(cType => {
        if (!Array.isArray(financeData.categories[cType])) financeData.categories[cType] = [];
        financeData.categories[cType].forEach(cat => {
            if (!cat.icon) cat.icon = inferCategoryIcon(cat.name, cType);
            if (cat.isArchived === undefined) cat.isArchived = cat.archived !== undefined ? cat.archived : false;
            delete cat.archived;
            if (cat.isFixed === undefined) cat.isFixed = false;
            if (!cat.rollover) cat.rollover = 'none';
            if (Array.isArray(cat.subcategories)) {
                cat.subcategories = cat.subcategories.map(sub => {
                    const obj = (typeof sub === 'string') ? { name: sub, limit: 0 } : sub;
                    if (!obj.icon) obj.icon = inferCategoryIcon(obj.name, cType);
                    if (obj.isArchived === undefined) obj.isArchived = obj.archived !== undefined ? obj.archived : false;
                    delete obj.archived;
                    if (obj.isFixed === undefined) obj.isFixed = false;
                    if (!obj.frequency) obj.frequency = 'monthly';
                    if (obj.startMonth === undefined) obj.startMonth = 0;
                    if (!obj.rollover) obj.rollover = 'none';
                    return obj;
                });
            } else {
                cat.subcategories = [];
            }
        });
    });
}

if (!financeData.categoryBudgets) financeData.categoryBudgets = {};
if (!financeData.plannerExtras) financeData.plannerExtras = [];
if (!financeData.healthGoals) {
    financeData.healthGoals = { margin: 15, liquidity: 3, debt: 30, networth: 10 };
}

financeData.customAccounts.forEach(acc => {
    if (!acc.category) acc.category = 'asset';
    if (acc.category === 'liability') acc.category = 'debt';
    if (acc.isDefault === undefined) acc.isDefault = false;
    if (acc.showWhenZero === undefined) acc.showWhenZero = false;
});

financeData.fixedAssets.forEach(fa => {
    if (fa.showInBalance === undefined) fa.showInBalance = true;
});

financeData.subscriptions.forEach(sub => {
    if (!sub.type) sub.type = 'expense';
    if (sub.reserveInBudget === undefined) sub.reserveInBudget = false;
    if (sub.category && sub.category.includes('::')) {
        const parts = sub.category.split('::');
        sub.category = parts[0] || '';
        if (!sub.subcategory) sub.subcategory = parts[1] || 'General';
    }
    if (!sub.subcategory) sub.subcategory = 'General';
    if (!sub.prorateMode) sub.prorateMode = 'monthly';
    if (!sub.currency) sub.currency = 'COP';
    if (sub.lastPaidMonthId === undefined) sub.lastPaidMonthId = '';
    if (sub.autoPay === undefined) sub.autoPay = false;
    if (sub.endDate === undefined) sub.endDate = '';
});

const isDividendIncomeTx = (t) => {
    if (!t || t.isDeleted || t.isAdjustment || t.type !== 'income') return false;
    if (String(t.account || '').startsWith('CxC_')) return false;
    if (typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) return false;
    const catN = normalizeCategoryName(stripLeadingEmoji(t.category || ''));
    const subN = normalizeCategoryName(stripLeadingEmoji(t.subcategory || ''));
    const descN = normalizeCategoryName(stripLeadingEmoji(t.description || ''));
    const hasTag = Array.isArray(t.tags) && t.tags.some((tg) => /dividendo/i.test(String(tg || '')));
    return catN.includes('dividendo') || subN.includes('dividendo') || /\bdividendos?\b/.test(descN) || hasTag;
};
globalThis.isDividendIncomeTx = isDividendIncomeTx;

const ensureDividendsIncomeSubcategory = (dataObj = financeData) => {
    if (!dataObj || !Array.isArray(dataObj.categories?.income)) return false;
    if (!dataObj.preferences || typeof dataObj.preferences !== 'object') dataObj.preferences = {};
    const alreadyHasDiv = dataObj.categories.income.some((c) =>
        normalizeCategoryName(stripLeadingEmoji(c?.name || '')).includes('dividendo') ||
        (Array.isArray(c?.subcategories) && c.subcategories.some((s) => normalizeCategoryName(stripLeadingEmoji(s?.name || '')).includes('dividendo')))
    );
    if (alreadyHasDiv) {
        dataObj.preferences._seededDividendsSubV1 = true;
        return false;
    }
    if (dataObj.preferences._seededDividendsSubV1) return false;
    const rendCat = dataObj.categories.income.find((c) => normalizeCategoryName(stripLeadingEmoji(c?.name || '')).includes('rendimiento'));
    if (!rendCat) return false;
    if (!Array.isArray(rendCat.subcategories)) rendCat.subcategories = [];
    rendCat.subcategories.push({
        name: 'Dividendos',
        icon: 'trending-up',
        limit: 0,
        isArchived: false,
        isFixed: false,
        frequency: 'monthly',
        startMonth: 0,
        rollover: 'none',
        isMonthly: false,
        months: []
    });
    dataObj.preferences._seededDividendsSubV1 = true;
    return true;
};
globalThis.ensureDividendsIncomeSubcategory = ensureDividendsIncomeSubcategory;
if (!globalThis.LumenSecurity?.isVaultLocked?.() && typeof financeData === 'object' && financeData) {
    ensureDividendsIncomeSubcategory(financeData);
}

if (!globalThis.LumenSecurity?.isVaultLocked?.()) {
    localStorage.setItem('myFinances', JSON.stringify(financeData));
}
// --- 4. MOTOR MATEMÁTICO, DECIMALES COLOMBIANOS Y CALCULADORA ---
const round2 = (num) => {
    const n = Number(num);
    if (!Number.isFinite(n)) return 0;
    return Math.round((n + Number.EPSILON) * 100) / 100;
};

const round4 = (num) => {
    const n = Number(num);
    if (!Number.isFinite(n)) return 0;
    return Math.round((n + Number.EPSILON) * 10000) / 10000;
};

const parseRateInput = (val) => {
    if (val === '' || val === null || val === undefined) return 0;
    if (typeof val === 'number') return Number.isFinite(val) ? Math.max(0, round4(val)) : 0;
    let s = String(val).replace(/[%\s\u00A0]/g, '').trim();
    if (!s) return 0;
    if (s.includes(',') && s.includes('.')) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
            s = s.replace(/\./g, '').replace(',', '.');
        } else {
            s = s.replace(/,/g, '');
        }
    } else if (s.includes(',')) {
        s = s.replace(/,/g, '.');
    }
    const parsed = parseFloat(s);
    return Number.isFinite(parsed) ? Math.max(0, round4(parsed)) : 0;
};

const formatRateDisplay = (val) => {
    const clean = round4(val || 0);
    return String(clean).replace('.', ',');
};

const parseMoneyInput = (val) => {
    if (val === '' || val === null || val === undefined) return 0;
    if (typeof val === 'number') return Number.isFinite(val) ? round2(val) : 0;

    let s = String(val).replace(/[$€\u00A0\s]/g, '').trim();
    if (/^\(.*\)$/.test(s)) {
        s = '-' + s.slice(1, -1).trim();
    }
    if (!s || s === '-') return 0;

    if (s.includes(',') && s.includes('.')) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
            s = s.replace(/\./g, '').replace(',', '.');
        } else {
            s = s.replace(/,/g, '');
        }
    } else if (s.includes(',')) {
        const commaCount = (s.match(/,/g) || []).length;
        if (commaCount > 1) {
            s = s.replace(/,/g, '');
        } else {
            const cParts = s.split(',');
            if (cParts[1] && cParts[1].length === 3 && /^-?[1-9]\d{0,2}$/.test(cParts[0] || '')) {
                s = s.replace(/,/g, '');
            } else {
                s = s.replace(',', '.');
            }
        }
    } else if (s.includes('.')) {
        const dotCount = (s.match(/\./g) || []).length;
        if (dotCount > 1) {
            s = s.replace(/\./g, '');
        } else {
            const parts = s.split('.');
            if (parts[1] && parts[1].length === 3 && parts[0] && parts[0] !== '0' && parts[0] !== '-0') {
                s = s.replace(/\./g, '');
            }
        }
    }

    const parsed = parseFloat(s);
    return Number.isFinite(parsed) ? round2(parsed) : 0;
};

const formatNumberInput = (val, maxDecimals = 2) => {
    if (val === '' || val === null || val === undefined) return '';

    if (typeof val === 'number') {
        if (isNaN(val)) return '';
        const clean = round2(val);
        const isNeg = clean < 0;
        const absStr = Math.abs(clean).toString();
        const [intPart, decPart] = absStr.split('.');
        const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        if (decPart && Number(decPart) > 0 && maxDecimals > 0) {
            return `${isNeg ? '-' : ''}${formattedInt},${decPart.slice(0, maxDecimals)}`;
        }
        return `${isNeg ? '-' : ''}${formattedInt}`;
    }

    let raw = String(val).replace(/[$€\s]/g, '');
    if (!raw) return '';

    const isNeg = raw.startsWith('-');
    raw = raw.replace(/-/g, '');

    if (raw.includes(',') && raw.includes('.') && raw.lastIndexOf('.') > raw.lastIndexOf(',')) {
        raw = raw.replace(/,/g, '').replace('.', ',');
    }

    const hasComma = raw.includes(',');

    let intRaw = '';
    let decRaw = '';

    if (hasComma) {
        const commaIdx = raw.indexOf(',');
        intRaw = raw.slice(0, commaIdx).replace(/\D/g, '');
        decRaw = raw.slice(commaIdx + 1).replace(/\D/g, '').slice(0, maxDecimals);
    } else {
        intRaw = raw.replace(/\D/g, '');
    }

    if (intRaw.length > 1) {
        intRaw = intRaw.replace(/^0+/, '') || '0';
    }
    if (!intRaw && hasComma) {
        intRaw = '0';
    }

    const formattedInt = intRaw.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const prefix = isNeg ? '-' : '';

    if (hasComma && maxDecimals > 0) {
        return `${prefix}${formattedInt},${decRaw}`;
    }
    return `${prefix}${formattedInt}`;
};

const formatMoney = (amount) => {
    if (localStorage.getItem('myFinancesPrivacyMode') === 'true') return amount < 0 ? '-****' : '****';
    const clean = round2(amount);
    const prefs = financeData.preferences || {};
    const decimals = prefs.decimals !== undefined ? prefs.decimals : 2;
    const showSymbol = prefs.showCurrencySymbol !== false;
    const isParentheses = prefs.negativeFormat === 'parentheses';

    let formatted = new Intl.NumberFormat('es-CO', {
        style: 'decimal',
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    }).format(Math.abs(clean));

    if (showSymbol) formatted = `$\u00A0${formatted}`;
    
    if (clean < 0) return isParentheses ? `(${formatted})` : `-${formatted}`;
    return formatted;
};

const formatCompact = (amount) => {
    if (localStorage.getItem('myFinancesPrivacyMode') === 'true') return amount < 0 ? '-****' : '****';
    if (!financeData.useCompactNumbers) return formatMoney(amount);
    
    const prefs = financeData.preferences || {};
    const decimals = prefs.decimals !== undefined ? prefs.decimals : 2;
    const showSymbol = prefs.showCurrencySymbol !== false ? '$\u00A0' : '';
    const isParentheses = prefs.negativeFormat === 'parentheses';
    
    const abs = Math.abs(amount);
    let valStr = '';
    
    if (abs >= 1000000) valStr = `${(abs / 1000000).toFixed(decimals).replace('.', ',')}M`;
    else if (abs >= 1000) valStr = `${(abs / 1000).toFixed(decimals > 0 ? 1 : 0).replace('.', ',')}k`;
    else valStr = abs.toFixed(decimals).replace('.', ',');
    
    const formatted = `${showSymbol}${valStr}`;
    if (amount < 0) return isParentheses ? `(${formatted})` : `-${formatted}`;
    return formatted;
};

// Evaluador aritmético seguro sin eval()
const evaluateCalculatorExpression = (rawExpr) => {
    if (!rawExpr) return { valid: true, value: 0 };
    let clean = String(rawExpr)
        .replace(/\s+/g, '')
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/\b\d{1,3}(?:\.\d{3})+(?=(?:,\d+)?(?:[+\-*/%]|$))/g, (m) => m.replace(/\./g, ''))
        .replace(/,/g, '.');

    clean = clean.replace(/[+\-*/.]+$/, '');
    if (!clean) return { valid: true, value: 0 };

    const tokens = [];
    let i = 0;
    while (i < clean.length) {
        const ch = clean[i];
        if ((ch >= '0' && ch <= '9') || ch === '.' || ((ch === '-' || ch === '+') && (i === 0 || ['+', '-', '*', '/'].includes(clean[i - 1])))) {
            let numStr = ch;
            i++;
            while (i < clean.length && ((clean[i] >= '0' && clean[i] <= '9') || clean[i] === '.')) {
                numStr += clean[i];
                i++;
            }
            let isPct = false;
            if (i < clean.length && clean[i] === '%') {
                isPct = true;
                i++;
            }
            if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(numStr)) return { valid: false, value: 0 };
            const parsed = parseFloat(numStr);
            if (!Number.isFinite(parsed)) return { valid: false, value: 0 };
            tokens.push({ type: 'num', value: parsed, isPct });
        } else if (['+', '-', '*', '/'].includes(ch)) {
            tokens.push({ type: 'op', value: ch });
            i++;
        } else {
            return { valid: false, value: 0 };
        }
    }

    if (tokens.length === 0) return { valid: true, value: 0 };

    const resolved = [];
    for (let t = 0; t < tokens.length; t++) {
        const tok = tokens[t];
        if (tok.type === 'num' && tok.isPct) {
            if (resolved.length >= 2 && resolved[resolved.length - 1].type === 'op' && resolved[resolved.length - 2].type === 'num') {
                const op = resolved[resolved.length - 1].value;
                const base = resolved[resolved.length - 2].value;
                if (op === '+' || op === '-') {
                    resolved.push({ type: 'num', value: (base * tok.value) / 100 });
                } else {
                    resolved.push({ type: 'num', value: tok.value / 100 });
                }
            } else {
                resolved.push({ type: 'num', value: tok.value / 100 });
            }
        } else {
            resolved.push(tok);
        }
    }

    if (resolved[0].type !== 'num' || resolved.length % 2 === 0) {
        return { valid: false, value: 0 };
    }

    const pass1 = [resolved[0]];
    for (let t = 1; t < resolved.length; t += 2) {
        const opTok = resolved[t];
        const nextNum = resolved[t + 1];
        if (!opTok || opTok.type !== 'op' || !nextNum || nextNum.type !== 'num') {
            return { valid: false, value: 0 };
        }

        if (opTok.value === '*') {
            pass1[pass1.length - 1] = { type: 'num', value: pass1[pass1.length - 1].value * nextNum.value };
        } else if (opTok.value === '/') {
            if (nextNum.value === 0) return { valid: false, value: 0 };
            pass1[pass1.length - 1] = { type: 'num', value: pass1[pass1.length - 1].value / nextNum.value };
        } else {
            pass1.push(opTok, nextNum);
        }
    }

    let acc = pass1[0].value;
    for (let t = 1; t < pass1.length; t += 2) {
        const opTok = pass1[t];
        const nextNum = pass1[t + 1];
        if (!opTok || !nextNum) break;
        if (opTok.value === '+') acc += nextNum.value;
        else if (opTok.value === '-') acc -= nextNum.value;
    }

    if (!isFinite(acc) || isNaN(acc)) return { valid: false, value: 0 };
    return { valid: true, value: round2(acc) };
};

// --- MOTOR DE ETIQUETAS (#TAGS) ---
const extractTransactionTags = (rawTagInput = '', descriptionText = '') => {
    const found = new Set();
    const sanitize = (token) => String(token || '')
        .replace(/^#+/, '')
        .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_-]/g, '')
        .toLowerCase()
        .trim();

    // 1. Procesar el campo dedicado de etiquetas (separadas por espacio o coma)
    String(rawTagInput || '').split(/[\s,]+/).forEach(part => {
        const clean = sanitize(part);
        if (clean.length >= 2) found.add(clean);
    });

    // 2. Detectar también #hashtags escritos directamente en la descripción
    const inlineMatches = String(descriptionText || '').match(/#([a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_-]{2,})/g);
    if (inlineMatches) {
        inlineMatches.forEach(m => {
            const clean = sanitize(m);
            if (clean.length >= 2) found.add(clean);
        });
    }

    return Array.from(found);
};

const getAllUsedTags = () => {
    const counts = {};
    financeData.transactions.forEach(t => {
        if (!t.isDeleted && Array.isArray(t.tags)) {
            t.tags.forEach(tag => {
                const clean = String(tag).toLowerCase().trim();
                if (clean) counts[clean] = (counts[clean] || 0) + 1;
            });
        }
    });
    return Object.entries(counts)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
        .map(([tag, count]) => ({ tag, count }));
};

// --- 5. LÓGICA FINANCIERA, CUENTAS, BOLSILLOS Y PRESUPUESTOS ---
const getAccountObj = (id) => {
    if (String(id) === '__PAYROLL_DEDUCTION__') {
                return { id: '__PAYROLL_DEDUCTION__', name: 'Descuento de N\u00F3mina (Colilla)', category: 'asset', isVirtualPayroll: true, excludeFromLiquidity: true };
            }
    const acc = financeData.customAccounts.find(a => String(a.id) === String(id));
    if (acc) return acc;
    const pocket = financeData.pockets.find(p => String(p.id) === String(id));
    if (pocket) return { ...pocket, category: 'pocket' };
    const archivedTx = (financeData.transactions || []).find(t => (String(t.account) === String(id) && t._accLabel) || (String(t.toAccount) === String(id) && t._toAccLabel));
    const fallbackName = archivedTx
        ? (String(archivedTx.account) === String(id) ? archivedTx._accLabel : archivedTx._toAccLabel)
        : id;
    return { id: id, name: fallbackName, category: 'asset' };
};

const isLiabilityCategory = (cat) => cat === 'credit_card' || cat === 'debt';
const isTxClosed = (t) => t.status !== 'pending';

const sortAlphabeticallyWithDefault = (arr) => {
    return [...arr].sort((a, b) => {
        if (a.isDefault && !b.isDefault) return -1;
        if (!a.isDefault && b.isDefault) return 1;
        return a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
    });
};

const setDefaultAccount = (accountId, toggleIfAlreadyDefault = false) => {
    const target = financeData.customAccounts.find(a => a.id === accountId);
    if (!target) return null;

    const willBeDefault = toggleIfAlreadyDefault ? !target.isDefault : true;
    if (willBeDefault) {
        const existingDefault = financeData.customAccounts.find(a => a.isDefault && a.id !== accountId);
        if (existingDefault) return false;
    }

    target.isDefault = willBeDefault;
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    return willBeDefault;
};

const getDefaultAccountId = (onlyAssets = false) => {
    if (onlyAssets) {
        const defAsset = financeData.customAccounts.find(a => a.category === 'asset' && !a.isArchived && a.isDefault && !a.id.startsWith('CxC_'));
        if (defAsset) return defAsset.id;
        const firstAsset = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'asset' && !a.isArchived && !a.id.startsWith('CxC_')))[0];
        return firstAsset ? firstAsset.id : 'Efectivo';
    }
    const defAny = financeData.customAccounts.find(a => !a.isArchived && a.isDefault);
    if (defAny) return defAny.id;
    const firstAcc = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => !a.isArchived))[0];
    return firstAcc ? firstAcc.id : 'Efectivo';
};

const isPeriodMatching = (freq, startMonth, currentMonthIndex) => {
    if (currentMonthIndex < startMonth) return false;
    if (freq === 'monthly') return true;
    if (freq === 'bimonthly') return (currentMonthIndex - startMonth) % 2 === 0;
    if (freq === 'quarterly') return (currentMonthIndex - startMonth) % 3 === 0;
    if (freq === 'semiannual') return (currentMonthIndex - startMonth) % 6 === 0;
    if (freq === 'annual') return (currentMonthIndex - startMonth) % 12 === 0;
    return false;
};

const getMaxBudgetProjectionYear = () => currentDate.getFullYear() + 1;

const resolveCategoryYearBudget = (catName, year) => {
    const cfg = financeData.categoryBudgets?.[catName];
    if (!cfg) return null;
    const maxYear = getMaxBudgetProjectionYear();
    if (year > maxYear) return null;

    if (typeof cfg === 'object' && cfg.byYear && typeof cfg.byYear === 'object') {
        if (cfg.byYear[year] !== undefined) return cfg.byYear[year];
        const currYear = currentDate.getFullYear();
        if (year === maxYear && cfg.byYear[currYear] !== undefined) {
            return cfg.byYear[currYear];
        }
        return null;
    }
    return cfg;
};

const getCategoryBudgetStatus = (catObj, subObj = null, monthIndex = null, year = null) => {
    const mIdx = monthIndex !== null ? monthIndex : currentDate.getMonth();
    const y = year !== null ? year : (typeof viewDate !== 'undefined' && viewDate ? viewDate.getFullYear() : currentDate.getFullYear());
    const isBeyondHorizon = y > getMaxBudgetProjectionYear();
    const isIncomeCat = Array.isArray(financeData.categories?.income) && financeData.categories.income.includes(catObj);
    const activeSubcatNames = new Set(
        Array.isArray(catObj.subcategories) ? catObj.subcategories.filter(s => !s.isArchived).map(s => s.name) : []
    );

    const calcUnassignedReservedSubsForMonth = (targetMIdx) => {
        if (isIncomeCat || (subObj && subObj.name !== 'General')) return 0;
        const mStartIso = `${y}-${String(targetMIdx + 1).padStart(2, '0')}-01`;
        let total = 0;
        (financeData.subscriptions || []).forEach(sub => {
            if (sub.status !== 'active' || sub.type === 'income' || !sub.reserveInBudget) return;
            if (sub.endDate && /^\d{4}-\d{2}-\d{2}$/.test(String(sub.endDate)) && String(sub.endDate) < mStartIso) return;
            const sCat = String(sub.category || '').split('::')[0];
            if (sCat !== catObj.name) return;
            const sSub = sub.subcategory || (String(sub.category || '').includes('::') ? String(sub.category).split('::')[1] : 'General');
            // Si ya esta sincronizada a una subcategoria activa, se contabiliza en el paso 3 sin duplicar
            if (sSub && sSub !== 'General' && activeSubcatNames.has(sSub)) return;
            total = round2(total + getRecurringCycleBudgetContribution(sub, targetMIdx));
        });
        return total;
    };

    // Sumar Suscripciones Reservadas no asignadas a subcategoría (solo dentro del horizonte de 1 año)
    const reservedSubs = isBeyondHorizon ? 0 : calcUnassignedReservedSubsForMonth(mIdx);

    const allowPctBudget = !isIncomeCat
        && !subObj
        && Number(catObj?.pctOfIncome) > 0
        && (typeof hasLumenFeature !== 'function' || hasLumenFeature('budget_percent_income'));

    const resolveOwnBaseForMonthIdx = (targetMIdx) => {
        if (subObj) {
            if (subObj.isMonthly && Array.isArray(subObj.months)) {
                return round2(subObj.months[targetMIdx] || 0);
            }
            if (subObj.limit > 0 && isPeriodMatching(subObj.frequency || 'monthly', subObj.startMonth || 0, targetMIdx)) {
                return round2(subObj.limit);
            }
            return 0;
        }
        if (allowPctBudget && typeof getReferenceMonthlyIncomeForBudget === 'function') {
            const refInc = getReferenceMonthlyIncomeForBudget(y, targetMIdx);
            if (refInc > 0) {
                return round2((refInc * Number(catObj.pctOfIncome)) / 100);
            }
        }
        const cfg = resolveCategoryYearBudget(catObj.name, y);
        if (cfg) {
            if (typeof cfg === 'number') return round2(cfg);
            if (cfg.isMonthly && Array.isArray(cfg.months)) return round2(cfg.months[targetMIdx] || 0);
            return round2(cfg.general || 0);
        }
        return 0;
    };

    // 1. Calcular Límite Base propio del mes actual (Categoría padre o Subcategoría individual)
    let ownBaseLimit = isBeyondHorizon ? 0 : resolveOwnBaseForMonthIdx(mIdx);
    ownBaseLimit = round2(ownBaseLimit + reservedSubs);

    // 2. Calcular Arrastre (Rollover) propio mes a mes dentro del año fiscal (Enero -> mIdx - 1)
    let ownRolloverAmt = 0;
    const rolloverMode = subObj ? (subObj.rollover || 'none') : (catObj.rollover || 'none');
    const hasSubcats = !subObj && activeSubcatNames.size > 0;
    const expectedTxType = isIncomeCat ? 'income' : 'expense';

    if (!isBeyondHorizon && rolloverMode !== 'none' && mIdx > 0) {
        let runningRollover = 0;
        
        for (let i = 0; i < mIdx; i++) {
            const tempMonthId = `${y}-${String(i + 1).padStart(2, '0')}`;
            
            // Tope base del mes i
            let mLimit = resolveOwnBaseForMonthIdx(i);
            const mSubs = calcUnassignedReservedSubsForMonth(i);
            mLimit = round2(mLimit + mSubs);

            // Ejecución neta en el mes i (descontando reembolsos en gastos y excluyendo ventas CxC aún no cobradas)
            let mSpent = 0;
            let mRefundOffset = 0;
            financeData.transactions.forEach(t => {
                if (t.isDeleted || (t.isSharedTrip && t.paidBy === 'companion') || t.isTripIsolated || getTxMonthId(t) !== tempMonthId || t.isAdjustment || !isTxClosed(t)) return;
                if (expectedTxType === 'income' && typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) return;
                if (expectedTxType === 'expense' && (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_') || isTxPayrollDeductedNonCashExpense(t))) return;

                if (t.type === expectedTxType && t.category === catObj.name) {
                    if (expectedTxType === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) return;
                    const matchesScope = subObj
                        ? (t.subcategory === subObj.name)
                        : (!hasSubcats || !t.subcategory || t.subcategory === 'General');
                    if (matchesScope) {
                        mSpent = round2(mSpent + round2(t.amount));
                    }
                } else if (expectedTxType === 'income' && t.type === 'transfer' && typeof getTransferRealizedAllocations === 'function' && round2(t.realizedIncomeAmt || 0) > 0) {
                    getTransferRealizedAllocations(t).forEach(alloc => {
                        if (alloc.category !== catObj.name) return;
                        const matchesScope = subObj
                            ? (alloc.subcategory === subObj.name)
                            : (!hasSubcats || !alloc.subcategory || alloc.subcategory === 'General');
                        if (matchesScope) {
                            mSpent = round2(mSpent + round2(alloc.amount));
                        }
                    });
                } else if (expectedTxType === 'expense' && t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === catObj.name) {
                    const matchesRefScope = subObj
                        ? (t.refundSubcategory === subObj.name)
                        : (!hasSubcats || !t.refundSubcategory || t.refundSubcategory === 'General');
                    if (matchesRefScope) {
                        mRefundOffset = round2(mRefundOffset + round2(t.amount));
                    }
                }
            });
            mSpent = Math.max(0, round2(mSpent - mRefundOffset));

            const monthDiff = round2(mLimit + runningRollover - mSpent);

            if (rolloverMode === 'positive') {
                runningRollover = monthDiff > 0 ? monthDiff : 0;
            } else if (rolloverMode === 'both') {
                runningRollover = monthDiff;
            }
        }
        
        ownRolloverAmt = runningRollover;
    }

    const ownCurrentLimit = Math.max(0, round2(ownBaseLimit + ownRolloverAmt));

    // 3. Si es categoría padre con subcategorías, consolida su presupuesto propio + el de cada subcategoría
    if (!subObj && catObj.subcategories && catObj.subcategories.length > 0) {
        let totalBase = ownBaseLimit;
        let totalRollover = ownRolloverAmt;
        let totalCurrent = ownCurrentLimit;
        catObj.subcategories.forEach(sub => {
            if (!sub.isArchived) {
                const subSt = getCategoryBudgetStatus(catObj, sub, mIdx, y);
                totalBase = round2(totalBase + subSt.baseLimit);
                totalRollover = round2(totalRollover + subSt.rolloverAmt);
                totalCurrent = round2(totalCurrent + subSt.currentLimit);
            }
        });
        return {
            baseLimit: totalBase,
            reservedSubs,
            rolloverAmt: totalRollover,
            currentLimit: Math.max(0, totalCurrent),
            ownCurrentLimit
        };
    }

    return {
        baseLimit: ownBaseLimit,
        reservedSubs,
        rolloverAmt: ownRolloverAmt,
        currentLimit: ownCurrentLimit,
        ownCurrentLimit
    };
};

const getCategoryLimitForMonth = (catObj, monthIndex, year = null) => {
    return getCategoryBudgetStatus(catObj, null, monthIndex, year).currentLimit;
};

const getBudgetedAmountForSelection = (type, categoryName, subcategoryName, monthIndex, year = null) => {
    if (!type || type === 'transfer' || !categoryName) return 0;
    const catList = financeData.categories[type] || [];
    const catObj = catList.find(c => c.name === categoryName);
    if (!catObj) return 0;

    let subObj = null;
    if (subcategoryName && subcategoryName !== 'General' && Array.isArray(catObj.subcategories)) {
        subObj = catObj.subcategories.find(s => s.name === subcategoryName);
    }
    
    return getCategoryBudgetStatus(catObj, subObj, monthIndex, year).currentLimit;
};

const getRemainingBudgetForSelection = (type, categoryName, subcategoryName, monthId, excludeTxId = null) => {
    if (!type || type === 'transfer' || !categoryName || !monthId) {
        return { hasBudget: false, totalLimit: 0, baseLimit: 0, rolloverAmt: 0, spent: 0, remaining: 0 };
    }
    
    // ESTA LÍNEA AÍSLA EL PRESUPUESTO EN EL MODO VIAJE:
    if (type === 'expense' && financeData.tripMode && financeData.tripMode.active && financeData.tripMode.isolateBudget !== false) {
        return { hasBudget: false, totalLimit: 0, baseLimit: 0, rolloverAmt: 0, spent: 0, remaining: 0, isTripIsolated: true };
    }

    const [yStr, mStr] = monthId.split('-');
    const year = parseInt(yStr, 10);
    const monthIndex = Math.max(0, Math.min(11, parseInt(mStr, 10) - 1));

    const catList = financeData.categories[type] || [];
    const catObj = catList.find(c => c.name === categoryName);
    if (!catObj) {
        return { hasBudget: false, totalLimit: 0, baseLimit: 0, rolloverAmt: 0, spent: 0, remaining: 0 };
    }

    const hasSubcats = Array.isArray(catObj.subcategories) && catObj.subcategories.some(s => !s.isArchived);
    let subObj = null;
    if (subcategoryName && subcategoryName !== 'General' && Array.isArray(catObj.subcategories)) {
        subObj = catObj.subcategories.find(s => s.name === subcategoryName);
    }

    const status = getCategoryBudgetStatus(catObj, subObj, monthIndex, year);
    const useOwnGeneralScope = !subObj && subcategoryName === 'General' && hasSubcats && status.ownCurrentLimit > 0;
    const totalLimit = useOwnGeneralScope ? status.ownCurrentLimit : status.currentLimit;

    let spent = 0;
    let refundOffset = 0;
    financeData.transactions.forEach(t => {
        if (t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || getTxMonthId(t) !== monthId || t.isAdjustment) return;
        if (excludeTxId && String(t.id) === String(excludeTxId)) return;
        if (type === 'income' && typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) return;
        if (type === 'expense' && (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_') || isTxPayrollDeductedNonCashExpense(t))) return;

        if (t.type === type && t.category === categoryName) {
            if (type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) return;
            let matchesSub = true;
            if (subObj) {
                matchesSub = (t.subcategory === subObj.name);
            } else if (useOwnGeneralScope) {
                matchesSub = (!t.subcategory || t.subcategory === 'General');
            }
            if (matchesSub) {
                const val = t.status === 'pending' ? round2(t.budgetedAmount || t.amount) : round2(t.amount);
                spent = round2(spent + val);
            }
        } else if (type === 'income' && t.type === 'transfer' && isTxClosed(t) && typeof getTransferRealizedAllocations === 'function' && round2(t.realizedIncomeAmt || 0) > 0) {
            getTransferRealizedAllocations(t).forEach(alloc => {
                if (alloc.category !== categoryName) return;
                let matchesSub = true;
                if (subObj) {
                    matchesSub = (alloc.subcategory === subObj.name);
                } else if (useOwnGeneralScope) {
                    matchesSub = (!alloc.subcategory || alloc.subcategory === 'General');
                }
                if (matchesSub) {
                    spent = round2(spent + round2(alloc.amount));
                }
            });
        } else if (type === 'expense' && t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === categoryName) {
            let matchesRefSub = true;
            if (subObj) {
                matchesRefSub = (t.refundSubcategory === subObj.name);
            } else if (useOwnGeneralScope) {
                matchesRefSub = (!t.refundSubcategory || t.refundSubcategory === 'General');
            }
            if (matchesRefSub) {
                const val = t.status === 'pending' ? round2(t.budgetedAmount || t.amount) : round2(t.amount);
                refundOffset = round2(refundOffset + val);
            }
        }
    });

    spent = Math.max(0, round2(spent - refundOffset));
    const remaining = Math.max(0, round2(totalLimit - spent));
    return {
        hasBudget: totalLimit > 0,
        totalLimit,
        baseLimit: status.baseLimit,
        rolloverAmt: status.rolloverAmt,
        spent,
        remaining
    };
};

const isTxRefundAdjustment = (t) => {
    if (!t || t.isDeleted || t.isAdjustment || t.type !== 'income') return false;
    if (String(t.account || '').startsWith('CxC_')) return false;
    if (t.isRefund || t.refundCategory) return true;
    const subClean = normalizeCategoryName(stripLeadingEmoji(t.subcategory || ''));
    return /\b(reembolso|devolucion|cashback)\b/.test(subClean);
};

const findPossibleDuplicateTransaction = ({ type, accountId, amountCop, dateStr, excludeTxId = null }) => {
    const amt = round2(amountCop || 0);
    if (!type || type === 'transfer' || !accountId || amt <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) {
        return null;
    }

    const matches = (financeData.transactions || []).filter(t => {
        if (t.isDeleted || t.isAdjustment || !isTxClosed(t)) return false;
        if (excludeTxId && String(t.id) === String(excludeTxId)) return false;
        if (t.type !== type || String(t.account) !== String(accountId)) return false;
        if (Math.abs(round2(t.amount || 0) - amt) > 0.01) return false;
        const txDate = getTxEffectiveDateObj(t, new Date(`${dateStr}T12:00:00`)).toLocaleDateString('en-CA');
        return txDate === dateStr;
    });

    if (matches.length === 0) return null;
    const latest = matches[matches.length - 1];
    return {
        count: matches.length,
        txId: latest.id,
        description: stripLeadingEmoji(latest.description || latest.category || 'Movimiento'),
        date: latest.date || dateStr,
        amount: round2(latest.amount || 0)
    };
};

const parseBankNotificationText = (rawText) => {
    const clean = String(rawText || '').replace(/\s+/g, ' ').trim();
    if (!clean) return { amount: 0, merchant: '', currency: 'COP', accountHint: '', inferredType: 'expense', dateStr: '' };

    const parseBankNumber = (rawNum) => {
        const s = String(rawNum || '').trim();
        if (!s) return 0;
        // Formato US/Banco: 48,500.00 o 1,250,000.50 (coma miles, punto decimales)
        if (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(s)) {
            return round2(parseFloat(s.replace(/,/g, '')) || 0);
        }
        // Formato decimal con punto sin miles: 48500.50
        if (/^\d+\.\d{1,2}$/.test(s)) {
            return round2(parseFloat(s) || 0);
        }
        return parseMoneyInput(s);
    };

    const inferredType = /\b(recibiste|transferencia\s+recibida|abono|consignacion|consignación|ingreso|devolucion|devolución|reembolso)\b/i.test(clean)
        ? 'income'
        : 'expense';

    let currency = 'COP';
    let amount = 0;

    const fxMatch = clean.match(/\b(USD|US\$|EUR)\s*([0-9]{1,3}(?:[.,][0-9]{3})*(?:[.,][0-9]{1,2})?|[0-9]+(?:[.,][0-9]{1,2})?)\b/i);
    if (fxMatch) {
        currency = fxMatch[1].toUpperCase().startsWith('US') ? 'USD' : 'EUR';
        amount = parseBankNumber(fxMatch[2]);
    } else {
        const copCandidates = [];
        const regex = /(?:COP|\$)\s*([0-9]{1,3}(?:[.,][0-9]{3})*(?:[.,][0-9]{1,2})?|[0-9]+(?:[.,][0-9]{1,2})?)/gi;
        let m;
        while ((m = regex.exec(clean)) !== null) {
            const val = parseBankNumber(m[1]);
            if (val > 0) copCandidates.push(val);
        }
        if (copCandidates.length > 0) {
            amount = copCandidates[0];
        } else {
            const fallbackNum = clean.match(/\b([0-9]{1,3}(?:[.,][0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{4,}(?:[.,][0-9]{1,2})?)\b/);
            if (fallbackNum) amount = parseBankNumber(fallbackNum[1]);
        }
    }

    let dateStr = '';
    const dmyMatch = clean.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
    const ymdMatch = clean.match(/\b(20\d{2})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/);
    if (ymdMatch) {
        const [, y, mo, da] = ymdMatch;
        if (Number(mo) >= 1 && Number(mo) <= 12 && Number(da) >= 1 && Number(da) <= 31) {
            dateStr = `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
        }
    } else if (dmyMatch) {
        const [, da, mo, y] = dmyMatch;
        if (Number(mo) >= 1 && Number(mo) <= 12 && Number(da) >= 1 && Number(da) <= 31) {
            dateStr = `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
        }
    }

    let merchant = '';
    const prepMatch = clean.match(/\b(?:en|a|hacia|por\s+compra\s+en|compra\s+en|pago\s+en|retiro\s+en)\s+([A-ZÁÉÍÓÚÑ0-9&.,\-\s]{2,42}?)(?=\s+(?:el\s+\d|por\s+\$|con\s+(?:tu|su|la|el|tarjeta|cuenta|nequi|bancolombia|daviplata|nu)|ref\.?|aprobacion|aprobación|\d{2}\/\d{2}|$))/i);
    if (prepMatch && prepMatch[1]) {
        merchant = prepMatch[1].replace(/[.,;:\s]+$/g, '').trim();
    }

    let accountHint = '';
    if (/\bnequi\b/i.test(clean)) accountHint = 'Nequi';
    else if (/\bdaviplata\b/i.test(clean)) accountHint = 'DaviPlata';
    else if (/\bbancolombia\b/i.test(clean)) accountHint = 'Bancolombia';
    else if (/\bnu\b/i.test(clean)) accountHint = 'Nu';
    else if (/\bdavivienda\b/i.test(clean)) accountHint = 'Davivienda';
    else if (/\bfalabella\b/i.test(clean)) accountHint = 'Falabella';
    else if (/\btarjeta\b|\btc\b|\bcr[eé]dito\b/i.test(clean)) accountHint = 'Tarjeta';

    return {
        amount: round2(amount || 0),
        merchant: merchant.slice(0, 80),
        currency,
        accountHint,
        inferredType,
        dateStr
    };
};

const computeUnassignedPreviousSurplus = (refDate = currentDate) => {
    if (financeData.isDemoMode) return { available: false };

    const currMonthId = getMonthId(refDate);
    const [cy, cm] = currMonthId.split('-').map(Number);
    const prevDate = new Date(cy, cm - 2, 1);
    const prevMonthId = getMonthId(prevDate);
    const alertDismissId = `surplus_assign_${prevMonthId}`;

    if (Array.isArray(financeData.dismissedAlerts) && financeData.dismissedAlerts.includes(alertDismissId)) {
        return { available: false };
    }

    const prevFlow = getMonthlyFlow(prevMonthId, false);
    if (prevFlow.inc <= 0 || prevFlow.net <= 0) {
        return { available: false };
    }

    // Descontar excedentes de ese cierre que ya se hayan transferido este mes
    let alreadyAssigned = 0;
    (financeData.transactions || []).forEach(t => {
        if (!t.isDeleted && isTxClosed(t) && getTxMonthId(t) === currMonthId && t.type === 'transfer') {
            if (t.surplusSourceMonth === prevMonthId || /excedente|sobrante/i.test(t.description || '')) {
                alreadyAssigned = round2(alreadyAssigned + round2(t.amount || 0));
            }
        }
    });

    const rawSurplus = round2(prevFlow.net - alreadyAssigned);
    if (rawSurplus < 10000) return { available: false };

    const currSnap = computeBalancesUpTo(currMonthId);
    let liquidNow = 0;
    (financeData.customAccounts || []).forEach(a => {
        if (a.category === 'asset' && !a.id.startsWith('CxC_') && a.excludeFromLiquidity !== true) {
            liquidNow = round2(liquidNow + round2(currSnap.bals[a.id] || 0));
        }
    });
    if (liquidNow <= 0) return { available: false };

    const safeInfo = computeSafeToSpendToday(currMonthId, currSnap);
    const suggestedAmount = round2(Math.min(rawSurplus, safeInfo.safeToSpend > 0 ? safeInfo.safeToSpend : liquidNow));
    if (suggestedAmount < 5000) return { available: false };

    // Elegir bolsillo sugerido (el más cercano a su meta o el primero activo)
    let targetPocket = null;
    (financeData.pockets || []).forEach(p => {
        const m = computePocketMetrics(p);
        if (!targetPocket) targetPocket = { id: p.id, name: stripLeadingEmoji(p.name) };
        if (m.goal > 0 && m.remaining > 0) {
            const pct = m.balance / m.goal;
            if (!targetPocket.pct || pct > targetPocket.pct) {
                targetPocket = { id: p.id, name: stripLeadingEmoji(p.name), pct };
            }
        }
    });

    // Elegir deuda con mayor tasa efectiva anual si tiene saldos pendientes
    const activeDebts = (financeData.customAccounts || [])
        .filter(a => (a.category === 'credit_card' || a.category === 'debt') && round2(currSnap.bals[a.id] || 0) > 0)
        .map(a => {
            const rawR = parseFloat(a.category === 'debt' ? a.debtRate : a.rate) || 0;
            const rType = a.category === 'debt' ? a.debtRateType : a.rateType;
            const ea = rawR <= 0 ? 0 : (rType === 'monthly' ? (Math.pow(1 + rawR / 100, 12) - 1) * 100 : rawR);
            return { id: a.id, name: stripLeadingEmoji(a.name), bal: round2(currSnap.bals[a.id]), ea };
        })
        .sort((a, b) => b.ea - a.ea || b.bal - a.bal);

    const prevMonthLabel = prevDate.toLocaleDateString('es-CO', { month: 'long' });
    const prevMonthCap = prevMonthLabel.charAt(0).toUpperCase() + prevMonthLabel.slice(1);

    return {
        available: true,
        alertDismissId,
        prevMonthId,
        prevMonthCap,
        rawSurplus,
        suggestedAmount,
        targetPocket,
        topDebt: activeDebts[0] || null
    };
};

const adjustPocketBalance = (pocketId, delta) => {
    const pocket = financeData.pockets.find(p => String(p.id) === String(pocketId));
    if (!pocket) return;
    const cleanDelta = round2(delta);
    if (cleanDelta >= 0) {
        pocket.principal = round2((pocket.principal || 0) + cleanDelta);
    } else {
        const toDeduct = Math.abs(cleanDelta);
        if (toDeduct <= (pocket.yields || 0)) {
            pocket.yields = round2((pocket.yields || 0) - toDeduct);
        } else {
            const rem = round2(toDeduct - (pocket.yields || 0));
            pocket.yields = 0;
            pocket.principal = Math.max(0, round2((pocket.principal || 0) - rem));
        }
    }
};
const revertPocketPrincipalDeposit = (pocketId, amount) => {
    const pocket = (financeData.pockets || []).find(p => String(p.id) === String(pocketId));
    if (!pocket) return;
    const toDeduct = Math.max(0, round2(amount || 0));
    if (toDeduct <= 0) return;
    const curPrin = Math.max(0, round2(pocket.principal || 0));
    if (toDeduct <= curPrin) {
        pocket.principal = round2(curPrin - toDeduct);
    } else {
        const rem = round2(toDeduct - curPrin);
        pocket.principal = 0;
        pocket.yields = Math.max(0, round2((pocket.yields || 0) - rem));
    }
};
globalThis.revertPocketPrincipalDeposit = revertPocketPrincipalDeposit;

const _computeActiveCdtCapitalUpToDate = (cutoffIsoStr) => {
    let total = 0;
    try {
        const rawCdts = safeJsonParse(localStorage.getItem('lumen_cdts_v1'), []);
        if (Array.isArray(rawCdts)) {
            rawCdts.forEach((c) => {
                if (!c || c.estado === 'liquidado') return;
                if (cutoffIsoStr && c.fechaApertura && /^\d{4}-\d{2}-\d{2}$/.test(String(c.fechaApertura)) && String(c.fechaApertura) > cutoffIsoStr) return;
                total = round2(total + Math.max(0, round2(c.capital || 0)));
            });
        }
    } catch (_) {}
    return total;
};

const computeBalancesUpTo = (targetMonthId) => {
    const bals = {};
    financeData.customAccounts.forEach(acc => {
        bals[acc.id] = 0;
    });

    const [tY, tM] = String(targetMonthId || '').split('-').map(Number);
    const startDayCfg = typeof getMonthStartDay === 'function' ? getMonthStartDay() : 1;
    const cutoffEndObj = (tY && tM)
        ? (startDayCfg > 1 ? new Date(tY, tM - 1, startDayCfg - 1) : new Date(tY, tM, 0))
        : new Date();
    const cutoffDateStr = `${cutoffEndObj.getFullYear()}-${String(cutoffEndObj.getMonth() + 1).padStart(2, '0')}-${String(cutoffEndObj.getDate()).padStart(2, '0')}`;

    const unbornPockets = new Set();
    if (financeData.pockets) {
        financeData.pockets.forEach(p => {
            if (p.startDate && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate) && p.startDate > cutoffDateStr) {
                bals[p.id] = 0;
                unbornPockets.add(String(p.id));
            } else {
                bals[p.id] = round2((p.principal || 0) + (p.yields || 0));
            }
        });
    }

    financeData.transactions.forEach(t => {
        if (!t.isDeleted && isTxClosed(t) && getTxMonthId(t) > targetMonthId) {
            if (t.isSharedTrip && t.paidBy === 'companion') return;
            const accObj = getAccountObj(t.account);
            const toAccObj = t.toAccount ? getAccountObj(t.toAccount) : null;
            const amt = round2(t.amount);
            if (t.type === 'transfer') {
                if (accObj.category === 'pocket' && bals[t.account] !== undefined && !unbornPockets.has(String(t.account))) {
                    bals[t.account] = round2(bals[t.account] + amt);
                }
                if (toAccObj && toAccObj.category === 'pocket' && bals[t.toAccount] !== undefined && !unbornPockets.has(String(t.toAccount))) {
                    bals[t.toAccount] = round2(bals[t.toAccount] - amt);
                }
            } else if (accObj.category === 'pocket' && bals[t.account] !== undefined && !unbornPockets.has(String(t.account))) {
                if (t.type === 'income') bals[t.account] = round2(bals[t.account] - amt);
                else if (t.type === 'expense') bals[t.account] = round2(bals[t.account] + amt);
            }
        }
        if (!t.isDeleted && getTxMonthId(t) <= targetMonthId && isTxClosed(t)) {
            // Si es un gasto compartido pagado por el acompañante, NO afecta mis saldos locales
            if (t.isSharedTrip && t.paidBy === 'companion') return;

            const accObj = getAccountObj(t.account);
            const toAccObj = t.toAccount ? getAccountObj(t.toAccount) : null;
            const amt = round2(t.amount);

            if (t.type === 'income') {
                if (accObj.category !== 'pocket') {
                    if (isLiabilityCategory(accObj.category)) {
                        if (bals[t.account] !== undefined) bals[t.account] = round2(bals[t.account] - amt);
                    } else {
                        if (bals[t.account] !== undefined) bals[t.account] = round2(bals[t.account] + amt);
                    }
                }
            } else if (t.type === 'expense') {
                if (accObj.category !== 'pocket') {
                    if (isLiabilityCategory(accObj.category)) {
                        if (bals[t.account] !== undefined) bals[t.account] = round2(bals[t.account] + amt);
                    } else {
                        if (bals[t.account] !== undefined) bals[t.account] = round2(bals[t.account] - amt);
                    }
                }
            } else if (t.type === 'transfer') {
                if (accObj.category !== 'pocket') {
                    if (isLiabilityCategory(accObj.category)) {
                        if (bals[t.account] !== undefined) bals[t.account] = round2(bals[t.account] + amt);
                    } else {
                        if (bals[t.account] !== undefined) bals[t.account] = round2(bals[t.account] - amt);
                    }
                }
                if (toAccObj && toAccObj.category !== 'pocket') {
                    if (isLiabilityCategory(toAccObj.category)) {
                        if (bals[t.toAccount] !== undefined) bals[t.toAccount] = round2(bals[t.toAccount] - amt);
                    } else {
                        if (bals[t.toAccount] !== undefined) bals[t.toAccount] = round2(bals[t.toAccount] + amt);
                    }
                }
            }
        }
    });

let assetsTotal = 0, cxcTotal = 0, cardsTotal = 0, debtsTotal = 0, fixedAssetsTotal = 0, visibleFixedAssetsTotal = 0, pocketsTotal = 0;

    financeData.customAccounts.forEach(acc => {
        const accCurr = String(acc?.currency || 'COP').trim().toUpperCase();
        if ((accCurr === 'USD' || accCurr === 'EUR') && typeof computeNativeAccountBalance === 'function') {
            bals[acc.id] = computeNativeAccountBalance(acc, targetMonthId, null).copEquivalent;
        }
    });

    financeData.customAccounts.forEach(acc => {
        const b = round2(bals[acc.id] || 0);
        if (acc.category === 'credit_card') {
            cardsTotal = round2(cardsTotal + b);
        } else if (acc.category === 'debt') {
            debtsTotal = round2(debtsTotal + b);
        } else {
            if (acc.id.startsWith('CxC_')) {
                cxcTotal = round2(cxcTotal + b);
            } else {
                assetsTotal = round2(assetsTotal + b);
            }
        }
    });

    if (financeData.fixedAssets) {
        financeData.fixedAssets.forEach(fa => {
            if (fa.status === 'active') {
                if (fa.purchaseDate && /^\d{4}-\d{2}-\d{2}$/.test(fa.purchaseDate) && fa.purchaseDate > cutoffDateStr) return;
                fixedAssetsTotal = round2(fixedAssetsTotal + round2(fa.currentValue || 0));
                if (fa.showInBalance !== false) {
                    visibleFixedAssetsTotal = round2(visibleFixedAssetsTotal + round2(fa.currentValue || 0));
                }
            }
        });
    }

    let allPocketsTotal = 0;
    if (financeData.pockets) {
        financeData.pockets.forEach(p => {
            const pBal = Math.max(0, round2(bals[p.id] !== undefined ? bals[p.id] : ((p.principal || 0) + (p.yields || 0))));
            bals[p.id] = pBal;
            allPocketsTotal = round2(allPocketsTotal + pBal);
            if (!p.excludeFromBalance) {
                pocketsTotal = round2(pocketsTotal + pBal);
            }
        });
    }

    const cdtTotal = _computeActiveCdtCapitalUpToDate(cutoffDateStr);
    const liabilitiesTotal = round2(cardsTotal + debtsTotal);
    const netWorth = round2(assetsTotal + cxcTotal + visibleFixedAssetsTotal + pocketsTotal + cdtTotal - liabilitiesTotal);

    return {
        bals,
        assetsTotal,
        cxcTotal,
        cardsTotal,
        debtsTotal,
        liabilitiesTotal,
        fixedAssetsTotal,
        visibleFixedAssetsTotal,
        pocketsTotal,
        allPocketsTotal,
        cdtTotal,
        netWorth
    };
};

// --- FASE 5A: HOJA DE BALANCE HISTÓRICA POR FECHA EXACTA (YYYY-MM-DD) ---
const toLocalIsoDateStr = (d = new Date()) => {
    const dt = (d instanceof Date && !Number.isNaN(d.getTime())) ? d : new Date();
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

const computeBalancesUpToDate = (targetDateStr) => {
    const todayStr = toLocalIsoDateStr(new Date());
    const cleanDateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(targetDateStr || ''))
        ? String(targetDateStr)
        : todayStr;

    const bals = {};
    financeData.customAccounts.forEach(acc => { bals[acc.id] = 0; });

    const pocketBals = {};
    const unbornPockets = new Set();
    if (financeData.pockets) {
        financeData.pockets.forEach(p => {
            if (p.startDate && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate) && p.startDate > cleanDateStr) {
                pocketBals[p.id] = 0;
                unbornPockets.add(String(p.id));
            } else {
                pocketBals[p.id] = round2((p.principal || 0) + (p.yields || 0));
            }
        });
    }

    financeData.transactions.forEach(t => {
        if (t.isDeleted || !isTxClosed(t)) return;
        if (t.isSharedTrip && t.paidBy === 'companion') return;

        const txDateStr = toLocalIsoDateStr(getTxEffectiveDateObj(t, currentDate));
        const accObj = getAccountObj(t.account);
        const toAccObj = t.toAccount ? getAccountObj(t.toAccount) : null;
        const amt = round2(t.amount);

        // 1. Cuentas de activos, tarjetas, deudas y CxC: acumular todo hasta <= targetDateStr
        if (txDateStr <= cleanDateStr) {
            if (t.type === 'income') {
                if (accObj.category !== 'pocket' && bals[t.account] !== undefined) {
                    bals[t.account] = isLiabilityCategory(accObj.category)
                        ? round2(bals[t.account] - amt)
                        : round2(bals[t.account] + amt);
                }
            } else if (t.type === 'expense') {
                if (accObj.category !== 'pocket' && bals[t.account] !== undefined) {
                    bals[t.account] = isLiabilityCategory(accObj.category)
                        ? round2(bals[t.account] + amt)
                        : round2(bals[t.account] - amt);
                }
            } else if (t.type === 'transfer') {
                if (accObj.category !== 'pocket' && bals[t.account] !== undefined) {
                    bals[t.account] = isLiabilityCategory(accObj.category)
                        ? round2(bals[t.account] + amt)
                        : round2(bals[t.account] - amt);
                }
                if (toAccObj && toAccObj.category !== 'pocket' && bals[t.toAccount] !== undefined) {
                    bals[t.toAccount] = isLiabilityCategory(toAccObj.category)
                        ? round2(bals[t.toAccount] - amt)
                        : round2(bals[t.toAccount] + amt);
                }
            }
        }

        // 2. Bolsillos: revertir movimientos posteriores a targetDateStr para reconstruir su saldo ese día
        if (txDateStr > cleanDateStr) {
           if (t.type === 'transfer') {
                if (accObj.category === 'pocket' && pocketBals[t.account] !== undefined && !unbornPockets.has(String(t.account))) {
                    pocketBals[t.account] = round2(pocketBals[t.account] + amt);
                }
                if (toAccObj && toAccObj.category === 'pocket' && pocketBals[t.toAccount] !== undefined && !unbornPockets.has(String(t.toAccount))) {
                    pocketBals[t.toAccount] = round2(pocketBals[t.toAccount] - amt);
                }
            } else if (accObj.category === 'pocket' && pocketBals[t.account] !== undefined && !unbornPockets.has(String(t.account))) {
                if (t.type === 'income') pocketBals[t.account] = round2(pocketBals[t.account] - amt);
                else if (t.type === 'expense') pocketBals[t.account] = round2(pocketBals[t.account] + amt);
            }
        }
    });

    Object.keys(pocketBals).forEach(pid => {
        bals[pid] = Math.max(0, round2(pocketBals[pid]));
    });

    let assetsTotal = 0, cxcTotal = 0, cardsTotal = 0, debtsTotal = 0;
    let fixedAssetsTotal = 0, visibleFixedAssetsTotal = 0, pocketsTotal = 0, allPocketsTotal = 0;

    financeData.customAccounts.forEach(acc => {
        const accCurr = String(acc?.currency || 'COP').trim().toUpperCase();
        if ((accCurr === 'USD' || accCurr === 'EUR') && typeof computeNativeAccountBalance === 'function') {
            bals[acc.id] = computeNativeAccountBalance(acc, null, cleanDateStr).copEquivalent;
        }
    });

    financeData.customAccounts.forEach(acc => {
        const b = round2(bals[acc.id] || 0);
        if (acc.category === 'credit_card') cardsTotal = round2(cardsTotal + b);
        else if (acc.category === 'debt') debtsTotal = round2(debtsTotal + b);
        else if (acc.id.startsWith('CxC_')) cxcTotal = round2(cxcTotal + b);
        else assetsTotal = round2(assetsTotal + b);
    });

    if (financeData.fixedAssets) {
        financeData.fixedAssets.forEach(fa => {
            if (fa.status !== 'active') return;
            if (fa.purchaseDate && /^\d{4}-\d{2}-\d{2}$/.test(fa.purchaseDate) && fa.purchaseDate > cleanDateStr) return;
            fixedAssetsTotal = round2(fixedAssetsTotal + round2(fa.currentValue || 0));
            if (fa.showInBalance !== false) {
                visibleFixedAssetsTotal = round2(visibleFixedAssetsTotal + round2(fa.currentValue || 0));
            }
        });
    }

    if (financeData.pockets) {
        financeData.pockets.forEach(p => {
            const pBal = Math.max(0, round2(pocketBals[p.id] || 0));
            allPocketsTotal = round2(allPocketsTotal + pBal);
            if (!p.excludeFromBalance) pocketsTotal = round2(pocketsTotal + pBal);
        });
    }

    const cdtTotal = _computeActiveCdtCapitalUpToDate(cleanDateStr);
    const liabilitiesTotal = round2(cardsTotal + debtsTotal);
    const netWorth = round2(assetsTotal + cxcTotal + visibleFixedAssetsTotal + pocketsTotal + cdtTotal - liabilitiesTotal);

    return {
        dateStr: cleanDateStr,
        bals,
        assetsTotal,
        cxcTotal,
        cardsTotal,
        debtsTotal,
        liabilitiesTotal,
        fixedAssetsTotal,
        visibleFixedAssetsTotal,
        pocketsTotal,
        allPocketsTotal,
        cdtTotal,
        netWorth
    };
};

// --- FASE 5C: REBALANCEO DE PRESUPUESTO ("CUBRIR SOBREGIRO") ---
const getMonthlyBudgetRebalanceCandidates = (monthId) => {
    const [yStr, mStr] = String(monthId || getMonthId(viewDate)).split('-');
    const year = parseInt(yStr, 10) || currentDate.getFullYear();
    const mIdx = Math.max(0, Math.min(11, (parseInt(mStr, 10) || 1) - 1));

    const overBudgetCats = [];
    const donorCats = [];

    (financeData.categories?.expense || []).forEach(catObj => {
        if (catObj.isArchived) return;
        const limit = getCategoryLimitForMonth(catObj, mIdx, year);
        if (limit <= 0) return;

        let rawSpent = 0;
        let refOffset = 0;
        financeData.transactions.forEach(t => {
            if (t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || t.isAdjustment || !isTxClosed(t)) return;
            if (getTxMonthId(t) !== monthId) return;
            if (t.type === 'expense' && t.category === catObj.name) {
                rawSpent = round2(rawSpent + round2(t.amount));
            } else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === catObj.name) {
                refOffset = round2(refOffset + round2(t.amount));
            }
        });

        const spent = Math.max(0, round2(rawSpent - refOffset));
        const diff = round2(spent - limit);
        const entry = {
            name: catObj.name,
            label: typeof cleanCatName === 'function' ? cleanCatName(catObj.name) : stripLeadingEmoji(catObj.name),
            limit,
            spent,
            overrun: Math.max(0, diff),
            surplus: Math.max(0, round2(limit - spent))
        };

        if (entry.overrun > 0.01) overBudgetCats.push(entry);
        else if (entry.surplus >= 1000) donorCats.push(entry);
    });

    overBudgetCats.sort((a, b) => b.overrun - a.overrun);
    donorCats.sort((a, b) => b.surplus - a.surplus);
    return { year, mIdx, monthId, overBudgetCats, donorCats };
};

const applyBudgetRebalanceForMonth = ({ fromCatName, toCatName, amount, year, monthIndex }) => {
    const amt = round2(amount || 0);
    if (!fromCatName || !toCatName || fromCatName === toCatName || amt <= 0) {
        return { success: false, reason: 'Datos inválidos para rebalancear.' };
    }

    const yr = parseInt(year, 10) || currentDate.getFullYear();
    const mIdx = Math.max(0, Math.min(11, parseInt(monthIndex, 10) || 0));

    const ensureMonthlyArrayForCat = (catName) => {
        if (!financeData.categoryBudgets) financeData.categoryBudgets = {};
        const existing = typeof resolveCategoryYearBudget === 'function'
            ? resolveCategoryYearBudget(catName, yr)
            : financeData.categoryBudgets[catName];

        let monthsArr = Array(12).fill(0);
        let generalVal = 0;
        if (existing && typeof existing === 'object' && existing.isMonthly && Array.isArray(existing.months)) {
            monthsArr = Array.from({ length: 12 }, (_, i) => round2(existing.months[i] || 0));
            generalVal = round2(existing.general || monthsArr[mIdx] || 0);
        } else if (typeof existing === 'number') {
            generalVal = round2(existing);
            monthsArr = Array(12).fill(generalVal);
        } else if (existing && typeof existing === 'object') {
            generalVal = round2(existing.general || 0);
            monthsArr = Array(12).fill(generalVal);
        }
        return { monthsArr, generalVal };
    };

    const saveCatMonthlyForYear = (catName, monthsArr, generalVal) => {
        const curEntry = financeData.categoryBudgets[catName];
        const nextYearObj = { isMonthly: true, general: round2(generalVal), months: monthsArr };
        if (curEntry && typeof curEntry === 'object' && curEntry.byYear) {
            curEntry.byYear[yr] = nextYearObj;
            if (yr === currentDate.getFullYear()) {
                curEntry.isMonthly = true;
                curEntry.months = [...monthsArr];
            }
        } else {
            const prevYearFallback = (typeof curEntry === 'number' || (curEntry && !curEntry.byYear)) ? curEntry : null;
            financeData.categoryBudgets[catName] = {
                isMonthly: true,
                general: round2(generalVal),
                months: [...monthsArr],
                byYear: {
                    ...(prevYearFallback ? { [currentDate.getFullYear()]: prevYearFallback } : {}),
                    [yr]: nextYearObj
                }
            };
        }
    };

    const fromCatObj = (financeData.categories?.expense || []).find(c => c.name === fromCatName);
    const toCatObj = (financeData.categories?.expense || []).find(c => c.name === toCatName);
    if (!fromCatObj || !toCatObj) {
        return { success: false, reason: 'No se encontró alguna de las categorías seleccionadas.' };
    }

    const totalFromAvail = getCategoryLimitForMonth(fromCatObj, mIdx, yr);
    if (totalFromAvail < amt) {
        return { success: false, reason: 'La categoría origen no tiene suficiente cupo en este mes.' };
    }

    const fromData = ensureMonthlyArrayForCat(fromCatName);
    const toData = ensureMonthlyArrayForCat(toCatName);

    let remToDeduct = amt;
    if (fromData.monthsArr[mIdx] > 0) {
        const takenParent = Math.min(fromData.monthsArr[mIdx], remToDeduct);
        fromData.monthsArr[mIdx] = Math.max(0, round2(fromData.monthsArr[mIdx] - takenParent));
        remToDeduct = round2(remToDeduct - takenParent);
        saveCatMonthlyForYear(fromCatName, fromData.monthsArr, fromData.generalVal);
    }

    if (remToDeduct > 0 && Array.isArray(fromCatObj.subcategories)) {
        const activeSubs = fromCatObj.subcategories.filter(s => !s.isArchived);
        for (const sub of activeSubs) {
            if (remToDeduct <= 0) break;
            if (!sub.isMonthly || !Array.isArray(sub.months) || sub.months.length < 12) {
                const subMonths = Array.from({ length: 12 }, (_, i) =>
                    (sub.limit > 0 && isPeriodMatching(sub.frequency || 'monthly', sub.startMonth || 0, i))
                        ? round2(sub.limit)
                        : 0
                );
                sub.isMonthly = true;
                sub.months = subMonths;
            }
            const availSub = round2(sub.months[mIdx] || 0);
            if (availSub > 0) {
                const takenSub = Math.min(availSub, remToDeduct);
                sub.months[mIdx] = Math.max(0, round2(availSub - takenSub));
                remToDeduct = round2(remToDeduct - takenSub);
            }
        }
    }

    if (remToDeduct > 0.01) {
        return { success: false, reason: 'El cupo disponible proviene de reservas automáticas y no puede trasladarse.' };
    }

    toData.monthsArr[mIdx] = round2(toData.monthsArr[mIdx] + amt);
    saveCatMonthlyForYear(toCatName, toData.monthsArr, toData.generalVal);

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    return { success: true, amount: amt };
};

// --- FASE 5D: BUSCADOR DE AÑOS ARCHIVADOS EN SOLO LECTURA (INDEXEDDB) ---
const searchArchivedTransactions = async ({ query = '', year = 'all', type = 'all' } = {}) => {
    const allArchived = await getArchivedTransactions(null);
    const yearsSet = new Set();
    allArchived.forEach(t => {
        const yStr = String(getTxMonthId(t) || '').slice(0, 4);
        if (/^\d{4}$/.test(yStr)) yearsSet.add(yStr);
    });
    const yearsAvailable = Array.from(yearsSet).sort((a, b) => Number(b) - Number(a));

    const q = String(query || '').trim().toLowerCase();
    const filtered = allArchived.filter(t => {
        if (year !== 'all' && !String(getTxMonthId(t) || '').startsWith(`${year}-`)) return false;
        if (type !== 'all' && t.type !== type) return false;
        if (!q) return true;

        const accName = stripLeadingEmoji(getAccountObj(t.account).name || '');
        const tagsStr = Array.isArray(t.tags) ? t.tags.map(tg => `#${tg}`).join(' ') : '';
        const haystack = `${t.description || ''} ${t.merchant || ''} ${t.category || ''} ${t.subcategory || ''} ${accName} ${tagsStr} ${t.date || ''} ${t.amount || ''}`.toLowerCase();
        return haystack.includes(q);
    }).sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));

    let totalIn = 0;
    let totalOut = 0;
    filtered.forEach(t => {
        const amt = round2(t.amount || 0);
        if (t.type === 'income') totalIn = round2(totalIn + amt);
        else if (t.type === 'expense') totalOut = round2(totalOut + amt);
    });

    return {
        totalArchivedCount: allArchived.length,
        totalFound: filtered.length,
        totalIn,
        totalOut,
        yearsAvailable,
        items: filtered.slice(0, 120)
    };
};

// --- FASE 6B: AGENDA ANUAL EN ACTIVOS FIJOS (SOAT, TECNO, PREDIAL, VEHICULAR) ---
const computeAssetObligationMetrics = (ob, refDate = currentDate) => {
    const today = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
    const amt = Math.max(0, round2(ob?.estimatedAmount || 0));
    const discPct = Math.max(0, Math.min(50, parseFloat(ob?.discountPct) || 0));
    const discAmount = discPct > 0 ? round2(amt * (1 - discPct / 100)) : amt;
    const discSaving = round2(amt - discAmount);

    const parseYmd = (str) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(str || ''))) return null;
        const [y, m, d] = String(str).split('-').map(Number);
        return new Date(y, m - 1, d);
    };

    const dueDt = parseYmd(ob?.dueDate);
    const discDt = parseYmd(ob?.discountDate);
    const dueYear = dueDt ? dueDt.getFullYear() : today.getFullYear();
    const isPaidForYear = Number(ob?.lastPaidYear) === dueYear;

    const daysToDue = dueDt ? Math.round((dueDt - today) / 86400000) : null;
    const daysToDiscount = (discDt && discPct > 0) ? Math.round((discDt - today) / 86400000) : null;
    const hasActiveDiscount = daysToDiscount !== null && daysToDiscount >= 0 && (daysToDue === null || daysToDue >= daysToDiscount) && !isPaidForYear;

    const effectiveTargetDate = hasActiveDiscount ? discDt : dueDt;
    const effectiveTargetAmount = hasActiveDiscount ? discAmount : amt;
    const daysToTarget = effectiveTargetDate ? Math.max(0, Math.round((effectiveTargetDate - today) / 86400000)) : 365;
    const monthsLeft = Math.max(1, Math.ceil(daysToTarget / 30));
    const suggestedMonthlySave = isPaidForYear ? 0 : round2(effectiveTargetAmount / monthsLeft);

    let status = 'ok';
    if (isPaidForYear) status = 'paid';
    else if (daysToDue !== null && daysToDue < 0) status = 'overdue';
    else if ((daysToDue !== null && daysToDue <= 30) || (hasActiveDiscount && daysToDiscount <= 15)) status = 'urgent';
    else if (daysToDue !== null && daysToDue <= 60) status = 'soon';

    return {
        amt,
        discPct,
        discAmount,
        discSaving,
        dueYear,
        daysToDue,
        daysToDiscount,
        hasActiveDiscount,
        effectiveTargetAmount,
        monthsLeft,
        suggestedMonthlySave,
        isPaidForYear,
        status
    };
};

const getAllUpcomingAssetObligations = (daysWindow = 60, refDate = currentDate) => {
    const items = [];
    (financeData.fixedAssets || []).filter(a => a.status === 'active').forEach(asset => {
        (asset.annualObligations || []).forEach(ob => {
            const m = computeAssetObligationMetrics(ob, refDate);
            if (!m.isPaidForYear && m.daysToDue !== null && m.daysToDue <= daysWindow) {
                items.push({ assetId: asset.id, assetName: asset.name, obligation: ob, metrics: m });
            }
        });
    });
    return items.sort((a, b) => (a.metrics.daysToDue ?? 9999) - (b.metrics.daysToDue ?? 9999));
};

// --- 7. FLUJO MENSUAL, FECHA EFECTIVA Y REVERSIÓN DE TRANSFERENCIAS ---
const isTransferCountedAsFlowExpense = (t) => {
    if (!t || t.type !== 'transfer' || t.isDeleted || t.isAdjustment) return false;
    if (typeof hasLumenFeature === 'function' && !hasLumenFeature('transfer_as_expense_cfg')) return false;
    const fromAcc = typeof getAccountObj === 'function' ? getAccountObj(t.account) : null;
    const toAcc = (t.toAccount && typeof getAccountObj === 'function') ? getAccountObj(t.toAccount) : null;
    if (!fromAcc || !toAcc) return false;
    const fromIsLiquid = fromAcc.category === 'asset' && !String(fromAcc.id).startsWith('CxC_') && fromAcc.excludeFromLiquidity !== true;
    const toIsConfiguredIlliquid = toAcc.category === 'asset' && !String(toAcc.id).startsWith('CxC_') && toAcc.excludeFromLiquidity === true && toAcc.transferAsExpense === true;
    return Boolean(fromIsLiquid && toIsConfiguredIlliquid);
};

const isTransferCountedAsFlowIncome = (t) => {
    if (!t || t.type !== 'transfer' || t.isDeleted || t.isAdjustment) return false;
    if (typeof hasLumenFeature === 'function' && !hasLumenFeature('transfer_as_expense_cfg')) return false;
    const fromAcc = typeof getAccountObj === 'function' ? getAccountObj(t.account) : null;
    const toAcc = (t.toAccount && typeof getAccountObj === 'function') ? getAccountObj(t.toAccount) : null;
    if (!fromAcc || !toAcc) return false;
    const fromIsConfiguredIlliquid = fromAcc.category === 'asset' && !String(fromAcc.id).startsWith('CxC_') && fromAcc.excludeFromLiquidity === true && fromAcc.transferAsExpense === true;
    const toIsLiquid = toAcc.category === 'asset' && !String(toAcc.id).startsWith('CxC_') && toAcc.excludeFromLiquidity !== true;
    return Boolean(fromIsConfiguredIlliquid && toIsLiquid);
};
globalThis.isTransferCountedAsFlowIncome = isTransferCountedAsFlowIncome;

const formatForeignCurrency = (amount, currCode = 'USD') => {
    const code = String(currCode || 'USD').trim().toUpperCase();
    const sym = code === 'EUR' ? '€ ' : (code === 'USD' ? 'US$ ' : `${code} `);
    if (typeof isPrivacyMode !== 'undefined' && isPrivacyMode) return `${sym}••••`;
    const val = round2(Number(amount) || 0);
    const absFmt = Math.abs(val).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${val < 0 ? '-' : ''}${sym}${absFmt}`;
};

const computeNativeAccountBalance = (acc, targetMonthId = null, targetDateStr = null) => {
    const code = String(acc?.currency || 'COP').trim().toUpperCase();
    if (!acc || code === 'COP') {
        const copBal = round2((typeof currentBalances !== 'undefined' ? currentBalances[acc?.id] : 0) || 0);
        return { currency: 'COP', nativeBalance: copBal, copEquivalent: copBal, rateUsed: 1 };
    }
    const fallbackRate = Number(financeData?.exchangeRates?.[code]) || (code === 'EUR' ? 4420 : 4150);
    const isLiab = typeof isLiabilityCategory === 'function' ? isLiabilityCategory(acc.category) : false;
    const accIdStr = String(acc.id);
    let nativeBal = 0;

    (financeData?.transactions || []).forEach((t) => {
        if (!t || t.isDeleted || !isTxClosed(t)) return;
        if (t.isSharedTrip && t.paidBy === 'companion') return;
        if (targetMonthId && getTxMonthId(t) > targetMonthId) return;
        if (targetDateStr && toLocalIsoDateStr(getTxEffectiveDateObj(t, currentDate)) > targetDateStr) return;
        const fromMatch = String(t.account) === accIdStr;
        const toMatch = Boolean(t.toAccount && String(t.toAccount) === accIdStr);
        if (!fromMatch && !toMatch) return;

        let txNative = 0;
        if (String(t.originalCurrency || '').toUpperCase() === code && Number(t.originalAmount) > 0) {
            txNative = round2(t.originalAmount);
        } else {
            const effRate = (Number(t.exchangeRateApplied) > 0) ? Number(t.exchangeRateApplied) : fallbackRate;
            txNative = effRate > 0 ? round2(round2(t.amount) / effRate) : 0;
        }

        if (t.type === 'income' && fromMatch) {
            nativeBal = isLiab ? round2(nativeBal - txNative) : round2(nativeBal + txNative);
        } else if (t.type === 'expense' && fromMatch) {
            nativeBal = isLiab ? round2(nativeBal + txNative) : round2(nativeBal - txNative);
        } else if (t.type === 'transfer') {
            if (fromMatch) nativeBal = isLiab ? round2(nativeBal + txNative) : round2(nativeBal - txNative);
            if (toMatch) nativeBal = isLiab ? round2(nativeBal - txNative) : round2(nativeBal + txNative);
        }
    });

    return {
        currency: code,
        nativeBalance: round2(nativeBal),
        copEquivalent: round2(nativeBal * fallbackRate),
        rateUsed: fallbackRate
    };
};

globalThis.formatForeignCurrency = formatForeignCurrency;
globalThis.computeNativeAccountBalance = computeNativeAccountBalance;

const isTxPayrollDeductedNonCashExpense = (t) => {
    if (!t || t.type !== 'expense') return false;
    if (String(t.account || '') === '__PAYROLL_DEDUCTION__') return true;
    if (t.isPayrollLibranzaChild) return true;
    const desc = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(t.description || '') : String(t.description || '');
    if (/^(?:Intereses(?:\s+y\s+Seguros)?|Seguros\s*\/\s*Cargos|Fianza\s*\/\s*Cargos)\s+Libranza\b/i.test(desc)) {
        const acc = typeof getAccountObj === 'function' ? getAccountObj(t.account) : null;
        if (acc?.category === 'debt') return true;
    }
    return false;
};
globalThis.isTxPayrollDeductedNonCashExpense = isTxPayrollDeductedNonCashExpense;

const getMonthlyFlow = (targetMonthId, includePending = false, flowOpts = null) => {
    let inc = 0, exp = 0, refunds = 0;
    const useCardPaymentCashMode = Boolean(
        flowOpts
        && flowOpts.cardMode === 'payment'
        && (typeof hasLumenFeature !== 'function' || hasLumenFeature('card_view_mode_toggle'))
    );

    financeData.transactions.forEach(t => {
        if (t.isDeleted || (t.isSharedTrip && t.paidBy === 'companion') || t.isTripIsolated || t.isAdjustment) return;
        if (typeof isTxExcludedFromGlobalStats === 'function' && isTxExcludedFromGlobalStats(t)) return;
        const effectiveFlowMonthId = (t.type === 'income' && !t.isRefund && typeof getTxBudgetMonthId === 'function')
            ? getTxBudgetMonthId(t)
            : getTxMonthId(t);
        if (effectiveFlowMonthId !== targetMonthId) return;

        if (t.type === 'transfer') {
                if (isTxClosed(t)) {
                    const realized = round2(t.realizedIncomeAmt || 0);
                    if (realized > 0) inc = round2(inc + realized);
                }
                if (includePending || isTxClosed(t)) {
                    const isPendTr = t.status === 'pending';
                    const pendEx = isPendTr ? round2(t.extraCharges || 0) : 0;
                    const trVal = isPendTr
                        ? ((pendEx > 0 && round2(t.amount) > 0) ? round2(t.amount) : round2(t.budgetedAmount || t.amount))
                        : round2(t.amount);
                    const isRealOrigin = String(t.account || '') !== '__PAYROLL_DEDUCTION__' && !String(t.account || '').startsWith('CxC_');
                    if (isTransferCountedAsFlowExpense(t)) {
                        exp = round2(exp + trVal + pendEx);
                    } else if (isTransferCountedAsFlowIncome(t)) {
                        inc = round2(inc + trVal);
                    } else if (useCardPaymentCashMode && t.toAccount) {
                        const toAccObj = getAccountObj(t.toAccount);
                        const fromAccObj = getAccountObj(t.account);
                        if (toAccObj?.category === 'credit_card' && fromAccObj?.category === 'asset' && !fromAccObj.isVirtualPayroll) {
                            exp = round2(exp + trVal + round2(t.extraCharges || 0));
                        } else if (isPendTr && pendEx > 0 && isRealOrigin) {
                            exp = round2(exp + pendEx);
                        }
                    } else if (isPendTr && pendEx > 0 && isRealOrigin) {
                        exp = round2(exp + pendEx);
                    }
                }
                return;
            }

            if (includePending || isTxClosed(t)) {
                const pendSur = (t.status === 'pending' && t.type === 'expense') ? round2(t.surchargeAmount || 0) : 0;
                const val = t.status === 'pending'
                    ? ((pendSur > 0 && round2(t.amount) > 0) ? round2(round2(t.amount) + pendSur) : round2(t.budgetedAmount || t.amount))
                    : round2(t.amount);
            if (t.type === 'income') {
                if (isCreditSaleTx(t) || String(t.account || '').startsWith('CxC_')) return;
                if (typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) {
                    refunds = round2(refunds + val);
                } else {
                    inc = round2(inc + val);
                }
            } else if (t.type === 'expense') {
                if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_') || isTxPayrollDeductedNonCashExpense(t)) return;
                if (useCardPaymentCashMode && getAccountObj(t.account)?.category === 'credit_card') return;
                exp = round2(exp + val);
            }
        }
    });

    if (includePending) {
        const currMId = getMonthId(currentDate);
        const cxcIds = new Set();
        (financeData.customAccounts || []).forEach(a => {
            if (String(a?.id || '').startsWith('CxC_') && a.id !== 'CxC_Gastos_Acompanante') cxcIds.add(String(a.id));
        });

        cxcIds.forEach(cxcId => {
            const ledger = computeCxcLedgerState(cxcId);
            if (ledger.pendingSaleAmt <= 0) return;

            let remSalePool = ledger.pendingSaleAmt;
            const pendingTransfers = (financeData.transactions || [])
                .filter(t => !t.isDeleted && t.status === 'pending' && t.type === 'transfer' && String(t.account) === cxcId && isCxcLiquidDestination(t.toAccount))
                .sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));

            pendingTransfers.forEach(pt => {
                if (remSalePool <= 0) return;
                const ptAmt = round2(pt.budgetedAmount || pt.amount || 0);
                const salePortion = round2(Math.min(remSalePool, ptAmt));
                remSalePool = round2(remSalePool - salePortion);
                if (getTxMonthId(pt) === targetMonthId && salePortion > 0) {
                    inc = round2(inc + salePortion);
                }
            });

            if (remSalePool > 0) {
                const accObj = getAccountObj(cxcId);
                const accDue = String(accObj?.cxcDueDate || accObj?.dueDate || '').trim();
                ledger.openTranches.filter(tr => tr.kind === 'sale' && tr.rem > 0).forEach(tr => {
                    if (remSalePool <= 0) return;
                    const chunk = round2(Math.min(remSalePool, tr.rem));
                    const effDue = /^\d{4}-\d{2}-\d{2}$/.test(accDue) ? accDue : tr.dueDate;
                    let expectedMId = getTxMonthId(tr.tx);
                    if (/^\d{4}-\d{2}-\d{2}$/.test(effDue)) {
                        const [dy, dm, dd] = effDue.split('-').map(Number);
                        const dueMId = getMonthId(new Date(dy, dm - 1, dd, 12, 0, 0));
                        expectedMId = dueMId < currMId ? currMId : dueMId;
                    }
                    if (expectedMId === targetMonthId) {
                        inc = round2(inc + chunk);
                    }
                    remSalePool = round2(remSalePool - chunk);
                });
            }
        });
    }

    exp = Math.max(0, round2(exp - refunds));
    return { inc, exp, net: round2(inc - exp) };
};

const getTxEffectiveDateObj = (t, fallbackDate = currentDate) => {
    const rawTs = Number(t?.id);
    if (Number.isFinite(rawTs) && rawTs > 946684800000) return new Date(rawTs);
    if (t?.monthId && /^\d{4}-\d{2}$/.test(t.monthId)) {
        const [y, m] = t.monthId.split('-').map(Number);
        return new Date(y, m - 1, 1, 12, 0, 0);
    }
    return new Date(fallbackDate);
};

const getTxAccountingDateObj = (t, fallbackDate = currentDate) => {
    const rawPost = String(t?.postingDate || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawPost)) {
        const [py, pm, pd] = rawPost.split('-').map(Number);
        if (py >= 2000 && pm >= 1 && pm <= 12 && pd >= 1 && pd <= 31) {
            return new Date(py, pm - 1, pd, 12, 0, 0);
        }
    }
    return getTxEffectiveDateObj(t, fallbackDate);
};

const formatTxPostingShortLabel = (isoDate) => {
    const raw = String(isoDate || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return '';
    const [y, m, d] = raw.split('-').map(Number);
    if (!y || !m || !d) return '';
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    const curY = (typeof currentDate !== 'undefined' && currentDate instanceof Date) ? currentDate.getFullYear() : new Date().getFullYear();
    const base = dt.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace(/\.$/, '');
    return y !== curY ? `${base} ${String(y).slice(-2)}` : base;
};
globalThis.getTxAccountingDateObj = getTxAccountingDateObj;
globalThis.formatTxPostingShortLabel = formatTxPostingShortLabel;

const revertTransferAllocation = (tx) => {
    if (!tx || tx.type !== 'transfer') return;
    if (isTxClosed(tx)) {
        const fromObj = getAccountObj(tx.account);
        const toObj = getAccountObj(tx.toAccount);
        const amt = round2(tx.amount);
        if (fromObj.category === 'pocket') adjustPocketBalance(fromObj.id, amt);
        if (toObj.category === 'pocket') {
            if (typeof revertPocketPrincipalDeposit === 'function') revertPocketPrincipalDeposit(toObj.id, amt);
            else adjustPocketBalance(toObj.id, -amt);
        }
    }

    // El sistema de borrado en cascada envía los hijos vinculados a la Papelera.
    if (!Array.isArray(tx.allocatedItems)) return;
    tx.allocatedItems.forEach(item => {
        if (item.kind === 'cc_tx') {
            const targetTx = financeData.transactions.find(t => String(t.id) === String(item.txId));
            if (targetTx) {
                if (item.mode === 'extraordinary') {
                    const nextExtra = round2((targetTx.extraPrincipalPaid || 0) - round2(item.amountApplied || 0));
                    targetTx.extraPrincipalPaid = Math.abs(nextExtra) < 0.005 ? 0 : nextExtra;
                    if (item.prevMonthlyQuota !== undefined) {
                        targetTx.monthlyQuota = item.prevMonthlyQuota;
                    }
                    if (targetTx.wasClosedByExtra) {
                        targetTx.paidInstallments = item.prevPaidInstallments !== undefined
                            ? item.prevPaidInstallments
                            : Math.max(0, (targetTx.paidInstallments || 1) - 1);
                        delete targetTx.wasClosedByExtra;
                    }
                } else {
                    const qStep = (Number.isFinite(Number(item.quoteStep)) && Number(item.quoteStep) >= 0)
                        ? Number(item.quoteStep)
                        : 1;
                    if (targetTx.wasClosedByDelta && item.prevPaidInstallments !== undefined) {
                        targetTx.paidInstallments = item.prevPaidInstallments;
                        delete targetTx.wasClosedByDelta;
                    } else {
                        targetTx.paidInstallments = Math.max(0, round2((targetTx.paidInstallments || 0) - qStep));
                    }
                    if (Number.isFinite(Number(item.principalDelta)) && Number(item.principalDelta) !== 0) {
                        const nextExtra = round2((targetTx.extraPrincipalPaid || 0) - round2(item.principalDelta));
                        targetTx.extraPrincipalPaid = Math.abs(nextExtra) < 0.005 ? 0 : nextExtra;
                    }
                    if (item.prevMonthlyQuota !== undefined) {
                        targetTx.monthlyQuota = item.prevMonthlyQuota;
                    }
                }
            }
        } else if (item.kind === 'debt_quota') {
            const debtAcc = financeData.customAccounts.find(a => a.id === item.debtId);
            if (debtAcc) {
                if (item.mode === 'extraordinary' && item.prevDebtState) {
                    debtAcc.debtTotalQuotes = item.prevDebtState.debtTotalQuotes;
                    debtAcc.debtMonthlyPayment = item.prevDebtState.debtMonthlyPayment;
                } else {
                    const qStep = (Number.isFinite(Number(item.quoteStep)) && Number(item.quoteStep) >= 0)
                        ? Number(item.quoteStep)
                        : 1;
                    debtAcc.debtPaidQuotes = Math.max(0, round2((debtAcc.debtPaidQuotes || 0) - qStep));
                    if (item.prevDebtState) {
                        debtAcc.debtTotalQuotes = item.prevDebtState.debtTotalQuotes;
                        debtAcc.debtMonthlyPayment = item.prevDebtState.debtMonthlyPayment;
                    }
                }
            }
        }
    });
};

// --- MOTOR UNIVERSAL BIDIRECCIONAL DE LIQUIDACIÓN (CAPITAL + INTERESES + CARGOS + NÓMINA) ---
const LumenSettlement = (() => {
    const PAYROLL_ORIGIN_ID = '__PAYROLL_DEDUCTION__';

    const isPayrollOrigin = (accId) => String(accId || '') === PAYROLL_ORIGIN_ID;

    const toAnnualEffectiveDecimal = (rate, rateType = 'monthly') => {
        const r = (parseFloat(rate) || 0) / 100;
        if (r <= 0) return 0;
        return rateType === 'annual' ? r : (Math.pow(1 + r, 12) - 1);
    };

    const computeAct365PeriodicRate = (rate, rateType = 'monthly', daysElapsed = 30) => {
        const ea = toAnnualEffectiveDecimal(rate, rateType);
        const safeDays = Math.max(0, Math.min(92, Number(daysElapsed) || 0));
        if (ea <= 0 || safeDays <= 0) return 0;
        return Math.pow(1 + ea, safeDays / 365) - 1;
    };

    const getScheduleRowPrincipalForTx = (targetTx, paidCountOverride = null, quoteStep = 1) => {
        if (!targetTx) return 0;
        const accObj = getAccountObj(targetTx.account);
        const method = (accObj?.category === 'credit_card' && globalThis.LumenCalc?.resolveCardAmortMethod)
            ? globalThis.LumenCalc.resolveCardAmortMethod(accObj)
            : 'french';
        const oneZero = (accObj?.category === 'credit_card' && globalThis.LumenCalc?.isOneInstallmentZeroInterest)
            ? globalThis.LumenCalc.isOneInstallmentZeroInterest(accObj)
            : (accObj?.category === 'credit_card');
        const inst = Math.max(1, parseInt(targetTx.installments, 10) || 1);
        const rawPaid = paidCountOverride !== null ? Number(paidCountOverride) : (parseFloat(targetTx.paidInstallments) || 0);
        const paidIdx = Math.max(0, Math.floor(rawPaid));
        const isZero = targetTx.zeroInterest !== undefined ? Boolean(targetTx.zeroInterest) : (inst === 1 && oneZero);
        const rate = isZero ? 0 : (parseFloat(targetTx.rate) || 0);
        const rateType = targetTx.rateType || 'monthly';
        const amort = calculateAmortization(round2(targetTx.amount), inst, rate, rateType, method);
        if (quoteStep <= 0 || paidIdx >= amort.schedule.length) return 0;

        // Cuantificar exactamente cuánto caerá rawRemCapital cuando paidInstallments suba en quoteStep
        const nextPaid = Math.min(inst, round2(rawPaid + quoteStep));
        const beforeSlice = amort.schedule.slice(Math.floor(rawPaid));
        const afterSlice = amort.schedule.slice(Math.floor(nextPaid));
        const rawBefore = round2(beforeSlice.reduce((s, r) => s + r.principal, 0));
        const rawAfter = round2(afterSlice.reduce((s, r) => s + r.principal, 0));
        return Math.max(0, round2(rawBefore - rawAfter));
    };

    const buildAllocatedItemsWithPrincipalDelta = ({
        pendingItems = [],
        actualPrincipal = 0,
        mode = 'installments',
        strategy = 'reduce_term',
        quoteStep = 1,
        skipInterestExpense = true
    } = {}) => {
        const cleanPrin = Math.max(0, round2(actualPrincipal));
        if (!Array.isArray(pendingItems) || pendingItems.length === 0) return [];

        if (mode === 'extraordinary') {
            let pool = cleanPrin;
            const out = [];
            pendingItems.forEach((p) => {
                if (pool <= 0.005 || !p?.tx) return;
                const cap = Math.max(0, round2(p.remCapital || 0));
                const applied = Math.min(cap, pool);
                if (applied > 0) {
                    out.push({
                        kind: 'cc_tx',
                        txId: p.tx.id,
                        mode: 'extraordinary',
                        strategy,
                        amountApplied: applied
                    });
                    pool = round2(pool - applied);
                }
            });
            return out;
        }

        // Modo cuotas ordinarias: repartir actualPrincipal proporcionalmente y calcular principalDelta con signo
        const weights = pendingItems.map((p) => Math.max(0.01, round2(p.nextPrincipal > 0 ? p.nextPrincipal : (p.remCapital || 0))));
        const weightSum = round2(weights.reduce((s, w) => s + w, 0));
        const shares = new Array(pendingItems.length).fill(0);
        let remaining = cleanPrin;

        pendingItems.forEach((p, idx) => {
            const maxCap = Math.max(0, round2(p.remCapital || 0));
            const rawShare = idx === pendingItems.length - 1
                ? remaining
                : round2(cleanPrin * (weights[idx] / (weightSum || 1)));
            const capped = Math.min(maxCap, Math.max(0, rawShare));
            shares[idx] = capped;
            remaining = round2(remaining - capped);
        });

        // Si alguna compra llegó a su tope remCapital y sobró capital, redistribuirlo en las compras con saldo restante
        if (remaining > 0.005) {
            for (let i = 0; i < pendingItems.length && remaining > 0.005; i++) {
                const room = Math.max(0, round2(round2(pendingItems[i].remCapital || 0) - shares[i]));
                if (room > 0) {
                    const add = Math.min(room, remaining);
                    shares[i] = round2(shares[i] + add);
                    remaining = round2(remaining - add);
                }
            }
        }

        return pendingItems.map((p, idx) => {
            const applied = round2(shares[idx] || 0);
            const schedDrop = getScheduleRowPrincipalForTx(p.tx, p.paidInstallments, quoteStep);
            const principalDelta = round2(applied - schedDrop);
            const closesPurchase = round2((p.remCapital || 0) - applied) <= 0.01 && applied > 0;
            return {
                kind: 'cc_tx',
                txId: p.tx.id,
                mode: 'installments',
                quoteStep,
                amountApplied: applied,
                schedPrincipal: schedDrop,
                principalDelta,
                closesPurchase,
                skipInterestExpense: Boolean(skipInterestExpense)
            };
        });
    };

    const reconcileTotalToBuckets = ({
        typedTotal = 0,
        principal = 0,
        interest = 0,
        extraFees = 0,
        routeDiffTo = 'interest',
        maxPrincipal = Infinity
    } = {}) => {
        let p = Math.max(0, round2(principal));
        let i = Math.max(0, round2(interest));
        let f = Math.max(0, round2(extraFees));
        const target = Math.max(0, round2(typedTotal));
        const currentSum = round2(p + i + f);
        const diff = round2(target - currentSum);
        if (Math.abs(diff) < 0.005) {
            return { principal: p, interest: i, extraFees: f, total: currentSum, diff: 0 };
        }

        if (routeDiffTo === 'extraFees') {
            const nextF = round2(f + diff);
            if (nextF >= 0) {
                f = nextF;
            } else {
                f = 0;
                const rem = nextF;
                i = Math.max(0, round2(i + rem));
            }
        } else if (routeDiffTo === 'principal') {
            p = Math.min(maxPrincipal, Math.max(0, round2(p + diff)));
        } else {
            // Prelación bancaria por defecto: ajusta intereses primero; si baja de 0, ajusta capital
            const nextI = round2(i + diff);
            if (nextI >= 0) {
                i = nextI;
            } else {
                i = 0;
                p = Math.min(maxPrincipal, Math.max(0, round2(p + nextI)));
            }
        }

        return {
            principal: round2(p),
            interest: round2(i),
            extraFees: round2(f),
            total: round2(p + i + f),
            diff
        };
    };

    const getPendingVsLedgerDrift = (accountId, refDate = null) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined') {
            return { hasDrift: false, ledgerBalance: 0, pendingSum: 0, drift: 0, count: 0 };
        }
        const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId));
        if (!acc || (acc.category !== 'credit_card' && acc.debtType !== 'revolving')) {
            return { hasDrift: false, ledgerBalance: 0, pendingSum: 0, drift: 0, count: 0 };
        }
        const effDate = refDate || currentDate;
        const snap = typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(getMonthId(effDate)) : { bals: currentBalances || {} };
        const ledgerBalance = Math.max(0, round2((currentBalances && currentBalances[acc.id] !== undefined) ? currentBalances[acc.id] : (snap.bals[acc.id] || 0)));
        const items = acc.category === 'credit_card'
            ? (typeof getPendingCardPurchases === 'function' ? getPendingCardPurchases(acc.id, effDate) : [])
            : (typeof getPendingRevolvingPurchases === 'function' ? getPendingRevolvingPurchases(acc.id, null, effDate) : []);
        if (!items.length) {
            return { hasDrift: false, ledgerBalance, pendingSum: 0, drift: 0, count: 0 };
        }
        const pendingSum = round2(items.reduce((s, it) => s + round2(it.remCapital || 0), 0));
        const drift = round2(pendingSum - ledgerBalance);
        // En tarjetas puede existir consumo a 1 cuota fuera de diferidos si se registró ajuste inicial; en rotativos o cuando pendingSum > ledgerBalance siempre es desfase
        const hasDrift = acc.debtType === 'revolving'
            ? Math.abs(drift) > 0.5
            : drift > 0.5;
        return { hasDrift, ledgerBalance, pendingSum, drift, count: items.length };
    };

    const levelPendingPurchasesToLedger = (accountId, refDate = null) => {
        const info = getPendingVsLedgerDrift(accountId, refDate);
        if (!info.hasDrift || info.count === 0) return { ok: false, drift: info.drift, adjustedCount: 0 };

        const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId));
        const effDate = refDate || currentDate;
        const items = acc.category === 'credit_card'
            ? getPendingCardPurchases(acc.id, effDate)
            : getPendingRevolvingPurchases(acc.id, null, effDate);

        // drift = pendingSum - ledgerBalance -> debemos sumar `drift` a extraPrincipalPaid repartido proporcionalmente
        let remDrift = info.drift;
        const totalPending = info.pendingSum || 1;
        let adjustedCount = 0;

        items.forEach((it, idx) => {
            if (!it?.tx) return;
            const share = idx === items.length - 1
                ? remDrift
                : round2(info.drift * (round2(it.remCapital || 0) / totalPending));
            remDrift = round2(remDrift - share);
            const nextExtra = round2((it.tx.extraPrincipalPaid || 0) + share);
            it.tx.extraPrincipalPaid = Math.abs(nextExtra) < 0.005 ? 0 : nextExtra;
            adjustedCount++;
        });

        localStorage.setItem('myFinances', JSON.stringify(financeData));
        return { ok: true, previousDrift: info.drift, adjustedCount };
    };

    return Object.freeze({
        PAYROLL_ORIGIN_ID,
        isPayrollOrigin,
        toAnnualEffectiveDecimal,
        computeAct365PeriodicRate,
        getScheduleRowPrincipalForTx,
        buildAllocatedItemsWithPrincipalDelta,
        reconcileTotalToBuckets,
        getPendingVsLedgerDrift,
        levelPendingPurchasesToLedger
    });
})();
globalThis.LumenSettlement = LumenSettlement;

const getAccountMonthlyInflows = (accountId, monthId, includePending = false) => {
                if (!accountId || !monthId || String(accountId) === '__PAYROLL_DEDUCTION__') return 0;
                let totalInflow = 0;
                financeData.transactions.forEach(t => {
                    if (!t.isDeleted && getTxMonthId(t) === monthId && !t.isAdjustment && (includePending || isTxClosed(t))) {
                        const val = t.status === 'pending' ? round2(t.budgetedAmount || t.amount) : round2(t.amount);
                        if (t.type === 'income' && t.account === accountId) {
                            totalInflow = round2(totalInflow + val);
                        } else if (t.type === 'transfer' && t.toAccount === accountId && String(t.account || '') !== '__PAYROLL_DEDUCTION__') {
                            totalInflow = round2(totalInflow + val);
                        }
                    }
                });
                return totalInflow;
            };

// --- 8. GENERADOR DE RECORDATORIOS iOS (.ICS VCALENDAR SANITIZADO) ---
const generateICSBlob = (title, description, dateObj) => {
    const pad = (n) => n < 10 ? '0' + n : n;
    const formatDateStr = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

    const safeTitle = globalThis.LumenSecurity?.sanitizeIcsField
        ? globalThis.LumenSecurity.sanitizeIcsField(title, 140)
        : String(title || '').replace(/[\r\n,;\\]+/g, ' ').trim().slice(0, 140);
    const safeDesc = globalThis.LumenSecurity?.sanitizeIcsField
        ? globalThis.LumenSecurity.sanitizeIcsField(description, 400)
        : String(description || '').replace(/[\r\n,;\\]+/g, ' ').trim().slice(0, 400);

    const uidBytes = new Uint8Array(6);
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(uidBytes);
    const uidHex = Array.from(uidBytes).map(b => b.toString(16).padStart(2, '0')).join('');

    const nPrefs = financeData?.notificationPrefs || {};
    const [prefH, prefM] = String(nPrefs.fireTime || '08:00').split(':').map(Number);
    const tunedDate = new Date(
        dateObj.getFullYear(),
        dateObj.getMonth(),
        dateObj.getDate(),
        Number.isFinite(prefH) ? prefH : dateObj.getHours(),
        Number.isFinite(prefM) ? prefM : dateObj.getMinutes(),
        0
    );

    const dtstart = formatDateStr(tunedDate);
    const endObj = new Date(tunedDate.getTime() + 30 * 60000);
    const dtend = formatDateStr(endObj);

    const offsets = Array.isArray(nPrefs.reminderOffsets) && nPrefs.reminderOffsets.length > 0
        ? nPrefs.reminderOffsets.map(Number).filter(n => !Number.isNaN(n) && n >= 0)
        : [nPrefs.daysBefore || 5, 1, 0];

    const alarmBlocks = offsets.flatMap(days => {
        const trigger = days === 0 ? '-PT0M' : `-P${days}D`;
        const prefix = days === 0 ? 'Hoy vence' : (days === 1 ? 'Mañana vence' : `En ${days} días`);
        return [
            'BEGIN:VALARM',
            `TRIGGER:${trigger}`,
            'ACTION:DISPLAY',
            `DESCRIPTION:${prefix}: ${safeTitle}`,
            'END:VALARM'
        ];
    });

    const icsData = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Lumen//v2.3.0//ES',
        'BEGIN:VEVENT',
        `UID:${Date.now()}-${uidHex}@lumen.local`,
        `DTSTAMP:${formatDateStr(new Date())}`,
        `DTSTART:${dtstart}`,
        `DTEND:${dtend}`,
        `SUMMARY:${safeTitle}`,
        `DESCRIPTION:${safeDesc}`,
        ...alarmBlocks,
        'END:VEVENT',
        'END:VCALENDAR'
    ].join('\r\n');

    return new Blob([icsData], { type: 'text/calendar;charset=utf-8' });
};

// --- 9. UTILIDADES DE FECHAS, CICLOS PERSONALIZADOS Y PALETAS ---
const getMonthStartDay = () => {
    const d = parseInt(financeData?.preferences?.monthStartDay, 10);
    return (d >= 1 && d <= 28) ? d : 1;
};

const getMonthId = (date) => {
    const startDay = getMonthStartDay();
    let y = date.getFullYear();
    let m = date.getMonth();
    // Si el ciclo empieza después del día 1 y la fecha es >= día de corte, pertenece al ciclo del mes siguiente
    if (startDay > 1 && date.getDate() >= startDay) {
        m += 1;
        if (m > 11) { m = 0; y += 1; }
    }
    return `${y}-${String(m + 1).padStart(2, '0')}`;
};

const getTxMonthId = (t) => {
    if (t && t.id && !isNaN(Number(t.id))) {
        return getMonthId(new Date(Number(t.id)));
    }
    return t?.monthId || getMonthId(new Date());
};

const getNextMonthId = (monthId) => {
    const [y, m] = String(monthId || '').split('-').map(Number);
    if (!y || !m) return getMonthId(new Date());
    const nextY = m >= 12 ? y + 1 : y;
    const nextM = m >= 12 ? 1 : m + 1;
    return `${nextY}-${String(nextM).padStart(2, '0')}`;
};

const getTxBudgetMonthId = (t) => {
    if (
        t
        && t.type === 'income'
        && !t.isAdjustment
        && !t.isRefund
        && t.deferToNextCycle
        && /^\d{4}-\d{2}$/.test(String(t.budgetMonthId || ''))
    ) {
        return String(t.budgetMonthId);
    }
    return getTxMonthId(t);
};

const formatSecondaryCurrency = (amountCop) => {
    const sec = financeData?.preferences?.secondaryCurrency || '';
    if (sec !== 'USD' && sec !== 'EUR') return '';
    if (typeof globalThis.hasLumenFeature === 'function' && !globalThis.hasLumenFeature('tx_multicurrency')) return '';
    if (typeof isPrivacyMode !== 'undefined' && isPrivacyMode) return '≈ ••••';
    const rate = Number(financeData?.exchangeRates?.[sec]) || (sec === 'USD' ? 4150 : 4420);
    if (!Number.isFinite(rate) || rate <= 0) return '';
    const val = round2((Number(amountCop) || 0) / rate);
    const sym = sec === 'EUR' ? '€ ' : 'US$ ';
    const absFmt = Math.abs(val).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `≈ ${val < 0 ? '-' : ''}${sym}${absFmt}`;
};

const isAccountArchived = (acc) => Boolean(acc && acc.isArchived === true && String(acc.id) !== 'Efectivo');

const isTxExcludedFromGlobalStats = (t) => {
    if (!t) return false;
    const acc = typeof getAccountObj === 'function' ? getAccountObj(t.account) : null;
    if (t.type === 'transfer') {
        const toAcc = (t.toAccount && typeof getAccountObj === 'function') ? getAccountObj(t.toAccount) : null;
        return Boolean(acc?.excludeFromStats && (!toAcc || toAcc.excludeFromStats));
    }
    return Boolean(acc && acc.excludeFromStats === true);
};

globalThis.getNextMonthId = getNextMonthId;
globalThis.getTxBudgetMonthId = getTxBudgetMonthId;
globalThis.formatSecondaryCurrency = formatSecondaryCurrency;
const getReferenceMonthlyIncomeForBudget = (year = currentDate.getFullYear(), monthIndex = currentDate.getMonth()) => {
    const yr = parseInt(year, 10) || currentDate.getFullYear();
    const mIdx = Math.max(0, Math.min(11, parseInt(monthIndex, 10) || 0));
    const targetMonthId = `${yr}-${String(mIdx + 1).padStart(2, '0')}`;

    // 1. Ingresos reales o programados del mes
    let txInc = 0;
    (financeData.transactions || []).forEach((t) => {
        if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || t.type !== 'income') return;
        if (typeof isTxExcludedFromGlobalStats === 'function' && isTxExcludedFromGlobalStats(t)) return;
        if ((typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) || String(t.account || '').startsWith('CxC_')) return;
        if (typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) return;
        const effM = typeof getTxBudgetMonthId === 'function' ? getTxBudgetMonthId(t) : getTxMonthId(t);
        if (effM !== targetMonthId) return;
        const val = t.status === 'pending' ? round2(t.budgetedAmount || t.amount) : round2(t.amount);
        txInc = round2(txInc + val);
    });

    // 2. Meta planeada en categorías de ingreso
    let plannedInc = 0;
    (financeData.categories?.income || []).forEach((c) => {
        if (!c || c.isArchived) return;
        plannedInc = round2(plannedInc + getCategoryLimitForMonth(c, mIdx, yr));
    });

    // 3. Ingresos recurrentes activos
    let recInc = 0;
    (financeData.subscriptions || []).forEach((s) => {
        if (!s || s.status !== 'active' || s.type !== 'income' || s.isPatrimonialOnly) return;
        const mEq = typeof getRecurringMonthlyEquiv === 'function' ? getRecurringMonthlyEquiv(s) : round2(s.amount || 0);
        recInc = round2(recInc + mEq);
    });

    // 4. Salario neto configurado en Mi Perfil
    let salNet = 0;
    try {
        const salCfg = typeof safeJsonParse === 'function'
            ? safeJsonParse(localStorage.getItem('myFinancesSalary'), null)
            : JSON.parse(localStorage.getItem('myFinancesSalary') || 'null');
        if (salCfg && Number(salCfg.basicSalary) > 0) {
            salNet = typeof calculateLaborMetrics === 'function'
                ? round2(calculateLaborMetrics(salCfg, new Date(yr, mIdx, 15, 12, 0, 0)).grossNet || salCfg.basicSalary)
                : round2(salCfg.basicSalary);
        }
    } catch (_) {}

    return Math.max(txInc, plannedInc, recInc, salNet, 0);
};

const evaluateMonthlySavingsGoal = (monthId = getMonthId(viewDate)) => {
    const [yStr, mStr] = String(monthId || getMonthId(currentDate)).split('-');
    const yr = parseInt(yStr, 10) || currentDate.getFullYear();
    const mIdx = Math.max(0, Math.min(11, (parseInt(mStr, 10) || 1) - 1));
    const prefs = financeData?.preferences || {};
    const fixedGoal = Math.max(0, round2(prefs.monthlySavingsGoal || 0));
    const pctGoal = Math.max(0, Math.min(90, Number(prefs.monthlySavingsGoalPct) || 0));
    const refIncome = getReferenceMonthlyIncomeForBudget(yr, mIdx);
    const targetAmount = pctGoal > 0 && refIncome > 0
        ? round2((refIncome * pctGoal) / 100)
        : fixedGoal;

    const flow = getMonthlyFlow(monthId, false);
    let pocketSavedNet = 0;
    (financeData.transactions || []).forEach((t) => {
        /* === FIX R91: PAYROLL SAVINGS IN MONTHLY GOAL === */
        if (!t || t.isDeleted || !isTxClosed(t) || getTxMonthId(t) !== monthId) return;
        if (t.isAdjustment) {
            const isPaySav = t.type === 'income'
                && (t.isPayrollSavingsDeposit || /^Ahorro\s+N[o\u00f3]mina:/i.test(stripLeadingEmoji(t.description || '')))
                && getAccountObj(t.account)?.category === 'pocket';
            if (isPaySav) {
                pocketSavedNet = round2(pocketSavedNet + round2(t.amount));
            }
            return;
        }
        if (t.type === 'transfer') {
            const fromObj = getAccountObj(t.account);
            const toObj = t.toAccount ? getAccountObj(t.toAccount) : null;
            if (toObj?.category === 'pocket' && fromObj?.category !== 'pocket') {
                pocketSavedNet = round2(pocketSavedNet + round2(t.amount));
            } else if (fromObj?.category === 'pocket' && toObj?.category !== 'pocket') {
                pocketSavedNet = round2(pocketSavedNet - round2(t.amount));
            }
        }
    });
    pocketSavedNet = Math.max(0, pocketSavedNet);

    const achieved = Math.max(0, flow.net, pocketSavedNet);
    const pct = targetAmount > 0 ? Math.min(100, Math.max(0, Math.round((achieved / targetAmount) * 100))) : 0;
    const rawPct = targetAmount > 0 ? Math.max(0, Math.round((achieved / targetAmount) * 100)) : 0;

    return {
        configured: targetAmount > 0,
        targetAmount,
        fixedGoal,
        pctGoal,
        refIncome,
        flowNet: flow.net,
        pocketSavedNet,
        achieved,
        remaining: Math.max(0, round2(targetAmount - achieved)),
        pct,
        rawPct
    };
};

const computeCumulativeCarryOverBefore = (targetMonthId, flowOpts = null) => {
    const months = new Set();
    (financeData.transactions || []).forEach((t) => {
        if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated) return;
        const m = (t.type === 'income' && !t.isRefund && typeof getTxBudgetMonthId === 'function')
            ? getTxBudgetMonthId(t)
            : getTxMonthId(t);
        if (m && m < targetMonthId) months.add(m);
    });
    let accNet = 0;
    Array.from(months).sort().forEach((mId) => {
        const fl = getMonthlyFlow(mId, false, flowOpts);
        accNet = round2(accNet + fl.net);
    });
    return accNet;
};

const promoteSubcategoryToCategory = (catName, subName, type = 'expense') => {
    const cleanType = type === 'income' ? 'income' : 'expense';
    const list = financeData.categories?.[cleanType];
    if (!Array.isArray(list)) return { ok: false, reason: 'Lista de categorías no disponible.' };
    const catObj = list.find((c) => c && c.name === catName);
    const subIdx = catObj?.subcategories?.findIndex((s) => s && s.name === subName) ?? -1;
    if (!catObj || subIdx === -1) return { ok: false, reason: 'No se encontró la subcategoría.' };

    const subObj = catObj.subcategories[subIdx];
    const targetName = String(subObj.name || '').trim();
    if (!targetName) return { ok: false, reason: 'Nombre inválido.' };
    if (list.some((c) => c && c.name.toLowerCase() === targetName.toLowerCase())) {
        return { ok: false, reason: `Ya existe una categoría principal llamada "${targetName}".` };
    }

    list.push({
        name: targetName,
        icon: subObj.icon || (typeof inferCategoryIcon === 'function' ? inferCategoryIcon(targetName, cleanType) : 'layers'),
        isArchived: Boolean(subObj.isArchived),
        isFixed: Boolean(subObj.isFixed),
        rollover: subObj.rollover || 'none',
        subcategories: []
    });

    if (!financeData.categoryBudgets) financeData.categoryBudgets = {};
    if (subObj.isMonthly && Array.isArray(subObj.months)) {
        financeData.categoryBudgets[targetName] = {
            isMonthly: true,
            general: round2(subObj.limit || 0),
            months: subObj.months.map((v) => round2(v || 0))
        };
    } else if (round2(subObj.limit || 0) > 0) {
        financeData.categoryBudgets[targetName] = round2(subObj.limit);
    }

    let migratedCount = 0;
    (financeData.transactions || []).forEach((t) => {
        if (!t) return;
        if (t.type === cleanType && t.category === catName && t.subcategory === subName) {
            t.category = targetName;
            t.subcategory = 'General';
            migratedCount += 1;
        }
        if (cleanType === 'expense' && t.refundCategory === catName && t.refundSubcategory === subName) {
            t.refundCategory = targetName;
            t.refundSubcategory = 'General';
        }
    });
    (financeData.subscriptions || []).forEach((s) => {
        if (!s) return;
        const sType = s.type === 'income' ? 'income' : 'expense';
        const baseCat = String(s.category || '').split('::')[0];
        if (sType === cleanType && baseCat === catName && s.subcategory === subName) {
            s.category = targetName;
            s.subcategory = 'General';
        }
    });
    (financeData.templates || []).forEach((tp) => {
        if (tp && tp.type === cleanType && tp.category === catName && tp.subcategory === subName) {
            tp.category = targetName;
            tp.subcategory = 'General';
        }
    });

    catObj.subcategories.splice(subIdx, 1);
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    return { ok: true, newCategoryName: targetName, migratedCount };
};

const moveSubcategoryToAnotherCategory = (fromCatName, subName, toCatName, type = 'expense') => {
    const cleanType = type === 'income' ? 'income' : 'expense';
    const list = financeData.categories?.[cleanType];
    if (!Array.isArray(list) || !fromCatName || !toCatName || fromCatName === toCatName) {
        return { ok: false, reason: 'Selecciona una categoría destino diferente.' };
    }
    const fromCat = list.find((c) => c && c.name === fromCatName);
    const toCat = list.find((c) => c && c.name === toCatName);
    const subIdx = fromCat?.subcategories?.findIndex((s) => s && s.name === subName) ?? -1;
    if (!fromCat || !toCat || subIdx === -1) return { ok: false, reason: 'No se encontró la subcategoría o el destino.' };

    if (!Array.isArray(toCat.subcategories)) toCat.subcategories = [];
    if (toCat.subcategories.some((s) => s && s.name.toLowerCase() === String(subName).toLowerCase())) {
        return { ok: false, reason: `"${toCatName}" ya tiene una subcategoría llamada "${subName}".` };
    }

    const [subObj] = fromCat.subcategories.splice(subIdx, 1);
    toCat.subcategories.push(subObj);

    let migratedCount = 0;
    (financeData.transactions || []).forEach((t) => {
        if (!t) return;
        if (t.type === cleanType && t.category === fromCatName && t.subcategory === subName) {
            t.category = toCatName;
            migratedCount += 1;
        }
        if (cleanType === 'expense' && t.refundCategory === fromCatName && t.refundSubcategory === subName) {
            t.refundCategory = toCatName;
        }
    });
    (financeData.subscriptions || []).forEach((s) => {
        if (!s) return;
        const sType = s.type === 'income' ? 'income' : 'expense';
        const baseCat = String(s.category || '').split('::')[0];
        if (sType === cleanType && baseCat === fromCatName && s.subcategory === subName) {
            s.category = toCatName;
        }
    });
    (financeData.templates || []).forEach((tp) => {
        if (tp && tp.type === cleanType && tp.category === fromCatName && tp.subcategory === subName) {
            tp.category = toCatName;
        }
    });

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    return { ok: true, toCatName, migratedCount };
};

const demoteCategoryToSubcategory = (sourceCatName, targetParentCatName, type = 'expense') => {
    const cleanType = type === 'income' ? 'income' : 'expense';
    const list = financeData.categories?.[cleanType];
    if (!Array.isArray(list) || !sourceCatName || !targetParentCatName || sourceCatName === targetParentCatName) {
        return { ok: false, reason: 'Selecciona una categoría padre válida.' };
    }
    const srcIdx = list.findIndex((c) => c && c.name === sourceCatName);
    const dstCat = list.find((c) => c && c.name === targetParentCatName);
    if (srcIdx === -1 || !dstCat) return { ok: false, reason: 'No se encontró la categoría seleccionada.' };

    const srcCat = list[srcIdx];
    const subLabel = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(srcCat.name).trim() : srcCat.name.trim();
    if (!Array.isArray(dstCat.subcategories)) dstCat.subcategories = [];
    if (dstCat.subcategories.some((s) => s && s.name.toLowerCase() === subLabel.toLowerCase())) {
        return { ok: false, reason: `"${targetParentCatName}" ya tiene la subcategoría "${subLabel}".` };
    }

    const rawBud = typeof resolveCategoryYearBudget === 'function'
        ? resolveCategoryYearBudget(sourceCatName, currentDate.getFullYear())
        : financeData.categoryBudgets?.[sourceCatName];
    let limitVal = 0;
    let isMonthly = false;
    let monthsArr = [];
    if (typeof rawBud === 'number') {
        limitVal = round2(rawBud);
    } else if (rawBud && typeof rawBud === 'object') {
        if (rawBud.isMonthly && Array.isArray(rawBud.months)) {
            isMonthly = true;
            monthsArr = rawBud.months.map((v) => round2(v || 0));
            limitVal = round2(rawBud.general || monthsArr[currentDate.getMonth()] || 0);
        } else {
            limitVal = round2(rawBud.general || 0);
        }
    } else if (Number(srcCat.pctOfIncome) > 0) {
        limitVal = round2((getReferenceMonthlyIncomeForBudget(currentDate.getFullYear(), currentDate.getMonth()) * Number(srcCat.pctOfIncome)) / 100);
    }

    dstCat.subcategories.push({
        name: subLabel,
        icon: srcCat.icon || (typeof inferCategoryIcon === 'function' ? inferCategoryIcon(subLabel, cleanType) : 'layers'),
        limit: limitVal,
        isArchived: Boolean(srcCat.isArchived),
        isFixed: Boolean(srcCat.isFixed),
        frequency: 'monthly',
        startMonth: 0,
        rollover: srcCat.rollover || 'none',
        isMonthly,
        months: monthsArr
    });

    // Conservar también cualquier subcategoría hija que tuviera la categoría origen
    (srcCat.subcategories || []).forEach((child) => {
        if (!child || !child.name) return;
        if (!dstCat.subcategories.some((s) => s.name.toLowerCase() === child.name.toLowerCase())) {
            dstCat.subcategories.push(child);
        }
    });

    let migratedCount = 0;
    (financeData.transactions || []).forEach((t) => {
        if (!t) return;
        if (t.type === cleanType && t.category === sourceCatName) {
            t.category = targetParentCatName;
            if (!t.subcategory || t.subcategory === 'General') t.subcategory = subLabel;
            migratedCount += 1;
        }
        if (cleanType === 'expense' && t.refundCategory === sourceCatName) {
            t.refundCategory = targetParentCatName;
            if (!t.refundSubcategory || t.refundSubcategory === 'General') t.refundSubcategory = subLabel;
        }
    });
    (financeData.subscriptions || []).forEach((s) => {
        if (!s) return;
        const sType = s.type === 'income' ? 'income' : 'expense';
        const baseCat = String(s.category || '').split('::')[0];
        if (sType === cleanType && baseCat === sourceCatName) {
            s.category = targetParentCatName;
            if (!s.subcategory || s.subcategory === 'General') s.subcategory = subLabel;
        }
    });
    (financeData.templates || []).forEach((tp) => {
        if (tp && tp.type === cleanType && tp.category === sourceCatName) {
            tp.category = targetParentCatName;
            if (!tp.subcategory || tp.subcategory === 'General') tp.subcategory = subLabel;
        }
    });

    if (financeData.categoryBudgets) delete financeData.categoryBudgets[sourceCatName];
    list.splice(srcIdx, 1);
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    return { ok: true, subLabel, targetParentCatName, migratedCount };
};

globalThis.isAccountArchived = isAccountArchived;
globalThis.isTxExcludedFromGlobalStats = isTxExcludedFromGlobalStats;
globalThis.isTransferCountedAsFlowExpense = isTransferCountedAsFlowExpense;
globalThis.getReferenceMonthlyIncomeForBudget = getReferenceMonthlyIncomeForBudget;
globalThis.evaluateMonthlySavingsGoal = evaluateMonthlySavingsGoal;
globalThis.computeCumulativeCarryOverBefore = computeCumulativeCarryOverBefore;
globalThis.promoteSubcategoryToCategory = promoteSubcategoryToCategory;
globalThis.moveSubcategoryToAnotherCategory = moveSubcategoryToAnotherCategory;
globalThis.demoteCategoryToSubcategory = demoteCategoryToSubcategory;

const getCycleRangeText = (monthId) => {
    const startDay = getMonthStartDay();
    if (startDay === 1) return '';
    const [y, m] = monthId.split('-').map(Number);
    const startObj = new Date(y, m - 2, startDay);
    const endObj = new Date(y, m - 1, startDay - 1);
    const fmt = (d) => `${d.getDate()} ${d.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '')}`;
    return `${fmt(startObj)} – ${fmt(endObj)}`;
};

const getShortMonthLabel = (date) => date.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '');
const formatMonthName = (date) => {
    const startDay = getMonthStartDay();
    if (startDay === 1) {
        return date.toLocaleDateString('es-CO', { month: 'short', year: 'numeric' }).replace('.', '');
    }
    const [y, m] = getMonthId(date).split('-').map(Number);
    const target = new Date(y, m - 1, 1);
    return target.toLocaleDateString('es-CO', { month: 'short', year: 'numeric' }).replace('.', '');
};

{
    const [initCy, initCm] = getMonthId(currentDate).split('-').map(Number);
    if (initCy && initCm) viewDate = new Date(initCy, initCm - 1, 1);
}
const getAssetEmoji = (cat) => {
    const svg = (inner) => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; vertical-align:-3px;">${inner}</svg>`;
    const icons = {
        'Inmueble': svg('<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>'),
        'Vehículo': svg('<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>'),
        'Inversión': svg('<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>'),
        'Tecnología': svg('<rect x="3" y="4" width="18" height="12" rx="2" ry="2"/><line x1="2" y1="20" x2="22" y2="20"/>'),
        'Coleccionable': svg('<path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>'),
        'Otro': svg('<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>')
    };
    return icons[cat] || icons['Otro'];
};

const calcCommercialDays = (sD, eD) => {
    if (sD > eD) return 0;
    const isLastDayOfFeb = (dt) => dt.getMonth() === 1 && dt.getDate() === new Date(dt.getFullYear(), 2, 0).getDate();
    const sDay = isLastDayOfFeb(sD) ? 30 : Math.min(30, sD.getDate());
    const eDay = isLastDayOfFeb(eD) ? 30 : Math.min(30, eD.getDate());
    return Math.max(0, (eD.getFullYear() - sD.getFullYear()) * 360 + (eD.getMonth() - sD.getMonth()) * 30 + (eDay - sDay) + 1);
};

const advanceDateByRecurrence = (base, rec, step) => {
    const d = new Date(base.getTime());
    if (rec === 'biweekly') d.setDate(d.getDate() + 15 * step);
    else if (rec === 'monthly') d.setMonth(d.getMonth() + step);
    else if (rec === 'bimonthly') d.setMonth(d.getMonth() + 2 * step);
    else if (rec === 'quarterly') d.setMonth(d.getMonth() + 3 * step);
    else if (rec === 'annual') d.setFullYear(d.getFullYear() + step);
    return d;
};

const shadeColor = (color, percent) => {
    const cleanHex = /^#[0-9a-fA-F]{6}$/.test(String(color || '')) ? String(color) : '#8b5cf6';
    let R = parseInt(cleanHex.substring(1, 3), 16);
    let G = parseInt(cleanHex.substring(3, 5), 16);
    let B = parseInt(cleanHex.substring(5, 7), 16);
    R = Math.max(0, Math.min(255, Math.round(R * (100 + percent) / 100)));
    G = Math.max(0, Math.min(255, Math.round(G * (100 + percent) / 100)));
    B = Math.max(0, Math.min(255, Math.round(B * (100 + percent) / 100)));
    return '#' + R.toString(16).padStart(2, '0') + G.toString(16).padStart(2, '0') + B.toString(16).padStart(2, '0');
};

const hexToRgb = (hex) => {
    const r = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || ''));
    return r ? `${parseInt(r[1], 16)}, ${parseInt(r[2], 16)}, ${parseInt(r[3], 16)}` : null;
};

const getThemeColors = (themeValue) => {
    const themes = {
        lumen: { accent: '#00C49F', gradient: 'linear-gradient(135deg, #00C49F, #0033AA)', shadow: 'rgba(0, 196, 159, 0.35)' },
        tranquilidad: { accent: '#8B5CF6', gradient: 'linear-gradient(135deg, #8B5CF6, #06B6D4)', shadow: 'rgba(139, 92, 246, 0.35)' },
        claridad: { accent: '#06B6D4', gradient: 'linear-gradient(135deg, #06B6D4, #00C49F)', shadow: 'rgba(6, 182, 212, 0.35)' },
        blue: { accent: '#007aff', gradient: 'linear-gradient(135deg, #007aff, #005bb5)', shadow: 'rgba(0, 122, 255, 0.35)' },
        purple: { accent: '#8b5cf6', gradient: 'linear-gradient(135deg, #8b5cf6, #6366f1)', shadow: 'rgba(139, 92, 246, 0.35)' },
        green: { accent: '#10b981', gradient: 'linear-gradient(135deg, #10b981, #059669)', shadow: 'rgba(16, 185, 129, 0.35)' },
        orange: { accent: '#f59e0b', gradient: 'linear-gradient(135deg, #f59e0b, #d97706)', shadow: 'rgba(245, 158, 11, 0.35)' },
        pink: { accent: '#ec4899', gradient: 'linear-gradient(135deg, #ec4899, #db2777)', shadow: 'rgba(236, 72, 153, 0.35)' },
        dark: { accent: '#475569', gradient: 'linear-gradient(135deg, #475569, #1e293b)', shadow: 'rgba(71, 85, 105, 0.35)' },
        forest: { accent: '#22c55e', gradient: 'linear-gradient(135deg, #22c55e, #14532d)', shadow: 'rgba(34, 197, 94, 0.35)' },
        rose: { accent: '#f43f5e', gradient: 'linear-gradient(135deg, #f43f5e, #9f1239)', shadow: 'rgba(244, 63, 94, 0.35)' }
    };
    if (themes[themeValue]) return themes[themeValue];
    if (typeof themeValue === 'string' && /^#[0-9a-fA-F]{6}$/.test(themeValue)) {
        return {
            accent: themeValue,
            gradient: `linear-gradient(135deg, ${themeValue}, ${shadeColor(themeValue, -20)})`,
            shadow: `rgba(${hexToRgb(themeValue) || '0,0,0'}, 0.35)`
        };
    }
    return themes.purple;
};

const assetColors = ['#0f4c81', '#0d9488', '#0284c7', '#059669', '#4f46e5', '#64748b', '#0891b2', '#2563eb'];
const cardColors = ['#4f46e5', '#0284c7', '#7c3aed', '#0d9488', '#db2777', '#2563eb', '#059669', '#d97706'];
const debtColors = ['#e11d48', '#d97706', '#dc2626', '#ea580c', '#be185d', '#b91c1c', '#9333ea', '#64748b'];
const categoryColors = ['#007aff', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#64748b'];

// --- COMPRESIÓN LOCAL E INDEXEDDB: CIERRE DE AÑO ---
const DB_NAME = 'MisFinanzasDB';
const DB_VERSION = 1;
const STORE_NAME = 'archived_transactions';

const initArchiveDB = () => {
    if (globalThis.LUMEN_IS_WEB_DEMO === true || globalThis.LUMEN_IS_PC_CLIENT === true || typeof indexedDB === 'undefined') {
        return Promise.resolve(null);
    }
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
};

const saveToArchiveDB = async (transactions) => {
    if (!Array.isArray(transactions) || transactions.length === 0) return true;
    const pinConfigured = Boolean(globalThis.LumenSecurity?.isPinConfigured?.());
    if (pinConfigured) {
        if (
            globalThis.LumenSecurity?.isVaultLocked?.() ||
            typeof globalThis.LumenSecurity?.encryptRecordForArchive !== 'function'
        ) {
            throw new Error('Bóveda bloqueada o cifrado no disponible: archivado abortado para evitar guardar en texto plano.');
        }
    }

    const preparedRecords = pinConfigured
        ? await Promise.all(transactions.map((t) => globalThis.LumenSecurity.encryptRecordForArchive(t)))
        : transactions;

    const db = await initArchiveDB();
    if (!db) return false;
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        preparedRecords.forEach((rec) => store.put(rec));
        tx.oncomplete = () => { db.close(); resolve(true); };
        tx.onerror = () => { db.close(); reject(tx.error); };
    });
};

const getArchivedTransactions = async (targetYear = null) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.()) {
        throw new Error('Debes desbloquear la boveda para consultar el archivo historico.');
    }
    const db = await initArchiveDB();
    if (!db) return [];
    const rawRecords = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => { db.close(); resolve(req.result || []); };
        req.onerror = () => { db.close(); reject(req.error); };
    });

    const decryptedList = [];
    for (const rec of rawRecords) {
        if (!rec) continue;
        if (rec._encrypted && typeof globalThis.LumenSecurity?.decryptRecordFromArchive === 'function') {
            const plain = await globalThis.LumenSecurity.decryptRecordFromArchive(rec);
            if (plain) decryptedList.push(plain);
        } else if (!rec._encrypted) {
            decryptedList.push(rec);
        }
    }

    decryptedList.sort((a, b) => (a.id || 0) - (b.id || 0));
    if (targetYear !== null && targetYear !== undefined) {
        const prefix = `${targetYear}-`;
        return decryptedList.filter((t) => getTxMonthId(t).startsWith(prefix));
    }
    return decryptedList;
};

const restoreArchivedYearToActive = async (targetYear) => {
    const yearTxs = await getArchivedTransactions(targetYear);
    if (yearTxs.length === 0) return { restored: 0, success: true };

    const idsToRemove = new Set(yearTxs.map((t) => t.id));
    const existingIds = new Set(financeData.transactions.map((t) => t.id));
    const consolPrefix = `Saldo Consolidado Cierre ${targetYear}`;

    financeData.transactions = financeData.transactions.filter(
        (t) => !(t.isAdjustment && t.description === consolPrefix)
    );
    yearTxs.forEach((t) => {
        if (!existingIds.has(t.id)) financeData.transactions.push(t);
    });
    financeData.transactions.sort((a, b) => (a.id || 0) - (b.id || 0));
    if (typeof syncCxcRealizedIncomes === 'function') syncCxcRealizedIncomes();
    localStorage.setItem('myFinances', JSON.stringify(financeData));

    const db = await initArchiveDB();
    if (db) await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        idsToRemove.forEach((id) => store.delete(id));
        tx.oncomplete = () => { db.close(); resolve(true); };
        tx.onerror = () => { db.close(); reject(tx.error); };
    });

    return { restored: yearTxs.length, success: true };
};

globalThis.saveToArchiveDB = saveToArchiveDB;
globalThis.getArchivedTransactions = getArchivedTransactions;
globalThis.restoreArchivedYearToActive = restoreArchivedYearToActive;

globalThis.archiveYearData = async (targetYear) => {
    const yearNum = parseInt(targetYear, 10);
    if (!yearNum) return { deleted: 0, added: 0, success: false };
    const yearPrefix = `${yearNum}-`;
    const cutoffMonthId = `${yearNum}-12`;
    const consolDescForYear = `Saldo Consolidado Cierre ${yearNum}`;
    const txsToArchiveInDB = [];
    const priorYearConsols = [];
    const txsToKeep = [];

    const openCxcTrancheTxIds = new Set();
    if (typeof computeCxcLedgerState === 'function') {
        (financeData.customAccounts || []).forEach(a => {
            if (!String(a?.id || '').startsWith('CxC_') || a.id === 'CxC_Gastos_Acompanante') return;
            const st = computeCxcLedgerState(a.id);
            if (st.pendingSaleAmt > 0) {
                st.openTranches.forEach(tr => {
                    if (tr.txId !== undefined && tr.txId !== null) openCxcTrancheTxIds.add(String(tr.txId));
                });
            }
        });
    }

    financeData.transactions.forEach(t => {
        const txMId = String(getTxMonthId(t) || '');
        if (!t.isDeleted && txMId.startsWith(yearPrefix) && isTxClosed(t)) {
            if (t.isAdjustment && t.description === consolDescForYear) {
                priorYearConsols.push(t);
                return;
            }
            if (t.isAdjustment && /^Saldo Consolidado Cierre \d{4}$/.test(String(t.description || ''))) {
                txsToKeep.push(t);
                return;
            }
            const accObj = getAccountObj(t.account);
            const isChargeType = t.type === 'expense' || (t.type === 'transfer' && String(t.toAccount || '').startsWith('CxC_'));
            const isCreditPurchase = isChargeType && (!t.isAdjustment || t.isDebtRestructure) && !t.isInternalNovation && !t.isInterestCharge &&
                (accObj.category === 'credit_card' || accObj.debtType === 'revolving') &&
                (t.installments !== undefined || accObj.category === 'credit_card');
            const totalInst = Math.max(1, parseInt(t.installments, 10) || 1);
            const hasUnpaidInstallments = (isCreditPurchase || t.installments > 1) && ((parseInt(t.paidInstallments, 10) || 0) < totalInst);

            if (hasUnpaidInstallments || openCxcTrancheTxIds.has(String(t.id))) {
                txsToKeep.push(t);
            } else {
                const enriched = { ...t };
                if (t.account && !enriched._accLabel) enriched._accLabel = getAccountObj(t.account).name;
                if (t.toAccount && !enriched._toAccLabel) enriched._toAccLabel = getAccountObj(t.toAccount).name;
                txsToArchiveInDB.push(enriched);
            }
        } else {
            txsToKeep.push(t);
        }
    });

    if (txsToArchiveInDB.length === 0) return { deleted: 0, added: 0, success: true };

    const txsToDelete = txsToArchiveInDB;
    const netImpact = {};
    const nativeNetImpact = {};
    const resolveArchiveNativeAmt = (txObj, accObj) => {
        const code = String(accObj?.currency || 'COP').trim().toUpperCase();
        if (code !== 'USD' && code !== 'EUR') return 0;
        if (String(txObj.originalCurrency || '').toUpperCase() === code && Number(txObj.originalAmount) > 0) {
            return round2(txObj.originalAmount);
        }
        const fb = Number(financeData?.exchangeRates?.[code]) || (code === 'EUR' ? 4420 : 4150);
        const eff = Number(txObj.exchangeRateApplied) > 0 ? Number(txObj.exchangeRateApplied) : fb;
        return eff > 0 ? round2(round2(txObj.amount) / eff) : 0;
    };
    [...priorYearConsols, ...txsToArchiveInDB].forEach(t => {
        if (t.isDeleted || (t.isSharedTrip && t.paidBy === 'companion')) return;
        const amt = round2(t.amount);
        const fromAcc = getAccountObj(t.account);
        const fromCat = fromAcc.category;

        if (fromCat !== 'pocket') {
            if (!netImpact[t.account]) netImpact[t.account] = 0;
            const isLiab = isLiabilityCategory(fromCat);
            const sign = t.type === 'income' ? (isLiab ? -1 : 1) : (isLiab ? 1 : -1);
            netImpact[t.account] = round2(netImpact[t.account] + (sign * amt));
            const fCode = String(fromAcc?.currency || 'COP').trim().toUpperCase();
            if (fCode === 'USD' || fCode === 'EUR') {
                nativeNetImpact[t.account] = round2((nativeNetImpact[t.account] || 0) + (sign * resolveArchiveNativeAmt(t, fromAcc)));
            }
        }

        if (t.type === 'transfer' && t.toAccount) {
            const toAcc = getAccountObj(t.toAccount);
            const toCat = toAcc.category;
            if (toCat !== 'pocket') {
                if (!netImpact[t.toAccount]) netImpact[t.toAccount] = 0;
                const isToLiab = isLiabilityCategory(toCat);
                const toSign = isToLiab ? -1 : 1;
                netImpact[t.toAccount] = round2(netImpact[t.toAccount] + (toSign * amt));
                const tCode = String(toAcc?.currency || 'COP').trim().toUpperCase();
                if (tCode === 'USD' || tCode === 'EUR') {
                    nativeNetImpact[t.toAccount] = round2((nativeNetImpact[t.toAccount] || 0) + (toSign * resolveArchiveNativeAmt(t, toAcc)));
                }
            }
        }
    });

    const cycleStartDay = getMonthStartDay();
    const safeConsolDay = cycleStartDay > 1 ? Math.max(1, cycleStartDay - 1) : 31;
    const consolidationDate = new Date(targetYear, 11, safeConsolDay, 12, 0, 0);
    const existingKeepIds = new Set(txsToKeep.map(t => t.id));
    let addedCount = 0;

    const allImpactedIds = Array.from(new Set([...Object.keys(netImpact), ...Object.keys(nativeNetImpact)]));
    allImpactedIds.forEach((accId, i) => {
        const accObj = getAccountObj(accId);
        const accCode = String(accObj?.currency || 'COP').trim().toUpperCase();
        const isFx = accCode === 'USD' || accCode === 'EUR';
        const fxRateNow = isFx ? (Number(financeData?.exchangeRates?.[accCode]) || (accCode === 'EUR' ? 4420 : 4150)) : 1;
        const natImp = isFx ? round2(nativeNetImpact[accId] || 0) : 0;
        const impact = isFx ? round2(natImp * fxRateNow) : round2(netImpact[accId] || 0);
        if ((isFx && Math.abs(natImp) >= 0.005) || (!isFx && impact !== 0)) {
            const isLiab = isLiabilityCategory(accObj.category);
            const dirVal = isFx ? natImp : impact;
            const tType = isLiab ? (dirVal > 0 ? 'expense' : 'income') : (dirVal > 0 ? 'income' : 'expense');

            let consolId = consolidationDate.getTime() + i;
            while (existingKeepIds.has(consolId)) consolId += 1;
            existingKeepIds.add(consolId);

            txsToKeep.push({
                id: consolId,
                monthId: cutoffMonthId,
                type: tType,
                status: 'closed',
                account: accId,
                description: `Saldo Consolidado Cierre ${targetYear}`,
                amount: Math.abs(impact),
                ...(isFx ? {
                    originalCurrency: accCode,
                    originalAmount: Math.abs(natImp),
                    exchangeRateApplied: fxRateNow
                } : {}),
                date: `${safeConsolDay} dic, 12:00`,
                isAdjustment: true
            });
            addedCount++;
        }
    });

    try {
        // Magia: Guardamos en IndexedDB antes de tocar localStorage
        await saveToArchiveDB(txsToDelete);
        financeData.transactions = txsToKeep.sort((a, b) => a.id - b.id);
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        return { deleted: txsToDelete.length, added: addedCount, success: true };
    } catch (error) {
        console.error("Error archivando en IndexedDB:", error);
        return { deleted: 0, added: 0, success: false };
    }
};

// ============================================================
// BLOQUE B: PRESUPUESTO ÁGIL, MACROGRUPOS, CAPTURA Y CONCILIACIÓN
if (financeData && financeData.preferences && !globalThis.LumenSecurity?.isVaultLocked?.()) {
    if (financeData.preferences.useGlobalMonthlyBudget === undefined) financeData.preferences.useGlobalMonthlyBudget = false;
    if (financeData.preferences.deductPendingFromBudget === undefined) financeData.preferences.deductPendingFromBudget = false;
    if (financeData.preferences.groupBudgetByMacro === undefined) financeData.preferences.groupBudgetByMacro = false;
    if (financeData.preferences.showBalanceAfterSave === undefined) financeData.preferences.showBalanceAfterSave = true;
}

const getBudgetAgilePrefs = () => {
    const prefs = financeData?.preferences || {};
    const globalAmt = Math.max(0, round2(financeData?.monthlyBudget || 0));
    return {
        useGlobalMonthlyBudget: Boolean(prefs.useGlobalMonthlyBudget && globalAmt > 0),
        rawUseGlobalFlag: Boolean(prefs.useGlobalMonthlyBudget),
        globalMonthlyAmount: globalAmt,
        deductPendingFromBudget: Boolean(prefs.deductPendingFromBudget),
        groupBudgetByMacro: Boolean(prefs.groupBudgetByMacro),
        showBalanceAfterSave: prefs.showBalanceAfterSave !== false
    };
};

const computeGlobalExpenseBudgetSummary = (monthId = getMonthId(viewDate)) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData || !monthId) {
        return {
            status: 'locked',
            monthId: String(monthId || ''),
            isGlobalMode: false,
            deductPending: false,
            globalCap: 0,
            categoryLimitTotal: 0,
            effectiveLimit: 0,
            closedSpent: 0,
            pendingSpent: 0,
            effectiveSpent: 0,
            remaining: 0,
            rawDiff: 0,
            pct: 0,
            rawPct: 0,
            unassignedGlobalPool: 0,
            overAssignedCategories: 0
        };
    }

    const [yStr, mStr] = String(monthId).split('-');
    const year = parseInt(yStr, 10) || currentDate.getFullYear();
    const mIdx = Math.max(0, Math.min(11, (parseInt(mStr, 10) || 1) - 1));
    const prefs = getBudgetAgilePrefs();

    let categoryLimitTotal = 0;
    (financeData.categories?.expense || []).forEach(c => {
        if (!c || c.isArchived) return;
        categoryLimitTotal = round2(categoryLimitTotal + getCategoryLimitForMonth(c, mIdx, year));
    });

    let closedGross = 0;
    let closedRefund = 0;
    let pendingGross = 0;
    let pendingRefund = 0;

    (financeData.transactions || []).forEach(t => {
        if (!t || t.isDeleted || (t.isSharedTrip && t.paidBy === 'companion') || t.isTripIsolated || t.isAdjustment) return;
        if (getTxMonthId(t) !== monthId) return;

        if (t.type === 'expense') {
            if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_') || isTxPayrollDeductedNonCashExpense(t)) return;
            if (t.status === 'pending') {
                pendingGross = round2(pendingGross + round2(t.budgetedAmount || t.amount || 0));
            } else if (isTxClosed(t)) {
                closedGross = round2(closedGross + round2(t.amount || 0));
            }
        } else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) {
            if (t.status === 'pending') {
                pendingRefund = round2(pendingRefund + round2(t.budgetedAmount || t.amount || 0));
            } else if (isTxClosed(t)) {
                closedRefund = round2(closedRefund + round2(t.amount || 0));
            }
        }
    });

    const closedSpent = Math.max(0, round2(closedGross - closedRefund));
    const pendingSpent = Math.max(0, round2(pendingGross - pendingRefund));
    const isGlobalMode = prefs.useGlobalMonthlyBudget;
    const globalCap = prefs.globalMonthlyAmount;
    const effectiveLimit = isGlobalMode ? globalCap : categoryLimitTotal;
    const effectiveSpent = prefs.deductPendingFromBudget ? round2(closedSpent + pendingSpent) : closedSpent;
    const rawDiff = round2(effectiveLimit - effectiveSpent);
    const remaining = Math.max(0, rawDiff);
    const rawPct = effectiveLimit > 0 ? round2((effectiveSpent / effectiveLimit) * 100) : 0;
    const pct = Math.min(100, Math.max(0, rawPct));

    return {
        status: 'ready',
        monthId,
        isGlobalMode,
        rawUseGlobalFlag: prefs.rawUseGlobalFlag,
        deductPending: prefs.deductPendingFromBudget,
        globalCap,
        categoryLimitTotal,
        effectiveLimit,
        closedSpent,
        pendingSpent,
        effectiveSpent,
        remaining,
        rawDiff,
        pct,
        rawPct,
        unassignedGlobalPool: isGlobalMode ? Math.max(0, round2(globalCap - categoryLimitTotal)) : 0,
        overAssignedCategories: isGlobalMode ? Math.max(0, round2(categoryLimitTotal - globalCap)) : 0
    };
};

const LUMEN_MACRO_GROUPS = Object.freeze({
    expense: Object.freeze([
        { id: 'comida', label: 'Comida y Bebida', icon: 'utensils', order: 1 },
        { id: 'hogar', label: 'Hogar y Servicios', icon: 'home', order: 2 },
        { id: 'transporte', label: 'Movilidad y Transporte', icon: 'car', order: 3 },
        { id: 'estilo_vida', label: 'Estilo de Vida y Bienestar', icon: 'shopping-bag', order: 4 },
        { id: 'financieros', label: 'Financieros y Deudas', icon: 'card', order: 5 },
        { id: 'otros_gastos', label: 'Otros Gastos', icon: 'layers', order: 6 }
    ]),
    income: Object.freeze([
        { id: 'ingreso_principal', label: 'Ingreso Principal', icon: 'briefcase', order: 1 },
        { id: 'inversiones_otros', label: 'Inversiones y Otros Ingresos', icon: 'trending-up', order: 2 }
    ])
});

const getMacroGroupsCatalog = (type = 'expense') => (
    type === 'income' ? LUMEN_MACRO_GROUPS.income : LUMEN_MACRO_GROUPS.expense
);

const resolveCategoryMacroGroup = (catObjOrName, type = 'expense') => {
    const cleanType = type === 'income' ? 'income' : 'expense';
    const catalog = getMacroGroupsCatalog(cleanType);
    const explicitId = (catObjOrName && typeof catObjOrName === 'object' && catObjOrName.macroGroup)
        ? String(catObjOrName.macroGroup).trim()
        : '';

    if (explicitId) {
        const foundExplicit = catalog.find(g => g.id === explicitId);
        if (foundExplicit) return foundExplicit;
    }

    const rawName = (catObjOrName && typeof catObjOrName === 'object')
        ? String(catObjOrName.name || '')
        : String(catObjOrName || '');
    const norm = stripLeadingEmoji(rawName)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    if (cleanType === 'income') {
        if (/salario|nomina|quincena|prima|cesantia|honorario|freelance|venta|negocio|comision|sueldo/.test(norm)) {
            return catalog[0];
        }
        return catalog[1];
    }

    if (/alimenta|comida|mercado|supermercado|restaurante|cafe|domicilio|mandado|bebida|almuerzo|cena|desayuno/.test(norm)) {
        return catalog[0];
    }
    if (/vivienda|arriendo|hipoteca|servicio|hogar|casa|apartamento|luz|energia|agua|gas|internet|celular|admin|aseo|mantenimiento/.test(norm)) {
        return catalog[1];
    }
    if (/transporte|movilidad|vehiculo|carro|auto|moto|gasolina|combustible|parqueadero|uber|didi|taxi|peaje|transmilenio|metro|soat/.test(norm)) {
        return catalog[2];
    }
    if (/salud|medicina|farmacia|educacion|universidad|colegio|curso|entretenimiento|ocio|cine|streaming|suscripcion|compra|ropa|mascota|familia|viaje|deporte|gimnasio|regalo|belleza|cuidado/.test(norm)) {
        return catalog[3];
    }
    if (/cuota|interes|tarjeta|credito|prestamo|deuda|banco|bancari|impuesto|dian|4x1000|gmf|seguro|fianza|comision/.test(norm)) {
        return catalog[4];
    }
    return catalog[5];
};

const createQuickCategoryFromPicker = ({ name = '', type = 'expense', parentCategory = '', limit = 0, isFixed = false, macroGroup = '' } = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData) {
        return { ok: false, reason: 'La bóveda está bloqueada.' };
    }
    const cleanType = type === 'income' ? 'income' : 'expense';
    let rawClean = stripLeadingEmoji(String(name || '')).replace(/[<>]/g, '').replace(/::/g, ' ').trim();
    if (!rawClean) {
        return { ok: false, reason: 'Escribe un nombre para la categoría.' };
    }

    let resolvedParent = String(parentCategory || '').trim();
    let targetSubName = '';

    // Permitir sintaxis rápida "Categoría > Subcategoría" si no se eligió padre explícito
    if (!resolvedParent && /\s*[>\/]\s*/.test(rawClean)) {
        const parts = rawClean.split(/\s*[>\/]\s*/).map(s => s.trim()).filter(Boolean);
        if (parts.length >= 2) {
            resolvedParent = parts[0];
            targetSubName = parts.slice(1).join(' ');
        }
    } else if (resolvedParent) {
        targetSubName = rawClean;
    }

    if (!Array.isArray(financeData.categories?.[cleanType])) {
        if (!financeData.categories) financeData.categories = { expense: [], income: [] };
        financeData.categories[cleanType] = [];
    }
    const catList = financeData.categories[cleanType];
    const normCmp = (s) => stripLeadingEmoji(String(s || '')).trim().toLowerCase();

    if (resolvedParent && targetSubName) {
        let parentObj = catList.find(c => normCmp(c.name) === normCmp(resolvedParent));
        if (!parentObj) {
            const safeParent = resolvedParent.slice(0, 44);
            parentObj = {
                name: safeParent,
                icon: typeof inferCategoryIcon === 'function' ? inferCategoryIcon(safeParent, cleanType) : 'layers',
                isArchived: false,
                isFixed: Boolean(isFixed),
                rollover: 'none',
                subcategories: []
            };
            if (macroGroup) parentObj.macroGroup = String(macroGroup);
            catList.push(parentObj);
        } else if (parentObj.isArchived) {
            parentObj.isArchived = false;
        }

        if (!Array.isArray(parentObj.subcategories)) parentObj.subcategories = [];
        const safeSub = targetSubName.slice(0, 44);
        if (normCmp(safeSub) === 'general') {
            return {
                ok: true,
                selectValue: `${parentObj.name}::General`,
                categoryName: parentObj.name,
                subcategoryName: 'General',
                alreadyExisted: true
            };
        }

        const existingSub = parentObj.subcategories.find(s => normCmp(s.name) === normCmp(safeSub));
        if (existingSub) {
            existingSub.isArchived = false;
            if (round2(limit) > 0) existingSub.limit = round2(limit);
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            return {
                ok: true,
                selectValue: `${parentObj.name}::${existingSub.name}`,
                categoryName: parentObj.name,
                subcategoryName: existingSub.name,
                alreadyExisted: true
            };
        }

        parentObj.subcategories.push({
            name: safeSub,
            icon: typeof inferCategoryIcon === 'function' ? inferCategoryIcon(safeSub, cleanType) : 'layers',
            limit: Math.max(0, round2(limit || 0)),
            isArchived: false,
            isFixed: Boolean(isFixed),
            frequency: 'monthly',
            startMonth: 0,
            rollover: 'none',
            isMonthly: false,
            months: []
        });
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        return {
            ok: true,
            selectValue: `${parentObj.name}::${safeSub}`,
            categoryName: parentObj.name,
            subcategoryName: safeSub,
            createdSubcategory: true
        };
    }

    const safeCatName = rawClean.slice(0, 44);
    const existingCat = catList.find(c => normCmp(c.name) === normCmp(safeCatName));
    if (existingCat) {
        if (existingCat.isArchived) {
            existingCat.isArchived = false;
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            return {
                ok: true,
                selectValue: `${existingCat.name}::General`,
                categoryName: existingCat.name,
                subcategoryName: 'General',
                restoredArchived: true
            };
        }
        return { ok: false, reason: 'Ya existe una categoría con ese nombre.' };
    }

    const newCatObj = {
        name: safeCatName,
        icon: typeof inferCategoryIcon === 'function' ? inferCategoryIcon(safeCatName, cleanType) : 'layers',
        isArchived: false,
        isFixed: Boolean(isFixed),
        rollover: 'none',
        subcategories: []
    };
    if (macroGroup) newCatObj.macroGroup = String(macroGroup);
    catList.push(newCatObj);

    const cleanLim = Math.max(0, round2(limit || 0));
    if (cleanLim > 0) {
        if (!financeData.categoryBudgets) financeData.categoryBudgets = {};
        financeData.categoryBudgets[safeCatName] = cleanLim;
    }

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    return {
        ok: true,
        selectValue: `${safeCatName}::General`,
        categoryName: safeCatName,
        subcategoryName: 'General',
        createdSubcategory: false
    };
};

const convertAdjustmentTransactionToReal = (txId, { category = '', subcategory = 'General', description = '' } = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData || !Array.isArray(financeData.transactions)) {
        return { ok: false, reason: 'La bóveda está bloqueada.' };
    }
    const tx = financeData.transactions.find(t => !t.isDeleted && String(t.id) === String(txId));
    if (!tx) {
        return { ok: false, reason: 'No se encontró el movimiento de ajuste.' };
    }
    if (tx.type !== 'expense' && tx.type !== 'income') {
        return { ok: false, reason: 'Solo los ajustes de gasto o ingreso pueden convertirse.' };
    }

    const catList = (financeData.categories?.[tx.type] || []).filter(c => c && !c.isArchived);
    let chosenCat = String(category || '').trim();
    let chosenSub = String(subcategory || 'General').trim() || 'General';

    if (chosenCat.includes('::')) {
        const parts = chosenCat.split('::');
        chosenCat = parts[0] || '';
        chosenSub = parts[1] || 'General';
    }

    if (!chosenCat) {
        const fallback = catList.find(c => /otros/i.test(stripLeadingEmoji(c.name))) || catList[0];
        chosenCat = fallback ? fallback.name : (tx.type === 'income' ? 'Otros Ingresos' : 'Otros Gastos');
    }

    const cleanDesc = stripLeadingEmoji(String(description || tx.description || '')).replace(/[<>]/g, '').trim();
    const isGenericAdjDesc = !cleanDesc || /^ajuste\s*\/\s*reconciliaci[oó]n$/i.test(cleanDesc);

    tx.isAdjustment = false;
    tx.convertedFromAdjustment = true;
    tx.category = chosenCat;
    tx.subcategory = chosenSub;
    tx.description = isGenericAdjDesc
        ? (tx.type === 'expense' ? 'Diferencia de saldo (Gasto)' : 'Diferencia de saldo (Ingreso)')
        : cleanDesc;

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    return { ok: true, tx };
};

const getPostSaveBalanceSnapshot = (accountId, toAccountId = '', txType = 'expense') => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData || !accountId) {
        return { ok: false };
    }
    if (String(accountId) === 'CxC_Gastos_Acompanante') {
        return { ok: false };
    }

    const currMId = getMonthId(currentDate);
    const snap = computeBalancesUpTo(currMId);

    const resolveAccState = (id) => {
        if (!id || String(id) === 'CxC_Gastos_Acompanante') return null;
        const pocket = (financeData.pockets || []).find(p => String(p.id) === String(id));
        if (pocket) {
            return {
                id: String(pocket.id),
                name: stripLeadingEmoji(pocket.name || 'Bolsillo'),
                balance: round2((pocket.principal || 0) + (pocket.yields || 0)),
                isLiability: false,
                isPocket: true
            };
        }
        const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(id));
        if (!acc) return null;
        const rawBal = round2(snap.bals?.[acc.id] || 0);
        const isLiab = isLiabilityCategory(acc.category);
        return {
            id: String(acc.id),
            name: stripLeadingEmoji(acc.name || 'Cuenta'),
            balance: isLiab ? Math.max(0, rawBal) : rawBal,
            isLiability: isLiab,
            isPocket: false
        };
    };

    const primary = resolveAccState(accountId);
    const secondary = (txType === 'transfer' && toAccountId && String(toAccountId) !== String(accountId))
        ? resolveAccState(toAccountId)
        : null;

    if (!primary && !secondary) return { ok: false };
    return {
        ok: true,
        txType,
        primary,
        secondary
    };
};

// C. Bolsillos de Ahorro y Metas
const calcMonthsBetweenDates = (startStr, endStr) => {
    if (!endStr) return 0;
    const todayStr = currentDate.toLocaleDateString('en-CA');
    const [sy, sm, sd] = (startStr || todayStr).split('-').map(Number);
    const [ey, em, ed] = endStr.split('-').map(Number);
    return Math.max(1, (ey - sy) * 12 + (em - sm) + (ed > sd ? 1 : 0));
};

const getEffectiveStartStr = (startDateStr) => {
    const todayStr = currentDate.toLocaleDateString('en-CA');
    return (startDateStr && startDateStr > todayStr) ? startDateStr : todayStr;
};

const computePocketMetrics = (p) => {
    const principal = round2(p.principal || 0);
    const yields = round2(p.yields || 0);
    const balance = round2(principal + yields);
    const goal = round2(p.goal || 0);
    const remaining = Math.max(0, round2(goal - balance));
    const customQuota = round2(p.customQuota || 0);

    let suggestedQuota = 0;
    let monthsLeft = 0;
    let totalMonths = 0;

    if (p.targetDate) {
        const effStart = getEffectiveStartStr(p.startDate);
        monthsLeft = calcMonthsBetweenDates(effStart, p.targetDate);
        totalMonths = calcMonthsBetweenDates(p.startDate || effStart, p.targetDate);
        if (remaining > 0) {
            suggestedQuota = round2(remaining / monthsLeft);
        }
    }

    const activeQuota = customQuota > 0 ? customQuota : suggestedQuota;

    let paceStatus = null;
    if (goal > 0 && p.startDate && p.targetDate && remaining > 0) {
        const todayStr = currentDate.toLocaleDateString('en-CA');
        if (todayStr > p.startDate && totalMonths > 1) {
            const elapsedMonths = Math.max(0, totalMonths - monthsLeft);
            const expectedBalance = round2((goal / totalMonths) * elapsedMonths);
            if (balance >= expectedBalance * 0.95) paceStatus = { label: 'Al día', cls: 'good' };
            else paceStatus = { label: 'Atrasado', cls: 'warn' };
        }
    }

    return { principal, yields, balance, goal, remaining, monthsLeft, totalMonths, suggestedQuota, customQuota, activeQuota, paceStatus };
};

const getPocketsTotalSaved = () => {
    return round2((financeData.pockets || []).reduce((sum, p) => sum + round2((p.principal || 0) + (p.yields || 0)), 0));
};

const computeAllPocketsSummary = (currSnap = null) => {
    let totalSaved = 0, totalYields = 0, totalMonthlySuggested = 0;
    let totalPocketsGoal = 0, sumGoalCappedBal = 0;

    (financeData.pockets || []).forEach(p => {
        const m = computePocketMetrics(p);
        totalSaved = round2(totalSaved + m.balance);
        totalYields = round2(totalYields + m.yields);
        if (m.remaining > 0 || m.customQuota > 0) {
            totalMonthlySuggested = round2(totalMonthlySuggested + m.activeQuota);
        }
        if (m.goal > 0) {
            totalPocketsGoal = round2(totalPocketsGoal + m.goal);
            sumGoalCappedBal = round2(sumGoalCappedBal + Math.min(m.goal, m.balance));
        }
    });

    let pocketsPct = 0;
    if (totalPocketsGoal > 0) pocketsPct = Math.min(100, Math.round((sumGoalCappedBal / totalPocketsGoal) * 100));
    else if (totalSaved > 0 || (currSnap && currSnap.pocketsTotal > 0)) pocketsPct = 100;

    return { totalSaved, totalYields, totalMonthlySuggested, totalPocketsGoal, pocketsPct };
};

// --- FASE 6D: CIFRADO / DESCIFRADO AES-256-GCM + PBKDF2 PARA ARCHIVOS .LUMEN-CSV ---
const encryptTextPayloadAesGcm = async (plainText, password, meta = {}) => {
    if (!globalThis.crypto?.subtle) {
        throw new Error('Tu navegador no permite cifrado Web Crypto en este contexto.');
    }
    const pass = String(password || '');
    if (pass.length < 6) {
        throw new Error('La contraseña debe tener al menos 6 caracteres.');
    }

    const enc = new TextEncoder();
    const salt = new Uint8Array(16);
    const iv = new Uint8Array(12);
    globalThis.crypto.getRandomValues(salt);
    globalThis.crypto.getRandomValues(iv);

    const iterations = 210000;
    const baseKey = await globalThis.crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
    const aesKey = await globalThis.crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt']
    );

    const cipherBuf = await globalThis.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        aesKey,
        enc.encode(String(plainText || ''))
    );

    const toB64 = (buf) => {
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin);
    };

    return JSON.stringify({
        lumenEncryptedCsv: true,
        version: 1,
        alg: 'AES-256-GCM',
        kdf: 'PBKDF2-SHA256',
        iterations,
        salt: toB64(salt),
        iv: toB64(iv),
        ciphertext: toB64(cipherBuf),
        meta: {
            year: meta.year || currentDate.getFullYear(),
            fileName: meta.fileName || 'Paquete_Contador_DIAN.csv',
            createdAt: new Date().toISOString()
        }
    });
};

const decryptTextPayloadAesGcm = async (rawEnvelopeText, password) => {
    if (!globalThis.crypto?.subtle) {
        throw new Error('Tu navegador no permite descifrado Web Crypto en este contexto.');
    }
    const rawStr = String(rawEnvelopeText || '');
    if (rawStr.length > 20 * 1024 * 1024) {
        throw new Error('El archivo excede el tamaño máximo seguro (20 MB).');
    }
    let env;
    try {
        env = JSON.parse(rawStr);
    } catch {
        throw new Error('El archivo seleccionado no es un paquete cifrado válido (.lumen-csv).');
    }
    if (!env || !env.lumenEncryptedCsv || !env.salt || !env.iv || !env.ciphertext) {
        throw new Error('Formato de archivo .lumen-csv inválido o corrupto.');
    }

    const fromB64 = (b64) => {
        const bin = atob(String(b64));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
    };

    const enc = new TextEncoder();
    const dec = new TextDecoder();
    const salt = fromB64(env.salt);
    const iv = fromB64(env.iv);
    const cipherBytes = fromB64(env.ciphertext);
    const iterations = Math.min(600000, Math.max(100000, parseInt(env.iterations, 10) || 210000));

    const baseKey = await globalThis.crypto.subtle.importKey('raw', enc.encode(String(password || '')), 'PBKDF2', false, ['deriveKey']);
    const aesKey = await globalThis.crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt']
    );

    try {
        const plainBuf = await globalThis.crypto.subtle.decrypt(
            { name: 'AES-GCM', iv },
            aesKey,
            cipherBytes
        );
        return { text: dec.decode(plainBuf), meta: env.meta || {} };
    } catch {
        throw new Error('Contraseña incorrecta o archivo dañado.');
    }
};

// ==========================================
// FIN DE ARCHIVO: core.js
// ==========================================

// --- LIMPIEZA TOTAL DE SUGERENCIAS DE AUTOCOMPLETADO (PASADAS Y FUTURAS) ---
const clearLumenAutocompleteMemory = () => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) return false;
    const nowClearMs = Date.now();
    if (!financeData.preferences || typeof financeData.preferences !== 'object') {
        financeData.preferences = {};
    }
    financeData.preferences.autocompleteClearedAt = nowClearMs;
    if (Array.isArray(financeData.transactions)) {
        for (let i = 0; i < financeData.transactions.length; i++) {
            const tx = financeData.transactions[i];
            if (tx && Number(tx.id || 0) >= nowClearMs) {
                tx.acMuted = true;
            }
        }
    }
    delete financeData.preferences.lastAccount;
    delete financeData.preferences.lastCategory;
    try { localStorage.removeItem('lumen_tx_last_acc_by_type_v1'); } catch (_) {}
    localStorage.setItem('myFinances', JSON.stringify(financeData));

    if (typeof globalThis.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        try { globalThis.dispatchEvent(new CustomEvent('lumen:autocomplete-cleared')); } catch (_) {}
    }
    globalThis.LumenViewPerfil?.syncAccountsBudgetUI?.();
    return true;
};
globalThis.clearLumenAutocompleteMemory = clearLumenAutocompleteMemory;

// ============================================================
// MOTOR PURO: 5 REGLAS DE PRESUPUESTO OPCIONALES (v2.3.1)
// ============================================================
const LUMEN_BUDGET_RULE_KEYS = Object.freeze([
    'none',
    'zero_based',
    'rule_50_30_20',
    'pay_yourself_first',
    'biweekly_halves',
    'bare_bones_layers'
]);

const LUMEN_BUDGET_RULES_CATALOG = Object.freeze([
    Object.freeze({
        id: 'zero_based',
        number: 1,
        shortLabel: 'Base Cero',
        title: 'Presupuesto Base Cero',
        tag: 'Control total',
        tone: 'blue',
        whatIs: 'Cada unidad de dinero que ingresa en el mes recibe una tarea concreta (gastos fijos, variables, deudas o ahorro) hasta que Ingreso \u2212 Asignado = 0. Quedar en cero no es gastarlo todo, sino no dejar dinero suelto sin prop\u00f3sito.',
        howItWorks: 'Lumen suma los topes de tus categor\u00edas m\u00e1s tu Meta de Ahorro del mes y los compara con tu ingreso mensual. Te muestra cu\u00e1nto tienes Por asignar para llegar a 0 (o si asignaste de m\u00e1s) y te permite cubrir sobregiros moviendo cupo libre entre categor\u00edas.',
        buildExample: (fmt) => 'Si tu ingreso del mes es ' + fmt(4000000) + ', asignas ' + fmt(2500000) + ' a necesidades, ' + fmt(900000) + ' a variables y ' + fmt(600000) + ' a ahorro \u2192 quedan ' + fmt(0) + ' por asignar. Si en mercado necesitas ' + fmt(100000) + ' extra, los pasas desde ocio y tu plan sigue cuadrado en ' + fmt(0) + '.'
    }),
    Object.freeze({
        id: 'rule_50_30_20',
        number: 2,
        shortLabel: '50 / 30 / 20',
        title: 'Regla 50 / 30 / 20',
        tag: 'Equilibrio',
        tone: 'purple',
        whatIs: 'Divide tu ingreso neto mensual en tres bloques equilibrados: 50% para Necesidades b\u00e1sicas, 30% para Gustos o estilo de vida y 20% para Ahorro o pago acelerado de deudas.',
        howItWorks: 'Lumen agrupa autom\u00e1ticamente tus categor\u00edas entre Necesidades (fijos, vivienda, alimentaci\u00f3n, salud, transporte, obligaciones) y Gustos (ocio, compras, restaurantes, suscripciones), suma tu ahorro del mes y mide cada bloque frente al 50%, 30% y 20% de tu ingreso.',
        buildExample: (fmt) => 'Con un ingreso de ' + fmt(4000000) + ': tu techo saludable es ' + fmt(2000000) + ' en necesidades (50%), ' + fmt(1200000) + ' en gustos (30%) y ' + fmt(800000) + ' destinados a ahorro, bolsillos o abono extra a capital (20%).'
    }),
    Object.freeze({
        id: 'pay_yourself_first',
        number: 3,
        shortLabel: 'P\u00e1gate 1\u00b0',
        title: 'P\u00e1gate a Ti Primero (80 / 20)',
        tag: 'Minimalista',
        tone: 'green',
        whatIs: 'El "anti-presupuesto" ideal para quien no quiere vigilar veinte categor\u00edas: aseguras primero tu ahorro, reservas tus obligaciones fijas y todo lo dem\u00e1s queda en una sola Bolsa Libre.',
        howItWorks: 'Lumen toma tu ingreso mensual, descuenta primero tu Meta de Ahorro (o el 20% sugerido si no has fijado una) y tus gastos fijos/recurrentes, y te muestra cu\u00e1nto te queda en tu Bolsa Libre total y por d\u00eda frente a tus gastos variables.',
        buildExample: (fmt) => 'De ' + fmt(4000000) + ' apartas al inicio ' + fmt(800000) + ' de ahorro (20%) y reservas ' + fmt(1700000) + ' de pagos fijos. Te quedan ' + fmt(1500000) + ' libres (' + fmt(50000) + '/d\u00eda) para gastar con tranquilidad sin controlar micro-topes.'
    }),
    Object.freeze({
        id: 'biweekly_halves',
        number: 4,
        shortLabel: 'Quincenas',
        title: 'Por Quincenas (Mitades 50 / 50)',
        tag: 'N\u00f3mina 1Q / 2Q',
        tone: 'amber',
        whatIs: 'Divide el presupuesto mensual en 1ra Quincena (d\u00edas 1 al 15) y 2da Quincena (d\u00edas 16 al cierre) para evitar que una quincena quede asfixiada por pagos grandes y la otra se descontrole.',
        howItWorks: 'Parte tu tope mensual en dos mitades iguales (1Q y 2Q), mide el gasto real ejecutado en cada tramo seg\u00fan la fecha de tus movimientos y te indica cu\u00e1nto reservar en cada quincena para cubrir el 50% de tus obligaciones fijas.',
        buildExample: (fmt) => 'Con un presupuesto mensual de ' + fmt(3200000) + ', cuentas con ' + fmt(1600000) + ' en la 1Q y ' + fmt(1600000) + ' en la 2Q. Si tu vivienda cuesta ' + fmt(1400000) + ', reservas ' + fmt(700000) + ' en cada quincena para mantener liquidez pareja.'
    }),
    Object.freeze({
        id: 'bare_bones_layers',
        number: 5,
        shortLabel: 'Piso y Capas',
        title: 'Piso y Capas (Ingreso Variable)',
        tag: 'Independientes',
        tone: 'teal',
        whatIs: 'Dise\u00f1ado para independientes, freelancers o ingresos variables: aseguras primero un Piso Vital (lo m\u00ednimo indispensable para operar el mes) y desbloqueas 3 capas a medida que cobras dinero real.',
        howItWorks: 'Lumen calcula tu Piso Vital (autom\u00e1ticamente con tus categor\u00edas fijas/b\u00e1sicas o con el monto piso que elijas) y lo cruza contra tus ingresos realmente cobrados en el mes: Capa 1 cubre el Piso Vital; Capa 2 desbloquea gastos variables; Capa 3 reparte el excedente (70% reserva para meses lentos y 30% libre).',
        buildExample: (fmt) => 'Defines un Piso Vital de ' + fmt(2400000) + ' y un plan total de ' + fmt(3400000) + ': tus primeros ' + fmt(2400000) + ' cobrados aseguran b\u00e1sicos (Capa 1); al cobrar ' + fmt(3400000) + ' habilitas ' + fmt(1000000) + ' para variables (Capa 2); si cobras ' + fmt(4400000) + ', del mill\u00f3n extra blindas ' + fmt(700000) + ' a reserva (70%) y ' + fmt(300000) + ' libres (30%).'
    })
]);

const getBudgetRulesCatalog = () => LUMEN_BUDGET_RULES_CATALOG;

const isEssentialNeedCategory = (catObj) => {
    if (!catObj) return false;
    if (catObj.isFixed === true) return true;
    const raw = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(catObj.name || '') : String(catObj.name || '');
    const norm = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (/restaurante|ocio|entretenimiento|streaming|viaje|vacacion|regalo|antojo|bar\b|licor|juego|hobby|belleza|moda/.test(norm)) {
        return false;
    }
    if (/vivienda|arriendo|alquiler|hipoteca|servicio|hogar|luz|energia|agua|acueducto|gas\b|internet|alimenta|mercado|supermercado|comida|salud|medicina|farmacia|transporte|movilidad|gasolina|peaje|educacion|colegio|universidad|impuesto|cuota|deuda|prestamo|credito|seguro|obligacion/.test(norm)) {
        return true;
    }
    if (typeof resolveCategoryMacroGroup === 'function') {
        const grp = resolveCategoryMacroGroup(catObj, 'expense');
        if (grp && ['comida', 'hogar', 'transporte', 'financieros'].includes(grp.id)) return true;
    }
    return false;
};

const evaluateActiveBudgetRule = (monthId = null) => {
    const refD = (typeof viewDate !== 'undefined' && viewDate) ? viewDate : (typeof currentDate !== 'undefined' ? currentDate : new Date());
    const targetMonthId = /^\d{4}-\d{2}$/.test(String(monthId || '')) ? String(monthId) : getMonthId(refD);
    const [yStr, mStr] = targetMonthId.split('-');
    const yr = parseInt(yStr, 10) || refD.getFullYear();
    const mIdx = Math.max(0, Math.min(11, (parseInt(mStr, 10) || 1) - 1));
    const daysInMonth = new Date(yr, mIdx + 1, 0).getDate();

    const prefs = financeData?.preferences || {};
    const rawMode = String(prefs.budgetRuleMode || 'none').trim();
    const mode = LUMEN_BUDGET_RULE_KEYS.includes(rawMode) ? rawMode : 'none';
    const ruleMeta = LUMEN_BUDGET_RULES_CATALOG.find((r) => r.id === mode) || null;

    const agile = typeof getBudgetAgilePrefs === 'function'
        ? getBudgetAgilePrefs()
        : { deductPendingFromBudget: false, useGlobalMonthlyBudget: false, globalMonthlyAmount: 0 };
    const includePendingExp = Boolean(agile.deductPendingFromBudget);

    const refIncome = typeof getReferenceMonthlyIncomeForBudget === 'function'
        ? round2(getReferenceMonthlyIncomeForBudget(yr, mIdx))
        : 0;
    const flowClosed = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(targetMonthId, false) : { inc: 0, exp: 0, net: 0 };
    const flowProjected = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(targetMonthId, true) : flowClosed;
    const collectedIncome = Math.max(0, round2(flowClosed.inc || 0));
    const pendingIncome = Math.max(0, round2((flowProjected.inc || 0) - collectedIncome));

    const savingsEval = typeof evaluateMonthlySavingsGoal === 'function'
        ? evaluateMonthlySavingsGoal(targetMonthId)
        : { configured: false, targetAmount: 0, achieved: 0, pct: 0 };
    const budgetSum = typeof computeGlobalExpenseBudgetSummary === 'function'
        ? computeGlobalExpenseBudgetSummary(targetMonthId)
        : { effectiveLimit: 0, categoryLimitTotal: 0, effectiveSpent: 0, closedSpent: 0, pendingSpent: 0 };

    const activeExpCats = (financeData?.categories?.expense || []).filter((c) => c && !c.isArchived);
    const catMap = new Map();
    let strictFixedLimit = 0;
    let needsLimit = 0;
    let wantsLimit = 0;

    activeExpCats.forEach((c) => {
        const lim = typeof getCategoryLimitForMonth === 'function' ? round2(getCategoryLimitForMonth(c, mIdx, yr)) : 0;
        const isNeed = isEssentialNeedCategory(c);
        const isFix = Boolean(c.isFixed);
        catMap.set(c.name, { isNeed, isFix, lim });
        if (isFix) strictFixedLimit = round2(strictFixedLimit + lim);
        if (isNeed) needsLimit = round2(needsLimit + lim);
        else wantsLimit = round2(wantsLimit + lim);
    });

    let recFixedEquiv = 0;
    (financeData?.subscriptions || []).forEach((s) => {
        if (!s || s.status !== 'active' || s.type === 'income') return;
        const eq = typeof getRecurringMonthlyEquiv === 'function' ? round2(getRecurringMonthlyEquiv(s)) : round2(s.amount || 0);
        recFixedEquiv = round2(recFixedEquiv + eq);
    });

    let needsSpent = 0;
    let wantsSpent = 0;
    let strictFixedSpent = 0;
    let spent1Q = 0;
    let spent2Q = 0;
    let unallocatedRefunds = 0;

    (financeData?.transactions || []).forEach((t) => {
        if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion')) return;
        if (typeof isTxExcludedFromGlobalStats === 'function' && isTxExcludedFromGlobalStats(t)) return;
        if (getTxMonthId(t) !== targetMonthId) return;
        const validStatus = isTxClosed(t) || (includePendingExp && t.status === 'pending');
        if (!validStatus) return;

        const val = t.status === 'pending' ? round2(t.budgetedAmount || t.amount || 0) : round2(t.amount || 0);
        if (val <= 0) return;

        const dtObj = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, refD) : refD;
        const dayNum = dtObj instanceof Date && !isNaN(dtObj.getTime()) ? dtObj.getDate() : 1;
        const isFirstHalf = dayNum <= 15;

        if (t.type === 'expense') {
            if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_') || isTxPayrollDeductedNonCashExpense(t)) return;
            const cInfo = catMap.get(t.category);
            const isNeedTx = cInfo ? cInfo.isNeed : isEssentialNeedCategory({ name: t.category || '' });
            if (cInfo?.isFix) strictFixedSpent = round2(strictFixedSpent + val);
            if (isNeedTx) needsSpent = round2(needsSpent + val);
            else wantsSpent = round2(wantsSpent + val);

            if (isFirstHalf) spent1Q = round2(spent1Q + val);
            else spent2Q = round2(spent2Q + val);
        } else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) {
            if (t.refundCategory) {
                const cInfo = catMap.get(t.refundCategory);
                const isNeedRef = cInfo ? cInfo.isNeed : isEssentialNeedCategory({ name: t.refundCategory });
                if (cInfo?.isFix) strictFixedSpent = Math.max(0, round2(strictFixedSpent - val));
                if (isNeedRef) needsSpent = Math.max(0, round2(needsSpent - val));
                else wantsSpent = Math.max(0, round2(wantsSpent - val));
            } else {
                unallocatedRefunds = round2(unallocatedRefunds + val);
            }
            if (isFirstHalf) spent1Q = Math.max(0, round2(spent1Q - val));
            else spent2Q = Math.max(0, round2(spent2Q - val));
        }
    });

    if (unallocatedRefunds > 0) {
        const deductWants = Math.min(wantsSpent, unallocatedRefunds);
        wantsSpent = round2(wantsSpent - deductWants);
        const remRef = round2(unallocatedRefunds - deductWants);
        if (remRef > 0) needsSpent = Math.max(0, round2(needsSpent - remRef));
    }

    const effectivePlanLimit = round2(budgetSum.effectiveLimit || 0);
    const effectiveTotalSpent = round2(budgetSum.effectiveSpent || 0);
    const currRealMonthId = getMonthId(typeof currentDate !== 'undefined' ? currentDate : new Date());
    const todayDay = (typeof currentDate !== 'undefined' ? currentDate : new Date()).getDate();
    const daysLeft = targetMonthId === currRealMonthId ? Math.max(1, daysInMonth - todayDay + 1) : daysInMonth;

    // 1. Base Cero
    const zbExpensesPlanned = effectivePlanLimit;
    const zbSavingsPlanned = round2(savingsEval.targetAmount || 0);
    const zbTotalAssigned = round2(zbExpensesPlanned + zbSavingsPlanned);
    const zbUnassigned = round2(refIncome - zbTotalAssigned);

    // 2. 50 / 30 / 20
    const target50 = round2(refIncome * 0.50);
    const target30 = round2(refIncome * 0.30);
    const target20 = round2(refIncome * 0.20);
    const pctNeedsReal = refIncome > 0 ? Math.round((needsSpent / refIncome) * 100) : 0;
    const pctWantsReal = refIncome > 0 ? Math.round((wantsSpent / refIncome) * 100) : 0;
    const pctSaveReal = refIncome > 0 ? Math.round(((savingsEval.achieved || 0) / refIncome) * 100) : 0;

    // 3. Pagate Primero (80 / 20)
    const pyfSavingsTarget = savingsEval.configured ? round2(savingsEval.targetAmount) : round2(refIncome * 0.20);
    const pyfFixedReserve = Math.max(strictFixedLimit, recFixedEquiv, strictFixedSpent);
    const pyfVariableSpent = Math.max(0, round2(effectiveTotalSpent - strictFixedSpent));
    const pyfFreePoolTotal = Math.max(0, round2(refIncome - pyfSavingsTarget - pyfFixedReserve));
    const pyfFreeRemaining = round2(pyfFreePoolTotal - pyfVariableSpent);
    const pyfFreeDaily = pyfFreeRemaining > 0 ? round2(pyfFreeRemaining / daysLeft) : 0;

    // 4. Por Quincenas (Mitades 50 / 50)
    const baseForHalves = effectivePlanLimit > 0
        ? effectivePlanLimit
        : Math.max(0, round2(refIncome - (savingsEval.targetAmount || 0)));
    const halfBudget = round2(baseForHalves / 2);
    const rem1Q = round2(halfBudget - spent1Q);
    const rem2Q = round2(halfBudget - spent2Q);
    const activeHalf = (targetMonthId === currRealMonthId && todayDay > 15) ? '2Q' : '1Q';
    const halfFixedReserve = round2(Math.max(strictFixedLimit, recFixedEquiv) / 2);

    // 5. Piso y Capas (Bare-Bones / Ingreso Variable)
    const customFloor = Math.max(0, round2(prefs.bareBonesFloorAmount || 0));
    const autoFloor = needsLimit > 0
        ? needsLimit
        : (strictFixedLimit > 0 ? strictFixedLimit : (recFixedEquiv > 0 ? recFixedEquiv : round2(effectivePlanLimit * 0.60)));
    const floorAmount = customFloor > 0 ? customFloor : autoFloor;
    const totalLayersCap = Math.max(floorAmount, effectivePlanLimit);
    const layer2Span = Math.max(0, round2(totalLayersCap - floorAmount));
    const layer1Covered = Math.min(collectedIncome, floorAmount);
    const layer1Pct = floorAmount > 0 ? Math.min(100, Math.round((layer1Covered / floorAmount) * 100)) : 100;
    const missingForFloor = Math.max(0, round2(floorAmount - collectedIncome));
    const layer2Covered = collectedIncome > floorAmount ? Math.min(round2(collectedIncome - floorAmount), layer2Span) : 0;
    const layer2Pct = layer2Span > 0
        ? Math.min(100, Math.round((layer2Covered / layer2Span) * 100))
        : (collectedIncome >= floorAmount && floorAmount > 0 ? 100 : 0);
    const layer3Surplus = Math.max(0, round2(collectedIncome - totalLayersCap));
    const layer3Reserve70 = round2(layer3Surplus * 0.70);
    const layer3Free30 = Math.max(0, round2(layer3Surplus - layer3Reserve70));
    let activeLayer = 1;
    if (floorAmount > 0 && collectedIncome >= floorAmount) {
        activeLayer = (totalLayersCap > 0 && collectedIncome > totalLayersCap) ? 3 : 2;
    }

    return {
        mode,
        active: mode !== 'none' && Boolean(ruleMeta),
        ruleMeta,
        monthId: targetMonthId,
        daysInMonth,
        daysLeft,
        refIncome,
        collectedIncome,
        pendingIncome,
        effectivePlanLimit,
        effectiveTotalSpent,
        zeroBased: {
            expensesPlanned: zbExpensesPlanned,
            savingsPlanned: zbSavingsPlanned,
            totalAssigned: zbTotalAssigned,
            unassigned: zbUnassigned,
            isBalanced: refIncome > 0 && Math.abs(zbUnassigned) < 1,
            assignedPct: refIncome > 0 ? Math.min(100, Math.round((zbTotalAssigned / refIncome) * 100)) : 0
        },
        rule503020: {
            target50,
            target30,
            target20,
            needsSpent,
            wantsSpent,
            savingsAchieved: round2(savingsEval.achieved || 0),
            needsLimit,
            wantsLimit,
            pctNeedsReal,
            pctWantsReal,
            pctSaveReal
        },
        payFirst: {
            savingsTarget: pyfSavingsTarget,
            savingsConfigured: Boolean(savingsEval.configured),
            savingsAchieved: round2(savingsEval.achieved || 0),
            fixedReserve: pyfFixedReserve,
            variableSpent: pyfVariableSpent,
            freePoolTotal: pyfFreePoolTotal,
            freeRemaining: pyfFreeRemaining,
            freeDaily: pyfFreeDaily
        },
        biweekly: {
            halfBudget,
            spent1Q,
            spent2Q,
            rem1Q,
            rem2Q,
            activeHalf,
            halfFixedReserve
        },
        bareBones: {
            isCustomFloor: customFloor > 0,
            customFloor,
            autoFloor,
            floorAmount,
            totalLayersCap,
            layer1Covered,
            layer1Pct,
            missingForFloor,
            layer2Span,
            layer2Covered,
            layer2Pct,
            layer3Surplus,
            layer3Reserve70,
            layer3Free30,
            activeLayer
        }
    };
};

globalThis.LUMEN_BUDGET_RULES_CATALOG = LUMEN_BUDGET_RULES_CATALOG;
globalThis.getBudgetRulesCatalog = getBudgetRulesCatalog;
globalThis.isEssentialNeedCategory = isEssentialNeedCategory;
globalThis.evaluateActiveBudgetRule = evaluateActiveBudgetRule;
