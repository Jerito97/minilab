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
  const black = clamp(lo * 0.72, 0, 0.22);
  const white = clamp(lerp(1, hi, 0.75), 0.5, 1);

  // 2. white balance. Pixels that are already close to gray say the most
  // about the light, so they weigh more; a second pass refines the guess.
  const norm = v => clamp((v / 255 - black) / (white - black), 0, 1);
  let gain = [1, 1, 1], trust = 0;
  for (let pass = 0; pass < 3; pass++) {
    let sr = 0, sg = 0, sb = 0, sw = 0;
    for (let i = 0; i < px.length; i += 4) {
      const r = norm(px[i]) * gain[0], g = norm(px[i + 1]) * gain[1], b = norm(px[i + 2]) * gain[2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      if (max < 0.1 || max > 0.97) continue;
      const sat = (max - min) / max;
      const wt = Math.exp(-(sat * sat) / 0.06);
      sr += r * wt; sg += g * wt; sb += b * wt; sw += wt;
    }
    if (sw < n * 0.02) break;               // nothing neutral to trust
    trust = clamp(sw / n / 0.3, 0.25, 1);   // few neutral pixels: correct less
    const avg = (sr + sg + sb) / 3;
    gain = [gain[0] * avg / sr, gain[1] * avg / sg, gain[2] * avg / sb];
  }
  // Warm light is usually wanted (sunsets, candles): undo less of it.
  const strength = (gain[0] < 1 && gain[2] > 1 ? 0.5 : 0.75) * trust;
  gain = gain.map(x => clamp(1 + (x - 1) * strength, 0.8, 1.25));
  const lg = 0.2126 * gain[0] + 0.7152 * gain[1] + 0.0722 * gain[2];
  gain = gain.map(x => x / lg);

  // 3. exposure: move the median toward a pleasant mid-tone
  const lums = new Float32Array(n);
  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    const r = clamp(norm(px[i]) * gain[0], 0, 1), g = clamp(norm(px[i + 1]) * gain[1], 0, 1), b = clamp(norm(px[i + 2]) * gain[2], 0, 1);
    lums[j] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  lums.sort();
  const median = clamp(lums[n >> 1], 0.02, 0.98);
  let gamma = Math.pow(Math.log(0.48) / Math.log(median), 0.6); // part of the way
  // a dark frame with bright lights in it is a night shot, not a mistake
  const night = median < 0.18 && pct(0.9995) > 0.85;
  gamma = clamp(gamma, night ? 0.84 : 0.6, 1.05);

  return { black, white, gain, gamma };
}

// amount 0..1 of a correction
export function scaleFix(f, t) {
  return { black: f.black * t, white: lerp(1, f.white, t), gain: f.gain.map(g => lerp(1, g, t)), gamma: lerp(1, f.gamma, t) };
}

export const NEUTRAL_FIX = { black: 0, white: 1, gain: [1, 1, 1], gamma: 1 };
