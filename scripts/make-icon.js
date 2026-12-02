// Draws images/icon.png (the Marketplace icon, 128×128): a striped vaporwave
// sun setting over a neon grid, on a rounded dusk-violet tile. No
// dependencies: renders at 4× and averages down for anti-aliasing, then
// writes the PNG with zlib.
//
//   node scripts/make-icon.js [size]     (default 128; try 512 for a preview)

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SIZE = Number(process.argv[2]) || 128;
const SS = 4; // supersampling factor
const N = SIZE * SS;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

const SKY_TOP = hex('#19122a');
const SKY_HORIZON = hex('#4a2a6b');
const FLOOR = hex('#1e1630');
const SUN_TOP = hex('#fff0a6');
const SUN_MID = hex('#ffbfa3');
const SUN_BOTTOM = hex('#ff8ad8');
const GRID = hex('#ff8ad8');
const HORIZON_GLOW = hex('#62d6ff');

// Geometry in unit coordinates (0..1 across the tile).
const RADIUS = 0.22;    // corner radius of the tile
const HORIZON = 0.64;
const SUN = { x: 0.5, y: 0.47, r: 0.27 };

function sample(u, v) {
    // Rounded-square mask: outside is transparent.
    const dx = Math.max(Math.abs(u - 0.5) - (0.5 - RADIUS), 0);
    const dy = Math.max(Math.abs(v - 0.5) - (0.5 - RADIUS), 0);
    if (dx * dx + dy * dy > RADIUS * RADIUS) return null;

    if (v < HORIZON) {
        let c = mix(SKY_TOP, SKY_HORIZON, clamp01(v / HORIZON) ** 1.5);
        const d = Math.hypot(u - SUN.x, v - SUN.y);
        if (d < SUN.r) {
            // Gradient top→bottom, with slats cut out of the lower half that
            // get thicker towards the horizon.
            const t = clamp01((v - (SUN.y - SUN.r)) / (2 * SUN.r));
            const sun = t < 0.5 ? mix(SUN_TOP, SUN_MID, t * 2) : mix(SUN_MID, SUN_BOTTOM, (t - 0.5) * 2);
            const below = v - SUN.y;
            let cut = false;
            if (below > -0.02) {
                const band = 0.05;
                const phase = ((below + 0.02) % band) / band;
                const gap = 0.12 + 0.5 * clamp01((below + 0.02) / (SUN.r * 1.2));
                cut = phase < gap;
            }
            if (!cut) c = sun;
        } else if (d < SUN.r + 0.08) {
            // Soft halo around the sun.
            c = mix(c, SUN_BOTTOM, 0.35 * (1 - (d - SUN.r) / 0.08) ** 2);
        }
        return c;
    }

    // Floor: perspective grid. Depth z grows towards the horizon.
    const y = v - HORIZON;
    let c = FLOOR;
    const z = 0.06 / Math.max(y, 1e-4);
    const lineW = 0.045;
    const horizontal = Math.abs((z % 1) - 0.5) > 0.5 - lineW * z * 2.2;
    const x = (u - 0.5) * z * 6;
    const vertical = Math.abs((x % 1 + 1) % 1 - 0.5) > 0.5 - lineW * z * 1.4;
    const fade = clamp01(y / 0.05);
    if (horizontal || vertical) c = mix(FLOOR, GRID, 0.9 * fade);
    // Cyan line along the horizon.
    if (y < 0.012) c = HORIZON_GLOW;
    else if (y < 0.05) c = mix(c, HORIZON_GLOW, 0.4 * (1 - y / 0.05));
    return c;
}

const rgba = Buffer.alloc(SIZE * SIZE * 4);
for (let py = 0; py < SIZE; py++) {
    for (let px = 0; px < SIZE; px++) {
        let r = 0, g = 0, b = 0, a = 0;
        for (let sy = 0; sy < SS; sy++) {
            for (let sx = 0; sx < SS; sx++) {
                const c = sample((px * SS + sx + 0.5) / N, (py * SS + sy + 0.5) / N);
                if (!c) continue;
                r += c[0]; g += c[1]; b += c[2]; a++;
            }
        }
        const i = (py * SIZE + px) * 4;
        if (a) {
            rgba[i] = Math.round(r / a);
            rgba[i + 1] = Math.round(g / a);
            rgba[i + 2] = Math.round(b / a);
        }
        rgba[i + 3] = Math.round((a / (SS * SS)) * 255);
    }
}

// PNG encoding: signature, IHDR, IDAT (filter byte 0 per row), IEND.
const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});
const crc32 = (buf) => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y++) rgba.copy(raw, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
]);

const out = path.join(__dirname, '..', 'images', SIZE === 128 ? 'icon.png' : `icon-${SIZE}.png`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, png);
console.log(`Wrote ${path.relative(process.cwd(), out)} (${png.length} bytes)`);
