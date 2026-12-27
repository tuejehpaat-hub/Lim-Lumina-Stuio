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
  type CentralAlbumRecord,
  isValidAlbumDocId,
  type RawAlbumSyncPayload,
  validateCentralAlbumPayload,
} from '../utils/cloudAlbums';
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
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        code: String(data.code || ''),
        clientName: String(data.clientName || ''),
        title: String(data.title || ''),
        category: data.category || 'Lainnya',
        eventDate: String(data.eventDate || ''),
        templateId: String(data.templateId || 'editorial-ivory'),
        orientation: data.orientation === 'landscape' ? 'landscape' : 'portrait',
        globalFitMode: data.globalFitMode || 'adaptive',
        backdropStyle: data.backdropStyle === 'blur' ? 'blur' : 'paper',
        trackId: String(data.trackId || 'ivory-waltz'),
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
      } as CentralAlbumRecord;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCentralAlbum(raw: RawAlbumSyncPayload): Promise<CentralAlbumRecord> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
  }
  if (!isValidAlbumDocId(raw.id)) {
    throw new Error('ID album tidak valid.');
  }

  const ownerName = user.displayName || (user.email ? user.email.split('@')[0] : 'Studio');
  const payload = buildCentralAlbumDoc(raw, user.uid, ownerName);
  const check = validateCentralAlbumPayload(payload);
  if (!check.ok) {
    throw new Error(check.error || 'Data album tidak valid.');
  }

  const path = `albums/${raw.id}`;
  const ref = doc(db, 'albums', raw.id);

  try {
    const existingSnap = await getDoc(ref);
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
    const now = Date.now();
    return {
      ...payload,
      id: raw.id,
      createdAtMs: existingSnap.exists() ? toMs(existingSnap.data()?.createdAt) : now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      path
    );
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
    await deleteDoc(doc(db, 'albums', albumId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
