import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { build, parseCsv } from '../scripts/build-data.mjs';
import { figure, round1, wilson } from '../lib/format.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url));
const data = JSON.parse(read('data/index-2026-09.json'));
const release = JSON.parse(read('source/release-2026-09.json'));
const home = read('source/index-home-2026-09-30.html').toString('utf8');
const homeText = home.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const RECORD_URL = /^https:\/\/index\.broadcastwell\.com\/vendors\/[a-z0-9-]+\/[a-z0-9-]+\/$/;

test('286 vendor-category records in 14 categories', () => {
  assert.equal(data.records.length, 286);
  assert.equal(data.categories.length, 14);
  assert.equal(data.release.vendors, 286);
  assert.equal(data.release.categories, 14);
  assert.equal(new Set(data.records.map((r) => `${r.vendorSlug}/${r.categorySlug}`)).size, 286);
  assert.equal(data.categories.reduce((s, c) => s + c.vendors, 0), 286);
});

test('release facts match the published release', () => {
  const r = data.release;
  assert.equal(r.id, '2026-09');
  assert.equal(r.released, '2026-09-23');
  assert.deepEqual(r.captured, ['2026-09-22', '2026-09-23']);
  assert.equal(r.method, 'v1.1');
  assert.deepEqual(r.engines, ['ChatGPT', 'Claude', 'Perplexity', 'Google AI Overviews', 'Google AI Mode']);
  assert.equal(r.validAnswers, 2095);
  assert.equal(r.exclusions, 5);
  assert.equal(r.doi, '10.5281/zenodo.22907695');
  assert.equal(r.questionsPerCategory, 10);
  assert.equal(r.repeats, 3);
});

test('every k, n and pct equals the release JSON and the category CSV', () => {
  let checked = 0;
  for (const c of release.categories) {
    const slug = c.csv_path.replace(/^data\//, '').replace(/-2026-09\.csv$/, '');
    const rows = parseCsv(read(`source/${slug}-2026-09.csv`).toString('utf8'));
    for (const v of c.vendors) {
      const rec = data.records.find((r) => r.vendorSlug === v.slug && r.categorySlug === slug);
      assert.ok(rec, `${slug}/${v.slug} missing`);
      const row = rows.find((x) => x.vendor === v.name);
      for (const [key, json, prefix] of [['named', v.mention_rate, 'mention'], ['cited', v.citation_rate, 'citation']]) {
        const m = rec[key];
        assert.deepEqual([m.k, m.n, m.pct, m.low, m.high], [json.count, json.base, json.rate, json.lower, json.upper], `${v.slug} ${key} vs JSON`);
        assert.deepEqual([m.k, m.n, m.pct, m.low, m.high],
          [row[`${prefix}_count`], row[`${prefix}_base`], row[`${prefix}_pct`], row[`${prefix}_lower`], row[`${prefix}_upper`]].map(Number),
          `${v.slug} ${key} vs CSV`);
        checked++;
      }
      assert.equal(rec.vendor, v.name);
      assert.equal(rec.category, c.name);
      assert.deepEqual(rec.domains, [v.canonical_domain]);
      assert.equal(row.canonical_domain, v.canonical_domain);
    }
  }
  assert.equal(checked, 572);
});

test('every Wilson 95% interval recomputes from k and n to one decimal', () => {
  for (const r of data.records) {
    for (const key of ['named', 'cited']) {
      const m = r[key];
      const w = wilson(m.k, m.n);
      assert.equal(round1(w.low), m.low, `${r.vendorSlug} ${key} low`);
      assert.equal(round1(w.high), m.high, `${r.vendorSlug} ${key} high`);
      assert.equal(round1((m.k / m.n) * 100), m.pct, `${r.vendorSlug} ${key} pct`);
    }
  }
});

test('every figure appears word for word on the published Index page', () => {
  for (const r of data.records) {
    for (const key of ['named', 'cited']) {
      assert.ok(homeText.includes(` ${r.vendor} `), `${r.vendor} on the Index page`);
      assert.ok(homeText.includes(figure(r[key])), `${r.vendorSlug} ${key}: "${figure(r[key])}" not on the Index page`);
    }
  }
});

test('every record URL matches the vendor record pattern and is linked from the Index', () => {
  for (const r of data.records) {
    assert.match(r.url, RECORD_URL);
    assert.equal(r.url, `https://index.broadcastwell.com/vendors/${r.vendorSlug}/${r.categorySlug}/`);
    assert.ok(home.includes(`href="/vendors/${r.vendorSlug}/${r.categorySlug}/"`), `${r.url} not linked from the Index home`);
  }
});

test('each category lists named counts in the Index order (count, then name)', () => {
  for (const c of data.categories) {
    const recs = data.records.filter((r) => r.categorySlug === c.slug);
    assert.equal(c.named.length, recs.length);
    assert.equal(c.vendors, recs.length);
    for (let i = 1; i < c.named.length; i++) {
      const a = c.named[i - 1];
      const b = c.named[i];
      assert.ok(a.k > b.k || (a.k === b.k && a.vendor.localeCompare(b.vendor, 'en') < 0), `${c.slug} order at ${i}`);
    }
    for (const v of c.named) {
      const rec = recs.find((r) => r.vendorSlug === v.vendorSlug);
      assert.equal(v.k, rec.named.k);
      assert.equal(v.n, rec.named.n);
    }
    // Same order as the published Index page shows.
    const start = homeText.indexOf(`${c.name}. Observed answers`);
    const seg = homeText.slice(start);
    const positions = c.named.map((v) => seg.indexOf(` ${v.vendor} ${v.k} of ${v.n} valid answers`));
    assert.ok(positions.every((p) => p >= 0), `${c.slug} vendors on the Index page`);
    assert.deepEqual([...positions].sort((x, y) => x - y), positions, `${c.slug} order differs from the Index page`);
  }
});

test('source hashes are recorded and the data file rebuilds byte for byte', () => {
  const sums = read('source/SHA256SUMS.txt').toString('utf8').trim().split('\n');
  assert.equal(sums.length, 15);
  for (const s of data.release.sources) {
    const actual = createHash('sha256').update(read(`source/${s.file}`)).digest('hex');
    assert.equal(s.sha256, actual, s.file);
    assert.ok(sums.includes(`${actual}  ${s.file}`), `${s.file} in SHA256SUMS.txt`);
  }
  assert.equal(build().text, read('data/index-2026-09.json').toString('utf8'));
});

test('every record has a published domain and every domain is well formed', () => {
  for (const r of data.records) {
    assert.ok(r.domains.length >= 1, r.vendorSlug);
    for (const d of r.domains) assert.match(d, /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/);
  }
});
