# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

**Vaporwave '95** is a VS Code colour theme extension (dark and light) with an optional "neon glow" that is injected into VS Code's own workbench. It is modelled on SynthWave '84's "Neon Dreams". There are no npm dependencies and no build step. The files in the repo are the extension as shipped.

## Commands

```bash
npm run check             # package.json paths, themes parse, token contrast, glow colours match theme, light theme up to date, JS syntax
npm test                  # patch.js round trips against fixture installs (test/fixtures/vscode-<version>)
npm run build-light       # regenerate themes/vaporwave-light-color-theme.json from the dark theme
npm run make-icon         # redraw images/icon.png
npm run install-local     # copy the extension into ~/.vscode/extensions/<publisher>.<name>-<version>
npm run uninstall-local   # remove it again
npx @vscode/vsce package  # build a .vsix (vsce is not a dependency)
```

- `install-local` copies only `package.json`, `README.md`, `CHANGELOG.md`, `LICENSE`, `src/`, `themes/` and `images/icon.png`. It deletes other installed versions of this extension and clears this extension's entries from `~/.vscode/extensions/.obsolete`; otherwise VS Code would hide a reinstalled folder. Set `VSCODE_EXTENSIONS` to target a different extensions folder. Any argument other than `--uninstall` prints usage and does nothing. Reload VS Code after installing.
- Run `code --list-extensions --show-versions` to confirm VS Code has picked up the install.
- `npm test` needs no VS Code: `src/patch.js` has no `vscode` dependency. Set `VAPORWAVE_TEST_APP_ROOTS` (path-delimiter separated `resources/app` folders) to also run the round trips against copies of real installs. Never test against the live install.
- To test in a real VS Code without touching the live one, download a portable build (`https://update.code.visualstudio.com/<version>/win32-x64-archive/stable`) and launch it with `--user-data-dir` and `--extensions-dir` pointing at scratch folders. `--remote-debugging-port` lets you inspect the workbench DOM over CDP.
- `.vscodeignore` keeps dev files (scripts, tests, screenshots, CLAUDE.md) out of the `.vsix`; only `images/icon.png` from `images/` is shipped.
- CI (`.github/workflows/ci.yml`) runs check, test and `vsce package` on Linux, Windows and macOS.
- Releases (`.github/workflows/release.yml`): publishing a GitHub release for tag `v<version>` (it must match `package.json`) runs check and test on the tag, packages it, and attaches `vaporwave-vscode-<version>.vsix` and `vaporwave-vscode.vsix`. The unversioned copy keeps `releases/latest/download/vaporwave-vscode.vsix`, the README's one-line VSIX install, pointing at the newest. Then it publishes the same `.vsix` to Open VSX (for Cursor, VSCodium and Windsurf) when the repo has an `OVSX_PAT` secret (an Open VSX access token for the `AlexSell` namespace), skipping a version that's already there. Run the workflow by hand with a tag to do the same for an older release. It does the same for the VS Code Marketplace when there's a `VSCE_PAT` secret (an Azure DevOps token with the Marketplace > Manage scope); there isn't one yet, so Marketplace releases are uploaded by hand. The job can write release assets, so `@vscode/vsce` and `ovsx` are pinned to exact versions (the `VSCE` and `OVSX` env values; bump them on purpose), checkout keeps no git credentials, and `GH_TOKEN` is given only to the upload step. The repo has no `OVSX_PAT` secret yet (checked 2026-12-14), so Open VSX releases are still uploaded by hand.

## Architecture

1. **Themes: `themes/vaporwave-color-theme.json`** (dark, the source of truth) and **`themes/vaporwave-light-color-theme.json`** (generated). Declarative JSONC themes that work without the glow. Never edit the light theme by hand: `scripts/build-light.js` copies the dark theme's text, swapping every colour through its `PALETTE` (plus `KEY_OVERRIDES` for terminal black/white, shadows and text on accent backgrounds). A dark colour missing from `PALETTE` is an error. `npm run check` fails if the light theme is stale or any token colour is below 4.5:1 contrast (comments 4.0:1).

