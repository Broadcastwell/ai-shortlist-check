// Builds the Chrome Web Store package: only the files listed in scripts/lib/ship.mjs.
//   node scripts/package.mjs [output.zip]
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHIP } from './lib/ship.mjs';
import { buildZip, readZip } from './lib/zip.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const version = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8')).version;

export function packageBytes() {
  return buildZip(SHIP.map((name) => ({ name, data: readFileSync(join(ROOT, name)) })));
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const out = resolve(process.argv[2] || join(ROOT, '..', '..', 'LISTING', `ai-shortlist-check-${version}.zip`));
  const zip = packageBytes();
  const back = readZip(zip);
  if (back.map((e) => e.name).join('\n') !== SHIP.join('\n')) throw new Error('zip contents differ from the ship list');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, zip);
  const sha = createHash('sha256').update(zip).digest('hex');
  console.log(`${out}\n${SHIP.length} files, ${zip.length} bytes, sha256 ${sha}`);
}
