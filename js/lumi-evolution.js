// JS/LUMI-EVOLUTION.JS - LUMI 2.0 (FASE 1: ACTUAR COMPUESTO + CONTRACT ENGINE)
(() => {
    'use strict';
    const SP_PATH = "M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z";
    const SP_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${SP_PATH}"/></svg>`;
    const getFin = (o = null) => o || (typeof financeData !== "undefined" ? financeData : globalThis.financeData) || null;
    const getNow = (o = null) => (o instanceof Date && !Number.isNaN(o.getTime())) ? o : ((typeof currentDate !== "undefined" && currentDate instanceof Date) ? new Date(currentDate) : (globalThis.currentDate instanceof Date ? new Date(globalThis.currentDate) : new Date()));
    const r2 = (v) => { const fn = typeof round2 === "function" ? round2 : globalThis.round2; return typeof fn === "function" ? fn(v) : Math.round((Number(v) || 0) * 100) / 100; };
    const esc = (v) => (typeof globalThis.escapeHtml === "function" ? globalThis.escapeHtml(v) : String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c])));
    const norm = (s) => (globalThis.LumiNlpCore?.normalizeText ? globalThis.LumiNlpCore.normalizeText(s) : String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u00bf?\u00a1!.,;:()]/g, " ").replace(/\s+/g, " ").trim());
    const cleanLbl = (s) => { if (globalThis.LumiNlpCore?.cleanRawLabel) return globalThis.LumiNlpCore.cleanRawLabel(s); const fn = typeof stripLeadingEmoji === "function" ? stripLeadingEmoji : globalThis.stripLeadingEmoji; return (typeof fn === "function" ? fn(String(s || "")) : String(s || "")).trim(); };
    const isPriv = () => Boolean((typeof isPrivacyMode !== "undefined" && isPrivacyMode) || globalThis.isPrivacyMode || (typeof localStorage !== "undefined" && localStorage.getItem("myFinancesPrivacyMode") === "true"));
    const isLock = () => Boolean(globalThis.LumenSecurity?.isVaultLocked?.() || (typeof document !== "undefined" && document.body?.classList?.contains("app-locked")));
    const fmtRaw = (v) => { if (isPriv()) return "$ ****"; const fn = typeof formatMoney === "function" ? formatMoney : globalThis.formatMoney; return typeof fn === "function" ? fn(r2(v)) : ("$ " + Math.round(r2(v)).toLocaleString("es-CO")); };
    const fmtHtml = (v) => `<span class="privacy-sensitive">${esc(fmtRaw(v))}</span>`;
    const fmtInp = (v, d) => { const fn = typeof formatNumberInput === "function" ? formatNumberInput : globalThis.formatNumberInput; return typeof fn === "function" ? fn(v, d) : String(v); };

    const parseCop = (tk, unit = "") => {
        const c = String(tk || "").trim().replace(/^\$\s*/, ""); if (!c) return 0;
        let n = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(c) ? parseFloat(c.replace(/\./g, "").replace(",", ".")) : (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(c) ? parseFloat(c.replace(/,/g, "")) : parseFloat(c.replace(",", ".")));
        n = n || 0; const u = norm(unit);
        if (u === "k" || u === "mil" || u === "lucas") n *= 1000;
        else if (u === "m" || u.startsWith("millon") || u.startsWith("palo")) n *= 1000000;
        return r2(n);
    };
    const extractAmt = (rawStr, ctx) => {
        const cl = String(rawStr || "").replace(/\b(?:el\s+|los\s+)?d[i\u00ed]as?\s+\d{1,2}\b/gi, " ").replace(/\b\d{1,4}\s*d[i\u00ed]as\b/gi, " ").replace(/\d{1,2}(?:[.,]\d{1,2})?\s*%/g, " ");
        const m = cl.match(/\$?\s*(\d{1,3}(?:[.,]\d{3})+|\d{4,})(?:\s*(mil|k|millones?|m))?/i) || cl.match(/\$?\s*(\d+(?:[.,]\d+)?)\s*(mil|k|millones?|m)\b/i);
        if (m) { const p = parseCop(m[1], m[2] || ""); if (p > 0) return p; }
        return r2(ctx?.extAmt || ctx?.entities?.monto || 0);
    };
    const readCatCap = (catObj, mIdx, yr, dataObj = null) => {
        if (!catObj) return 0;
        const fn = typeof getCategoryLimitForMonth === "function" ? getCategoryLimitForMonth : globalThis.getCategoryLimitForMonth;
        if (typeof fn === "function") { const v = r2(fn(catObj, mIdx, yr)); if (v > 0) return v; }
        const rawE = getFin(dataObj)?.categoryBudgets?.[catObj.name];
        if (typeof rawE === "number") return r2(rawE);
        const yrE = rawE?.byYear?.[yr] ?? rawE;
        if (typeof yrE === "number") return r2(yrE);
        if (yrE?.isMonthly && Array.isArray(yrE.months)) return r2(yrE.months[mIdx] || 0);
        return r2(yrE?.general || catObj.limit || 0);
    };

    // FRENTE 5: LumiContractEngine
    let lastContract = null, narrativeAdapter = null;
    const verifyNarrativeNumericInvariants = (contract, text) => {
        if (!contract || typeof text !== "string" || !text.trim() || /<script|<iframe|javascript:|on[a-z]+\s*=/i.test(text)) return false;
        const exp = Object.values(contract.figures || {}).filter((v) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) >= 1).map((v) => Math.round(Math.abs(v)));
        const nums = (text.match(/\d{1,3}(?:[.,]\d{3})+|\d{2,}/g) || []).map((t) => Math.round(parseCop(t))).filter((n) => n >= 10);
        if (!nums.length) return true; if (!exp.length) return false;
        return nums.every((n) => exp.some((e) => Math.abs(e - n) <= Math.max(2, e * 0.005) || n <= 31 || n === 2026 || n === 2027));
    };
    const createContract = (s = {}) => (lastContract = Object.freeze({
        contractVersion: "1.0", domain: String(s.domain || "general"), intentId: String(s.intentId || "H-CONTRACT"),
        locale: String(s.locale || "es-CO"), currency: String(s.currency || "COP"), title: String(s.title || "An\u00e1lisis de Lumi"),
        lead: String(s.lead || ""), figures: Object.freeze({ ...(s.figures || {}) }),
        rows: Object.freeze((s.rows || []).map((r) => Object.freeze({ ...r }))), highlights: Object.freeze([...(s.highlights || [])]),
        recommendation: String(s.recommendation || ""), actions: Object.freeze((s.actions || []).map((a) => Object.freeze({ ...a }))),
        quickOptions: Object.freeze((s.quickOptions || []).map((q) => Object.freeze({ ...q }))),
        provenance: Object.freeze({ epistemicClass: "Datos deterministas verificados", computedAt: Date.now(), ...(s.provenance || {}) })
    }));
    const renderContract = (c) => {
        let lead = c.lead;
        if (typeof narrativeAdapter === "function") { try { const cand = narrativeAdapter(c); if (verifyNarrativeNumericInvariants(c, cand)) lead = cand.trim(); } catch (_e) {} }
        const p = []; if (lead) p.push(`<div>${esc(lead)}</div>`);
        if (c.rows?.length) {
            const rh = c.rows.map((r) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-bottom:1px solid var(--border-color);"><span>${esc(r.label)}</span><span><b>${r.isMoney ? fmtHtml(r.value) : esc(String(r.value ?? ""))}</b>${r.note ? ` <small style="color:var(--text-muted);">(${esc(r.note)})</small>` : ""}</span></div>`).join("");
            p.push(`<div class="lumi-evo-table" style="margin:10px 0 8px;padding:8px 11px;border-radius:12px;background:var(--surface-subtle);border:1px solid var(--border-color);">${rh}</div>`);
        }
        if (c.highlights?.length) p.push(c.highlights.map((h) => `<div style="margin-top:5px;">\u2022 ${h}</div>`).join(""));
        if (c.recommendation) p.push(`<div style="margin-top:10px;padding:8px 11px;border-radius:10px;background:var(--accent-soft);border-left:3px solid var(--accent);font-size:0.7813rem;"><b>Sugerencia:</b> ${esc(c.recommendation)}</div>`);
        return { title: c.title, answer: p.join(""), intentId: c.intentId, actions: [...c.actions], quickOptions: [...c.quickOptions], provenance: c.provenance, dataContract: c };
    };
    const LumiContractEngine = Object.freeze({ createContract, renderContract, verifyNarrativeNumericInvariants, getLastContract: () => lastContract, registerLocalNarrativeAdapter: (fn) => { narrativeAdapter = typeof fn === "function" ? fn : null; } });
    globalThis.LumiContractEngine = LumiContractEngine;

    // COLA EN RAM DE LOTES SMS BANCARIOS (EXIGE VERBO REAL DE NOTIFICACION BANCARIA)
    let smsQueue = [], smsTotal = 0, smsStoreFn = null, internalStoreFn = null;
    const clearSmsQueue = () => { smsQueue = []; smsTotal = 0; };
    if (typeof window !== "undefined" && window.addEventListener) window.addEventListener("lumen:vault-locked", clearSmsQueue);

    const USER_CMD_LEAD_RE = /^(?:por\s+favor\s+|porfa\s+|lumi\s+)?(?:prepara|crea|abre|programa|registra|anota|apunta|agrega|ingresa|divide|reparte|pasa|mueve|traslada|rebalancea|simula|calcula|fijemos|acordemos)\b/i;
    const BANK_SMS_EVENT_RE = /\b(?:compraste|compra\s+(?:aprobada|por|en)|pagaste|pago\s+(?:exitoso|aprobado)|transferencia\s+(?:recibida|exitosa|enviada|a|por)|recibiste|retiraste|retiro\s+en|abono\s+por|aprobaci[o\u00f3]n\s*[:#]?\s*\d)/i;

    const inferCat = (txt, type, d) => {
        const q = norm(txt), cats = (d?.categories?.[type] || []).filter((c) => c && !c.isArchived);
        if (!cats.length) return { value: "", label: "" };
        const rules = type === "income" ? [[/nomina|salario|sueldo/, /salario|nomina/]] : [
            [/d1|ara|exito|carulla|jumbo|olimpica|merca|supermercado|rappi|almuerzo|cena|restaurante|cafe/, /aliment|mercado|comida/],
            [/uber|didi|cabify|gasolina|terpel|peaje|parqueadero|taxi/, /transport|vehicul|movilidad/],
            [/netflix|spotify|cine|disney|prime|juego/, /entreten|ocio|suscrip/],
            [/claro|movistar|tigo|epm|enel|arriendo|internet/, /vivienda|servicio|hogar/]
        ];
        for (const [rx, crx] of rules) { if (rx.test(q)) { const h = cats.find((c) => crx.test(norm(cleanLbl(c.name)))); if (h) return { value: `${h.name}::General`, label: cleanLbl(h.name) }; } }
        return { value: `${cats[0].name}::General`, label: cleanLbl(cats[0].name) };
    };

    const tryParseSmsBatchDraft = (ctx, SVG, helpers) => {
        const raw = String(ctx?.raw || "").trim();
        if (!raw || raw.length < 24) return null;
        if (USER_CMD_LEAD_RE.test(raw) && !/\b(?:sms|notificaci)/i.test(raw) && !raw.includes("\n")) return null;
        const lines = raw.split(/\n+|(?=\b(?:Bancolombia|Davivienda|Nequi|DaviPlata|Tu\s+Banco|BBVA|Nu)\s*:)/i).map((l) => l.trim()).filter((l) => l.length >= 16);
        const smsLines = lines.filter((l) => BANK_SMS_EVENT_RE.test(l) && /\d{3,}/.test(l));
        if (!smsLines.length) return null;

        const extP = typeof parseBankNotificationText === "function" ? parseBankNotificationText : globalThis.parseBankNotificationText;
        const parseFn = typeof extP === "function" ? extP : ((txt) => {
            const mA = txt.match(/(?:\$|COP|USD|EUR)\s*([0-9.,]+)/i) || txt.match(/\b([0-9]{1,3}(?:[.,][0-9]{3})+)\b/);
            const cur = /\bUSD|US\$/i.test(txt) ? "USD" : (/\bEUR|\u20ac/i.test(txt) ? "EUR" : "COP");
            const mM = txt.match(/\ben\s+([A-Za-z0-9\s.&-]{2,26}?)(?=\s+(?:con|el|a\s+las|por|ref|$))/i) || txt.match(/\ben\s+([A-Za-z0-9.&-]{2,22})/i);
            return { amount: mA ? parseCop(mA[1]) : 0, currency: cur, merchant: mM ? mM[1].trim() : "Comercio SMS", inferredType: /recibiste|abono/i.test(txt) ? "income" : "expense", accountHint: "", dateStr: "" };
        });

        const accs = (ctx.data?.customAccounts || []).filter((a) => a && !String(a.id).startsWith("CxC_"));
        const txs = ctx.data?.transactions || [];
        const items = [];
        smsLines.slice(0, 10).forEach((line) => {
            const p = parseFn(line); if (!p || !(p.amount > 0)) return;
            const dtIso = p.dateStr || getNow(ctx.now).toLocaleDateString("en-CA");
            const dtMs = new Date(`${dtIso}T12:00:00`).getTime();
            const dup = txs.some((t) => t && !t.isDeleted && !t.isAdjustment && Math.abs(r2(t.amount) - r2(p.amount)) <= 1 && (!t.dateIso || Math.abs(new Date(`${t.dateIso}T12:00:00`).getTime() - dtMs) <= 1.5 * 86400000));
            const cat = inferCat(`${p.merchant || ""} ${line}`, p.inferredType || "expense", ctx.data);
            const mAcc = p.accountHint ? accs.find((a) => norm(cleanLbl(a.name)).includes(norm(p.accountHint))) : null;
            items.push({
                draftKind: p.currency && p.currency !== "COP" ? "tx_fx" : "tx", type: p.inferredType === "income" ? "income" : "expense",
                modalTitle: "Revisar SMS bancario", amount: p.amount, currency: p.currency || "COP",
                account: mAcc ? String(mAcc.id) : "", accountName: mAcc ? cleanLbl(mAcc.name) : "",
                category: cat.value, categoryLabel: cat.label, merchant: (p.merchant || "").slice(0, 60),
                description: (p.merchant || "Movimiento desde SMS").slice(0, 100), dateIso: dtIso, dateMs: Number.isFinite(dtMs) ? dtMs : Date.now(),
                installments: 1, isDuplicateSuspect: dup
            });
        });
        if (!items.length) return null;
        const cleanQ = items.filter((i) => !i.isDuplicateSuspect);
        const qLoad = cleanQ.length ? cleanQ : items;
        smsStoreFn = helpers.storeDraftInRam;
        const first = { ...qLoad[0], smsQueueMeta: { index: 1, total: qLoad.length } };
        smsQueue = qLoad.slice(1).map((it, idx) => ({ ...it, smsQueueMeta: { index: idx + 2, total: qLoad.length } }));
        smsTotal = qLoad.length;
        const firstId = helpers.storeDraftInRam(first);
        const rows = items.map((it, i) => `\u2022 <b>#${i + 1} ${it.type === "income" ? "Ingreso" : "Gasto"}:</b> ${it.currency !== "COP" ? `${esc(it.currency)} ${esc(String(it.amount))}` : fmtHtml(it.amount)} \u00b7 ${esc(it.merchant || it.description)}${it.isDuplicateSuspect ? " <span style=\"color:var(--sem-alert);font-weight:700;\">[Posible duplicado]</span>" : ""}`).join("<br>");
        return {
            title: items.length === 1 ? "Notificaci\u00f3n bancaria interpretada" : `Lote de ${items.length} notificaciones listo`,
            answer: `<span style="color:var(--positive);">${SVG?.ok || SP_SVG}</span> <b>[Cola local en RAM \u2014 cero guardado silencioso]</b>:<br><br>${rows}`,
            intentId: "H-DRAFT-SMS-BATCH",
            actions: [{ cmd: "openLumiDraftTxFlow", args: [firstId], label: qLoad.length > 1 ? `Revisar cola SMS (1/${qLoad.length})` : "Revisar SMS en (+)", icon: "plus", variant: "primary" }]
        };
    };

    const computeGmfWarn = (accId, amt, type = "expense", toAccId = "", dateMs = null) => {
        if (!accId || !(amt > 0) || (type !== "expense" && type !== "transfer")) return "";
        const fn = typeof calculateTransactionGmf === "function" ? calculateTransactionGmf : globalThis.calculateTransactionGmf;
        if (typeof fn !== "function") return "";
        try {
            const dt = Number(dateMs) > 0 ? new Date(Number(dateMs)) : getNow();
            const res = fn({ accountId: String(accId), amount: r2(amt), type, toAccountId: String(toAccId || ""), dateObj: dt });
            const tax = r2(typeof res === "number" ? res : (res?.gmfAmount || 0));
            if (tax > 0) return `<br><br><div style="padding:7px 10px;border-radius:10px;background:var(--sem-alert-soft);border-left:3px solid var(--sem-alert);font-size:0.75rem;"><b>Escudo 4\u00d71000 preventivo:</b> Esta salida causar\u00eda un GMF estimado de <b>${fmtHtml(tax)}</b>.</div>`;
        } catch (_e) {}
        return "";
    };
    const enrichStandardDraftWithGmfShield = (stdRes, payload) => {
        if (!stdRes || !payload?.account) return stdRes;
        const w = computeGmfWarn(payload.account, payload.amount, payload.type || "expense", payload.toAccount || "", payload.dateMs);
        return w ? { ...stdRes, answer: stdRes.answer + w } : stdRes;
    };

    // DETECTOR PRINCIPAL DE BORRADORES COMPUESTOS
    const tryBuildAdvancedDraftResponse = (ctx, SVG, helpers) => {
        if (!ctx || !helpers?.storeDraftInRam) return null;
        const raw = String(ctx.raw || "").trim(), qOrig = norm(raw), qCanon = ctx.canonicalQ || ctx.q || qOrig;
        if (!qOrig || qOrig.length < 7) return null;
        const has = (rx) => rx.test(qOrig) || rx.test(qCanon);
        if (/^(?:como\s+|donde\s+|cuando\s+|cuanto\s+|cuanta\s+|cual\s+|que\s+(?:es|son|pasa|significa)|me\s+alcanza)/.test(qOrig)) return null;
        if (has(/\b(?:borra(?:r|me)?|elimina(?:r|me)?|edita(?:r|me)?|modifica(?:r|me)?|cambia\s+mi\s+saldo)\b/)) return null;

        const smsRes = tryParseSmsBatchDraft(ctx, SVG, helpers);
        if (smsRes) return smsRes;

        // Rebalanceo de Presupuesto
        if (has(/\b(?:pasa|mueve|traslada|reasigna|rebalancea)\b/) && (has(/\bpresupuesto|tope\b/) || /\bde\s+.+\s+a\s+/.test(qOrig))) {
            const amt = extractAmt(raw, ctx);
            const expCats = (ctx.data?.categories?.expense || []).filter((c) => c && !c.isArchived);
            if (amt > 0 && expCats.length >= 2) {
                const hits = expCats.map((c) => { const cl = cleanLbl(c.name), cn = norm(cl); let p = qOrig.indexOf(cn); if (p === -1) p = qCanon.indexOf(cn); return { cat: c, clean: cl, pos: p }; }).filter((x) => x.pos !== -1).sort((a, b) => a.pos - b.pos);
                if (hits.length >= 2) {
                    const fC = hits[0], tC = hits[1], now = getNow(ctx.now), mIdx = now.getMonth(), yr = now.getFullYear(), mId = `${yr}-${String(mIdx + 1).padStart(2, "0")}`;
                    const fBef = readCatCap(fC.cat, mIdx, yr, ctx.data), tBef = readCatCap(tC.cat, mIdx, yr, ctx.data);
                    if (fBef < amt) return { title: "Cupo insuficiente para trasladar", answer: `<span style="color:var(--sem-alert);">${SVG?.info || SP_SVG}</span> En <b>${esc(mId)}</b>, <b>${esc(fC.clean)}</b> tiene un tope de <b>${fmtHtml(fBef)}</b> y no alcanza para ceder <b>${fmtHtml(amt)}</b>.`, intentId: "H-DRAFT-BUDGET-INSUFFICIENT", actions: [{ cmd: "openBudgetFlow", args: ["overview"], label: "Ver presupuesto", icon: "scale", variant: "secondary" }] };
                    const fAft = r2(fBef - amt), tAft = r2(tBef + amt);
                    const id = helpers.storeDraftInRam({ draftKind: "budget_rebalance", amount: amt, monthId: mId, monthIdx: mIdx, year: yr, fromRawName: fC.cat.name, fromClean: fC.clean, toRawName: tC.cat.name, toClean: tC.clean, fromBefore: fBef, fromAfter: fAft, toBefore: tBef, toAfter: tAft });
                    return {
                        title: "Rebalanceo de presupuesto listo",
                        answer: `<span style="color:var(--positive);">${SVG?.ok || SP_SVG}</span> <b>[Ajuste pendiente de confirmaci\u00f3n \u00b7 ${esc(mId)}]</b>:<br><br>\u2022 <b>${esc(fC.clean)}:</b> ${fmtHtml(fBef)} \u2192 <b>${fmtHtml(fAft)}</b><br>\u2022 <b>${esc(tC.clean)}:</b> ${fmtHtml(tBef)} \u2192 <b>${fmtHtml(tAft)}</b>`,
                        intentId: "H-DRAFT-BUDGET-REBALANCE",
                        actions: [{ cmd: "openLumiDraftTxFlow", args: [id], label: "Confirmar traslado de tope", icon: "scale", variant: "primary" }]
                    };
                }
            }
        }

        // Bolsillo
        if (has(/\b(?:crea(?:r|me)?|abre|abrir|nuevo|configura|prepara)\b/) && has(/\b(?:bolsillo|alcancia)\b/)) {
            const goal = extractAmt(raw, ctx);
            const mN = raw.match(/\b(?:para\s+(?:el\s+|la\s+)?|llamado\s+|nombre\s+)([A-Za-z0-9\u00C0-\u017F\s]{2,32}?)(?=\s+(?:de|por|con|al|\$|[0-9])|$)/i);
            const name = (mN ? mN[1] : "Nueva Meta").replace(/\s+/g, " ").trim();
            const mR = raw.match(/(\d{1,2}(?:[.,]\d{1,2})?)\s*%/);
            const rateEA = mR ? parseFloat(mR[1].replace(",", ".")) : 0;
            const id = helpers.storeDraftInRam({ draftKind: "pocket", name, goal, rateEA });
            return { title: "Borrador listo: Nuevo Bolsillo", answer: `<span style="color:var(--positive);">${SVG?.ok || SP_SVG}</span> Bolsillo <b>${esc(name)}</b>${goal > 0 ? ` con meta de <b>${fmtHtml(goal)}</b>` : ""} listo para revisar.`, intentId: "H-DRAFT-ENTITY", actions: [{ cmd: "openLumiDraftTxFlow", args: [id], label: "Abrir bolsillo prellenado", icon: "plus", variant: "primary" }] };
        }

        // Pago Recurrente
        if (has(/\b(?:programa(?:r|me)?|crea(?:r|me)?|agrega(?:r|me)?|nuevo|configura)\b/) && has(/\b(?:recurrente|suscripcion|mensualidad|factura\s+fija|los\s+dias\s+\d{1,2}|el\s+dia\s+\d{1,2})\b/)) {
            const amount = extractAmt(raw, ctx);
            const mD = qOrig.match(/\bdia(?:s)?\s+(\d{1,2})\b/);
            const dayOfMonth = mD ? Math.max(1, Math.min(31, parseInt(mD[1], 10))) : 1;
            const mS = raw.match(/\b(?:recurrente|suscripci[o\u00f3]n|pago|factura)\s+(?:de\s+|para\s+)?([A-Za-z0-9\u00C0-\u017F\s]{2,30}?)(?=\s+(?:por|de|\$|el\s+d[i\u00ed]a|los\s+d[i\u00ed]as|[0-9])|$)/i);
            const name = (mS ? mS[1] : "Servicio fijo").replace(/\s+/g, " ").trim();
            const cat = inferCat(name, "expense", ctx.data);
            const id = helpers.storeDraftInRam({ draftKind: "subscription", name, amount, dayOfMonth, category: cat.value });
            return { title: "Borrador listo: Pago Recurrente", answer: `<span style="color:var(--positive);">${SVG?.ok || SP_SVG}</span> Pago fijo <b>${esc(name)}</b>${amount > 0 ? ` por <b>${fmtHtml(amount)}</b>` : ""} (d\u00eda ${dayOfMonth}) listo para revisar.`, intentId: "H-DRAFT-ENTITY", actions: [{ cmd: "openLumiDraftTxFlow", args: [id], label: "Revisar recurrente", icon: "calendar", variant: "primary" }] };
        }

        // CDT / CDAT
        if (has(/\b(?:crea(?:r|me)?|abre|abrir|prepara(?:r)?|registra(?:r)?|nuevo)\b/) && has(/\b(?:cdt|cdat)\b/)) {
            const amount = extractAmt(raw, ctx);
            const mR = raw.match(/(\d{1,2}(?:[.,]\d{1,2})?)\s*%/);
            const rateEA = mR ? parseFloat(mR[1].replace(",", ".")) : (Number(ctx.entities?.tasa) || 10.5);
            const mDays = qOrig.match(/\b(\d{2,4})\s*dias\b/);
            const termDays = mDays ? parseInt(mDays[1], 10) : (Number(ctx.entities?.plazoDias) || 180);
            const mE = raw.match(/\ben\s+([A-Za-z0-9\u00C0-\u017F\s]{2,24}?)(?=\s+(?:al|a|por|con|$)|$)/i);
            const entidad = (mE ? mE[1] : (ctx.entities?.cuentaOCard?.name ? cleanLbl(ctx.entities.cuentaOCard.name) : "Entidad Financiera")).trim();
            const tipo = /\bcdat\b/.test(qOrig) ? "CDAT" : "CDT";
            const id = helpers.storeDraftInRam({ draftKind: "cdt", tipo, entidad, amount, rateEA, termDays });
            return { title: `Borrador listo: ${tipo}`, answer: `<span style="color:var(--positive);">${SVG?.ok || SP_SVG}</span> <b>${tipo} \u00b7 ${esc(entidad)}</b>${amount > 0 ? ` por <b>${fmtHtml(amount)}</b>` : ""} (${esc(String(rateEA))} % E.A. a ${termDays} d\u00edas).`, intentId: "H-DRAFT-ENTITY", actions: [{ cmd: "openLumiDraftTxFlow", args: [id], label: `Abrir ${tipo} prellenado`, icon: "trending-up", variant: "primary" }] };
        }

        // Division (Split)
        if (has(/\b(?:divide|dividir|gasto\s+dividido|reparte|repartir|split)\b/)) {
            const rx = /\$?\s*(\d{1,3}(?:[.,]\d{3})+|[0-9]+(?:[.,][0-9]+)?)\s*(mil|k|millones|millon|m)?\s*(?:pesos|cop)?\s*(?:en|para|de)?\s*([a-zA-Z\u00C0-\u017F]{3,24})?/gi;
            const tks = []; let m;
            while ((m = rx.exec(raw)) !== null) { const v = parseCop(m[1], m[2] || ""); if (v >= 500) tks.push({ amount: v, hint: (m[3] || "").trim() }); }
            if (tks.length >= 2) {
                let base = tks[0].amount, subs = tks.slice(1);
                const sumS = r2(subs.reduce((s, x) => s + x.amount, 0));
                if (tks.length === 2 || Math.abs(sumS - base) > base * 0.45) { base = r2(tks.reduce((s, x) => s + x.amount, 0)); subs = tks; }
                else if (sumS < base) subs.push({ amount: r2(base - sumS), hint: "Restante" });
                const expCats = (ctx.data?.categories?.expense || []).filter((c) => c && !c.isArchived);
                const defCat = expCats[0] ? `${expCats[0].name}::General` : "";
                const fromAcc = (ctx.entities?.cuentaOCard && ctx.entities.cuentaOCard.category !== "pocket") ? ctx.entities.cuentaOCard : null;
                const splitItems = subs.map((sp, i) => {
                    const hn = norm(sp.hint), hc = expCats.find((c) => hn && (norm(cleanLbl(c.name)).includes(hn) || hn.includes(norm(cleanLbl(c.name)))));
                    return { amount: sp.amount, category: hc ? `${hc.name}::General` : defCat, categoryLabel: hc ? cleanLbl(hc.name) : (expCats[0] ? cleanLbl(expCats[0].name) : "General"), account: fromAcc ? String(fromAcc.id) : "", description: sp.hint ? (sp.hint.charAt(0).toUpperCase() + sp.hint.slice(1)) : `Parte ${i + 1}` };
                });
                const dt = helpers.resolveDraftDate(ctx);
                const id = helpers.storeDraftInRam({ draftKind: "tx_split", type: "expense", modalTitle: "Revisar Gasto Dividido", amount: base, account: fromAcc ? String(fromAcc.id) : "", description: "Gasto dividido preparado con Lumi", dateMs: dt.dateMs, dateIso: dt.dateIso, splitItems });
                const lh = splitItems.map((it, idx) => `\u2022 <b>Parte ${idx + 1}:</b> ${fmtHtml(it.amount)} \u2192 ${esc(it.categoryLabel)}`).join("<br>");
                return { title: "Borrador listo: Gasto Dividido (Split)", answer: `<span style="color:var(--positive);">${SVG?.ok || SP_SVG}</span> <b>[Divisi\u00f3n en RAM \u2014 Total ${fmtHtml(base)}]</b>:<br><br>${lh}`, intentId: "H-DRAFT-READY", actions: [{ cmd: "openLumiDraftTxFlow", args: [id], label: "Revisar divisi\u00f3n (+)", icon: "plus", variant: "primary" }] };
            }
        }

        if (!/^(?:por\s+favor\s+|porfa\s+|lumi\s+)?(?:registra(?:me|r)?|anota(?:me|r)?|apunta(?:me|r)?|agrega(?:me|r)?|ingresa(?:me|r)?|pague|compre)\b/.test(qOrig)) return null;

        // Multidivisa USD / EUR
        const fxM = raw.match(/\b(\d+(?:[.,]\d{1,2})?)\s*(usd|us\$|dolares?|d\u00f3lares?|eur|euros?|\u20ac)\b/i) || raw.match(/\b(usd|us\$|eur|\u20ac)\s*(\d+(?:[.,]\d{1,2})?)\b/i);
        if (fxM) {
            const cf = /^[a-z\u20ac]/i.test(fxM[1]), fxAmt = r2(parseFloat(String(cf ? fxM[2] : fxM[1]).replace(",", ".")) || 0);
            const u = String(cf ? fxM[1] : fxM[2]).toLowerCase(), currency = (u.startsWith("eur") || u === "\u20ac") ? "EUR" : "USD";
            if (fxAmt > 0) {
                const rate = Number(ctx.data?.exchangeRates?.[currency]) || (currency === "EUR" ? 4420 : 4150), copEq = r2(fxAmt * rate);
                const fromAcc = (ctx.entities?.cuentaOCard && ctx.entities.cuentaOCard.category !== "pocket") ? ctx.entities.cuentaOCard : null;
                const catSel = helpers.resolveCategorySelection("expense", ctx), dt = helpers.resolveDraftDate(ctx);
                const tf = helpers.extractMerchantAndDescription(raw.replace(fxM[0], " "), "expense", fromAcc ? [cleanLbl(fromAcc.name)] : [], ctx.entities?.categoria, ctx.entities?.etiquetas || []);
                const id = helpers.storeDraftInRam({ draftKind: "tx_fx", type: "expense", modalTitle: `Revisar gasto en ${currency}`, amount: fxAmt, currency, rateUsed: rate, account: fromAcc ? String(fromAcc.id) : "", category: catSel.value, merchant: tf.merchant, description: tf.description, dateMs: dt.dateMs, dateIso: dt.dateIso, installments: 1 });
                return { title: `Borrador multidivisa listo (${currency})`, answer: `<span style="color:var(--positive);">${SVG?.ok || SP_SVG}</span> <b>${esc(currency)} ${esc(fxAmt.toFixed(2))}</b> (\u2248 ${fmtHtml(copEq)}) \u00b7 ${esc(tf.description)}`, intentId: "H-DRAFT-READY", actions: [{ cmd: "openLumiDraftTxFlow", args: [id], label: `Revisar ${currency} en (+)`, icon: "plus", variant: "primary" }] };
            }
        }

        // Gasto Compartido / CxC
        if (has(/\b(?:compartid[oa]|mitad\s+y\s+mitad|50\s*\/\s*50|a\s+medias|me\s+debe)\b/)) {
            const totalAmt = extractAmt(raw, ctx);
            if (totalAmt > 0) {
                const accNorms = (ctx.data?.customAccounts || []).map((a) => norm(cleanLbl(a.name)));
                let debtor = "";
                for (const rx of [/\bcompartid[oa]\s+con\s+([A-Za-z\u00C0-\u017F]+(?:\s+[A-Za-z\u00C0-\u017F]+)?)/i, /\b([A-Za-z\u00C0-\u017F]+)\s+me\s+debe\b/i, /\bcon\s+([A-Za-z\u00C0-\u017F]+)(?=\s+(?:mitad|50|a\s+medias|con|$))/i]) {
                    const dm = raw.match(rx);
                    if (dm?.[1]) { const cand = dm[1].replace(/\b(?:mitad|50|a\s+medias|con|la|el|mi|tarjeta|visa|mastercard)\b.*$/i, "").trim(); if (cand && !accNorms.includes(norm(cand))) { debtor = cand.charAt(0).toUpperCase() + cand.slice(1); break; } }
                }
                if (!debtor) debtor = ctx.entities?.personaCxC ? cleanLbl(ctx.entities.personaCxC).replace(/^Me debe:\s*/i, "") : "Contacto";
                let owed = r2(totalAmt / 2);
                const mOw = raw.match(/me\s+debe\s+\$?\s*(\d{1,3}(?:[.,]\d{3})+|[0-9]+)\s*(mil|k)?/i);
                if (mOw) { const p = parseCop(mOw[1], mOw[2] || ""); if (p > 0 && p < totalAmt) owed = p; }
                const myNet = Math.max(0, r2(totalAmt - owed));
                const fromAcc = (ctx.entities?.cuentaOCard && ctx.entities.cuentaOCard.category !== "pocket") ? ctx.entities.cuentaOCard : null;
                const catSel = helpers.resolveCategorySelection("expense", ctx), dt = helpers.resolveDraftDate(ctx);
                const tf = helpers.extractMerchantAndDescription(raw.replace(/compartid[oa]\s+con\s+[A-Za-z\u00C0-\u017F]+|mitad\s+y\s+mitad|50\s*\/\s*50|a\s+medias/gi, " "), "expense", fromAcc ? [cleanLbl(fromAcc.name)] : [], ctx.entities?.categoria, ctx.entities?.etiquetas || []);
                const id = helpers.storeDraftInRam({ draftKind: "tx_shared", type: "expense", modalTitle: "Revisar Gasto Compartido", amount: totalAmt, account: fromAcc ? String(fromAcc.id) : "", category: catSel.value, merchant: tf.merchant, description: tf.description, dateMs: dt.dateMs, dateIso: dt.dateIso, installments: 1, sharedExpense: { debtorName: debtor, owedAmount: owed, myNetAmount: myNet } });
                return { title: "Borrador listo: Gasto Compartido (CxC)", answer: `<span style="color:var(--positive);">${SVG?.ok || SP_SVG}</span> Pago total <b>${fmtHtml(totalAmt)}</b> \u00b7 Tu parte <b>${fmtHtml(myNet)}</b> \u00b7 Por cobrar a <b>${esc(debtor)}</b>: <b>${fmtHtml(owed)}</b>${fromAcc ? computeGmfWarn(fromAcc.id, totalAmt, "expense", "", dt.dateMs) : ""}`, intentId: "H-DRAFT-READY", actions: [{ cmd: "openLumiDraftTxFlow", args: [id], label: "Revisar compartido (+)", icon: "plus", variant: "primary" }] };
            }
        }
        return null;
    };

    // EJECUCION DE BORRADORES ESPECIALES Y COLA SMS
    const popNextSmsInQueue = () => {
        if (isLock() || !smsQueue.length || typeof smsStoreFn !== "function") { document.getElementById("lumi-sms-queue-banner")?.remove?.(); return false; }
        const nxt = smsQueue.shift(), id = smsStoreFn(nxt);
        if (id && typeof window.openLumiDraftTxFlow === "function") { window.openLumiDraftTxFlow(id); return true; }
        return false;
    };
    const mountSmsQueueBannerInTxModal = (meta) => {
        document.getElementById("lumi-sms-queue-banner")?.remove?.();
        const txForm = document.getElementById("transaction-form"); if (!meta || !(meta.total > 1) || !txForm) return;
        const bar = document.createElement("div"); bar.id = "lumi-sms-queue-banner";
        bar.style.cssText = "margin:0 0 10px;padding:9px 12px;border-radius:12px;background:var(--accent-soft);border:1px solid var(--accent-border);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:0.75rem;";
        bar.innerHTML = `<span><b>Cola SMS Lumi:</b> ${meta.index} de ${meta.total}</span>`;
        const bw = document.createElement("div"); bw.style.cssText = "display:inline-flex;gap:6px;";
        if (smsQueue.length > 0) { const nb = document.createElement("button"); nb.type = "button"; nb.className = "mini-action-btn"; nb.textContent = "Siguiente SMS \u203a"; nb.onclick = () => popNextSmsInQueue(); bw.appendChild(nb); }
        const cb = document.createElement("button"); cb.type = "button"; cb.className = "mini-action-btn"; cb.textContent = "\u2715"; cb.onclick = () => { clearSmsQueue(); bar.remove(); }; bw.appendChild(cb);
        bar.appendChild(bw); txForm.prepend?.(bar);
    };
    if (typeof document !== "undefined") {
        document.addEventListener("submit", (ev) => {
            if (ev.target?.id === "transaction-form" && smsQueue.length > 0) {
                setTimeout(() => {
                    if (!smsQueue.length || isLock()) return;
                    const pk = smsQueue[0];
                    if (typeof window.openBentoConfirmModal === "function") window.openBentoConfirmModal({ title: `Cola SMS (${pk.smsQueueMeta?.index || 2}/${smsTotal})`, subtitle: "Movimiento guardado", message: `Siguiente en cola: <b>${esc(pk.merchant || pk.description)}</b> por <b>${fmtHtml(pk.amount)}</b>.`, confirmText: "Revisar siguiente (+)", cancelText: "Terminar", danger: false, onConfirm: () => popNextSmsInQueue(), onCancel: () => clearSmsQueue() });
                    else popNextSmsInQueue();
                }, 360);
            }
        });
    }

    const executeSpecialDraftFlow = (draft) => {
        if (!draft || isLock()) return false;
        const k = draft.draftKind || "";
        if (k === "budget_rebalance") {
            const run = () => {
                const rebFn = typeof applyBudgetRebalanceForMonth === "function" ? applyBudgetRebalanceForMonth : globalThis.applyBudgetRebalanceForMonth;
                if (typeof rebFn === "function") {
                    const res = rebFn({ fromCatName: draft.fromRawName, toCatName: draft.toRawName, amount: draft.amount, year: draft.year, monthIndex: draft.monthIdx });
                    if (!res?.success) { (globalThis.showLumenToast || globalThis.showToast)?.(res?.reason || "No se pudo rebalancear", "info"); return; }
                }
                globalThis.renderBudgetView?.(); globalThis.updateDashboard?.();
                (globalThis.showLumenToast || globalThis.showToast)?.("Presupuesto rebalanceado", "success");
            };
            if (typeof globalThis.openBentoConfirmModal === "function") globalThis.openBentoConfirmModal({ title: "Confirmar rebalanceo", subtitle: `Periodo ${draft.monthId}`, message: `Trasladar <b>${fmtHtml(draft.amount)}</b> de <b>${esc(draft.fromClean)}</b> a <b>${esc(draft.toClean)}</b>.`, confirmText: "Aplicar", cancelText: "Cancelar", danger: false, onConfirm: run });
            else run();
            return true;
        }
        if (k === "pocket") {
            globalThis.openPocketsFlow?.();
            setTimeout(() => {
                const f = document.getElementById("add-pocket-form"), det = f?.closest?.("details"); if (det) det.open = true;
                const nI = document.getElementById("new-pocket-name"), gI = document.getElementById("new-pocket-goal"), rI = document.getElementById("new-pocket-rate");
                if (nI) { nI.value = draft.name || ""; nI.dispatchEvent(new Event("input", { bubbles: true })); }
                if (gI && draft.goal > 0) { gI.value = fmtInp(draft.goal); gI.dispatchEvent(new Event("input", { bubbles: true })); }
                if (rI && draft.rateEA > 0) { rI.value = String(draft.rateEA).replace(".", ","); rI.dispatchEvent(new Event("input", { bubbles: true })); }
            }, 140);
            return true;
        }
        if (k === "subscription") {
            globalThis.openSubscriptionsFlow?.();
            setTimeout(() => {
                document.getElementById("btn-open-new-sub")?.click?.();
                const nI = document.getElementById("new-sub-name"), aI = document.getElementById("new-sub-amount"), dI = document.getElementById("new-sub-date"), cS = document.getElementById("new-sub-category");
                const det = nI?.closest?.("details"); if (det) det.open = true;
                if (nI) nI.value = draft.name || "";
                if (aI && draft.amount > 0) { aI.value = fmtInp(draft.amount); aI.dispatchEvent(new Event("input", { bubbles: true })); }
                if (dI && draft.dayOfMonth) {
                    const now = getNow(); let y = now.getFullYear(), m = now.getMonth(); if (now.getDate() > draft.dayOfMonth) { m++; if (m > 11) { m = 0; y++; } }
                    const d = Math.min(draft.dayOfMonth, new Date(y, m + 1, 0).getDate());
                    dI.value = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`; dI.dispatchEvent(new Event("change", { bubbles: true }));
                }
                if (cS && draft.category && Array.from(cS.options || []).some((o) => o.value === draft.category)) { cS.value = draft.category; cS.dispatchEvent(new Event("change", { bubbles: true })); }
            }, 160);
            return true;
        }
        if (k === "cdt") {
            globalThis.openCdtPortfolioFlow?.();
            setTimeout(() => {
                const eI = document.getElementById("cdt-entidad"), cI = document.getElementById("cdt-capital"), rI = document.getElementById("cdt-tasa"), pI = document.getElementById("cdt-plazo");
                if (eI) eI.value = draft.entidad || ""; if (cI && draft.amount > 0) cI.value = fmtInp(draft.amount);
                if (rI && draft.rateEA > 0) rI.value = String(draft.rateEA).replace(".", ","); if (pI && draft.termDays > 0) pI.value = String(draft.termDays);
                document.getElementById("cdt-form")?.dispatchEvent?.(new Event("input", { bubbles: true }));
            }, 160);
            return true;
        }
        if (typeof globalThis.LumiEvolution?._extSpecialFlow === "function") return globalThis.LumiEvolution._extSpecialFlow(draft);
        return false;
    };

    const evoApi = {
        setInternalStoreTokenFn: (fn) => { if (typeof fn === "function") internalStoreFn = fn; },
        getInternalStoreTokenFn: () => internalStoreFn || globalThis.LumiDraftCore?.storeInternalToken || null,
        tryBuildAdvancedDraftResponse,
        enrichStandardDraftWithGmfShield,
        executeSpecialDraftFlow,
        mountSmsQueueBannerInTxModal,
        popNextSmsInQueue,
        clearSmsQueue,
        LumiContractEngine
    };
    globalThis.LumiEvolution = evoApi;
})();

// === FASE 2: RITUAL DE QUINCENA, FUGAS SILENCIOSAS Y COMPROMISOS CIFRADOS ===
(() => {
    'use strict';
    const evo = globalThis.LumiEvolution;
    if (!evo || !evo.LumiContractEngine) return;
    const { createContract, renderContract } = evo.LumiContractEngine;
    const SP_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>';

    const getFin = (o = null) => o || (typeof financeData !== "undefined" ? financeData : globalThis.financeData) || null;
    const getNow = (o = null) => (o instanceof Date && !Number.isNaN(o.getTime())) ? o : ((typeof currentDate !== "undefined" && currentDate instanceof Date) ? new Date(currentDate) : (globalThis.currentDate instanceof Date ? new Date(globalThis.currentDate) : new Date()));
    const r2 = (v) => { const fn = typeof round2 === "function" ? round2 : globalThis.round2; return typeof fn === "function" ? fn(v) : Math.round((Number(v) || 0) * 100) / 100; };
    const esc = (v) => (typeof globalThis.escapeHtml === "function" ? globalThis.escapeHtml(v) : String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c])));
    const norm = (s) => (globalThis.LumiNlpCore?.normalizeText ? globalThis.LumiNlpCore.normalizeText(s) : String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u00bf?\u00a1!.,;:()]/g, " ").replace(/\s+/g, " ").trim());
    const cleanLbl = (s) => { if (globalThis.LumiNlpCore?.cleanRawLabel) return globalThis.LumiNlpCore.cleanRawLabel(s); const fn = typeof stripLeadingEmoji === "function" ? stripLeadingEmoji : globalThis.stripLeadingEmoji; return (typeof fn === "function" ? fn(String(s || "")) : String(s || "")).trim(); };
    const getMId = (dt) => { const fn = typeof getMonthId === "function" ? getMonthId : globalThis.getMonthId; return typeof fn === "function" ? fn(dt) : dt.toISOString().slice(0, 7); };
    const getTxMId = (t) => { const fn = typeof getTxMonthId === "function" ? getTxMonthId : globalThis.getTxMonthId; return typeof fn === "function" ? fn(t) : String(t?.monthId || ""); };
    const isPriv = () => Boolean((typeof isPrivacyMode !== "undefined" && isPrivacyMode) || globalThis.isPrivacyMode || (typeof localStorage !== "undefined" && localStorage.getItem("myFinancesPrivacyMode") === "true"));
    const isLock = () => Boolean(globalThis.LumenSecurity?.isVaultLocked?.() || (typeof document !== "undefined" && document.body?.classList?.contains("app-locked")));
    const fmtRaw = (v) => { if (isPriv()) return "$ ****"; const fn = typeof formatMoney === "function" ? formatMoney : globalThis.formatMoney; return typeof fn === "function" ? fn(r2(v)) : ("$ " + Math.round(r2(v)).toLocaleString("es-CO")); };
    const fmtHtml = (v) => `<span class="privacy-sensitive">${esc(fmtRaw(v))}</span>`;

    const parseCop = (tk, unit = "") => {
        const c = String(tk || "").trim().replace(/^\$\s*/, ""); if (!c) return 0;
        let n = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(c) ? parseFloat(c.replace(/\./g, "").replace(",", ".")) : (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(c) ? parseFloat(c.replace(/,/g, "")) : parseFloat(c.replace(",", ".")));
        n = n || 0; const u = norm(unit);
        if (u === "k" || u === "mil" || u === "lucas") n *= 1000;
        else if (u === "m" || u.startsWith("millon") || u.startsWith("palo")) n *= 1000000;
        return r2(n);
    };

    // A. Compromisos Cifrados (< 2 KB en boveda local, sin guardar chat)
    const MAX_COMM = 8;
    const readCommitments = (dataObj = null) => {
        const d = getFin(dataObj); if (!d) return [];
        let arr = Array.isArray(d.lumiCommitments) ? d.lumiCommitments : [];
        if (!arr.length && typeof d.preferences?.lumiCommitmentsRaw === "string" && d.preferences.lumiCommitmentsRaw) {
            try { arr = JSON.parse(d.preferences.lumiCommitmentsRaw); } catch (_e) { arr = []; }
        }
        return (Array.isArray(arr) ? arr : []).filter((c) => c && typeof c === "object" && c.id && Number(c.targetAmount) > 0).slice(0, MAX_COMM);
    };
    const writeCommitments = (list, dataObj = null) => {
        const d = getFin(dataObj); if (!d || isLock()) return false;
        const clean = (Array.isArray(list) ? list : []).filter((c) => c && c.id && Number(c.targetAmount) > 0).slice(0, MAX_COMM).map((c) => ({
            id: String(c.id).slice(0, 28),
            kind: c.kind === "saving_min" ? "saving_min" : "category_cap",
            category: String(c.category || "").slice(0, 48),
            targetAmount: r2(c.targetAmount),
            monthId: String(c.monthId || "").slice(0, 7),
            createdAt: Number(c.createdAt) || Date.now()
        }));
        d.lumiCommitments = clean;
        if (!d.preferences || typeof d.preferences !== "object" || Array.isArray(d.preferences)) d.preferences = {};
        d.preferences.lumiCommitmentsRaw = JSON.stringify(clean);
        const saveFn = typeof saveData === "function" ? saveData : globalThis.saveData;
        if (typeof saveFn === "function") { try { saveFn(); return true; } catch (_e) {} }
        try { localStorage.setItem("myFinances", JSON.stringify(d)); } catch (_e) {}
        return true;
    };
    const evaluateCommitmentProgress = (c, dataObj = null, refDate = null) => {
        const d = getFin(dataObj) || {}, now = getNow(refDate), curMId = c.monthId || getMId(now);
        const flowFn = typeof getMonthlyFlow === "function" ? getMonthlyFlow : globalThis.getMonthlyFlow;
        if (c.kind === "saving_min") {
            const fl = typeof flowFn === "function" ? flowFn(curMId, false) : { inc: 0, exp: 0 };
            const saved = Math.max(0, r2((fl?.inc || 0) - (fl?.exp || 0)));
            const pct = c.targetAmount > 0 ? Math.min(100, Math.round((saved / c.targetAmount) * 100)) : 0;
            return { current: saved, target: c.targetAmount, pct, ok: saved >= c.targetAmount, label: `Ahorro neto (${curMId})` };
        }
        const tNorm = norm(c.category), isRef = typeof isTxRefundAdjustment === "function" ? isTxRefundAdjustment : globalThis.isTxRefundAdjustment;
        let spent = 0;
        (d.transactions || []).forEach((t) => {
            if (!t || t.isDeleted || t.isAdjustment || t.status === "pending" || t.isTripIsolated || (t.isSharedTrip && t.paidBy === "companion")) return;
            if (getTxMId(t) !== curMId) return;
            if (t.type === "expense" && norm(cleanLbl(t.category || "")) === tNorm) spent = r2(spent + r2(t.amount));
            else if (t.type === "income" && typeof isRef === "function" && isRef(t) && norm(cleanLbl(t.refundCategory || "")) === tNorm) spent = Math.max(0, r2(spent - r2(t.amount)));
        });
        const pct = c.targetAmount > 0 ? Math.round((spent / c.targetAmount) * 100) : 0;
        return { current: spent, target: c.targetAmount, pct, ok: spent <= c.targetAmount, label: `${c.category} (${curMId})` };
    };
    const deleteCommitmentById = (id) => {
        if (isLock()) return false;
        writeCommitments(readCommitments().filter((x) => String(x.id) !== String(id)));
        globalThis.syncLumiPrefsUI?.();
        return true;
    };

    // Interceptar borrador de compromiso en tryBuildAdvancedDraftResponse
    const origTryAdv = evo.tryBuildAdvancedDraftResponse;
    evo.tryBuildAdvancedDraftResponse = (ctx, SVG, helpers) => {
        if (ctx && helpers?.storeDraftInRam) {
            const raw = String(ctx.raw || "").trim(), qO = norm(raw), qC = ctx.canonicalQ || ctx.q || qO;
            const has = (rx) => rx.test(qO) || rx.test(qC);
            if (!/^(?:como\s+|donde\s+|cuando\s+|cuanto\s+|cuanta\s+|cual\s+|que\s+(?:es|son|pasa|significa))/.test(qO) &&
                has(/\b(?:compromiso|acordemos|fijemos\s+(?:la\s+)?meta|limitar|tope\s+personal|no\s+pasar\s+de)\b/) && /\d/.test(qO)) {
                const m = raw.match(/\$?\s*(\d{1,3}(?:[.,]\d{3})+|\d{5,})(?:\s*(mil|k|millones?|m))?/i) || raw.match(/\$?\s*(\d+(?:[.,]\d+)?)\s*(mil|k|millones?|m)\b/i);
                const amt = m ? parseCop(m[1], m[2] || "") : r2(ctx.extAmt || ctx.entities?.monto || 0);
                if (amt > 0) {
                    const mId = getMId(getNow(ctx.now));
                    const isSav = has(/\b(?:ahorrar|ahorro|guardar)\b/) && !has(/\b(?:limitar|gastar|tope)\b/);
                    const expCats = (ctx.data?.categories?.expense || []).filter((c) => c && !c.isArchived);
                    const hitCat = expCats.find((c) => { const cn = norm(cleanLbl(c.name)); return cn && (qO.includes(cn) || qC.includes(cn)); }) || (ctx.entities?.categoria?.type === "expense" ? ctx.entities.categoria : null);
                    if (isSav || hitCat) {
                        const catClean = isSav ? "Ahorro mensual" : cleanLbl(hitCat.name || hitCat.cleanName);
                        const commitment = { id: `cm_${Date.now().toString(36)}`, kind: isSav ? "saving_min" : "category_cap", category: catClean, targetAmount: amt, monthId: mId, createdAt: Date.now() };
                        const id = helpers.storeDraftInRam({ draftKind: "commitment_save", commitment });
                        return {
                            title: "Compromiso listo para fijar",
                            answer: `<span style="color:var(--positive);">${SVG?.ok || SP_SVG}</span> <b>[B\u00f3veda local \u2014 cero historial de chat]</b> ${isSav ? "Ahorrar al menos" : `Limitar <b>${esc(catClean)}</b> a`} <b>${fmtHtml(amt)}</b> en <b>${esc(mId)}</b>.`,
                            intentId: "H-DRAFT-COMMITMENT",
                            actions: [{ cmd: "openLumiDraftTxFlow", args: [id], label: "Guardar compromiso", icon: "check", variant: "primary" }]
                        };
                    }
                }
            }
        }
        return typeof origTryAdv === "function" ? origTryAdv(ctx, SVG, helpers) : null;
    };

    // B. Ritual de Quincena
    const getPaydayRitualBannerState = (dataObj = null, refDate = null) => {
        const d = getFin(dataObj) || {}, now = getNow(refDate), day = now.getDate();
        const daysInM = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        const nearCal = (day >= 14 && day <= 17) || (day >= daysInM - 2) || day <= 2;
        let recentPay = false; const nowMs = now.getTime();
        (d.transactions || []).forEach((t) => {
            if (!t || t.isDeleted || t.isAdjustment || t.type !== "income") return;
            if (/salario|nomina|quincena|sueldo/i.test(norm(`${t.category || ""} ${t.description || ""}`))) {
                const tMs = Number(t.id) > 1000000000000 ? Number(t.id) : (t.dateIso ? new Date(`${t.dateIso}T12:00:00`).getTime() : 0);
                if (tMs > 0 && Math.abs(nowMs - tMs) <= 2.5 * 86400000) recentPay = true;
            }
        });
        return { active: Boolean(nearCal || recentPay), label: recentPay ? "N\u00d3MINA DETECTADA \u00b7 DISTRIBUIR QUINCENA \u2197" : "VENTANA DE PAGO \u00b7 PLANIFICAR QUINCENA \u2197", query: "Distribuir quincena" };
    };

    const buildPaydayRitualResponse = (dataObj, refDate) => {
        const d = getFin(dataObj) || {}, now = getNow(refDate), mId = getMId(now);
        const snapFn = typeof computeBalancesUpTo === "function" ? computeBalancesUpTo : globalThis.computeBalancesUpTo;
        const margFn = typeof computeDailyMarginUntilNextPayday === "function" ? computeDailyMarginUntilNextPayday : globalThis.computeDailyMarginUntilNextPayday;
        const safeFn = typeof computeSafeToSpendToday === "function" ? computeSafeToSpendToday : globalThis.computeSafeToSpendToday;
        const recFn  = typeof getRecurringAmountInCOP === "function" ? getRecurringAmountInCOP : globalThis.getRecurringAmountInCOP;
        const liabFn = typeof getNextUnpaidLiabilityCycle === "function" ? getNextUnpaidLiabilityCycle : globalThis.getNextUnpaidLiabilityCycle;
        const pockFn = typeof computePocketMetrics === "function" ? computePocketMetrics : globalThis.computePocketMetrics;
        const snap = typeof snapFn === "function" ? snapFn(mId) : { bals: {} };
        const marg = typeof margFn === "function" ? margFn(mId, snap, now) : null;
        const safe = marg || (typeof safeFn === "function" ? safeFn(mId, snap) : { safeToSpend: 0, liquidAssets: 0 });

        let rec15 = 0, recCnt = 0; const startMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        (d.subscriptions || []).forEach((s) => {
            if (!s || s.status !== "active" || s.type === "income" || !s.nextBillingDate) return;
            const diff = Math.round((new Date(`${s.nextBillingDate}T12:00:00`).getTime() - startMs) / 86400000);
            if (diff >= -2 && diff <= 15) { rec15 = r2(rec15 + (typeof recFn === "function" ? recFn(s) : r2(s.amount))); recCnt++; }
        });
        let debt15 = 0, debtCnt = 0;
        (d.customAccounts || []).forEach((acc) => {
            if (!acc || (acc.category !== "credit_card" && acc.category !== "debt") || acc.payrollDeduction) return;
            const bal = r2(snap?.bals?.[acc.id] || 0); if (bal <= 0) return;
            const due = typeof liabFn === "function" ? liabFn(acc, bal, now, 3) : null;
            if (due && due.diffDays <= 15) { debt15 = r2(debt15 + r2(due.amount)); debtCnt++; }
        });
        let pockQ = 0;
        (d.pockets || []).forEach((p) => {
            if (!p || p.payrollDeduction) return;
            const pm = typeof pockFn === "function" ? pockFn(p) : { activeQuota: r2(p.customQuota || 0), remaining: r2((p.goal || 0) - (p.principal || 0)) };
            if (pm.remaining > 0 || pm.activeQuota > 0) pockQ = r2(pockQ + r2(pm.activeQuota / 2));
        });
        const liquid = r2(safe?.liquidAssets ?? Object.entries(snap?.bals || {}).reduce((s, [id, v]) => { const a = (d.customAccounts || []).find((x) => x.id === id); return (a && a.category === "asset" && !String(id).startsWith("CxC_")) ? s + Math.max(0, r2(v)) : s; }, 0));
        const free = r2(safe?.safeToSpend || Math.max(0, liquid - rec15 - debt15));
        const daily = r2(marg?.dailyAllowance || (free / Math.max(1, Number(marg?.daysUntil) || 15)));
        return renderContract(createContract({
            domain: "payday_ritual", intentId: "H-RITUAL-PAYDAY", title: "Ritual de Quincena \u00b7 Distribuci\u00f3n Sugerida",
            lead: "Cruc\u00e9 tu liquidez disponible contra tus compromisos de los pr\u00f3ximos 15 d\u00edas:",
            figures: { liquid, rec15, debt15, pockQ, free, daily },
            rows: [
                { label: "Liquidez disponible hoy", value: liquid, isMoney: true },
                { label: "1. Pagos fijos (pr\u00f3x. 15d)", value: rec15, isMoney: true, note: `${recCnt} cobros` },
                { label: "2. Cuotas tarjetas / deuda (15d)", value: debt15, isMoney: true, note: `${debtCnt} pagos` },
                { label: "3. Reserva quincenal bolsillos", value: pockQ, isMoney: true },
                { label: "4. Margen libre diario seguro", value: daily, isMoney: true, note: "por d\u00eda" }
            ],
            recommendation: debt15 > 0 ? "Separa primero cuotas y pagos fijos de estos 15 d\u00edas; el resto marca tu margen diario seguro." : "Sin cuotas de deuda en los pr\u00f3ximos 15 d\u00edas: buen momento para adelantar tu cuota de bolsillos."
        }));
    };

    // C. Auditoria de Fugas Silenciosas y Cartera CxC (+30d)
    const buildClosingAuditResponse = (dataObj, refDate) => {
        const d = getFin(dataObj) || {}, now = getNow(refDate), mId = getMId(now);
        const snapFn = typeof computeBalancesUpTo === "function" ? computeBalancesUpTo : globalThis.computeBalancesUpTo;
        const snap = typeof snapFn === "function" ? snapFn(mId) : { bals: {} };
        const txs = (d.transactions || []).filter((t) => t && !t.isDeleted && !t.isAdjustment && t.status !== "pending");
        const hikes = [];
        (d.subscriptions || []).filter((s) => s && s.status === "active" && s.type !== "income").forEach((sub) => {
            const sN = norm(cleanLbl(sub.name));
            const rel = txs.filter((t) => t.type === "expense" && (String(t.linkedSubscriptionId || "") === String(sub.id) || (sN.length >= 4 && norm(cleanLbl(t.description || "")).includes(sN)))).sort((a, b) => Number(a.id || 0) - Number(b.id || 0));
            if (rel.length >= 2) {
                const prev = rel.slice(0, -1).map((x) => r2(x.amount)).sort((a, b) => a - b);
                const med = prev[Math.floor(prev.length / 2)] || r2(sub.amount), lat = r2(rel[rel.length - 1].amount);
                if (med > 0 && (lat - med) > Math.max(2000, med * 0.03)) hikes.push({ name: cleanLbl(sub.name), med, lat, delta: r2(lat - med), pct: Math.round(((lat - med) / med) * 100) });
            }
        });
        const aged = [];
        (d.customAccounts || []).filter((a) => a && String(a.id).startsWith("CxC_") && a.id !== "CxC_Gastos_Acompanante").forEach((acc) => {
            const bal = r2(snap?.bals?.[acc.id] || 0); if (bal <= 100) return;
            const debtor = cleanLbl(acc.name).replace(/^Me debe:\s*/i, "").trim() || "Contacto";
            const outs = txs.filter((t) => t.toAccount === acc.id);
            let days = 32, concept = "gasto compartido";
            if (outs.length) {
                const old = outs.reduce((m, c) => (Number(c.id || 0) < Number(m.id || 0) ? c : m), outs[0]);
                const ms = old.dateIso ? new Date(`${old.dateIso}T12:00:00`).getTime() : Number(old.id || Date.now());
                days = Math.max(0, Math.round((now.getTime() - ms) / 86400000));
                concept = cleanLbl(old.description || "gasto compartido").slice(0, 44);
            }
            if (days >= 30) aged.push({ debtor, balance: bal, days, concept });
        });
        aged.sort((a, b) => b.balance - a.balance);
        const highlights = [], actions = [];
        if (hikes.length) hikes.slice(0, 3).forEach((h) => highlights.push(`<b>Alza silenciosa en ${esc(h.name)}:</b> subi\u00f3 <b>+${fmtHtml(h.delta)}</b> (+${h.pct} %) vs. mediana de ${fmtHtml(h.med)}.`));
        else highlights.push("<b>Recurrentes estables:</b> sin incrementos silenciosos detectados.");
        if (aged.length) {
            const top = aged[0];
            highlights.push(`<b>Cartera (+30d):</b> <b>${esc(top.debtor)}</b> mantiene pendiente <b>${fmtHtml(top.balance)}</b> (${top.days} d\u00edas).`);
            const remTxt = isPriv() ? `Hola ${top.debtor}, te recuerdo nuestro pendiente por ${top.concept}.` : `Hola ${top.debtor}, te comparto el recordatorio del saldo pendiente por ${fmtRaw(top.balance)} (${top.concept}). \u00a1Gracias!`;
            const storeFn = evo.getInternalStoreTokenFn?.();
            const tok = typeof storeFn === "function" ? storeFn({ draftKind: "copy_cxc_reminder", reminderText: remTxt, debtor: top.debtor }) : null;
            if (tok) actions.push({ cmd: "openLumiDraftTxFlow", args: [tok], label: `Copiar cobro a ${top.debtor.slice(0, 12)}`, icon: "check", variant: "primary" });
        } else highlights.push("<b>Cartera al d\u00eda:</b> sin saldos por cobrar mayores a 30 d\u00edas.");
        return renderContract(createContract({
            domain: "closing_audit", intentId: "H-AUDIT-CLOSING", title: "Auditor\u00eda de Fugas y Cobros (+30d)",
            lead: "Revis\u00e9 variaciones en tus pagos fijos y antig\u00fcedad de cuentas por cobrar:",
            figures: { hikesCount: hikes.length, agedCount: aged.length, topBalance: aged[0]?.balance || 0 },
            highlights, actions,
            recommendation: hikes.length ? `Verifica la tarifa actual de ${hikes[0].name} en Pagos Recurrentes.` : (aged.length ? `Gestiona el cobro pendiente de ${aged[0].debtor} para recuperar liquidez.` : "Estructura fija y cuentas por cobrar al d\u00eda.")
        }));
    };

    const buildCommitmentsStatusResponse = (dataObj, refDate) => {
        const list = readCommitments(dataObj);
        if (!list.length) return { title: "Sin compromisos activos", answer: `${SP_SVG} Fija una meta diciendo por ejemplo: <i>"Fijemos el compromiso de limitar Entretenimiento a 400.000 este mes"</i>.`, intentId: "H-COMMITMENT-STATUS" };
        const rows = list.map((c) => { const st = evaluateCommitmentProgress(c, dataObj, refDate); return { label: st.label, value: st.current, isMoney: true, note: `Meta ${fmtRaw(st.target)} \u00b7 ${c.kind === "saving_min" ? `${st.pct}% logrado` : (st.ok ? `${st.pct}% usado` : `Excedido ${st.pct}%`)}` }; });
        const allOk = list.every((c) => evaluateCommitmentProgress(c, dataObj, refDate).ok);
        return renderContract(createContract({ domain: "commitments", intentId: "H-COMMITMENT-STATUS", title: `Mis Compromisos Activos (${list.length})`, lead: "Avance real frente a los objetivos guardados en tu b\u00f3veda local:", figures: { count: list.length }, rows, recommendation: allOk ? "Vas cumpliendo todos tus compromisos del periodo." : "Uno de tus topes super\u00f3 el 100 %; puedes rebalancear cupo desde otro rubro." }));
    };

    evo._extSpecialFlow = (draft) => {
        if (!draft || isLock()) return false;
        if (draft.draftKind === "commitment_save" && draft.commitment) {
            const cur = readCommitments().filter((x) => !(x.kind === draft.commitment.kind && norm(x.category) === norm(draft.commitment.category) && x.monthId === draft.commitment.monthId));
            cur.unshift(draft.commitment); writeCommitments(cur); globalThis.syncLumiPrefsUI?.();
            (globalThis.showLumenToast || globalThis.showToast)?.("Compromiso guardado en tu b\u00f3veda local", "success");
            return true;
        }
        if (draft.draftKind === "copy_cxc_reminder" && draft.reminderText) {
            try { navigator.clipboard?.writeText?.(draft.reminderText); } catch (_e) {}
            (globalThis.showLumenToast || globalThis.showToast)?.("Recordatorio de cobro copiado", "success");
            return true;
        }
        return false;
    };

    evo.tryResolveEvolutionQuery = (rawQ, dataObj, refNow) => {
        const q = norm(rawQ); if (!q) return null;
        if (/\b(?:distribuir\s+quincena|ritual\s+de\s+quincena|repartir\s+(?:mi\s+)?(?:quincena|sueldo|nomina))\b/.test(q)) return buildPaydayRitualResponse(dataObj, refNow);
        if (/\b(?:fugas?\s+silenciosas?|alzas?\s+en\s+recurrentes?|cartera\s+vencida|cobros?\s+(?:envejecidos?|vencidos?)|audita\s+fugas)\b/.test(q)) return buildClosingAuditResponse(dataObj, refNow);
        if (/\b(?:mis\s+compromisos|como\s+voy\s+con\s+mis\s+compromisos|metas\s+acordadas|objetivos\s+fijados)\b/.test(q)) return buildCommitmentsStatusResponse(dataObj, refNow);
        return null;
    };
    Object.assign(evo, { getPaydayRitualBannerState, readCommitments, writeCommitments, evaluateCommitmentProgress, deleteCommitmentById });
})();

// === FASE 3: TTS DISCRETO, DISPARADORES DE MODULOS Y DICTAMEN PDF ===
(() => {
    'use strict';
    const evo = globalThis.LumiEvolution; if (!evo) return;
    const SP_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>';
    const getFin = () => (typeof financeData !== "undefined" ? financeData : globalThis.financeData) || null;
    const getVw  = () => (typeof viewDate !== "undefined" && viewDate instanceof Date) ? new Date(viewDate) : (globalThis.viewDate instanceof Date ? new Date(globalThis.viewDate) : new Date());
    const r2 = (v) => { const fn = typeof round2 === "function" ? round2 : globalThis.round2; return typeof fn === "function" ? fn(v) : Math.round((Number(v) || 0) * 100) / 100; };
    const esc = (v) => (typeof globalThis.escapeHtml === "function" ? globalThis.escapeHtml(v) : String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c])));
    const cleanLbl = (s) => { if (globalThis.LumiNlpCore?.cleanRawLabel) return globalThis.LumiNlpCore.cleanRawLabel(s); const fn = typeof stripLeadingEmoji === "function" ? stripLeadingEmoji : globalThis.stripLeadingEmoji; return (typeof fn === "function" ? fn(String(s || "")) : String(s || "")).trim(); };
    const isPriv = () => Boolean((typeof isPrivacyMode !== "undefined" && isPrivacyMode) || globalThis.isPrivacyMode || (typeof localStorage !== "undefined" && localStorage.getItem("myFinancesPrivacyMode") === "true"));
    const isLock = () => Boolean(globalThis.LumenSecurity?.isVaultLocked?.() || (typeof document !== "undefined" && document.body?.classList?.contains("app-locked")));
    const fmtRaw = (v) => { if (isPriv()) return "$ ****"; const fn = typeof formatMoney === "function" ? formatMoney : globalThis.formatMoney; return typeof fn === "function" ? fn(r2(v)) : ("$ " + Math.round(r2(v)).toLocaleString("es-CO")); };

    const stopSpeaking = () => { try { globalThis.speechSynthesis?.cancel?.(); } catch (_e) {} };
    const speakLumiText = (titleStr, bodyHtml, { forceManual = false } = {}) => {
        if (isLock() || isPriv()) { stopSpeaking(); return false; }
        if (!forceManual && typeof globalThis.isLumiPrefEnabled === "function" && !globalThis.isLumiPrefEnabled("speakReplies")) return false;
        if (typeof globalThis.speechSynthesis === "undefined" || typeof globalThis.SpeechSynthesisUtterance !== "function") return false;
        let ttsSrc = String(bodyHtml || "");
        if (ttsSrc.includes("lumi-acc-card") && typeof DOMParser !== "undefined") {
            try {
                const d = new DOMParser().parseFromString(`<div>${ttsSrc}</div>`, "text/html");
                d.querySelectorAll(".lumi-acc-tabs, .lumi-acc-pane:not(.is-active), .lumi-mbar-detail:not(.is-active), .lumi-cat-sub, .lumi-txf-bar").forEach((n) => n.remove());
                ttsSrc = d.body.innerHTML;
            } catch (_e) {}
        }
        const clean = ttsSrc.replace(/<svg[\s\S]*?<\/svg>/gi, " ").replace(/<br\s*\/?>|<\/div>|<\/p>|<\/li>/gi, ". ").replace(/<[^>]+>/g, " ").replace(/\u2022|\u00b7|\u2192|\u2197/g, ", ").replace(/\s+/g, " ").trim().slice(0, 460);
        const full = [cleanLbl(titleStr), clean].filter(Boolean).join(". ");
        if (!full || full.includes("****")) return false;
        try { globalThis.speechSynthesis.cancel(); const u = new globalThis.SpeechSynthesisUtterance(full); u.lang = "es-CO"; u.rate = 1.04; globalThis.speechSynthesis.speak(u); return true; } catch (_e) { return false; }
    };

    const openLumiWithContext = (queryText) => {
        if (isLock()) return false;
        const q = String(queryText || "").trim(); if (!q) return false;
        const docked = typeof document !== "undefined" && document.body?.classList?.contains("lumi-pc-docked");
        if (!docked && typeof document !== "undefined" && (globalThis.innerWidth || 0) < 1200) {
            document.querySelectorAll(".modal:not(#lumen-assistant-modal):not(.hidden)").forEach((m) => m.classList.add("hidden"));
        }
        globalThis.openLumenAssistant?.();
        if (typeof globalThis.LumenAppCdtLumi?.scheduleLumiQuestion === "function") globalThis.LumenAppCdtLumi.scheduleLumiQuestion(q, 140);
        else globalThis.askLumi?.(q);
        return true;
    };

    const mountContextualModuleTriggers = () => {
        if (typeof document === "undefined" || typeof document.querySelector !== "function") return;
        const accPrompt = () => {
            const id = globalThis._lumenCurrentDetailCtx?.accountId, acc = (getFin()?.customAccounts || []).find((a) => String(a?.id) === String(id));
            if (!acc) return "\u00bfCu\u00e1l es mi siguiente mejor acci\u00f3n hoy?";
            const nm = cleanLbl(acc.name);
            return acc.category === "credit_card" ? `\u00bfCu\u00e1ndo corta y cu\u00e1nto debo pagar en ${nm}?` : (acc.category === "debt" ? `\u00bfQu\u00e9 pasa si abono 300.000 a ${nm}?` : `\u00bfCu\u00e1l es el saldo y movimientos recientes de ${nm}?`);
        };
        [
            { sel: "#account-detail-view", id: "lumi-ctx-btn-acc-detail", dyn: accPrompt, lbl: "Analizar cuenta con Lumi" },
            { sel: "#health-modal", id: "lumi-ctx-btn-health", q: "\u00bfCu\u00e1l es mi siguiente mejor acci\u00f3n hoy?", lbl: "Profundizar con Lumi", heroSlot: "#health-hero-lumi-slot", shortLbl: "Lumi" },
            { sel: "#debt-planner-modal", id: "lumi-ctx-btn-debt-plan", q: "\u00bfCu\u00e1l es mi plan de salida de deudas?", lbl: "Consultar estrategia a Lumi" },
            { sel: "#profile-tax-params-view", id: "lumi-ctx-btn-tax", q: "\u00bfDebo declarar renta seg\u00fan mis topes UVT?", lbl: "Auditar Renta y 4\u00d71000 con Lumi" }
        ].forEach((c) => {
            const rootEl = document.querySelector(c.sel); if (!rootEl) return;
            if (c.heroSlot) {
                const slot = rootEl.querySelector(c.heroSlot);
                if (slot) {
                    const existing = document.getElementById(c.id);
                    if (existing && existing.parentNode === slot) return;
                    if (existing) existing.closest(".lumi-ctx-trigger-row")?.remove() || existing.remove();
                    const b = document.createElement("button");
                    b.type = "button"; b.id = c.id;
                    b.className = "lumi-ctx-trigger-btn health-hero-lumi-pill";
                    b.title = c.lbl;
                    b.innerHTML = `${SP_SVG}<span>${esc(c.shortLbl || "Lumi")}</span>`;
                    b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); openLumiWithContext(typeof c.dyn === "function" ? c.dyn() : c.q); });
                    slot.innerHTML = "";
                    slot.appendChild(b);
                    return;
                }
            }
            if (document.getElementById(c.id)) return;
            const bodyHost = rootEl.matches?.(".sim-sheet-body, .profile-body")
                ? rootEl
                : (rootEl.querySelector?.(".sim-sheet-body, .profile-body") || rootEl);
            const w = document.createElement("div"); w.className = "lumi-ctx-trigger-row";
            const b = document.createElement("button"); b.type = "button"; b.id = c.id; b.className = "lumi-ctx-trigger-btn"; b.innerHTML = `${SP_SVG}<span>${esc(c.lbl)}</span>`;
            b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); openLumiWithContext(typeof c.dyn === "function" ? c.dyn() : c.q); });
            w.appendChild(b);
            const hero = Array.from(bodyHost.children || []).find((ch) => ch.classList?.contains("lumen-hero-card"));
            if (hero && hero.parentNode === bodyHost) bodyHost.insertBefore(w, hero.nextSibling);
            else if (typeof bodyHost.prepend === "function") bodyHost.prepend(w);
        });
    };

    const _buildPdfExecutiveVerdictHtmlRaw = (mIdArg = null) => {
        if (isLock() || isPriv()) return "";
        if (typeof globalThis.isLumiPrefEnabled === "function" && !globalThis.isLumiPrefEnabled("pdfVerdict")) return "";
        const d = getFin(); if (!d) return "";
        const mFn = typeof getMonthId === "function" ? getMonthId : globalThis.getMonthId;
        const mId = mIdArg || (typeof mFn === "function" ? mFn(getVw()) : getVw().toISOString().slice(0, 7));
        const recFn = typeof computeMonthlyRecapData === "function" ? computeMonthlyRecapData : globalThis.computeMonthlyRecapData;
        const flFn  = typeof getMonthlyFlow === "function" ? getMonthlyFlow : globalThis.getMonthlyFlow;
        const rec = typeof recFn === "function" ? recFn(mId) : (() => { const fl = typeof flFn === "function" ? flFn(mId, false) : { inc: 0, exp: 0 }; return { inc: fl.inc, exp: fl.exp, surplus: r2(fl.inc - fl.exp), savingsRate: fl.inc > 0 ? r2(((fl.inc - fl.exp) / fl.inc) * 100) : 0, expChangePct: 0, topCategory: null, mostOverBudget: null }; })();
        const f1 = rec.surplus >= 0 ? `Flujo neto positivo de <b>${esc(fmtRaw(rec.surplus))}</b> (ahorro del <b>${esc(String(rec.savingsRate))}%</b>).` : `D\u00e9ficit operativo de <b>${esc(fmtRaw(Math.abs(rec.surplus)))}</b> frente a ingresos cerrados.`;
        const f2 = rec.topCategory ? `Mayor concentraci\u00f3n en <b>${esc(rec.topCategory.name)}</b> por <b>${esc(fmtRaw(rec.topCategory.spent))}</b>.` : `Salidas acumuladas por <b>${esc(fmtRaw(rec.exp))}</b>.`;
        const f3 = rec.mostOverBudget ? `Prioridad pr\u00f3ximo ciclo: corregir desv\u00edo en <b>${esc(rec.mostOverBudget.name)}</b> (+${esc(fmtRaw(rec.mostOverBudget.diff))}).` : "Prioridad pr\u00f3ximo ciclo: destinar excedente libre a bolsillos o abono a capital.";
        return `<section class="lumi-pdf-verdict-box" style="margin:12px 0;padding:13px 15px;border-radius:14px;border:1px solid var(--border-color);border-left:4px solid var(--accent);background:var(--surface-subtle);text-align:left;"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px;"><strong style="font-size:0.7813rem;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;color:var(--text-main);display:inline-flex;align-items:center;gap:6px;">${SP_SVG} Dictamen Ejecutivo \u00b7 Copiloto Lumi</strong><small style="font-size:0.6875rem;font-weight:700;color:var(--text-muted);">Periodo ${esc(mId)} \u00b7 100 % Local</small></div><div style="font-size:0.7813rem;line-height:1.48;color:var(--text-main);display:flex;flex-direction:column;gap:4px;"><div>1. ${f1}</div><div>2. ${f2}</div><div>3. ${f3}</div></div></section>`;
    };

    let _lumiVerdictCache = { sig: "", html: "" };
    if (typeof window !== "undefined") {
        window.addEventListener?.("lumen:vault-locked", () => { _lumiVerdictCache = { sig: "", html: "" }; });
    }
    const buildPdfExecutiveVerdictHtml = (mIdArg = null) => {
        if (isLock() || isPriv()) return "";
        if (typeof globalThis.isLumiPrefEnabled === "function" && !globalThis.isLumiPrefEnabled("pdfVerdict")) return "";
        const d = getFin(); if (!d) return "";
        const mFn = typeof getMonthId === "function" ? getMonthId : globalThis.getMonthId;
        const mId = mIdArg || (typeof mFn === "function" ? mFn(getVw()) : getVw().toISOString().slice(0, 7));
        const txs = Array.isArray(d.transactions) ? d.transactions : [];
        let txRoll = txs.length;
        for (let i = 0; i < txs.length; i++) {
            const t = txs[i];
            if (t) txRoll = ((txRoll * 31) + (Number(t.id) | 0) + Math.round(Number(t.amount) || 0) + (t.isDeleted ? 17 : 3)) | 0;
        }
        const budKeys = Object.keys(d.categoryBudgets || {});
        const sig = `${mId}|${txRoll}|${(d.pockets || []).length}|${budKeys.length}`;
        if (_lumiVerdictCache.sig === sig && _lumiVerdictCache.html) return _lumiVerdictCache.html;
        const html = _buildPdfExecutiveVerdictHtmlRaw(mId);
        _lumiVerdictCache = { sig, html };
        return html;
    };

    const mountPrint = () => {
        if (typeof document === "undefined" || typeof document.querySelector !== "function") return;
        document.getElementById("lumi-pdf-print-verdict")?.remove?.();
        const html = buildPdfExecutiveVerdictHtml(); if (!html) return;
        const host = document.querySelector("#monthly-recap-modal:not(.hidden) .modal-content") || document.querySelector(".print-container, #report-print-root, main") || document.body;
        if (!host) return;
        const w = document.createElement("div"); w.id = "lumi-pdf-print-verdict"; w.className = "lumi-print-only-verdict"; w.innerHTML = html;
        if (typeof host.prepend === "function") host.prepend(w);
    };
    const unmountPrint = () => { if (typeof document !== "undefined") document.getElementById("lumi-pdf-print-verdict")?.remove?.(); };

    if (typeof window !== "undefined" && typeof document !== "undefined") {
        window.addEventListener?.("beforeprint", mountPrint);
        window.addEventListener?.("afterprint", unmountPrint);
        window.addEventListener?.("lumen:vault-locked", stopSpeaking);
        const boot = () => {
            mountContextualModuleTriggers();
            if (typeof window.print === "function" && !window.print._lumiVerdictWrapped) {
                const op = window.print; window.print = function (...a) { mountPrint(); try { return op.apply(this, a); } finally { setTimeout(unmountPrint, 2500); } }; window.print._lumiVerdictWrapped = true;
            }
            if (typeof window.renderMonthlyRecapView === "function" && !window.renderMonthlyRecapView._lumiVerdictWrapped) {
                const or = window.renderMonthlyRecapView;
                window.renderMonthlyRecapView = function (...a) {
                    const out = or.apply(this, a);
                    const host = document.getElementById("monthly-recap-modal")?.querySelector?.(".sim-sheet-body, .modal-content");
                    if (host) { host.querySelector?.("#lumi-recap-inline-verdict")?.remove?.(); const h = buildPdfExecutiveVerdictHtml(); if (h) { const b = document.createElement("div"); b.id = "lumi-recap-inline-verdict"; b.innerHTML = h; host.appendChild?.(b); } }
                    return out;
                };
                window.renderMonthlyRecapView._lumiVerdictWrapped = true;
            }
        };
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(boot, 60), { once: true });
        else setTimeout(boot, 60);
    }
    Object.assign(evo, { speakLumiText, stopSpeaking, openLumiWithContext, mountContextualModuleTriggers, buildPdfExecutiveVerdictHtml });
})();

// === FASE R44: TABLERO INTERACTIVO CON GRAFICAS Y TABLAS POR CUENTA ===
(() => {
    'use strict';
    const evo = globalThis.LumiEvolution;
    if (!evo || !evo.LumiContractEngine) return;
    const SP_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>';
    const MONTHS_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    const MONTHS_SH = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

    const getFin = (o = null) => o || (typeof financeData !== "undefined" ? financeData : globalThis.financeData) || null;
    const getNow = (o = null) => (o instanceof Date && !Number.isNaN(o.getTime())) ? o : ((typeof currentDate !== "undefined" && currentDate instanceof Date) ? new Date(currentDate) : (globalThis.currentDate instanceof Date ? new Date(globalThis.currentDate) : new Date()));
    const r2 = (v) => { const fn = typeof round2 === "function" ? round2 : globalThis.round2; return typeof fn === "function" ? fn(v) : Math.round((Number(v) || 0) * 100) / 100; };
    const esc = (v) => (typeof globalThis.escapeHtml === "function" ? globalThis.escapeHtml(v) : String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c])));
    const norm = (s) => (globalThis.LumiNlpCore?.normalizeText ? globalThis.LumiNlpCore.normalizeText(s) : String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u00bf?\u00a1!.,;:()]/g, " ").replace(/\s+/g, " ").trim());
    const cleanLbl = (s) => { if (globalThis.LumiNlpCore?.cleanRawLabel) return globalThis.LumiNlpCore.cleanRawLabel(s); const fn = typeof stripLeadingEmoji === "function" ? stripLeadingEmoji : globalThis.stripLeadingEmoji; return (typeof fn === "function" ? fn(String(s || "")) : String(s || "")).trim(); };
    const getMId = (dt) => { const fn = typeof getMonthId === "function" ? getMonthId : globalThis.getMonthId; return typeof fn === "function" ? fn(dt) : dt.toISOString().slice(0, 7); };
    const getTxMId = (t) => { const fn = typeof getTxMonthId === "function" ? getTxMonthId : globalThis.getTxMonthId; return typeof fn === "function" ? fn(t) : String(t?.monthId || ""); };
    const isPriv = () => Boolean((typeof isPrivacyMode !== "undefined" && isPrivacyMode) || globalThis.isPrivacyMode || (typeof localStorage !== "undefined" && localStorage.getItem("myFinancesPrivacyMode") === "true"));
    const chartsEnabled = () => (typeof globalThis.isLumiPrefEnabled === "function" ? globalThis.isLumiPrefEnabled("charts") !== false : true);
    const fmtRaw = (v) => { if (isPriv()) return "$ ****"; const fn = typeof formatMoney === "function" ? formatMoney : globalThis.formatMoney; return typeof fn === "function" ? fn(r2(v)) : ("$ " + Math.round(r2(v)).toLocaleString("es-CO")); };
    const fmtCompactRaw = (v) => { if (isPriv()) return "$ ****"; const fn = typeof formatCompact === "function" ? formatCompact : globalThis.formatCompact; if (typeof fn === "function") return fn(r2(v)); const a = Math.abs(r2(v)); if (a >= 1000000) return "$ " + (r2(v) / 1000000).toFixed(2).replace(".", ",") + "M"; if (a >= 1000) return "$ " + Math.round(r2(v) / 1000) + "k"; return fmtRaw(v); };
    const escRx = (s) => String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    let pendingCtxAcc = { id: "", at: 0 };
    if (typeof window !== "undefined" && window.addEventListener) {
        window.addEventListener("lumen:vault-locked", () => { pendingCtxAcc = { id: "", at: 0 }; });
    }

    const parseAnyTimestamp = (val) => {
        if (val === null || val === undefined || val === "") return null;
        if (typeof val === "number" || /^\d{9,14}$/.test(String(val).trim())) {
            const n = Number(val);
            const d = new Date(n < 10000000000 ? n * 1000 : n);
            return Number.isNaN(d.getTime()) ? null : d;
        }
        const d = new Date(val);
        return Number.isNaN(d.getTime()) ? null : d;
    };

    const formatShortDateObj = (dt) => (!(dt instanceof Date) || Number.isNaN(dt.getTime())) ? "" : `${dt.getDate()} ${MONTHS_SH[dt.getMonth()].toLowerCase()}`;

    const getEffectiveTxDate = (t, refNow) => {
        const effFn = typeof getTxEffectiveDateObj === "function" ? getTxEffectiveDateObj : globalThis.getTxEffectiveDateObj;
        if (typeof effFn === "function") {
            const d = effFn(t, refNow);
            if (d instanceof Date && !Number.isNaN(d.getTime())) return d;
        }
        if (t?.dateIso && /^\d{4}-\d{2}-\d{2}$/.test(String(t.dateIso))) return new Date(`${t.dateIso}T12:00:00`);
        return parseAnyTimestamp(t?.id) || refNow;
    };

    const friendlyMonthName = (mId, refNow) => {
        const parts = String(mId || "").split("-");
        if (parts.length !== 2) return "este mes";
        const yr = parseInt(parts[0], 10), mIdx = parseInt(parts[1], 10) - 1;
        const mName = MONTHS_ES[mIdx] || "este mes";
        return (yr && refNow instanceof Date && yr !== refNow.getFullYear()) ? `${mName} ${yr}` : mName;
    };

    const cleanMovementConcept = (t) => {
        let base = cleanLbl(t?.merchant || t?.description || t?.category || "Movimiento")
            .replace(/\s*\((?:Compra\s+total|Gasto\s+compartido|Parte\s+\d+|Split|Ref\.?|1Q|2Q)[^)]*\)?.*$/i, "")
            .replace(/\s*\(\d{4}\)$/g, "").trim();
        if (base.length > 32) {
            base = base.slice(0, 31).trim();
            if (base.lastIndexOf("(") > base.lastIndexOf(")")) base = base.slice(0, base.lastIndexOf("(")).trim();
            base += "\u2026";
        }
        return base || "Movimiento";
    };

    const buildLast4MonthIds = (curMId) => {
        const [yS, mS] = String(curMId).split("-").map(Number);
        const y = yS || 2026, m = (mS || 12) - 1, list = [];
        for (let i = 3; i >= 0; i--) {
            const dt = new Date(y, m - i, 1, 12, 0, 0);
            list.push({ id: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`, shortLbl: MONTHS_SH[dt.getMonth()], fullLbl: `${MONTHS_SH[dt.getMonth()]} ${dt.getFullYear()}` });
        }
        return list;
    };

    const analyzeAccountComprehensive = (acc, d, curMId, currentBal, refNow) => {
        const accId = String(acc.id);
        const isLiab = acc.category === "credit_card" || acc.category === "debt";
        const isCxc = accId.startsWith("CxC_");
        const months4 = buildLast4MonthIds(curMId);
        const mBuckets = new Map(months4.map((m) => [m.id, { ...m, inAmt: 0, outAmt: 0, inCnt: 0, outCnt: 0 }]));
        const todayMid = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate(), 12, 0, 0).getTime();
        const dailyDelta30 = new Array(30).fill(0);
        let pendingOut = 0, pendingCount = 0, deferredActiveCount = 0, deferredRemBalance = 0;
        const catMap = new Map(), recentAll = [];

        (Array.isArray(d?.transactions) ? d.transactions : []).forEach((t) => {
            if (!t || t.isDeleted || (t.isSharedTrip && t.paidBy === "companion")) return;
            const fromMatch = String(t.account || "") === accId, toMatch = String(t.toAccount || "") === accId;
            if (!fromMatch && !toMatch) return;
            const amt = r2(t.status === "pending" ? (t.budgetedAmount || t.amount || 0) : (t.amount || 0));
            if (amt <= 0) return;
            const txM = getTxMId(t);
            if (t.status === "pending") {
                if (fromMatch && (t.type === "expense" || t.type === "transfer") && txM <= curMId) { pendingOut = r2(pendingOut + amt); pendingCount++; }
                return;
            }
            const effDt = getEffectiveTxDate(t, refNow);
            const dayMid = new Date(effDt.getFullYear(), effDt.getMonth(), effDt.getDate(), 12, 0, 0).getTime();
            const daysAgo = Math.round((todayMid - dayMid) / 86400000);
            let signedDelta = 0;
            if (!isLiab) {
                if (t.type === "income" && fromMatch) signedDelta = amt;
                else if (t.type === "expense" && fromMatch) signedDelta = -r2(amt + r2(t.surchargeAmount || 0));
                else if (t.type === "transfer") signedDelta = toMatch ? amt : -r2(amt + r2(t.extraCharges || 0));
            } else {
                if (t.type === "expense" && fromMatch) signedDelta = amt;
                else if (t.type === "income" && fromMatch) signedDelta = -amt;
                else if (t.type === "transfer") signedDelta = fromMatch ? amt : -amt;
            }
            if (daysAgo >= 0 && daysAgo < 30 && signedDelta !== 0) dailyDelta30[29 - daysAgo] = r2(dailyDelta30[29 - daysAgo] + signedDelta);
            if (t.isAdjustment && !t.isDebtRestructure) return;

            let kind = "out";
            if (!isLiab && !isCxc) kind = (t.type === "income" || (t.type === "transfer" && toMatch)) ? "in" : "out";
            else if (isLiab) kind = (t.type === "income" || (t.type === "transfer" && toMatch)) ? "in" : "out";
            else kind = ((t.type === "transfer" && fromMatch) || (t.type === "expense" && fromMatch)) ? "in" : "out";

            const catClean = t.isGmfTax ? "4\u00d71000 (GMF)" : (t.isAccountMgmtFee ? "Cuota de manejo" : (t.type === "transfer" ? (toMatch ? "Transferencia recibida" : "Transferencia enviada") : (cleanLbl(t.category || "General") || "General")));
            recentAll.push({ tx: t, amt, kind, effDt, catClean, sortKey: effDt.getTime() || Number(t.id) || 0 });

            if (isLiab && fromMatch && t.type === "expense") {
                const inst = Math.max(1, parseInt(t.installments, 10) || 1), paidI = Math.max(0, parseInt(t.paidInstallments, 10) || 0);
                if (inst > 1 && paidI < inst) { deferredActiveCount++; deferredRemBalance = r2(deferredRemBalance + r2((amt * (inst - paidI)) / inst)); }
            }
            const mb = mBuckets.get(txM);
            if (mb) { if (kind === "in") { mb.inAmt = r2(mb.inAmt + amt); mb.inCnt++; } else { mb.outAmt = r2(mb.outAmt + amt); mb.outCnt++; } }
            if (txM === curMId && kind === "out") {
                const prev = catMap.get(catClean) || { name: catClean, total: 0, count: 0, maxAmt: 0, maxDesc: "" };
                prev.total = r2(prev.total + amt); prev.count += 1;
                if (amt >= prev.maxAmt) { prev.maxAmt = amt; prev.maxDesc = cleanMovementConcept(t); }
                catMap.set(catClean, prev);
            }
        });

        const series30 = new Array(30).fill(0);
        series30[29] = r2(currentBal);
        for (let i = 29; i >= 1; i--) series30[i - 1] = r2(series30[i] - dailyDelta30[i]);
        recentAll.sort((a, b) => (b.sortKey - a.sortKey) || ((Number(b.tx.id) || 0) - (Number(a.tx.id) || 0)));
        const topCats = Array.from(catMap.values()).sort((a, b) => b.total - a.total).slice(0, 5);
        const curBucket = mBuckets.get(curMId) || { inAmt: 0, outAmt: 0, inCnt: 0, outCnt: 0 };

        let upcomingSubs = 0, upcomingSubsCnt = 0;
        const startMs = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate()).getTime();
        const recCopFn = typeof getRecurringAmountInCOP === "function" ? getRecurringAmountInCOP : globalThis.getRecurringAmountInCOP;
        (Array.isArray(d?.subscriptions) ? d.subscriptions : []).forEach((s) => {
            if (!s || s.status !== "active" || s.type === "income" || String(s.account || "") !== accId || !s.nextBillingDate) return;
            const diff = Math.round((new Date(`${s.nextBillingDate}T12:00:00`).getTime() - startMs) / 86400000);
            if (diff >= -2 && diff <= 15) { upcomingSubs = r2(upcomingSubs + (typeof recCopFn === "function" ? recCopFn(s) : r2(s.amount))); upcomingSubsCnt++; }
        });

        return {
            inMonth: curBucket.inAmt, outMonth: curBucket.outAmt, inCount: curBucket.inCnt, outCount: curBucket.outCnt,
            pendingOut, pendingCount, upcomingSubs, upcomingSubsCnt, deferredActiveCount, deferredRemBalance,
            series30, months4Data: months4.map((m) => mBuckets.get(m.id)), topCats, recent6: recentAll.slice(0, 6)
        };
    };

    // Constructores HTML compactos (total childNodes <= 275 en peor caso, muy por debajo de MAX_TOTAL_NODES = 320)
    const buildSparkline30dHtml = (series30, isLiability = false) => {
        if (!Array.isArray(series30) || series30.length < 2) return "";
        const priv = isPriv(), vals = priv ? series30.map(() => 50) : series30;
        let minV = vals[0], maxV = vals[0], minIdx = 0, maxIdx = 0;
        for (let i = 1; i < vals.length; i++) { if (vals[i] < minV) { minV = vals[i]; minIdx = i; } if (vals[i] > maxV) { maxV = vals[i]; maxIdx = i; } }
        const span = (maxV - minV) > 0.01 ? (maxV - minV) : 1;
        const W = 260, padX = 6, topY = 9, botY = 58, usableW = W - padX * 2, usableH = botY - topY;
        const toX = (i) => Math.round((padX + (i / (vals.length - 1)) * usableW) * 10) / 10;
        const toY = (v) => (priv || Math.abs(maxV - minV) <= 0.01) ? Math.round(((topY + botY) / 2) * 10) / 10 : Math.round((botY - ((v - minV) / span) * usableH) * 10) / 10;
        const pts = vals.map((v, i) => `${toX(i)},${toY(v)}`).join(" ");
        const areaPts = `${toX(0)},${botY + 4} ${pts} ${toX(vals.length - 1)},${botY + 4}`;
        const midY = Math.round(((topY + botY) / 2) * 10) / 10;
        const strokeCol = isLiability ? "var(--sem-alert)" : "var(--accent)", areaCol = isLiability ? "var(--sem-alert-soft)" : "var(--accent-soft)";
        const svgHtml = chartsEnabled()
            ? `<svg class="lumi-acc-spark-svg" width="260" height="68" viewBox="0 0 260 68" aria-hidden="true"><line x1="${padX}" y1="${midY}" x2="${W - padX}" y2="${midY}" stroke="var(--border-color)" stroke-width="1"/><polygon points="${areaPts}" fill="${areaCol}"/><polyline points="${pts}" fill="none" stroke="${strokeCol}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>${(!priv && Math.abs(maxV - minV) > 0.01) ? `<circle cx="${toX(minIdx)}" cy="${toY(minV)}" r="2.6" fill="var(--sem-danger)"/><circle cx="${toX(maxIdx)}" cy="${toY(maxV)}" r="2.6" fill="var(--sem-income)"/>` : ""}<circle cx="${toX(vals.length - 1)}" cy="${toY(vals[vals.length - 1])}" r="3.6" fill="${strokeCol}"/></svg>`
            : "";
        const sVal = series30[0], eVal = series30[series30.length - 1], rMin = Math.min(...series30), rMax = Math.max(...series30);
        const d30 = r2(eVal - sVal), dSign = d30 > 0 ? "+" : (d30 < 0 ? "-" : "");
        return `<div class="lumi-acc-box"><div class="lumi-acc-box-head"><b>${isLiability ? "Evoluci\u00f3n deuda (30d)" : "L\u00ednea de tendencia (30d)"}</b><small class="privacy-sensitive">${esc(`${dSign}${fmtCompactRaw(Math.abs(d30))} vs. 30d`)}</small></div>${svgHtml}<div class="lumi-acc-spark-foot"><span class="privacy-sensitive">${esc(`30d: ${fmtCompactRaw(sVal)}`)}</span><span class="privacy-sensitive">${esc(`Rango: ${fmtCompactRaw(rMin)} \u2013 ${fmtCompactRaw(rMax)}`)}</span><b class="privacy-sensitive">${esc(`Hoy: ${fmtCompactRaw(eVal)}`)}</b></div></div>`;
    };

    const buildInteractive4MonthsBarsHtml = (months4Data, inLabel = "Entradas", outLabel = "Salidas") => {
        const priv = isPriv(); let maxAmt = 1;
        months4Data.forEach((m) => { maxAmt = Math.max(maxAmt, m.inAmt, m.outAmt); });
        const toH = (val) => (priv ? (val > 0 ? 22 : 4) : (val <= 0 ? 3 : Math.max(5, Math.round((val / maxAmt) * 40))));
        const cols = months4Data.map((m, idx) => `<div class="lumi-mbar-col lumi-mbar-idx-${idx}${idx === months4Data.length - 1 ? " is-active" : ""}"><span class="lumi-mbar-pair"><i class="lumi-mbar-b is-in" style="height:${toH(m.inAmt)}px;"></i><i class="lumi-mbar-b is-out" style="height:${toH(m.outAmt)}px;"></i></span><small class="lumi-mbar-lbl">${esc(m.shortLbl)}</small></div>`).join("");
        const dets = months4Data.map((m, idx) => {
            const net = r2(m.inAmt - m.outAmt), sign = net >= 0 ? "+" : "-", cnt = m.inCnt + m.outCnt;
            return `<div class="lumi-mbar-detail lumi-mbar-d-${idx}${idx === months4Data.length - 1 ? " is-active" : ""}"><b class="privacy-sensitive">${esc(`${m.fullLbl} \u00b7 ${cnt} mov. \u00b7 Balance ${sign}${fmtRaw(Math.abs(net))}`)}</b><small class="privacy-sensitive">${esc(`${inLabel}: ${fmtRaw(m.inAmt)} \u00b7 ${outLabel}: ${fmtRaw(m.outAmt)}`)}</small></div>`;
        }).join("");
        return `<div class="lumi-acc-box"><div class="lumi-acc-box-head"><b>Comparativo 4 meses</b><small>Toca un mes</small></div><div class="lumi-mbar-stage">${cols}</div>${dets}</div>`;
    };

    const buildInteractiveCategoriesPaneHtml = (topCats, totalOutMonth, mName, emptyText) => {
        if (!topCats.length || totalOutMonth <= 0) return `<div class="lumi-acc-box"><small>${esc(emptyText)}</small></div>`;
        const priv = isPriv();
        const items = topCats.map((c, idx) => {
            const pct = Math.max(1, Math.min(100, Math.round((c.total / totalOutMonth) * 100))), avg = r2(c.total / Math.max(1, c.count)), open = idx === 0;
            return `<div class="lumi-cat-item${open ? " is-open" : ""}"><div class="lumi-cat-top"><b class="lumi-cat-name">${open ? "\u25be " : "\u25b8 "}${esc(c.name)}</b><span class="lumi-cat-amt privacy-sensitive">${esc(`${fmtRaw(c.total)} (${priv ? "**%" : `${pct}%`})`)}</span></div><div class="lumi-cat-bar"><i class="lumi-cat-fill" style="width:${priv ? 50 : pct}%;"></i></div><small class="lumi-cat-sub privacy-sensitive">${esc(`${c.count} mov. \u00b7 Prom. ${fmtCompactRaw(avg)} \u00b7 Mayor: ${c.maxDesc.slice(0, 18)} (${fmtCompactRaw(c.maxAmt)})`)}</small></div>`;
        }).join("");
        return `<div class="lumi-acc-box-head"><b>Principales salidas en ${esc(mName)}</b><small>Toca para desglosar</small></div><div class="lumi-cat-list">${items}</div>`;
    };

    const buildInteractiveTransactionsPaneHtml = (recent6, inWord = "Entradas", outWord = "Salidas") => {
        if (!recent6.length) return `<div class="lumi-acc-box"><small>A\u00fan no hay movimientos cerrados registrados en este producto.</small></div>`;
        const inCnt = recent6.filter((r) => r.kind === "in").length, outCnt = recent6.filter((r) => r.kind === "out").length;
        const rows = recent6.map((it) => {
            const dtStr = formatShortDateObj(it.effDt), sign = it.kind === "in" ? "+" : "-";
            return `<div class="lumi-tx-row is-${it.kind}"><div class="lumi-tx-left"><b class="lumi-tx-title">${esc(cleanMovementConcept(it.tx))}</b><small class="lumi-tx-meta">${esc(dtStr ? `${dtStr} \u00b7 ${it.catClean}` : it.catClean)}</small></div><b class="lumi-tx-amt is-${it.kind} privacy-sensitive">${esc(`${sign}${fmtRaw(it.amt)}`)}</b></div>`;
        }).join("");
        return `<div class="lumi-txf-bar"><b>\u00daltimos ${recent6.length} mov.</b><div class="lumi-txf-pills"><span class="lumi-txf-chip lumi-txf-all is-active">Todos (${recent6.length})</span><span class="lumi-txf-chip lumi-txf-in">${esc(inWord)} (${inCnt})</span><span class="lumi-txf-chip lumi-txf-out">${esc(outWord)} (${outCnt})</span></div></div><div class="lumi-tx-table">${rows}<small class="lumi-tx-empty-msg">Sin movimientos de este tipo entre los m\u00e1s recientes.</small></div>`;
    };

    const renderRecBoxHtml = (recText) => recText ? `<div class="lumi-acc-rec"><b>Sugerencia:</b> ${esc(recText)}</div>` : "";
    const attachMeta = (payload, acc) => ({ ...payload, intentId: "H-ACCOUNT-ANALYSIS", copilotMeta: { family: acc.category === "credit_card" ? "tarjetas" : (acc.category === "debt" ? "deudas" : "cuentas"), inheritableEntities: ["cuentaOCard"] }, accountEntity: { id: acc.id, name: acc.name, category: acc.category } });

    const buildAccountDeepAnalysisResponse = (acc, dataObj = null, refDate = null) => {
        const d = getFin(dataObj) || {}, now = getNow(refDate), curMId = getMId(now), mName = friendlyMonthName(curMId, now);
        const snapFn = typeof computeBalancesUpTo === "function" ? computeBalancesUpTo : globalThis.computeBalancesUpTo;
        const snap = typeof snapFn === "function" ? snapFn(curMId) : { bals: {} };
        const nm = cleanLbl(acc.name || acc.id), bal = r2(snap?.bals?.[acc.id] || 0), st = analyzeAccountComprehensive(acc, d, curMId, bal, now), priv = isPriv();

        // A. CUENTA POR COBRAR (CxC_)
        if (String(acc.id).startsWith("CxC_")) {
            const debtor = nm.replace(/^Me debe:\s*/i, "").trim() || nm;
            const outs = (d.transactions || []).filter((t) => t && !t.isDeleted && String(t.toAccount) === String(acc.id));
            let ageDays = 0, lastConcept = "gasto compartido";
            if (outs.length > 0) {
                const oldest = outs.reduce((m, c) => ((Number(c.id) || 0) < (Number(m.id) || 0) ? c : m), outs[0]);
                ageDays = Math.max(0, Math.round((now.getTime() - getEffectiveTxDate(oldest, now).getTime()) / 86400000));
                lastConcept = cleanMovementConcept(oldest);
            }
            const actions = [];
            if (bal > 100) {
                const remTxt = priv ? `Hola ${debtor}, te recuerdo nuestro pendiente por ${lastConcept}.` : `Hola ${debtor}, te comparto el recordatorio del saldo pendiente por ${fmtRaw(bal)} (${lastConcept}). \u00a1Gracias!`;
                const tok = evo.getInternalStoreTokenFn?.()?.({ draftKind: "copy_cxc_reminder", reminderText: remTxt, debtor });
                if (tok) actions.push({ cmd: "openLumiDraftTxFlow", args: [tok], label: `Copiar cobro a ${debtor.slice(0, 12)}`, icon: "check", variant: "primary" });
            }
            actions.push({ cmd: "openReceivablesModal", args: [], label: "Ver cartera CxC", icon: "layers", variant: "secondary" });
            const badgeCls = bal <= 0 ? "is-good" : (ageDays >= 30 ? "is-warn" : "is-accent");
            const paneOv = `<div class="lumi-acc-kv-table"><div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Nuevos cargos (${esc(mName)})</span><b class="lumi-acc-kv-val privacy-sensitive">${esc(`${fmtRaw(st.outMonth)} (${st.outCount})`)}</b></div><div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Abonos recibidos (${esc(mName)})</span><b class="lumi-acc-kv-val privacy-sensitive">${esc(`${fmtRaw(st.inMonth)} (${st.inCount})`)}</b></div><div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Concepto m\u00e1s antiguo</span><b class="lumi-acc-kv-val">${esc(lastConcept.slice(0, 24))}</b></div></div>`;
            const rec = bal > 0 && ageDays >= 30 ? `Supera los 30 d\u00edas (${ageDays}d); env\u00eda el recordatorio para recuperar esa liquidez este mes.` : (bal > 0 ? "Acuerda una fecha estimada de pago para integrarla a tu flujo." : "Cuenta saldada sin pendientes.");
            const html = `<div class="lumi-acc-card"><div class="lumi-acc-badges"><span class="lumi-acc-badge">Cuenta por cobrar</span><span class="lumi-acc-badge ${badgeCls}">${esc(bal <= 0 ? "Al d\u00eda" : `Antig\u00fcedad: ${ageDays} d\u00edas`)}</span></div><div class="lumi-acc-hero"><div class="lumi-acc-hero-main"><small class="lumi-acc-hero-kicker">Saldo a tu favor</small><strong class="lumi-acc-hero-val privacy-sensitive">${esc(fmtRaw(Math.max(0, bal)))}</strong></div></div><div class="lumi-acc-tabs is-3"><span class="lumi-acc-tab lumi-tab-k-overview is-active">Panorama</span><span class="lumi-acc-tab lumi-tab-k-trend">Tendencia</span><span class="lumi-acc-tab lumi-tab-k-txs">Movimientos</span></div><div class="lumi-acc-pane lumi-pane-k-overview is-active">${paneOv}</div><div class="lumi-acc-pane lumi-pane-k-trend">${buildInteractive4MonthsBarsHtml(st.months4Data, "Abonos", "Cargos")}</div><div class="lumi-acc-pane lumi-pane-k-txs">${buildInteractiveTransactionsPaneHtml(st.recent6, "Abonos", "Cargos")}</div>${renderRecBoxHtml(rec)}</div>`;
            return attachMeta({ title: `An\u00e1lisis CxC \u00b7 ${debtor}`, answer: html, actions, quickOptions: [{ label: "Todas mis cuentas por cobrar", query: "\u00bfQui\u00e9n me debe plata?" }] }, acc);
        }

        // B. TARJETA DE CREDITO
        if (acc.category === "credit_card") {
            const debtBal = Math.max(0, bal), limit = Math.max(0, r2(acc.creditLimit || 0)), avail = limit > 0 ? Math.max(0, r2(limit - debtBal)) : 0, utilPct = limit > 0 ? Math.round((debtBal / limit) * 100) : 0;
            const minFn = typeof calculateCardMinPaymentEstimate === "function" ? calculateCardMinPaymentEstimate : globalThis.calculateCardMinPaymentEstimate;
            const advFn = typeof evaluateBestCreditCardForPurchase === "function" ? evaluateBestCreditCardForPurchase : globalThis.evaluateBestCreditCardForPurchase;
            const thisAdv = (typeof advFn === "function" ? advFn(100000, 1, now)?.cards : null)?.find?.((c) => String(c.id || c.account?.id) === String(acc.id));
            const graceDays = Number(thisAdv?.graceDays || thisAdv?.daysToPay || 0), nextPayVal = r2((typeof minFn === "function" ? minFn(acc, debtBal, now)?.totalMinPayment : 0) || 0);
            const rateVal = Number(acc.rate ?? acc.debtRate ?? 0), rateUnit = (acc.rateType === "monthly" || acc.debtRateType === "MV") ? "% M.V." : "% E.A.";
            const badges = [];
            if (acc.cutoffDay || acc.paymentDay) badges.push(`<span class="lumi-acc-badge">Corte d\u00eda ${esc(String(acc.cutoffDay || "-"))} \u00b7 Pago d\u00eda ${esc(String(acc.paymentDay || "-"))}</span>`);
            if (graceDays > 0) badges.push(`<span class="lumi-acc-badge is-good">${graceDays}d al 0% hoy</span>`);
            if (rateVal > 0) badges.push(`<span class="lumi-acc-badge">${esc(String(rateVal))}${rateUnit}</span>`);
            const meterCls = utilPct >= 70 ? " is-danger" : (utilPct > 30 ? " is-warn" : "");
            const cupoBox = limit > 0 ? `<div class="lumi-acc-box"><div class="lumi-acc-box-head"><b>Uso de cupo (${priv ? "**%" : `${utilPct}%`})</b><small>Ideal \u2264 30%</small></div><div class="lumi-acc-meter-track"><i class="lumi-acc-meter-fill${meterCls}" style="width:${priv ? 35 : Math.min(100, Math.max(2, utilPct))}%;"></i></div><div class="lumi-acc-dual-legend"><span class="privacy-sensitive">${esc(`Disponible: ${fmtRaw(avail)}`)}</span><span class="privacy-sensitive">${esc(`Cupo: ${fmtCompactRaw(limit)}`)}</span></div></div>` : "";
            const kv = `<div class="lumi-acc-kv-table"><div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Pago est. pr\u00f3x. corte</span><b class="lumi-acc-kv-val privacy-sensitive">${esc(fmtRaw(nextPayVal))}</b></div><div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Compras en ${esc(mName)}</span><b class="lumi-acc-kv-val privacy-sensitive">${esc(`${fmtRaw(st.outMonth)} (${st.outCount})`)}</b></div><div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Abonos en ${esc(mName)}</span><b class="lumi-acc-kv-val privacy-sensitive">${esc(`${fmtRaw(st.inMonth)} (${st.inCount})`)}</b></div><div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Compras a cuotas activas</span><b class="lumi-acc-kv-val privacy-sensitive">${esc(st.deferredActiveCount === 0 ? "0 (todo a 1 cuota)" : `${st.deferredActiveCount} (${fmtCompactRaw(st.deferredRemBalance)})`)}</b></div></div>`;
            const rec = utilPct >= 50 ? `Uso en ${utilPct}% (ideal \u2264 30%); un abono antes del d\u00eda ${acc.cutoffDay || "de corte"} liberar\u00e1 margen.` : (st.deferredActiveCount > 0 ? `Tienes ${st.deferredActiveCount} ${st.deferredActiveCount === 1 ? "compra diferida" : "compras diferidas"} con inter\u00e9s; simula abajo un abono extra.` : "Mant\u00e9n tus compras a 1 cuota para aprovechar el 0% de inter\u00e9s.");
            const simAmt = Math.max(100000, Math.min(debtBal > 0 ? Math.round(debtBal * 0.25 / 50000) * 50000 : 300000, 1000000)) || 300000;
            const html = `<div class="lumi-acc-card"><div class="lumi-acc-badges">${badges.join("")}</div><div class="lumi-acc-hero"><div class="lumi-acc-hero-main"><small class="lumi-acc-hero-kicker">Deuda actual</small><strong class="lumi-acc-hero-val privacy-sensitive">${esc(fmtRaw(debtBal))}</strong></div><div class="lumi-acc-hero-side"><span class="lumi-acc-net-pill ${debtBal === 0 ? "is-pos" : ""}">${debtBal === 0 ? "Libre de deuda" : (limit > 0 ? `${priv ? "**%" : `${utilPct}%`} del cupo` : "Activa")}</span></div></div><div class="lumi-acc-tabs"><span class="lumi-acc-tab lumi-tab-k-overview is-active">Panorama</span><span class="lumi-acc-tab lumi-tab-k-trend">Tendencia</span><span class="lumi-acc-tab lumi-tab-k-cats">Rubros</span><span class="lumi-acc-tab lumi-tab-k-txs">Movimientos</span></div><div class="lumi-acc-pane lumi-pane-k-overview is-active">${cupoBox}${kv}</div><div class="lumi-acc-pane lumi-pane-k-trend">${buildSparkline30dHtml(st.series30, true)}${buildInteractive4MonthsBarsHtml(st.months4Data, "Abonos", "Compras")}</div><div class="lumi-acc-pane lumi-pane-k-cats">${buildInteractiveCategoriesPaneHtml(st.topCats, st.outMonth, mName, `Sin consumos en ${mName}.`)}</div><div class="lumi-acc-pane lumi-pane-k-txs">${buildInteractiveTransactionsPaneHtml(st.recent6, "Abonos", "Compras")}</div>${renderRecBoxHtml(rec)}</div>`;
            return attachMeta({ title: `An\u00e1lisis de Tarjeta \u00b7 ${nm}`, answer: html, actions: [{ cmd: "openCardAdvisorModal", args: [], label: "Mejor tarjeta hoy", icon: "card", variant: "primary" }, { cmd: "openCardsOverviewFlow", args: [], label: "Ver tarjetas", icon: "layers", variant: "secondary" }], quickOptions: [...(debtBal > 0 ? [{ label: `Simular abono de ${fmtCompactRaw(simAmt)}`, query: `\u00bfQu\u00e9 pasa si abono ${simAmt} a ${nm}?` }] : []), { label: "\u00bfCon qu\u00e9 tarjeta pago hoy?", query: "\u00bfCon qu\u00e9 tarjeta me conviene pagar hoy?" }] }, acc);
        }

        // C. PRESTAMO / CREDITO / CUPO ROTATIVO
        if (acc.category === "debt") {
            const debtBal = Math.max(0, bal), isRev = acc.debtType === "revolving";
            const liabFn = typeof getNextUnpaidLiabilityCycle === "function" ? getNextUnpaidLiabilityCycle : globalThis.getNextUnpaidLiabilityCycle;
            const nextDue = debtBal > 0 && typeof liabFn === "function" ? liabFn(acc, debtBal, now, 3) : null;
            const quotaEst = r2(nextDue?.amount || acc.monthlyQuota || 0), rateVal = Number(acc.rate ?? acc.debtRate ?? 0), rateUnit = (acc.rateType === "monthly" || acc.debtRateType === "MV") ? "% M.V." : "% E.A.";
            const mRate = rateVal > 0 ? ((acc.rateType === "monthly" || acc.debtRateType === "MV") ? (rateVal / 100) : (Math.pow(1 + rateVal / 100, 1 / 12) - 1)) : 0, estInt = r2(debtBal * mRate);
            const simAmt = Math.max(100000, Math.min(debtBal > 0 ? Math.round(debtBal * 0.15 / 50000) * 50000 : 300000, 1500000)) || 300000;
            const badges = [`<span class="lumi-acc-badge is-accent">${isRev ? "Cupo rotativo" : (acc.payrollDeduction ? "Libranza n\u00f3mina" : "Pr\u00e9stamo")}</span>`];
            if (rateVal > 0) badges.push(`<span class="lumi-acc-badge">${esc(String(rateVal))}${rateUnit}</span>`);
            if (acc.paymentDay) badges.push(`<span class="lumi-acc-badge">Pago d\u00eda ${esc(String(acc.paymentDay))}</span>`);
            const paneOv = `<div class="lumi-acc-kv-table"><div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Pr\u00f3xima cuota est.</span><b class="lumi-acc-kv-val privacy-sensitive">${esc(`${fmtRaw(quotaEst)}${nextDue?.diffDays !== undefined ? ` (en ${nextDue.diffDays}d)` : ""}`)}</b></div><div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Inter\u00e9s mensual aprox.</span><b class="lumi-acc-kv-val privacy-sensitive">${esc(rateVal > 0 ? fmtRaw(estInt) : "Configura tasa")}</b></div><div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Abonos en ${esc(mName)}</span><b class="lumi-acc-kv-val privacy-sensitive">${esc(`${fmtRaw(st.inMonth)} (${st.inCount})`)}</b></div></div>`;
            const rec = debtBal > 0 ? "Destinar excedentes a reducir plazo recorta directamente los intereses futuros (Ley 1555)." : "Obligaci\u00f3n saldada en $ 0; redirige esa cuota hacia ahorro o a otra deuda.";
            const html = `<div class="lumi-acc-card"><div class="lumi-acc-badges">${badges.join("")}</div><div class="lumi-acc-hero"><div class="lumi-acc-hero-main"><small class="lumi-acc-hero-kicker">Saldo por pagar</small><strong class="lumi-acc-hero-val privacy-sensitive">${esc(fmtRaw(debtBal))}</strong></div></div><div class="lumi-acc-tabs is-3"><span class="lumi-acc-tab lumi-tab-k-overview is-active">Panorama</span><span class="lumi-acc-tab lumi-tab-k-trend">Tendencia</span><span class="lumi-acc-tab lumi-tab-k-txs">Movimientos</span></div><div class="lumi-acc-pane lumi-pane-k-overview is-active">${paneOv}</div><div class="lumi-acc-pane lumi-pane-k-trend">${buildSparkline30dHtml(st.series30, true)}${buildInteractive4MonthsBarsHtml(st.months4Data, "Abonos", "Cargos")}</div><div class="lumi-acc-pane lumi-pane-k-txs">${buildInteractiveTransactionsPaneHtml(st.recent6, "Abonos", "Cargos")}</div>${renderRecBoxHtml(rec)}</div>`;
            return attachMeta({ title: `An\u00e1lisis de Cr\u00e9dito \u00b7 ${nm}`, answer: html, actions: [{ cmd: "openDebtPlannerFlow", args: [], label: "Plan salida deudas", icon: "trending-up", variant: "primary" }, { cmd: "openDebtsOverviewFlow", args: [], label: "Ver pr\u00e9stamos", icon: "layers", variant: "secondary" }], quickOptions: debtBal > 0 ? [{ label: `Simular abono de ${fmtCompactRaw(simAmt)}`, query: `\u00bfQu\u00e9 pasa si abono ${simAmt} a ${nm}?` }] : [] }, acc);
        }

        // D. CUENTA LIQUIDA / AHORROS / CORRIENTE / BILLETERA / EFECTIVO / FX
        let totalLiq = 0;
        (Array.isArray(d.customAccounts) ? d.customAccounts : []).forEach((a) => {
            if (a && a.category === "asset" && !String(a.id).startsWith("CxC_") && !a.excludeFromLiquidity && !a.isArchived) totalLiq = r2(totalLiq + Math.max(0, r2(snap?.bals?.[a.id] || 0)));
        });
        const liqSharePct = (totalLiq > 0 && bal > 0 && !acc.excludeFromLiquidity) ? Math.round((bal / totalLiq) * 1000) / 10 : 0;
        const accCurr = String(acc.currency || "COP").trim().toUpperCase();
        const natFn = typeof computeNativeAccountBalance === "function" ? computeNativeAccountBalance : globalThis.computeNativeAccountBalance;
        const fxFmtFn = typeof formatForeignCurrency === "function" ? formatForeignCurrency : globalThis.formatForeignCurrency;
        const natInfo = ((accCurr === "USD" || accCurr === "EUR") && typeof natFn === "function") ? natFn(acc, curMId, null) : null;

        const gmfInfoFn = typeof getGmfAccountInfo === "function" ? getGmfAccountInfo : globalThis.LumenBancaCO?.getGmfAccountInfo;
        const gmfUsedFn = typeof getMonthlyGmfUsedOutflows === "function" ? getMonthlyGmfUsedOutflows : globalThis.LumenBancaCO?.getMonthlyGmfUsedOutflows;
        const gmfMaxFn  = typeof evaluateAccountGmfMaxOutflow === "function" ? evaluateAccountGmfMaxOutflow : globalThis.LumenBancaCO?.evaluateAccountGmfMaxOutflow;
        const remProjFn = typeof calculateRemuneratedAccountProjection === "function" ? calculateRemuneratedAccountProjection : globalThis.LumenBancaCO?.calculateRemuneratedAccountProjection;
        const mgmtFn    = typeof evaluateAccountMgmtFeeCycle === "function" ? evaluateAccountMgmtFeeCycle : globalThis.LumenBancaCO?.evaluateAccountMgmtFeeCycle;

        const gmfInfo = typeof gmfInfoFn === "function" ? gmfInfoFn(acc) : null;
        const gmfUsed = (gmfInfo?.applies && typeof gmfUsedFn === "function") ? r2(gmfUsedFn(acc.id, now)) : 0;
        const gmfRemCap = (gmfInfo?.applies && gmfInfo.monthlyCapCop > 0) ? Math.max(0, r2(gmfInfo.monthlyCapCop - gmfUsed)) : 0;
        const gmfUsedPct = (gmfInfo?.applies && gmfInfo.monthlyCapCop > 0) ? Math.min(100, Math.round((gmfUsed / gmfInfo.monthlyCapCop) * 100)) : 0;
        const maxOutEval = (gmfInfo?.applies && bal > 0 && typeof gmfMaxFn === "function") ? gmfMaxFn({ accountId: acc.id, attemptedAmount: bal, type: "transfer", dateObj: now }) : null;
        const remProj = (acc.isRemunerated && typeof remProjFn === "function") ? remProjFn(acc, Math.max(0, bal)) : null;
        const mgmtSt = typeof mgmtFn === "function" ? mgmtFn(acc, curMId, snap, now) : null;

        const badges = [];
        if (gmfInfo?.label) badges.push(`<span class="lumi-acc-badge is-accent">${esc(gmfInfo.label)}</span>`);
        if (acc.isDefault) badges.push(`<span class="lumi-acc-badge">\u2605 Predeterminada</span>`);
        const recDt = parseAnyTimestamp(acc.lastReconciledAt);
        if (recDt) {
            const isSameDay = recDt.getFullYear() === now.getFullYear() && recDt.getMonth() === now.getMonth() && recDt.getDate() === now.getDate();
            badges.push(`<span class="lumi-acc-badge is-good">\u2713 ${isSameDay ? "Cuadrada hoy" : `Arqueo ${formatShortDateObj(recDt)}`}</span>`);
        } else {
            badges.push(`<span class="lumi-acc-badge is-warn">Sin arqueo a\u00fan</span>`);
        }
        if (remProj?.enabled && remProj.rateEA > 0) badges.push(`<span class="lumi-acc-badge is-good">${esc(String(remProj.rateEA))}% E.A.</span>`);

        const netMonth = r2(st.inMonth - st.outMonth), netCls = netMonth > 0 ? "is-pos" : (netMonth < 0 ? "is-neg" : ""), netSign = netMonth > 0 ? "+" : (netMonth < 0 ? "-" : "");
        const shareTxt = (natInfo && typeof fxFmtFn === "function") ? fxFmtFn(natInfo.nativeBalance, accCurr) : (acc.excludeFromLiquidity ? "Reserva aislada" : (totalLiq > 0 ? `${priv ? "**%" : `${String(liqSharePct).replace(".", ",")}%`} de tu liquidez` : "Liquidez activa"));

        const sumFlow = st.inMonth + st.outMonth, inW = priv ? 50 : (sumFlow > 0 ? Math.max(6, Math.min(94, Math.round((st.inMonth / sumFlow) * 100))) : 50);
        const flowBox = `<div class="lumi-acc-box"><div class="lumi-acc-box-head"><b>Flujo de ${esc(mName)}</b><small>${st.inCount + st.outCount} mov. cerrados</small></div><div class="lumi-acc-dual-bar"><i class="lumi-acc-seg-in" style="width:${inW}%;"></i><i class="lumi-acc-seg-out" style="width:${100 - inW}%;"></i></div><div class="lumi-acc-dual-legend"><span class="lumi-acc-leg-in privacy-sensitive">${esc(`Entradas: ${fmtRaw(st.inMonth)} (${st.inCount})`)}</span><span class="lumi-acc-leg-out privacy-sensitive">${esc(`Salidas: ${fmtRaw(st.outMonth)} (${st.outCount})`)}</span></div></div>`;

        let gmfBox = "";
        if (gmfInfo?.applies && gmfInfo.monthlyCapCop > 0) {
            const gmfMeterCls = gmfUsedPct >= 90 ? " is-danger" : (gmfUsedPct >= 75 ? " is-warn" : "");
            gmfBox = `<div class="lumi-acc-box"><div class="lumi-acc-box-head"><b>Escudo 4\u00d71000 (${gmfInfo.capUvt} UVT)</b><small>${priv ? "**%" : `${gmfUsedPct}%`} usado</small></div><div class="lumi-acc-meter-track"><i class="lumi-acc-meter-fill${gmfMeterCls}" style="width:${priv ? 30 : Math.max(2, gmfUsedPct)}%;"></i></div><div class="lumi-acc-dual-legend"><span class="privacy-sensitive">${esc(`Libre: ${fmtRaw(gmfRemCap)}`)}</span><span class="privacy-sensitive">${esc(`Usado: ${fmtCompactRaw(gmfUsed)}`)}</span></div></div>`;
        }

        const extraRows = [];
        if (gmfInfo?.applies && gmfInfo.monthlyCapCop === 0 && bal > 0 && maxOutEval?.ok && maxOutEval.maxPlan) extraRows.push(`<div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Retiro m\u00e1x. hoy (con 4\u00d71000)</span><b class="lumi-acc-kv-val privacy-sensitive">${esc(`${fmtRaw(maxOutEval.maxPlan.integerAmount)} (GMF ${fmtCompactRaw(maxOutEval.maxPlan.gmfIntegerBankRounded)})`)}</b></div>`);
        if (st.topCats[0]) extraRows.push(`<div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Mayor destino en ${esc(mName)}</span><b class="lumi-acc-kv-val">${esc(`${st.topCats[0].name} (${priv ? "**%" : `${st.outMonth > 0 ? Math.round((st.topCats[0].total / st.outMonth) * 100) : 0}%`})`)}</b></div>`);
        if (remProj?.enabled && remProj.rateEA > 0) extraRows.push(`<div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Rendimiento neto (${remProj.rateEA}% E.A.)</span><b class="lumi-acc-kv-val privacy-sensitive">${esc(`+${fmtRaw(remProj.monthlyNet)} / mes`)}</b></div>`);
        const upcomingLoad = r2(st.pendingOut + st.upcomingSubs);
        if (upcomingLoad > 0) extraRows.push(`<div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Cobros pr\u00f3ximos (15d)</span><b class="lumi-acc-kv-val privacy-sensitive">${esc(`${fmtRaw(upcomingLoad)} (${st.pendingCount + st.upcomingSubsCnt})`)}</b></div>`);
        if (mgmtSt?.enabled) extraRows.push(`<div class="lumi-acc-kv-row"><span class="lumi-acc-kv-lbl">Cuota de manejo</span><b class="lumi-acc-kv-val">${esc(mgmtSt.waived ? (mgmtSt.waiverLabel || "Exonerada") : (mgmtSt.status === "pending" ? `${fmtRaw(mgmtSt.amount)} (d\u00eda ${mgmtSt.day})` : "Cobrada"))}</b></div>`);

        const kvBlock = extraRows.length ? `<div class="lumi-acc-kv-table">${extraRows.slice(0, 4).join("")}</div>` : "";
        const paneOverview = flowBox + gmfBox + kvBlock;
        const paneTrend = buildSparkline30dHtml(st.series30, false) + buildInteractive4MonthsBarsHtml(st.months4Data, "Entradas", "Salidas");
        const paneCats = buildInteractiveCategoriesPaneHtml(st.topCats, st.outMonth, mName, `A\u00fan no registras salidas desde ${nm} en ${mName}.`);
        const paneTxs = buildInteractiveTransactionsPaneHtml(st.recent6, "Entradas", "Salidas");

        let rec = "Cuenta conciliada y con margen saludable para tus operaciones del mes.";
        if (upcomingLoad > bal && upcomingLoad > 0) rec = `Tienes cobros pr\u00f3ximos vinculados por ${fmtRaw(upcomingLoad)}, superando el disponible actual por ${fmtRaw(upcomingLoad - Math.max(0, bal))}; fondea la diferencia antes del vencimiento.`;
        else if (gmfInfo?.applies && gmfInfo.monthlyCapCop > 0 && bal > gmfRemCap && bal > 0) rec = `Tu saldo supera el cupo exento restante (${fmtRaw(gmfRemCap)}); eso es lo m\u00e1ximo que puedes mover este mes sin pagar 4\u00d71000.`;
        else if (gmfInfo?.applies && gmfInfo.monthlyCapCop === 0 && st.outMonth >= 500000) rec = "Esta cuenta grava 4\u00d71000 desde el primer peso; prioriza pagos a terceros desde tu cuenta exenta de 350 UVT.";
        else if (!acc.isRemunerated && bal >= 2500000 && acc.id !== "Efectivo" && accCurr === "COP") rec = `Concentras ${priv ? "gran parte" : `${String(liqSharePct).replace(".", ",")}%`} de tu liquidez aqu\u00ed sin tasa % E.A. activa; si el banco te renta, act\u00edvala en la cuenta o mueve el excedente a un bolsillo remunerado.`;
        else if (!recDt && bal > 0) rec = `Verifica este saldo en tu app bancaria y pulsa \u00abCuadra hoy\u00bb en el detalle de ${nm} para dejar certificado tu arqueo.`;
        else if (gmfInfo?.applies && gmfInfo.monthlyCapCop > 0 && bal > 0) rec = `Todo tu saldo disponible cabe dentro de tu tope restante libre de 4\u00d71000 (${fmtRaw(gmfRemCap)}) para el resto de ${mName}.`;

        const html = `<div class="lumi-acc-card"><div class="lumi-acc-badges">${badges.slice(0, 4).join("")}</div><div class="lumi-acc-hero"><div class="lumi-acc-hero-main"><small class="lumi-acc-hero-kicker">Saldo disponible hoy</small><strong class="lumi-acc-hero-val privacy-sensitive">${esc(fmtRaw(bal))}</strong></div><div class="lumi-acc-hero-side"><span class="lumi-acc-net-pill ${netCls} privacy-sensitive">${esc(`${netSign}${fmtCompactRaw(Math.abs(netMonth))} en ${mName}`)}</span><small class="lumi-acc-share-lbl">${esc(shareTxt)}</small></div></div><div class="lumi-acc-tabs"><span class="lumi-acc-tab lumi-tab-k-overview is-active">Panorama</span><span class="lumi-acc-tab lumi-tab-k-trend">Tendencia</span><span class="lumi-acc-tab lumi-tab-k-cats">Destinos</span><span class="lumi-acc-tab lumi-tab-k-txs">Movimientos</span></div><div class="lumi-acc-pane lumi-pane-k-overview is-active">${paneOverview}</div><div class="lumi-acc-pane lumi-pane-k-trend">${paneTrend}</div><div class="lumi-acc-pane lumi-pane-k-cats">${paneCats}</div><div class="lumi-acc-pane lumi-pane-k-txs">${paneTxs}</div>${renderRecBoxHtml(rec)}</div>`;

        return attachMeta({
            title: `An\u00e1lisis de Cuenta \u00b7 ${nm}`,
            answer: html,
            actions: [
                { cmd: "openQuickTxFlow", args: ["expense"], label: "Registrar movimiento (+)", icon: "plus", variant: "primary" },
                ...(gmfInfo?.applies ? [{ cmd: "openGmfCalculatorFlow", args: [], label: "Calculadora 4\u00d71000", icon: "calculator", variant: "secondary" }] : [])
            ],
            quickOptions: [
                { label: "Ver mi Libre Seguro Hoy", query: "\u00bfCu\u00e1nto es mi Libre Seguro Hoy?" },
                { label: "Distribuir quincena", query: "Distribuir quincena" }
            ]
        }, acc);
    };

    const handleAccountCardInteraction = (ev) => {
        const t = ev.target;
        if (!t || typeof t.closest !== "function") return;
        const card = t.closest(".lumi-acc-card");
        if (!card) return;

        const tabEl = t.closest(".lumi-acc-tab");
        if (tabEl && card.contains(tabEl)) {
            ev.preventDefault(); ev.stopPropagation();
            const m = (tabEl.className || "").match(/lumi-tab-k-([a-z0-9]+)/);
            if (!m) return;
            card.querySelectorAll(".lumi-acc-tab").forEach((el) => el.classList.toggle("is-active", el === tabEl));
            card.querySelectorAll(".lumi-acc-pane").forEach((el) => el.classList.toggle("is-active", el.classList.contains(`lumi-pane-k-${m[1]}`)));
            return;
        }
        const colEl = t.closest(".lumi-mbar-col");
        if (colEl && card.contains(colEl)) {
            ev.preventDefault(); ev.stopPropagation();
            const m = (colEl.className || "").match(/lumi-mbar-idx-(\d+)/);
            if (!m) return;
            const box = colEl.closest(".lumi-acc-box") || card;
            box.querySelectorAll(".lumi-mbar-col").forEach((el) => el.classList.toggle("is-active", el === colEl));
            box.querySelectorAll(".lumi-mbar-detail").forEach((el) => el.classList.toggle("is-active", el.classList.contains(`lumi-mbar-d-${m[1]}`)));
            return;
        }
        const catEl = t.closest(".lumi-cat-item");
        if (catEl && card.contains(catEl)) {
            ev.preventDefault(); ev.stopPropagation();
            const nowOpen = catEl.classList.toggle("is-open");
            const nmEl = catEl.querySelector(".lumi-cat-name");
            if (nmEl) nmEl.textContent = (nowOpen ? "\u25be " : "\u25b8 ") + String(nmEl.textContent || "").replace(/^[\u25be\u25b8]\s*/, "");
            return;
        }
        const fChip = t.closest(".lumi-txf-chip");
        if (fChip && card.contains(fChip)) {
            ev.preventDefault(); ev.stopPropagation();
            const pane = fChip.closest(".lumi-acc-pane") || card, table = pane.querySelector(".lumi-tx-table");
            if (!table) return;
            pane.querySelectorAll(".lumi-txf-chip").forEach((b) => b.classList.toggle("is-active", b === fChip));
            const isIn = fChip.classList.contains("lumi-txf-in"), isOut = fChip.classList.contains("lumi-txf-out");
            table.classList.toggle("filter-in", isIn); table.classList.toggle("filter-out", isOut);
            const vis = Array.from(table.querySelectorAll(".lumi-tx-row")).filter((r) => (isIn ? r.classList.contains("is-in") : (isOut ? r.classList.contains("is-out") : true)));
            table.querySelector(".lumi-tx-empty-msg")?.classList.toggle("is-shown", vis.length === 0);
        }
    };

    if (typeof document !== "undefined" && !document._lumiAccInteractiveBound) {
        document._lumiAccInteractiveBound = true;
        document.addEventListener("click", handleAccountCardInteraction, true);
    }

    const matchTargetAccountForAnalysis = (rawQ, dataObj) => {
        const d = getFin(dataObj);
        const accs = Array.isArray(d?.customAccounts) ? d.customAccounts.filter((a) => a && a.id && a.id !== "__PAYROLL_DEDUCTION__" && !a.isVirtualPayroll) : [];
        if (!accs.length) return null;
        if (pendingCtxAcc.id && (Date.now() - pendingCtxAcc.at) < 6000) {
            const hitCtx = accs.find((a) => String(a.id) === String(pendingCtxAcc.id));
            pendingCtxAcc = { id: "", at: 0 };
            if (hitCtx && /^analiza\s+mi\s+(?:cuenta|tarjeta|cr[e\u00e9]dito|cobro)\b/i.test(String(rawQ || "").trim())) return hitCtx;
        }
        const expanded = globalThis.LumiNlpCore?.expandUserAliases ? (globalThis.LumiNlpCore.expandUserAliases(rawQ, d)?.expandedText || rawQ) : rawQ;
        const q = norm(expanded);
        if (!q || q.length < 6) return null;
        const wantsCard = /\btarjeta\b/.test(q), wantsDebt = /\b(?:credito|prestamo|libranza|cupo\s+rotativo)\b/.test(q), wantsCxc = /\b(?:por\s+cobrar|cxc)\b/.test(q);
        const candidates = accs.map((acc) => {
            const clean = cleanLbl(acc.name || acc.id), nFull = norm(clean), nShort = norm(clean.replace(/^Me debe:\s*/i, "").trim());
            return { acc, nFull, nShort, len: Math.max(nFull.length, nShort.length) };
        }).filter((c) => c.len >= 2).sort((a, b) => b.len - a.len);
        const hits = [];
        for (const c of candidates) {
            const rxFull = c.nFull ? new RegExp(`(?:^|\\s)${escRx(c.nFull)}(?:\\s|$)`) : null;
            const rxShort = (c.nShort && c.nShort !== c.nFull && c.nShort.length >= 3) ? new RegExp(`(?:^|\\s)${escRx(c.nShort)}(?:\\s|$)`) : null;
            if ((rxFull && rxFull.test(q)) || (rxShort && rxShort.test(q))) hits.push(c);
        }
        if (!hits.length) return null;
        const topGroup = hits.filter((h) => h.len === hits[0].len);
        let chosen = hits[0];
        if (topGroup.length > 1) {
            if (wantsCard) chosen = topGroup.find((h) => h.acc.category === "credit_card") || chosen;
            else if (wantsDebt) chosen = topGroup.find((h) => h.acc.category === "debt") || chosen;
            else if (wantsCxc) chosen = topGroup.find((h) => String(h.acc.id).startsWith("CxC_")) || chosen;
            else chosen = topGroup.find((h) => h.acc.category === "asset" && !String(h.acc.id).startsWith("CxC_")) || chosen;
        }
        if (hits.some((h) => h.acc.id !== chosen.acc.id && !chosen.nFull.includes(h.nFull))) return null;
        const qRest = q.replace(new RegExp(escRx(chosen.nFull), "g"), " ").replace(/\s+/g, " ").trim();
        if (/\b(?:registra|registrame|registrar|anota|apunta|agrega|ingresa|pague|compre|transfiere|pasa|mueve|traslada|rebalancea|divide|borra|elimina|edita|modifica|crea|abre|programa|simula|abono|abonar|difiero|diferir|cuotas|vs|versus|conviene\s+mas|primero)\b/.test(qRest)) return null;
        if (/\d{4,}|\b\d+\s*(?:mil|k|millon|millones|usd|eur|dolares|euros)\b/.test(qRest)) return null;
        const okIntent = /\b(?:analiza|analizar|diagnostico|radiografia|estado\s+de|resumen\s+de|como\s+(?:va|esta|anda)|saldo|disponible|cuanto\s+tengo|cuanta\s+plata\s+tengo|movimientos|historial|transacciones|actividad|ultimos\s+movimientos|movimientos\s+recientes)\b/.test(qRest);
        return okIntent ? chosen.acc : null;
    };

    const prevResolveEvo = evo.tryResolveEvolutionQuery;
    evo.tryResolveEvolutionQuery = (rawQ, dataObj, refNow) => {
        const prevOut = typeof prevResolveEvo === "function" ? prevResolveEvo(rawQ, dataObj, refNow) : null;
        if (prevOut) return prevOut;
        const targetAcc = matchTargetAccountForAnalysis(rawQ, dataObj);
        return targetAcc ? buildAccountDeepAnalysisResponse(targetAcc, dataObj, refNow) : null;
    };

    const resolveActiveAccountObj = () => {
        const ctxId = (typeof document !== "undefined" ? document.getElementById("reconcile-account-id")?.value : "") || globalThis._lumenCurrentDetailCtx?.accountId || "";
        return ctxId ? ((getFin()?.customAccounts || []).find((a) => String(a?.id) === String(ctxId)) || null) : null;
    };
    const getAccountBtnMeta = (acc) => {
        if (!acc) return { label: "Analizar cuenta con Lumi", query: "\u00bfCu\u00e1l es mi siguiente mejor acci\u00f3n hoy?" };
        const nm = cleanLbl(acc.name || acc.id);
        if (acc.category === "credit_card") return { label: "Analizar tarjeta con Lumi", query: `Analiza mi tarjeta ${nm}` };
        if (acc.category === "debt") return { label: "Analizar cr\u00e9dito con Lumi", query: `Analiza mi cr\u00e9dito ${nm}` };
        if (String(acc.id).startsWith("CxC_")) return { label: "Analizar cobro con Lumi", query: `Analiza mi cuenta por cobrar ${nm}` };
        return { label: "Analizar cuenta con Lumi", query: `Analiza mi cuenta ${nm}` };
    };
    const syncAccountDetailTriggerUI = (accOverride = null) => {
        if (typeof document === "undefined") return;
        const btn = document.getElementById("lumi-ctx-btn-acc-detail"); if (!btn) return;
        const acc = accOverride || resolveActiveAccountObj(), meta = getAccountBtnMeta(acc);
        const span = btn.querySelector("span"); if (span) span.textContent = meta.label;
        if (acc?.id) btn.setAttribute("data-acc-id", String(acc.id));
    };

    const mountAlignedContextualTriggers = () => {
        if (typeof document === "undefined" || typeof document.querySelector !== "function") return;
        const accHost = document.querySelector("#account-detail-view");
        if (accHost) {
            const existingAccBtn = document.getElementById("lumi-ctx-btn-acc-detail");
            const anchor = accHost.querySelector("#detail-account-rename-box") || accHost.querySelector(".detail-acc-head-row");
            const targetParent = anchor?.parentNode || accHost.querySelector(".sim-sheet-body") || accHost;
            if (existingAccBtn && existingAccBtn.parentElement?.parentNode !== targetParent) existingAccBtn.closest(".lumi-ctx-trigger-row")?.remove();
            if (!document.getElementById("lumi-ctx-btn-acc-detail") && targetParent) {
                const w = document.createElement("div"); w.className = "lumi-ctx-trigger-row is-account-detail";
                const b = document.createElement("button"); b.type = "button"; b.id = "lumi-ctx-btn-acc-detail"; b.className = "lumi-ctx-trigger-btn";
                b.innerHTML = `${SP_SVG}<span>Analizar cuenta con Lumi</span>`;
                b.addEventListener("click", (ev) => {
                    ev.preventDefault(); ev.stopPropagation();
                    const acc = resolveActiveAccountObj();
                    if (acc?.id) pendingCtxAcc = { id: String(acc.id), at: Date.now() };
                    evo.openLumiWithContext(getAccountBtnMeta(acc).query);
                });
                w.appendChild(b);
                if (anchor && anchor.parentNode === targetParent) targetParent.insertBefore(w, anchor.nextSibling);
                else if (typeof targetParent.prepend === "function") targetParent.prepend(w);
            }
            syncAccountDetailTriggerUI();
        }
        [
            { modalSel: "#health-modal", id: "lumi-ctx-btn-health", q: "\u00bfCu\u00e1l es mi siguiente mejor acci\u00f3n hoy?", lbl: "Profundizar con Lumi", heroSlot: "#health-hero-lumi-slot", shortLbl: "Lumi" },
            { modalSel: "#debt-planner-modal", id: "lumi-ctx-btn-debt-plan", q: "\u00bfCu\u00e1l es mi plan de salida de deudas?", lbl: "Consultar estrategia a Lumi" },
            { modalSel: "#profile-tax-params-view", id: "lumi-ctx-btn-tax", q: "\u00bfDebo declarar renta este a\u00f1o?", lbl: "Auditar Renta y 4\u00d71000 con Lumi" }
        ].forEach((cfg) => {
            const rootEl = document.querySelector(cfg.modalSel); if (!rootEl) return;
            if (cfg.heroSlot) {
                const slot = rootEl.querySelector(cfg.heroSlot);
                if (slot) {
                    const oldBtn = document.getElementById(cfg.id);
                    if (oldBtn && oldBtn.parentNode === slot) return;
                    if (oldBtn) {
                        const rowWrap = oldBtn.closest(".lumi-ctx-trigger-row");
                        if (rowWrap) rowWrap.remove();
                        else oldBtn.remove();
                    }
                    const b = document.createElement("button");
                    b.type = "button"; b.id = cfg.id;
                    b.className = "lumi-ctx-trigger-btn health-hero-lumi-pill";
                    b.title = cfg.lbl;
                    b.innerHTML = `${SP_SVG}<span>${esc(cfg.shortLbl || "Lumi")}</span>`;
                    b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); evo.openLumiWithContext(cfg.q); });
                    slot.innerHTML = "";
                    slot.appendChild(b);
                    return;
                }
            }
            const bodyEl = rootEl.matches?.(".profile-body, .sim-sheet-body") ? rootEl : (rootEl.querySelector?.(".sim-sheet-body, .profile-body, .modal-content") || rootEl);
            const oldBtn = document.getElementById(cfg.id);
            if (oldBtn && oldBtn.parentElement?.parentNode !== bodyEl) {
                const rowWrap = oldBtn.closest(".lumi-ctx-trigger-row");
                if (rowWrap) rowWrap.remove();
                else oldBtn.remove();
            }
            if (document.getElementById(cfg.id)) return;
            const w = document.createElement("div"); w.className = "lumi-ctx-trigger-row";
            const b = document.createElement("button"); b.type = "button"; b.id = cfg.id; b.className = "lumi-ctx-trigger-btn";
            b.innerHTML = `${SP_SVG}<span>${esc(cfg.lbl)}</span>`;
            b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); evo.openLumiWithContext(cfg.q); });
            w.appendChild(b);
            const hero = Array.from(bodyEl.children || []).find((ch) => ch.classList?.contains("lumen-hero-card"));
            if (hero && hero.parentNode === bodyEl) bodyEl.insertBefore(w, hero.nextSibling);
            else if (typeof bodyEl.prepend === "function") bodyEl.prepend(w);
        });
    };

    const bindOpenAccountDetailHook = () => {
        if (typeof globalThis.openAccountDetail === "function" && !globalThis.openAccountDetail._lumiR44Wrapped) {
            const orig = globalThis.openAccountDetail;
            const wrapped = function (accountId, ...rest) {
                const out = orig.apply(this, [accountId, ...rest]);
                mountAlignedContextualTriggers();
                syncAccountDetailTriggerUI((getFin()?.customAccounts || []).find((a) => String(a?.id) === String(accountId)) || null);
                return out;
            };
            wrapped._lumiR44Wrapped = true;
            globalThis.openAccountDetail = wrapped;
        }
    };

    evo.mountContextualModuleTriggers = mountAlignedContextualTriggers;
    evo.buildAccountDeepAnalysisResponse = buildAccountDeepAnalysisResponse;
    evo.syncAccountDetailTriggerUI = syncAccountDetailTriggerUI;
    evo._handleAccountCardInteraction = handleAccountCardInteraction;

    if (typeof document !== "undefined") {
        const run = () => setTimeout(() => { mountAlignedContextualTriggers(); bindOpenAccountDetailHook(); }, 70);
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run, { once: true });
        else run();
    }
})();
