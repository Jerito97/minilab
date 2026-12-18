import { PRESETS, PRESET_MAP, CATEGORIES } from './presets.js';
import { Engine } from './engine.js';
import { analyze, NEUTRAL_FIX } from './autofix.js';
import { computeLayout, scaleLayout } from './layout.js';
import { overlaySpecs, labCodeText, LABEL_FONT } from './overlays.js';
import { JpegEncoder } from './jpeg.js';
import { readExifDate, buildExif, injectExif } from './exif.js';
import * as db from './db.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
const sleep = ms => new Promise(r => setTimeout(r, ms));

const PREVIEW_MAX = 2048;
const CANVAS_SAFE_PIXELS = 16.5e6;   // iOS Safari canvas limit is 16,777,216
const JPEG_QUALITY = 92;

// ── state ─────────────────────────────────────────────
const state = {
  presetId: 'clean', mineId: null,
  intensity: 100,
  fx: { date: false, grain: false, leak: false },
  frame: 'none', labCode: true,
  crop: 'original', center: [0.5, 0.5],
  seed: Math.random() * 100,
  holding: false, cropping: false,
};
let photo = null;      // { img, url, w, h, date, fix, tex, file }
let favorites = new Set();
let mine = [];
let order = 1;         // lab order number
let engine;

// ── boot ──────────────────────────────────────────────
async function boot() {
  try {
    engine = new Engine($('#view'));
  } catch (e) {
    fatal('This phone’s browser can’t run MINILAB (WebGL2 is missing). Try updating iOS / your browser.');
    return;
  }
  [favorites, mine, order] = await Promise.all([
    db.get('favorites', []).then(a => new Set(a)),
    db.get('mine', []),
    db.get('order', 1),
  ]);
  $('#home-order').textContent = String(order).padStart(4, '0');
  document.fonts?.load(`700 20px ${LABEL_FONT}`).then(() => photo && requestRender(), () => {});

  wireHome();
  wireEditor();
  wireSheets();
  wireDarkroom();
  buildBoxes();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

function fatal(msg) { const f = $('#fatal'); f.textContent = msg; f.hidden = false; }

let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1600);
}

// ── home ──────────────────────────────────────────────
function wireHome() {
  $('#file').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (f) await loadPhoto(f);
  });
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (isIOS && !standalone && !localStorage.getItem('minilab:hint-closed')) $('#ios-hint').hidden = false;
  $('#ios-hint-x').onclick = () => { $('#ios-hint').hidden = true; localStorage.setItem('minilab:hint-closed', '1'); };
  let deferred;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; $('#btn-install').hidden = false; });
  $('#btn-install').onclick = async () => { if (!deferred) return; deferred.prompt(); deferred = null; $('#btn-install').hidden = true; };
}

async function loadPhoto(file) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  try { await img.decode(); }
  catch { URL.revokeObjectURL(url); toast('CAN’T OPEN THIS PHOTO'); return; }

  if (photo) { engine.freeImage(photo.tex); URL.revokeObjectURL(photo.url); }
  const w = img.naturalWidth, h = img.naturalHeight;
  const date = (await readExifDate(file)) || (file.lastModified ? new Date(file.lastModified) : new Date());
  let fix = NEUTRAL_FIX;
  try { fix = analyze(img); } catch { /* keep neutral */ }
  const tex = engine.uploadImage(img, w, h, PREVIEW_MAX);
  photo = { img, url, w, h, date, fix, tex, file };
  state.center = [0.5, 0.5];
  state.seed = Math.random() * 100;

  $('#home').hidden = true;
  $('#editor').hidden = false;
  $('#hint').classList.remove('gone');
  setTimeout(() => $('#hint').classList.add('gone'), 3500);
  await nextFrame();
  buildStrip();
  syncControls();
  requestRender();
  await nextFrame();
  renderThumbs();
}

function closePhoto() {
  $('#editor').hidden = true; $('#home').hidden = false;
  closeTool();
  if (photo) { engine.freeImage(photo.tex); URL.revokeObjectURL(photo.url); photo = null; }
}

