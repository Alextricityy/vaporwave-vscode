/**
 * ＶＡＰＯＲＷＡＶＥ '95 ── web entry point (vscode.dev, github.dev)
 *
 * The colour theme is declarative and works in the browser. The neon glow
 * patches VS Code's install folder, which doesn't exist there, so the
 * commands only explain that.
 */
const vscode = require('vscode');

function unavailable() {
    vscode.window.showInformationMessage(
        'Vaporwave \'95: the neon glow needs desktop VS Code. The colour theme works here without it.'
    );
}

function activate(context) {
    context.subscriptions.push(
        vscode.commands.registerCommand('vaporwave95.enableGlow', unavailable),
        vscode.commands.registerCommand('vaporwave95.disableGlow', unavailable)
    );
}

function deactivate() {}

module.exports = { activate, deactivate };
