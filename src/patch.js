/**
 * ＶＡＰＯＲＷＡＶＥ '95 ── workbench patching
 *
 * Everything that reads or writes VS Code's install folder. No dependency on
 * the `vscode` module, so it is shared by:
 *  - src/extension.js  (the Enable / Disable commands, in the extension host)
 *  - src/uninstall.js  (the vscode:uninstall hook, a plain Node process)
 *  - scripts/test.js   (round-trip tests against fixture install folders)
 *
 * Enable copies src/glow.js next to workbench.html as vaporwave95-glow.js
 * (with the user's settings baked in), adds a <script src> tag for it
 * between our markers, and updates the file's checksum in product.json so
 * VS Code doesn't report the installation as corrupt. Disable removes the
 * tag and the script and restores the checksum, so both files return to
 * their original bytes.
 *
 * A same-directory <script src> is allowed by the workbench CSP
 * (script-src 'self'), so the CSP is left untouched.
 */

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const MARKER_START = '<!-- vaporwave95-start -->';
const MARKER_END = '<!-- vaporwave95-end -->';
// Matches exactly what enable() inserts (block + one line ending), so
// disabling restores workbench.html byte for byte and the original checksum.
const INJECTION_REGEX = /<!-- vaporwave95-start -->[\s\S]*?<!-- vaporwave95-end -->(\r?\n)?/g;
const GLOW_FILE = 'vaporwave95-glow.js';
const DEFAULT_SETTINGS = { brightness: 0.45, disableGlow: false };

// Both values end up inside JavaScript that runs in the workbench, so force
// them to a plain number in [0, 1] and a boolean, whatever was configured.
function normalizeSettings(raw = {}) {
    const n = Number(raw.brightness);
    return {
        brightness: Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : DEFAULT_SETTINGS.brightness,
        disableGlow: raw.disableGlow === true,
    };
}

function findWorkbench(appRoot) {
    const codeDir = path.join(appRoot, 'out', 'vs', 'code');
    // electron-browser is current; electron-sandbox was used by VS Code ~1.60–1.101.
    for (const dir of ['electron-browser', 'electron-sandbox']) {
        for (const file of ['workbench.html', 'workbench.esm.html']) {
            const candidate = path.join(codeDir, dir, 'workbench', file);
            if (fs.existsSync(candidate)) return candidate;
        }
    }
    return null;
}

function buildGlowScript(settings) {
    const { brightness, disableGlow } = normalizeSettings(settings);
    return fs.readFileSync(path.join(__dirname, 'glow.js'), 'utf8')
        .replace(/\/\*BRIGHTNESS_PLACEHOLDER\*\/\s*[\d.]+/, `/*BRIGHTNESS_PLACEHOLDER*/ ${brightness}`)
        .replace(/\/\*DISABLE_GLOW_PLACEHOLDER\*\/\s*(true|false)/, `/*DISABLE_GLOW_PLACEHOLDER*/ ${disableGlow}`);
}

function stripInjection(html) {
    // Versions before 0.2.0 inlined the script as "\n<block>\n" and added
    // 'unsafe-inline' to the CSP script-src; undo both if present.
    if (html.includes('vaporwave95-injected-glow')) {
        html = html
            .replace(/\n?<!-- vaporwave95-start -->[\s\S]*?<!-- vaporwave95-end -->\n?/g, '')
            .replace(/script-src[\s\S]*?;/, (directive) => directive.replace(/\s*'unsafe-inline'/, ''));
    }
    return html.replace(INJECTION_REGEX, '');
}

// VS Code verifies workbench.html against a SHA-256 in product.json and shows
// "Your Code installation appears to be corrupt" if they differ. Returns
// false (without throwing) if the checksum couldn't be updated.
function updateProductChecksum(appRoot, workbenchPath) {
    const productPath = path.join(appRoot, 'product.json');
    try {
        const raw = fs.readFileSync(productPath, 'utf8');
        const product = JSON.parse(raw);
        const key = path.relative(path.join(appRoot, 'out'), workbenchPath).replace(/\\/g, '/');
        if (!product.checksums || typeof product.checksums[key] !== 'string') return true;
        const old = product.checksums[key];

        // Older VS Code versions (e.g. 1.60) store MD5 sums, newer ones
        // SHA-256, both base64 without padding. Match whichever is there.
        const algorithm = old.length <= 22 ? 'md5' : 'sha256';
        const sum = crypto.createHash(algorithm)
            .update(fs.readFileSync(workbenchPath))
            .digest('base64')
            .replace(/=+$/, '');
        if (old === sum) return true;

        // Replace just the value in the text: re-serialising the whole file
        // would reformat it (VS Code writes short arrays on one line).
        const escape = (s) => JSON.stringify(s).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
        const entry = new RegExp(`(${escape(key)}\\s*:\\s*)${escape(old)}`, 'g');
        if ((raw.match(entry) || []).length !== 1) return false;
        const updated = raw.replace(entry, (_, prefix) => prefix + JSON.stringify(sum));
        if (JSON.parse(updated).checksums[key] !== sum) return false;
        fs.writeFileSync(productPath, updated, 'utf8');
        return true;
    } catch {
        return false;
    }
}