// ── rendering ─────────────────────────────────────────
function currentPreset() { return PRESET_MAP[state.presetId] || PRESET_MAP.clean; }

function overlayOpts() {
  return {
    date: state.fx.date, dateValue: photo.date,
    labCode: state.labCode, labText: labCodeText(order, new Date()),
    frameNo: ((order - 1) % 36) + 1,
  };
}

function fullLayout(srcW = photo.w, srcH = photo.h) {
  return computeLayout(srcW, srcH, state.crop, state.center, state.frame);
}

function buildOverlays(L, k) {
  return overlaySpecs(L, overlayOpts()).map(spec => {
    const e = engine.overlayTex(spec);
    const r = spec.place(e.cv);
    return { tex: e.tex, rect: { x: r.x * k, y: r.y * k, w: r.w * k, h: r.h * k } };
  });
}

let rafPending = false;
function requestRender() {
  if (rafPending || !photo) return;
  rafPending = true;
  requestAnimationFrame(() => { rafPending = false; render(); });
}

function render() {
  if (!photo) return;
  const stage = $('#stage'), canvas = $('#view');
  const dpr = Math.min(devicePixelRatio || 1, 3);
  const sw = stage.clientWidth - 24, sh = stage.clientHeight - 24;
  const L = fullLayout();
  const kCss = Math.min(sw / L.outW, sh / L.outH);
  const k = kCss * dpr;
  const Lp = scaleLayout(L, k);
  engine.renderToScreen({
    src: photo.tex, L: Lp, fix: photo.fix, preset: currentPreset(),
    intensity: state.intensity / 100, grain: state.fx.grain, leak: state.fx.leak, seed: state.seed,
    original: state.holding, overlays: buildOverlays(L, k),
  });
  canvas.style.width = (Lp.outW / dpr) + 'px';
  canvas.style.height = (Lp.outH / dpr) + 'px';
  render.last = { L, kCss };
}

// thumbnails: render every preset on a small square crop of the photo
let thumbQueue = 0;
async function renderThumbs() {
  if (!photo) return;
  const my = ++thumbQueue;
  const dpr = Math.min(devicePixelRatio || 1, 3);
  const first = $('.frame .thumb');
  const size = Math.round((first ? first.getBoundingClientRect().width : 70) * dpr) || 140;
  const L = scaleLayout(computeLayout(photo.w, photo.h, '1:1', [0.5, 0.5], 'none'), 1);
  const Lt = scaleLayout(L, size / L.outW);
  Lt.outW = Lt.outH = size;
  const items = $$('.frame[data-key]');
  const done = new Map();
  for (const el of items) {
    if (my !== thumbQueue || !photo) return;
    const key = el.dataset.key;
    let img = done.get(key);
    if (!img) {
      const spec = thumbSpec(key);
      if (!spec) continue;
      const px = engine.renderPixels({
        src: photo.tex, L: Lt, fix: photo.fix, preset: PRESET_MAP[spec.presetId] || PRESET_MAP.clean,
        intensity: spec.intensity / 100, grain: spec.grain, leak: spec.leak, seed: state.seed, original: false, overlays: [],
      });
      img = new ImageData(px, size, size);
      done.set(key, img);
      if (done.size % 6 === 0) await nextFrame();
    }
    const cv = el.querySelector('canvas');
    cv.width = size; cv.height = size;
    cv.getContext('2d').putImageData(img, 0, 0);
  }
  requestRender(); // the screen canvas was untouched, but be safe after FBO work
}

function thumbSpec(key) {
  if (key.startsWith('m:')) {
    const m = mine.find(x => x.id === key.slice(2));
    return m && { presetId: m.presetId, intensity: m.intensity, grain: m.fx?.grain, leak: m.fx?.leak };
  }
  return { presetId: key, intensity: 100, grain: false, leak: false };
}

