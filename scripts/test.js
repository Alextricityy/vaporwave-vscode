// Tests for src/patch.js, the code that edits VS Code's install folder.
// Run with `npm test`.
//
// Each test copies a fixture install (test/fixtures/vscode-<version>: a real
// workbench.html and a trimmed product.json from that VS Code release) into
// a temporary folder and patches the copy. Set VAPORWAVE_TEST_APP_ROOTS to a
// list of extra resources/app folders (separated by the platform's path
// delimiter) to run the round-trip tests against copies of those as well.
// Never point it at a live install: the tests copy it first, but there is no
// reason to risk it.

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const patch = require('../src/patch');

const fixturesDir = path.join(__dirname, '..', 'test', 'fixtures');
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vaporwave95-test-'));
let failures = 0;
let count = 0;

function test(name, fn) {
    count++;
    try {
        fn();
        console.log('✓ ' + name);
    } catch (e) {
        failures++;
        console.error('✗ ' + name + '\n    ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n    '));
    }
}

// Copy only what patch.js touches, so real installs are cheap to copy.
function copyInstall(appRoot, label) {
    const dest = fs.mkdtempSync(path.join(tmpRoot, label + '-'));
    fs.copyFileSync(path.join(appRoot, 'product.json'), path.join(dest, 'product.json'));
    const workbench = patch.findWorkbench(appRoot);
    const rel = path.relative(appRoot, workbench);
    fs.mkdirSync(path.join(dest, path.dirname(rel)), { recursive: true });
    fs.copyFileSync(workbench, path.join(dest, rel));
    return dest;
}

function snapshot(appRoot) {
    const workbench = patch.findWorkbench(appRoot);
    return {
        workbench: fs.readFileSync(workbench),
        product: fs.readFileSync(path.join(appRoot, 'product.json')),
        glowExists: fs.existsSync(path.join(path.dirname(workbench), patch.GLOW_FILE)),
    };
}

function storedChecksum(appRoot) {
    const product = JSON.parse(fs.readFileSync(path.join(appRoot, 'product.json'), 'utf8'));
    const key = path.relative(path.join(appRoot, 'out'), patch.findWorkbench(appRoot)).replace(/\\/g, '/');
    return product.checksums[key];
}

function actualChecksum(appRoot, algorithm) {
    return crypto.createHash(algorithm).update(fs.readFileSync(patch.findWorkbench(appRoot)))
        .digest('base64').replace(/=+$/, '');
}

const installs = fs.readdirSync(fixturesDir)
    .filter((d) => d.startsWith('vscode-'))
    .map((d) => ({ label: d, appRoot: path.join(fixturesDir, d) }));
for (const extra of (process.env.VAPORWAVE_TEST_APP_ROOTS || '').split(path.delimiter).filter(Boolean)) {
    installs.push({ label: 'extra-' + path.basename(path.resolve(extra, '..', '..')), appRoot: extra });
}

