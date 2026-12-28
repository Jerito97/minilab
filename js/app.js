import { PRESETS, PRESET_MAP, CATEGORIES } from './presets.js';
import { Engine } from './engine.js';
import { analyze, scaleFix, NEUTRAL_FIX } from './autofix.js';
import { computeLayout, scaleLayout } from './layout.js';
import { overlaySpecs, labCodeText, LABEL_FONT, PRINT_FONT } from './overlays.js';
import { JpegEncoder } from './jpeg.js';
import { readExifDate, buildExif, injectExif } from './exif.js';
import { boxArt } from './boxes.js';
import * as db from './db.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
const sleep = ms => new Promise(r => setTimeout(r, ms));

const PREVIEW_MAX = 2048;
const CANVAS_SAFE_PIXELS = 16.5e6;   // iOS Safari canvas limit is 16,777,216
const JPEG_QUALITY = 92;

// ── state ─────────────────────────────────────────────
const MAX_ROLL = 12;
const DEFAULT_LOOK = { presetId: 'clean', mineId: null, intensity: 100, fx: { date: false, grain: false, leak: false }, frame: 'none', labCode: true };
const state = {
  ...structuredClone(DEFAULT_LOOK),
  crop: 'original',
  holding: false, cropping: false,
};
// A roll shares one look; each photo keeps its own framing and leak.
let roll = [];         // [{ file, center, seed }]
let idx = 0;
let photo = null;      // the open one: { item, img, url, w, h, date, fix, tex }
let favorites = new Set();
let mine = [];
let order = 1;         // lab order number
let engine;

// ── boot ──────────────────────────────────────────────
async function boot() {
  if (!startEngine()) {
    const f = $('#fatal'); f.hidden = false;
    f.textContent = 'This browser can’t run MINILAB because it has no WebGL2. Updating iOS or your browser should fix it.';
    return;
  }
  let recent;
  [favorites, mine, order, recent] = await Promise.all([
    db.get('favorites', []).then(a => new Set(a)),
    db.get('mine', []),
    db.get('order', 1),
    db.get('recent', []),
  ]);
  document.fonts?.load(`700 20px ${LABEL_FONT}`);
  document.fonts?.load(`700 20px ${PRINT_FONT}`);
  fillPocket(recent); fillForm();
  wireHome(); wireEditor(); wireSheets(); wireDarkroom(); buildBoxes();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

function startEngine() {
  try { engine = new Engine($('#view')); } catch { return false; }
  // iOS drops the GPU context of apps left in the background
  $('#view').addEventListener('webglcontextlost', () => { if (!document.hidden) setTimeout(recover, 50); }, { once: true });
  return true;
}
async function recover() {
  if (!engine?.lost) return;
  $('#view').replaceWith($('#view').cloneNode());
  if (!startEngine()) return;
  if (photo) {
    photo.tex = engine.uploadImage(photo.img, photo.w, photo.h, PREVIEW_MAX);
    render(); renderThumbs();
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) recover(); });

let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1900);
}
let tagT;
function tag(msg, ms = 0) {
  const t = $('#tag'); clearTimeout(tagT);
  if (msg) t.textContent = msg;
  t.classList.toggle('show', !!msg);
  if (msg) $('#hint').classList.add('gone');
  if (ms) tagT = setTimeout(() => t.classList.remove('show'), ms);
}

// ── home ──────────────────────────────────────────────
function fillForm() {
  $('#home-order').textContent = String(order).padStart(4, '0');
  const d = new Date();
  $('#home-date').textContent = [d.getDate(), d.getMonth() + 1, d.getFullYear()].map(n => String(n).padStart(2, '0')).join(' / ');
}

