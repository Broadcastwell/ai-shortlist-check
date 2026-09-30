// Development only: renders the Chrome Web Store images from the real popup.
//   node scripts/store-assets.mjs [outDir]    (default ../../LISTING)
// Screenshots: the popup exactly as it renders for a fixture address, over a plain navy
// backdrop with one short caption. Promo tiles: the mark, the name and the tagline only.

import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, serve } from './lib/chrome.mjs';
import { renderFixture } from './lib/render.mjs';
import { opaquePng } from './lib/png.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(process.argv[2] || join(ROOT, '..', '..', 'LISTING'));
const WORK = join(ROOT, '.render', 'store');
mkdirSync(OUT, { recursive: true });
mkdirSync(WORK, { recursive: true });

const DISCLAIMER = 'The Absence Index, 2026-09. Observed answers on stated dates, not a ranking. This is not a judgment of product quality.';

const SHOTS = [
  { file: 'screenshot-1-low-named-count.png', fx: { name: 'low', tab: 'https://www.copper.com/' }, caption: 'See how often AI engines name the software company you are viewing' },
  { file: 'screenshot-2-category-leader.png', fx: { name: 'leader', tab: 'https://www.procore.com/en-us' }, caption: 'See which vendors are named most in the category' },
  { file: 'screenshot-3-several-categories.png', fx: { name: 'multi', tab: 'https://www.oracle.com/hospitality/' }, caption: 'One card for every category a company appears in' },
  { file: 'screenshot-4-not-in-index.png', fx: { name: 'absent', tab: 'https://example.com/pricing' }, caption: 'Not in the Index? Run the Free 10-question check (one engine)' },
  { file: 'screenshot-5-search.png', fx: { name: 'results', tab: 'chrome://newtab/', type: 'veterinary' }, caption: 'Search 286 vendors in 14 categories from any page' },
];

const BASE_CSS = `
@font-face { font-family: "Geist"; src: url("/fonts/geist-var.woff2") format("woff2"); font-weight: 100 900; font-display: block; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #0b1220; }
body { font-family: "Geist", sans-serif; color: #ffffff; -webkit-font-smoothing: antialiased; overflow: hidden; }
.stage { position: relative; overflow: hidden; background: radial-gradient(1200px 700px at 78% 40%, #13213d 0%, #0b1220 62%); }
.brand { display: flex; align-items: center; gap: 12px; }
.brand img { display: block; border-radius: 8px; box-shadow: 0 0 0 1px #2a3a5c; }
.brand .name { font-weight: 600; letter-spacing: -0.01em; }
.brand .by { color: #9db2d6; }
.rule { background: #3b82f6; border-radius: 2px; }
`;

