// Loads the shipped files as an unpacked extension in headless Chrome (throwaway profile)
// and opens the popup page under the extension's own origin and default MV3 policy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../scripts/lib/chrome.mjs';
import { SHIP } from '../scripts/lib/ship.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('loads unpacked in Chrome and the popup works under the extension policy', { skip: findChrome() ? false : 'Chrome not installed' }, async (t) => {
  const stage = mkdtempSync(join(tmpdir(), 'shortlist-unpacked-'));
  for (const f of SHIP) {
    mkdirSync(dirname(join(stage, f)), { recursive: true });
    copyFileSync(join(ROOT, f), join(stage, f));
  }
  const browser = await launch({ extensionDebugging: true });
  t.after(async () => { await browser.close(); rmSync(stage, { recursive: true, force: true }); });

  const { id } = await browser.send('Extensions.loadUnpacked', { path: stage });
  assert.match(id, /^[a-p]{32}$/);

  const initScript = `new MutationObserver((_, o) => { if (document.documentElement && document.documentElement.dataset.view) { window.__readyAt = performance.now(); o.disconnect(); } }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-view'] });`;
  const url = `chrome-extension://${id}/popup.html`;
  const waitFor = `document.documentElement.dataset.view && !document.getElementById('app').hidden`;

  // Opening speed: five fresh opens, measured from navigation start to the finished view.
  const samples = [];
  for (let i = 0; i < 5; i++) {
    const p = await browser.newPage({ initScript });
    await p.goto(url, { waitFor });
    samples.push(await p.evaluate('window.__readyAt'));
    await p.close();
  }
  const median = [...samples].sort((a, b) => a - b)[2];
  t.diagnostic(`unpacked popup ready after ${samples.map((s) => s.toFixed(1)).join(', ')} ms (median ${median.toFixed(1)} ms)`);
  assert.ok(median < 100, `median open ${median} ms`);

  const page = await browser.newPage({ initScript });
  await page.goto(url, { waitFor });

  const state = await page.evaluate(`({
    view: document.documentElement.dataset.view,
    permissions: chrome.runtime.getManifest().permissions,
    version: chrome.runtime.getManifest().version,
    focused: document.activeElement && document.activeElement.id,
  })`);
  // Opened as a tab, the active tab is the extension page itself, which is not a website.
  assert.equal(state.view, 'search');
  assert.deepEqual(state.permissions, ['activeTab']);
  assert.equal(state.version, '1.0.0');
  assert.equal(state.focused, 'q');

  await page.send('Input.insertText', { text: 'procore' });
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  const picked = await page.evaluate(`({
    view: document.documentElement.dataset.view,
    vendor: document.querySelector('.card .vendor') && document.querySelector('.card .vendor').textContent,
    figure: document.querySelector('.card .figure') && document.querySelector('.card .figure').textContent,
  })`);
  assert.equal(picked.view, 'picked');
  assert.equal(picked.vendor, 'Procore');
  assert.equal(picked.figure, '109 of 150 valid answers, 72.7% (Wilson 95% interval 65.0% to 79.2%)');
  assert.deepEqual(page.problems, [], 'console errors, warnings or policy violations');
});
