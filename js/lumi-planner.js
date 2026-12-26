// ============================================================
// js/lumi-planner.js - PLANIFICACION DE OBJETIVOS, ALIAS EN BOVEDA,
// ORQUESTADOR MULTI-INTENCION Y EDUCACION CONTEXTUALIZADA
// Arquitectura Local-First | Fail-Closed | 0 escrituras silenciosas
// ============================================================
(function () {
    'use strict';

    const ALIAS_TTL_MS = 5 * 60 * 1000;
    const MAX_PENDING_ALIAS_TOKENS = 6;
    const MAX_VAULT_ALIASES = 30;
    const ALIAS_TOKEN_RE = /^la_[a-z0-9_]{4,24}$/;

    const pendingAliasTokens = new Map();
    let aliasSeq = 0;

    const r2 = (v) => (typeof round2 === 'function' ? round2(v) : Math.round((Number(v) || 0) * 100) / 100);
    const esc = (v) => (typeof globalThis.escapeHtml === 'function'
        ? globalThis.escapeHtml(v)
        : String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const norm = (s) => (globalThis.LumiNlpCore?.normalizeText
        ? globalThis.LumiNlpCore.normalizeText(s)
        : String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!.,;:()]/g, ' ').replace(/\s+/g, ' ').trim());
    const cleanLbl = (s) => (globalThis.LumiNlpCore?.cleanRawLabel
        ? globalThis.LumiNlpCore.cleanRawLabel(s)
        : (typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(s) : String(s || '').trim()));
    const fmt = (v) => {
        const rawFormatted = typeof formatMoney === 'function'
            ? formatMoney(r2(v))
            : `$ ${Math.round(Number(v) || 0).toLocaleString('es-CO')}`;
        return `<span class="privacy-sensitive">${esc(rawFormatted)}</span>`;
    };
    const fmtPlain = (v) => (typeof formatMoney === 'function'
        ? formatMoney(r2(v))
        : `$ ${Math.round(Number(v) || 0).toLocaleString('es-CO')}`);
    const fmtPct = (v) => esc(String(r2(v)).replace('.', ',')) + '%';
    const plural = (n, s, p) => `${n} ${Math.abs(Number(n) || 0) === 1 ? s : p}`;

    const isVaultLockedNow = () => Boolean(globalThis.LumenSecurity?.isVaultLocked?.());

    // =========================================================================
    // 1. GESTION SEGURA DE ALIAS PERSONALES EN BOVEDA (FAIL-CLOSED)
    // =========================================================================
    const RESERVED_ALIAS_KEYS = new Set([
        'mes', 'hoy', 'ayer', 'total', 'gasto', 'gastos', 'ingreso', 'ingresos', 'pesos', 'cop',
        'usd', 'eur', 'dolar', 'euro', 'tarjeta', 'cuenta', 'saldo', 'deuda', 'ahorro', 'presupuesto', 'cdt', 'alias'
    ]);

    const UNSAFE_ALIAS_KEYS = new Set([
        '__proto__', 'proto', 'prototype', 'constructor',
        'tostring', 'valueof', 'hasownproperty', 'isprototypeof',
        'propertyisenumerable', 'tolocalestring',
        '__definegetter__', '__definesetter__', '__lookupgetter__', '__lookupsetter__'
    ]);

    const isUnsafeAliasKey = (rawAlias, aliasKey) => {
        const rLow = String(rawAlias || '').trim().toLowerCase();
        const kLow = String(aliasKey || '').trim().toLowerCase();
        if (!rLow || !kLow) return true;
        if (/__/.test(rLow) || /__/.test(kLow)) return true;
        if (UNSAFE_ALIAS_KEYS.has(rLow) || UNSAFE_ALIAS_KEYS.has(kLow)) return true;
        return false;
    };

    const ALIAS_CREATE_PATTERNS = [
        /cuando\s+diga\s+["'«“]?([^"'»”]+?)["'»”]?\s+(?:me\s+refiero\s+a|es|son|significa|hablo\s+de)\s+(.+)$/i,
        /^(?:por\s+favor\s+|lumi\s+)?(?:crea(?:r|me)?|guarda(?:r|me)?|agrega(?:r|me)?|define|definir|pon(?:er)?)\s+(?:el\s+|un\s+)?alias\s+["'«“]?([^"'»”=]+?)["'»”]?\s*(?:=|para|como|a|es)\s+(.+)$/i,
        /^alias\s+["'«“]?([^"'»”=]+?)["'»”]?\s*(?:=|->|:|para|es)\s+(.+)$/i
    ];
    const ALIAS_DELETE_RE = /^(?:por\s+favor\s+|lumi\s+)?(?:elimina(?:r|me)?|borra(?:r|me)?|quita(?:r|me)?|remueve)\s+(?:el\s+|mi\s+)?alias\s+["'«“]?([^"'»”?]+?)["'»”?]*$/i;
    const ALIAS_LIST_RE = /\b(?:que\s+alias\s+tengo|mis\s+alias|lista(?:r)?\s+(?:mis\s+)?alias|ver\s+(?:mis\s+)?alias|muestrame\s+(?:mis\s+)?alias)\b/i;

    const isAliasManagementQuery = (rawText) => {
        const s = String(rawText || '').trim();
        if (!s || s.length < 5) return false;
        const n = norm(s);
        if (ALIAS_LIST_RE.test(n)) return true;
        if (ALIAS_DELETE_RE.test(s)) return true;
        return ALIAS_CREATE_PATTERNS.some((re) => re.test(s));
    };

    const getVaultAliases = (data) => {
        if (isVaultLockedNow()) {
            pendingAliasTokens.clear();
            return {};
        }
        const raw = data?.lumiAliases;
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
        const clean = {};
        Object.keys(raw).slice(0, MAX_VAULT_ALIASES).forEach((k) => {
            if (!Object.prototype.hasOwnProperty.call(raw, k)) return;
            const entry = raw[k];
            const nk = norm(k);
            if (!nk || nk.length < 2 || isUnsafeAliasKey(k, nk)) return;
            if (typeof entry === 'string' && entry.trim()) {
                clean[nk] = { alias: k.trim(), targetName: entry.trim(), targetKind: 'entity' };
            } else if (entry && typeof entry === 'object' && typeof entry.targetName === 'string' && entry.targetName.trim()) {
                clean[nk] = {
                    alias: String(entry.alias || k).trim(),
                    targetName: String(entry.targetName).trim(),
                    targetKind: String(entry.targetKind || 'entity')
                };
            }
        });
        return clean;
    };

    const buildAccentInsensitivePattern = (phrase) => {
        const map = { a: '[aáàä]', e: '[eéèë]', i: '[iíìï]', o: '[oóòö]', u: '[uúùü]', n: '[nñ]' };
        return norm(phrase).split(/\s+/).filter(Boolean).map((tok) => {
            return tok.split('').map((ch) => map[ch] || ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
        }).join('\\s+');
    };

    const isAliasWordChar = (ch) => /[a-z0-9\u00c0-\u024f_]/i.test(ch);

    const expandAliasesInText = (rawText, data) => {
        const raw = String(rawText || '');
        if (!raw || isVaultLockedNow() || isAliasManagementQuery(raw)) return raw;
        const aliases = getVaultAliases(data);
        const keys = Object.keys(aliases).sort((a, b) => b.length - a.length);
        if (keys.length === 0) return raw;

        let out = raw;
        keys.forEach((k) => {
            const entry = aliases[k];
            if (!entry || !entry.targetName) return;
            const pat = buildAccentInsensitivePattern(k);
            if (!pat) return;
            const re = new RegExp(pat, 'gi');
            out = out.replace(re, (match, offset, full) => {
                const prev = offset > 0 ? full[offset - 1] : '';
                const next = (offset + match.length) < full.length ? full[offset + match.length] : '';
                if (prev && isAliasWordChar(prev)) return match;
                if (next && isAliasWordChar(next)) return match;
                return entry.targetName;
            });
        });
        return out;
    };

    const resolveAliasTargetInData = (rawTarget, data) => {
        const tNorm = norm(rawTarget);
        if (!tNorm || tNorm.length < 2 || !data) return null;
        const candidates = [];

        (data.customAccounts || []).forEach((a) => {
            if (!a || a.isArchived) return;
            candidates.push({ name: cleanLbl(a.name), kind: a.category === 'credit_card' ? 'tarjeta' : (a.category === 'debt' ? 'deuda' : 'cuenta') });
        });
        (data.categories?.expense || []).forEach((c) => {
            if (!c || c.isArchived) return;
            candidates.push({ name: cleanLbl(c.name), kind: 'categoría de gasto' });
        });
        (data.categories?.income || []).forEach((c) => {
            if (!c || c.isArchived) return;
            candidates.push({ name: cleanLbl(c.name), kind: 'categoría de ingreso' });
        });
        (data.pockets || []).forEach((p) => {
            if (!p || p.isArchived) return;
            candidates.push({ name: cleanLbl(p.name), kind: 'bolsillo' });
        });

        let exact = candidates.find((c) => norm(c.name) === tNorm);
        if (exact) return exact;
        let partial = candidates.find((c) => norm(c.name).includes(tNorm) || (tNorm.length >= 4 && tNorm.includes(norm(c.name))));
        return partial || null;
    };

    const pruneAliasTokens = () => {
        const now = Date.now();
        pendingAliasTokens.forEach((v, k) => {
            if ((now - v.createdAt) > ALIAS_TTL_MS) pendingAliasTokens.delete(k);
        });
    };

    const createPendingAliasToken = (actionObj) => {
        pruneAliasTokens();
        const id = `la_${++aliasSeq}_${Math.random().toString(36).slice(2, 8)}`;
        pendingAliasTokens.set(id, { createdAt: Date.now(), action: actionObj });
        while (pendingAliasTokens.size > MAX_PENDING_ALIAS_TOKENS) {
            const firstKey = pendingAliasTokens.keys().next().value;
            pendingAliasTokens.delete(firstKey);
        }
        return id;
    };

    const consumePendingAliasAction = (tokenId) => {
        if (isVaultLockedNow()) {
            pendingAliasTokens.clear();
            return null;
        }
        const id = String(tokenId || '').trim();
        if (!ALIAS_TOKEN_RE.test(id)) return null;
        pruneAliasTokens();
        const entry = pendingAliasTokens.get(id);
        if (!entry) return null;
        pendingAliasTokens.delete(id);
        return { ...entry.action };
    };

    const clearPendingAliases = () => {
        pendingAliasTokens.clear();
    };

    const peekPendingAliasCount = () => {
        if (isVaultLockedNow()) {
            pendingAliasTokens.clear();
            return 0;
        }
        pruneAliasTokens();
        return pendingAliasTokens.size;
    };

    const tryResolveAliasCommand = (ctx, SVG) => {
        if (!ctx || !isAliasManagementQuery(ctx.raw)) return null;
        if (isVaultLockedNow()) {
            return {
                title: 'Bóveda bloqueada',
                answer: `<span style="color:var(--warning);">${SVG.warn}</span> Desbloquea tu bóveda para consultar o modificar tus alias personales.`,
                intentId: 'H-ALIAS-LOCKED',
                actions: []
            };
        }

        const raw = String(ctx.raw || '').trim();
        const n = norm(raw);

        // 1. Listar alias
        if (ALIAS_LIST_RE.test(n)) {
            const aliases = getVaultAliases(ctx.data);
            const entries = Object.values(aliases);
            if (entries.length === 0) {
                return {
                    title: 'Sin alias personales guardados',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Todavía no has definido alias en tu bóveda. Puedes crear uno escribiendo: <i>"Cuando diga 'la azul' me refiero a Visa Clásica"</i>.`,
                    intentId: 'H-ALIAS-LIST',
                    actions: []
                };
            }
            const rows = entries.map((e) => `• <b>"${esc(e.alias)}"</b> → <b>${esc(e.targetName)}</b> <small style="color:var(--text-muted);">(${esc(e.targetKind)})</small>`).join('<br>');
            return {
                title: `Tus alias en bóveda (${entries.length})`,
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> Vocabulario personal protegido dentro de tu bóveda cifrada:<br><br>${rows}<br><br><small style="color:var(--text-muted);">Para borrar alguno escribe: <i>"Elimina el alias ${esc(entries[0].alias)}"</i>.</small>`,
                intentId: 'H-ALIAS-LIST',
                actions: []
            };
        }

        // 2. Eliminar alias (con confirmacion explicita, 0 escrituras silenciosas)
        const delM = raw.match(ALIAS_DELETE_RE);
        if (delM) {
            const aliasClean = String(delM[1] || '').trim().replace(/^["'«“]+|["'»”]+$/g, '');
            const aliasKey = norm(aliasClean);
            const existing = isUnsafeAliasKey(aliasClean, aliasKey) ? null : getVaultAliases(ctx.data)[aliasKey];
            if (!existing) {
                return {
                    title: 'Alias no encontrado',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> No encontré ningún alias guardado con el nombre <b>"${esc(aliasClean)}"</b>.`,
                    intentId: 'H-ALIAS-INVALID',
                    actions: []
                };
            }
            const tokenId = createPendingAliasToken({ op: 'delete', aliasKey, alias: existing.alias, targetName: existing.targetName });
            return {
                title: `Confirmar eliminación de alias`,
                answer: `<span style="color:var(--warning);">${SVG.warn}</span> <b>[Pendiente de confirmación]</b> Quieres eliminar el alias <b>"${esc(existing.alias)}"</b> (→ ${esc(existing.targetName)}) de tu bóveda.<br><br><small style="color:var(--text-muted);">No se ha modificado nada todavía. Toca el botón para confirmar.</small>`,
                intentId: 'H-ALIAS-CONFIRM',
                actions: [{ cmd: 'confirmLumiAliasFlow', args: [tokenId], label: 'Eliminar alias', icon: 'check', variant: 'primary' }]
            };
        }

        // 3. Crear alias (con confirmacion explicita, 0 escrituras silenciosas)
        for (const re of ALIAS_CREATE_PATTERNS) {
            const m = raw.match(re);
            if (!m) continue;
            const rawAlias = String(m[1] || '').trim().replace(/^["'«“]+|["'»”]+$/g, '');
            const rawTarget = String(m[2] || '').trim().replace(/[.?!]+$/, '').replace(/^["'«“]+|["'»”]+$/g, '');
            const aliasKey = norm(rawAlias);

            if (!aliasKey || aliasKey.length < 2 || aliasKey.length > 32 || RESERVED_ALIAS_KEYS.has(aliasKey) || isUnsafeAliasKey(rawAlias, aliasKey)) {
                return {
                    title: 'Alias no válido',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> El alias <b>"${esc(rawAlias)}"</b> es demasiado corto o corresponde a una palabra reservada del motor. Usa una frase corta como <i>"la azul"</i> o <i>"el apto"</i>.`,
                    intentId: 'H-ALIAS-INVALID',
                    actions: []
                };
            }

            const resolved = resolveAliasTargetInData(rawTarget, ctx.data);
            if (!resolved) {
                return {
                    title: 'Cuenta o categoría no encontrada',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> No encontré una cuenta, tarjeta, categoría o bolsillo llamado <b>"${esc(rawTarget)}"</b> en Lumen. Verifica el nombre exacto para asociar tu alias <b>"${esc(rawAlias)}"</b>.`,
                    intentId: 'H-ALIAS-INVALID',
                    actions: []
                };
            }

            const tokenId = createPendingAliasToken({
                op: 'set',
                aliasKey,
                alias: rawAlias,
                targetName: resolved.name,
                targetKind: resolved.kind
            });

            return {
                title: `Confirmar nuevo alias: "${esc(rawAlias)}"`,
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> <b>[Pendiente de confirmación en bóveda]</b><br><br>` +
                    `• <b>Alias:</b> "${esc(rawAlias)}"<br>` +
                    `• <b>Apunta a:</b> <b>${esc(resolved.name)}</b> (${esc(resolved.kind)})<br><br>` +
                    `<small style="color:var(--text-muted);">Se guardará cifrado dentro de tu bóveda local solo cuando pulses confirmar. Lumi nunca modifica datos sin tu autorización.</small>`,
                intentId: 'H-ALIAS-CONFIRM',
                actions: [{ cmd: 'confirmLumiAliasFlow', args: [tokenId], label: 'Guardar alias', icon: 'check', variant: 'primary' }]
            };
        }

        return null;
    };

    // =========================================================================
    // 2. PLANIFICACION ESTRUCTURADA DE OBJETIVOS FINANCIEROS (H-GOAL-PLAN)
    // =========================================================================
    const GOAL_PLAN_RE = /\b(?:quiero\s+(?:ahorrar|juntar|reunir|pagar|liquidar|saldar)|como\s+puedo\s+(?:ahorrar|juntar|pagar|liquidar|saldar)|plan\s+(?:para|de)\s+(?:ahorrar|juntar|pagar|liquidar|saldar)|que\s+plan\s+me\s+propones|meta\s+de\s+ahorrar)\b/;

    const MONTH_NAME_TO_IDX = {
        enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5,
        julio: 6, agosto: 7, septiembre: 8, setiembre: 8, octubre: 9, noviembre: 10, diciembre: 11
    };

    const parseGoalHorizonMonths = (ctx) => {
        const q = norm(ctx.raw);
        const wMap = { un: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, dieciocho: 18, veinticuatro: 24 };
        const mDur = q.match(/\b(?:en|durante|por|a)\s+(\d{1,2}|un|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|dieciocho|veinticuatro)\s+(mes|meses|ano|anos)\b/);
        if (mDur) {
            const qty = wMap[mDur[1]] || parseInt(mDur[1], 10) || 0;
            if (qty > 0) return Math.max(1, Math.min(120, mDur[2].startsWith('ano') ? qty * 12 : qty));
        }
        const mByMonth = q.match(/\b(?:antes\s+de|para|hasta)\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\b/);
        if (mByMonth) {
            const targetM = MONTH_NAME_TO_IDX[mByMonth[1]];
            const curM = ctx.now.getMonth();
            let diff = targetM - curM;
            if (diff <= 0) diff += 12;
            return Math.max(1, Math.min(24, diff));
        }
        return 0;
    };

    const computeMonthlyCashflowBaseline = (ctx) => {
        if (!globalThis.LumiMemoryCore?.getMonthlyLedgerIndex) return { avgIncome: 0, avgExpense: 0, avgSurplus: 0, monthsUsed: 0 };
        const ledger = globalThis.LumiMemoryCore.getMonthlyLedgerIndex(ctx.data, ctx.dataFingerprint);
        const [y0, m0] = String(ctx.monthId || '').split('-').map(Number);
        let incSum = 0;
        let expSum = 0;
        let used = 0;
        for (let k = 0; k < 3; k++) {
            const dt = new Date(y0, (m0 - 1) - k, 1);
            const mId = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
            const b = ledger.byMonth.get(mId);
            if (!b || (b.incomeTotal <= 0 && b.expenseNet <= 0)) continue;
            incSum = r2(incSum + b.incomeTotal);
            expSum = r2(expSum + b.expenseNet);
            used++;
        }
        if (used === 0) return { avgIncome: 0, avgExpense: 0, avgSurplus: 0, monthsUsed: 0 };
        const avgIncome = r2(incSum / used);
        const avgExpense = r2(expSum / used);
        return { avgIncome, avgExpense, avgSurplus: r2(avgIncome - avgExpense), monthsUsed: used };
    };

    const findCuttableCategories = (ctx) => {
        if (!globalThis.LumiMemoryCore?.getMonthlyExpenseBreakdown) return [];
        const bk = globalThis.LumiMemoryCore.getMonthlyExpenseBreakdown(ctx.data, ctx.monthId, ctx.dataFingerprint);
        const fixedSet = new Set(
            (ctx.data?.categories?.expense || []).filter((c) => c && c.isFixed).map((c) => norm(cleanLbl(c.name)))
        );
        return (bk.items || [])
            .filter((it) => it.spent > 0 && !fixedSet.has(norm(it.cleanName)))
            .sort((a, b) => b.spent - a.spent)
            .slice(0, 3);
    };

    const tryResolveGoalPlan = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!GOAL_PLAN_RE.test(q)) return null;
        if (/\b(bolsillo\s+de\s+ahorro|crear\s+un\s+bolsillo)\b/.test(q)) return null;

        const months = parseGoalHorizonMonths(ctx);
        const isDebtGoal = /\b(pagar|liquidar|saldar)\b/.test(q) && /\b(tarjeta|tarjetas|deuda|deudas|credito|prestamo|visa|mastercard)\b/.test(q);
        const baseFlow = computeMonthlyCashflowBaseline(ctx);

        // Subcaso A: Plan de pago de deuda en N meses
        if (isDebtGoal) {
            const liabs = (ctx.data?.customAccounts || [])
                .filter((a) => a && (a.category === 'credit_card' || a.category === 'debt') && r2(ctx.balances?.[a.id] || 0) > 0);
            if (liabs.length === 0) {
                return {
                    title: 'No registras deudas activas',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Actualmente no tienes tarjetas ni préstamos con saldo pendiente.`,
                    intentId: 'H-GOAL-PLAN'
                };
            }
            const targetAcc = ctx.entities?.cuentaOCard
                ? liabs.find((a) => String(a.id) === String(ctx.entities.cuentaOCard.id))
                : null;
            const pool = targetAcc ? [targetAcc] : liabs;
            const horizon = months > 0 ? months : 12;

            let totalBal = 0;
            let totalMonthlyReq = 0;
            let totalInterestEst = 0;
            pool.forEach((acc) => {
                const bal = Math.abs(r2(ctx.balances[acc.id] || 0));
                totalBal = r2(totalBal + bal);
                const isCard = acc.category === 'credit_card';
                const rate = parseFloat(isCard ? acc.rate : acc.debtRate) || 0;
                const rType = String(isCard ? (acc.rateType || 'monthly') : (acc.debtRateType || 'monthly')).toLowerCase();
                if (rate > 0 && typeof calculateAmortization === 'function') {
                    const am = calculateAmortization(bal, horizon, rate, rType === 'annual' ? 'annual' : 'monthly');
                    totalMonthlyReq = r2(totalMonthlyReq + am.payment);
                    totalInterestEst = r2(totalInterestEst + am.totalInterest);
                } else {
                    totalMonthlyReq = r2(totalMonthlyReq + r2(bal / horizon));
                }
            });

            const scopeLbl = targetAcc ? cleanLbl(targetAcc.name) : `${plural(pool.length, 'obligación', 'obligaciones')} activas`;
            const gap = r2(totalMonthlyReq - Math.max(0, baseFlow.avgSurplus));
            const feasible = gap <= 0 && baseFlow.monthsUsed > 0;
            const cuts = gap > 0 ? findCuttableCategories(ctx) : [];
            const cutLine = cuts.length > 0
                ? `<br>• <b>Rubros variables ajustables:</b> ${cuts.map((c) => `${esc(c.cleanName)} (${fmt(c.spent)}/mes)`).join(', ')}.`
                : '';

            const viz = globalThis.LumiAnalyticsCore?.renderCompareBarsSvg
                ? globalThis.LumiAnalyticsCore.renderCompareBarsSvg({
                    caption: `Plan de pago ${scopeLbl} (${plural(horizon, 'mes', 'meses')})`,
                    items: [
                        { label: 'Excedente mensual est.', value: Math.max(0, baseFlow.avgSurplus), tone: feasible ? 'positive' : 'warning' },
                        { label: 'Cuota mensual requerida', value: totalMonthlyReq, tone: 'accent' }
                    ]
                })
                : '';

            const statusTxt = baseFlow.monthsUsed === 0
                ? 'Registra ingresos y gastos mensuales para validar si esta cuota cabe en tu flujo.'
                : (feasible
                    ? `Tu excedente promedio (${fmt(baseFlow.avgSurplus)}/mes) <strong style="color:var(--positive);">cubre el plan</strong> dejando ${fmt(Math.abs(gap))}/mes de margen.`
                    : `Faltarían <strong style="color:var(--negative);">${fmt(gap)}/mes</strong> frente a tu excedente promedio (${fmt(baseFlow.avgSurplus)}/mes); considera recortar gastos variables o extender el plazo.`);

            return {
                title: `Plan de pago: ${esc(scopeLbl)} en ${plural(horizon, 'mes', 'meses')}`,
                answer: `<span style="color:${feasible ? 'var(--positive)' : 'var(--accent)'};">${SVG.chart}</span> Para liquidar <b>${esc(scopeLbl)}</b> (saldo <b>${fmt(totalBal)}</b>) en <b>${plural(horizon, 'mes', 'meses')}</b>:<br><br>` +
                    `• <b>Cuota mensual objetivo:</b> <b>${fmt(totalMonthlyReq)}/mes</b> (intereses estimados en el plazo: ${fmt(totalInterestEst)}).<br>` +
                    `• <b>Viabilidad en tu flujo:</b> ${statusTxt}${cutLine}${viz}`,
                intentId: 'H-GOAL-PLAN',
                actions: [{ cmd: 'openDebtPlannerFlow', args: [], label: 'Abrir plan de deudas', icon: 'scale', variant: 'primary' }],
                quickOptions: ['¿De dónde salió ese número?'],
                provenance: {
                    epistemicClass: 'Plan matemático sobre tus registros',
                    sourceFunctions: ['LumiPlannerCore.tryResolveGoalPlan', 'calculateAmortization', 'LumiMemoryCore.getMonthlyLedgerIndex'],
                    period: `${horizon} meses`,
                    filters: [`Objetivo: ${scopeLbl}`],
                    exclusions: [],
                    assumptions: [`Plazo ${horizon} meses`, `Base de flujo promediada en ${baseFlow.monthsUsed} mes(es)`],
                    limitations: ['Asume pagos puntuales y sin nuevos consumos a cuotas sobre el mismo producto.']
                }
            };
        }

        // Subcaso B: Plan de ahorro para monto objetivo en N meses
        const targetAmt = r2(ctx.extAmt || 0);
        if (!(targetAmt >= 10000)) {
            return {
                title: 'Indica monto y plazo de tu objetivo',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Dime cuánto quieres ahorrar y en cuántos meses (ej. <i>"Quiero ahorrar $ 12.000.000 en 18 meses, ¿qué plan me propones?"</i>) para calcular tu cuota mensual y brecha real.`,
                intentId: 'H-GOAL-PLAN',
                confidenceLevel: 'INSUFFICIENT_DATA'
            };
        }

        const horizon = months > 0 ? months : 12;
        const horizonAssumed = !(months > 0);
        const reqMonthly = r2(targetAmt / horizon);
        const gap = r2(reqMonthly - Math.max(0, baseFlow.avgSurplus));
        const feasible = gap <= 0 && baseFlow.monthsUsed > 0;
        const cuts = gap > 0 ? findCuttableCategories(ctx) : [];
        const totalCuttable = r2(cuts.reduce((s, c) => s + c.spent, 0));

        let actionSteps = '';
        if (baseFlow.monthsUsed === 0) {
            actionSteps = `• <b>Paso 1:</b> Crea un bolsillo objetivo por ${fmt(targetAmt)} con aporte de ${fmt(reqMonthly)}/mes.<br>• <b>Paso 2:</b> Registra tus ingresos y gastos del mes para contrastar tu excedente real.`;
        } else if (feasible) {
            actionSteps = `• <b>Viabilidad:</b> <strong style="color:var(--positive);">Alcanzable con tu flujo actual</strong>. Tu excedente medio (${fmt(baseFlow.avgSurplus)}/mes) cubre ${fmt(reqMonthly)}/mes y te deja ${fmt(Math.abs(gap))}/mes libres.<br>` +
                `• <b>Ejecución sugerida:</b> automatiza la transferencia mensual a un bolsillo o cuenta remunerada apenas recibas tu ingreso.`;
        } else {
            const cutPct = totalCuttable > 0 ? Math.min(100, Math.ceil((gap / totalCuttable) * 100)) : 0;
            const realisticMonths = baseFlow.avgSurplus > 0 ? Math.ceil(targetAmt / baseFlow.avgSurplus) : 0;
            actionSteps = `• <b>Brecha detectada:</b> tu excedente medio (${fmt(baseFlow.avgSurplus)}/mes) está <strong style="color:var(--negative);">${fmt(gap)}/mes por debajo</strong> de la cuota requerida.<br>` +
                (cuts.length > 0 ? `• <b>Opción A (ajuste de gasto):</b> reducir aprox. <b>${cutPct}%</b> combinado en ${cuts.map((c) => `${esc(c.cleanName)} (${fmt(c.spent)})`).join(', ')}.<br>` : '') +
                (realisticMonths > 0 ? `• <b>Opción B (ajustar plazo):</b> manteniendo tu excedente actual (${fmt(baseFlow.avgSurplus)}/mes), alcanzarías ${fmt(targetAmt)} en aprox. <b>${plural(realisticMonths, 'mes', 'meses')}</b>.` : '');
        }

        const viz = globalThis.LumiAnalyticsCore?.renderCompareBarsSvg
            ? globalThis.LumiAnalyticsCore.renderCompareBarsSvg({
                caption: `Plan de ahorro (${plural(horizon, 'mes', 'meses')})`,
                items: [
                    { label: 'Excedente mensual real', value: Math.max(0, baseFlow.avgSurplus), tone: feasible ? 'positive' : 'warning' },
                    { label: 'Ahorro mensual requerido', value: reqMonthly, tone: 'accent' }
                ]
            })
            : '';

        return {
            title: `Plan para ahorrar ${fmtPlain(targetAmt)} en ${plural(horizon, 'mes', 'meses')}`,
            answer: `<span style="color:${feasible ? 'var(--positive)' : 'var(--accent)'};">${SVG.chart}</span> Para reunir <b>${fmt(targetAmt)}</b> en <b>${plural(horizon, 'mes', 'meses')}</b>${horizonAssumed ? ' <i>(horizonte base 12 meses)</i>' : ''}:<br><br>` +
                `• <b>Cuota mensual requerida:</b> <b>${fmt(reqMonthly)}/mes</b>.<br>` +
                `${actionSteps}${viz}` +
                `<small style="color:var(--text-muted); display:block; margin-top:6px;">Cálculo lineal sin asumir rendimientos futuros (si usas cuenta remunerada o CDT, el esfuerzo mensual sería ligeramente menor).</small>`,
            intentId: 'H-GOAL-PLAN',
            actions: [{ cmd: 'openPocketsFlow', args: [], label: 'Crear bolsillo meta', icon: 'piggy-bank', variant: 'primary' }],
            quickOptions: ['¿De dónde salió ese número?'],
            provenance: {
                epistemicClass: 'Plan matemático con datos reales de flujo',
                sourceFunctions: ['LumiPlannerCore.tryResolveGoalPlan', 'LumiMemoryCore.getMonthlyLedgerIndex'],
                period: `${horizon} meses`,
                filters: [`Meta: ${targetAmt}`],
                exclusions: [],
                assumptions: [`Excedente promedio calculado sobre ${baseFlow.monthsUsed} mes(es) cerrados: ${fmtPlain(baseFlow.avgSurplus)}/mes.`],
                limitations: ['No incluye rendimientos compuestos ni ingresos extraordinarios futuros.']
            }
        };
    };

    // =========================================================================
    // 3. EDUCACION FINANCIERA CONTEXTUALIZADA CON DATOS REALES (H-EDU-CONTEXT)
    // =========================================================================
    const EDU_LEAD_RE = /\b(?:que\s+es(?:\s+el|\s+la|\s+un|\s+una)?|que\s+significa|diferencia\s+entre|explicame\s+(?:que\s+es|como\s+funciona))\b/;

    const isEducationalConceptQuery = (rawText) => {
        const q = norm(rawText);
        if (!EDU_LEAD_RE.test(q)) return false;
        if (/\b(en\s+lumen|en\s+la\s+app|reforma\s+tributaria|modo\s+viaje|copia\s+de\s+seguridad)\b/.test(q)) return false;
        return /\b(4x1000|4\s*por\s*1000|gmf|tasa\s+e\s*a|efectivo\s+anual|mes\s+vencido|utilizacion\s+crediticia|interes\s+compuesto|avalancha|bola\s+de\s+nieve|fondo\s+de\s+emergencia|retencion\s+en\s+la\s+fuente)\b/.test(q);
    };

    const tryResolveEducationalQuery = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!isEducationalConceptQuery(ctx.raw)) return null;

        const data = ctx.data || {};
        const accs = Array.isArray(data.customAccounts) ? data.customAccounts : [];

        // Tema 1: 4x1000 / GMF
        if (/\b(4x1000|4\s*por\s*1000|gmf)\b/.test(q)) {
            const exemptAcc = accs.find((a) => a && a.isGmfExempt && !a.isArchived);
            let ctxLine = 'Aún no tienes marcada ninguna cuenta exenta en Lumen; puedes configurarla en <b>Cuentas y Liquidez</b> para que Lumen controle tu tope mensual.';
            if (exemptAcc) {
                const used = typeof getMonthlyGmfUsedOutflows === 'function' ? r2(getMonthlyGmfUsedOutflows(exemptAcc.id, ctx.monthId) || 0) : 0;
                ctxLine = `En tus datos, tu cuenta marcada como exenta es <b>${esc(cleanLbl(exemptAcc.name))}</b>${used > 0 ? ` (salidas acumuladas en el ciclo: ${fmt(used)})` : ''}.`;
            }
            return {
                title: '4x1000 (GMF) explicado con tus datos',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> El <b>4x1000 (Gravamen a los Movimientos Financieros)</b> cobra $4 por cada $1.000 que salen de cuentas bancarias gravadas (0,4%). En Colombia puedes marcar una cuenta de ahorros como exenta hasta <b>350 UVT mensuales</b>.<br><br><b>En tu perfil:</b> ${ctxLine}`,
                intentId: 'H-EDU-CONTEXT',
                actions: [{ cmd: 'openGmfCalculatorFlow', args: [], label: 'Calculadora 4x1000', icon: 'calculator', variant: 'primary' }],
                provenance: {
                    epistemicClass: 'Educación financiera contextualizada',
                    sourceFunctions: ['LumiPlannerCore.tryResolveEducationalQuery', 'getMonthlyGmfUsedOutflows'],
                    period: ctx.monthId, filters: ['4x1000'], exclusions: [], assumptions: ['Tope de exención de referencia: 350 UVT mensuales (Colombia).'], limitations: []
                }
            };
        }

        // Tema 2: Tasa E.A. vs M.V.
        if (/\b(tasa\s+e\s*a|efectivo\s+anual|mes\s+vencido)\b/.test(q)) {
            const cardsOrDebts = accs
                .filter((a) => a && (a.category === 'credit_card' || a.category === 'debt'))
                .map((a) => {
                    const isCard = a.category === 'credit_card';
                    const rawR = parseFloat(isCard ? a.rate : a.debtRate) || 0;
                    const rawT = String(isCard ? (a.rateType || 'monthly') : (a.debtRateType || 'monthly')).toLowerCase();
                    if (rawR <= 0) return null;
                    const mv = (rawT === 'annual' || rawT === 'ea') ? r2((Math.pow(1 + rawR / 100, 1 / 12) - 1) * 100) : r2(rawR);
                    const ea = (rawT === 'annual' || rawT === 'ea') ? r2(rawR) : r2((Math.pow(1 + rawR / 100, 12) - 1) * 100);
                    return { name: cleanLbl(a.name), mv, ea };
                })
                .filter(Boolean)
                .sort((a, b) => b.ea - a.ea);

            const ctxLine = cardsOrDebts.length > 0
                ? `Tu producto con mayor tasa registrada hoy es <b>${esc(cardsOrDebts[0].name)}</b>: equivale a <b>${fmtPct(cardsOrDebts[0].ea)} E.A.</b> (${fmtPct(cardsOrDebts[0].mv)} M.V.).`
                : 'Cuando registres la tasa de una tarjeta o préstamo en Lumen, podré mostrarte su equivalencia exacta E.A. y M.V.';

            return {
                title: 'Tasa E.A. vs. M.V. explicada con tus datos',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> La <b>tasa E.A. (Efectiva Anual)</b> mide el costo o rendimiento total compuesto en 12 meses, mientras que la <b>M.V. (Mes Vencido)</b> es la tasa mensual. No se multiplica por 12; se convierte con <code>(1 + MV)^12 - 1</code>.<br><br><b>En tu perfil:</b> ${ctxLine}`,
                intentId: 'H-EDU-CONTEXT',
                provenance: {
                    epistemicClass: 'Educación financiera contextualizada',
                    sourceFunctions: ['LumiPlannerCore.tryResolveEducationalQuery'],
                    period: ctx.monthId, filters: ['Tasas E.A. / M.V.'], exclusions: [], assumptions: ['Conversión compuesta estándar de 12 periodos mensuales.'], limitations: []
                }
            };
        }

        // Tema 3: Utilizacion crediticia
        if (/\butilizacion\s+crediticia\b/.test(q)) {
            const score = typeof evaluateEstimatedCreditScore === 'function' ? evaluateEstimatedCreditScore(ctx.now) : null;
            const ctxLine = score && score.hasData && Number(score.metrics?.totalRevolvingLimit) > 0
                ? `Hoy usas el <b>${fmtPct(score.metrics.utilPct)}</b> de tus cupos totales (${fmt(score.metrics.totalRevolvingDebtWithLimit)} de ${fmt(score.metrics.totalRevolvingLimit)}).`
                : 'No registras tarjetas con cupo configurado para medir tu porcentaje actual.';
            return {
                title: 'Utilización crediticia explicada con tus datos',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> La <b>utilización crediticia</b> es el porcentaje de tu cupo total de tarjetas que tienes usado. Mantenerla por debajo del <b>30%</b> suele favorecer tu perfil crediticio y tu holgura financiera.<br><br><b>En tu perfil:</b> ${ctxLine}`,
                intentId: 'H-EDU-CONTEXT'
            };
        }

        // Tema 4: Avalancha vs Bola de Nieve
        if (/\b(avalancha|bola\s+de\s+nieve)\b/.test(q)) {
            const liabs = accs
                .filter((a) => a && (a.category === 'credit_card' || a.category === 'debt') && r2(ctx.balances?.[a.id] || 0) > 0)
                .map((a) => {
                    const isCard = a.category === 'credit_card';
                    const r = parseFloat(isCard ? a.rate : a.debtRate) || 0;
                    const t = String(isCard ? (a.rateType || 'monthly') : (a.debtRateType || 'monthly')).toLowerCase();
                    const ea = r > 0 ? ((t === 'annual' || t === 'ea') ? r : r2((Math.pow(1 + r / 100, 12) - 1) * 100)) : 0;
                    return { name: cleanLbl(a.name), bal: Math.abs(r2(ctx.balances[a.id] || 0)), ea };
                });
            let ctxLine = 'No registras deudas activas para priorizar en este momento.';
            if (liabs.length > 0) {
                const topAv = [...liabs].sort((a, b) => b.ea - a.ea || b.bal - a.bal)[0];
                const topSn = [...liabs].sort((a, b) => a.bal - b.bal)[0];
                ctxLine = `Con tus deudas actuales, <b>Avalancha</b> priorizaría <b>${esc(topAv.name)}</b> (${fmtPct(topAv.ea)} E.A.) y <b>Bola de Nieve</b> empezaría por <b>${esc(topSn.name)}</b> (${fmt(topSn.bal)}).`;
            }
            return {
                title: 'Avalancha vs. Bola de Nieve con tus datos',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> <b>Avalancha</b> ataca primero la deuda con <b>mayor tasa de interés</b> (minimiza intereses totales), mientras que <b>Bola de Nieve</b> liquida primero el <b>menor saldo</b> (libera flujo y motivación rápido).<br><br><b>En tu perfil:</b> ${ctxLine}`,
                intentId: 'H-EDU-CONTEXT'
            };
        }

        // Tema 5: Fondo de emergencia
        if (/\bfondo\s+de\s+emergencia\b/.test(q)) {
            const flow = computeMonthlyCashflowBaseline(ctx);
            const pk = (data.pockets || []).find((p) => p && !p.isArchived && /emergencia|reserva|colchon/.test(norm(cleanLbl(p.name))));
            const pkBal = pk ? r2((Number(pk.principal) || 0) + (Number(pk.yields) || 0)) : 0;
            const ctxLine = flow.avgExpense > 0
                ? `Con tu gasto mensual medio de ${fmt(flow.avgExpense)}, un colchón de 3 a 6 meses equivale a <b>${fmt(r2(flow.avgExpense * 3))} – ${fmt(r2(flow.avgExpense * 6))}</b>${pk ? ` (hoy tienes ${fmt(pkBal)} en <b>${esc(cleanLbl(pk.name))}</b>)` : ''}.`
                : 'Cuando tengas al menos un mes de gastos registrados, podré estimar tu rango objetivo de 3 a 6 meses.';
            return {
                title: 'Fondo de emergencia explicado con tus datos',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Un <b>fondo de emergencia</b> es una reserva líquida equivalente a entre <b>3 y 6 meses de tus gastos básicos</b> para cubrir imprevistos sin recurrir a deuda costosa.<br><br><b>En tu perfil:</b> ${ctxLine}`,
                intentId: 'H-EDU-CONTEXT'
            };
        }

        // Tema 6: Interes compuesto / Retencion en la fuente
        if (/\binteres\s+compuesto\b/.test(q)) {
            const rem = typeof getRemuneratedPortfolioSummary === 'function' ? getRemuneratedPortfolioSummary(ctx.balances) : null;
            const ctxLine = rem && rem.count > 0
                ? `Tus cuentas remuneradas suman ${fmt(rem.totalBalance)} a una tasa media de <b>${fmtPct(rem.avgRateEA)} E.A.</b> (~${fmt(rem.totalAnnualNet)} netos/año).`
                : 'Registra un CDT o cuenta remunerada para ver el efecto del interés compuesto sobre tus propios saldos.';
            return {
                title: 'Interés compuesto explicado con tus datos',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> El <b>interés compuesto</b> ocurre cuando los intereses generados se suman al capital y producen nuevos intereses en los periodos siguientes (juega a tu favor en ahorros/CDTs y en tu contra en deudas rotativas).<br><br><b>En tu perfil:</b> ${ctxLine}`,
                intentId: 'H-EDU-CONTEXT'
            };
        }

        if (/\bretencion\s+en\s+la\s+fuente\b/.test(q)) {
            let salInfo = 'No tienes salario configurado para estimar tu retención mensual de nómina.';
            try {
                const rawSal = localStorage.getItem('myFinancesSalary');
                const sal = rawSal ? JSON.parse(rawSal) : null;
                if (sal && Number(sal.basicSalary) > 0 && typeof calculateLaborMetrics === 'function') {
                    const m = calculateLaborMetrics(sal, ctx.now);
                    const ret = r2(Number(m?.retefuente ?? m?.monthlyRetefuente ?? m?.retencion ?? 0));
                    salInfo = `Sobre tu salario configurado (${fmt(sal.basicSalary)}), la retención mensual estimada es <b>${fmt(ret)}</b>.`;
                }
            } catch (_e) {}
            return {
                title: 'Retención en la fuente explicada con tus datos',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> La <b>retención en la fuente</b> es un recaudo anticipado del impuesto de renta en Colombia (4% sobre rendimientos de CDT/CDAT, 7% referencial en cuentas remuneradas y tabla progresiva Art. 383 en salarios).<br><br><b>En tu perfil:</b> ${salInfo}`,
                intentId: 'H-EDU-CONTEXT'
            };
        }

        return null;
    };

    // =========================================================================
    // 4. SEGMENTADOR MULTI-INTENCION (3+ PREGUNTAS SIN FALSAS FRAGMENTACIONES)
    // =========================================================================
    const STARTER_WORDS_SRC = '(?:cu[a\u00e1]nt[oa]s?|c[o\u00f3]mo|qu[e\u00e9]|cu[a\u00e1]l(?:es)?|cu[a\u00e1]ndo|d[o\u00f3]nde|dime|mu[e\u00e9]strame|revisa|me\\s+alcanza|puedo)(?=$|[\\s?!,;:])';
    const MULTI_CLAUSE_STARTER_RE = new RegExp('^(?:\\u00bf\\s*)?' + STARTER_WORDS_SRC, 'i');
    const MULTI_SPLIT_RE = new RegExp('(?:,\\s*|\\s+y\\s+)(?=(?:\\u00bf\\s*)?' + STARTER_WORDS_SRC + ')', 'i');
    const DEPENDENT_TAIL_RE = /^(?:c[o\u00f3]mo\s+me\s+afecta|c[o\u00f3]mo\s+funciona|qu[e\u00e9]\s+implica|qu[e\u00e9]\s+significa|por\s+qu[e\u00e9]\s+pasa)\??$/i;

    const splitMultiIntentClauses = (rawText) => {
        const raw = String(rawText || '').trim();
        if (!raw || raw.length < 18) return [];
        const q = norm(raw);

        if (isAliasManagementQuery(raw)) return [];
        if (globalThis.LumiDraftCore?.isDraftRegistrationQuery?.(raw)) return [];
        if (globalThis.LumiNlpCore?.isProvenanceQuery?.(q)) return [];
        if (globalThis.LumiNlpCore?.hasExclusionSyntax?.(q)) return [];
        if (isEducationalConceptQuery(raw) && (raw.match(/\?/g) || []).length <= 1) return [];
        if (/\b(vs\.?|versus|frente\s+a|o\s+(?:abonar|abono|pagar|pago|invertir|invierto|dejar|dejo|reducir|a\s+\d+\s+cuotas)|de\s+contado\s+o\b|plazo\s+o\s+cuota)\b/.test(q)) return [];
        if (/\b2026\b.*\b2027\b|\b2027\b.*\b2026\b/.test(q) && (raw.match(/\?/g) || []).length <= 1) return [];

        const firstPass = raw
            .split(';')
            .reduce((acc, chunk) => {
                const parts = chunk.match(/[^?]+\??/g) || [];
                parts.forEach((p) => { const t = p.trim(); if (t) acc.push(t); });
                return acc;
            }, []);
        const clauses = [];
        firstPass.forEach((part) => {
            part.split(MULTI_SPLIT_RE).map((s) => s.trim()).filter(Boolean).forEach((sp) => clauses.push(sp));
        });

        const validClauses = clauses.filter((c) => {
            const clean = c.replace(/^[\u00bf\s]+|[?\s]+$/g, '').trim();
            if (clean.length < 10) return false;
            if (DEPENDENT_TAIL_RE.test(clean)) return false;
            return clean.split(/\s+/).length >= 3 || MULTI_CLAUSE_STARTER_RE.test(clean);
        });

        if (validClauses.length < 2) return [];
        return validClauses.slice(0, 4);
    };

    const compactSubAnswerHtml = (htmlStr) => {
        let s = String(htmlStr || '').trim();
        // Retirar tarjetas SVG grandes y notas largas en consolidados multi-intencion para mantener el tope DOM < 320 nodos
        s = s.replace(/<div class="lumi-viz-card">[\s\S]*?<\/div><\/div>/gi, '');
        s = s.replace(/<div class="lumi-viz-card">[\s\S]*?<\/div>/gi, '');
        s = s.replace(/<small[^>]*>[\s\S]*?<\/small>/gi, '');
        s = s.replace(/(<br\s*\/?>\s*){3,}/gi, '<br><br>').trim();
        return s;
    };

    const buildMultiIntentConsolidatedResponse = (subResults, SVG) => {
        if (!Array.isArray(subResults) || subResults.length < 2) return null;

        const sections = subResults.map((item, idx) => {
            const body = compactSubAnswerHtml(item.res.answer);
            return `<div style="margin-top:${idx === 0 ? '2px' : '10px'}; padding-top:${idx === 0 ? '0' : '8px'};${idx === 0 ? '' : ' border-top:1px solid var(--border-color);'}">` +
                `<b>${idx + 1}. ${esc(item.res.title || item.clause)}</b><br>${body}</div>`;
        }).join('');

        const actions = [];
        const seenCmd = new Set();
        subResults.forEach((item) => {
            (item.res.actions || []).forEach((a) => {
                if (a && a.cmd && !seenCmd.has(a.cmd) && actions.length < 2) {
                    seenCmd.add(a.cmd);
                    actions.push(a);
                }
            });
        });

        const mergedSources = new Set(['LumiPlannerCore.buildMultiIntentConsolidatedResponse']);
        const subIntents = [];
        subResults.forEach((item) => {
            if (item.res.intentId) subIntents.push(item.res.intentId);
            (item.res.provenance?.sourceFunctions || []).forEach((fn) => mergedSources.add(fn));
        });

        return {
            title: `Resumen combinado (${subResults.length} consultas)`,
            answer: `<span style="color:var(--accent);">${SVG.chart}</span> Respondí tus <b>${subResults.length} consultas</b> en un solo resumen:<br><br>${sections}`,
            intentId: 'H-MULTI-ORCH',
            subIntents,
            actions,
            quickOptions: ['¿De dónde salió ese número?'],
            provenance: {
                epistemicClass: 'Orquestación multi-intención sobre motores locales',
                sourceFunctions: Array.from(mergedSources),
                period: 'Turno actual',
                filters: [`Sub-intenciones: ${subIntents.join(' + ')}`],
                exclusions: [],
                assumptions: ['Cada subconsulta se resolvió de forma independiente sobre los mismos registros reales.'],
                limitations: ['Máximo 4 subconsultas por turno para preservar velocidad y legibilidad.']
            }
        };
    };

    const api = Object.freeze({
        isAliasManagementQuery,
        getVaultAliases,
        expandAliasesInText,
        tryResolveAliasCommand,
        consumePendingAliasAction,
        clearPendingAliases,
        peekPendingAliasCount,
        tryResolveGoalPlan,
        isEducationalConceptQuery,
        tryResolveEducationalQuery,
        splitMultiIntentClauses,
        buildMultiIntentConsolidatedResponse
    });

    try {
        Object.defineProperty(globalThis, 'LumiPlannerCore', {
            value: api, writable: false, configurable: false, enumerable: true
        });
    } catch {
        globalThis.LumiPlannerCore = api;
    }
})();