function screenshotHtml(popupFile, caption, popupHeight) {
  const scale = 1.2;
  const w = 380 * scale;
  const h = popupHeight * scale;
  const top = Math.round((800 - h) / 2);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${BASE_CSS}
.stage { width: 1280px; height: 800px; }
.left { position: absolute; left: 104px; top: 0; bottom: 0; width: 560px; display: flex; flex-direction: column; justify-content: center; }
.brand .name { font-size: 20px; }
.brand .by { font-size: 15px; }
.rule { width: 56px; height: 4px; margin: 34px 0 30px; }
h1 { font-size: 46px; line-height: 1.12; font-weight: 600; letter-spacing: -0.025em; }
.note { position: absolute; left: 104px; bottom: 44px; width: 540px; font-size: 13px; line-height: 1.5; color: #9db2d6; }
.popup { position: absolute; right: 112px; top: ${top}px; width: ${w}px; height: ${h}px; border-radius: 14px; overflow: hidden;
  box-shadow: 0 0 0 1px rgba(255,255,255,0.08), 0 30px 80px rgba(0,0,0,0.55), 0 8px 24px rgba(0,0,0,0.35); background: #fff; }
.popup img { display: block; width: ${w}px; height: ${h}px; }
</style></head><body><div class="stage">
<div class="left">
  <div class="brand"><img src="/icons/icon-48.png" width="40" height="40" alt=""><div><p class="name">AI Shortlist Check</p><p class="by">by Broadcastwell</p></div></div>
  <div class="rule"></div>
  <h1>${caption}</h1>
</div>
<p class="note">${DISCLAIMER}</p>
<div class="popup"><img src="/.render/store/${popupFile}" alt=""></div>
</div></body></html>`;
}

function promoHtml(width, height, big) {
  const s = big ? { mark: 112, name: 68, tag: 30, by: 22, gap: 40, rule: 72 } : { mark: 60, name: 32, tag: 16, by: 13, gap: 20, rule: 40 };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${BASE_CSS}
.stage { width: ${width}px; height: ${height}px; display: flex; align-items: center; padding: 0 ${big ? 120 : 36}px; }
.stage.center { justify-content: ${big ? 'center' : 'flex-start'}; }
.mark { display: block; width: ${s.mark}px; height: ${s.mark}px; border-radius: ${Math.round(s.mark * 0.16)}px; box-shadow: 0 0 0 1px #2a3a5c, 0 14px 40px rgba(0,0,0,0.45); flex: none; }
.text { margin-left: ${s.gap}px; }
.name { font-size: ${s.name}px; font-weight: 600; letter-spacing: -0.025em; line-height: 1.05; }
.rule { width: ${s.rule}px; height: ${big ? 4 : 3}px; margin: ${big ? 22 : 12}px 0 ${big ? 20 : 11}px; }
.tag { font-size: ${s.tag}px; line-height: 1.25; color: #dbe6f7; font-weight: 500; letter-spacing: -0.01em; }
.by { margin-top: ${big ? 14 : 8}px; font-size: ${s.by}px; color: #9db2d6; }
</style></head><body><div class="stage center">
<img class="mark" src="/source/brand/favicon-512.png" alt="">
<div class="text"><p class="name">AI Shortlist Check</p><div class="rule"></div><p class="tag">Who AI names, on any software site</p><p class="by">A free Chrome extension by Broadcastwell</p></div>
</div></body></html>`;
}

const server = await serve(ROOT);
const browser = await launch();
const made = [];
try {
  for (const shot of SHOTS) {
    const { shot: png, metrics, problems } = await renderFixture(browser, server.origin, shot.fx, { dark: false, scale: 2 });
    if (problems.length) throw new Error(`${shot.file}: ${problems.join(' | ')}`);
    const popupFile = shot.file.replace('.png', '-popup.png');
    writeFileSync(join(WORK, popupFile), png);
    const html = screenshotHtml(popupFile, shot.caption, Math.min(metrics.appScrollHeight, 600));
    writeFileSync(join(WORK, shot.file.replace('.png', '.html')), html);
    const page = await browser.newPage({ width: 1280, height: 800, scale: 1 });
    await page.goto(`${server.origin}/.render/store/${shot.file.replace('.png', '.html')}`);
    const out = opaquePng(await page.screenshot({ x: 0, y: 0, width: 1280, height: 800 }));
    if (page.problems.length) throw new Error(`${shot.file}: ${page.problems.join(' | ')}`);
    await page.close();
    writeFileSync(join(OUT, shot.file), out);
    made.push(shot.file);
  }
  for (const [file, w, h, big] of [['promo-small-440x280.png', 440, 280, false], ['promo-marquee-1400x560.png', 1400, 560, true]]) {
    writeFileSync(join(WORK, file.replace('.png', '.html')), promoHtml(w, h, big));
    const page = await browser.newPage({ width: w, height: h, scale: 1 });
    await page.goto(`${server.origin}/.render/store/${file.replace('.png', '.html')}`);
    const out = opaquePng(await page.screenshot({ x: 0, y: 0, width: w, height: h }));
    if (page.problems.length) throw new Error(`${file}: ${page.problems.join(' | ')}`);
    await page.close();
    writeFileSync(join(OUT, file), out);
    made.push(file);
  }
  copyFileSync(join(ROOT, 'icons', 'icon-128.png'), join(OUT, 'icon-128.png'));
  made.push('icon-128.png');
  console.log(made.map((f) => join(OUT, f)).join('\n'));
} finally {
  await browser.close();
  await server.close();
}