// what sticks out of the wallet: your last prints, or a sleeve of negatives
function fillPocket(recent) {
  const p = $('#pocket'); p.innerHTML = '';
  const pose = [[-62, -9], [66, 7], [2, -2]];
  if (recent.length) {
    recent.slice(0, 3).reverse().forEach((src, i, all) => {
      const im = new Image(); im.src = src; im.alt = '';
      const [x, r] = pose[i + 3 - all.length];
      im.style.setProperty('--x', x + 'px'); im.style.setProperty('--r', r + 'deg');
      p.appendChild(im);
    });
    return;
  }
  const scenes = [ // drawn as negatives: bright things are dark
    '<rect width="66" height="92" fill="#8a3d14"/><circle cx="44" cy="30" r="12" fill="#3a1505"/><path d="M0 62l22-18 18 14 26-12v46H0z" fill="#e79a52"/>',
    '<rect width="66" height="92" fill="#6e2d0d"/><circle cx="33" cy="38" r="13" fill="#a7511f"/><path d="M20 34a13 13 0 0126 0c-8-5-18-5-26 0z" fill="#f2b06a"/><path d="M8 92c0-26 12-36 25-36s25 10 25 36z" fill="#e79a52"/>',
    '<rect width="66" height="92" fill="#eba660"/><path d="M10 92V40h14v52zM28 92V24h16v68zM48 92V52h12v40z" fill="#a34e1c"/><path d="M32 30h3v4h-3zM38 40h3v4h-3zM32 52h3v4h-3zM14 48h3v4h-3z" fill="#3a1505"/>',
    '<rect width="66" height="92" fill="#7a3410"/><path d="M0 56h66v36H0z" fill="#b5602a"/><path d="M12 56h42l-8 13H20z" fill="#f2b06a"/><path d="M33 14v40l19-6z" fill="#43190a"/>',
  ];
  const strip = (from) => `<svg viewBox="0 0 96 400"><rect width="96" height="400" fill="#c66a2b"/>${
    [0, 1, 2, 3].map(i => `<g transform="translate(15 ${8 + i * 98})">${scenes[(i + from) % 4]}</g>`).join('')}${
    Array.from({ length: 23 }, (_, i) => `<path d="M4 ${6 + i * 17.4}h7v9H4zM85 ${6 + i * 17.4}h7v9h-7z" fill="#1c120a"/>`).join('')}</svg>`;
  p.innerHTML = strip(0) + strip(2) + strip(1);
  [...p.children].forEach((el, i) => { el.style.setProperty('--x', [-70, 74, 4][i] + 'px'); el.style.setProperty('--r', [-10, 8, -1][i] + 'deg'); });
}

function wireHome() {
  $('#file').addEventListener('change', async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (files.length) await loadRoll(files);
  });
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (isIOS && !standalone && !localStorage.getItem('minilab:hint-closed')) $('#ios-hint').hidden = false;
  $('#ios-hint-x').onclick = () => { $('#ios-hint').hidden = true; localStorage.setItem('minilab:hint-closed', '1'); };
  let deferred;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; $('#btn-install').hidden = false; });
  $('#btn-install').onclick = () => { deferred?.prompt(); deferred = null; $('#btn-install').hidden = true; };
}

async function decode(item) {
  const url = URL.createObjectURL(item.file);
  const img = new Image();
  img.src = url;
  try { await img.decode(); } catch (e) { URL.revokeObjectURL(url); throw e; }
  const date = (await readExifDate(item.file)) || new Date(item.file.lastModified || Date.now());
  let fix = NEUTRAL_FIX;
  try { fix = analyze(img); } catch { /* keep neutral */ }
  return { item, img, url, w: img.naturalWidth, h: img.naturalHeight, date, fix, tex: null };
}
function release(p) {
  if (!p) return;
  if (p.tex) engine.freeImage(p.tex);
  URL.revokeObjectURL(p.url);
}

