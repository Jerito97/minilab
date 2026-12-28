// Text printed on top of the picture: the orange date stamp and the
// lab code / edge markings of the frames. Drawn with canvas 2D at the
// final (full resolution) size, then used as textures by the engine.

export const LABEL_FONT = '"Label", ui-rounded, system-ui, sans-serif';
export const PRINT_FONT = '"Print", "Arial Narrow", system-ui, sans-serif';

// seven-segment digit map: a b c d e f g
const SEG = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd',
  6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcfgd',
};

function drawSegments(ctx, ch, x, h) {
  const w = h * 0.5, t = h * 0.13, gap = t * 0.18;
  const half = h / 2;
  const bar = (x0, y0, x1, y1) => {
    ctx.beginPath();
    ctx.lineWidth = t; ctx.lineCap = 'round';
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  };
  const L = x + t / 2, R = x + w - t / 2, T = t / 2, M = half, B = h - t / 2;
  const segs = SEG[ch] || '';
  for (const s of segs) {
    switch (s) {
      case 'a': bar(L + gap, T, R - gap, T); break;
      case 'b': bar(R, T + gap, R, M - gap); break;
      case 'c': bar(R, M + gap, R, B - gap); break;
      case 'd': bar(L + gap, B, R - gap, B); break;
      case 'e': bar(L, M + gap, L, B - gap); break;
      case 'f': bar(L, T + gap, L, M - gap); break;
      case 'g': bar(L + gap, M, R - gap, M); break;
    }
  }
  return w;
}

// "'26 12 18" in glowing orange LED digits
export function dateStamp(date, h) {
  h = Math.max(8, Math.round(h));
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const text = `'${yy} ${mm} ${dd}`;
  const pad = h * 0.6, adv = h * 0.66, space = h * 0.42, apos = h * 0.3;
  let width = pad * 2;
  for (const c of text) width += c === ' ' ? space : c === "'" ? apos : adv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(width + h * 0.3); cv.height = Math.ceil(h + pad * 2);
  const ctx = cv.getContext('2d');
  ctx.translate(pad, pad);
  ctx.transform(1, 0, -0.1, 1, h * 0.1, 0); // slant
  const paint = (color, blur, alpha) => {
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(255,70,0,0.9)'; ctx.shadowBlur = blur;
    let x = 0;
    for (const c of text) {
      if (c === ' ') { x += space; continue; }
      if (c === "'") {
        ctx.lineWidth = h * 0.12; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + h * 0.14, h * 0.06); ctx.lineTo(x + h * 0.08, h * 0.26); ctx.stroke();
        x += apos; continue;
      }
      drawSegments(ctx, c, x, h); x += adv;
    }
    ctx.restore();
  };
  paint('#ff6a10', h * 0.45, 0.55);
  paint('#ff7d1f', h * 0.12, 1);
  paint('#ffc27a', 0, 0.35);
  return cv;
}

// single-line text label, optionally rotated 90° (for vertical film edges)
export function textLabel(text, h, color, { weight = 700, font: family = LABEL_FONT, vertical = false, spacing = 0.08, alpha = 1 } = {}) {
  h = Math.max(6, Math.round(h));
  const m = document.createElement('canvas').getContext('2d');
  const font = `${weight} ${h}px ${family}`;
  m.font = font;
  const letter = h * spacing;
  const tw = Math.ceil(m.measureText(text).width + letter * text.length);
  const W = tw + 4, H = Math.ceil(h * 1.35);
  const cv = document.createElement('canvas');
  cv.width = vertical ? H : W; cv.height = vertical ? W : H;
  const ctx = cv.getContext('2d');
  if (vertical) { ctx.translate(H, 0); ctx.rotate(Math.PI / 2); }
  ctx.font = font; ctx.fillStyle = color; ctx.globalAlpha = alpha;
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) { ctx.letterSpacing = `${letter}px`; ctx.fillText(text, 2, H / 2); }
  else {
    let x = 2;
    for (const c of text) { ctx.fillText(c, x, H / 2); x += ctx.measureText(c).width + letter; }
  }
  return cv;
}

export function labCodeText(order, date) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `MINILAB · ${String(order).padStart(4, '0')} · ${dd}/${mm}`;
}

// Returns [{key, make: () => canvas, rect:{x,y,w,h}}] in full-res pixels.
// rect w/h are derived from the canvas size so text keeps its proportions.
export function overlaySpecs(L, opts) {
  const out = [];
  const P = L.photo, short = Math.min(P.w, P.h);
  if (opts.date) {
    const h = short * 0.042;
    out.push({
      key: `date|${opts.dateValue.toDateString()}|${Math.round(h)}`,
      make: () => dateStamp(opts.dateValue, h),
      place: (cv) => {
        // the canvas has glow padding around the digits (0.6h each side)
        const sc = h / Math.max(8, Math.round(h)), w = cv.width * sc, hh = cv.height * sc;
        return { x: P.x + P.w - short * 0.02 - w, y: P.y + P.h - short * 0.012 - hh, w, h: hh };
      },
    });
  }
  const u = L.unit;
  if (L.frame === 'polaroid' && opts.labCode) {
    const h = u * 0.026, text = opts.labText;
    out.push({
      key: `pol|${text}|${Math.round(h)}`,
      make: () => textLabel(text, h, '#77716a', { spacing: 0.1 }),
      place: (cv) => {
        const sc = h / Math.round(h), w = cv.width * sc, hh = cv.height * sc;
        const bottomTop = P.y + P.h, bottomH = L.outH - bottomTop;
        return { x: P.x + P.w - w, y: bottomTop + bottomH * 0.55 - hh / 2, w, h: hh };
      },
    });
  }
  if (L.frame === 'negative') {
    const h = u * 0.029, color = '#f0a23c';
    const V = L.portrait;
    const edge = (text, key, where) => out.push({
      key: `neg|${key}|${text}|${V}|${Math.round(h)}`,
      make: () => textLabel(text, h, color, { font: PRINT_FONT, vertical: V, spacing: 0.14, alpha: 0.9 }),
      place: (cv) => {
        const sc = h / Math.round(h), w = cv.width * sc, hh = cv.height * sc;
        const c = u * 0.0235; // center of the outer strip, from the film edge
        if (!V) {
          const y = where === 'end' ? L.outH - c - hh / 2 : c - hh / 2;
          const x = where === 'end' ? L.outW - u * 0.12 - w : u * 0.12;
          return { x, y, w, h: hh };
        }
        const x = where === 'end' ? L.outW - c - w / 2 : c - w / 2;
        const y = where === 'end' ? L.outH - u * 0.12 - hh : u * 0.12;
        return { x, y, w, h: hh };
      },
    });
    edge(`${opts.frameNo}          ${opts.frameNo}A`, 'num', 'start');
    if (opts.labCode) edge(opts.labText, 'lab', 'end');
  }
  return out;
}
