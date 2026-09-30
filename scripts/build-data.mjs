// Builds data/index-2026-09.json from the published Absence Index release files in source/.
//
//   node scripts/build-data.mjs            build from the saved copies in source/
//   node scripts/build-data.mjs download   fetch fresh copies first, then build
//
// Every figure is copied from the release JSON, cross-checked against the category CSV, and
// every Wilson 95% interval is recomputed from k and n. Any disagreement stops the build with
// the exact record and values; nothing is corrected here.

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { wilson, round1 } from '../lib/format.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(ROOT, 'source');
const OUT = join(ROOT, 'data', 'index-2026-09.json');

const RELEASE_ID = '2026-09';
const INDEX = 'https://index.broadcastwell.com';
const RELEASE_URL = `${INDEX}/data/release-${RELEASE_ID}.json`;
const EXPECT = { categories: 14, vendors: 286, validAnswers: 2095, exclusions: 5 };

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

function fail(message) {
  console.error(`BUILD STOPPED: ${message}`);
  process.exit(1);
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

async function download() {
  const get = async (url) => {
    const res = await fetch(url);
    if (!res.ok) fail(`${url} answered ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  };
  const releaseBuf = await get(RELEASE_URL);
  writeFileSync(join(SOURCE, `release-${RELEASE_ID}.json`), releaseBuf);
  const release = JSON.parse(releaseBuf.toString('utf8'));
  for (const c of release.categories) {
    const file = c.csv_path.replace(/^data\//, '');
    writeFileSync(join(SOURCE, file), await get(`${INDEX}/data/${file}`));
  }
}

function sameMeasure(label, json, csv, prefix) {
  const pairs = [
    ['count', `${prefix}_count`], ['base', `${prefix}_base`], ['rate', `${prefix}_pct`],
    ['lower', `${prefix}_lower`], ['upper', `${prefix}_upper`],
  ];
  for (const [j, c] of pairs) {
    if (Number(csv[c]) !== json[j]) fail(`${label}: JSON ${j}=${json[j]} but CSV ${c}=${csv[c]}`);
  }
}

function checkMeasure(label, m) {
  const { count: k, base: n } = m;
  if (!Number.isInteger(k) || !Number.isInteger(n) || n <= 0 || k < 0 || k > n) fail(`${label}: bad k/n ${k}/${n}`);
  const pct = round1((k / n) * 100);
  if (pct !== m.rate) fail(`${label}: ${k}/${n} gives ${pct}% but the release publishes ${m.rate}%`);
  const w = wilson(k, n);
  if (round1(w.low) !== m.lower || round1(w.high) !== m.upper) {
    fail(`${label}: Wilson interval recomputes to ${round1(w.low)} to ${round1(w.high)} but the release publishes ${m.lower} to ${m.upper}`);
  }
  return { k, n, pct: m.rate, low: m.lower, high: m.upper };
}

export function build() {
  const releasePath = join(SOURCE, `release-${RELEASE_ID}.json`);
  if (!existsSync(releasePath)) fail(`missing ${releasePath}; run with "download" first`);
  const releaseBuf = readFileSync(releasePath);
  const release = JSON.parse(releaseBuf.toString('utf8'));
  if (release.release_id !== RELEASE_ID) fail(`release_id is ${release.release_id}`);
  if (release.sample !== false) fail('release is marked as a sample');

  const sources = [{ file: `release-${RELEASE_ID}.json`, url: RELEASE_URL, sha256: sha256(releaseBuf), bytes: releaseBuf.length }];
  const categories = [];
  const records = [];
  let validAnswers = 0;
  let exclusions = 0;
  const captured = new Set();

  for (const c of release.categories) {
    const file = c.csv_path.replace(/^data\//, '');
    const m = /^([a-z0-9-]+)-2026-09\.csv$/.exec(file);
    if (!m) fail(`unexpected csv_path ${c.csv_path}`);
    const categorySlug = m[1];
    const csvBuf = readFileSync(join(SOURCE, file));
    sources.push({ file, url: `${INDEX}/data/${file}`, sha256: sha256(csvBuf), bytes: csvBuf.length });
    const rows = parseCsv(csvBuf.toString('utf8'));
    if (rows.length !== c.vendors.length) fail(`${categorySlug}: CSV has ${rows.length} rows, JSON has ${c.vendors.length} vendors`);
    for (const d of c.answer_capture_dates) captured.add(d);
    exclusions += c.exclusion_records.length;

    const bases = new Set();
    const catRecords = [];
    for (const v of c.vendors) {
      const label = `${categorySlug}/${v.slug}`;
      const row = rows.find((r) => r.vendor === v.name);
      if (!row) fail(`${label}: no CSV row named "${v.name}"`);
      if (!/^[a-z0-9-]+$/.test(v.slug)) fail(`${label}: unexpected slug`);
      if (row.canonical_domain !== v.canonical_domain) fail(`${label}: JSON domain ${v.canonical_domain} but CSV ${row.canonical_domain}`);
      const domain = String(v.canonical_domain || '').toLowerCase();
      if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain)) fail(`${label}: no usable published domain`);
      sameMeasure(`${label} named`, v.mention_rate, row, 'mention');
      sameMeasure(`${label} cited`, v.citation_rate, row, 'citation');
      const named = checkMeasure(`${label} named`, v.mention_rate);
      const cited = checkMeasure(`${label} cited`, v.citation_rate);
      bases.add(named.n);
      catRecords.push({
        vendor: v.name,
        vendorSlug: v.slug,
        category: c.name,
        categorySlug,
        domains: [domain],
        named,
        cited,
        url: `${INDEX}/vendors/${v.slug}/${categorySlug}/`,
      });
    }
    if (bases.size !== 1) fail(`${categorySlug}: more than one named base ${[...bases]}`);
    const base = [...bases][0];
    validAnswers += base;

    // The Index orders a category by named count, highest first, ties by vendor name.
    const order = [...catRecords].sort((a, b) => b.named.k - a.named.k || a.vendor.localeCompare(b.vendor, 'en'));
    categories.push({
      slug: categorySlug,
      name: c.name,
      vendors: catRecords.length,
      base,
      named: order.map((r) => ({ vendorSlug: r.vendorSlug, vendor: r.vendor, k: r.named.k, n: r.named.n })),
    });
    records.push(...catRecords);
  }

  const got = { categories: categories.length, vendors: records.length, validAnswers, exclusions };
  for (const key of Object.keys(EXPECT)) if (got[key] !== EXPECT[key]) fail(`${key} is ${got[key]}, expected ${EXPECT[key]}`);
  const keys = new Set(records.map((r) => `${r.vendorSlug}/${r.categorySlug}`));
  if (keys.size !== records.length) fail('duplicate vendor-category record');

  const meta = {
    id: RELEASE_ID,
    released: release.release_date,
    captured: [...captured].sort(),
    method: release.method.version,
    engines: release.method.engines,
    questionsPerCategory: release.method.questions_per_category,
    repeats: release.method.repeats,
    categories: categories.length,
    vendors: records.length,
    validAnswers,
    exclusions,
    license: release.license,
    doi: release.doi,
    record: `${INDEX}/releases/${RELEASE_ID}/`,
    sources,
  };

  const text = [
    '{',
    `"release": ${JSON.stringify(meta)},`,
    '"categories": [',
    categories.map((c) => JSON.stringify(c)).join(',\n'),
    '],',
    '"records": [',
    records.map((r) => JSON.stringify(r)).join(',\n'),
    ']',
    '}',
    '',
  ].join('\n');
  return { text, meta, categories, records };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  if (process.argv[2] === 'download') await download();
  const { text, meta, records } = build();
  writeFileSync(OUT, text);
  const sums = meta.sources.map((s) => `${s.sha256}  ${s.file}`).join('\n') + '\n';
  writeFileSync(join(SOURCE, 'SHA256SUMS.txt'), sums);
  console.log(`data/index-2026-09.json: ${records.length} records, ${meta.categories} categories, ${meta.validAnswers} valid answers, ${meta.exclusions} exclusions`);
  console.log(`every Wilson interval recomputed from k and n (${records.length * 2} intervals); sha256 ${sha256(Buffer.from(text))}`);
}