/**
 * Patch the install at appRoot. Throws on file-system errors (e.g. EACCES).
 * Returns { workbenchPath, checksumUpdated }, or null if there is no
 * workbench.html under appRoot.
 */
function enable(appRoot, settings) {
    const workbenchPath = findWorkbench(appRoot);
    if (!workbenchPath) return null;

    let html = stripInjection(fs.readFileSync(workbenchPath, 'utf8'));
    // Before </html>, on its own line, using the file's line ending.
    const eol = html.includes('\r\n') ? '\r\n' : '\n';
    const tag = `${MARKER_START}<script src="${GLOW_FILE}"></script>${MARKER_END}${eol}`;
    html = html.includes('</html>') ? html.replace('</html>', `${tag}</html>`) : html + eol + tag;

    fs.writeFileSync(path.join(path.dirname(workbenchPath), GLOW_FILE), buildGlowScript(settings), 'utf8');
    fs.writeFileSync(workbenchPath, html, 'utf8');
    return { workbenchPath, checksumUpdated: updateProductChecksum(appRoot, workbenchPath) };
}

/**
 * Undo enable() at appRoot. Throws on file-system errors. Returns
 * { workbenchPath, changed, checksumUpdated }, or null if there is no
 * workbench.html under appRoot.
 */
function disable(appRoot) {
    const workbenchPath = findWorkbench(appRoot);
    if (!workbenchPath) return null;

    const glowPath = path.join(path.dirname(workbenchPath), GLOW_FILE);
    const original = fs.readFileSync(workbenchPath, 'utf8');
    const stripped = stripInjection(original);
    const changed = stripped !== original || fs.existsSync(glowPath);
    if (stripped !== original) fs.writeFileSync(workbenchPath, stripped, 'utf8');
    fs.rmSync(glowPath, { force: true });
    return { workbenchPath, changed, checksumUpdated: changed ? updateProductChecksum(appRoot, workbenchPath) : true };
}

/**
 * The glow's state in the install at appRoot:
 *  - 'missing'  no workbench.html found
 *  - 'off'      not patched (never enabled, disabled, or a VS Code update replaced the files)
 *  - 'stale'    patched, but the installed script differs from what enable()
 *               would write now (extension updated or settings changed)
 *  - 'current'  patched and up to date
 */
function status(appRoot, settings) {
    const workbenchPath = findWorkbench(appRoot);
    if (!workbenchPath) return 'missing';
    const html = fs.readFileSync(workbenchPath, 'utf8');
    if (!html.includes(MARKER_START)) return 'off';
    const glowPath = path.join(path.dirname(workbenchPath), GLOW_FILE);
    let installed;
    try {
        installed = fs.readFileSync(glowPath, 'utf8');
    } catch {
        return 'stale';
    }
    return installed === buildGlowScript(settings) ? 'current' : 'stale';
}

/**
 * Candidate appRoot folders for the VS Code whose executable is execPath.
 * Used by the uninstall hook, which VS Code runs as a child process of its
 * own executable (so process.execPath is Code.exe / Electron / code) but
 * without the `vscode` API that would give us env.appRoot.
 *  - Windows:  <install>/Code.exe → <install>/<commit>/resources/app (1.9x+)
 *              or <install>/resources/app (older)
 *  - macOS:    <App>.app/Contents/MacOS/<exe> → <App>.app/Contents/Resources/app
 *  - Linux:    <install>/code → <install>/resources/app
 */
function appRootsFromExecPath(execPath) {
    const exeDir = path.dirname(execPath);
    const candidates = [
        path.join(exeDir, 'resources', 'app'),
        path.join(exeDir, '..', 'Resources', 'app'),
    ];
    try {
        for (const entry of fs.readdirSync(exeDir, { withFileTypes: true })) {
            if (entry.isDirectory()) candidates.push(path.join(exeDir, entry.name, 'resources', 'app'));
        }
    } catch {
        // Unreadable install folder: only the fixed candidates above.
    }
    return [...new Set(candidates.map((p) => path.resolve(p)))]
        .filter((p) => fs.existsSync(path.join(p, 'product.json')));
}

module.exports = {
    MARKER_START,
    MARKER_END,
    GLOW_FILE,
    DEFAULT_SETTINGS,
    normalizeSettings,
    findWorkbench,
    buildGlowScript,
    stripInjection,
    updateProductChecksum,
    enable,
    disable,
    status,
    appRootsFromExecPath,
};
