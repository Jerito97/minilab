// Gentle automatic correction, computed once per photo from a small copy.
// Levels (from the histogram), gray-world white balance and exposure,
// each one softened and clamped so it never looks over-processed.

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;

export function analyze(source) {
  const S = 256;
  const w0 = source.width || source.naturalWidth, h0 = source.height || source.naturalHeight;
  const k = S / Math.max(w0, h0);
  const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const n = w * h;

  // 1. levels from the luminance histogram
  const hist = new Uint32Array(256);
  for (let i = 0; i < px.length; i += 4) {
    hist[Math.round(0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2])]++;
  }
  const pct = (p) => {
    const target = n * p; let acc = 0;
    for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= target) return i / 255; }
    return 1;
  };
  const lo = pct(0.004), hi = pct(0.996);
  const black = clamp(lo * 0.7, 0, 0.08);
  const white = clamp(lerp(1, hi, 0.7), 0.82, 1);

  // 2. white balance (gray world over mid-tone, not-too-saturated pixels)
  let sr = 0, sg = 0, sb = 0, cnt = 0;
  const norm = v => clamp((v / 255 - black) / (white - black), 0, 1);
  for (let i = 0; i < px.length; i += 4) {
    const r = norm(px[i]), g = norm(px[i + 1]), b = norm(px[i + 2]);
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (l < 0.12 || l > 0.92 || sat > 0.45) continue;
    sr += r; sg += g; sb += b; cnt++;
  }
  let gain = [1, 1, 1];
  if (cnt > n * 0.05) {
    const ar = sr / cnt, ag = sg / cnt, ab = sb / cnt, avg = (ar + ag + ab) / 3;
    // softer for strong casts (sunsets, neon): we only nudge
    const cast = Math.max(Math.abs(ar - avg), Math.abs(ab - avg)) / Math.max(avg, 1e-3);
    const strength = cast > 0.25 ? 0.35 : 0.6;
    gain = [avg / ar, avg / ag, avg / ab].map(x => clamp(1 + (x - 1) * strength, 0.9, 1.1));
    const lg = 0.2126 * gain[0] + 0.7152 * gain[1] + 0.0722 * gain[2];
    gain = gain.map(x => x / lg);
  }

  // 3. exposure: move the median toward a pleasant mid-tone
  const lums = new Float32Array(n);
  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    const r = clamp(norm(px[i]) * gain[0], 0, 1), g = clamp(norm(px[i + 1]) * gain[1], 0, 1), b = clamp(norm(px[i + 2]) * gain[2], 0, 1);
    lums[j] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  lums.sort();
  const median = clamp(lums[n >> 1], 0.02, 0.98);
  let gamma = Math.log(0.46) / Math.log(median);
  gamma = Math.pow(gamma, 0.5);           // only half way there
  gamma = clamp(gamma, median < 0.15 ? 0.78 : 0.72, 1.3);

  return { black, white, gain, gamma };
}

export const NEUTRAL_FIX = { black: 0, white: 1, gain: [1, 1, 1], gamma: 1 };