// ── editor wiring ─────────────────────────────────────
function wireEditor() {
  $('#btn-close').onclick = closePhoto;
  const range = $('#intensity');
  range.addEventListener('input', () => {
    state.intensity = +range.value; $('#int-val').textContent = range.value; requestRender();
  });
  $$('.fx').forEach(b => b.onclick = () => {
    const k = b.dataset.fx;
    if (k === 'frame') { openTool('frame'); return; }
    state.fx[k] = !state.fx[k];
    if (k === 'leak' && state.fx.leak) state.seed = Math.random() * 100; // a new leak every time
    syncControls(); requestRender();
  });
  $('#btn-crop').onclick = () => state.cropping ? closeTool() : openTool('crop');
  $('#btn-develop').onclick = develop;

  // hold to compare / drag to crop
  const stage = $('#stage');
  let holdT = null, drag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (!photo) return;
    stage.setPointerCapture?.(e.pointerId);
    if (state.cropping) { drag = { x: e.clientX, y: e.clientY, c: [...state.center] }; return; }
    holdT = setTimeout(() => { state.holding = true; stage.classList.add('holding'); requestRender(); }, 90);
  });
  const end = () => {
    clearTimeout(holdT); drag = null;
    if (state.holding) { state.holding = false; stage.classList.remove('holding'); requestRender(); }
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('pointermove', (e) => {
    if (!drag || !render.last) return;
    const { L, kCss } = render.last;
    const dx = (e.clientX - drag.x) / (L.photo.w * kCss) * L.crop.w;
    const dy = (e.clientY - drag.y) / (L.photo.h * kCss) * L.crop.h;
    const cw = L.crop.w / 2, ch = L.crop.h / 2;
    state.center = [
      Math.min(1 - cw, Math.max(cw, drag.c[0] - dx)),
      Math.min(1 - ch, Math.max(ch, drag.c[1] - dy)),
    ];
    requestRender();
  });
  stage.addEventListener('contextmenu', e => e.preventDefault());

  $$('#crop-opts button').forEach(b => b.onclick = () => {
    state.crop = b.dataset.crop; state.center = [0.5, 0.5]; syncControls(); requestRender();
  });
  $$('#frame-opts button').forEach(b => b.onclick = () => {
    state.frame = b.dataset.frame; syncControls(); requestRender();
  });
  $('#labcode').onchange = (e) => { state.labCode = e.target.checked; requestRender(); };
  $$('.tool [data-close]').forEach(b => b.onclick = closeTool);

  addEventListener('resize', () => requestRender());

  // strip scrolling highlights the matching film box
  $('#strip').addEventListener('scroll', syncBoxes, { passive: true });
}

function openTool(name) {
  $('#panel').hidden = true;
  $('#tool-crop').hidden = name !== 'crop';
  $('#tool-frame').hidden = name !== 'frame';
  state.cropping = name === 'crop';
  $('#stage').classList.toggle('cropping', state.cropping);
  $('#btn-crop').classList.toggle('on', state.cropping);
  syncControls();
  requestRender();
}
function closeTool() {
  $('#panel').hidden = false;
  $('#tool-crop').hidden = $('#tool-frame').hidden = true;
  state.cropping = false;
  $('#stage').classList.remove('cropping');
  $('#btn-crop').classList.remove('on');
  syncControls();
  requestRender();
}

function syncControls() {
  $('#intensity').value = state.intensity;
  $('#int-val').textContent = state.intensity;
  $$('.fx').forEach(b => {
    const k = b.dataset.fx;
    b.classList.toggle('on', k === 'frame' ? state.frame !== 'none' : !!state.fx[k]);
  });
  $$('#crop-opts button').forEach(b => b.classList.toggle('on', b.dataset.crop === state.crop));
  $$('#frame-opts button').forEach(b => b.classList.toggle('on', b.dataset.frame === state.frame));
  $('#labcode').checked = state.labCode;
  $('#labcode-preview').textContent = labCodeText(order, new Date());
  $('#btn-crop').classList.toggle('on', state.cropping || state.crop !== 'original');
  $$('.frame[data-key]').forEach(el => {
    const key = el.dataset.key;
    el.classList.toggle('sel', state.mineId ? key === 'm:' + state.mineId : key === state.presetId);
  });
}

