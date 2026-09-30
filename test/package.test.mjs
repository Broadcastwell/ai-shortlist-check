import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { packageBytes } from '../scripts/package.mjs';
import { readZip } from '../scripts/lib/zip.mjs';
import { SHIP } from '../scripts/lib/ship.mjs';

const version = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url))).version;
const listed = new URL(`../../../LISTING/ai-shortlist-check-${version}.zip`, import.meta.url);

test('the package holds exactly the shipped files, byte for byte', () => {
  const entries = readZip(packageBytes());
  assert.deepEqual(entries.map((e) => e.name), SHIP);
  for (const e of entries) assert.ok(e.data.equals(readFileSync(new URL(`../${e.name}`, import.meta.url))), e.name);
  for (const name of entries.map((e) => e.name)) {
    assert.doesNotMatch(name, /(^|\/)\.|^(test|source|scripts|store)\/|\.(md|mjs|map)$|package\.json/, name);
  }
  assert.ok(entries.some((e) => e.name === 'manifest.json'));
});

test('the package build is deterministic', () => {
  assert.ok(packageBytes().equals(packageBytes()));
});

test('the zip in LISTING matches the current build', { skip: existsSync(listed) ? false : 'LISTING zip not built here' }, () => {
  assert.ok(readFileSync(listed).equals(packageBytes()));
});
