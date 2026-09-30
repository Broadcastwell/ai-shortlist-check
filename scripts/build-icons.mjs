// Development only: builds icons/icon-{16,32,48,128}.png from the existing Broadcastwell navy
// "B" mark (source/brand/favicon-*.png, the site's own favicon set). Nothing is redrawn: the
// 16 and 32 px files are copied as published, 48 px is downscaled from the 512 px file, and
// 128 px holds the 512 px mark downscaled to 96 px on a transparent 128 px canvas, as the
// Chrome Web Store recommends.

import { copyFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, serve } from './lib/chrome.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ICONS = join(ROOT, 'icons');

copyFileSync(join(ROOT, 'source/brand/favicon-16.png'), join(ICONS, 'icon-16.png'));
copyFileSync(join(ROOT, 'source/brand/favicon-32.png'), join(ICONS, 'icon-32.png'));

const server = await serve(ROOT);
const browser = await launch();
try {
  const page = await browser.newPage({ width: 600, height: 600 });
  await page.goto(`${server.origin}/source/brand/favicon-512.png`);
  const render = async (artwork, canvasSize) => page.evaluate(`(async () => {
    const img = document.querySelector('img');
    await img.decode();
    // Halve in steps with high quality smoothing, then take the last step to the target size.
    let src = img, size = img.naturalWidth;
    while (size / 2 >= ${artwork}) {
      const c = document.createElement('canvas');
      c.width = c.height = size / 2;
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(src, 0, 0, size / 2, size / 2);
      src = c; size = size / 2;
    }
    const out = document.createElement('canvas');
    out.width = out.height = ${canvasSize};
    const x = out.getContext('2d');
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    const pad = (${canvasSize} - ${artwork}) / 2;
    x.drawImage(src, pad, pad, ${artwork}, ${artwork});
    return out.toDataURL('image/png').split(',')[1];
  })()`);
  writeFileSync(join(ICONS, 'icon-48.png'), Buffer.from(await render(48, 48), 'base64'));
  writeFileSync(join(ICONS, 'icon-128.png'), Buffer.from(await render(96, 128), 'base64'));
  if (page.problems.length) throw new Error(page.problems.join('\n'));
  console.log('icons/icon-16.png, icon-32.png, icon-48.png, icon-128.png (96 px artwork, 16 px transparent padding)');
} finally {
  await browser.close();
  await server.close();
}
