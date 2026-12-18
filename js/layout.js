// Computes where the photo sits inside the final print (frame + crop),
// in full-resolution pixels.

export const CROPS = {
  original: null,
  '1:1': 1,
  '4:5': 4 / 5,
  '9:16': 9 / 16,
};

const MAX_OUT_PIXELS = 48e6;

function margins(frame, portrait) {
  if (frame === 'polaroid') return { t: 0.06, r: 0.06, b: 0.22, l: 0.06 };
  if (frame === 'negative') return portrait
    ? { t: 0.04, b: 0.04, l: 0.15, r: 0.15 }
    : { t: 0.15, b: 0.15, l: 0.04, r: 0.04 };
  return { t: 0, r: 0, b: 0, l: 0 };
}

// srcW/srcH: oriented source size. crop: key of CROPS. center: [0..1, 0..1]
export function computeLayout(srcW, srcH, crop, center, frame) {
  const R = CROPS[crop] ?? null;
  const srcAspect = srcW / srcH;
  let Wo, Ho, win, m, portrait;

  if (R) {
    portrait = R < 1;
    m = margins(frame, portrait);
    Wo = 1; Ho = 1 / R;
    const u = Math.min(Wo, Ho);
    win = { w: Wo - (m.l + m.r) * u, h: Ho - (m.t + m.b) * u };
  } else {
    portrait = srcAspect < 1;
    m = margins(frame, portrait);
    // assume width is the short side
    Wo = 1;
    let w = 1 - (m.l + m.r), h = w / srcAspect;
    Ho = h + (m.t + m.b);
    if (Ho < Wo) { // height is the short side
      Ho = 1; h = 1 - (m.t + m.b); w = h * srcAspect; Wo = w + (m.l + m.r);
    }
    win = { w, h };
  }
  const winAspect = win.w / win.h;

  // crop rectangle in source pixels
  let cw, ch;
  if (winAspect > srcAspect) { cw = srcW; ch = srcW / winAspect; }
  else { ch = srcH; cw = srcH * winAspect; }
  const cx = Math.min(Math.max(center[0] * srcW - cw / 2, 0), srcW - cw);
  const cy = Math.min(Math.max(center[1] * srcH - ch / 2, 0), srcH - ch);

  // scale: one window unit == crop pixels
  let s = cw / win.w;
  if (Wo * Ho * s * s > MAX_OUT_PIXELS) s = Math.sqrt(MAX_OUT_PIXELS / (Wo * Ho));
  const unitPx = Math.min(Wo, Ho) * s;
  const outW = Math.round(Wo * s), outH = Math.round(Ho * s);
  const u = Math.min(Wo, Ho);
  const photo = {
    x: Math.round(m.l * u * s), y: Math.round(m.t * u * s),
    w: Math.round(win.w * s), h: Math.round(win.h * s),
  };
  return {
    outW, outH, photo, unit: unitPx, portrait, frame,
    crop: { x: cx / srcW, y: cy / srcH, w: cw / srcW, h: ch / srcH },
  };
}

export function scaleLayout(L, k) {
  return {
    ...L,
    outW: Math.max(1, Math.round(L.outW * k)), outH: Math.max(1, Math.round(L.outH * k)),
    unit: L.unit * k,
    photo: { x: L.photo.x * k, y: L.photo.y * k, w: L.photo.w * k, h: L.photo.h * k },
    scale: k,
  };
}
