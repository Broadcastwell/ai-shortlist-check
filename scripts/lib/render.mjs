// Development only: renders popup.html in headless Chrome with a stand-in for chrome.tabs, so
// each view can be checked and photographed. The stand-in reads the fixture address from the
// page's #tab= hash and exists only in this harness; the shipped popup is unchanged.

export const FIXTURES = [
  { name: 'leader', tab: 'https://www.procore.com/en-us', view: 'match', cards: 1, note: 'category leader (Procore)' },
  { name: 'low', tab: 'https://www.copper.com/', view: 'match', cards: 1, note: 'low named count (Copper)' },
  { name: 'multi', tab: 'https://www.oracle.com/hospitality/', view: 'match', cards: 3, note: 'one domain, three categories (oracle.com)' },
  { name: 'shared', tab: 'https://software.covetrus.com/', view: 'match', cards: 3, note: 'one domain, three vendors in one category (covetrus.com)' },
  { name: 'absent', tab: 'https://example.com/pricing', view: 'absent', cards: 0, note: 'unmatched site with the free check' },
  { name: 'search', tab: 'chrome://newtab/', view: 'search', cards: 0, note: 'new tab page opens on search' },
  { name: 'results', tab: 'chrome://newtab/', view: 'search', cards: 0, type: 'legal', note: 'search results for "legal"' },
  { name: 'picked', tab: 'chrome://newtab/', view: 'picked', cards: 1, type: 'clio', pick: true, note: 'vendor picked from search (Clio)' },
];

export const INIT = `(() => {
  const tab = new URLSearchParams(location.hash.slice(1)).get('tab');
  window.chrome = window.chrome || {};
  window.chrome.tabs = { query: async () => (tab === null ? [] : [{ url: tab }]) };
  new MutationObserver((_, obs) => {
    const d = document.documentElement;
    if (d && d.dataset.view && !window.__readyAt) { window.__readyAt = performance.now(); obs.disconnect(); }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-view'] });
})();`;

// Runs inside the page. Collects everything the tests assert on.
const INSPECT = `(() => {
  const app = document.getElementById('app');
  const parse = (c) => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(',').map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a === 1) return c; } return parse(getComputedStyle(document.body).backgroundColor); };
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const contrast = [];
  for (const el of app.querySelectorAll('*')) {
    if (!visible(el) || el.closest('.sr-only')) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const s = getComputedStyle(el);
    const fg = parse(s.color), bg = bgOf(el);
    const size = parseFloat(s.fontSize), bold = Number(s.fontWeight) >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    contrast.push({ text: el.textContent.trim().slice(0, 40), ratio: Math.round(ratio(fg, bg) * 100) / 100, need });
  }
  let widest = 0;
  for (const el of app.querySelectorAll('*')) { if (!visible(el) || el.closest('.sr-only')) continue; widest = Math.max(widest, el.getBoundingClientRect().right); }
  const bodyBg = getComputedStyle(document.body).backgroundColor;
  const filled = [...app.querySelectorAll('a, button')].filter((el) => {
    if (!visible(el)) return false;
    const c = parse(getComputedStyle(el).backgroundColor);
    return c && c.a > 0 && getComputedStyle(el).backgroundColor !== bodyBg && el.closest('.results') === null && !el.classList.contains('cat');
  }).map((el) => el.textContent.trim());
  const labels = [...app.querySelectorAll('input, button, select, textarea')].map((el) => ({
    tag: el.tagName, label: (el.labels && el.labels.length ? el.labels[0].textContent : '') || el.getAttribute('aria-label') || el.textContent.trim(),
  }));
  const extra = [...app.querySelectorAll('[aria-label]')].map((el) => el.getAttribute('aria-label'));
  return {
    view: document.documentElement.dataset.view,
    readyAt: window.__readyAt || null,
    scrollWidth: document.documentElement.scrollWidth,
    appScrollWidth: app.scrollWidth,
    appClientWidth: app.clientWidth,
    appScrollHeight: app.scrollHeight,
    appClientHeight: app.clientHeight,
    widest,
    cards: app.querySelectorAll('.card').length,
    primaryButtons: app.querySelectorAll('.btn-primary').length,
    filled,
    results: document.getElementById('results').children.length,
    text: app.innerText,
    ariaText: extra.join('\\n'),
    links: [...app.querySelectorAll('a')].map((a) => ({ text: a.textContent.trim(), href: a.href })),
    labels,
    contrast,
    focused: document.activeElement ? document.activeElement.id : null,
    fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
  };
})()`;

export async function renderFixture(browser, origin, fx, { dark = false, scale = 1 } = {}) {
  const page = await browser.newPage({ width: 380, height: 600, scale, dark, initScript: INIT });
  try {
    await page.goto(`${origin}/popup.html#tab=${encodeURIComponent(fx.tab)}`, {
      waitFor: `document.documentElement.dataset.view && !document.getElementById('app').hidden`,
    });
    if (fx.type) {
      await page.evaluate(`document.getElementById('q').focus()`);
      await page.send('Input.insertText', { text: fx.type });
      await page.evaluate(`new Promise((r) => requestAnimationFrame(() => r(true)))`);
      if (fx.pick) {
        await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
        await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
        await page.evaluate(`new Promise((r) => requestAnimationFrame(() => r(true)))`);
      }
    }
    const metrics = await page.evaluate(INSPECT);
    const height = Math.min(metrics.appScrollHeight, 600);
    const shot = await page.screenshot({ x: 0, y: 0, width: 380, height });
    // Full length, for the build report: lift the 600 px cap and let the page grow.
    await page.evaluate(`document.getElementById('app').style.maxHeight = 'none'`);
    const full = await page.evaluate(`document.getElementById('app').scrollHeight`);
    await page.resize(380, full);
    const fullShot = await page.screenshot({ x: 0, y: 0, width: 380, height: full });
    return { metrics, shot, fullShot, problems: [...page.problems] };
  } finally {
    await page.close();
  }
}
