// Renders the app icons with headless Chromium: node scripts/make-icons.cjs
const { chromium } = require('playwright');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const fs = require('node:fs');
const os = require('node:os');
const font = 'file://' + path.join(root, 'fonts/SpaceMono-Bold.woff2');

const html = (size, pad) => { const t = pad ? 0.72 : 1; return `<!doctype html><html><head><style>
@font-face { font-family: SM; src: url(${font}); font-weight: 700; }
html,body { margin:0; width:${size}px; height:${size}px; }
.bg { position:absolute; inset:0; background:#c29a6b;
  background-image: radial-gradient(120% 90% at 30% 10%, #d7b282, #b08354 70%, #94683f); }
.flap { position:absolute; left:0; right:0; top:0; height:${size * 0.3}px; background:#a17b51;
  clip-path: polygon(0 0,100% 0,100% 40%,50% 100%,0 40%); }
.wrap { position:absolute; inset:${pad}px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:${size * 0.03}px; padding-top:${size * 0.08}px; }
.tape { font-family: SM; font-weight:700; color:#f6f6f3; background:#151515; letter-spacing:${size * 0.012}px;
  font-size:${size * 0.2 * t}px; line-height:1; padding:${size * 0.04}px ${size * 0.05}px ${size * 0.035}px ${size * 0.06}px; border-radius:${size * 0.01}px;
  text-shadow: 0 -${size * 0.004}px 0 #000, 0 ${size * 0.004}px 0 rgba(255,255,255,.3); box-shadow: 0 ${size * 0.01}px ${size * 0.02}px rgba(0,0,0,.35); }
.t1 { transform: rotate(-4deg) translateX(-${size * 0.03}px); }
.t2 { transform: rotate(2deg) translateX(${size * 0.04}px); background:#e1352a; }
.dot { position:absolute; right:${size * 0.1}px; top:${size * 0.08}px; width:${size * 0.07}px; height:${size * 0.07}px; border-radius:50%;
  background:#ff3a2a; box-shadow: 0 0 ${size * 0.05}px #ff3a2a, inset 0 0 ${size * 0.015}px #fff; }
</style></head><body><div class="bg"></div><div class="flap"></div><div class="dot"></div>
<div class="wrap"><div class="tape t1">MINI</div><div class="tape t2">LAB</div></div></body></html>`; };

(async () => {
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, pad] of [
  ['icon-192.png', 192, 0], ['icon-512.png', 512, 0], ['apple-touch-icon.png', 180, 0],
  ['icon-maskable-512.png', 512, 60],
]) {
  await page.setViewportSize({ width: size, height: size });
  const tmp = path.join(os.tmpdir(), 'minilab-icon.html');
  fs.writeFileSync(tmp, html(size, pad));
  await page.goto('file://' + tmp);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(root, 'icons', name) });
}
await browser.close();
})();
