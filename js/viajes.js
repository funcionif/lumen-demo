// ============================================================
// JS/VIAJES.JS — MOTOR DE MODO VIAJE MULTI-DIVISA Y REPARTO GRUPAL
// Propósito único: catálogo de divisas, conversión a COP, normalización
// de tramos/viajeros, reparto proporcional, liquidación mínima y estadísticas.
// ============================================================
(() => {
    'use strict';

// D. Modo Viaje (34 Divisas Offline/Online, Multi-Destino, Grupo % o 100/N y Liquidación Mínima)
const TRIP_CURRENCY_CATALOG = Object.freeze({
    COP: Object.freeze({ code: 'COP', label: 'Peso colombiano', symbol: '$', defaultRateToCop: 1, countries: 'Colombia Bogota Medellin Cartagena' }),
    USD: Object.freeze({ code: 'USD', label: 'Dólar estadounidense', symbol: 'US$', defaultRateToCop: 4150, countries: 'Estados Unidos USA Miami Orlando Nueva York Ecuador Panama El Salvador Puerto Rico' }),
    EUR: Object.freeze({ code: 'EUR', label: 'Euro', symbol: '€', defaultRateToCop: 4420, countries: 'Europa Espana Madrid Barcelona Francia Paris Italia Roma Alemania Portugal Paises Bajos Grecia' }),
    MXN: Object.freeze({ code: 'MXN', label: 'Peso mexicano', symbol: 'MX$', defaultRateToCop: 215, countries: 'Mexico Cancun CDMX Guadalajara Tulum' }),
    BRL: Object.freeze({ code: 'BRL', label: 'Real brasileño', symbol: 'R$', defaultRateToCop: 740, countries: 'Brasil Rio Sao Paulo Florianopolis' }),
    PEN: Object.freeze({ code: 'PEN', label: 'Sol peruano', symbol: 'S/', defaultRateToCop: 1110, countries: 'Peru Lima Cusco Machu Picchu' }),
    CLP: Object.freeze({ code: 'CLP', label: 'Peso chileno', symbol: 'CLP$', defaultRateToCop: 4.45, countries: 'Chile Santiago Vina Atacama' }),
    ARS: Object.freeze({ code: 'ARS', label: 'Peso argentino', symbol: 'AR$', defaultRateToCop: 4.1, countries: 'Argentina Buenos Aires Bariloche Mendoza' }),
    CAD: Object.freeze({ code: 'CAD', label: 'Dólar canadiense', symbol: 'CA$', defaultRateToCop: 3020, countries: 'Canada Toronto Montreal Vancouver' }),
    GBP: Object.freeze({ code: 'GBP', label: 'Libra esterlina', symbol: '£', defaultRateToCop: 5250, countries: 'Reino Unido Inglaterra Londres Escocia' }),
    DOP: Object.freeze({ code: 'DOP', label: 'Peso dominicano', symbol: 'RD$', defaultRateToCop: 69, countries: 'Republica Dominicana Punta Cana Santo Domingo' }),
    CRC: Object.freeze({ code: 'CRC', label: 'Colón costarricense', symbol: '₡', defaultRateToCop: 8.1, countries: 'Costa Rica San Jose Guanacaste' }),
    UYU: Object.freeze({ code: 'UYU', label: 'Peso uruguayo', symbol: '$U', defaultRateToCop: 101, countries: 'Uruguay Montevideo Punta del Este' }),
    GTQ: Object.freeze({ code: 'GTQ', label: 'Quetzal guatemalteco', symbol: 'Q', defaultRateToCop: 535, countries: 'Guatemala Antigua' }),
    BOB: Object.freeze({ code: 'BOB', label: 'Boliviano', symbol: 'Bs', defaultRateToCop: 600, countries: 'Bolivia La Paz Uyuni Santa Cruz' }),
    PYG: Object.freeze({ code: 'PYG', label: 'Guaraní paraguayo', symbol: '₲', defaultRateToCop: 0.54, countries: 'Paraguay Asuncion' }),
    PAB: Object.freeze({ code: 'PAB', label: 'Balboa panameño', symbol: 'B/.', defaultRateToCop: 4150, countries: 'Panama Ciudad de Panama' }),
    AWG: Object.freeze({ code: 'AWG', label: 'Florín de Aruba / Caribe', symbol: 'ƒ', defaultRateToCop: 2310, countries: 'Aruba Curazao Bonaire Caribe' }),
    JMD: Object.freeze({ code: 'JMD', label: 'Dólar jamaiquino', symbol: 'J$', defaultRateToCop: 26.5, countries: 'Jamaica Montego Bay' }),
    CHF: Object.freeze({ code: 'CHF', label: 'Franco suizo', symbol: 'CHF', defaultRateToCop: 4720, countries: 'Suiza Zurich Ginebra' }),
    TRY: Object.freeze({ code: 'TRY', label: 'Lira turca', symbol: '₺', defaultRateToCop: 121, countries: 'Turquia Estambul Capadocia' }),
    PLN: Object.freeze({ code: 'PLN', label: 'Zloty polaco', symbol: 'zł', defaultRateToCop: 1040, countries: 'Polonia Varsovia Cracovia' }),
    CZK: Object.freeze({ code: 'CZK', label: 'Corona checa', symbol: 'Kč', defaultRateToCop: 176, countries: 'Republica Checa Praga' }),
    HUF: Object.freeze({ code: 'HUF', label: 'Forinto húngaro', symbol: 'Ft', defaultRateToCop: 11.2, countries: 'Hungria Budapest' }),
    SEK: Object.freeze({ code: 'SEK', label: 'Corona sueca', symbol: 'kr', defaultRateToCop: 390, countries: 'Suecia Estocolmo' }),
    NOK: Object.freeze({ code: 'NOK', label: 'Corona noruega', symbol: 'kr', defaultRateToCop: 378, countries: 'Noruega Oslo' }),
    DKK: Object.freeze({ code: 'DKK', label: 'Corona danesa', symbol: 'kr', defaultRateToCop: 592, countries: 'Dinamarca Copenhague' }),
    JPY: Object.freeze({ code: 'JPY', label: 'Yen japonés', symbol: '¥', defaultRateToCop: 27.5, countries: 'Japon Tokio Kioto Osaka' }),
    CNY: Object.freeze({ code: 'CNY', label: 'Yuan chino', symbol: '¥', defaultRateToCop: 575, countries: 'China Pekin Shanghai Hong Kong' }),
    KRW: Object.freeze({ code: 'KRW', label: 'Won surcoreano', symbol: '₩', defaultRateToCop: 3.02, countries: 'Corea del Sur Seul' }),
    AED: Object.freeze({ code: 'AED', label: 'Dírham de Emiratos', symbol: 'AED', defaultRateToCop: 1130, countries: 'Dubai Emiratos Arabes Abu Dabi' }),
    THB: Object.freeze({ code: 'THB', label: 'Baht tailandés', symbol: '฿', defaultRateToCop: 121, countries: 'Tailandia Bangkok Phuket' }),
    AUD: Object.freeze({ code: 'AUD', label: 'Dólar australiano', symbol: 'A$', defaultRateToCop: 2710, countries: 'Australia Sidney Melbourne' }),
    INR: Object.freeze({ code: 'INR', label: 'Rupia india', symbol: '₹', defaultRateToCop: 49.5, countries: 'India Nueva Delhi Mumbai' }),
    ZAR: Object.freeze({ code: 'ZAR', label: 'Rand sudafricano', symbol: 'R', defaultRateToCop: 228, countries: 'Sudafrica Ciudad del Cabo' })
});

const getTripTagSlug = (name) => {
    const clean = String(name || 'viaje')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .toLowerCase();
    return clean.length >= 2 ? clean : 'viaje';
};

const _roundFxRate = (val) => (typeof round4 === 'function' ? round4(val) : round2(val));

const resolveTripCurrencyRateToCop = (currencyCode = 'COP', explicitRate = 0, rawTrip = null) => {
    const code = String(currencyCode || 'COP').trim().toUpperCase() || 'COP';
    if (code === 'COP') return 1;

    const direct = Number(explicitRate);
    if (Number.isFinite(direct) && direct > 0) return _roundFxRate(direct);

    const tripRate = Number(rawTrip?.customRates?.[code]);
    if (Number.isFinite(tripRate) && tripRate > 0) return _roundFxRate(tripRate);

    const savedRate = Number(typeof financeData === 'object' ? financeData?.exchangeRates?.[code] : 0);
    if (Number.isFinite(savedRate) && savedRate > 0) return _roundFxRate(savedRate);

    const catEntry = TRIP_CURRENCY_CATALOG[code];
    return catEntry ? catEntry.defaultRateToCop : 1;
};

const convertTripCurrencyToCop = (amount, currencyCode = 'COP', explicitRate = 0, rawTrip = null) => {
    const code = String(currencyCode || 'COP').trim().toUpperCase() || 'COP';
    const foreignAmount = Math.max(0, round2(Number(amount) || 0));
    const rateToCop = resolveTripCurrencyRateToCop(code, explicitRate, rawTrip);
    const amountCop = code === 'COP' ? foreignAmount : round2(foreignAmount * rateToCop);
    return { currency: code, foreignAmount, rateToCop, amountCop };
};

const validateTripTravelersShares = (rawTravelers = [], splitMode = 'equal') => {
    const mode = splitMode === 'custom' ? 'custom' : 'equal';
    const seenIds = new Set();
    const cleaned = [];

    const sourceList = Array.isArray(rawTravelers) ? rawTravelers : [];
    sourceList.forEach((item, idx) => {
        if (!item || typeof item !== 'object') return;
        const isMe = Boolean(item.isMe || item.id === 'me');
        const rawId = isMe ? 'me' : String(item.id || `trv_${idx + 1}`).trim().replace(/[^a-zA-Z0-9_-]/g, '');
        const id = rawId || `trv_${idx + 1}`;
        if (seenIds.has(id)) return;
        const rawName = typeof stripLeadingEmoji === 'function'
            ? stripLeadingEmoji(String(item.name || ''))
            : String(item.name || '').trim();
        const name = isMe ? (rawName || 'Tú') : rawName.trim();
        if (!isMe && !name) return;
        seenIds.add(id);
        cleaned.push({
            id,
            name,
            isMe,
            sharePct: Math.max(0, round2(Number(item.sharePct) || 0))
        });
    });

    if (!seenIds.has('me')) {
        cleaned.unshift({ id: 'me', name: 'Tú', isMe: true, sharePct: 100 });
    } else {
        cleaned.sort((a, b) => (a.isMe === b.isMe ? 0 : (a.isMe ? -1 : 1)));
    }

    const n = cleaned.length;
    if (n === 1 || mode === 'equal') {
        const basePct = Math.floor((10000 / n)) / 100;
        let running = 0;
        const eqList = cleaned.map((trv, idx) => {
            if (idx === 0) return { ...trv, sharePct: 0 };
            running = round2(running + basePct);
            return { ...trv, sharePct: basePct };
        });
        eqList[0].sharePct = round2(100 - running);
        return {
            valid: true,
            mode: n === 1 ? 'equal' : mode,
            totalPct: 100,
            diffPct: 0,
            travelers: eqList
        };
    }

    const totalPct = round2(cleaned.reduce((s, t) => s + t.sharePct, 0));
    const diffPct = round2(100 - totalPct);
    const valid = Math.abs(diffPct) <= 0.05 && cleaned.every((t) => t.sharePct >= 0);

    if (valid && diffPct !== 0) {
        cleaned[0] = { ...cleaned[0], sharePct: Math.max(0, round2(cleaned[0].sharePct + diffPct)) };
    }

    return {
        valid,
        mode: 'custom',
        totalPct: valid ? 100 : totalPct,
        diffPct: valid ? 0 : diffPct,
        travelers: cleaned
    };
};

const normalizeTripConfig = (rawTrip = null) => {
    const src = (rawTrip && typeof rawTrip === 'object')
        ? rawTrip
        : ((typeof financeData === 'object' && financeData?.tripMode) ? financeData.tripMode : {});

    const cleanTripName = (typeof stripLeadingEmoji === 'function'
        ? stripLeadingEmoji(String(src.name || ''))
        : String(src.name || '')).trim();
    const active = Boolean(src.active && cleanTripName);
    const tripId = String(src.tripId || '').trim();
    const startedAt = Number(src.startedAt) || 0;
    const masterTag = src.tag ? getTripTagSlug(src.tag) : getTripTagSlug(cleanTripName || 'viaje');
    const baseCurrency = String(src.baseCurrency || 'COP').trim().toUpperCase() || 'COP';
    const isolateBudget = src.isolateBudget !== false;
    const linkedPocketId = src.linkedPocketId ? String(src.linkedPocketId) : null;

    // 1. Normalización de tramos / países (multi-país opcional)
    const rawLegs = Array.isArray(src.legs) ? src.legs : [];
    const seenLegIds = new Set();
    const legs = [];
    rawLegs.forEach((lg, idx) => {
        if (!lg || typeof lg !== 'object') return;
        const isGeneral = Boolean(lg.isGeneral || lg.id === 'leg_general');
        const legName = (typeof stripLeadingEmoji === 'function'
            ? stripLeadingEmoji(String(lg.name || ''))
            : String(lg.name || '')).trim() || (isGeneral ? 'General / Vuelos' : '');
        if (!legName) return;

        const baseId = isGeneral
            ? 'leg_general'
            : String(lg.id || `leg_${getTripTagSlug(legName)}_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '');
        const id = seenLegIds.has(baseId) ? `${baseId}_${idx + 1}` : baseId;
        seenLegIds.add(id);

        const currency = String(lg.currency || baseCurrency || 'COP').trim().toUpperCase() || 'COP';
        const rateToCop = resolveTripCurrencyRateToCop(currency, lg.rateToCop, src);
        const budget = Math.max(0, round2(Number(lg.budget) || 0));
        const tag = isGeneral ? `${masterTag}_general` : getTripTagSlug(lg.tag || legName);

        legs.push({ id, name: legName, tag, isGeneral, currency, rateToCop, budget });
    });

    const legsBudgetSum = round2(legs.reduce((s, l) => s + l.budget, 0));
    const explicitBudget = Math.max(0, round2(Number(src.budget) || 0));
    const totalBudget = legs.length > 0 ? Math.max(explicitBudget, legsBudgetSum) : explicitBudget;

    const requestedActiveLeg = String(src.activeLegId || 'all');
    const activeLegObj = legs.find((l) => l.id === requestedActiveLeg) || null;
    const activeLegId = activeLegObj ? activeLegObj.id : 'all';

    // 2. Normalización retrocompatible de viajeros (50/50 legado -> N viajeros con % o 100/N)
    const rawIsShared = Boolean(src.isShared);
    let seedTravelers = Array.isArray(src.travelers) ? src.travelers : [];
    if (seedTravelers.length === 0) {
        const legacyComp = (typeof stripLeadingEmoji === 'function'
            ? stripLeadingEmoji(String(src.companionName || ''))
            : String(src.companionName || '')).trim();
        if (rawIsShared && legacyComp) {
            seedTravelers = [
                { id: 'me', name: 'Tú', isMe: true, sharePct: 50 },
                { id: 'trv_1', name: legacyComp, isMe: false, sharePct: 50 }
            ];
        } else {
            seedTravelers = [{ id: 'me', name: 'Tú', isMe: true, sharePct: 100 }];
        }
    }

    const splitMode = src.splitMode === 'custom' ? 'custom' : 'equal';
    const shareCheck = validateTripTravelersShares(
        rawIsShared ? seedTravelers : [{ id: 'me', name: 'Tú', isMe: true, sharePct: 100 }],
        splitMode
    );
    const activeTravelers = shareCheck.travelers;
    const companions = activeTravelers.filter((t) => !t.isMe);
    const isShared = Boolean(rawIsShared && companions.length > 0);
    const primaryCompanionName = companions[0]?.name || String(src.companionName || '').trim();

    // 3. Abonos parciales registrados en la configuración del viaje
    const validTravelerIds = new Set(activeTravelers.map((t) => t.id));
    const advances = (Array.isArray(src.advances) ? src.advances : [])
        .map((adv, idx) => {
            if (!adv || typeof adv !== 'object') return null;
            const fromId = String(adv.fromId || '');
            const toId = String(adv.toId || '');
            const amountCop = Math.max(0, round2(Number(adv.amountCop ?? adv.amount) || 0));
            if (!validTravelerIds.has(fromId) || !validTravelerIds.has(toId) || fromId === toId || amountCop <= 0) {
                return null;
            }
            return {
                id: String(adv.id || `adv_${idx + 1}`),
                fromId,
                toId,
                amountCop,
                date: String(adv.date || ''),
                note: String(adv.note || '').trim(),
                linkedTxId: adv.linkedTxId ?? null
            };
        })
        .filter(Boolean);

    return {
        active,
        tripId,
        startedAt,
        name: cleanTripName,
        tag: masterTag,
        baseCurrency,
        budget: totalBudget,
        isolateBudget,
        linkedPocketId,
        hasMultiLegs: legs.length > 0,
        legs,
        activeLegId,
        activeLeg: activeLegObj,
        isShared,
        splitMode: isShared ? shareCheck.mode : 'equal',
        sharesValid: shareCheck.valid,
        sharesTotalPct: shareCheck.totalPct,
        sharesDiffPct: shareCheck.diffPct,
        travelers: isShared ? activeTravelers : [{ id: 'me', name: 'Tú', isMe: true, sharePct: 100 }],
        companions,
        companionName: isShared ? primaryCompanionName : '',
        advances,
        customRates: (src.customRates && typeof src.customRates === 'object') ? { ...src.customRates } : {}
    };
};

const _resolveTripPayerId = (txOrPayerId, cfg) => {
        const travelers = Array.isArray(cfg?.travelers) && cfg.travelers.length > 0
            ? cfg.travelers
            : [{ id: 'me', name: 'Tú', isMe: true, sharePct: 100 }];
        const companions = Array.isArray(cfg?.companions)
            ? cfg.companions
            : travelers.filter((t) => t && !t.isMe && t.id !== 'me');
        const defaultCompId = companions[0]?.id || 'trv_1';
        const validIds = new Set(travelers.map((t) => t.id));

    if (typeof txOrPayerId === 'string') {
        if (txOrPayerId === 'companion') return validIds.has(defaultCompId) ? defaultCompId : 'me';
        return validIds.has(txOrPayerId) ? txOrPayerId : 'me';
    }

    const tx = txOrPayerId || {};
    if (tx.tripPayerId && validIds.has(String(tx.tripPayerId))) {
        return String(tx.tripPayerId);
    }
    if (tx.paidBy === 'companion' || String(tx.account || '') === 'CxC_Gastos_Acompanante') {
        return validIds.has(defaultCompId) ? defaultCompId : 'me';
    }
    return 'me';
};

const _doesTxBelongToTrip = (t, cfg) => {
    if (!t || t.isDeleted || !cfg || !cfg.name) return false;
    if (t.isTripSettlementRecord) return false;
    if (cfg.tripId) {
        return String(t.tripId || '') === cfg.tripId;
    }
    if (t.tripId) return false;
    if (t.tripName && String(t.tripName) === cfg.name) return true;
    if (Array.isArray(t.tags) && t.tags.includes(cfg.tag)) return true;
    if (t.isTripIsolated && t.tripLegId && cfg.legs.some((l) => l.id === String(t.tripLegId))) return true;
    return false;
};

const _resolveTxTripLegId = (t, cfg) => {
    if (!cfg.hasMultiLegs) return 'all';
    if (t?.tripLegId && cfg.legs.some((l) => l.id === String(t.tripLegId))) {
        return String(t.tripLegId);
    }
    if (Array.isArray(t?.tags) && t.tags.length > 0) {
        const tagSet = new Set(t.tags.map((tg) => String(tg || '').toLowerCase()));
        const countryMatch = cfg.legs.find((l) => !l.isGeneral && tagSet.has(l.tag));
        if (countryMatch) return countryMatch.id;
        const generalMatch = cfg.legs.find((l) => l.isGeneral && tagSet.has(l.tag));
        if (generalMatch) return generalMatch.id;
    }
    const generalLeg = cfg.legs.find((l) => l.isGeneral);
    return generalLeg ? generalLeg.id : (cfg.legs[0]?.id || 'all');
};

const computeTripExpenseSplit = ({
        amountCop = 0,
        tripConfig = null,
        payerId = 'me',
        participantIds = null,
        customShares = null,
        isSharedExpense = true
    } = {}) => {
        const amt = Math.max(0, round2(Number(amountCop) || 0));
        const cfg = (
            tripConfig &&
            Array.isArray(tripConfig.travelers) &&
            Array.isArray(tripConfig.companions) &&
            typeof tripConfig.isShared === 'boolean'
        )
            ? tripConfig
            : normalizeTripConfig(tripConfig);

    const resolvedPayerId = _resolveTripPayerId(String(payerId || 'me'), cfg);
    const sharesByTraveler = {};
    const effectivePctByTraveler = {};
    cfg.travelers.forEach((t) => {
        sharesByTraveler[t.id] = 0;
        effectivePctByTraveler[t.id] = 0;
    });

    // 1. Gasto personal (no compartido o viaje individual)
    if (!cfg.isShared || !isSharedExpense) {
        sharesByTraveler[resolvedPayerId] = amt;
        effectivePctByTraveler[resolvedPayerId] = amt > 0 ? 100 : 0;
        const myPersonal = round2(sharesByTraveler.me || 0);
        return {
            amountCop: amt,
            isShared: false,
            payerId: resolvedPayerId,
            paidByLegacy: resolvedPayerId === 'me' ? 'me' : 'companion',
            accountOverride: resolvedPayerId === 'me' ? null : 'CxC_Gastos_Acompanante',
            participantIds: [resolvedPayerId],
            sharesByTraveler,
            effectivePctByTraveler,
            myShare: myPersonal,
            othersShare: round2(amt - myPersonal),
            advancedByMeForOthers: 0
        };
    }

    // 2. Snapshot histórico explícito guardado en la transacción (protege gastos previos si luego cambia el grupo)
    if (customShares && typeof customShares === 'object') {
        const validEntries = cfg.travelers
            .map((trv) => ({ id: trv.id, val: Math.max(0, round2(Number(customShares[trv.id]) || 0)) }))
            .filter((e) => e.val > 0);
        const snapSum = round2(validEntries.reduce((s, e) => s + e.val, 0));

        if (validEntries.length > 0 && snapSum > 0) {
            let assigned = 0;
            validEntries.forEach((e) => {
                const scaled = Math.abs(snapSum - amt) <= 0.05 ? e.val : round2(amt * (e.val / snapSum));
                sharesByTraveler[e.id] = scaled;
                assigned = round2(assigned + scaled);
            });
            const residual = round2(amt - assigned);
            const targetResId = sharesByTraveler[resolvedPayerId] > 0 ? resolvedPayerId : validEntries[0].id;
            sharesByTraveler[targetResId] = Math.max(0, round2(sharesByTraveler[targetResId] + residual));

            validEntries.forEach((e) => {
                effectivePctByTraveler[e.id] = amt > 0 ? round2((sharesByTraveler[e.id] / amt) * 100) : 0;
            });

            const myShareSnap = round2(sharesByTraveler.me || 0);
            const othersSnap = round2(amt - myShareSnap);
            return {
                amountCop: amt,
                isShared: true,
                payerId: resolvedPayerId,
                paidByLegacy: resolvedPayerId === 'me' ? 'me' : 'companion',
                accountOverride: resolvedPayerId === 'me' ? null : 'CxC_Gastos_Acompanante',
                participantIds: validEntries.map((e) => e.id),
                sharesByTraveler,
                effectivePctByTraveler,
                myShare: myShareSnap,
                othersShare: othersSnap,
                advancedByMeForOthers: resolvedPayerId === 'me' ? othersSnap : 0
            };
        }
    }

    // 3. Reparto dinámico (100/N igualitario o % personalizado con redistribución proporcional en subgrupos)
    const validIdSet = new Set(cfg.travelers.map((t) => t.id));
    let activeIds = Array.isArray(participantIds)
        ? participantIds.map(String).filter((id) => validIdSet.has(id))
        : [];
    activeIds = [...new Set(activeIds)];
    if (activeIds.length === 0) {
        activeIds = cfg.travelers.map((t) => t.id);
    }

    const activeTravelers = cfg.travelers.filter((t) => activeIds.includes(t.id));
    const useCustomWeights = cfg.splitMode === 'custom' && activeTravelers.some((t) => t.sharePct > 0);
    const weights = activeTravelers.map((t) => ({
        id: t.id,
        weight: useCustomWeights ? Math.max(0, Number(t.sharePct) || 0) : 1
    }));
    const totalWeight = weights.reduce((s, w) => s + w.weight, 0) || activeTravelers.length;

    let sumAssigned = 0;
    weights.forEach((w) => {
        const val = amt > 0 ? round2(amt * (w.weight / totalWeight)) : 0;
        sharesByTraveler[w.id] = val;
        sumAssigned = round2(sumAssigned + val);
    });

    if (amt > 0) {
        const residual = round2(amt - sumAssigned);
        if (residual !== 0) {
            const sortedByWeight = [...weights].sort((a, b) => b.weight - a.weight);
            const fallbackTarget = sortedByWeight[0]?.id || activeIds[0];
            const residualTarget = (activeIds.includes(resolvedPayerId) && (sharesByTraveler[resolvedPayerId] + residual) >= 0)
                ? resolvedPayerId
                : fallbackTarget;
            sharesByTraveler[residualTarget] = Math.max(0, round2(sharesByTraveler[residualTarget] + residual));
        }
    }

    let pctSum = 0;
    weights.forEach((w, idx) => {
        if (idx === 0) return;
        const p = amt > 0
            ? round2((sharesByTraveler[w.id] / amt) * 100)
            : round2((w.weight / totalWeight) * 100);
        effectivePctByTraveler[w.id] = p;
        pctSum = round2(pctSum + p);
    });
    if (weights.length > 0) {
        effectivePctByTraveler[weights[0].id] = Math.max(0, round2(100 - pctSum));
    }

    const myShare = round2(sharesByTraveler.me || 0);
    const othersShare = round2(amt - myShare);

    return {
        amountCop: amt,
        isShared: true,
        payerId: resolvedPayerId,
        paidByLegacy: resolvedPayerId === 'me' ? 'me' : 'companion',
        accountOverride: resolvedPayerId === 'me' ? null : 'CxC_Gastos_Acompanante',
        participantIds: activeIds,
        sharesByTraveler,
        effectivePctByTraveler,
        myShare,
        othersShare,
        advancedByMeForOthers: resolvedPayerId === 'me' ? othersShare : 0
    };
};

const computeTripGroupSettlement = (rawTrip = null, explicitTransactions = null) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || (!rawTrip && (typeof financeData !== 'object' || !financeData))) {
        return {
            status: 'locked',
            isShared: false,
            totalSharedSpent: 0,
            totalAdvances: 0,
            myNetBalance: 0,
            balances: [],
            minimumTransfers: [],
            collectTransfersForMe: [],
            payTransfersForMe: [],
            peerTransfers: []
        };
    }

    const cfg = normalizeTripConfig(rawTrip);
    const txs = Array.isArray(explicitTransactions)
        ? explicitTransactions
        : (Array.isArray(financeData?.transactions) ? financeData.transactions : []);

    const ledgerByTraveler = {};
    cfg.travelers.forEach((trv) => {
        ledgerByTraveler[trv.id] = {
            id: trv.id,
            name: trv.name,
            isMe: trv.isMe,
            sharePct: trv.sharePct,
            paidShared: 0,
            consumedShared: 0,
            personalSpent: 0,
            advancesSent: 0,
            advancesReceived: 0,
            netBalance: 0
        };
    });

    let totalSharedSpent = 0;

    txs.forEach((t) => {
        if (!t || t.isDeleted || t.type !== 'expense' || t.isAdjustment || t.status === 'pending') return;
        if (!_doesTxBelongToTrip(t, cfg)) return;

        const amt = Math.max(0, round2(t.amount || 0));
        if (amt <= 0) return;

        const payerId = _resolveTripPayerId(t, cfg);
        const isSharedTx = Boolean(cfg.isShared && t.isSharedTrip);

        if (!isSharedTx) {
            if (ledgerByTraveler[payerId]) {
                ledgerByTraveler[payerId].personalSpent = round2(ledgerByTraveler[payerId].personalSpent + amt);
            }
            return;
        }

        const split = computeTripExpenseSplit({
            amountCop: amt,
            tripConfig: cfg,
            payerId,
            participantIds: Array.isArray(t.tripParticipants) ? t.tripParticipants : null,
            customShares: (t.tripSplitShares && typeof t.tripSplitShares === 'object') ? t.tripSplitShares : null,
            isSharedExpense: true
        });

        totalSharedSpent = round2(totalSharedSpent + amt);
        if (ledgerByTraveler[split.payerId]) {
            ledgerByTraveler[split.payerId].paidShared = round2(ledgerByTraveler[split.payerId].paidShared + amt);
        }
        Object.entries(split.sharesByTraveler).forEach(([trvId, shareAmt]) => {
            if (shareAmt > 0 && ledgerByTraveler[trvId]) {
                ledgerByTraveler[trvId].consumedShared = round2(ledgerByTraveler[trvId].consumedShared + shareAmt);
            }
        });
    });

    // Abonos parciales en ruta (configuración + transacciones marcadas como abono del viaje sin doble conteo)
    const countedAdvanceTxIds = new Set();
    let totalAdvances = 0;

    cfg.advances.forEach((adv) => {
        if (adv.linkedTxId !== null && adv.linkedTxId !== undefined && adv.linkedTxId !== '') {
            const linked = txs.find((x) => String(x?.id) === String(adv.linkedTxId));
            if (linked && linked.isDeleted) return;
            countedAdvanceTxIds.add(String(adv.linkedTxId));
        }
        ledgerByTraveler[adv.fromId].advancesSent = round2(ledgerByTraveler[adv.fromId].advancesSent + adv.amountCop);
        ledgerByTraveler[adv.toId].advancesReceived = round2(ledgerByTraveler[adv.toId].advancesReceived + adv.amountCop);
        totalAdvances = round2(totalAdvances + adv.amountCop);
    });

    txs.forEach((t) => {
        if (!t || t.isDeleted || !t.isTripSettlementAdvance) return;
        if (t.status === 'pending' || countedAdvanceTxIds.has(String(t.id))) return;
        if (cfg.tripId) {
            if (String(t.tripId || '') !== cfg.tripId) return;
        } else {
            if (t.tripId) return;
            if (t.tripName && cfg.name && String(t.tripName) !== cfg.name) return;
        }
        const fromId = String(t.tripAdvanceFromId || '');
        const toId = String(t.tripAdvanceToId || '');
        const amt = Math.max(0, round2(t.amount || 0));
        if (!ledgerByTraveler[fromId] || !ledgerByTraveler[toId] || fromId === toId || amt <= 0) return;

        ledgerByTraveler[fromId].advancesSent = round2(ledgerByTraveler[fromId].advancesSent + amt);
        ledgerByTraveler[toId].advancesReceived = round2(ledgerByTraveler[toId].advancesReceived + amt);
        totalAdvances = round2(totalAdvances + amt);
    });

    const balances = cfg.travelers.map((trv) => {
        const row = ledgerByTraveler[trv.id];
        row.netBalance = round2((row.paidShared - row.consumedShared) + row.advancesSent - row.advancesReceived);
        return row;
    });

    // Algoritmo voraz de liquidación con número mínimo de transferencias
    const creditors = balances
        .filter((b) => b.netBalance > 0.01)
        .map((b) => ({ id: b.id, name: b.name, rem: b.netBalance }))
        .sort((a, b) => b.rem - a.rem);

    const debtors = balances
        .filter((b) => b.netBalance < -0.01)
        .map((b) => ({ id: b.id, name: b.name, rem: Math.abs(b.netBalance) }))
        .sort((a, b) => b.rem - a.rem);

    const minimumTransfers = [];
    let dIdx = 0;
    let cIdx = 0;
    while (dIdx < debtors.length && cIdx < creditors.length) {
        const deb = debtors[dIdx];
        const cred = creditors[cIdx];
        const payAmt = round2(Math.min(deb.rem, cred.rem));
        if (payAmt > 0.01) {
            const involvesMe = deb.id === 'me' || cred.id === 'me';
            const directionForMe = cred.id === 'me' ? 'collect' : (deb.id === 'me' ? 'pay' : 'peer');
            minimumTransfers.push({
                fromId: deb.id,
                fromName: deb.name,
                toId: cred.id,
                toName: cred.name,
                amount: payAmt,
                involvesMe,
                directionForMe
            });
        }
        deb.rem = round2(deb.rem - payAmt);
        cred.rem = round2(cred.rem - payAmt);
        if (deb.rem <= 0.01) dIdx++;
        if (cred.rem <= 0.01) cIdx++;
    }

    const myNetBalance = ledgerByTraveler.me ? ledgerByTraveler.me.netBalance : 0;

    return {
        status: 'ready',
        isShared: cfg.isShared,
        splitMode: cfg.splitMode,
        totalSharedSpent,
        totalAdvances,
        myNetBalance,
        balances,
        minimumTransfers,
        collectTransfersForMe: minimumTransfers.filter((tr) => tr.directionForMe === 'collect'),
        payTransfersForMe: minimumTransfers.filter((tr) => tr.directionForMe === 'pay'),
        peerTransfers: minimumTransfers.filter((tr) => tr.directionForMe === 'peer')
    };
};

const computeActiveTripStats = (options = {}) => {
    const emptyStats = {
        spent: 0,
        mySpent: 0,
        totalGroupSpent: 0,
        count: 0,
        budget: 0,
        remaining: 0,
        pct: 0,
        slug: 'viaje',
        mePaid: 0,
        companionPaid: 0,
        advancedByMe: 0,
        activeLegId: 'all',
        activeLeg: null,
        hasMultiLegs: false,
        legsStats: [],
        globalBudget: 0,
        globalMySpent: 0,
        globalGroupSpent: 0,
        globalRemaining: 0,
        globalPct: 0,
        isShared: false,
        travelersCount: 1,
        settlement: null
    };

    if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData !== 'object' || !financeData) {
        return emptyStats;
    }

    const opts = (options && typeof options === 'object') ? options : {};
    const cfg = normalizeTripConfig(opts.tripConfig || financeData.tripMode);
    if (!cfg.name) return emptyStats;

    const requestedScope = opts.legId ? String(opts.legId) : cfg.activeLegId;
    const scopeLegObj = cfg.legs.find((l) => l.id === requestedScope) || null;
    const scopeLegId = scopeLegObj ? scopeLegObj.id : 'all';

    const legBuckets = {};
    cfg.legs.forEach((l) => {
        legBuckets[l.id] = {
            ...l,
            mySpent: 0,
            groupSpent: 0,
            count: 0,
            remaining: l.budget,
            pct: 0,
            budgetInForeign: l.rateToCop > 0 ? round2(l.budget / l.rateToCop) : l.budget,
            remainingInForeign: l.rateToCop > 0 ? round2(l.budget / l.rateToCop) : l.budget
        };
    });

    let globalMySpent = 0;
    let globalGroupSpent = 0;
    let globalCount = 0;
    let scopedMySpent = 0;
    let scopedGroupSpent = 0;
    let scopedCount = 0;
    let mePaid = 0;
    let companionPaid = 0;
    let advancedByMe = 0;

    (financeData.transactions || []).forEach((t) => {
        if (!t || t.isDeleted || t.type !== 'expense' || t.isAdjustment) return;
        if (!_doesTxBelongToTrip(t, cfg)) return;

        const amt = Math.max(0, round2(t.status === 'pending' ? (t.budgetedAmount || t.amount || 0) : (t.amount || 0)));
        const payerId = _resolveTripPayerId(t, cfg);
        const isSharedTx = Boolean(cfg.isShared && t.isSharedTrip);

        const split = isSharedTx
            ? computeTripExpenseSplit({
                amountCop: amt,
                tripConfig: cfg,
                payerId,
                participantIds: Array.isArray(t.tripParticipants) ? t.tripParticipants : null,
                customShares: (t.tripSplitShares && typeof t.tripSplitShares === 'object') ? t.tripSplitShares : null,
                isSharedExpense: true
            })
            : {
                myShare: payerId === 'me' ? amt : 0,
                advancedByMeForOthers: 0
            };

        const myRealPart = round2(split.myShare || 0);
        const legId = _resolveTxTripLegId(t, cfg);

        globalGroupSpent = round2(globalGroupSpent + amt);
        globalMySpent = round2(globalMySpent + myRealPart);
        globalCount += 1;

        if (t.status !== 'pending') {
            if (payerId === 'me') {
                mePaid = round2(mePaid + amt);
                advancedByMe = round2(advancedByMe + round2(split.advancedByMeForOthers || 0));
            } else {
                companionPaid = round2(companionPaid + amt);
            }
        }

        if (legBuckets[legId]) {
            legBuckets[legId].mySpent = round2(legBuckets[legId].mySpent + myRealPart);
            legBuckets[legId].groupSpent = round2(legBuckets[legId].groupSpent + amt);
            legBuckets[legId].count += 1;
        }

        if (scopeLegId === 'all' || legId === scopeLegId) {
            scopedMySpent = round2(scopedMySpent + myRealPart);
            scopedGroupSpent = round2(scopedGroupSpent + amt);
            scopedCount += 1;
        }
    });

    const legsStats = cfg.legs.map((l) => {
        const b = legBuckets[l.id];
        b.remaining = b.budget > 0 ? round2(b.budget - b.mySpent) : 0;
        b.pct = b.budget > 0 ? Math.min(100, Math.round((b.mySpent / b.budget) * 100)) : 0;
        b.remainingInForeign = b.rateToCop > 0 ? round2(b.remaining / b.rateToCop) : b.remaining;
        return b;
    });

    const globalBudget = cfg.budget;
    const globalRemaining = globalBudget > 0 ? round2(globalBudget - globalMySpent) : 0;
    const globalPct = globalBudget > 0 ? Math.min(100, Math.round((globalMySpent / globalBudget) * 100)) : 0;

    const scopedBudget = scopeLegObj ? scopeLegObj.budget : globalBudget;
    const scopedRemaining = scopedBudget > 0 ? round2(scopedBudget - scopedMySpent) : 0;
    const scopedPct = scopedBudget > 0 ? Math.min(100, Math.round((scopedMySpent / scopedBudget) * 100)) : 0;
    const scopedSlug = scopeLegObj && !scopeLegObj.isGeneral ? scopeLegObj.tag : cfg.tag;

    const settlement = cfg.isShared ? computeTripGroupSettlement(cfg) : null;

    return {
        spent: scopedMySpent,
        mySpent: scopedMySpent,
        totalGroupSpent: scopedGroupSpent,
        count: scopedCount,
        budget: scopedBudget,
        remaining: scopedRemaining,
        pct: scopedPct,
        slug: scopedSlug,
        masterSlug: cfg.tag,
        mePaid,
        companionPaid,
        advancedByMe,
        activeLegId: scopeLegId,
        activeLeg: scopeLegObj,
        hasMultiLegs: cfg.hasMultiLegs,
        legsStats,
        globalBudget,
        globalMySpent,
        globalGroupSpent,
        globalRemaining,
        globalPct,
        isShared: cfg.isShared,
        splitMode: cfg.splitMode,
        travelers: cfg.travelers,
        travelersCount: cfg.travelers.length,
        settlement
    };
};

globalThis.TRIP_CURRENCY_CATALOG = TRIP_CURRENCY_CATALOG;
globalThis.getTripTagSlug = getTripTagSlug;
globalThis.resolveTripCurrencyRateToCop = resolveTripCurrencyRateToCop;
globalThis.convertTripCurrencyToCop = convertTripCurrencyToCop;
globalThis.validateTripTravelersShares = validateTripTravelersShares;
globalThis.normalizeTripConfig = normalizeTripConfig;
globalThis.computeTripExpenseSplit = computeTripExpenseSplit;
globalThis.computeTripGroupSettlement = computeTripGroupSettlement;
globalThis.doesTxBelongToTrip = _doesTxBelongToTrip;
globalThis.computeActiveTripStats = computeActiveTripStats;

    const api = Object.freeze({
        TRIP_CURRENCY_CATALOG,
        getTripTagSlug,
        resolveTripCurrencyRateToCop,
        convertTripCurrencyToCop,
        validateTripTravelersShares,
        normalizeTripConfig,
        computeTripExpenseSplit,
        computeTripGroupSettlement,
        doesTxBelongToTrip: _doesTxBelongToTrip,
        computeActiveTripStats
    });

    Object.assign(globalThis, api);
    globalThis.LumenViajes = api;
})();