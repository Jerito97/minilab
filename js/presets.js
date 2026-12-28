// MINILAB presets.
// Every look is built here in code: a color "grade" (curves, white balance,
// hue bands, split toning, fades) that is baked into a 3D LUT, plus a few
// optical effects (vignette, bloom, halation, VHS...) done in the shader.

export const CATEGORIES = [
  { id: 'roll',   name: 'ROLL',   color: '#f2c230', ink: '#1a1408' },
  { id: 'summer', name: 'SUMMER', color: '#f07f2a', ink: '#1f0f04' },
  { id: 'bw',     name: 'B&W',    color: '#e9e6df', ink: '#111' },
  { id: 'night',  name: 'NIGHT',  color: '#2f5fb8', ink: '#f2f4ff' },
  { id: 'web',    name: 'WEB',    color: '#c9ced4', ink: '#16181b' },
];

// fx keys: vignette, soften, bloom, halation, sharpen, vhs, flash, grain
export const PRESETS = [
  { id: 'clean', name: 'Clean', cat: null, grade: {}, fx: {} },

  // ── ROLL ─────────────────────────────────────────────
  { id: 'sunday', name: 'Sunday', cat: 'roll',
    grade: { ev: 0.08, temp: 0.28, tint: -0.03, sat: 0.9, vib: 0.1, contrast: -0.12, fade: 0.035, white: 0.975,
      r: [[0, 0.015], [0.5, 0.525], [1, 1]], b: [[0, 0.03], [0.5, 0.48], [1, 0.96]],
      bands: [{ h: 28, ds: 0.92, dl: 0.015 }, { h: 110, dh: -8, ds: 0.85 }],
      shadows: ['#3d5468', 0.06], highlights: ['#ffd9a8', 0.08] },
    fx: { vignette: 0.1, soften: 0.15 } },
  { id: 'goldie', name: 'Goldie 200', cat: 'roll',
    grade: { temp: 0.42, tint: -0.1, sat: 1.12, contrast: 0.18, fade: 0.02,
      r: [[0, 0], [0.5, 0.525], [1, 1]], b: [[0, 0.025], [0.5, 0.465], [1, 0.94]],
      bands: [{ h: 50, ds: 1.2 }, { h: 210, dh: -6, ds: 1.1 }],
      highlights: ['#ffc566', 0.13] },
    fx: { vignette: 0.15 } },
  { id: 'greenhouse', name: 'Greenhouse', cat: 'roll',
    grade: { temp: -0.08, tint: 0.14, sat: 0.95, contrast: 0.15, fade: 0.03,
      g: [[0, 0.035], [0.5, 0.52], [1, 0.985]], b: [[0, 0.05], [1, 0.97]],
      bands: [{ h: 0, ds: 0.9 }, { h: 320, ds: 0.7 }, { h: 120, dh: 12, ds: 0.95 }],
      shadows: ['#2f5a4a', 0.12], highlights: ['#f2f0dc', 0.05] },
    fx: { vignette: 0.1 } },
  { id: 'birthday', name: 'Birthday 2003', cat: 'roll',
    grade: { ev: 0.1, contrast: 0.42, sat: 1.15, tint: 0.1, temp: 0.08, fade: 0.04, white: 0.965,
      shadows: ['#2a4a3a', 0.1] },
    fx: { flash: 0.35, vignette: 0.5, sharpen: 0.25, grain: 0.035 } },
  { id: 'instant', name: 'Instant', cat: 'roll',
    grade: { contrast: -0.22, fade: 0.08, white: 0.94, sat: 0.8, temp: 0.08,
      r: [[0, 0.02], [0.5, 0.52], [1, 0.98]], b: [[0, 0.06], [0.5, 0.5], [1, 0.9]],
      shadows: ['#3f7f7a', 0.14], highlights: ['#fff0c8', 0.12] },
    fx: { soften: 0.35, vignette: 0.25, bloom: 0.15 } },
  { id: 'expired', name: "Expired '98", cat: 'roll',
    grade: { ev: 0.12, contrast: -0.08, sat: 0.85, tint: -0.18, temp: 0.14, fade: 0.08, white: 0.94,
      bands: [{ h: 110, dh: -20, ds: 0.7 }, { h: 215, dh: 15, ds: 0.8 }],
      shadows: ['#7a3a6a', 0.18], highlights: ['#ffd28a', 0.15] },
    fx: { soften: 0.2, vignette: 0.3, grain: 0.05 } },
  { id: 'living70', name: "Living '70", cat: 'roll',
    grade: { temp: 0.3, sat: 0.85, contrast: 0.06, fade: 0.06, white: 0.93,
      b: [[0, 0.04], [0.5, 0.45], [1, 0.88]],
      bands: [{ h: 115, dh: -25, ds: 0.7 }, { h: 210, dh: -15, ds: 0.6 }, { h: 30, ds: 1.1 }],
      shadows: ['#5a3a1a', 0.15], highlights: ['#f5c98a', 0.12] },
    fx: { vignette: 0.25, soften: 0.15 } },

  // ── SUMMER ───────────────────────────────────────────
  { id: 'magichour', name: 'Magic Hour', cat: 'summer',
    grade: { ev: 0.05, temp: 0.5, tint: -0.05, sat: 1.08, contrast: 0.1, fade: 0.02,
      shadows: ['#6a3a2a', 0.08], highlights: ['#ffb347', 0.18] },
    fx: { bloom: 0.3, vignette: 0.12 } },
  { id: 'coastline', name: 'Coastline', cat: 'summer',
    grade: { ev: 0.18, temp: 0.05, sat: 1.08, vib: 0.25, contrast: 0.05, fade: 0.02,
      bands: [{ h: 205, dh: -12, ds: 1.2, dl: 0.03 }, { h: 180, ds: 1.2 }, { h: 40, ds: 0.9, dl: 0.04 }],
      highlights: ['#fff6e0', 0.08] },
    fx: { bloom: 0.12 } },
  { id: 'lastsun', name: 'Last Sun', cat: 'summer',
    grade: { temp: 0.42, tint: -0.18, sat: 1.12, contrast: 0.2, fade: 0.02,
      bands: [{ h: 15, ds: 1.15 }],
      shadows: ['#4a2a6a', 0.2], highlights: ['#ff8a5a', 0.18] },
    fx: { bloom: 0.2, vignette: 0.2 } },
  { id: 'popsicle', name: 'Popsicle', cat: 'summer',
    grade: { ev: 0.28, contrast: -0.38, sat: 0.72, fade: 0.13, white: 0.985, temp: 0.05,
      shadows: ['#b48aa8', 0.16], highlights: ['#fff0dc', 0.1] },
    fx: { bloom: 0.15 } },

  // ── B&W ──────────────────────────────────────────────
  { id: 'silver', name: 'Silver', cat: 'bw',
    grade: { bw: [0.3, 0.59, 0.11], contrast: 0.2, fade: 0.02 },
    fx: { vignette: 0.15 } },
  { id: 'ink', name: 'Ink', cat: 'bw',
    grade: { bw: [0.5, 0.42, 0.08], contrast: 0.65,
      m: [[0, 0], [0.15, 0.06], [0.85, 0.97], [1, 1]] },
    fx: { vignette: 0.3, sharpen: 0.25 } },
  { id: 'grit400', name: 'Grit 400', cat: 'bw',
    grade: { bw: [0.33, 0.55, 0.12], contrast: 0.35, fade: 0.04 },
    fx: { grain: 0.12, vignette: 0.2 } },
  { id: 'grandma', name: 'Grandma', cat: 'bw',
    grade: { bw: [0.3, 0.59, 0.11], contrast: -0.05, fade: 0.06, white: 0.93,
      map: [['#24160b', '#9c7449', '#f3e3c3'], 0.9] },
    fx: { vignette: 0.35, soften: 0.15 } },

  // ── NIGHT ────────────────────────────────────────────
  { id: 'halo800', name: 'Halo 800', cat: 'night',
    grade: { temp: -0.5, tint: 0.05, sat: 1.05, contrast: 0.2, fade: 0.03,
      bands: [{ h: 28, dh: -4, ds: 0.95 }],
      shadows: ['#1f5a6a', 0.24], highlights: ['#ffe0c0', 0.05] },
    fx: { halation: 1, bloom: 0.08, vignette: 0.12 } },
  { id: 'avenue', name: 'Avenue', cat: 'night',
    grade: { sat: 1.1, contrast: 0.26, temp: -0.18, tint: -0.12, fade: 0.02,
      bands: [{ h: 0, dh: -14, ds: 1.05 }, { h: 28, dh: -6, ds: 0.9 }, { h: 225, dh: 15, ds: 1.2 }, { h: 120, dh: 30, ds: 0.6 }, { h: 55, ds: 0.6 }],
      shadows: ['#1a2a6a', 0.15], highlights: ['#ff6ad5', 0.1] },
    fx: { bloom: 0.3, halation: 0.15 } },
  { id: 'blockbuster', name: 'Blockbuster', cat: 'night',
    grade: { contrast: 0.25, sat: 1.05,
      bands: [{ h: 28, ds: 1.1 }, { h: 120, dh: 45, ds: 0.7 }, { h: 225, dh: -30 }],
      shadows: ['#0f5a5a', 0.28], highlights: ['#ffa64d', 0.18] },
    fx: { vignette: 0.2, sharpen: 0.1 } },
  { id: 'lateshow', name: 'Late Show', cat: 'night',
    grade: { ev: -0.22, contrast: 0.15, sat: 0.65, fade: 0.04, white: 0.92,
      m: [[0, 0.03], [0.3, 0.24], [0.7, 0.67], [1, 0.95]],
      bands: [{ h: 115, dh: 20, ds: 0.5 }, { h: 28, ds: 0.85 }],
      shadows: ['#1d3a3a', 0.25], highlights: ['#d8c8a8', 0.06] },
    fx: { vignette: 0.45 } },

  // ── WEB ──────────────────────────────────────────────
  { id: 'digital05', name: 'Digital 2005', cat: 'web',
    grade: { ev: 0.12, temp: -0.28, tint: -0.03, sat: 1.22, contrast: 0.3,
      m: [[0, 0], [0.7, 0.8], [0.92, 1], [1, 1]],
      bands: [{ h: 215, ds: 1.2 }] },
    fx: { sharpen: 0.7, bloom: 0.15, flash: 0.15 } },
  { id: 'rewind', name: 'Rewind', cat: 'web',
    grade: { sat: 1.22, contrast: 0.1, fade: 0.06, white: 0.93, temp: 0.05, tint: -0.05,
      bands: [{ h: 0, ds: 1.2 }],
      shadows: ['#2a1a5a', 0.12], highlights: ['#ffe6a0', 0.08] },
    fx: { vhs: 1 } },
  { id: 'faded', name: 'Faded', cat: 'web',
    grade: { contrast: -0.12, sat: 0.75, fade: 0.12, white: 0.95, shadows: ['#4a5560', 0.06] },
    fx: {} },
  { id: 'coldsnap', name: 'Cold Snap', cat: 'web',
    grade: { ev: 0.08, temp: -0.6, tint: 0.03, sat: 0.8, contrast: 0.1, fade: 0.03,
      bands: [{ h: 28, ds: 0.7, dl: 0.02 }, { h: 215, ds: 1.15 }],
      shadows: ['#2a4a7a', 0.26], highlights: ['#dff0ff', 0.15] },
    fx: { vignette: 0.1 } },
  { id: 'hotelpastel', name: 'Hotel Pastel', cat: 'web',
    grade: { ev: 0.15, temp: 0.15, tint: -0.1, contrast: -0.25, sat: 0.92, fade: 0.1, white: 0.965,
      bands: [{ h: 0, dh: 12, ds: 0.85 }, { h: 55, ds: 1.2, dl: 0.03 }, { h: 120, dh: -30, ds: 0.7 },
        { h: 210, dh: -20, ds: 0.7 }, { h: 330, ds: 1.2 }],
      shadows: ['#c07890', 0.2], highlights: ['#ffe0a8', 0.18] },
    fx: {} },
];