for (const { label, appRoot } of installs) {
    test(`${label}: checksum in product.json matches the pristine workbench.html`, () => {
        const stored = storedChecksum(appRoot);
        const algorithm = stored.length <= 22 ? 'md5' : 'sha256';
        assert.strictEqual(stored, actualChecksum(appRoot, algorithm));
    });

    test(`${label}: enable → disable restores both files byte for byte`, () => {
        const root = copyInstall(appRoot, label);
        const before = snapshot(root);
        assert.strictEqual(patch.status(root, {}), 'off');

        const result = patch.enable(root, { brightness: 0.7, disableGlow: true });
        assert.ok(result && result.checksumUpdated, 'enable reports success');
        const html = fs.readFileSync(result.workbenchPath, 'utf8');
        const eol = html.includes('\r\n') ? '\r\n' : '\n';
        assert.ok(html.includes(`${patch.MARKER_START}<script src="${patch.GLOW_FILE}"></script>${patch.MARKER_END}${eol}</html>`),
            'tag inserted before </html> with the file\'s own line ending');
        assert.ok(!/(^|[^\r])\n/.test(html) || eol === '\n', 'no bare LF added to a CRLF file');

        const enabled = snapshot(root);
        assert.ok(enabled.glowExists, 'glow script written');
        assert.notDeepStrictEqual(enabled.workbench, before.workbench);

        const disabled = patch.disable(root);
        assert.ok(disabled.changed && disabled.checksumUpdated);
        const after = snapshot(root);
        assert.ok(after.workbench.equals(before.workbench), 'workbench.html restored');
        assert.ok(after.product.equals(before.product), 'product.json restored');
        assert.ok(!after.glowExists, 'glow script removed');
        assert.strictEqual(patch.status(root, {}), 'off');
    });

    test(`${label}: checksum is updated with the algorithm VS Code uses`, () => {
        const root = copyInstall(appRoot, label);
        const algorithm = storedChecksum(root).length <= 22 ? 'md5' : 'sha256';
        patch.enable(root, {});
        assert.strictEqual(storedChecksum(root), actualChecksum(root, algorithm));
    });

    test(`${label}: only the checksum value in product.json changes`, () => {
        const root = copyInstall(appRoot, label);
        const before = fs.readFileSync(path.join(root, 'product.json'), 'utf8');
        const oldSum = storedChecksum(root);
        patch.enable(root, {});
        const after = fs.readFileSync(path.join(root, 'product.json'), 'utf8');
        assert.strictEqual(after.replace(storedChecksum(root), oldSum), before);
    });

    test(`${label}: enabling twice gives the same result as once`, () => {
        const root = copyInstall(appRoot, label);
        patch.enable(root, {});
        const once = snapshot(root);
        patch.enable(root, {});
        const twice = snapshot(root);
        assert.ok(once.workbench.equals(twice.workbench) && once.product.equals(twice.product));
    });

    test(`${label}: status tracks settings and the installed script`, () => {
        const root = copyInstall(appRoot, label);
        patch.enable(root, { brightness: 0.45 });
        assert.strictEqual(patch.status(root, { brightness: 0.45 }), 'current');
        assert.strictEqual(patch.status(root, { brightness: 0.8 }), 'stale');
        assert.strictEqual(patch.status(root, { brightness: 0.45, disableGlow: true }), 'stale');
        fs.rmSync(path.join(path.dirname(patch.findWorkbench(root)), patch.GLOW_FILE));
        assert.strictEqual(patch.status(root, { brightness: 0.45 }), 'stale');
        patch.disable(root);
        assert.strictEqual(patch.status(root, {}), 'off');
    });

    test(`${label}: disable on an unpatched install changes nothing`, () => {
        const root = copyInstall(appRoot, label);
        const before = snapshot(root);
        assert.strictEqual(patch.disable(root).changed, false);
        const after = snapshot(root);
        assert.ok(after.workbench.equals(before.workbench) && after.product.equals(before.product));
    });
}

test('v0.1 inline injection and its CSP change are removed', () => {
    const root = copyInstall(path.join(fixturesDir, 'vscode-1.148.0'), 'legacy');
    const before = snapshot(root);
    const workbench = patch.findWorkbench(root);
    const pristine = fs.readFileSync(workbench, 'utf8');
    // What v0.1 did: 'unsafe-inline' in script-src and an inline <script> block.
    const legacy = pristine
        .replace(/(script-src\s+'self')/, "$1 'unsafe-inline'")
        .replace('</html>', `\n${patch.MARKER_START}\n<script id="vaporwave95-injected-glow">/* old */</script>\n${patch.MARKER_END}\n</html>`);
    assert.notStrictEqual(legacy, pristine);
    fs.writeFileSync(workbench, legacy);
    assert.strictEqual(patch.stripInjection(legacy), pristine);

    patch.disable(root);
    assert.ok(snapshot(root).workbench.equals(before.workbench));
});

test('settings are coerced to a number in [0, 1] and a boolean', () => {
    assert.deepStrictEqual(patch.normalizeSettings({ brightness: '0.3', disableGlow: 'true' }), { brightness: 0.3, disableGlow: false });
    assert.deepStrictEqual(patch.normalizeSettings({ brightness: 5, disableGlow: true }), { brightness: 1, disableGlow: true });
    assert.deepStrictEqual(patch.normalizeSettings({ brightness: -1 }), { brightness: 0, disableGlow: false });
    assert.deepStrictEqual(patch.normalizeSettings({ brightness: 'alert(1)' }), patch.DEFAULT_SETTINGS);
    assert.deepStrictEqual(patch.normalizeSettings({ brightness: NaN }), patch.DEFAULT_SETTINGS);
    assert.deepStrictEqual(patch.normalizeSettings(), patch.DEFAULT_SETTINGS);
});

