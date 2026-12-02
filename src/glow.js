/**
 * ＶＡＰＯＲＷＡＶＥ '95 ── Neon Glow ドリーム
 *
 * Runs inside VS Code's workbench window, not in the extension host.
 * src/extension.js copies this file next to workbench.html (as
 * vaporwave95-glow.js), substitutes the two placeholders below with the
 * user's settings, and loads it with a <script src> tag.
 *
 * Monaco renders tokens as <span class="mtkN"> and writes the class → colour
 * mapping into a <style class="vscode-tokens-styles"> element. We read that
 * stylesheet, find the classes whose colour is one of our neon colours, and
 * add a text-shadow for them. Everything is switched off while another
 * colour theme is active.
 */
(function () {
    'use strict';

    if (window.__vaporwave95) return;
    window.__vaporwave95 = true;

    const BRIGHTNESS = /*BRIGHTNESS_PLACEHOLDER*/ 0.45;
    const DISABLE_GLOW = /*DISABLE_GLOW_PLACEHOLDER*/ false;

    // Token foreground colour → glow layers as [blur radius px, alpha 0–255].
    // The alphas are the look at the default brightness (0.45); brightness
    // scales them linearly, so 0 is off and 1.0 is roughly twice as strong.
    // Keys must match token foregrounds in themes/vaporwave-color-theme.json
    // (`npm run check` verifies this).
    // No tight (≤1px) high-alpha layer: that thickens and smears the glyphs
    // instead of glowing. Keep the letters crisp and the halo soft.
    const GLOW = [[2, 0x55], [6, 0x44], [12, 0x22]];
    const GLOW_SOFT = [[2, 0x40], [6, 0x33], [12, 0x1a]]; // lighter colours glow brighter on their own
    const GLOW_COLORS = {
        '#bf8bff': GLOW,      // keywords
        '#8af5c8': GLOW,      // strings
        '#62d6ff': GLOW,      // functions, operators
        '#ff8ad8': GLOW,      // numbers, constants, tags
        '#fff0a6': GLOW_SOFT, // classes, types
        '#ffbfa3': GLOW_SOFT, // parameters
        '#c7b8ff': GLOW_SOFT, // properties
    };

    // UI chrome styling. Applied whenever the theme is active, even with
    // the token glow disabled.
    const CHROME_CSS = `
        /* Active activity bar item */
        .monaco-workbench .activitybar > .content :not(.monaco-menu) > .monaco-action-bar .action-item.checked .active-item-indicator:before {
            filter: drop-shadow(0 0 4px #ff8ad8) drop-shadow(0 0 10px #ff8ad888);
        }
        /* Sidebar and panel titles */
        .monaco-workbench .sidebar .composite.title > .title-label h2 {
            text-shadow: 0 0 5px #ff8ad8aa, 0 0 10px #ff8ad866;
        }
        .monaco-workbench .composite.title .title-label a {
            text-shadow: 0 0 5px #ff8ad8aa, 0 0 10px #ff8ad855;
        }
        /* Active tab */
        .monaco-workbench .tab.active .tab-label a,
        .monaco-workbench .tab.active .tab-label {
            text-shadow: 0 0 6px #ff8ad888, 0 0 14px #ff8ad844;
        }
        /* Status bar */
        .monaco-workbench .statusbar-item a {
            text-shadow: 0 0 4px #62d6ff44;
        }
        /* Scrollbars */
        .monaco-scrollable-element > .scrollbar > .slider {
            background: linear-gradient(180deg, #bf8bff33, #ff8ad833) !important;
        }
        /* Editor: cursor, selection, current line, matches, brackets, minimap */
        .monaco-editor .cursor {
            filter: drop-shadow(0 0 3px #ff8ad8) drop-shadow(0 0 8px #ff8ad888);
        }
        .monaco-editor .selected-text {
            box-shadow: 0 0 8px #ff8ad822;
        }
        .monaco-editor .current-line {
            box-shadow: inset 0 0 30px #bf8bff08;
        }
        .monaco-editor .findMatch {
            box-shadow: 0 0 4px #ff8ad888, 0 0 8px #ff8ad844;
        }
        .monaco-editor .currentFindMatch {
            box-shadow: 0 0 6px #ff8ad8cc, 0 0 12px #ff8ad866, 0 0 20px #ff8ad833;
        }
        .monaco-editor .bracket-match {
            box-shadow: 0 0 4px #ff8ad888;
        }
        .monaco-editor .minimap {
            opacity: 0.85;
        }
    `;

    // 0.45 (the default) → the alphas as written above.
    const strength = Math.min(1, Math.max(0, Number(BRIGHTNESS) || 0)) / 0.45;

    function textShadow(color, layers) {
        return layers
            .map(([blur, alpha]) => {
                const a = Math.min(255, Math.round(alpha * strength)).toString(16).padStart(2, '0');
                return `0 0 ${blur}px ${color}${a}`;
            })
            .join(', ');
    }

    function tokenStylesText() {
        const el = document.querySelector('style.vscode-tokens-styles');
        if (el) return el.textContent;
        // Fallback in case VS Code renames the class.
        for (const style of document.querySelectorAll('style')) {
            if (/\.mtk\d+\s*\{\s*color:/.test(style.textContent)) return style.textContent;
        }
        return '';
    }

    // Map each mtk class to its colour, e.g. { mtk6: '#bf8bff', ... }.
    function tokenClassColors(css) {
        const map = {};
        for (const m of css.matchAll(/\.(mtk\d+)\s*\{\s*color:\s*(#[0-9a-f]{6})/gi)) {
            map[m[1]] = m[2].toLowerCase();
        }
        return map;
    }

    function isVaporwaveActive(classColors) {
        const used = new Set(Object.values(classColors));
        return Object.keys(GLOW_COLORS).every((c) => used.has(c));
    }

    function glowCss(classColors) {
        let css = '';
        for (const [cls, color] of Object.entries(classColors)) {
            const layers = GLOW_COLORS[color];
            if (layers) css += `.monaco-editor .${cls} { text-shadow: ${textShadow(color, layers)}; }\n`;
        }
        return css;
    }

    function styleElement(id) {
        let el = document.getElementById(id);
        if (!el) {
            el = document.createElement('style');
            el.id = id;
            document.head.appendChild(el);
        }
        return el;
    }

    function setStyle(id, css) {
        const el = styleElement(id);
        if (el.textContent !== css) el.textContent = css;
    }

    let lastTokenCss = null;
    function update() {
        const tokenCss = tokenStylesText();
        if (tokenCss === lastTokenCss) return;
        lastTokenCss = tokenCss;

        const classColors = tokenClassColors(tokenCss);
        const active = isVaporwaveActive(classColors);
        setStyle('vaporwave95-chrome', active ? CHROME_CSS : '');
        setStyle('vaporwave95-glow', active && !DISABLE_GLOW ? glowCss(classColors) : '');
    }

    // VS Code rewrites the token stylesheet on startup and on every theme
    // change, so watch <head> and re-check. Our own style writes are no-ops
    // because update() bails out when the token CSS hasn't changed. A timer
    // (not requestAnimationFrame) batches bursts of mutations: animation
    // frames don't run while the window isn't painting.
    let scheduled = false;
    new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        setTimeout(() => {
            scheduled = false;
            update();
        }, 0);
    }).observe(document.head, { childList: true, subtree: true, characterData: true });

    update();
    console.log('🌴 Vaporwave \'95: neon glow loaded ドリーム');
})();