export const PRESET_MAP = Object.fromEntries(PRESETS.map(p => [p.id, p]));

// ── grade math ──────────────────────────────────────────────

const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
function hex(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// Monotone cubic (Fritsch–Carlson) curve -> 1024-entry table
function buildCurve(pts) {
  const n = pts.length, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  const N = 1024, tab = new Float32Array(N);
  let k = 0;
  for (let j = 0; j < N; j++) {
    const x = j / (N - 1);
    while (k < n - 2 && x > xs[k + 1]) k++;
    const h = xs[k + 1] - xs[k], t = clamp01((x - xs[k]) / h);
    const t2 = t * t, t3 = t2 * t;
    tab[j] = (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k] +
      (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h * m[k + 1];
  }
  return x => tab[Math.round(clamp01(x) * (N - 1))];
}

function rgb2hsl(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}
function hue2rgb(p, q, t) {
  if (t < 0) t += 1; if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}
function hsl2rgb(h, s, l) {
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, hh = h / 360;
  return [hue2rgb(p, q, hh + 1 / 3), hue2rgb(p, q, hh), hue2rgb(p, q, hh - 1 / 3)];
}

export function makeGrade(g) {
  const ev = Math.pow(2, g.ev || 0);
  const temp = g.temp || 0, tint = g.tint || 0;
  const sat = g.sat ?? 1, vib = g.vib || 0, con = g.contrast || 0;
  const fade = g.fade || 0, white = g.white ?? 1;
  const cr = g.r && buildCurve(g.r), cg = g.g && buildCurve(g.g), cb = g.b && buildCurve(g.b);
  const cm = g.m && buildCurve(g.m);
  const bands = g.bands || [];
  const tone = (spec) => {
    if (!spec) return null;
    const c = hex(spec[0]), l = luma(...c);
    return [c[0] - l, c[1] - l, c[2] - l, spec[1]];
  };
  const sh = tone(g.shadows), hi = tone(g.highlights);
  const map = g.map && { cols: g.map[0].map(hex), amt: g.map[1] };

  return (r, g0, b) => {
    let G = g0;
    // exposure + white balance in (approx) linear light
    r = Math.pow(r, 2.2) * ev; G = Math.pow(G, 2.2) * ev; b = Math.pow(b, 2.2) * ev;
    r *= 1 + temp * 0.12; b *= 1 - temp * 0.12; G *= 1 + tint * 0.08;
    r = Math.pow(clamp01(r), 1 / 2.2); G = Math.pow(clamp01(G), 1 / 2.2); b = Math.pow(clamp01(b), 1 / 2.2);

    // hue bands
    if (bands.length) {
      let [h, s, l] = rgb2hsl(r, G, b);
      let dh = 0, ds = 1, dl = 0;
      for (const bd of bands) {
        let d = Math.abs(h - bd.h); if (d > 180) d = 360 - d;
        const w0 = clamp01(1 - d / (bd.w || 45));
        const w = w0 * w0 * (3 - 2 * w0);
        if (!w) continue;
        dh += (bd.dh || 0) * w;
        ds *= 1 + ((bd.ds ?? 1) - 1) * w;
        dl += (bd.dl || 0) * w * s;
      }
      h = (h + dh + 360) % 360; s = clamp01(s * ds); l = clamp01(l + dl);
      [r, G, b] = hsl2rgb(h, s, l);
    }

    // saturation & vibrance
    let L = luma(r, G, b);
    if (vib) {
      const sp = Math.max(r, G, b) - Math.min(r, G, b);
      const f = 1 + vib * (1 - sp);
      r = L + (r - L) * f; G = L + (G - L) * f; b = L + (b - L) * f;
    }
    if (sat !== 1) { r = L + (r - L) * sat; G = L + (G - L) * sat; b = L + (b - L) * sat; }

    // black & white
    if (g.bw) { const v = r * g.bw[0] + G * g.bw[1] + b * g.bw[2]; r = G = b = v; }

    // contrast S-curve
    if (con) {
      const sc = x => { x = clamp01(x); return x + con * (x * x * (3 - 2 * x) - x); };
      r = sc(r); G = sc(G); b = sc(b);
    }
    if (cm) { r = cm(r); G = cm(G); b = cm(b); }
    if (cr) r = cr(r); if (cg) G = cg(G); if (cb) b = cb(b);

    // gradient map (sepia etc.)
    if (map) {
      const v = clamp01(luma(r, G, b)), c = map.cols;
      const t = v * 2, i = t < 1 ? 0 : 1, f = t - i;
      const m = [0, 1, 2].map(k => c[i][k] + (c[i + 1][k] - c[i][k]) * f);
      r += (m[0] - r) * map.amt; G += (m[1] - G) * map.amt; b += (m[2] - b) * map.amt;
    }

    // split toning
    L = clamp01(luma(r, G, b));
    if (sh) { const w = (1 - L) * (1 - L) * sh[3] * 1.6; r += sh[0] * w; G += sh[1] * w; b += sh[2] * w; }
    if (hi) { const w = L * L * hi[3] * 1.6; r += hi[0] * w; G += hi[1] * w; b += hi[2] * w; }

    // fade / white point
    r = fade + clamp01(r) * (white - fade);
    G = fade + clamp01(G) * (white - fade);
    b = fade + clamp01(b) * (white - fade);
    return [r, G, b];
  };
}

export const LUT_SIZE = 33;
const lutCache = new Map();
// Returns Uint8Array RGBA LUT data, laid out for a 3D texture (r fastest).
export function lutFor(preset) {
  if (lutCache.has(preset.id)) return lutCache.get(preset.id);
  const N = LUT_SIZE, f = makeGrade(preset.grade || {});
  const data = new Uint8Array(N * N * N * 4);
  let i = 0;
  for (let bz = 0; bz < N; bz++) for (let gy = 0; gy < N; gy++) for (let rx = 0; rx < N; rx++) {
    const o = f(rx / (N - 1), gy / (N - 1), bz / (N - 1));
    data[i++] = Math.round(clamp01(o[0]) * 255);
    data[i++] = Math.round(clamp01(o[1]) * 255);
    data[i++] = Math.round(clamp01(o[2]) * 255);
    data[i++] = 255;
  }
  lutCache.set(preset.id, data);
  return data;
}