// ── preset strip ──────────────────────────────────────
function buildBoxes() {
  const nav = $('#boxes');
  const boxes = [
    { id: 'fav', name: '★ FAV', color: '#ffd34d', ink: '#1a1408' },
    { id: 'mine', name: 'MINE', color: '#c29a6b', ink: '#2a1a0c' },
    ...CATEGORIES,
  ];
  nav.innerHTML = '';
  for (const b of boxes) {
    const el = document.createElement('button');
    el.className = 'box'; el.dataset.sec = b.id; el.textContent = b.name;
    el.style.setProperty('--c', b.color); el.style.setProperty('--ink', b.ink);
    el.onclick = () => {
      const sec = $(`.sec[data-sec="${b.id}"]`);
      if (sec) $('#strip').scrollTo({ left: sec.offsetLeft - 12, behavior: 'smooth' });
    };
    nav.appendChild(el);
  }
}

function syncBoxes() {
  const strip = $('#strip'), x = strip.scrollLeft + 40;
  let cur = null;
  for (const s of $$('.sec')) if (s.offsetLeft <= x) cur = s.dataset.sec;
  $$('.box').forEach(b => b.classList.toggle('active', b.dataset.sec === cur));
}

function frameEl(key, name, { fav = false, add = false } = {}) {
  const b = document.createElement('button');
  b.className = 'frame' + (fav ? ' fav' : '') + (add ? ' add' : '');
  if (!add) b.dataset.key = key;
  b.innerHTML = add ? `<div class="thumb">+</div><span class="fname">SAVE LOOK</span>`
    : `<canvas class="thumb"></canvas><span class="fname"></span><span class="star">★</span>`;
  if (!add) b.querySelector('.fname').textContent = name;
  return b;
}

function section(id, label, color, ink) {
  const s = document.createElement('div');
  s.className = 'sec'; s.dataset.sec = id;
  if (label) {
    const l = document.createElement('div');
    l.className = 'sec-label'; l.textContent = label;
    l.style.setProperty('--c', color); l.style.setProperty('--ink', ink);
    s.appendChild(l);
  }
  return s;
}

function buildStrip() {
  const inner = $('#strip-inner');
  inner.innerHTML = '';
  const clean = section('clean');
  clean.appendChild(frameEl('clean', 'Clean', { fav: false }));
  inner.appendChild(clean);

  const fav = section('fav', '★ FAV', '#ffd34d', '#1a1408');
  const favs = PRESETS.filter(p => favorites.has(p.id));
  if (favs.length) favs.forEach(p => fav.appendChild(frameEl(p.id, p.name, { fav: true })));
  else {
    const n = document.createElement('div'); n.className = 'empty-note';
    n.textContent = 'HOLD A LOOK TO STAR IT'; fav.appendChild(n);
  }
  inner.appendChild(fav);

  const my = section('mine', 'MINE', '#c29a6b', '#2a1a0c');
  const add = frameEl(null, null, { add: true });
  add.onclick = openSave;
  my.appendChild(add);
  mine.forEach(m => my.appendChild(frameEl('m:' + m.id, m.name)));
  inner.appendChild(my);

  for (const c of CATEGORIES) {
    const s = section(c.id, c.name, c.color, c.ink);
    PRESETS.filter(p => p.cat === c.id).forEach(p => s.appendChild(frameEl(p.id, p.name, { fav: favorites.has(p.id) })));
    inner.appendChild(s);
  }

  $$('.frame[data-key]', inner).forEach(attachFrameEvents);
  syncControls();
  syncBoxes();
}

function attachFrameEvents(el) {
  let t = null, sx = 0, sy = 0, long = false;
  el.addEventListener('pointerdown', (e) => {
    long = false; sx = e.clientX; sy = e.clientY;
    el.classList.add('pressing');
    t = setTimeout(() => { long = true; el.classList.remove('pressing'); onLongPress(el.dataset.key); }, 480);
  });
  const cancel = () => { clearTimeout(t); el.classList.remove('pressing'); };
  el.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 8) cancel(); });
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('pointerleave', cancel);
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('click', () => { if (long) { long = false; return; } selectKey(el.dataset.key); });
}