async function loadRoll(files) {
  if (files.length > MAX_ROLL) toast(`First ${MAX_ROLL} photos loaded`);
  roll = files.slice(0, MAX_ROLL).map(file => ({ file, center: [0.5, 0.5], seed: Math.random() * 100 }));
  Object.assign(state, structuredClone(DEFAULT_LOOK), { crop: 'original' });
  if (!await openPhoto(0)) return;
  $('#home').hidden = true;
  $('#editor').hidden = false;
  buildStrip(); $('#strip').scrollLeft = 0;
  syncControls(); render(); renderThumbs();
  $('#hint').classList.remove('gone');
  setTimeout(() => $('#hint').classList.add('gone'), 3500);
}

let opening = 0;
async function openPhoto(i) {
  const my = ++opening;
  while (roll.length) {
    i = Math.max(0, Math.min(i, roll.length - 1));
    try {
      const p = await decode(roll[i]);
      if (my !== opening) { release(p); return false; }
      p.tex = engine.uploadImage(p.img, p.w, p.h, PREVIEW_MAX);
      release(photo); photo = p; idx = i;
      syncCounter();
      return true;
    } catch {
      roll.splice(i, 1);
      toast('One photo couldn’t be opened');
    }
  }
  if (!$('#editor').hidden) closePhoto();
  return false;
}
async function goTo(i) {
  if (i < 0 || i >= roll.length || i === idx) return;
  if (await openPhoto(i)) { render(); renderThumbs(); }
}
function syncCounter() {
  $('#counter').hidden = roll.length < 2;
  $('#counter-n').textContent = `${idx + 1} of ${roll.length}`;
  $('#btn-prev').disabled = idx === 0;
  $('#btn-next').disabled = idx === roll.length - 1;
  const c = $('#dev-count'); c.hidden = roll.length < 2; c.textContent = roll.length;
}

function closePhoto() {
  opening++;
  closeTool();
  $('#editor').hidden = true; $('#home').hidden = false;
  release(photo); photo = null; roll = [];
  fillForm();
}

// ── rendering ─────────────────────────────────────────
const currentPreset = () => PRESET_MAP[state.presetId] || PRESET_MAP.clean;

// everything the engine needs to draw photo p with the current look
function makeJob(p, src, L, no, k = 1) {
  const preset = currentPreset(), t = state.intensity / 100;
  const overlays = overlaySpecs(L, {
    date: state.fx.date, dateValue: p.date,
    labCode: state.labCode, labText: labCodeText(no, new Date()),
    frameNo: ((no - 1) % 36) + 1,
  }).map(spec => {
    const e = engine.overlayTex(spec), r = spec.place(e.cv);
    return { tex: e.tex, rect: { x: r.x * k, y: r.y * k, w: r.w * k, h: r.h * k } };
  });
  return {
    src, L: k === 1 ? L : scaleLayout(L, k), preset, intensity: t,
    // with no look on, the slider controls the automatic correction itself
    fix: preset.id === 'clean' ? scaleFix(p.fix, t) : p.fix,
    grain: state.fx.grain, leak: state.fx.leak, seed: p.item.seed,
    original: state.holding, overlays,
  };
}
const layoutFor = (p, w, h) => computeLayout(w, h, state.crop, p.item.center, state.frame);

let rafPending = false, last = null;
function requestRender() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => { rafPending = false; render(); });
}
function render() {
  if (!photo || engine.lost || $('#editor').hidden) return;
  const stage = $('#stage'), canvas = $('#view');
  const dpr = Math.min(devicePixelRatio || 1, 3);
  const L = layoutFor(photo, photo.w, photo.h);
  // plain photos run edge to edge; framed or cropped ones get some air
  const pad = state.frame === 'none' && !state.cropping ? 0 : 12;
  const kCss = Math.min((stage.clientWidth - pad * 2) / L.outW, (stage.clientHeight - 8 - pad) / L.outH);
  const job = makeJob(photo, photo.tex, L, order + idx, kCss * dpr);
  engine.renderToScreen(job);
  canvas.style.width = job.L.outW / dpr + 'px';
  canvas.style.height = job.L.outH / dpr + 'px';
  last = { L, kCss };
}

