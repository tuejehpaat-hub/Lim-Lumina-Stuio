/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  CentralAlbumFullRecord,
  CentralAlbumRecord,
  RawAlbumSyncPayload,
} from './cloudAlbums';
import type {
  CentralInvitationRecord,
  RawInvitationSyncPayload,
} from './cloudInvitations';

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

export type DriveAuthMessage = {
  type: 'LUMINA_DRIVE_AUTH';
  accessToken: string;
  expiresAt: number;
  userEmail: string;
};

export type DriveDisconnectMessage = {
  type: 'LUMINA_DRIVE_DISCONNECT';
};

export type CloudLoadAlbumMessage = {
  type: 'LUMINA_CLOUD_LOAD_ALBUM';
  album: CentralAlbumFullRecord;
  targetView?: 'editor' | 'preview';
  startPlaying?: boolean;
};

export type CloudFullAlbumResultMessage = {
  type: 'LUMINA_CLOUD_FULL_ALBUM_RESULT';
  requestId: string;
  ok: boolean;
  album: CentralAlbumFullRecord | null;
  error?: string;
};

export type CloudSaveResultMessage = {
  type: 'LUMINA_CLOUD_SAVE_RESULT';
  ok: boolean;
  albumId: string;
  savedPhotoCount?: number;
  savedAudio?: boolean;
  error?: string;
};

export type CloudStatusMessage = {
  type: 'LUMINA_CLOUD_STATUS';
  connected: boolean;
  userEmail: string;
  isAdmin: boolean;
  albumCount: number;
};

export type CloudAlbumsMessage = {
  type: 'LUMINA_CLOUD_ALBUMS';
  albums: CentralAlbumRecord[];
};

export type DriveReadyMessage = {
  type: 'LUMINA_DRIVE_READY';
};

export type DriveUnauthorizedMessage = {
  type: 'LUMINA_DRIVE_UNAUTHORIZED';
};

export type DriveRequestSignInMessage = {
  type: 'LUMINA_REQUEST_DRIVE_SIGNIN';
};

export type DriveRequestSignOutMessage = {
  type: 'LUMINA_REQUEST_SIGNOUT';
};

export type CloudReadyMessage = {
  type: 'LUMINA_CLOUD_READY';
};

export type CloudSaveAlbumMessage = {
  type: 'LUMINA_CLOUD_SAVE_ALBUM';
  payload: RawAlbumSyncPayload;
};

export type CloudRequestFullAlbumMessage = {
  type: 'LUMINA_CLOUD_REQUEST_FULL_ALBUM';
  requestId: string;
  albumId: string;
  albumCode?: string;
};

export type CloudOpenDrawerMessage = {
  type: 'LUMINA_CLOUD_OPEN_DRAWER';
};

export type CloudInvitationsMessage = {
  type: 'LUMINA_CLOUD_INVITATIONS';
  invitations: CentralInvitationRecord[];
};

export type CloudSaveInvitationMessage = {
  type: 'LUMINA_CLOUD_SAVE_INVITATION';
  payload: RawInvitationSyncPayload;
};

export type CloudInvitationSaveResultMessage = {
  type: 'LUMINA_CLOUD_INVITATION_SAVE_RESULT';
  ok: boolean;
  invitationId: string;
  error?: string;
};

export type CloudRequestInvitationMessage = {
  type: 'LUMINA_CLOUD_REQUEST_INVITATION';
  requestId: string;
  invitationId: string;
};

export type CloudInvitationResultMessage = {
  type: 'LUMINA_CLOUD_INVITATION_RESULT';
  requestId: string;
  ok: boolean;
  invitation: CentralInvitationRecord | null;
  error?: string;
};

export type CloudDeleteInvitationMessage = {
  type: 'LUMINA_CLOUD_DELETE_INVITATION';
  invitationId: string;
};

