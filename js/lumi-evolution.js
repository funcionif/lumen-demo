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
        if (c.recommendation) p.push(`<div style="margin-top:10px;padding:8px 11px;border-radius:10px;background:var(--accent-soft);border-left:3px solid var(--accent);font-size:0.7813rem;"><b>Prioridad sugerida:</b> ${esc(c.recommendation)}</div>`);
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
        const clean = String(bodyHtml || "").replace(/<svg[\s\S]*?<\/svg>/gi, " ").replace(/<br\s*\/?>|<\/div>|<\/p>|<\/li>/gi, ". ").replace(/<[^>]+>/g, " ").replace(/\u2022|\u00b7|\u2192|\u2197/g, ", ").replace(/\s+/g, " ").trim().slice(0, 460);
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
            { sel: "#health-modal .modal-content", id: "lumi-ctx-btn-health", q: "\u00bfCu\u00e1l es mi siguiente mejor acci\u00f3n hoy?", lbl: "Profundizar con Lumi" },
            { sel: "#debt-planner-modal .modal-content", id: "lumi-ctx-btn-debt-plan", q: "\u00bfCu\u00e1l es mi plan de salida de deudas?", lbl: "Consultar estrategia a Lumi" },
            { sel: "#profile-tax-params-view", id: "lumi-ctx-btn-tax", q: "\u00bfDebo declarar renta seg\u00fan mis topes UVT?", lbl: "Auditar Renta y 4\u00d71000 con Lumi" }
        ].forEach((c) => {
            if (document.getElementById(c.id)) return;
            const host = document.querySelector(c.sel); if (!host) return;
            const w = document.createElement("div"); w.className = "lumi-ctx-trigger-row"; w.style.cssText = "display:flex;justify-content:flex-end;margin:6px 0 8px;";
            const b = document.createElement("button"); b.type = "button"; b.id = c.id; b.className = "lumi-ctx-trigger-btn"; b.innerHTML = `${SP_SVG}<span>${esc(c.lbl)}</span>`;
            b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); openLumiWithContext(typeof c.dyn === "function" ? c.dyn() : c.q); });
            w.appendChild(b);
            const hd = host.querySelector?.(".sim-sheet-head, .modal-header, .lumen-hero-card");
            if (hd?.nextSibling && hd.parentNode?.insertBefore) hd.parentNode.insertBefore(w, hd.nextSibling);
            else if (typeof host.prepend === "function") host.prepend(w);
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