function selectKey(key) {
  if (key.startsWith('m:')) {
    const m = mine.find(x => x.id === key.slice(2));
    if (!m) return;
    state.mineId = m.id; state.presetId = m.presetId; state.intensity = m.intensity;
    state.fx = { date: !!m.fx?.date, grain: !!m.fx?.grain, leak: !!m.fx?.leak };
    state.frame = m.frame || 'none'; state.labCode = m.labCode ?? true;
  } else {
    if (state.presetId === key && !state.mineId && key !== 'clean') { openSave(); return; }
    state.mineId = null; state.presetId = key;
  }
  syncControls(); requestRender();
}

async function onLongPress(key) {
  if (key.startsWith('m:')) { openEdit(key.slice(2)); return; }
  if (key === 'clean') return;
  if (favorites.has(key)) { favorites.delete(key); toast('REMOVED FROM FAVORITES'); }
  else { favorites.add(key); toast('★ ADDED TO FAVORITES'); }
  await db.set('favorites', [...favorites]);
  const scroll = $('#strip').scrollLeft;
  buildStrip();
  $('#strip').scrollLeft = scroll;
  renderThumbs();
}

// ── sheets: my presets ────────────────────────────────
function describe(s) {
  const p = PRESET_MAP[s.presetId] || PRESET_MAP.clean;
  const fx = Object.entries(s.fx || {}).filter(([, v]) => v).map(([k]) => k.toUpperCase());
  if (s.frame && s.frame !== 'none') fx.push(s.frame === 'polaroid' ? 'INSTANT FRAME' : 'NEGATIVE FRAME');
  return `${p.name.toUpperCase()} · ${s.intensity}%${fx.length ? ' · ' + fx.join(' · ') : ''}`;
}
function currentLook() {
  return { presetId: state.presetId, intensity: state.intensity, fx: { ...state.fx }, frame: state.frame, labCode: state.labCode };
}
function showSheet(id) { $('#backdrop').hidden = false; $(id).hidden = false; }
function hideSheets() { $('#backdrop').hidden = true; $$('.sheet').forEach(s => s.hidden = true); }

let editing = null;
function openSave() {
  $('#save-desc').textContent = describe(currentLook());
  $('#save-name').value = '';
  showSheet('#sheet-save');
  setTimeout(() => $('#save-name').focus(), 50);
}
function openEdit(id) {
  const m = mine.find(x => x.id === id); if (!m) return;
  editing = m;
  $('#edit-name').value = m.name;
  $('#edit-desc').textContent = 'NOW: ' + describe(m);
  $('#edit-delete').textContent = 'DELETE';
  $('#edit-delete').dataset.armed = '';
  showSheet('#sheet-edit');
}
async function saveMine() {
  await db.set('mine', mine);
  const scroll = $('#strip').scrollLeft;
  buildStrip(); $('#strip').scrollLeft = scroll;
  renderThumbs();
}
function wireSheets() {
  $('#backdrop').onclick = hideSheets;
  $$('.sheet [data-close]').forEach(b => b.onclick = hideSheets);
  const save = async () => {
    const name = $('#save-name').value.trim().toUpperCase() || `LOOK ${mine.length + 1}`;
    const m = { id: Date.now().toString(36), name, ...currentLook() };
    mine.push(m);
    state.mineId = m.id;
    hideSheets();
    await saveMine();
    toast('SAVED TO MY PRESETS');
    const el = $(`.frame[data-key="m:${m.id}"]`);
    if (el) $('#strip').scrollTo({ left: el.offsetLeft - 60, behavior: 'smooth' });
  };
  $('#save-ok').onclick = save;
  $('#save-name').addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
  $('#edit-rename').onclick = async () => {
    if (!editing) return;
    editing.name = $('#edit-name').value.trim().toUpperCase() || editing.name;
    hideSheets(); await saveMine(); toast('RENAMED');
  };
  $('#edit-update').onclick = async () => {
    if (!editing) return;
    Object.assign(editing, currentLook());
    editing.name = $('#edit-name').value.trim().toUpperCase() || editing.name;
    state.mineId = editing.id;
    hideSheets(); await saveMine(); toast('PRESET UPDATED');
  };
  $('#edit-delete').onclick = async (e) => {
    if (!editing) return;
    const b = e.currentTarget;
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'TAP AGAIN TO DELETE'; return; }
    mine = mine.filter(x => x !== editing);
    if (state.mineId === editing.id) state.mineId = null;
    editing = null;
    hideSheets(); await saveMine(); toast('DELETED');
  };
}