2. **Patching: `src/patch.js`.** Everything that reads or writes VS Code's install folder, given an `appRoot` (`resources/app`). No `vscode` dependency.
   - **`enable`** copies `src/glow.js` to `vaporwave95-glow.js` next to `workbench.html`, under `appRoot/out/vs/code/{electron-browser|electron-sandbox}/workbench/`. It substitutes the settings into the copy and inserts `<!-- vaporwave95-start --><script src="vaporwave95-glow.js"></script><!-- vaporwave95-end -->` before `</html>`, using the file's own line ending. A same-directory script is allowed by the workbench CSP (`script-src 'self'`), so the CSP is not modified.
   - After each write it sets `product.json` → `checksums["vs/code/.../workbench.html"]` to the new file's hash, base64 with `=` padding stripped. The algorithm matches the existing value: **MD5** (22 chars) on older VS Code such as 1.60, **SHA-256** (43 chars) on newer. Only that value is replaced in the text. Re-serialising would reformat the file, because VS Code writes short arrays on one line. This prevents the "installation is corrupt" warning, but only after a **full restart**: the main process `require`s `product.json` once at launch, so Reload Window still checks against the old checksum.
   - **`disable`** removes exactly what `enable` added, so `workbench.html` and `product.json` return to their original bytes. It also cleans up v0.1's inline injection and its `'unsafe-inline'` CSP patch.
   - **`status`** returns `missing` / `off` / `stale` / `current`. `stale` means the installed script differs from what `enable` would write now (extension updated or settings changed).
   - **`appRootsFromExecPath`** finds the install from the executable for the uninstall hook. Windows: `<install>/Code.exe` with `<install>/<commit>/resources/app` (or `<install>/resources/app` on older builds). macOS: `Contents/MacOS/<exe>` with `Contents/Resources/app`. Linux: `<install>/resources/app`.

3. **Commands: `src/extension.js`.** Runs in the extension host. `extensionKind: ["ui"]` is required because it must patch the local VS Code install. It activates `onStartupFinished`. If the glow is wanted (`globalState` key `vaporwave95.glowWanted`) but `status` is `off` (a VS Code update replaced the files) or `stale`, it offers to re-apply. It does the same when a `vaporwave95.*` setting changes. It never patches without a click. Enable and Disable prompt **Quit VS Code**, not a reload (see the checksum note above).

4. **Uninstall hook: `src/uninstall.js`** (`"vscode:uninstall"` in package.json). VS Code forks it from its own executable on the next start after the extension is uninstalled, with no `vscode` API and a 5 s timeout. It runs `patch.disable` on every appRoot found from `process.execPath`.

5. **Web: `src/browser.js`** (`"browser"` in package.json). In vscode.dev/github.dev the themes work and the glow commands only explain that the glow needs desktop VS Code.

6. **Glow runtime: `src/glow.js`.** This runs in the workbench renderer, not the extension host, so the `vscode` API is not available. It reads Monaco's `<style class="vscode-tokens-styles">`, which contains rules like `.mtkN { color: #hex; }`. For classes whose colour is in `GLOW_COLORS` it writes `text-shadow` rules into `#vaporwave95-glow`, and it writes UI styling into `#vaporwave95-chrome`. Both are emptied unless every `GLOW_COLORS` key appears in the token styles. This is how it detects that the dark Vaporwave '95 theme is active: the light theme's colours differ, so the glow switches off there. A `MutationObserver` on `<head>` re-runs this on theme changes. `update()` exits early when the token CSS hasn't changed, which stops the script's own style writes from re-triggering the observer.

### Invariants
- The keys of `GLOW_COLORS` in `src/glow.js` must be token `foreground` colours in the dark theme. Glow and theme detection both depend on this, and `npm run check` enforces it.
- The placeholders `/*BRIGHTNESS_PLACEHOLDER*/ <number>` and `/*DISABLE_GLOW_PLACEHOLDER*/ <bool>` in `glow.js` are found by regex in `patch.js` (`buildGlowScript`). Keep that exact form.
- Settings values become JavaScript source in the workbench, so `patch.normalizeSettings` coerces them to a number in [0, 1] and a boolean. Both settings are `"scope": "application"` so workspace settings can't supply them. Keep both protections.
- `enable` followed by `disable` must leave `workbench.html` and `product.json` byte-identical. `npm test` checks this against real files from VS Code 1.60 (LF, MD5) and 1.148 (CRLF, SHA-256). `.gitattributes` keeps the fixtures' bytes exact.
- `engines.vscode` is `^1.60.0` because the glow, the checksum handling and the startup prompt were verified end to end on 1.60 and 1.148. Don't raise the floor without reason, and re-test on the oldest version if `patch.js` or `glow.js` changes how they find things.
