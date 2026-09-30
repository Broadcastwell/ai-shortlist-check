// Renders the real popup.html in headless Chrome (the Chrome installed on this machine) for
// each fixture in light and dark, and checks what a person would see.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch, serve } from '../scripts/lib/chrome.mjs';
import { FIXTURES, renderFixture } from '../scripts/lib/render.mjs';
import { copyProblems, DISCLAIMER, FREE_CHECK } from '../scripts/lib/copy-rules.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FIGURE = /\d+ of \d+ valid answers, \d+\.\d% \(Wilson 95% interval \d+\.\d% to \d+\.\d%\)/g;
const UTM = 'utm_source=chrome_extension&utm_medium=extension&utm_campaign=ai_shortlist_check';

test('popup renders every view in light and dark', { skip: findChrome() ? false : 'Chrome not installed' }, async (t) => {
  const server = await serve(ROOT);
  const browser = await launch();
  t.after(async () => { await browser.close(); await server.close(); });

  for (const fx of FIXTURES) {
    for (const dark of [false, true]) {
      await t.test(`${fx.name} (${fx.note}), ${dark ? 'dark' : 'light'}`, async () => {
        const { metrics: m, problems } = await renderFixture(browser, server.origin, fx, { dark });
        assert.deepEqual(problems, [], 'console errors or warnings');
        assert.equal(m.view, fx.view);
        assert.equal(m.cards, fx.cards);

        // No horizontal overflow, height capped at 600 px with scrolling inside.
        assert.ok(m.scrollWidth <= 380, `document scrollWidth ${m.scrollWidth}`);
        assert.ok(m.appScrollWidth <= m.appClientWidth, `app scrollWidth ${m.appScrollWidth} > ${m.appClientWidth}`);
        assert.ok(m.widest <= 380.5, `an element reaches ${m.widest}px`);
        assert.ok(m.appClientHeight <= 600, `popup ${m.appClientHeight}px tall`);

        // Opens fast.
        assert.ok(m.readyAt !== null && m.readyAt < 100, `ready after ${m.readyAt} ms`);
        t.diagnostic(`${fx.name} ${dark ? 'dark' : 'light'}: ready after ${m.readyAt.toFixed(1)} ms, ${m.appClientHeight} px tall (content ${m.appScrollHeight} px)`);

        // Exactly one filled button, and it is the $490 Category Audit.
        assert.equal(m.primaryButtons, 1);
        assert.deepEqual(m.filled, ['Get the $490 Category Audit']);

        // Footer and disclaimer on every view.
        assert.ok(m.text.includes(DISCLAIMER), 'disclaimer');
        assert.ok(m.text.includes('Five engines: ChatGPT, Claude, Perplexity, Google AI Overviews and Google AI Mode.'));
        assert.ok(m.text.includes(FREE_CHECK));

        // Copy rules on everything visible, including accessible names.
        assert.deepEqual(copyProblems(m.text), []);
        assert.deepEqual(copyProblems(m.ariaText), []);

        // Every percentage carries its base and interval (the axis labels aside).
        const rest = m.text.replace(FIGURE, '').replace(/\b(0|50|100)%/g, '');
        assert.doesNotMatch(rest, /%/, 'a percentage without its base and interval');
        if (fx.cards) {
          assert.ok(m.text.includes('Named most in this category'));
          assert.equal((m.text.match(FIGURE) || []).length, fx.cards * 2);
        }

        // WCAG AA contrast for every piece of text.
        const low = m.contrast.filter((c) => c.ratio < c.need);
        assert.deepEqual(low, [], 'text below AA contrast');

        // Every control has a label; links go where they should.
        for (const l of m.labels) assert.ok(l.label && l.label.trim(), `${l.tag} without a label`);
        const buy = m.links.find((l) => l.text === 'Get the $490 Category Audit');
        assert.equal(buy.href, 'https://broadcastwell.com/buy/audit');
        for (const l of m.links) {
          assert.match(l.href, /^https:\/\/(broadcastwell\.com|audit\.broadcastwell\.com|index\.broadcastwell\.com)\//, l.href);
          if (l.href !== buy.href) assert.ok(l.href.includes(UTM), `${l.text} without the extension label`);
        }
        const records = m.links.filter((l) => l.text === 'Open the full record');
        assert.equal(records.length, fx.cards);
        for (const l of records) assert.match(l.href, /^https:\/\/index\.broadcastwell\.com\/vendors\/[a-z0-9-]+\/[a-z0-9-]+\/\?utm_source=/);
        const free = m.links.find((l) => l.text.startsWith(FREE_CHECK));
        if (fx.view === 'absent') {
          assert.equal(new URL(free.href).searchParams.get('site'), 'example.com');
          assert.ok(m.text.includes('example.com is not in the 2026-09 Absence Index (14 categories, 286 vendors).'));
        } else {
          assert.equal(new URL(free.href).searchParams.has('site'), false);
        }
        if (fx.view === 'search' && !fx.type) assert.equal(m.focused, 'q', 'search box focused on non-http pages');
        if (fx.type && !fx.pick) assert.ok(m.results > 0, 'search results');
      });
    }
  }
});
