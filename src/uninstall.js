/**
 * ＶＡＰＯＲＷＡＶＥ '95 ── vscode:uninstall hook
 *
 * VS Code runs this with Node (no `vscode` API) the next time it starts after
 * the extension was uninstalled, with a 5 second time limit. If the user
 * uninstalled without running "Disable Neon Glow" first, the patch would
 * otherwise stay in VS Code's install folder until the next VS Code update.
 *
 * VS Code forks this script from its own executable, so process.execPath
 * locates the install. Every appRoot found there is restored.
 */

const patch = require('./patch');

for (const appRoot of patch.appRootsFromExecPath(process.execPath)) {
    try {
        const result = patch.disable(appRoot);
        if (result && result.changed) console.log(`Vaporwave '95: removed neon glow from ${appRoot}`);
    } catch (e) {
        // Usually a read-only or admin-only install. Nothing more we can do
        // here; the patch is harmless and goes away with the next VS Code update.
        console.error(`Vaporwave '95: could not remove neon glow from ${appRoot}: ${e.code || e.message}`);
    }
}