// thumbnails: every look on a small square of the open photo
let thumbRun = 0;
async function renderThumbs() {
  const my = ++thumbRun;
  const size = Math.round(($('.frame .thumb')?.clientWidth || 72) * Math.min(devicePixelRatio || 1, 3));
  const base = computeLayout(photo.w, photo.h, '1:1', photo.item.center, 'none');
  const L = { ...scaleLayout(base, size / base.outW), outW: size, outH: size };
  const done = new Map();
  for (const el of $$('.frame[data-key]')) {
    const key = el.dataset.key;
    if (!done.has(key)) {
      if (done.size % 4 === 3) await nextFrame();
      if (my !== thumbRun || !photo || engine.lost) return;
      const m = key.startsWith('m:') && mine.find(x => x.id === key.slice(2));
      const px = engine.renderPixels({
        src: photo.tex, L, fix: photo.fix, preset: PRESET_MAP[m ? m.presetId : key] || PRESET_MAP.clean,
        intensity: m ? m.intensity / 100 : 1, grain: m && m.fx?.grain, leak: m && m.fx?.leak, seed: photo.item.seed, overlays: [],
      });
      done.set(key, new ImageData(px, size, size));
    }
    const cv = el.querySelector('canvas');
    cv.width = cv.height = size;
    cv.getContext('2d').putImageData(done.get(key), 0, 0);
  }
}

// ── editor ────────────────────────────────────────────
function wireEditor() {
  $('#btn-close').onclick = closePhoto;
  $('#btn-prev').onclick = () => goTo(idx - 1);
  $('#btn-next').onclick = () => goTo(idx + 1);
  const range = $('#intensity');
  range.addEventListener('input', () => { state.intensity = +range.value; syncIntensity(); requestRender(); });
  $('#btn-star').onclick = () => toggleFavorite(state.presetId);
  $$('.fx').forEach(b => b.onclick = () => {
    const k = b.dataset.fx;
    if (k === 'frame') { openTool('frame'); return; }
    state.fx[k] = !state.fx[k];
    if (k === 'leak' && state.fx.leak) roll.forEach(r => r.seed = Math.random() * 100); // new leaks every time
    syncControls(); requestRender();
  });
  $('#btn-crop').onclick = () => state.cropping ? closeTool() : openTool('crop');
  $('#btn-develop').onclick = develop;
  wireStage();

  $$('#crop-opts button').forEach(b => b.onclick = () => {
    state.crop = b.dataset.crop; roll.forEach(r => r.center = [0.5, 0.5]); syncControls(); requestRender();
  });
  $$('#frame-opts button').forEach(b => b.onclick = () => { state.frame = b.dataset.frame; syncControls(); requestRender(); });
  $('#labcode').onchange = (e) => { state.labCode = e.target.checked; requestRender(); };
  $$('.tool [data-close]').forEach(b => b.onclick = closeTool);
  new ResizeObserver(requestRender).observe($('#stage'));
  $('#strip').addEventListener('scroll', syncBoxes, { passive: true });
}

// on the photo: hold = original, drag = reframe (crop tool) or change photo
function wireStage() {
  const stage = $('#stage');
  let holdT = null, start = null;
  const setHold = (on) => {
    if (state.holding === on) return;
    state.holding = on; tag(on ? 'Original' : ''); requestRender();
  };
  stage.addEventListener('pointerdown', (e) => {
    if (!photo || !e.isPrimary) return;
    stage.setPointerCapture(e.pointerId);
    start = { x: e.clientX, y: e.clientY, c: [...photo.item.center] };
    if (!state.cropping) holdT = setTimeout(() => setHold(true), 170);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!start || !last || !photo) return;
    const mx = e.clientX - start.x, my = e.clientY - start.y;
    if (!state.cropping) { if (Math.hypot(mx, my) > 10) clearTimeout(holdT); return; }
    const { L, kCss } = last, cw = L.crop.w / 2, ch = L.crop.h / 2;
    photo.item.center = [
      Math.min(1 - cw, Math.max(cw, start.c[0] - mx / (L.photo.w * kCss) * L.crop.w)),
      Math.min(1 - ch, Math.max(ch, start.c[1] - my / (L.photo.h * kCss) * L.crop.h)),
    ];
    requestRender();
  });
  const end = (e) => {
    clearTimeout(holdT);
    const s = start; start = null;
    if (state.holding) { setHold(false); return; }
    if (!s || state.cropping || e.type !== 'pointerup') return;
    const mx = e.clientX - s.x;
    if (Math.abs(mx) > 45 && Math.abs(mx) > Math.abs(e.clientY - s.y) * 1.5) goTo(idx + (mx < 0 ? 1 : -1));
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('contextmenu', e => e.preventDefault());
}

