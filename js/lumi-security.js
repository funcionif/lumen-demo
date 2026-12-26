// ============================================================
// js/lumi-security.js - ESCUDO ANTI-XSS, VALIDADOR SVG ESTRICTO Y ACCIONES LUMI
// Arquitectura Local-First | Modulo puro sin dependencias externas
// ============================================================
(function () {
    'use strict';

    const ALLOWED_HTML_TAGS = new Set([
        'B', 'STRONG', 'I', 'EM', 'SMALL', 'SPAN', 'DIV', 'P', 'BR', 'UL', 'OL', 'LI', 'CODE'
    ]);
    const ALLOWED_SVG_CHILD_TAGS = new Set([
        'PATH', 'CIRCLE', 'LINE', 'POLYLINE', 'RECT', 'POLYGON'
    ]);
    const ALLOWED_SVG_TAGS = new Set(['SVG', ...ALLOWED_SVG_CHILD_TAGS]);

    const DROP_CONTENT_TAGS = new Set([
        'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'MATH', 'TEMPLATE',
        'FOREIGNOBJECT', 'ANIMATE', 'ANIMATEMOTION', 'ANIMATETRANSFORM',
        'SET', 'USE', 'IMAGE', 'FEIMAGE', 'A', 'LINK', 'META', 'BASE'
    ]);

    const UNSAFE_STYLE_RE = /(?:\\|\/\*|url\s*\(|@import|expression\s*\(|javascript:|vbscript:|data:|behavior:|-moz-binding|position\s*:\s*(?:fixed|absolute|sticky)|z-index\s*:|inset\s*:|transform\s*:|margin(?:-(?:top|right|bottom|left))?\s*:\s*-|pointer-events\s*:|opacity\s*:\s*0(?![0-9.])|visibility\s*:)/i;
    const BLOCKED_CLASS_RE = /(?:^|\s)(?:auth-overlay|modal-overlay|modal|hidden|app-bg-shield|lumen-ready|side-drawer|bottom-nav|fab-btn|fab-menu|fab-option|bento-select-trigger|drawer-accordion-trigger|btn-danger|delete-[^\s]*|remove-[^\s]*)(?:\s|$)/i;

    const MAX_TOTAL_NODES = 320;
    const MAX_SVG_CHILDREN = 64;
    const MAX_DOM_DEPTH = 16;

    const SAFE_COLOR_RE = /^(?:none|transparent|currentcolor|#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)|var\(--[a-z0-9-]+\))$/i;
    const SAFE_PATH_D_RE = /^[0-9eE.,\s+\-MLHVCSQTAZmlhvcsqtaz]+$/;
    const SAFE_POINTS_RE = /^[0-9.,\s+\-]+$/;

    const escapeFallback = (val) => {
        if (typeof globalThis.escapeHtml === 'function') return globalThis.escapeHtml(val);
        return String(val ?? '').replace(/[&<>"']/g, (ch) => (
            { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
        ));
    };

    const isFiniteNumberInRange = (raw, min, max) => {
        const s = String(raw ?? '').trim();
        if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)) return false;
        const n = Number(s);
        return Number.isFinite(n) && n >= min && n <= max;
    };

    const isSafeLengthOrPct = (raw, min, max, allowPct = true) => {
        const s = String(raw ?? '').trim();
        if (allowPct && /^\d{1,3}(?:\.\d{1,2})?%$/.test(s)) {
            const p = parseFloat(s);
            return Number.isFinite(p) && p >= 0 && p <= 100;
        }
        return isFiniteNumberInRange(s, min, max);
    };

    const isSafeViewBox = (raw) => {
        const parts = String(raw ?? '').trim().split(/[\s,]+/);
        if (parts.length !== 4) return false;
        const nums = parts.map(Number);
        if (!nums.every((n) => Number.isFinite(n))) return false;
        const [vx, vy, vw, vh] = nums;
        return vx >= -2000 && vx <= 2000 && vy >= -2000 && vy <= 2000 && vw > 0 && vw <= 2000 && vh > 0 && vh <= 2000;
    };

    const isSafeSvgAttribute = (tagUpper, attrNameLower, rawVal) => {
        const val = String(rawVal ?? '').trim();
        if (!val || val.length > 1200 || /[<>]/.test(val)) return false;
        if (/url\s*\(|javascript:|vbscript:|data:|expression\s*\(/i.test(val)) return false;

        if (attrNameLower === 'aria-hidden') return val === 'true' || val === 'false';
        if (attrNameLower === 'role') return tagUpper === 'SVG' && val === 'img';
        if (attrNameLower === 'aria-label') return tagUpper === 'SVG' && val.length <= 120;
        if (attrNameLower === 'preserveaspectratio') {
            return tagUpper === 'SVG' && /^(?:none|xMidYMid\s+(?:meet|slice))$/i.test(val);
        }
        if (attrNameLower === 'viewbox') return tagUpper === 'SVG' && isSafeViewBox(val);
        if (attrNameLower === 'width' || attrNameLower === 'height') {
            if (tagUpper === 'SVG') return isSafeLengthOrPct(val, 1, 640, true);
            if (tagUpper === 'RECT') return isSafeLengthOrPct(val, 0, 2000, true);
            return false;
        }
        if (attrNameLower === 'fill' || attrNameLower === 'stroke') {
            return val.length <= 80 && SAFE_COLOR_RE.test(val);
        }
        if (attrNameLower === 'fill-opacity' || attrNameLower === 'stroke-opacity') {
            return isFiniteNumberInRange(val, 0, 1);
        }
        if (attrNameLower === 'stroke-width') return isFiniteNumberInRange(val, 0, 32);
        if (attrNameLower === 'stroke-linecap') return /^(?:butt|round|square)$/.test(val);
        if (attrNameLower === 'stroke-linejoin') return /^(?:miter|round|bevel)$/.test(val);
        if (attrNameLower === 'd') return tagUpper === 'PATH' && SAFE_PATH_D_RE.test(val);
        if (attrNameLower === 'points') {
            return (tagUpper === 'POLYLINE' || tagUpper === 'POLYGON') && val.length <= 800 && SAFE_POINTS_RE.test(val);
        }
        if (['x', 'y', 'rx', 'ry', 'cx', 'cy', 'r', 'x1', 'y1', 'x2', 'y2'].includes(attrNameLower)) {
            return isSafeLengthOrPct(val, -2000, 2000, attrNameLower === 'x' || attrNameLower === 'y');
        }
        return false;
    };

    const sanitizeFragment = (rawHtml) => {
        if (!rawHtml) return '';
        if (typeof DOMParser === 'undefined') {
            return escapeFallback(rawHtml);
        }
        const rawStr = String(rawHtml);
        const preScrubbed = /<[a-z!/]/i.test(rawStr)
            ? rawStr.replace(/([\s/"'])on([a-z0-9_-]+\s*=)/gi, '$1data-lumi-blocked-$2')
            : rawStr;

        const doc = new DOMParser().parseFromString(`<div>${preScrubbed}</div>`, 'text/html');
        const root = doc.body.firstElementChild;
        if (!root) return '';

        let totalNodes = 0;

        const cleanElement = (el, depth, inSvg, svgBudget) => {
            if (depth > MAX_DOM_DEPTH) {
                el.remove();
                return;
            }
            const children = Array.from(el.childNodes);
            for (const node of children) {
                totalNodes++;
                if (totalNodes > MAX_TOTAL_NODES) {
                    node.remove();
                    continue;
                }
                if (node.nodeType === 8) {
                    node.remove();
                    continue;
                }
                if (node.nodeType === 1) {
                    const tag = node.tagName.toUpperCase();
                    if (DROP_CONTENT_TAGS.has(tag)) {
                        node.remove();
                        continue;
                    }

                    const isSvgRoot = tag === 'SVG';
                    const isSvgChild = ALLOWED_SVG_CHILD_TAGS.has(tag);

                    // Bloquear primitivos SVG huerfanos fuera de un ancestro <svg> o <svg> anidado
                    if ((isSvgChild && !inSvg) || (isSvgRoot && inSvg)) {
                        node.remove();
                        continue;
                    }
                    // Dentro de <svg> solo se permiten primitivos geometricos declarados
                    if (inSvg && !isSvgChild) {
                        node.remove();
                        continue;
                    }
                    if (!ALLOWED_HTML_TAGS.has(tag) && !ALLOWED_SVG_TAGS.has(tag)) {
                        const textReplacement = doc.createTextNode(node.textContent || '');
                        node.replaceWith(textReplacement);
                        continue;
                    }

                    const nextSvgBudget = isSvgRoot ? { count: 0 } : svgBudget;
                    if (inSvg && nextSvgBudget) {
                        nextSvgBudget.count++;
                        if (nextSvgBudget.count > MAX_SVG_CHILDREN) {
                            node.remove();
                            continue;
                        }
                    }

                    const attrs = Array.from(node.attributes);
                    for (const attr of attrs) {
                        const name = attr.name.toLowerCase();
                        const val = String(attr.value || '');
                        if (name.startsWith('on') || name === 'href' || name === 'xlink:href' || name === 'src') {
                            node.removeAttribute(attr.name);
                            continue;
                        }
                        if (name === 'style' && val.length <= 400 && !UNSAFE_STYLE_RE.test(val)) {
                            continue;
                        }
                        if (name === 'class' && val.length <= 120 && !BLOCKED_CLASS_RE.test(val)) {
                            continue;
                        }
                        if ((isSvgRoot || isSvgChild) && isSafeSvgAttribute(tag, name, val)) {
                            continue;
                        }
                        node.removeAttribute(attr.name);
                    }

                    cleanElement(node, depth + 1, inSvg || isSvgRoot, nextSvgBudget);
                }
            }
        };

        cleanElement(root, 0, false, null);
        return root.innerHTML;
    };

    const api = Object.freeze({
        sanitizeFragment,
        isSafeSvgAttribute,
        isSafeViewBox,
        ALLOWED_HTML_TAGS,
        ALLOWED_SVG_TAGS,
        MAX_SVG_CHILDREN,
        MAX_TOTAL_NODES
    });

    try {
        Object.defineProperty(globalThis, 'LumiSecurityCore', {
            value: api, writable: false, configurable: false, enumerable: true
        });
    } catch {
        globalThis.LumiSecurityCore = api;
    }
})();
