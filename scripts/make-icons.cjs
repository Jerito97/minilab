// Renders the app icons with headless Chromium: node scripts/make-icons.cjs
const { chromium } = require('playwright');
const path = require('node:path');

// a strip of negatives peeking out of the kraft wallet
const holes = [0, 1, 2, 3, 4].map(i => `<path d="M165 ${22 + i * 62}h22v30h-22zM325 ${22 + i * 62}h22v30h-22z" fill="#1c120a"/>`).join('');
const svg = (k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>
<radialGradient id="k" cx=".3" cy=".1" r="1"><stop offset="0" stop-color="#ddb581"/><stop offset="1" stop-color="#bd905a"/></radialGradient>
<filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="-5" stdDeviation="9" flood-opacity=".55"/></filter></defs>
<rect width="512" height="512" fill="#17100a"/>
<g transform="translate(256 256) scale(${k}) translate(-256 -256)">
<g transform="rotate(5 256 256)"><path d="M150 -80h212v520H150z" fill="#d4702a"/>${holes}
<path d="M200 28h112v148H200zM200 192h112v148H200z" fill="#7a3410"/><circle cx="278" cy="80" r="21" fill="#2e1004"/><path d="M200 146l38-36 32 26 42-22v62H200z" fill="#f0a559"/></g>
<g filter="url(#s)"><path d="M-120 248h300a76 76 0 00152 0h300v400h-752z" fill="url(#k)"/></g>
<g transform="rotate(-3 256 412)"><path d="M92 370h328v84H92z" fill="#d42f1e"/><path d="M92 370h328v84H92z" fill="none"/><circle cx="142" cy="412" r="17" fill="#fff"/><path d="M182 412h196" stroke="#fff" stroke-width="18" stroke-linecap="round"/></g>
</g></svg>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [name, size, k] of [['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['apple-touch-icon.png', 180, 1], ['icon-maskable-512.png', 512, 0.82]]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${svg(k)}`);
    await page.screenshot({ path: path.join(__dirname, '../icons', name) });
  }
  await browser.close();
})();
