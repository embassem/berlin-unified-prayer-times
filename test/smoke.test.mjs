import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('package entry point loads as an ES module', async () => {
  const entry = await import('berlin-unified-prayer-times');
  assert.equal(Object.prototype.toString.call(entry), '[object Module]');
});

test('package metadata protects the infrastructure-only release', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(manifest.license, 'MIT');
  assert.equal(manifest.private, true);
  assert.equal(manifest.exports.types, './src/index.d.ts');
});