export type ParentToIframeMessage =
  | DriveAuthMessage
  | DriveDisconnectMessage
  | CloudLoadAlbumMessage
  | CloudFullAlbumResultMessage
  | CloudSaveResultMessage
  | CloudStatusMessage
  | CloudAlbumsMessage
  | CloudInvitationsMessage
  | CloudInvitationSaveResultMessage
  | CloudInvitationResultMessage;

export type IframeToParentMessage =
  | DriveReadyMessage
  | DriveUnauthorizedMessage
  | DriveRequestSignInMessage
  | DriveRequestSignOutMessage
  | CloudReadyMessage
  | CloudSaveAlbumMessage
  | CloudRequestFullAlbumMessage
  | CloudOpenDrawerMessage
  | CloudSaveInvitationMessage
  | CloudRequestInvitationMessage
  | CloudDeleteInvitationMessage;

export function isTrustedOrigin(messageOrigin: string, expectedOrigin: string): boolean {
  if (!messageOrigin || !expectedOrigin) {
    return false;
  }
  return messageOrigin === expectedOrigin;
}

export function isTokenFresh(
  accessToken: string | null | undefined,
  expiresAt: number | null | undefined,
  nowMs: number = Date.now(),
  skewMs: number = 30_000
): boolean {
  if (typeof accessToken !== 'string' || accessToken.trim().length === 0) {
    return false;
  }
  if (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt)) {
    return false;
  }
  return nowMs + skewMs < expiresAt;
}

export function isValidDriveAuthMessage(payload: unknown): payload is DriveAuthMessage {
  if (!payload || typeof payload !== 'object') {
    return false;
  }
  const msg = payload as Record<string, unknown>;
  return (
    msg.type === 'LUMINA_DRIVE_AUTH' &&
    typeof msg.accessToken === 'string' &&
    msg.accessToken.trim().length > 0 &&
    typeof msg.expiresAt === 'number' &&
    Number.isFinite(msg.expiresAt) &&
    msg.expiresAt > 0 &&
    typeof msg.userEmail === 'string'
  );
}

export function isIframeToParentMessage(payload: unknown): payload is IframeToParentMessage {
  if (!payload || typeof payload !== 'object') {
    return false;
  }
  const msg = payload as Record<string, unknown>;
  const t = msg.type;
  if (t === 'LUMINA_CLOUD_SAVE_ALBUM') {
    return Boolean(
      msg.payload &&
        typeof msg.payload === 'object' &&
        typeof (msg.payload as Record<string, unknown>).id === 'string'
    );
  }
  if (t === 'LUMINA_CLOUD_REQUEST_FULL_ALBUM') {
    return typeof msg.requestId === 'string' && typeof msg.albumId === 'string';
  }
  if (t === 'LUMINA_CLOUD_SAVE_INVITATION') {
    return Boolean(
      msg.payload &&
        typeof msg.payload === 'object' &&
        typeof (msg.payload as Record<string, unknown>).id === 'string'
    );
  }
  if (t === 'LUMINA_CLOUD_REQUEST_INVITATION') {
    return typeof msg.requestId === 'string' && typeof msg.invitationId === 'string';
  }
  if (t === 'LUMINA_CLOUD_DELETE_INVITATION') {
    return typeof msg.invitationId === 'string';
  }
  return (
    t === 'LUMINA_DRIVE_READY' ||
    t === 'LUMINA_DRIVE_UNAUTHORIZED' ||
    t === 'LUMINA_REQUEST_DRIVE_SIGNIN' ||
    t === 'LUMINA_REQUEST_SIGNOUT' ||
    t === 'LUMINA_CLOUD_READY' ||
    t === 'LUMINA_CLOUD_OPEN_DRAWER'
  );
}

export function buildDriveAuthMessage(
  accessToken: string,
  expiresAt: number,
  userEmail: string
): DriveAuthMessage {
  return {
    type: 'LUMINA_DRIVE_AUTH',
    accessToken,
    expiresAt,
    userEmail,
  };
}
