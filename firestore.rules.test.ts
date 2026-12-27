import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCentralAlbumDoc,
  isValidAlbumDocId,
  joinChunksToBase64,
  normalizeCustomAudioPayload,
  sanitizePhotoForCloud,
  splitBase64IntoChunks,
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
  // Slide interval out of range
  assert.equal(validateCentralAlbumPayload({ ...valid, slideIntervalSec: 1 }).ok, false);
  assert.equal(validateCentralAlbumPayload({ ...valid, slideIntervalSec: 99 }).ok, false);
  // Audio chunk count out of range
  assert.equal(validateCentralAlbumPayload({ ...valid, audioChunkCount: 31 }).ok, false);
});

test('sanitizePhotoForCloud enforces valid slot index, data URL, dimensions, and transform bounds', () => {
  const valid = sanitizePhotoForCloud({
    slotIndex: 5,
    src: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    width: 800,
    height: 600,
    zoom: 1.5,
    posX: 40,
    posY: 60,
    rotation: 90,
    fitModeOverride: 'cover',
  });
  assert.ok(valid);
  assert.equal(valid.slotIndex, 5);
  assert.equal(valid.rotation, 90);
  assert.equal(valid.fitModeOverride, 'cover');

  // Out of bounds slot
  assert.equal(sanitizePhotoForCloud({ slotIndex: 60, src: 'data:image/jpeg;base64,abcd123456' }), null);
  // Invalid non-data URL
  assert.equal(sanitizePhotoForCloud({ slotIndex: 0, src: 'https://evil.example/x.jpg' }), null);
  // Oversized data URL
  assert.equal(sanitizePhotoForCloud({ slotIndex: 0, src: 'data:image/jpeg;base64,' + 'A'.repeat(490000) }), null);
  // Clamps zoom/pos/rotation safely
  const clamped = sanitizePhotoForCloud({
    slotIndex: 0,
    src: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    width: 0,
    height: 99999,
    zoom: 20,
    posX: -10,
    posY: 200,
    rotation: 45,
    fitModeOverride: 'bogus',
  });
  assert.ok(clamped);
  assert.equal(clamped.width, 800);
  assert.equal(clamped.height, 8000);
  assert.equal(clamped.zoom, 5);
  assert.equal(clamped.posX, 0);
  assert.equal(clamped.posY, 100);
  assert.equal(clamped.rotation, 0);
  assert.equal(clamped.fitModeOverride, '');
});

test('audio chunking round-trips accurately and rejects oversized files', () => {
  const sample = 'ABCD1234'.repeat(500);
  const chunks = splitBase64IntoChunks(sample, 1000);
  assert.equal(chunks.length, 4);
  const rejoined = joinChunksToBase64(
    chunks.map((data, index) => ({ index, data })).reverse()
  );
  assert.equal(rejoined, sample);

  const okAudio = normalizeCustomAudioPayload({
    name: 'Lagu Pernikahan.mp3',
    mime: 'audio/mpeg',
    base64: 'data:audio/mpeg;base64,' + sample,
  });
  assert.equal(okAudio.ok, true);
  if (okAudio.ok) {
    assert.equal(okAudio.audio?.name, 'Lagu Pernikahan.mp3');
    assert.equal(okAudio.audio?.base64, sample);
    assert.ok(okAudio.chunks.length >= 1);
  }

  const tooBig = normalizeCustomAudioPayload({
    name: 'TerlaluBesar.mp3',
    mime: 'audio/mpeg',
    base64: 'A'.repeat(14_000_000),
  });
  assert.equal(tooBig.ok, false);
});