function openTool(name) {
  $('#panel').hidden = true;
  $('#tool-crop').hidden = name !== 'crop';
  $('#tool-frame').hidden = name !== 'frame';
  state.cropping = name === 'crop';
  $('#stage').classList.toggle('cropping', state.cropping);
  syncControls(); requestRender();
}
function closeTool() {
  $('#panel').hidden = false;
  $('#tool-crop').hidden = $('#tool-frame').hidden = true;
  if (state.cropping && photo) renderThumbs(); // follow the new framing
  state.cropping = false;
  $('#stage').classList.remove('cropping');
  syncControls(); requestRender();
}

function syncIntensity() {
  const r = $('#intensity');
  r.value = state.intensity; r.style.setProperty('--p', state.intensity + '%');
  $('#int-val').textContent = state.intensity;
}
function syncControls() {
  syncIntensity();
  const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
  $$('.fx').forEach(b => press(b, b.dataset.fx === 'frame' ? state.frame !== 'none' : !!state.fx[b.dataset.fx]));
  $$('#crop-opts button').forEach(b => press(b, b.dataset.crop === state.crop));
  $$('#frame-opts button').forEach(b => press(b, b.dataset.frame === state.frame));
  $('#labcode').checked = state.labCode;
  $('#labcode').disabled = state.frame === 'none';
  $('.switch').classList.toggle('off', state.frame === 'none');
  $('#labcode-preview').textContent = labCodeText(order + idx, new Date());
  $('#btn-crop').classList.toggle('on', state.cropping || state.crop !== 'original');
  const star = $('#btn-star');
  star.disabled = state.presetId === 'clean';
  star.setAttribute('aria-pressed', favorites.has(state.presetId));
  $$('.frame[data-key]').forEach(el => {
    const on = state.mineId ? el.dataset.key === 'm:' + state.mineId : el.dataset.key === state.presetId;
    el.classList.toggle('sel', on); el.setAttribute('aria-pressed', on);
  });
}

// ── strip of looks ────────────────────────────────────
const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2l3 6.5 7 .9-5.2 4.8 1.4 7L12 17.7 5.8 21.200l1.4-7L2 9.400l7-.9z"/></svg>';
function buildBoxes() {
  const nav = $('#boxes');
  const all = [{ id: 'fav', name: 'Favs' }, { id: 'mine', name: 'Mine' }, { id: 'roll', name: 'Film' },
    { id: 'summer', name: 'Summer' }, { id: 'bw', name: 'B&W' }, { id: 'night', name: 'Night' }, { id: 'web', name: 'Web' }];
  for (const b of all) {
    const el = document.createElement('button');
    el.className = 'box'; el.dataset.sec = b.id;
    el.innerHTML = boxArt(b.id); el.append(b.name);
    el.onclick = () => {
      const sec = $(`.sec[data-sec="${b.id}"]`);
      if (sec) $('#strip').scrollTo({ left: sec.offsetLeft - 16, behavior: 'smooth' });
      else toast('Tap the star to keep a look here');
    };
    nav.appendChild(el);
  }
}
function syncBoxes() {
  // the first section that still shows most of a frame
  const x = $('#strip').scrollLeft + 56;
  const cur = $$('.sec').find(s => s.offsetLeft + s.offsetWidth > x)?.dataset.sec;
  $$('.box').forEach(b => b.classList.toggle('active', b.dataset.sec === cur));
}

