# Changelog

## Unreleased

### Added
- Each GitHub release has the `.vsix` attached, and the README explains installing from it.
- The README covers Cursor, VSCodium and Windsurf, which install from Open VSX.
- README badges for the Marketplace version and CI.

## 1.0.0

First Marketplace release.

### Added
- **Vaporwave '95 Light**, a light variant with the same palette darkened for contrast on a pale lavender background (generated from the dark theme, so they stay in sync).
- The extension notices when the neon glow needs re-applying (after a VS Code update replaces the patched files, after an extension update, or when a glow setting changes) and offers to do it.
- Uninstalling the extension removes the glow from VS Code's files automatically.
- Clearer errors when the install folder can't be written: run as administrator (Windows), App Management (macOS), and Snap/Flatpak (Linux).
- Works in vscode.dev and github.dev (themes only; the glow commands explain that the glow needs desktop VS Code).
- Marketplace icon, screenshots and changelog.

### Fixed
- On older VS Code versions (such as 1.60), which use MD5 checksums, enabling the glow made VS Code report the installation as corrupt.
- Enabling the glow reformatted VS Code's `product.json`. Now only the one checksum value changes, and disabling restores the file byte for byte.

## 0.2.0

### Changed
- The glow is loaded from a separate script next to `workbench.html` instead of being inlined, so VS Code's Content Security Policy no longer needs `'unsafe-inline'`.
- Enable and Disable keep VS Code's checksum for `workbench.html` up to date, so it doesn't report the installation as corrupt after a full restart.
- Disable cleans up the 0.1 inline injection and its CSP change.

## 0.1.0

- Initial release: the Vaporwave '95 dark theme and the optional neon glow.
