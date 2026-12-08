# 🌴 ＶＡＰＯＲＷＡＶＥ '95 ── VS Code Theme ドリーム

[![Visual Studio Marketplace version](https://vsmarketplacebadges.dev/version-short/AlexSell.vaporwave-vscode.svg)](https://marketplace.visualstudio.com/items?itemName=AlexSell.vaporwave-vscode)
[![Installs](https://vsmarketplacebadges.dev/installs-short/AlexSell.vaporwave-vscode.svg)](https://marketplace.visualstudio.com/items?itemName=AlexSell.vaporwave-vscode)
[![Open VSX version](https://img.shields.io/open-vsx/v/AlexSell/vaporwave-vscode?label=Open%20VSX)](https://open-vsx.org/extension/AlexSell/vaporwave-vscode)
[![CI](https://github.com/Alextricityy/vaporwave-vscode/actions/workflows/ci.yml/badge.svg)](https://github.com/Alextricityy/vaporwave-vscode/actions/workflows/ci.yml)

> *It's always sunset in the virtual plaza...*

A **Vaporwave-inspired** colour theme for Visual Studio Code, in dark and light, with an optional **neon glow**. Drift through your code in a dusky violet haze of pastel pink, aqua, mint, lilac and sunset peach.

While [SynthWave '84](https://github.com/robb0wen/synthwave-vscode) channels the hot neon and chrome of the synthwave scene, **Vaporwave '95** draws from the softer, more surreal side — think **marble busts, palm trees, Japanese text, Windows 95, and infinite shopping malls**.

![Vaporwave '95 with the neon glow enabled](images/screenshot-dark-glow.png)

| Without the glow | Vaporwave '95 Light |
|---|---|
| ![Vaporwave '95 without the glow](images/screenshot-dark.png) | ![Vaporwave '95 Light](images/screenshot-light.png) |

---

## 📦 Installation

1. Install **Vaporwave '95** from the Extensions view (`Ctrl+Shift+X`), or run `code --install-extension AlexSell.vaporwave-vscode`.
2. `Ctrl+Shift+P` (or `Cmd+Shift+P` on Mac) → **Preferences: Color Theme** → **Vaporwave '95** or **Vaporwave '95 Light**.

The themes work everywhere VS Code does, including vscode.dev and remote windows.

### Cursor, VSCodium, Windsurf

These install from [Open VSX](https://open-vsx.org/extension/AlexSell/vaporwave-vscode), where Vaporwave '95 is listed too. Search for **Vaporwave '95** in the Extensions view, or run `cursor --install-extension AlexSell.vaporwave-vscode` (`codium` or `windsurf` instead of `cursor`). Then choose the theme as in step 2 above.

### From a `.vsix` (offline)

Every [release](https://github.com/Alextricityy/vaporwave-vscode/releases/latest) has the extension as a `.vsix` file. One line downloads the newest and installs it. In PowerShell:

```powershell
iwr https://github.com/Alextricityy/vaporwave-vscode/releases/latest/download/vaporwave-vscode.vsix -OutFile vaporwave-vscode.vsix; code --install-extension vaporwave-vscode.vsix
```

On macOS or Linux:

```bash
curl -fLO https://github.com/Alextricityy/vaporwave-vscode/releases/latest/download/vaporwave-vscode.vsix && code --install-extension vaporwave-vscode.vsix
```

In Cursor, VSCodium or Windsurf, use `cursor`, `codium` or `windsurf` instead of `code`. Or download the file yourself and pick it from the Extensions view: **⋯** → **Install from VSIX...**. Then choose the theme as in step 2 above.

A `.vsix` install doesn't update itself: run the line again after a new release.

### ✨ Enable Neon Glow (optional, dark theme only)

The glow adds a soft neon text-shadow to syntax tokens and some UI chrome. VS Code has no API for this, so, like SynthWave '84's Neon Dreams, the extension patches VS Code's own `workbench.html`. **Use at your own risk.**

1. `Ctrl+Shift+P` → **Vaporwave '95: Enable Neon Glow ネオン**
2. Click **Quit VS Code** when prompted, then reopen it. A full restart is needed: **Reload Window** isn't enough, and makes VS Code report the installation as corrupt until it restarts.

The glow only shows while **Vaporwave '95** (dark) is the active theme; switch to any other theme and it switches itself off.

- **Turning it off:** **Vaporwave '95: Disable Neon Glow** restores VS Code's files exactly.
- **VS Code updates** replace the patched files. Vaporwave '95 notices on the next start and offers to re-apply the glow.
- **Uninstalling** the extension removes the glow automatically the next time VS Code starts.

---

## ⚙️ Configuration

In your user `settings.json`:

```jsonc
{
    // Glow strength: 0 = off, 0.45 = default, 1.0 = maximum
    "vaporwave95.brightness": 0.45,

    // Turn off the token glow but keep the neon UI styling
    "vaporwave95.disableGlow": false
}
```

When either setting changes, Vaporwave '95 offers to re-apply the glow; restart VS Code afterwards. Both are user-level settings only, so a workspace can't change them.

---

## ✨ Colour Palette

| Role | Dark | Light | Glow |
|------|------|-------|------|
| **Keywords** | 🟣 Lilac `#bf8bff` | `#7438cf` | Violet bloom |
| **Strings** | 🟢 Mint `#8af5c8` | `#0b7a55` | Seafoam glow |
| **Functions** | 🔵 Aqua `#62d6ff` | `#0a71a0` | Sky glow |
| **Numbers/Tags** | 🩷 Pink `#ff8ad8` | `#b8288a` | Pink neon |
| **Classes/Types** | 🟡 Lemon `#fff0a6` | `#8a6200` | Warm glow |
| **Parameters** | 🍑 Sunset Peach `#ffbfa3` | `#ac4818` | Sunset bloom |
| **Properties** | 💠 Periwinkle `#c7b8ff` | `#4f43b4` | Frost glow |
| **Background** | 🌌 Dusk Violet `#241a36` | `#fbf7ff` | — |
| **Foreground** | ☁️ Lavender `#e6dcf7` | `#3a2d58` | — |
| **Comments** | 🌫️ Dusty Lavender `#8b7aae` | `#76669a` | — |

Accents follow the classic vaporwave palette (pink, cyan, mint, purple, yellow), softened toward pastels on a dusky violet base rather than near-black, which reads as synthwave. In the dark theme every syntax colour has at least 6.5:1 contrast on the background (comments 4.3:1); in the light theme at least 5:1 (comments 4.8:1).

---

## 🎯 Language Focus

The theme is tuned for **JavaScript**, **TypeScript**, **JSX/TSX**, **JSON**, **CSS**, **HTML** and **Markdown**. Other languages use sensible defaults but may not have the same level of fine-tuning.

### Token Colour Mapping (JS/TS)

| Token | Colour | Example |
|-------|--------|---------|
| `const`, `let`, `var`, `function`, `class`, `if`, `for`, `async`, `await`, `import`, `export` | Lilac (italic) | `const` |
| String literals, template strings | Mint | `"hello"` |
| Function names, method calls | Aqua | `fetchData()` |
| Numbers, `true`, `false`, `null`, `undefined` | Pink | `42`, `true` |
| Class names, type annotations | Lemon | `Promise`, `string` |
| Parameters | Peach (italic) | `(req, res)` |
| Property access, object keys | Periwinkle | `obj.name` |
| `this`, `super` | Pink (italic) | `this` |
| Arrow functions `=>` | Pink | `=>` |
| Operators `+`, `-`, `===` | Aqua | `===` |
| Comments | Dusty lavender (italic) | `// todo` |
| Punctuation | Lavender | `{ } ( )` |

---

## 🔧 Troubleshooting

### "Your Code installation appears to be corrupt" warning
The extension updates VS Code's stored checksum for `workbench.html`, but VS Code only reads it at startup. Quit VS Code completely (all windows) and reopen it, and the warning goes away. If it persists, run **Disable Neon Glow** and restart.

### "VS Code's install folder isn't writable" error
VS Code's default per-user install doesn't need this. Otherwise:
- **Windows, system-wide install**: right-click VS Code → **Run as administrator**, enable the glow, then go back to running it normally.
- **macOS**: make sure VS Code is in `/Applications`, not running from a disk image or Downloads. If macOS still refuses, allow Visual Studio Code under **System Settings → Privacy & Security → App Management**.
- **Linux**: Snap and Flatpak installs are read-only, so the glow isn't available there (the themes work fine). Use the `.deb`, `.rpm` or `.tar.gz` package, or give your user write access to the install folder.

### The glow commands do nothing in vscode.dev
The glow needs desktop VS Code; in the browser the commands only explain this. The themes work normally.

### Compatibility
The glow is tested on VS Code 1.60 and 1.148 on Windows. It also patches VSCodium and other VS Code builds that keep the standard install layout, but those, macOS and Linux haven't been tested yet: please [open an issue](https://github.com/Alextricityy/vaporwave-vscode/issues) if something goes wrong.

---

## 🛠️ Development

No dependencies and no build step: the files in the repo are the extension as shipped. Needs Node.js.

```bash
npm run check            # package.json paths, themes parse, contrast, glow colours, light theme up to date
npm test                 # enable/disable round trips against real VS Code workbench files
npm run build-light      # regenerate the light theme from the dark one (edit the dark theme + scripts/build-light.js)
npm run make-icon        # redraw images/icon.png
npm run install-local    # copy the extension into ~/.vscode/extensions, then reload VS Code
npm run uninstall-local  # remove it again (run Disable Neon Glow first)
npx @vscode/vsce package # build a .vsix
```

---

## 🙏 Credits

Inspired by and architecturally modelled after [SynthWave '84](https://github.com/robb0wen/synthwave-vscode) by Robb Owen.

The vaporwave aesthetic draws from the wider culture of artists, musicians, and internet communities who created and defined the genre.

---

## 📄 License

[MIT](LICENSE)

---

> *ＩＴ＇Ｓ  ＡＬＬ  ＩＮ  ＹＯＵＲ  ＨＥＡＤ*