test('glow script has the settings substituted and still parses', () => {
    const script = patch.buildGlowScript({ brightness: 0.8, disableGlow: true });
    assert.ok(script.includes('/*BRIGHTNESS_PLACEHOLDER*/ 0.8;'));
    assert.ok(script.includes('/*DISABLE_GLOW_PLACEHOLDER*/ true;'));
    new Function(script); // throws on a syntax error
});

test('workbench.html is found in the electron-sandbox layout (VS Code ~1.60–1.101)', () => {
    const root = fs.mkdtempSync(path.join(tmpRoot, 'sandbox-'));
    const dir = path.join(root, 'out', 'vs', 'code', 'electron-sandbox', 'workbench');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'workbench.html'), '<html></html>');
    assert.strictEqual(patch.findWorkbench(root), path.join(dir, 'workbench.html'));
    assert.strictEqual(patch.findWorkbench(tmpRoot), null);
});

test('uninstall hook finds the install from the executable path on every layout', () => {
    const make = (...parts) => {
        const dir = path.join(...parts);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'product.json'), '{}');
        return path.resolve(dir);
    };
    // Windows, current: <install>/Code.exe and <install>/<commit>/resources/app
    // (an old commit folder can linger after an update; clean both).
    const win = fs.mkdtempSync(path.join(tmpRoot, 'win-'));
    const winApps = [make(win, '661626d0e7', 'resources', 'app'), make(win, '0123456789', 'resources', 'app')];
    assert.deepStrictEqual(patch.appRootsFromExecPath(path.join(win, 'Code.exe')).sort(), winApps.sort());
    // Windows (older) and Linux: <install>/<exe> and <install>/resources/app
    const flat = fs.mkdtempSync(path.join(tmpRoot, 'flat-'));
    const flatApp = make(flat, 'resources', 'app');
    assert.deepStrictEqual(patch.appRootsFromExecPath(path.join(flat, 'code')), [flatApp]);
    // macOS: <App>.app/Contents/MacOS/<exe> and <App>.app/Contents/Resources/app
    const mac = fs.mkdtempSync(path.join(tmpRoot, 'mac-'));
    fs.mkdirSync(path.join(mac, 'Code.app', 'Contents', 'MacOS'), { recursive: true });
    const macApp = make(mac, 'Code.app', 'Contents', 'Resources', 'app');
    assert.deepStrictEqual(patch.appRootsFromExecPath(path.join(mac, 'Code.app', 'Contents', 'MacOS', 'Electron')), [macApp]);
});

test('uninstall hook restores a patched install', () => {
    const install = fs.mkdtempSync(path.join(tmpRoot, 'hook-'));
    const appRoot = path.join(install, 'abc1234567', 'resources', 'app');
    fs.mkdirSync(path.dirname(appRoot), { recursive: true });
    fs.renameSync(copyInstall(path.join(fixturesDir, 'vscode-1.148.0'), 'hook-src'), appRoot);
    const before = snapshot(appRoot);
    patch.enable(appRoot, {});

    // Run src/uninstall.js the way VS Code does, with execPath = the install's
    // executable. A child process can't fake execPath, so preload a shim.
    const { execFileSync } = require('child_process');
    const shim = path.join(tmpRoot, 'execpath-shim.js');
    fs.writeFileSync(shim, `Object.defineProperty(process, 'execPath', { value: ${JSON.stringify(path.join(install, 'Code.exe'))} });`);
    execFileSync(process.execPath, ['--require', shim, path.join(__dirname, '..', 'src', 'uninstall.js')], { stdio: 'pipe' });

    const after = snapshot(appRoot);
    assert.ok(after.workbench.equals(before.workbench) && after.product.equals(before.product) && !after.glowExists);
});

fs.rmSync(tmpRoot, { recursive: true, force: true });
console.log(`\n${count - failures}/${count} passed`);
if (failures) process.exit(1);
