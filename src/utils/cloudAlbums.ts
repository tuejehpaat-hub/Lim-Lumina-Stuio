/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const ALBUM_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const ALBUM_CODE_PATTERN = /^[A-Za-z0-9\-_]+$/;
export const TEMPLATE_ID_PATTERN = /^[a-z0-9-]+$/;

export const ALLOWED_CATEGORIES = [
  'Wedding',
  'Prewedding',
  'Keluarga',
  'Wisuda',
  'Travel',
  'Lainnya',
] as const;

export const ALLOWED_ORIENTATIONS = ['portrait', 'landscape'] as const;
export const ALLOWED_FIT_MODES = ['adaptive', 'contain', 'cover'] as const;
export const ALLOWED_BACKDROPS = ['paper', 'blur'] as const;

export type AlbumCategory = (typeof ALLOWED_CATEGORIES)[number];
export type AlbumOrientation = (typeof ALLOWED_ORIENTATIONS)[number];
export type AlbumFitMode = (typeof ALLOWED_FIT_MODES)[number];
export type AlbumBackdrop = (typeof ALLOWED_BACKDROPS)[number];

export interface RawPageText {
  title?: unknown;
  caption?: unknown;
}

export interface RawAlbumSyncPayload {
  id: string;
  code?: unknown;
  clientName?: unknown;
  title?: unknown;
  category?: unknown;
  eventDate?: unknown;
  templateId?: unknown;
  orientation?: unknown;
  globalFitMode?: unknown;
  backdropStyle?: unknown;
  trackId?: unknown;
  photoCount?: unknown;
  pageTexts?: unknown;
  pinHash?: unknown;
  isShared?: unknown;
}

export interface CentralAlbumDoc {
  code: string;
  clientName: string;
  title: string;
  category: AlbumCategory;
  eventDate: string;
  templateId: string;
  orientation: AlbumOrientation;
  globalFitMode: AlbumFitMode;
  backdropStyle: AlbumBackdrop;
  trackId: string;
  photoCount: number;
  pageTitles: string[];
  pageCaptions: string[];
  hasPin: boolean;
  pinHash: string;
  ownerId: string;
  ownerName: string;
  isShared: boolean;
}

export interface CentralAlbumRecord extends CentralAlbumDoc {
  id: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export function isValidAlbumDocId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && ALBUM_ID_PATTERN.test(id);
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : fallback;
  return s.slice(0, maxLen);
}

export function buildCentralAlbumDoc(
  raw: RawAlbumSyncPayload,
  ownerId: string,
  ownerName: string
): CentralAlbumDoc {
  const rawCode = clampString(raw.code, 32, 'LA-2026-0001').replace(/[^A-Za-z0-9\-_]/g, '');
  const code = rawCode.length >= 2 ? rawCode : 'LA-2026-0001';

  const rawCategory = clampString(raw.category, 40, 'Lainnya');
  const category: AlbumCategory = (ALLOWED_CATEGORIES as readonly string[]).includes(rawCategory)
    ? (rawCategory as AlbumCategory)
    : 'Lainnya';

  const rawTpl = clampString(raw.templateId, 64, 'editorial-ivory')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '');
  const templateId = rawTpl.length >= 1 ? rawTpl : 'editorial-ivory';

  const rawOri = clampString(raw.orientation, 16, 'portrait');
  const orientation: AlbumOrientation = rawOri === 'landscape' ? 'landscape' : 'portrait';

  const rawFit = clampString(raw.globalFitMode, 16, 'adaptive');
  const globalFitMode: AlbumFitMode = (ALLOWED_FIT_MODES as readonly string[]).includes(rawFit)
    ? (rawFit as AlbumFitMode)
    : 'adaptive';

  const rawBackdrop = clampString(raw.backdropStyle, 16, 'paper');
  const backdropStyle: AlbumBackdrop = rawBackdrop === 'blur' ? 'blur' : 'paper';

  const rawCount = Number(raw.photoCount);
  const photoCount = Number.isFinite(rawCount)
    ? Math.max(0, Math.min(60, Math.round(rawCount)))
    : 0;

  const sourceTexts = Array.isArray(raw.pageTexts) ? (raw.pageTexts as RawPageText[]) : [];
  const boundedTexts = sourceTexts.slice(0, 22);
  const pageTitles = boundedTexts.map((t) => clampString(t?.title, 240));
  const pageCaptions = boundedTexts.map((t) => clampString(t?.caption, 240));

  const pinHash = clampString(raw.pinHash, 128);
  const clientName = clampString(raw.clientName, 120, 'Klien Studio') || 'Klien Studio';
  const title = clampString(raw.title, 160, 'Album Kolase') || 'Album Kolase';

  return {
    code,
    clientName,
    title,
    category,
    eventDate: clampString(raw.eventDate, 40),
    templateId,
    orientation,
    globalFitMode,
    backdropStyle,
    trackId: clampString(raw.trackId, 64, 'ivory-waltz'),
    photoCount,
    pageTitles,
    pageCaptions,
    hasPin: pinHash.length > 0,
    pinHash,
    ownerId: clampString(ownerId, 128),
    ownerName: clampString(ownerName, 80),
    isShared: raw.isShared !== false,
  };
}

export function validateCentralAlbumPayload(doc: CentralAlbumDoc): { ok: boolean; error?: string } {
  if (!ALBUM_CODE_PATTERN.test(doc.code) || doc.code.length < 2 || doc.code.length > 32) {
    return { ok: false, error: 'Kode album tidak valid.' };
  }
  if (!doc.clientName || doc.clientName.length > 120) {
    return { ok: false, error: 'Nama klien wajib diisi (maks 120 karakter).' };
  }
  if (!doc.title || doc.title.length > 160) {
    return { ok: false, error: 'Judul album wajib diisi (maks 160 karakter).' };
  }
  if (!(ALLOWED_CATEGORIES as readonly string[]).includes(doc.category)) {
    return { ok: false, error: 'Kategori tidak valid.' };
  }
  if (!TEMPLATE_ID_PATTERN.test(doc.templateId) || doc.templateId.length > 64) {
    return { ok: false, error: 'Template ID tidak valid.' };
  }
  if (!(ALLOWED_ORIENTATIONS as readonly string[]).includes(doc.orientation)) {
    return { ok: false, error: 'Orientasi tidak valid.' };
  }
  if (!(ALLOWED_FIT_MODES as readonly string[]).includes(doc.globalFitMode)) {
    return { ok: false, error: 'Mode global tidak valid.' };
  }
  if (!(ALLOWED_BACKDROPS as readonly string[]).includes(doc.backdropStyle)) {
    return { ok: false, error: 'Latar belakang tidak valid.' };
  }
  if (!Number.isInteger(doc.photoCount) || doc.photoCount < 0 || doc.photoCount > 60) {
    return { ok: false, error: 'Jumlah foto harus di antara 0 hingga 60.' };
  }
  if (doc.pageTitles.length > 22 || doc.pageCaptions.length > 22) {
    return { ok: false, error: 'Maksimal 22 halaman teks per album.' };
  }
  if (!isValidAlbumDocId(doc.ownerId)) {
    return { ok: false, error: 'ID pemilik tidak valid.' };
  }
  return { ok: true };
}