function frameEl(key, name, fav) {
  const b = document.createElement('button');
  b.className = 'frame' + (fav ? ' fav' : '');
  b.dataset.key = key;
  b.innerHTML = `<canvas class="thumb"></canvas><span class="fname"></span><span class="star">${STAR}</span>`;
  b.querySelector('.fname').textContent = name;
  let t = null, sx = 0, long = false;
  b.addEventListener('pointerdown', (e) => {
    long = false; sx = e.clientX;
    t = setTimeout(() => { long = true; key.startsWith('m:') ? openEdit(key.slice(2)) : toggleFavorite(key); }, 480);
  });
  b.addEventListener('pointermove', (e) => { if (Math.abs(e.clientX - sx) > 8) clearTimeout(t); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => clearTimeout(t));
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('click', () => { if (long) long = false; else selectKey(key, b); });
  return b;
}
function buildStrip() {
  const inner = $('#strip-inner');
  inner.innerHTML = '';
  const section = (id, frames) => {
    const s = document.createElement('div');
    s.className = 'sec'; s.dataset.sec = id; s.append(...frames); inner.appendChild(s);
  };
  const el = p => frameEl(p.id, p.name, favorites.has(p.id));
  section('clean', [el(PRESET_MAP.clean)]);
  if (favorites.size) section('fav', PRESETS.filter(p => favorites.has(p.id)).map(el));
  const add = document.createElement('button');
  add.className = 'frame add'; add.onclick = openSave;
  add.innerHTML = '<span class="thumb"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span><span class="fname">Save look</span>';
  section('mine', [...mine.map(m => frameEl('m:' + m.id, m.name)), add]);
  for (const c of CATEGORIES) section(c.id, PRESETS.filter(p => p.cat === c.id).map(el));
  syncControls(); syncBoxes();
}
// rebuild without moving what the user is looking at
function refreshStrip() {
  const strip = $('#strip');
  const anchor = $$('.sec').find(s => s.offsetLeft + s.offsetWidth > strip.scrollLeft + 40)?.dataset.sec;
  const off = anchor ? strip.scrollLeft - $(`.sec[data-sec="${anchor}"]`).offsetLeft : 0;
  buildStrip();
  const now = anchor && $(`.sec[data-sec="${anchor}"]`);
  if (now) strip.scrollLeft = now.offsetLeft + off;
  renderThumbs();
}

function selectKey(key, el) {
  if (key.startsWith('m:')) {
    const m = mine.find(x => x.id === key.slice(2));
    if (!m) return;
    state.mineId = m.id; state.presetId = m.presetId; state.intensity = m.intensity;
    state.fx = { date: !!m.fx?.date, grain: !!m.fx?.grain, leak: !!m.fx?.leak };
    state.frame = m.frame || 'none'; state.labCode = m.labCode ?? true;
    tag(m.name, 900);
  } else {
    state.mineId = null; state.presetId = key;
    tag(PRESET_MAP[key].name, 900);
  }
  syncControls(); requestRender();
  const strip = $('#strip');
  strip.scrollTo({ left: el.getBoundingClientRect().left + strip.scrollLeft - (strip.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
}

async function toggleFavorite(id) {
  if (id === 'clean') return;
  const on = !favorites.has(id);
  favorites[on ? 'add' : 'delete'](id);
  toast(on ? `${PRESET_MAP[id].name} added to Favs` : `${PRESET_MAP[id].name} removed from Favs`);
  refreshStrip();
  await db.set('favorites', [...favorites]);
}

// ── my looks ──────────────────────────────────────────
function describe(s) {
  const extra = Object.entries(s.fx || {}).filter(([, v]) => v).map(([k]) => k);
  if (s.frame && s.frame !== 'none') extra.push(s.frame === 'polaroid' ? 'instant frame' : 'negative frame');
  return [`${(PRESET_MAP[s.presetId] || PRESET_MAP.clean).name} at ${s.intensity}`, ...extra].join(', ');
}
const currentLook = () => ({ presetId: state.presetId, intensity: state.intensity, fx: { ...state.fx }, frame: state.frame, labCode: state.labCode });

let editing = null;
function openSave() {
  $('#save-desc').textContent = describe(currentLook());
  $('#save-name').value = '';
  $('#sheet-save').returnValue = '';
  $('#sheet-save').showModal();
  $('#save-name').focus();
}
function openEdit(id) {
  editing = mine.find(x => x.id === id); if (!editing) return;
  $('#edit-name').value = editing.name;
  $('#edit-desc').textContent = describe(editing);
  $('#edit-replace').checked = false;
  $('#edit-delete').textContent = 'Delete';
  $('#sheet-edit').returnValue = '';
  $('#sheet-edit').showModal();
}
function wireSheets() {
  const save = $('#sheet-save'), edit = $('#sheet-edit');
  for (const d of [save, edit]) d.addEventListener('click', e => { if (e.target === d) d.close(''); });
  $('[data-close]', save).onclick = () => save.close('');
  save.addEventListener('close', async () => {
    if (save.returnValue !== 'ok') return;
    const m = { id: Date.now().toString(36), name: $('#save-name').value.trim() || `Look ${mine.length + 1}`, ...currentLook() };
    mine.push(m); state.mineId = m.id;
    refreshStrip();
    toast(`${m.name} saved`);
    $('#strip').scrollTo({ left: $('.sec[data-sec=mine]').offsetLeft - 16, behavior: 'smooth' });
    await db.set('mine', mine);
  });
  edit.addEventListener('close', async () => {
    if (edit.returnValue !== 'ok' || !editing) return;
    editing.name = $('#edit-name').value.trim() || editing.name;
    if ($('#edit-replace').checked) { Object.assign(editing, currentLook()); state.mineId = editing.id; }
    refreshStrip(); toast(`${editing.name} saved`);
    await db.set('mine', mine);
  });
  $('#edit-delete').onclick = async (e) => {
    if (e.target.textContent === 'Delete') { e.target.textContent = 'Really delete?'; return; }
    mine = mine.filter(x => x !== editing);
    if (state.mineId === editing.id) state.mineId = null;
    toast(`${editing.name} deleted`);
    editing = null; edit.close('');
    refreshStrip();
    await db.set('mine', mine);
  };
}

// ── develop ───────────────────────────────────────────
let prints = [];        // finished File objects
let developing = false, cancelled = false;

function wireDarkroom() {
  $('#btn-back').onclick = () => {
    if (developing) { cancelled = true; $('#dev-status').textContent = 'Stopping'; return; }
    $('#darkroom').hidden = true;
    requestRender();
  };
  $('#btn-take').onclick = async () => {
    if (!prints.length) return;
    if (navigator.canShare?.({ files: prints })) {
      try { await navigator.share({ files: prints }); return; }
      catch (e) { if (e?.name === 'AbortError') return; }
    }
    for (const file of prints) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 20000);
      await sleep(150);
    }
    toast(prints.length > 1 ? 'Prints downloaded' : 'Print downloaded');
  };
}

// a paper print that slides out of the slot as the real one is rendered
function newPrint(p, full, L, no) {
  const tray = $('#tray');
  const k = Math.min((tray.clientWidth - 44) / L.outW, (tray.clientHeight - 26) / L.outH) * Math.min(devicePixelRatio || 1, 2);
  const job = makeJob(p, full, L, no, k), { outW: w, outH: h } = job.L;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  cv.getContext('2d').putImageData(new ImageData(engine.renderPixels(job), w, h), 0, 0);
  cv.style.width = w / Math.min(devicePixelRatio || 1, 2) + 'px';
  const el = document.createElement('div');
  el.className = 'print'; el.appendChild(cv);
  tray.appendChild(el);
  void el.offsetWidth;
  return { el, cv, move: (f) => { el.style.transform = `translateY(${-102 + f * 100}%)`; } };
}

async function renderFile(p, no, onPrint) {
  const full = engine.uploadImage(p.img, p.w, p.h);
  try {
    const L = layoutFor(p, full.w, full.h), W = L.outW, H = L.outH;
    const print = newPrint(p, full, L, no);
    onPrint(print);
    await nextFrame();
    const job = makeJob(p, full, L, no), app1 = buildExif(p.date);
    const small = W * H <= CANVAS_SAFE_PIXELS;
    const image = small && new ImageData(W, H), enc = !small && new JpegEncoder(W, H, JPEG_QUALITY, app1);
    await engine.renderStrips(job, 256, async (rgba, y, h) => {
      if (cancelled || engine.lost) throw new Error('stopped');
      if (small) image.data.set(rgba.subarray(0, W * h * 4), y * W * 4);
      else enc.addRows(rgba, h);
      print.move((y + h) / H * 0.85);
      await sleep(0);
    });
    let blob;
    if (small) {
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      cv.getContext('2d').putImageData(image, 0, 0);
      blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', JPEG_QUALITY / 100));
      cv.width = cv.height = 1;
      if (!blob) throw new Error('encode failed');
      blob = await injectExif(blob, app1);
    } else blob = enc.finish();
    return { print, file: new File([blob], `MINILAB_${String(no).padStart(4, '0')}.jpg`, { type: 'image/jpeg' }) };
  } finally {
    engine.freeImage(full);
  }
}

async function develop() {
  if (!photo || developing) return;
  developing = true; cancelled = false; prints = [];
  state.holding = false;
  const dark = $('#darkroom'), status = $('#dev-status'), total = roll.length;
  $('#tray').innerHTML = '';
  $('#btn-take').disabled = true;
  status.textContent = 'Warming up';
  dark.classList.remove('ready'); dark.hidden = false;
  await document.fonts?.ready;
  await sleep(150);

  let failed = 0;
  const shots = [];
  for (let i = 0; i < total && !cancelled; i++) {
    status.textContent = total > 1 ? `Printing ${i + 1} of ${total}` : 'Printing';
    let p = null, print = null;
    try {
      p = roll[i] === photo.item ? photo : await decode(roll[i]);
      const out = await renderFile(p, order, x => { print = x; });
      prints.push(out.file);
      order++;
      await db.set('order', order);
      print.el.classList.add('done');
      const tray = $('#tray'), room = tray.clientHeight - print.el.offsetHeight;
      const settle = Math.max(18, room / 2);
      const lean = total > 1 ? (Math.random() * 5 - 2.5).toFixed(1) : -1;
      print.el.style.transform = `translateY(${settle}px) rotate(${lean}deg)`;
      shots.push(shrink(print.cv));
      if (total > 1) await sleep(420);
    } catch (e) {
      print?.el.remove();
      if (!cancelled) { console.error(e); failed++; }
      if (engine.lost) await recover();
    } finally {
      if (p && p !== photo) release(p);
    }
  }
  engine.shrinkFbo();
  developing = false;
  syncControls();
  if (cancelled || !prints.length) {
    dark.hidden = true; requestRender();
    if (!cancelled) toast('That didn’t print. Try again');
    return;
  }
  dark.classList.add('ready');
  status.textContent = prints.length > 1 ? `${prints.length} prints ready` : 'Ready';
  if (failed) toast(`${failed} of ${total} didn’t print`);
  $('#btn-take').disabled = false;
  const recent = [...shots.reverse(), ...await db.get('recent', [])].slice(0, 3);
  await db.set('recent', recent);
  fillPocket(recent);
}

function shrink(cv) {
  const k = 480 / Math.max(cv.width, cv.height), c = document.createElement('canvas');
  c.width = Math.round(cv.width * k); c.height = Math.round(cv.height * k);
  c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}

boot();
