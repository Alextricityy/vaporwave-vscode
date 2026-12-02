const vscode = require('vscode');
const patch = require('./patch');

/**
 * ＶＡＰＯＲＷＡＶＥ '95 ── Extension Entry Point
 *
 * The colour theme itself is purely declarative (themes/). This file
 * implements the two neon glow commands (the file work is in patch.js) and
 * keeps an enabled glow in step with VS Code:
 *
 *  - On startup it compares the install with what Enable would write. If a
 *    VS Code update removed the patch, or an extension update or a settings
 *    change made the installed script stale, it offers to re-apply it.
 *  - When a vaporwave95.* setting changes, it offers to re-apply straight away.
 *
 * Whether the user wants the glow is remembered in globalState, because a
 * VS Code update wipes the patch itself.
 */

const WANTED_KEY = 'vaporwave95.glowWanted';

function appRoot() {
    return vscode.env.appRoot;
}

function getSettings() {
    const config = vscode.workspace.getConfiguration('vaporwave95');
    return patch.normalizeSettings({
        brightness: config.get('brightness', patch.DEFAULT_SETTINGS.brightness),
        disableGlow: config.get('disableGlow', patch.DEFAULT_SETTINGS.disableGlow),
    });
}

// A full restart is needed, not just Reload Window: VS Code's main process
// reads product.json once at launch and hands that copy to every window, so
// until it restarts it checks workbench.html against the old checksum and
// reports the installation as corrupt.
async function promptRestart(message) {
    const choice = await vscode.window.showInformationMessage(
        `${message} Quit VS Code completely and reopen it to apply the change.`,
        'Quit VS Code'
    );
    if (choice === 'Quit VS Code') {
        vscode.commands.executeCommand('workbench.action.quit');
    }
}

function writeErrorHint(err) {
    const root = appRoot();
    if (err.code === 'EROFS' || /^\/(snap|app)\//.test(root)) {
        return 'This VS Code install is read-only (Snap and Flatpak packages are). ' +
            'The theme works without the glow; for the glow, install VS Code from the .deb, .rpm or .tar.gz package.';
    }
    if (process.platform === 'win32') {
        return 'If VS Code is installed for all users, run it as administrator once to enable or disable the glow.';
    }
    if (process.platform === 'darwin') {
        return 'Move VS Code into /Applications (not a disk image or Downloads) and try again. If macOS still ' +
            'refuses, allow Visual Studio Code under System Settings → Privacy & Security → App Management.';
    }
    return 'Give your user write access to the VS Code install folder (' + root + ').';
}

function showWriteError(action, err) {
    vscode.window.showErrorMessage(
        `Vaporwave '95: could not ${action} the neon glow — VS Code's install folder isn't writable ` +
        `(${err.code || err.message}). ${writeErrorHint(err)}`
    );
}

function showNotFound() {
    vscode.window.showErrorMessage(
        'Vaporwave \'95: could not find VS Code\'s workbench.html, so the neon glow isn\'t supported by this ' +
        'version or build of VS Code. The colour theme works without it.'
    );
}

function makeCommands(context) {
    async function enableNeonGlow() {
        let result;
        try {
            result = patch.enable(appRoot(), getSettings());
        } catch (e) {
            showWriteError('enable', e);
            return;
        }
        if (!result) {
            showNotFound();
            return;
        }
        await context.globalState.update(WANTED_KEY, true);
        if (!result.checksumUpdated) {
            vscode.window.showWarningMessage(
                'Vaporwave \'95: the glow is enabled, but VS Code\'s checksum couldn\'t be updated, so VS Code ' +
                'may say the installation is corrupt. This is harmless; choose "Don\'t Show Again" on that warning.'
            );
        }
        promptRestart('🌴 Vaporwave \'95: neon glow enabled! ドリーム');
    }

    async function disableNeonGlow() {
        let result;
        try {
            result = patch.disable(appRoot());
        } catch (e) {
            showWriteError('disable', e);
            return;
        }
        await context.globalState.update(WANTED_KEY, false);
        if (!result) {
            showNotFound();
            return;
        }
        if (!result.changed) {
            vscode.window.showInformationMessage('Vaporwave \'95: neon glow is not enabled.');
            return;
        }
        promptRestart('Vaporwave \'95: neon glow disabled.');
    }

    return { enableNeonGlow, disableNeonGlow };
}

// Offer to re-apply the glow if it's wanted but missing or out of date.
// Never patches anything without the user clicking.
let offerOpen = false;
async function offerReapply(context, enableNeonGlow, reason) {
    if (offerOpen) return;
    let state;
    try {
        state = patch.status(appRoot(), getSettings());
    } catch {
        return;
    }

    let wanted = context.globalState.get(WANTED_KEY);
    if (wanted === undefined && (state === 'current' || state === 'stale')) {
        // Enabled by a version from before this flag existed.
        wanted = true;
        await context.globalState.update(WANTED_KEY, true);
    }
    if (!wanted || state === 'current' || state === 'missing') return;

    const message = state === 'off'
        ? 'Vaporwave \'95: a VS Code update removed the neon glow. Re-enable it?'
        : reason === 'settings'
            ? 'Vaporwave \'95: apply the new glow settings? VS Code needs a restart afterwards.'
            : 'Vaporwave \'95: the installed neon glow is out of date. Update it?';

    // 'off': nothing is patched, so declining only needs to stop asking.
    // 'stale': an old script is still installed, so declining removes it.
    const decline = state === 'off' ? 'Don\'t Ask Again' : 'Turn Glow Off';

    offerOpen = true;
    try {
        const choice = await vscode.window.showInformationMessage(message, 'Apply', decline);
        if (choice === 'Apply') {
            await enableNeonGlow();
        } else if (choice === 'Don\'t Ask Again') {
            await context.globalState.update(WANTED_KEY, false);
        } else if (choice === 'Turn Glow Off') {
            await vscode.commands.executeCommand('vaporwave95.disableGlow');
        }
    } finally {
        offerOpen = false;
    }
}

function activate(context) {
    const { enableNeonGlow, disableNeonGlow } = makeCommands(context);
    context.subscriptions.push(
        vscode.commands.registerCommand('vaporwave95.enableGlow', enableNeonGlow),
        vscode.commands.registerCommand('vaporwave95.disableGlow', disableNeonGlow),
        vscode.workspace.onDidChangeConfiguration((e) => {
            if (e.affectsConfiguration('vaporwave95')) offerReapply(context, enableNeonGlow, 'settings');
        })
    );
    offerReapply(context, enableNeonGlow, 'startup');
}

function deactivate() {}

module.exports = { activate, deactivate };
