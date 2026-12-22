// The store images in LISTING (built by scripts/store-assets.mjs) have the sizes and format
// the Chrome Web Store asks for, and the store copy stays within the field limits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { readPng } from '../scripts/lib/png.mjs';

const listing = (f) => new URL(`../../../LISTING/${f}`, import.meta.url);
const IMAGES = [
  ['screenshot-1-named.png', 1280, 800, 2],
  ['screenshot-2-category-leader.png', 1280, 800, 2],
  ['screenshot-3-not-in-index.png', 1280, 800, 2],
  ['screenshot-4-search.png', 1280, 800, 2],
  ['promo-small-440x280.png', 440, 280, 2],
  ['promo-marquee-1400x560.png', 1400, 560, 2],
  ['icon-128.png', 128, 128, 6],
];
const built = IMAGES.every(([f]) => existsSync(listing(f)));

test('store images have the required sizes, 24-bit PNG without alpha', { skip: built ? false : 'store images not built here' }, () => {
  for (const [file, w, h, color] of IMAGES) {
    const img = readPng(readFileSync(listing(file)));
    assert.equal(img.width, w, file);
    assert.equal(img.height, h, file);
    assert.equal(img.color, color, `${file} color type`);
  }
  assert.ok(readFileSync(listing('icon-128.png')).equals(readFileSync(new URL('../icons/icon-128.png', import.meta.url))));
});

test('icon-128 has 96 px artwork inside 16 px of transparent padding', () => {
  const img = readPng(readFileSync(new URL('../icons/icon-128.png', import.meta.url)));
  const alpha = (x, y) => img.pixels[(y * 128 + x) * 4 + 3];
  for (let i = 0; i < 128; i++) {
    for (const [x, y] of [[i, 0], [i, 15], [0, i], [15, i], [i, 127], [i, 112], [127, i], [112, i]]) assert.equal(alpha(x, y), 0, `${x},${y}`);
  }
  // The mark has round corners, so its edges are asked at their middle.
  for (const [x, y] of [[64, 16], [64, 111], [16, 64], [111, 64]]) assert.equal(alpha(x, y), 255, `${x},${y}`);
  assert.equal(alpha(16, 16), 0);
  assert.equal(alpha(64, 64), 255);
});

test('listing fields fit the store limits', () => {
  const md = readFileSync(new URL('../store/LISTING_FIELDS.md', import.meta.url), 'utf8');
  const field = (label) => md.split(`${label}`)[1].split('>>>\n')[1].split('\n<<<')[0];
  const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url)));
  assert.equal(field('Summary'), manifest.description);
  assert.equal(field('Summary').length, 124);
  assert.ok(field('Summary').length <= 132);
  assert.equal(field('Name'), manifest.name);
  assert.ok(field('Name').length <= 75);
  assert.ok(field('Description:').length <= 16000);
  assert.equal(field('Privacy policy URL'), 'https://broadcastwell.com/ai-shortlist-check#privacy');
});
