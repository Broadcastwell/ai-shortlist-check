import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { figure, freeCheckUrl, kOfN, namedMost, search, wilson, withUtm, LINKS, UTM, NAME_STANDS, OTHER_MEANING, nameNote } from '../lib/format.js';

const data = JSON.parse(readFileSync(new URL('../data/index-2026-09.json', import.meta.url)));
const rec = (v, c) => data.records.find((r) => r.vendorSlug === v && r.categorySlug === c);
const cat = (c) => data.categories.find((x) => x.slug === c);

test('figures use the published format exactly', () => {
  const procore = rec('procore', 'construction-project-management');
  assert.equal(figure(procore.named), '109 of 150 valid answers, 72.7% (Wilson 95% interval 65.0% to 79.2%)');
  assert.equal(figure(procore.cited), '30 of 150 valid answers, 20.0% (Wilson 95% interval 14.4% to 27.1%)');
  assert.equal(kOfN(procore.named), '109 of 150');
});

test('Wilson interval edges stay inside 0 to 100 percent', () => {
  const zero = wilson(0, 150);
  assert.equal(zero.low, 0);
  assert.equal(Math.round(zero.high * 10) / 10, 2.5);
  const all = wilson(15, 15);
  assert.equal(all.high, 100);
  assert.equal(Math.round(all.low * 10) / 10, 79.6);
});

test('a vendor whose name is also an ordinary word says in how many answers the name stands', () => {
  for (const key of Object.keys(NAME_STANDS)) {
    const [vendor, category] = key.split('/'), r = rec(vendor, category);
    assert.ok(r, key);
    const [name, stands] = NAME_STANDS[key];
    assert.ok(r.vendor.includes(name), key);
    assert.ok(stands > r.named.k && stands <= r.named.n, key);
    assert.ok(nameNote(r).startsWith(`The name ${name} stands in ${stands} of the ${r.named.n} answers. Our published rule counts ${r.named.k} of them.`), key);
  }
  assert.equal(nameNote(rec('procore', 'construction-project-management')), '');
});

test('a count that holds answers about something else says how many', () => {
  assert.equal(Object.keys(OTHER_MEANING).length, 7);
  for (const key of Object.keys(OTHER_MEANING)) {
    const [vendor, category] = key.split('/'), r = rec(vendor, category);
    assert.ok(r, key);
    const [others, counted] = OTHER_MEANING[key];
    assert.equal(counted, r.named.k, key);
    assert.ok(others > 0 && others < counted, key);
    assert.equal(NAME_STANDS[key], undefined, key);
  }
  assert.equal(nameNote(rec('curve-dental', 'dental-practice-management')), '20 of these 115 answers use curve as an ordinary word.');
  assert.equal(nameNote(rec('covetrus-pulse', 'veterinary-practice-management')), "1 of these 45 answers means another company's product called PULSE.");
});

test('named most lists three others in the Index order', () => {
  const construction = cat('construction-project-management');
  assert.deepEqual(namedMost(construction, 'raken').map((v) => v.vendor), ['Procore', 'Buildertrend', 'Contractor Foreman']);
  assert.deepEqual(namedMost(construction, 'procore').map((v) => v.vendor), ['Buildertrend', 'Contractor Foreman', 'Fieldwire']);
  assert.deepEqual(namedMost(construction, 'buildertrend').map((v) => v.vendor), ['Procore', 'Contractor Foreman', 'Fieldwire']);
  for (const r of data.records) {
    const others = namedMost(cat(r.categorySlug), r.vendorSlug);
    assert.equal(others.length, 3, r.vendorSlug);
    assert.ok(!others.some((o) => o.vendorSlug === r.vendorSlug), r.vendorSlug);
  }
});

test('every link carries the extension label', () => {
  assert.equal(LINKS.freeCheck, 'https://app.broadcastwell.com/start');
  assert.equal('audit' in LINKS, false);
  const u = new URL(withUtm(LINKS.method));
  assert.deepEqual(Object.fromEntries(u.searchParams), UTM);
  assert.equal(new URL(freeCheckUrl('example.com')).searchParams.get('site'), 'example.com');
  assert.equal(new URL(freeCheckUrl(null)).searchParams.has('site'), false);
  assert.equal(new URL(withUtm(rec('procore', 'construction-project-management').url)).pathname, '/vendors/procore/construction-project-management/');
});

test('search finds vendors by name prefix, any case', () => {
  assert.equal(search(data, 'proc')[0].vendorSlug, 'procore');
  assert.equal(search(data, 'PROCORE')[0].vendorSlug, 'procore');
  assert.equal(search(data, 'hubspot')[0].vendorSlug, 'hubspot-crm');
  assert.deepEqual(search(data, ''), []);
  assert.deepEqual(search(data, '   '), []);
  assert.deepEqual(search(data, 'zzzz no such vendor'), []);
});

test('search by category lists the whole category', () => {
  const vet = search(data, 'veterinary');
  assert.equal(vet.length, 19);
  assert.ok(vet.every((r) => r.categorySlug === 'veterinary-practice-management'));
  const exact = search(data, 'Legal practice management software');
  assert.deepEqual(exact.map((r) => r.vendorSlug), cat('legal-practice-management').named.map((v) => v.vendorSlug));
});

test('search by domain', () => {
  assert.equal(search(data, 'rakenapp')[0].vendorSlug, 'raken');
  assert.equal(search(data, 'oracle').length, 3);
});
