import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INVITATION_COVER_MAX_CHARS,
  buildCentralInvitationDoc,
  isValidInvitationDocId,
  validateCentralInvitationPayload,
} from './cloudInvitations.ts';

test('isValidInvitationDocId enforces safe alphanumeric IDs and length bounds', () => {
  assert.equal(isValidInvitationDocId('inv_2026_abc-12'), true);
  assert.equal(isValidInvitationDocId(''), false);
  assert.equal(isValidInvitationDocId('bad/id'), false);
  assert.equal(isValidInvitationDocId('bad id'), false);
  assert.equal(isValidInvitationDocId('a'.repeat(129)), false);
});

test('buildCentralInvitationDoc sanitizes maps URL, cover data URL, category, and defaults', () => {
  const doc = buildCentralInvitationDoc(
    {
      id: 'inv_123',
      code: 'INV 2026!@#01',
      templateId: 'Emerald Heritage!!',
      category: 'KategoriTidakDikenal',
      title: '  Pernikahan Arya & Nadia  ',
      coupleNames: '  Arya & Nadia  ',
      mapsUrl: 'javascript:alert(1)',
      coverDataUrl: 'https://example.com/not-data-url.jpg',
      isShared: false,
    },
    'uid_owner_1',
    'Lim Studio'
  );

  assert.equal(doc.code, 'INV202601');
  assert.equal(doc.templateId, 'emeraldheritage');
  assert.equal(doc.category, 'Pernikahan');
  assert.equal(doc.title, 'Pernikahan Arya & Nadia');
  assert.equal(doc.coupleNames, 'Arya & Nadia');
  assert.equal(doc.mapsUrl, '');
  assert.equal(doc.coverDataUrl, '');
  assert.equal(doc.isShared, false);
  assert.equal(validateCentralInvitationPayload(doc).ok, true);
});

test('buildCentralInvitationDoc preserves valid https mapsUrl and bounded coverDataUrl', () => {
  const validCover = 'data:image/jpeg;base64,AAAA';
  const doc = buildCentralInvitationDoc(
    {
      id: 'inv_456',
      code: 'INV-2026-0002',
      templateId: 'ivory-royal',
      category: 'Lamaran',
      title: 'Lamaran Raka & Salsa',
      coupleNames: 'Raka & Salsa',
      mapsUrl: 'https://maps.google.com/?q=-6.2,106.8',
      coverDataUrl: validCover,
    },
    'uid_owner_2',
    'Admin'
  );

  assert.equal(doc.category, 'Lamaran');
  assert.equal(doc.mapsUrl, 'https://maps.google.com/?q=-6.2,106.8');
  assert.equal(doc.coverDataUrl, validCover);
  assert.equal(doc.isShared, true);
  assert.equal(validateCentralInvitationPayload(doc).ok, true);
});

test('validateCentralInvitationPayload rejects oversized cover, invalid code, and invalid ownerId', () => {
  const base = buildCentralInvitationDoc(
    {
      id: 'inv_789',
      code: 'INV-2026-0003',
      templateId: 'noir-gold',
      category: 'Pernikahan',
      title: 'Test',
      coupleNames: 'A & B',
    },
    'uid_ok',
    'Owner'
  );

  assert.equal(
    validateCentralInvitationPayload({
      ...base,
      coverDataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(INVITATION_COVER_MAX_CHARS),
    }).ok,
    false
  );
  assert.equal(validateCentralInvitationPayload({ ...base, code: 'X' }).ok, false);
  assert.equal(validateCentralInvitationPayload({ ...base, templateId: 'BAD TEMPLATE' }).ok, false);
  assert.equal(validateCentralInvitationPayload({ ...base, ownerId: 'bad/owner' }).ok, false);
  assert.equal(validateCentralInvitationPayload({ ...base, title: '' }).ok, false);
  assert.equal(validateCentralInvitationPayload({ ...base, coupleNames: '' }).ok, false);
});
