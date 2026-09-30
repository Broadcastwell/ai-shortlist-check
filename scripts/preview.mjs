// Development only: renders every fixture in light and dark into .render/ for a quick look.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, serve } from './lib/chrome.mjs';
import { FIXTURES, renderFixture } from './lib/render.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, '.render');
mkdirSync(OUT, { recursive: true });
const server = await serve(ROOT);
const browser = await launch();
try {
  for (const fx of FIXTURES) {
    for (const dark of [false, true]) {
      const { metrics, shot, fullShot, problems } = await renderFixture(browser, server.origin, fx, { dark, scale: 2 });
      const tag = `${fx.name}-${dark ? 'dark' : 'light'}`;
      writeFileSync(join(OUT, `${tag}.png`), shot);
      writeFileSync(join(OUT, `${tag}-full.png`), fullShot);
      const low = metrics.contrast.filter((c) => c.ratio < c.need);
      console.log(tag, metrics.view, `cards=${metrics.cards}`, `ready=${metrics.readyAt && metrics.readyAt.toFixed(1)}ms`, `h=${metrics.appScrollHeight}`, `widest=${metrics.widest.toFixed(1)}`, `filled=${JSON.stringify(metrics.filled)}`, `lowContrast=${JSON.stringify(low)}`, problems.length ? `PROBLEMS ${problems.join(' | ')}` : '');
    }
  }
} finally {
  await browser.close();
  await server.close();
}
