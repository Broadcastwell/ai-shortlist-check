import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url)));

test('Manifest V3, version 1.0.1', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, '1.0.1');
  assert.equal(manifest.name, 'AI Shortlist Check by Broadcastwell');
  assert.ok(manifest.description.length <= 132, 'description within 132 characters');
});

test('permissions are exactly ["activeTab"]', () => {
  assert.deepEqual(manifest.permissions, ['activeTab']);
});

test('no host permissions, content scripts or background work', () => {
  for (const key of ['host_permissions', 'optional_permissions', 'optional_host_permissions', 'content_scripts', 'background',
    'web_accessible_resources', 'externally_connectable', 'content_security_policy', 'declarative_net_request', 'chrome_url_overrides',
    'update_url', 'key', 'oauth2', 'sandbox']) {
    assert.equal(manifest[key], undefined, key);
  }
});

test('popup and every icon exist', () => {
  assert.equal(manifest.action.default_popup, 'popup.html');
  for (const path of [manifest.action.default_popup, ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon)]) {
    assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), path);
  }
  assert.deepEqual(Object.keys(manifest.icons), ['16', '32', '48', '128']);
});

test('icons have the declared pixel sizes', () => {
  for (const [size, path] of Object.entries(manifest.icons)) {
    const png = readFileSync(new URL(`../${path}`, import.meta.url));
    assert.equal(png.toString('latin1', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), Number(size), `${path} width`);
    assert.equal(png.readUInt32BE(20), Number(size), `${path} height`);
  }
});
