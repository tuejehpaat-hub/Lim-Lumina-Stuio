/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  buildCentralAlbumDoc,
  type CentralAlbumFullRecord,
  type CentralAlbumRecord,
  type CloudCustomAudioRecord,
  type CloudPhotoRecord,
  isValidAlbumDocId,
  joinChunksToBase64,
  MAX_AUDIO_CHUNKS,
  MAX_PHOTO_SLOTS,
  normalizeCustomAudioPayload,
  type RawAlbumSyncPayload,
  type RawPhotoSyncItem,
  sanitizePhotoForCloud,
  validateCentralAlbumPayload,
} from '../utils/cloudAlbums';
import {
  buildCentralInvitationDoc,
  type CentralInvitationRecord,
  isValidInvitationDocId,
  type RawInvitationSyncPayload,
  validateCentralInvitationPayload,
} from '../utils/cloudInvitations';
import { auth, db } from './firebaseApp';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function upsertPrivateProfile(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !user.email) {
    return;
  }
  const path = `users/${user.uid}/private`;
  const ref = doc(db, 'users', user.uid, 'private', 'profile');
  try {
    await setDoc(ref, {
      uid: user.uid,
      email: user.email.slice(0, 160),
      displayName: (user.displayName || user.email.split('@')[0] || 'Pengguna').slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/profile`);
  }
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val;
  }
  return 0;
}

function mapDocToAlbumRecord(id: string, data: Record<string, unknown>): CentralAlbumRecord {
  const rawInterval = Number(data.slideIntervalSec);
  const slideIntervalSec = Number.isFinite(rawInterval)
    ? Math.max(3, Math.min(10, Math.round(rawInterval)))
    : 5;
  return {
    id,
    code: String(data.code || ''),
    clientName: String(data.clientName || ''),
    title: String(data.title || ''),
    category: (data.category as CentralAlbumRecord['category']) || 'Lainnya',
    eventDate: String(data.eventDate || ''),
    templateId: String(data.templateId || 'editorial-ivory'),
    orientation: data.orientation === 'landscape' ? 'landscape' : 'portrait',
    globalFitMode: (data.globalFitMode as CentralAlbumRecord['globalFitMode']) || 'adaptive',
    backdropStyle: data.backdropStyle === 'blur' ? 'blur' : 'paper',
    trackId: String(data.trackId || 'ivory-waltz'),
    slideIntervalSec,
    hasCustomAudio: Boolean(data.hasCustomAudio),
    audioName: String(data.audioName || ''),
    audioMime: String(data.audioMime || 'audio/mpeg'),
    audioChunkCount: Math.max(0, Math.min(MAX_AUDIO_CHUNKS, Number(data.audioChunkCount) || 0)),
    photoCount: Number(data.photoCount) || 0,
    pageTitles: Array.isArray(data.pageTitles) ? data.pageTitles.map(String) : [],
    pageCaptions: Array.isArray(data.pageCaptions) ? data.pageCaptions.map(String) : [],
    hasPin: Boolean(data.hasPin),
    pinHash: String(data.pinHash || ''),
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || ''),
    isShared: Boolean(data.isShared),
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

async function runInBatches<T>(
  items: T[],
  batchSize: number,
  fn: (item: T) => Promise<void>
): Promise<void> {
  for (let i = 0; i < items.length; i += batchSize) {
    const slice = items.slice(i, i + batchSize);
    await Promise.all(slice.map(fn));
  }
}

export async function listCentralAlbums(): Promise<CentralAlbumRecord[]> {
  if (!auth.currentUser) {
    return [];
  }
  const path = 'albums';
  try {
    const q = query(
      collection(db, path),
      where('isShared', '==', true),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToAlbumRecord(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadCentralAlbumFull(
  albumId: string,
  albumCode?: string
): Promise<CentralAlbumFullRecord | null> {
  let targetId = isValidAlbumDocId(albumId) ? albumId : '';
  let snapData: Record<string, unknown> | null = null;

  if (targetId) {
    const path = `albums/${targetId}`;
    try {
      const snap = await getDoc(doc(db, 'albums', targetId));
      if (snap.exists()) {
        snapData = snap.data();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  // Fallback by album code only for authenticated users (list requires sign-in)
  if (!snapData && albumCode && auth.currentUser) {
    const cleanCode = albumCode.trim();
    if (cleanCode.length >= 2) {
      try {
        const q = query(
          collection(db, 'albums'),
          where('isShared', '==', true),
          where('code', '==', cleanCode),
          limit(1)
        );
        const listSnap = await getDocs(q);
        if (!listSnap.empty) {
          targetId = listSnap.docs[0].id;
          snapData = listSnap.docs[0].data();
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'albums');
      }
    }
  }

  if (!targetId || !snapData) {
    return null;
  }

  const base = mapDocToAlbumRecord(targetId, snapData);

  // Fetch photos subcollection
  const photos: CloudPhotoRecord[] = [];
  try {
    const photosSnap = await getDocs(
      query(collection(db, 'albums', targetId, 'photos'), limit(MAX_PHOTO_SLOTS))
    );
    photosSnap.docs.forEach((d) => {
      const p = sanitizePhotoForCloud(d.data() as RawPhotoSyncItem);
      if (p) photos.push(p);
    });
    photos.sort((a, b) => a.slotIndex - b.slotIndex);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `albums/${targetId}/photos`);
  }

  // Fetch custom audio chunks if present
  let customAudio: CloudCustomAudioRecord | null = null;
  if (base.hasCustomAudio && base.audioChunkCount > 0) {
    try {
      const chunksSnap = await getDocs(
        query(collection(db, 'albums', targetId, 'audioChunks'), limit(MAX_AUDIO_CHUNKS))
      );
      const chunks: Array<{ index: number; data: string }> = [];
      chunksSnap.docs.forEach((d) => {
        const c = d.data();
        const idx = Number(c.index);
        if (Number.isInteger(idx) && typeof c.data === 'string' && c.data.length > 0) {
          chunks.push({ index: idx, data: c.data });
        }
      });
      if (chunks.length > 0) {
        customAudio = {
          name: base.audioName || 'Lagu Pilihan',
          mime: base.audioMime || 'audio/mpeg',
          base64: joinChunksToBase64(chunks),
        };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `albums/${targetId}/audioChunks`);
    }
  }

  return {
    ...base,
    photos,
    customAudio,
  };
}

export async function saveCentralAlbum(
  raw: RawAlbumSyncPayload
): Promise<{ record: CentralAlbumRecord; savedPhotoCount: number; savedAudio: boolean }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
  }
  if (!isValidAlbumDocId(raw.id)) {
    throw new Error('ID album tidak valid.');
  }

  const preserveMedia = raw.preserveMedia === true;

  // Prepare sanitized photos when provided
  const hasPhotosInput = Array.isArray(raw.photos);
  const sanitizedPhotos: CloudPhotoRecord[] = [];
  if (hasPhotosInput) {
    for (const item of raw.photos as RawPhotoSyncItem[]) {
      const clean = sanitizePhotoForCloud(item);
      if (clean) sanitizedPhotos.push(clean);
    }
  }

  // Prepare chunked custom audio when provided
  const hasAudioInput = Object.prototype.hasOwnProperty.call(raw, 'customAudio');
  const audioCheck = hasAudioInput
    ? normalizeCustomAudioPayload(raw.customAudio)
    : ({ ok: true, audio: null, chunks: [] } as const);
  if (!audioCheck.ok) {
    throw new Error(audioCheck.error);
  }

  const path = `albums/${raw.id}`;
  const ref = doc(db, 'albums', raw.id);
  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
  const existingData = existingSnap.exists() ? existingSnap.data() : null;
  const effectiveOwnerId = existingData?.ownerId ? String(existingData.ownerId) : user.uid;

  const ownerName = user.displayName || (user.email ? user.email.split('@')[0] : 'Studio');
  const audioMetaOverride = preserveMedia && !hasAudioInput && existingData
    ? {
        hasCustomAudio: Boolean(existingData.hasCustomAudio),
        audioName: String(existingData.audioName || ''),
        audioMime: String(existingData.audioMime || ''),
        audioChunkCount: Number(existingData.audioChunkCount) || 0,
      }
    : {
        hasCustomAudio: Boolean(audioCheck.audio && audioCheck.chunks.length > 0),
        audioName: audioCheck.audio?.name || '',
        audioMime: audioCheck.audio?.mime || '',
        audioChunkCount: audioCheck.chunks.length,
      };

  const payload = buildCentralAlbumDoc(
    {
      ...raw,
      photoCount: hasPhotosInput ? sanitizedPhotos.length : raw.photoCount,
    },
    effectiveOwnerId,
    ownerName,
    audioMetaOverride
  );
  const check = validateCentralAlbumPayload(payload);
  if (!check.ok) {
    throw new Error(check.error || 'Data album tidak valid.');
  }

  try {
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        code: payload.code,
        clientName: payload.clientName,
        title: payload.title,
        category: payload.category,
        eventDate: payload.eventDate,
        templateId: payload.templateId,
        orientation: payload.orientation,
        globalFitMode: payload.globalFitMode,
        backdropStyle: payload.backdropStyle,
        trackId: payload.trackId,
        slideIntervalSec: payload.slideIntervalSec,
        hasCustomAudio: payload.hasCustomAudio,
        audioName: payload.audioName,
        audioMime: payload.audioMime,
        audioChunkCount: payload.audioChunkCount,
        photoCount: payload.photoCount,
        pageTitles: payload.pageTitles,
        pageCaptions: payload.pageCaptions,
        hasPin: payload.hasPin,
        pinHash: payload.pinHash,
        ownerName: payload.ownerName,
        isShared: payload.isShared,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Sync photos subcollection after parent doc exists (Master Gate)
    if (hasPhotosInput) {
      const photosCol = collection(db, 'albums', raw.id, 'photos');
      const existingPhotosSnap = await getDocs(query(photosCol, limit(MAX_PHOTO_SLOTS)));
      const newKeys = new Set(sanitizedPhotos.map((p) => String(p.slotIndex)));

      await runInBatches(sanitizedPhotos, 6, async (photo) => {
        await setDoc(doc(photosCol, String(photo.slotIndex)), {
          slotIndex: photo.slotIndex,
          src: photo.src,
          width: photo.width,
          height: photo.height,
          zoom: photo.zoom,
          posX: photo.posX,
          posY: photo.posY,
          rotation: photo.rotation,
          fitModeOverride: photo.fitModeOverride,
          ownerId: effectiveOwnerId,
          updatedAt: serverTimestamp(),
        });
      });

      const stalePhotoDocs = existingPhotosSnap.docs.filter((d) => !newKeys.has(d.id));
      await runInBatches(stalePhotoDocs, 8, async (d) => {
        await deleteDoc(d.ref);
      });
    }

    // Sync audioChunks subcollection after parent doc exists (Master Gate)
    if (hasAudioInput) {
      const audioCol = collection(db, 'albums', raw.id, 'audioChunks');
      const existingAudioSnap = await getDocs(query(audioCol, limit(MAX_AUDIO_CHUNKS)));

      if (audioCheck.audio && audioCheck.chunks.length > 0) {
        const chunkItems = audioCheck.chunks.map((data, index) => ({ index, data }));
        await runInBatches(chunkItems, 4, async (item) => {
          await setDoc(doc(audioCol, String(item.index)), {
            index: item.index,
            data: item.data,
            ownerId: effectiveOwnerId,
            updatedAt: serverTimestamp(),
          });
        });

        const staleChunks = existingAudioSnap.docs.filter(
          (d) => Number(d.id) >= audioCheck.chunks.length
        );
        await runInBatches(staleChunks, 6, async (d) => {
          await deleteDoc(d.ref);
        });
      } else {
        await runInBatches(existingAudioSnap.docs, 6, async (d) => {
          await deleteDoc(d.ref);
        });
      }
    }

    const now = Date.now();
    return {
      record: {
        ...payload,
        id: raw.id,
        createdAtMs: existingSnap.exists() ? toMs(existingSnap.data()?.createdAt) : now,
        updatedAtMs: now,
      },
      savedPhotoCount: hasPhotosInput ? sanitizedPhotos.length : payload.photoCount,
      savedAudio: payload.hasCustomAudio,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCentralAlbum(albumId: string): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
  }
  if (!isValidAlbumDocId(albumId)) {
    throw new Error('ID album tidak valid.');
  }
  const path = `albums/${albumId}`;
  try {
    // Delete subcollections while parent doc still satisfies Master Gate
    const photosSnap = await getDocs(
      query(collection(db, 'albums', albumId, 'photos'), limit(MAX_PHOTO_SLOTS))
    );
    await runInBatches(photosSnap.docs, 8, async (d) => {
      await deleteDoc(d.ref);
    });

    const audioSnap = await getDocs(
      query(collection(db, 'albums', albumId, 'audioChunks'), limit(MAX_AUDIO_CHUNKS))
    );
    await runInBatches(audioSnap.docs, 6, async (d) => {
      await deleteDoc(d.ref);
    });

    await deleteDoc(doc(db, 'albums', albumId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapDocToInvitationRecord(
  id: string,
  data: Record<string, unknown>
): CentralInvitationRecord {
  return {
    id,
    code: String(data.code || ''),
    templateId: String(data.templateId || 'ivory-royal'),
    category: (data.category as CentralInvitationRecord['category']) || 'Pernikahan',
    title: String(data.title || 'Undangan Spesial'),
    coupleNames: String(data.coupleNames || ''),
    parentsInfo: String(data.parentsInfo || ''),
    eventDateText: String(data.eventDateText || ''),
    session1Title: String(data.session1Title || 'Akad / Pemberkatan'),
    session1Time: String(data.session1Time || ''),
    session2Title: String(data.session2Title || 'Resepsi'),
    session2Time: String(data.session2Time || ''),
    venueName: String(data.venueName || ''),
    venueAddress: String(data.venueAddress || ''),
    mapsUrl: String(data.mapsUrl || ''),
    quoteText: String(data.quoteText || ''),
    giftBank: String(data.giftBank || ''),
    giftAccount: String(data.giftAccount || ''),
    giftHolder: String(data.giftHolder || ''),
    trackId: String(data.trackId || 'ivory-waltz'),
    coverDataUrl: String(data.coverDataUrl || ''),
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || ''),
    isShared: Boolean(data.isShared),
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

export async function listCentralInvitations(): Promise<CentralInvitationRecord[]> {
  if (!auth.currentUser) {
    return [];
  }
  const path = 'invitations';
  try {
    const q = query(
      collection(db, path),
      where('isShared', '==', true),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToInvitationRecord(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadCentralInvitation(
  invitationId: string
): Promise<CentralInvitationRecord | null> {
  if (!isValidInvitationDocId(invitationId)) {
    return null;
  }
  const path = `invitations/${invitationId}`;
  try {
    const snap = await getDoc(doc(db, 'invitations', invitationId));
    if (!snap.exists()) {
      return null;
    }
    return mapDocToInvitationRecord(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCentralInvitation(
  raw: RawInvitationSyncPayload
): Promise<CentralInvitationRecord> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk terlebih dahulu.');
  }
  if (!isValidInvitationDocId(raw.id)) {
    throw new Error('ID undangan tidak valid.');
  }
  const path = `invitations/${raw.id}`;
  const ref = doc(db, 'invitations', raw.id);
  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
  const existingData = existingSnap.exists() ? existingSnap.data() : null;
  const effectiveOwnerId = existingData?.ownerId ? String(existingData.ownerId) : user.uid;
  const ownerName = user.displayName || (user.email ? user.email.split('@')[0] : 'Studio');

  const payload = buildCentralInvitationDoc(raw, effectiveOwnerId, ownerName);
  const check = validateCentralInvitationPayload(payload);
  if (!check.ok) {
    throw new Error(check.error || 'Data undangan tidak valid.');
  }

  try {
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        code: payload.code,
        templateId: payload.templateId,
        category: payload.category,
        title: payload.title,
        coupleNames: payload.coupleNames,
        parentsInfo: payload.parentsInfo,
        eventDateText: payload.eventDateText,
        session1Title: payload.session1Title,
        session1Time: payload.session1Time,
        session2Title: payload.session2Title,
        session2Time: payload.session2Time,
        venueName: payload.venueName,
        venueAddress: payload.venueAddress,
        mapsUrl: payload.mapsUrl,
        quoteText: payload.quoteText,
        giftBank: payload.giftBank,
        giftAccount: payload.giftAccount,
        giftHolder: payload.giftHolder,
        trackId: payload.trackId,
        coverDataUrl: payload.coverDataUrl,
        ownerName: payload.ownerName,
        isShared: payload.isShared,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const now = Date.now();
    return {
      ...payload,
      id: raw.id,
      createdAtMs: existingSnap.exists() ? toMs(existingSnap.data()?.createdAt) : now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCentralInvitation(invitationId: string): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Silakan masuk terlebih dahulu.');
  }
  if (!isValidInvitationDocId(invitationId)) {
    throw new Error('ID undangan tidak valid.');
  }
  const path = `invitations/${invitationId}`;
  try {
    await deleteDoc(doc(db, 'invitations', invitationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
