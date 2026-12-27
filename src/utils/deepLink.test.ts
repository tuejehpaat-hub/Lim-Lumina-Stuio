import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEmbeddedAppUrl, LUMINA_ASSET_PATH } from './deepLink';

test('returns base local asset path when hash is empty', () => {
  assert.equal(buildEmbeddedAppUrl(), LUMINA_ASSET_PATH);
  assert.equal(buildEmbeddedAppUrl(LUMINA_ASSET_PATH, '   '), LUMINA_ASSET_PATH);
});

test('preserves deep-link hash fragments with or without leading #', () => {
  assert.equal(
    buildEmbeddedAppUrl(LUMINA_ASSET_PATH, '#album=LA-2026-DEMO&to=Budi'),
    `${LUMINA_ASSET_PATH}#album=LA-2026-DEMO&to=Budi`
  );
  assert.equal(
    buildEmbeddedAppUrl(LUMINA_ASSET_PATH, 'album=LA-2026-PRWD'),
    `${LUMINA_ASSET_PATH}#album=LA-2026-PRWD`
  );
});

test('falls back to default local asset path if given an unexpected path', () => {
  assert.equal(buildEmbeddedAppUrl('https://evil.example/x.html', '#lk=1'), `${LUMINA_ASSET_PATH}#lk=1`);
});
