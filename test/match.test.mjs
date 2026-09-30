import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { candidateDomains, domainIndex, hostFromUrl, matchHost } from '../lib/match.js';

const data = JSON.parse(readFileSync(new URL('../data/index-2026-09.json', import.meta.url)));
const index = domainIndex(data.records);
const slugsFor = (url) => matchHost(hostFromUrl(url), data.records, index).map((r) => `${r.vendorSlug}/${r.categorySlug}`);

test('exact domain matches', () => {
  assert.deepEqual(slugsFor('https://procore.com/'), ['procore/construction-project-management']);
  assert.deepEqual(slugsFor('http://procore.com'), ['procore/construction-project-management']);
});

test('www and deep subdomains match their parent domain', () => {
  const want = ['procore/construction-project-management'];
  assert.deepEqual(slugsFor('https://www.procore.com/en-us/pricing?x=1#top'), want);
  assert.deepEqual(slugsFor('https://app.procore.com/'), want);
  assert.deepEqual(slugsFor('https://a.b.c.support.procore.com/path'), want);
  assert.deepEqual(slugsFor('https://WWW.PROCORE.COM/'), want);
  assert.deepEqual(slugsFor('https://www.procore.com./'), want);
  assert.deepEqual(slugsFor('https://www.procore.com:8443/'), want);
  assert.deepEqual(slugsFor('https://user:pass@www.procore.com/'), want);
});

test('look-alike domains do not match', () => {
  for (const url of [
    'https://notprocore.com/',
    'https://procore.com.evil.io/',
    'https://www.procore.com.evil.io/',
    'https://procore.co/',
    'https://procore.com-evil.io/',
    'https://procorecom.io/',
    'https://evil.io/procore.com',
    'https://evil.io/?site=procore.com',
    'https://procore/',
    'https://com/',
  ]) {
    assert.deepEqual(slugsFor(url), [], url);
  }
});

test('shared domains give one card per vendor', () => {
  assert.deepEqual(slugsFor('https://www.covetrus.com/'), [
    'covetrus-pulse/veterinary-practice-management',
    'avimark/veterinary-practice-management',
    'impromed/veterinary-practice-management',
  ]);
});

test('a domain in several categories gives one card per category', () => {
  const got = matchHost('www.oracle.com', data.records, index);
  assert.equal(got.length, 3);
  assert.deepEqual(got.map((r) => r.categorySlug).sort(), [
    'construction-project-management',
    'hotel-property-management',
    'transportation-management-systems',
  ]);
});

test('a vendor listed in two categories shows both records', () => {
  const rec = (category) => ({ vendor: 'Acme', vendorSlug: 'acme', category, categorySlug: category, domains: ['acme.test'] });
  const records = [rec('crm'), { ...rec('project-management'), vendorSlug: 'acme' }, { ...rec('crm'), vendorSlug: 'other', domains: ['other.test'] }];
  const got = matchHost('app.acme.test', records);
  assert.deepEqual(got.map((r) => `${r.vendorSlug}/${r.categorySlug}`), ['acme/crm', 'acme/project-management']);
});

test('the most specific domain comes first', () => {
  const records = [
    { vendorSlug: 'parent', domains: ['example.test'] },
    { vendorSlug: 'child', domains: ['app.example.test'] },
  ];
  assert.deepEqual(matchHost('x.app.example.test', records).map((r) => r.vendorSlug), ['child', 'parent']);
});

test('IP addresses and local names are not websites', () => {
  for (const url of ['http://127.0.0.1/', 'https://192.168.1.20:8080/', 'http://[::1]/', 'https://[2001:db8::1]/', 'http://0x7f.1/', 'http://localhost:3000/', 'http://intranet/']) {
    assert.equal(hostFromUrl(url), null, url);
  }
});

test('non-http addresses open on search', () => {
  for (const url of [
    'chrome://newtab/',
    'chrome://extensions/',
    'chrome-extension://abcdefghijklmnop/popup.html',
    'about:blank',
    'file:///C:/Users/me/procore.com.html',
    'data:text/html,procore.com',
    'view-source:https://procore.com/',
    'ftp://procore.com/',
    'javascript:alert(1)',
    'blob:https://procore.com/1234',
    '',
    'not a url',
    undefined,
  ]) {
    assert.equal(hostFromUrl(url), null, String(url));
  }
});

test('candidate domains walk up to, but not including, the last label', () => {
  assert.deepEqual(candidateDomains('a.b.procore.com'), ['a.b.procore.com', 'b.procore.com', 'procore.com']);
  assert.deepEqual(candidateDomains('procore.com'), ['procore.com']);
});

test('every vendor domain in the data matches its own records', () => {
  for (const r of data.records) {
    for (const d of r.domains) {
      assert.ok(matchHost(`www.${d}`, data.records, index).includes(r), `${d} -> ${r.vendorSlug}`);
    }
  }
});
