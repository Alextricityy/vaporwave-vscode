// Helpers shared by the dev scripts.

// Parse JSONC (comments and trailing commas allowed), as VS Code does for themes.
function parseJsonc(text) {
    let out = '';
    let inString = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (inString) {
            out += c;
            if (c === '\\') out += text[++i];
            else if (c === '"') inString = false;
        } else if (c === '"') {
            inString = true;
            out += c;
        } else if (text.startsWith('//', i)) {
            while (i < text.length && text[i] !== '\n') i++;
            out += '\n';
        } else if (text.startsWith('/*', i)) {
            i = text.indexOf('*/', i) + 1;
        } else {
            out += c;
        }
    }
    return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
}

// WCAG 2 contrast ratio between two #rrggbb colours.
function contrast(a, b) {
    const lum = (hex) => {
        const [r, g, b2] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
            .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b2;
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

module.exports = { parseJsonc, contrast };
