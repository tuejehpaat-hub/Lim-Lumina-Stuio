import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCentralAlbumDoc,
  isValidAlbumDocId,
  validateCentralAlbumPayload,
} from './src/utils/cloudAlbums.ts';

const baseInput = {
  id: 'alb_1730000000_ab12',
  code: 'LK-4821',
  clientName: 'Budi & Ani',
  title: 'The Wedding of Budi & Ani',
  category: 'Wedding',
  eventDate: '2026-12-20',
  templateId: 'peony-garden',
  orientation: 'portrait',
  globalFitMode: 'adaptive',
  backdropStyle: 'paper',
  trackId: 'ivory-waltz',
  photoCount: 60,
  pageTexts: Array.from({ length: 22 }, (_, i) => ({
    title: `Halaman ${i + 1}`,
    caption: `Catatan ${i + 1}`,
  })),
  pinHash: '',
  isShared: true,
};

test('isValidAlbumDocId enforces safe bounded IDs matching rules regex', () => {
  assert.equal(isValidAlbumDocId('alb_1730000000_ab12'), true);
  assert.equal(isValidAlbumDocId('bad id spaces'), false);
  assert.equal(isValidAlbumDocId('bad/slash'), false);
  assert.equal(isValidAlbumDocId('a'.repeat(129)), false);
  assert.equal(isValidAlbumDocId(''), false);
});

test('buildCentralAlbumDoc sanitizes and bounds payloads to match blueprint & rules', () => {
  const doc = buildCentralAlbumDoc(
    {
      ...baseInput,
      title: 'T'.repeat(300),
      category: 'UnknownCategory',
      photoCount: 99,
      pageTexts: Array.from({ length: 30 }, (_, i) => ({
        title: `Title ${i}`,
        caption: `Cap ${i}`,
      })),
    },
    'user_uid_1',
    'Studio User'
  );

  assert.equal(doc.title.length, 160);
  assert.equal(doc.category, 'Lainnya');
  assert.equal(doc.photoCount, 60);
  assert.equal(doc.pageTitles.length, 22);
  assert.equal(doc.pageCaptions.length, 22);
  assert.equal(doc.ownerId, 'user_uid_1');
  assert.equal(doc.hasPin, false);
  assert.equal(validateCentralAlbumPayload(doc).ok, true);
});

test('validateCentralAlbumPayload rejects dirty-dozen invalid payloads', () => {
  const valid = buildCentralAlbumDoc(baseInput, 'user_uid_1', 'Studio User');

  // Identity / ownerId poisoning
  assert.equal(validateCentralAlbumPayload({ ...valid, ownerId: 'bad id!' }).ok, false);
  // Value poisoning (enum)
  assert.equal(validateCentralAlbumPayload({ ...valid, orientation: 'diagonal' as 'portrait' }).ok, false);
  assert.equal(validateCentralAlbumPayload({ ...valid, backdropStyle: 'neon' as 'paper' }).ok, false);
  assert.equal(validateCentralAlbumPayload({ ...valid, globalFitMode: 'stretch' as 'adaptive' }).ok, false);
  // Photo count out of range
  assert.equal(validateCentralAlbumPayload({ ...valid, photoCount: 999 }).ok, false);
  // Unbounded page arrays
  assert.equal(
    validateCentralAlbumPayload({ ...valid, pageTitles: Array(25).fill('x') }).ok,
    false
  );
  // Overlong title
  assert.equal(validateCentralAlbumPayload({ ...valid, title: 'x'.repeat(161) }).ok, false);
});
