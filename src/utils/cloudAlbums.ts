/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const ALBUM_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const ALBUM_CODE_PATTERN = /^[A-Za-z0-9\-_]+$/;
export const TEMPLATE_ID_PATTERN = /^[a-z0-9-]+$/;

export const MAX_PHOTO_SLOTS = 60;
export const PHOTO_SRC_MAX_CHARS = 480_000;
export const AUDIO_CHUNK_CHARS = 450_000;
export const MAX_AUDIO_CHUNKS = 30; // ~10 MB raw audio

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

export interface RawPhotoSyncItem {
  slotIndex?: unknown;
  src?: unknown;
  width?: unknown;
  height?: unknown;
  zoom?: unknown;
  posX?: unknown;
  posY?: unknown;
  rotation?: unknown;
  fitModeOverride?: unknown;
}

export interface RawCustomAudioPayload {
  name?: unknown;
  mime?: unknown;
  base64?: unknown;
}

export interface CloudPhotoRecord {
  slotIndex: number;
  src: string;
  width: number;
  height: number;
  zoom: number;
  posX: number;
  posY: number;
  rotation: 0 | 90 | 180 | 270;
  fitModeOverride: '' | 'adaptive' | 'contain' | 'cover';
}

export interface CloudCustomAudioRecord {
  name: string;
  mime: string;
  base64: string;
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
  slideIntervalSec?: unknown;
  photoCount?: unknown;
  pageTexts?: unknown;
  pinHash?: unknown;
  isShared?: unknown;
  photos?: unknown;
  customAudio?: unknown;
  preserveMedia?: unknown;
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
  slideIntervalSec: number;
  hasCustomAudio: boolean;
  audioName: string;
  audioMime: string;
  audioChunkCount: number;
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

export interface CentralAlbumFullRecord extends CentralAlbumRecord {
  photos: CloudPhotoRecord[];
  customAudio: CloudCustomAudioRecord | null;
}

export function isValidAlbumDocId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && ALBUM_ID_PATTERN.test(id);
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : fallback;
  return s.slice(0, maxLen);
}

function normalizeSlideInterval(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 5;
  return Math.max(3, Math.min(10, Math.round(n)));
}

export function splitBase64IntoChunks(base64: string, chunkSize = AUDIO_CHUNK_CHARS): string[] {
  if (!base64) return [];
  const chunks: string[] = [];
  for (let i = 0; i < base64.length; i += chunkSize) {
    chunks.push(base64.slice(i, i + chunkSize));
  }
  return chunks;
}

export function joinChunksToBase64(chunks: Array<{ index: number; data: string }>): string {
  return [...chunks]
    .sort((a, b) => a.index - b.index)
    .map((c) => c.data)
    .join('');
}

export function sanitizePhotoForCloud(raw: RawPhotoSyncItem): CloudPhotoRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const slotIndex = Math.round(Number(raw.slotIndex));
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_PHOTO_SLOTS) return null;

  const src = typeof raw.src === 'string' ? raw.src.trim() : '';
  if (src.length < 10 || src.length > PHOTO_SRC_MAX_CHARS) return null;
  if (!src.startsWith('data:image/')) return null;

  const rawW = Math.round(Number(raw.width));
  const rawH = Math.round(Number(raw.height));
  const width = Number.isFinite(rawW) && rawW >= 1 ? Math.min(8000, rawW) : 800;
  const height = Number.isFinite(rawH) && rawH >= 1 ? Math.min(8000, rawH) : 600;

  const rawZoom = Number(raw.zoom);
  const zoom = Number.isFinite(rawZoom) ? Math.max(0.5, Math.min(5, rawZoom)) : 1;

  const rawPosX = Number(raw.posX);
  const posX = Number.isFinite(rawPosX) ? Math.max(0, Math.min(100, rawPosX)) : 50;

  const rawPosY = Number(raw.posY);
  const posY = Number.isFinite(rawPosY) ? Math.max(0, Math.min(100, rawPosY)) : 50;

  const rawRot = Math.round(Number(raw.rotation));
  const rotation: 0 | 90 | 180 | 270 =
    rawRot === 90 || rawRot === 180 || rawRot === 270 ? rawRot : 0;

  const rawFit = typeof raw.fitModeOverride === 'string' ? raw.fitModeOverride.trim() : '';
  const fitModeOverride: '' | 'adaptive' | 'contain' | 'cover' =
    rawFit === 'adaptive' || rawFit === 'contain' || rawFit === 'cover' ? rawFit : '';

  return {
    slotIndex,
    src,
    width,
    height,
    zoom,
    posX,
    posY,
    rotation,
    fitModeOverride,
  };
}

export function normalizeCustomAudioPayload(
  raw: unknown
): { ok: true; audio: CloudCustomAudioRecord | null; chunks: string[] } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: true, audio: null, chunks: [] };
  }
  const obj = raw as RawCustomAudioPayload;
  const rawBase64 = typeof obj.base64 === 'string' ? obj.base64.trim() : '';
  if (!rawBase64) {
    return { ok: true, audio: null, chunks: [] };
  }

  // Strip data URL prefix if present so chunks store pure base64
  const commaIdx = rawBase64.indexOf(',');
  const pureBase64 = rawBase64.startsWith('data:') && commaIdx > 0
    ? rawBase64.slice(commaIdx + 1)
    : rawBase64;

  if (!pureBase64) {
    return { ok: true, audio: null, chunks: [] };
  }

  const chunks = splitBase64IntoChunks(pureBase64, AUDIO_CHUNK_CHARS);
  if (chunks.length > MAX_AUDIO_CHUNKS) {
    return {
      ok: false,
      error: 'Ukuran file lagu terlalu besar untuk disimpan ke Cloud (maksimal sekitar 10 MB).',
    };
  }

  const name = clampString(obj.name, 120, 'Lagu Pilihan') || 'Lagu Pilihan';
  const rawMime = clampString(obj.mime, 64, 'audio/mpeg');
  const mime = rawMime.startsWith('audio/') ? rawMime : 'audio/mpeg';

  return {
    ok: true,
    audio: { name, mime, base64: pureBase64 },
    chunks,
  };
}

export function buildCentralAlbumDoc(
  raw: RawAlbumSyncPayload,
  ownerId: string,
  ownerName: string,
  audioMetaOverride?: {
    hasCustomAudio: boolean;
    audioName: string;
    audioMime: string;
    audioChunkCount: number;
  }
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

  const hasCustomAudio = audioMetaOverride ? audioMetaOverride.hasCustomAudio : false;
  const audioName = audioMetaOverride ? clampString(audioMetaOverride.audioName, 120) : '';
  const audioMime = audioMetaOverride ? clampString(audioMetaOverride.audioMime, 64) : '';
  const audioChunkCount = audioMetaOverride
    ? Math.max(0, Math.min(MAX_AUDIO_CHUNKS, Math.round(audioMetaOverride.audioChunkCount)))
    : 0;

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
    slideIntervalSec: normalizeSlideInterval(raw.slideIntervalSec),
    hasCustomAudio,
    audioName,
    audioMime,
    audioChunkCount,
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
  if (!Number.isInteger(doc.slideIntervalSec) || doc.slideIntervalSec < 3 || doc.slideIntervalSec > 10) {
    return { ok: false, error: 'Kecepatan slideshow harus antara 3 hingga 10 detik.' };
  }
  if (!Number.isInteger(doc.audioChunkCount) || doc.audioChunkCount < 0 || doc.audioChunkCount > MAX_AUDIO_CHUNKS) {
    return { ok: false, error: 'Jumlah potongan audio melebihi batas Cloud.' };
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
