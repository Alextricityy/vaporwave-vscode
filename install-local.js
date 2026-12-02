// Local install for testing before the extension is on the Marketplace.
//
//   npm run install-local     copy the extension into ~/.vscode/extensions
//   npm run uninstall-local   remove it again
//
// Set VSCODE_EXTENSIONS to target a different extensions folder (VS Code
// itself honours the same variable). Reload VS Code afterwards.

const fs = require('fs');
const path = require('path');
const os = require('os');
const pkg = require('./package.json');

// Everything the extension needs at runtime; mirrors what .vscodeignore lets into a .vsix.
const FILES = ['package.json', 'README.md', 'CHANGELOG.md', 'LICENSE', 'src', 'themes', 'images/icon.png'];

const extensionsDir = process.env.VSCODE_EXTENSIONS || path.join(os.homedir(), '.vscode', 'extensions');
const id = `${pkg.publisher}.${pkg.name}`.toLowerCase();
const dirName = `${id}-${pkg.version}`;
const args = process.argv.slice(2);
if (args.some((a) => a !== '--uninstall')) {
    console.log('Usage: node install-local.js [--uninstall]');
    console.log('Installs into ' + extensionsDir + ' (set VSCODE_EXTENSIONS to change).');
    process.exit(args.includes('--help') || args.includes('-h') ? 0 : 1);
}
const uninstall = args.includes('--uninstall');

// Remove every installed version of this extension, so stale versions don't linger.
for (const entry of fs.existsSync(extensionsDir) ? fs.readdirSync(extensionsDir) : []) {
    if (entry.toLowerCase().startsWith(`${id}-`)) {
        fs.rmSync(path.join(extensionsDir, entry), { recursive: true, force: true });
        console.log('Removed:      ' + path.join(extensionsDir, entry));
    }
}

// VS Code lists folders of extensions uninstalled through its UI in .obsolete
// and ignores them, which would hide a fresh copy with the same name.
const obsoletePath = path.join(extensionsDir, '.obsolete');
if (fs.existsSync(obsoletePath)) {
    const obsolete = JSON.parse(fs.readFileSync(obsoletePath, 'utf8') || '{}');
    const kept = Object.fromEntries(Object.entries(obsolete).filter(([k]) => !k.toLowerCase().startsWith(`${id}-`)));
    if (Object.keys(kept).length !== Object.keys(obsolete).length) {
        fs.writeFileSync(obsoletePath, JSON.stringify(kept));
    }
}

if (uninstall) {
    console.log('Uninstalled. Reload VS Code.');
    console.log('Note: removing the folder directly skips the extension\'s uninstall hook, so an enabled neon glow stays');
    console.log('patched into VS Code. Run "Disable Neon Glow" first, or uninstall from the Extensions view instead.');
    process.exit(0);
}

const dest = path.join(extensionsDir, dirName);
for (const file of FILES) {
    const src = path.join(__dirname, file);
    if (fs.existsSync(src)) fs.cpSync(src, path.join(dest, file), { recursive: true });
}
console.log('Installed to: ' + dest);
console.log('Reload VS Code, then pick "Vaporwave \'95" under Preferences: Color Theme.');
