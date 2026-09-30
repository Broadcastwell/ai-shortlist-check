import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { SHIP, TEXT } from '../scripts/lib/ship.mjs';
import { copyProblems, htmlTexts, jsStrings, jsonStrings, DISCLAIMER, ENGINES } from '../scripts/lib/copy-rules.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const shippedText = SHIP.filter((f) => TEXT.test(f.split('/').pop()));
const code = SHIP.filter((f) => /\.(js|html|css)$/.test(f));
const html = read('popup.html');
const data = JSON.parse(read('data/index-2026-09.json'));

// The user-facing text of every shipped file, plus the public README and store copy.
function userFacing() {
  const out = [];
  for (const f of shippedText) {
    if (f === 'LICENSE' || f === 'fonts/OFL.txt') continue; // legal texts stay verbatim
    const src = read(f);
    if (f.endsWith('.html')) htmlTexts(src).forEach((t) => out.push([f, t]));
    else if (f.endsWith('.js')) jsStrings(src).forEach((t) => out.push([f, t]));
    else if (f.endsWith('.json')) jsonStrings(JSON.parse(src)).forEach((t) => out.push([f, t]));
    else if (f.endsWith('.css')) [...src.matchAll(/content:\s*"([^"]*)"/g)].forEach((m) => out.push([f, m[1]]));
    else out.push([f, src]);
  }
  for (const f of ['README.md', 'store/LISTING_FIELDS.md', 'store/PRIVACY_PAGE.md']) out.push([f, read(f)]);
  return out;
}

test('every shipped file exists and every shipped text file is plain ASCII', () => {
  for (const f of SHIP) assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
  for (const f of shippedText) {
    const bad = [...read(f)].findIndex((ch) => { const c = ch.charCodeAt(0); return c > 126 || (c < 32 && c !== 10 && c !== 9); });
    assert.equal(bad, -1, `${f} has a non-ASCII or control character at ${bad}`);
  }
});

test('no network, eval or HTML injection in shipped code', () => {
  const rules = [
    [/\bfetch\s*\(/, 'fetch'], [/XMLHttpRequest/, 'XMLHttpRequest'], [/\beval\s*\(/, 'eval'], [/new\s+Function\b/, 'new Function'],
    [/\bFunction\s*\(/, 'Function()'], [/innerHTML|outerHTML|insertAdjacentHTML|document\.write/, 'HTML injection'],
    [/WebSocket|EventSource|sendBeacon|importScripts|RTCPeerConnection/, 'network API'],
    [/chrome\.storage|localStorage|sessionStorage|indexedDB|document\.cookie/, 'storage'],
    [/set(Timeout|Interval)\s*\(\s*['"`]/, 'string timer'], [/import\s*\(/, 'dynamic import'],
    [/(from|import)\s*['"]https?:/, 'remote module'], [/@import/, 'css @import'], [/url\(\s*['"]?(https?:)?\/\//, 'remote css url'],
    [/chrome\.(runtime\.(connect|sendMessage)|scripting|webRequest|cookies|history|bookmarks|identity)/, 'extra chrome API'],
  ];
  for (const f of code) {
    const src = read(f);
    for (const [re, label] of rules) assert.doesNotMatch(src, re, `${f}: ${label}`);
  }
});

test('popup.html: no inline script, handlers or remote resources', () => {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1);
  for (const [, attrs, body] of scripts) {
    assert.equal(body.trim(), '', 'inline script');
    assert.match(attrs, /type="module"/);
    assert.match(attrs, /src="popup\.js"/);
  }
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'inline event handler');
  assert.doesNotMatch(html, /<(iframe|object|embed|base)\b/i);
  for (const m of html.matchAll(/<(script|link|img)\b[^>]*\b(src|href)="([^"]+)"/gi)) {
    assert.doesNotMatch(m[3], /^(https?:)?\/\//, `remote ${m[1]} ${m[3]}`);
  }
  assert.doesNotMatch(read('popup.css'), /url\(\s*['"]?(https?:|\/\/)/);
});

test('imports are local modules and the bundled data only', () => {
  const imports = SHIP.filter((f) => f.endsWith('.js')).flatMap((f) => [...read(f).matchAll(/^import\s[^;]*?from\s+'([^']+)'/gm)].map((m) => m[1]));
  assert.deepEqual([...new Set(imports)].sort(), ['./data/index-2026-09.json', './lib/format.js', './lib/match.js']);
});

test('copy rules: no banned strings, no dashes, only the $490 price, engines in full', () => {
  const problems = [];
  for (const [file, text] of userFacing()) for (const p of copyProblems(text)) problems.push(`${file}: ${p} in "${String(text).slice(0, 80)}"`);
  assert.deepEqual(problems, []);
});

test('exactly one filled button, in the markup every view shares', () => {
  assert.equal((html.match(/btn-primary/g) || []).length, 1);
  for (const f of SHIP.filter((x) => x.endsWith('.js'))) assert.doesNotMatch(read(f), /btn-primary/, f);
  assert.match(html, /class="btn-primary"[^>]*href="https:\/\/broadcastwell\.com\/buy\/audit"[^>]*>Get the \$490 Category Audit</);
});

test('the disclaimer and the five engines are in the footer every view shares', () => {
  const footer = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
  assert.ok(footer.includes(DISCLAIMER));
  assert.ok(footer.includes(`Five engines: ${ENGINES}.`));
  assert.ok(footer.includes('Answers captured 22 to 23 September 2026. Method v1.1.'));
  assert.ok(footer.includes('>Method<') && footer.includes('>Data (CC BY 4.0)<'));
  for (const f of SHIP.filter((x) => x.endsWith('.js'))) assert.doesNotMatch(read(f), /['"]foot|\.remove\(\)/, `${f} must not remove the footer`);
});

test('search label matches the bundled data', () => {
  assert.ok(html.includes(`placeholder="Search ${data.release.vendors} vendors"`));
  assert.ok(html.includes(`>Search ${data.release.vendors} vendors</label>`));
  assert.ok(html.includes('The Absence Index, 2026-09.'));
});
