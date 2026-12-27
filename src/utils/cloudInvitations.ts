/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const INVITATION_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const INVITATION_CODE_PATTERN = /^[A-Za-z0-9\-_]+$/;
export const INVITATION_TEMPLATE_PATTERN = /^[a-z0-9-]+$/;

export const INVITATION_COVER_MAX_CHARS = 350_000;

export const ALLOWED_INVITATION_CATEGORIES = [
  'Pernikahan',
  'Lamaran',
  'Khitanan',
  'Ulang Tahun',
  'Wisuda',
  'Syukuran',
] as const;

export type InvitationCategory = (typeof ALLOWED_INVITATION_CATEGORIES)[number];

export interface RawInvitationSyncPayload {
  id: string;
  code?: unknown;
  templateId?: unknown;
  category?: unknown;
  title?: unknown;
  coupleNames?: unknown;
  parentsInfo?: unknown;
  eventDateText?: unknown;
  session1Title?: unknown;
  session1Time?: unknown;
  session2Title?: unknown;
  session2Time?: unknown;
  venueName?: unknown;
  venueAddress?: unknown;
  mapsUrl?: unknown;
  quoteText?: unknown;
  giftBank?: unknown;
  giftAccount?: unknown;
  giftHolder?: unknown;
  trackId?: unknown;
  coverDataUrl?: unknown;
  isShared?: unknown;
}

export interface CentralInvitationDoc {
  code: string;
  templateId: string;
  category: InvitationCategory;
  title: string;
  coupleNames: string;
  parentsInfo: string;
  eventDateText: string;
  session1Title: string;
  session1Time: string;
  session2Title: string;
  session2Time: string;
  venueName: string;
  venueAddress: string;
  mapsUrl: string;
  quoteText: string;
  giftBank: string;
  giftAccount: string;
  giftHolder: string;
  trackId: string;
  coverDataUrl: string;
  ownerId: string;
  ownerName: string;
  isShared: boolean;
}

export interface CentralInvitationRecord extends CentralInvitationDoc {
  id: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export function isValidInvitationDocId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && INVITATION_ID_PATTERN.test(id);
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : fallback;
  return s.slice(0, maxLen);
}

function sanitizeMapsUrl(val: unknown): string {
  const s = clampStr(val, 400);
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return '';
}

function sanitizeCoverDataUrl(val: unknown): string {
  const s = typeof val === 'string' ? val.trim() : '';
  if (!s) return '';
  if (!s.startsWith('data:image/')) return '';
  if (s.length > INVITATION_COVER_MAX_CHARS) return '';
  return s;
}

export function buildCentralInvitationDoc(
  raw: RawInvitationSyncPayload,
  ownerId: string,
  ownerName: string
): CentralInvitationDoc {
  const rawCode = clampStr(raw.code, 32, 'INV-2026-0001').replace(/[^A-Za-z0-9\-_]/g, '');
  const code = rawCode.length >= 2 ? rawCode : 'INV-2026-0001';

  const rawTpl = clampStr(raw.templateId, 64, 'ivory-royal')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '');
  const templateId = rawTpl.length >= 1 ? rawTpl : 'ivory-royal';

  const rawCat = clampStr(raw.category, 40, 'Pernikahan');
  const category: InvitationCategory = (ALLOWED_INVITATION_CATEGORIES as readonly string[]).includes(rawCat)
    ? (rawCat as InvitationCategory)
    : 'Pernikahan';

  return {
    code,
    templateId,
    category,
    title: clampStr(raw.title, 120, 'Undangan Spesial') || 'Undangan Spesial',
    coupleNames: clampStr(raw.coupleNames, 120, 'Nama Utama') || 'Nama Utama',
    parentsInfo: clampStr(raw.parentsInfo, 260),
    eventDateText: clampStr(raw.eventDateText, 80),
    session1Title: clampStr(raw.session1Title, 80, 'Akad / Pemberkatan'),
    session1Time: clampStr(raw.session1Time, 80),
    session2Title: clampStr(raw.session2Title, 80, 'Resepsi'),
    session2Time: clampStr(raw.session2Time, 80),
    venueName: clampStr(raw.venueName, 140),
    venueAddress: clampStr(raw.venueAddress, 260),
    mapsUrl: sanitizeMapsUrl(raw.mapsUrl),
    quoteText: clampStr(raw.quoteText, 500),
    giftBank: clampStr(raw.giftBank, 60),
    giftAccount: clampStr(raw.giftAccount, 60),
    giftHolder: clampStr(raw.giftHolder, 100),
    trackId: clampStr(raw.trackId, 64, 'ivory-waltz'),
    coverDataUrl: sanitizeCoverDataUrl(raw.coverDataUrl),
    ownerId: clampStr(ownerId, 128),
    ownerName: clampStr(ownerName, 80),
    isShared: raw.isShared !== false,
  };
}

export function validateCentralInvitationPayload(
  doc: CentralInvitationDoc
): { ok: boolean; error?: string } {
  if (!INVITATION_CODE_PATTERN.test(doc.code) || doc.code.length < 2 || doc.code.length > 32) {
    return { ok: false, error: 'Kode undangan tidak valid.' };
  }
  if (!INVITATION_TEMPLATE_PATTERN.test(doc.templateId) || doc.templateId.length > 64) {
    return { ok: false, error: 'Template undangan tidak valid.' };
  }
  if (!(ALLOWED_INVITATION_CATEGORIES as readonly string[]).includes(doc.category)) {
    return { ok: false, error: 'Kategori acara tidak valid.' };
  }
  if (!doc.title || doc.title.length > 120) {
    return { ok: false, error: 'Judul undangan wajib diisi (maks 120 karakter).' };
  }
  if (!doc.coupleNames || doc.coupleNames.length > 120) {
    return { ok: false, error: 'Nama pasangan/utama wajib diisi (maks 120 karakter).' };
  }
  if (doc.coverDataUrl && (!doc.coverDataUrl.startsWith('data:image/') || doc.coverDataUrl.length > INVITATION_COVER_MAX_CHARS)) {
    return { ok: false, error: 'Ukuran foto sampul undangan melebihi batas Cloud.' };
  }
  if (!isValidInvitationDocId(doc.ownerId)) {
    return { ok: false, error: 'ID pemilik tidak valid.' };
  }
  return { ok: true };
}
