// Sanity checks for the extension. Run with `npm run check`.
//  - package.json points at files that exist (main, browser, icon, themes, uninstall hook)
//  - the colour themes parse (JSONC: comments and trailing commas allowed)
//  - every glow colour in src/glow.js is a token foreground in the dark theme
//  - token colours have enough contrast on the editor background
//  - the light theme is up to date with the dark theme
//  - the JavaScript files parse

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { parseJsonc, contrast } = require('./lib');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
let failed = false;
const fail = (msg) => { console.error('✗ ' + msg); failed = true; };
const ok = (msg) => console.log('✓ ' + msg);

// Minimum WCAG contrast on editor.background: comments may be dimmer.
const MIN_TOKEN_CONTRAST = 4.5;
const MIN_COMMENT_CONTRAST = 4.0;

const pkg = JSON.parse(read('package.json'));
const uninstallScript = ((pkg.scripts || {})['vscode:uninstall'] || '').split(' ')[1];
for (const p of [pkg.main, pkg.browser, pkg.icon, uninstallScript, ...pkg.contributes.themes.map((t) => t.path)]) {
    if (!p) continue;
    fs.existsSync(path.join(root, p)) ? ok(`${p} exists`) : fail(`${p} (referenced in package.json) is missing`);
}

const themes = {};
for (const { label, path: p } of pkg.contributes.themes) {
    try {
        themes[label] = parseJsonc(read(p));
        ok(`${label} parses`);
    } catch (e) {
        fail(`${label} does not parse: ${e.message}`);
    }
}

for (const [label, theme] of Object.entries(themes)) {
    const bg = theme.colors['editor.background'];
    for (const rule of theme.tokenColors) {
        const fg = (rule.settings.foreground || '').slice(0, 7);
        if (!fg) continue;
        const min = /comment/i.test(rule.name) ? MIN_COMMENT_CONTRAST : MIN_TOKEN_CONTRAST;
        const ratio = contrast(fg, bg);
        if (ratio < min) fail(`${label}: "${rule.name}" ${fg} has contrast ${ratio.toFixed(2)} on ${bg} (minimum ${min})`);
    }
    ok(`${label}: token colours have contrast ≥ ${MIN_TOKEN_CONTRAST} (comments ≥ ${MIN_COMMENT_CONTRAST})`);
}

// The glow detects the dark theme by its token colours, so they must match it.
const dark = themes["Vaporwave '95"];
const glowBlock = read('src/glow.js').match(/const GLOW_COLORS = \{([\s\S]*?)\};/);
if (!glowBlock) {
    fail('could not find GLOW_COLORS in src/glow.js');
} else if (dark) {
    const glowColors = [...glowBlock[1].matchAll(/'(#[0-9a-f]{6})'\s*:/gi)].map((m) => m[1].toLowerCase());
    const foregrounds = new Set(dark.tokenColors.map((r) => (r.settings.foreground || '').toLowerCase().slice(0, 7)));
    for (const c of glowColors) {
        foregrounds.has(c) ? ok(`glow colour ${c} used in theme`) : fail(`glow colour ${c} is not a token foreground in the theme`);
    }
}

try {
    execFileSync(process.execPath, [path.join(__dirname, 'build-light.js'), '--check'], { stdio: 'inherit' });
} catch {
    failed = true;
}

const jsFiles = ['install-local.js', ...['src', 'scripts'].flatMap((d) =>
    fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`))];
for (const p of jsFiles) {
    try {
        new Function(read(p).replace(/^#!.*/, ''));
        ok(`${p} is valid JavaScript`);
    } catch (e) {
        fail(`${p}: ${e.message}`);
    }
}

process.exit(failed ? 1 : 0);