// ── develop ───────────────────────────────────────────
let result = null; // { file }
let developing = false;

function wireDarkroom() {
  $('#btn-back').onclick = () => {
    if (developing) return;
    $('#darkroom').hidden = true;
  };
  $('#btn-take').onclick = async () => {
    if (!result) return;
    const { file } = result;
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast('SAVED');
  };
}

function setPrint(progress, done = false) {
  const p = $('#print');
  p.classList.toggle('done', done);
  p.style.transform = `translateY(${(-101 + progress * 101).toFixed(1)}%)`;
}

async function develop() {
  if (!photo || developing) return;
  developing = true;
  result = null;
  state.holding = false;
  render();
  const dark = $('#darkroom');
  $('#print-img').src = $('#view').toDataURL('image/jpeg', 0.85);
  $('#btn-take').disabled = true;
  $('#dev-led').classList.remove('ready');
  $('#dev-status').textContent = 'LOADING';
  const p = $('#print'); p.classList.remove('done'); p.style.transition = 'none'; setPrint(0); void p.offsetWidth; p.style.transition = '';
  dark.hidden = false;
  await nextFrame(); await sleep(260);

  let full = null;
  try {
    full = engine.uploadImage(photo.img, photo.w, photo.h);
    const L = fullLayout(full.w, full.h);
    const job = {
      src: full, L, fix: photo.fix, preset: currentPreset(),
      intensity: state.intensity / 100, grain: state.fx.grain, leak: state.fx.leak, seed: state.seed,
      original: false, overlays: buildOverlays(L, 1),
    };
    const app1 = buildExif(photo.date);
    const W = L.outW, H = L.outH;
    $('#dev-status').textContent = 'DEVELOPING';
    const progress = (f) => { setPrint(0.08 + f * 0.8); };
    const STRIP = 256;
    let blob;
    if (W * H <= CANVAS_SAFE_PIXELS) {
      const image = new ImageData(W, H);
      await engine.renderStrips(job, STRIP, async (rgba, y, h) => {
        image.data.set(rgba.subarray(0, W * h * 4), y * W * 4);
        progress((y + h) / H * 0.6);
        await sleep(0);
      });
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      cv.getContext('2d').putImageData(image, 0, 0);
      $('#dev-status').textContent = 'PRINTING';
      progress(0.75);
      blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', JPEG_QUALITY / 100));
      cv.width = cv.height = 1;
      if (!blob) throw new Error('encode failed');
      blob = await injectExif(blob, app1);
    } else {
      const enc = new JpegEncoder(W, H, JPEG_QUALITY, app1);
      await engine.renderStrips(job, STRIP, async (rgba, y, h) => {
        enc.addRows(rgba, h);
        progress((y + h) / H);
        await sleep(0);
      });
      blob = enc.finish();
    }
    const no = String(order).padStart(4, '0');
    result = { file: new File([blob], `MINILAB_${no}.jpg`, { type: 'image/jpeg', lastModified: Date.now() }) };
    order += 1;
    await db.set('order', order);
    $('#home-order').textContent = String(order).padStart(4, '0');
    setPrint(1, true);
    $('#dev-status').textContent = 'READY';
    $('#dev-led').classList.add('ready');
    $('#btn-take').disabled = false;
  } catch (e) {
    console.error(e);
    $('#dev-status').textContent = 'ERROR';
    toast('SOMETHING WENT WRONG. TRY AGAIN');
    setPrint(0);
  } finally {
    engine.freeImage(full);
    engine.shrinkFbo();
    developing = false;
    syncControls();
    requestRender();
  }
}

// expose for tests / debugging
window.__minilab = { state, get photo() { return photo; }, engine: () => engine, develop, get result() { return result; } };

boot();
