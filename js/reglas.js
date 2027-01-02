// ============================================================
// JS/REGLAS.JS — MOTOR PURO DE REGLAS DE CLASIFICACIÓN LOCAL
// Propósito único: definir, sanear, ordenar y evaluar reglas
// deterministas de clasificación (100% local, cero DOM).
// ============================================================
(() => {
    'use strict';

    const MAX_RULES = 200;
    const VALID_TYPES = new Set(['expense', 'income', 'any']);
    const VALID_FIELDS = new Set(['any', 'merchant', 'description', 'raw']);
    const VALID_OPERATORS = new Set(['contains', 'starts_with', 'equals']);

    const isLocked = () => Boolean(globalThis.LumenSecurity?.isVaultLocked?.());

    const cleanPlainText = (raw, maxLen = 80) => String(raw ?? '')
        .replace(/[<>]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLen);

    const normalizeRuleText = (raw) => cleanPlainText(raw, 240)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    const sanitizeTagToken = (raw) => cleanPlainText(raw, 32)
        .replace(/^#+/, '')
        .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_-]/g, '');

    const sanitizeRuleObject = (raw, fallbackIdx = 0) => {
        if (!raw || typeof raw !== 'object') return null;
        const pattern = cleanPlainText(raw.pattern, 80);
        if (pattern.length < 2) return null;

        const category = cleanPlainText(raw.category, 64);
        const subcategory = cleanPlainText(raw.subcategory, 64) || (category ? 'General' : '');
        const accountId = cleanPlainText(raw.accountId, 80);
        const tag = sanitizeTagToken(raw.tag || '');

        if (!category && !accountId && !tag) return null;

        const txType = VALID_TYPES.has(raw.txType) ? raw.txType : 'expense';
        const field = VALID_FIELDS.has(raw.field) ? raw.field : 'any';
        const operator = VALID_OPERATORS.has(raw.operator) ? raw.operator : 'contains';
        const rawId = cleanPlainText(raw.id, 48).replace(/[^a-zA-Z0-9_-]/g, '');
        const nowTs = Date.now();

        return {
            id: rawId || `rule_${nowTs}_${fallbackIdx}`,
            enabled: raw.enabled !== false,
            txType,
            field,
            operator,
            pattern,
            category,
            subcategory,
            accountId,
            tag,
            createdAt: Number(raw.createdAt) || nowTs,
            updatedAt: Number(raw.updatedAt) || nowTs
        };
    };

    const resolveDataObj = (dataObj) => dataObj || (typeof financeData !== 'undefined' ? financeData : null);

    const ensureRulesList = (dataObj = null) => {
        const data = resolveDataObj(dataObj);
        if (!data || typeof data !== 'object') return [];
        if (!Array.isArray(data.classificationRules)) {
            data.classificationRules = [];
        }
        return data.classificationRules;
    };

    const persistData = (dataObj = null) => {
        const data = resolveDataObj(dataObj);
        if (!data || isLocked() || data.isDemoMode) return false;
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('myFinances', JSON.stringify(data));
                return true;
            }
        } catch (_) {}
        return false;
    };

    const getRulesList = (dataObj = null) => {
        if (isLocked()) return [];
        const raw = ensureRulesList(dataObj);
        return raw.map((r, i) => sanitizeRuleObject(r, i)).filter(Boolean);
    };

    const matchesCondition = (haystackNorm, needleNorm, operator) => {
        if (!haystackNorm || !needleNorm) return false;
        if (operator === 'equals') return haystackNorm === needleNorm;
        if (operator === 'starts_with') return haystackNorm.startsWith(needleNorm);
        return haystackNorm.includes(needleNorm);
    };

    const resolveFieldCandidates = (ruleField, input) => {
        const m = normalizeRuleText(input.merchant || '');
        const d = normalizeRuleText(input.description || '');
        const r = normalizeRuleText(input.rawText || '');
        if (ruleField === 'merchant') return [m].filter(Boolean);
        if (ruleField === 'description') return [d].filter(Boolean);
        if (ruleField === 'raw') return [r, d, m].filter(Boolean);
        return [m, d, r].filter(Boolean);
    };

    const formatRuleReason = (rule) => {
        const targetParts = [];
        if (rule.category) {
            targetParts.push(rule.subcategory && rule.subcategory !== 'General'
                ? `${rule.category} › ${rule.subcategory}`
                : rule.category);
        }
        if (rule.accountId) targetParts.push(rule.accountId);
        if (rule.tag) targetParts.push(`#${rule.tag}`);
        return `Regla "${rule.pattern}" → ${targetParts.join(' · ')}`;
    };

    const evaluateRulesForDraft = (input = {}, dataObj = null) => {
        if (isLocked()) return { matched: false, rule: null, category: '', subcategory: '', accountId: '', tag: '', reason: '' };
        const rules = getRulesList(dataObj);
        if (rules.length === 0) {
            return { matched: false, rule: null, category: '', subcategory: '', accountId: '', tag: '', reason: '' };
        }

        const draftType = VALID_TYPES.has(input.type) ? input.type : 'expense';
        for (let i = 0; i < rules.length; i++) {
            const rule = rules[i];
            if (!rule.enabled) continue;
            if (rule.txType !== 'any' && draftType !== 'any' && rule.txType !== draftType) continue;

            const needle = normalizeRuleText(rule.pattern);
            if (needle.length < 2) continue;

            const candidates = resolveFieldCandidates(rule.field, input);
            const hit = candidates.some((cand) => matchesCondition(cand, needle, rule.operator));
            if (hit) {
                return {
                    matched: true,
                    rule,
                    ruleId: rule.id,
                    category: rule.category || '',
                    subcategory: rule.subcategory || '',
                    accountId: rule.accountId || '',
                    tag: rule.tag || '',
                    reason: formatRuleReason(rule)
                };
            }
        }
        return { matched: false, rule: null, category: '', subcategory: '', accountId: '', tag: '', reason: '' };
    };

    const upsertRule = (rawRule, dataObj = null) => {
        if (isLocked()) return { ok: false, reason: 'La bóveda está bloqueada.' };
        const clean = sanitizeRuleObject(rawRule);
        if (!clean) {
            return { ok: false, reason: 'Define un texto clave (mín. 2 letras) y al menos una acción (categoría, cuenta o etiqueta).' };
        }
        const list = ensureRulesList(dataObj);
        const existingIdx = list.findIndex((r) => r && String(r.id) === String(clean.id));
        if (existingIdx >= 0) {
            clean.createdAt = Number(list[existingIdx].createdAt) || clean.createdAt;
            clean.updatedAt = Date.now();
            list[existingIdx] = clean;
        } else {
            if (list.length >= MAX_RULES) {
                return { ok: false, reason: `Alcanzaste el límite seguro de ${MAX_RULES} reglas.` };
            }
            list.push(clean);
        }
        persistData(dataObj);
        return { ok: true, rule: clean, count: list.length };
    };

    const deleteRule = (ruleId, dataObj = null) => {
        if (isLocked()) return { ok: false };
        const list = ensureRulesList(dataObj);
        const idx = list.findIndex((r) => r && String(r.id) === String(ruleId));
        if (idx < 0) return { ok: false };
        list.splice(idx, 1);
        persistData(dataObj);
        return { ok: true, count: list.length };
    };

    const toggleRule = (ruleId, forceEnabled = null, dataObj = null) => {
        if (isLocked()) return { ok: false };
        const list = ensureRulesList(dataObj);
        const rule = list.find((r) => r && String(r.id) === String(ruleId));
        if (!rule) return { ok: false };
        rule.enabled = forceEnabled === null ? (rule.enabled === false) : Boolean(forceEnabled);
        rule.updatedAt = Date.now();
        persistData(dataObj);
        return { ok: true, enabled: rule.enabled };
    };

    const moveRulePriority = (ruleId, delta = -1, dataObj = null) => {
        if (isLocked()) return { ok: false };
        const list = ensureRulesList(dataObj);
        const idx = list.findIndex((r) => r && String(r.id) === String(ruleId));
        if (idx < 0) return { ok: false };
        const target = idx + (Number(delta) >= 0 ? 1 : -1);
        if (target < 0 || target >= list.length) return { ok: false };
        const [item] = list.splice(idx, 1);
        list.splice(target, 0, item);
        persistData(dataObj);
        return { ok: true, index: target };
    };

    const api = Object.freeze({
        MAX_RULES,
        normalizeRuleText,
        sanitizeRuleObject,
        getRulesList,
        evaluateRulesForDraft,
        upsertRule,
        deleteRule,
        toggleRule,
        moveRulePriority,
        formatRuleReason
    });

    globalThis.LumenRules = api;
})();