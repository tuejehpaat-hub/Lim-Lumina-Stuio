/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Database } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudDatabaseDrawer } from './components/CloudDatabaseDrawer';
import { GoogleConnectScreen } from './components/GoogleConnectScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileMenu } from './components/ProfileMenu';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  type CloudUserProfile,
  emailSignIn,
  emailSignUp,
  formatAuthError,
  googleSignIn,
  initAuth,
  logout,
  mapUserToProfile,
  refreshCurrentUser,
  requestPasswordReset,
  resendVerificationEmail,
} from './lib/firebaseAuth';
import {
  deleteCentralAlbum,
  deleteCentralInvitation,
  listCentralAlbums,
  listCentralInvitations,
  loadCentralAlbumFull,
  loadCentralInvitation,
  saveCentralAlbum,
  saveCentralInvitation,
  testConnection,
  upsertPrivateProfile,
} from './lib/firestoreClient';
import type { CentralAlbumRecord, RawAlbumSyncPayload } from './utils/cloudAlbums';
import type { CentralInvitationRecord, RawInvitationSyncPayload } from './utils/cloudInvitations';
import { buildEmbeddedAppUrl, LUMINA_ASSET_PATH } from './utils/deepLink';
import {
  isIframeToParentMessage,
  isTrustedOrigin,
  type ParentToIframeMessage,
} from './utils/driveBridge';

function hasInvitationDeepLink(hash: string): boolean {
  const normalized = hash.trim().toLowerCase();
  return (
    normalized.startsWith('#album=') ||
    normalized.startsWith('#lk=') ||
    normalized.startsWith('#inv=')
  );
}

function getReadableError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // Plain error string
  }
  return raw;
}

export default function App() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [iframeSrc, setIframeSrc] = useState(() =>
    buildEmbeddedAppUrl(LUMINA_ASSET_PATH, typeof window !== 'undefined' ? window.location.hash : '')
  );

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [cloudUser, setCloudUser] = useState<CloudUserProfile | null>(null);
  const [isGuestInvitation, setIsGuestInvitation] = useState(() =>
    typeof window !== 'undefined' ? hasInvitationDeepLink(window.location.hash) : false
  );
  const [authLoading, setAuthLoading] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authNoticeTone, setAuthNoticeTone] = useState<'warning' | 'success'>('warning');

  const [cloudAlbums, setCloudAlbums] = useState<CentralAlbumRecord[]>([]);
  const [cloudInvitations, setCloudInvitations] = useState<CentralInvitationRecord[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const postToIframe = useCallback((message: ParentToIframeMessage) => {
    const win = iframeRef.current?.contentWindow;
    if (!win || typeof window === 'undefined') {
      return;
    }
    win.postMessage(message, window.location.origin);
  }, []);

  const syncStatusToIframe = useCallback(
    (
      user: CloudUserProfile | null,
      albums: CentralAlbumRecord[],
      invitations: CentralInvitationRecord[]
    ) => {
      postToIframe({
        type: 'LUMINA_CLOUD_STATUS',
        connected: Boolean(user),
        userEmail: user?.email ?? '',
        isAdmin: Boolean(user?.isAdmin),
        albumCount: albums.length,
      });
      postToIframe({
        type: 'LUMINA_CLOUD_ALBUMS',
        albums: user ? albums : [],
      });
      postToIframe({
        type: 'LUMINA_CLOUD_INVITATIONS',
        invitations: user ? invitations : [],
      });
    },
    [postToIframe]
  );

  const refreshCloudAlbums = useCallback(async () => {
    setCloudLoading(true);
    setCloudError(null);
    try {
      const [list, invList] = await Promise.all([
        listCentralAlbums(),
        listCentralInvitations().catch(() => [] as CentralInvitationRecord[]),
      ]);
      setCloudAlbums(list);
      setCloudInvitations(invList);
      return list;
    } catch (err) {
      setCloudError(getReadableError(err));
      return null;
    } finally {
      setCloudLoading(false);
    }
  }, []);

  const completeAuthSuccess = useCallback(
    async (profile: CloudUserProfile, isNewEmailSignup = false) => {
      setCloudUser(profile);
      setIsGuestInvitation(false);
      if (isNewEmailSignup && !profile.emailVerified) {
        setDrawerOpen(true);
      }
      if (profile.emailVerified) {
        void upsertPrivateProfile().catch(() => {
          // Non-blocking private profile sync
        });
      }
      await refreshCloudAlbums();
    },
    [refreshCloudAlbums]
  );

  const runAuthAction = useCallback(
    async (action: () => Promise<CloudUserProfile>, isNewEmailSignup = false) => {
      setAuthLoading(true);
      setAuthNotice(null);
      setAuthNoticeTone('warning');
      try {
        const profile = await action();
        await completeAuthSuccess(profile, isNewEmailSignup);
      } catch (error) {
        setAuthNoticeTone('warning');
        setAuthNotice(formatAuthError(error));
      } finally {
        setAuthLoading(false);
      }
    },
    [completeAuthSuccess]
  );

  const handleSignIn = useCallback(() => runAuthAction(googleSignIn), [runAuthAction]);
  const handleEmailSignIn = useCallback(
    (email: string, password: string) => runAuthAction(() => emailSignIn(email, password)),
    [runAuthAction]
  );
  const handleEmailSignUp = useCallback(
    (email: string, password: string, displayName: string) =>
      runAuthAction(() => emailSignUp(email, password, displayName), true),
    [runAuthAction]
  );

  const handlePasswordReset = useCallback(async (email: string) => {
    setAuthLoading(true);
    setAuthNotice(null);
    try {
      await requestPasswordReset(email);
      setAuthNoticeTone('success');
      setAuthNotice(
        `Tautan reset kata sandi telah dikirim ke ${email.trim()}. Periksa kotak masuk atau folder spam Anda.`
      );
    } catch (error) {
      setAuthNoticeTone('warning');
      setAuthNotice(formatAuthError(error));
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleResendVerification = useCallback(async () => {
    setCloudError(null);
    try {
      await resendVerificationEmail();
    } catch (error) {
      setCloudError(formatAuthError(error));
    }
  }, []);

  const handleRefreshVerification = useCallback(async () => {
    setCloudError(null);
    try {
      const updated = await refreshCurrentUser();
      if (updated) {
        setCloudUser(updated);
        if (updated.emailVerified) {
          void upsertPrivateProfile().catch(() => {});
          await refreshCloudAlbums();
        }
      }
    } catch (error) {
      setCloudError(formatAuthError(error));
    }
  }, [refreshCloudAlbums]);

  const handleSignOut = useCallback(async () => {
    try {
      await logout();
    } finally {
      setCloudUser(null);
      setCloudAlbums([]);
      setCloudInvitations([]);
      setDrawerOpen(false);
      setIsGuestInvitation(false);
      setAuthNotice('Anda telah keluar. Silakan masuk kembali untuk mengakses aplikasi.');
    }
  }, []);

  const handleCloudSave = useCallback(
    async (payload: RawAlbumSyncPayload) => {
      if (!cloudUser) {
        postToIframe({
          type: 'LUMINA_CLOUD_SAVE_RESULT',
          ok: false,
          albumId: payload.id,
          error: 'Masuk terlebih dahulu untuk menyimpan ke database pusat.',
        });
        return;
      }
      if (!cloudUser.emailVerified) {
        setDrawerOpen(true);
        postToIframe({
          type: 'LUMINA_CLOUD_SAVE_RESULT',
          ok: false,
          albumId: payload.id,
          error: 'Verifikasi alamat email Anda terlebih dahulu sebelum menyimpan ke database pusat.',
        });
        return;
      }
      try {
        const result = await saveCentralAlbum(payload);
        setCloudAlbums((prev) => {
          const rest = prev.filter((item) => item.id !== result.record.id);
          return [result.record, ...rest];
        });
        postToIframe({
          type: 'LUMINA_CLOUD_SAVE_RESULT',
          ok: true,
          albumId: result.record.id,
          savedPhotoCount: result.savedPhotoCount,
          savedAudio: result.savedAudio,
        });
      } catch (err) {
        const readable = getReadableError(err);
        setCloudError(readable);
        postToIframe({
          type: 'LUMINA_CLOUD_SAVE_RESULT',
          ok: false,
          albumId: payload.id,
          error: readable,
        });
      }
    },
    [cloudUser, postToIframe]
  );

  const handleRequestFullAlbum = useCallback(
    async (requestId: string, albumId: string, albumCode?: string) => {
      try {
        const full = await loadCentralAlbumFull(albumId, albumCode);
        postToIframe({
          type: 'LUMINA_CLOUD_FULL_ALBUM_RESULT',
          requestId,
          ok: Boolean(full),
          album: full,
          error: full ? undefined : 'Album tidak ditemukan di Database Cloud.',
        });
      } catch (err) {
        postToIframe({
          type: 'LUMINA_CLOUD_FULL_ALBUM_RESULT',
          requestId,
          ok: false,
          album: null,
          error: getReadableError(err),
        });
      }
    },
    [postToIframe]
  );

  const handleLoadAlbum = useCallback(
    async (album: CentralAlbumRecord) => {
      setCloudLoading(true);
      setCloudError(null);
      try {
        const full = await loadCentralAlbumFull(album.id, album.code);
        postToIframe({
          type: 'LUMINA_CLOUD_LOAD_ALBUM',
          album: full ?? { ...album, photos: [], customAudio: null },
        });
        setDrawerOpen(false);
      } catch (err) {
        setCloudError(getReadableError(err));
      } finally {
        setCloudLoading(false);
      }
    },
    [postToIframe]
  );

  const handleDeleteAlbum = useCallback(async (albumId: string) => {
    setCloudError(null);
    try {
      await deleteCentralAlbum(albumId);
      setCloudAlbums((prev) => prev.filter((item) => item.id !== albumId));
    } catch (err) {
      setCloudError(getReadableError(err));
      throw err;
    }
  }, []);

  const handleSaveInvitation = useCallback(
    async (payload: RawInvitationSyncPayload) => {
      if (!cloudUser) {
        postToIframe({
          type: 'LUMINA_CLOUD_INVITATION_SAVE_RESULT',
          ok: false,
          invitationId: payload.id,
          error: 'Masuk terlebih dahulu untuk menyimpan undangan ke Cloud.',
        });
        return;
      }
      if (!cloudUser.emailVerified) {
        postToIframe({
          type: 'LUMINA_CLOUD_INVITATION_SAVE_RESULT',
          ok: false,
          invitationId: payload.id,
          error: 'Verifikasi email Anda terlebih dahulu sebelum menyimpan undangan ke Cloud.',
        });
        return;
      }
      try {
        const record = await saveCentralInvitation(payload);
        setCloudInvitations((prev) => {
          const rest = prev.filter((item) => item.id !== record.id);
          return [record, ...rest];
        });
        postToIframe({
          type: 'LUMINA_CLOUD_INVITATION_SAVE_RESULT',
          ok: true,
          invitationId: record.id,
        });
      } catch (err) {
        const readable = getReadableError(err);
        setCloudError(readable);
        postToIframe({
          type: 'LUMINA_CLOUD_INVITATION_SAVE_RESULT',
          ok: false,
          invitationId: payload.id,
          error: readable,
        });
      }
    },
    [cloudUser, postToIframe]
  );

  const handleRequestInvitation = useCallback(
    async (requestId: string, invitationId: string) => {
      try {
        const record = await loadCentralInvitation(invitationId);
        postToIframe({
          type: 'LUMINA_CLOUD_INVITATION_RESULT',
          requestId,
          ok: Boolean(record),
          invitation: record,
          error: record ? undefined : 'Undangan tidak ditemukan di Cloud.',
        });
      } catch (err) {
        postToIframe({
          type: 'LUMINA_CLOUD_INVITATION_RESULT',
          requestId,
          ok: false,
          invitation: null,
          error: getReadableError(err),
        });
      }
    },
    [postToIframe]
  );

  const handleDeleteInvitation = useCallback(async (invitationId: string) => {
    try {
      await deleteCentralInvitation(invitationId);
      setCloudInvitations((prev) => prev.filter((item) => item.id !== invitationId));
    } catch (err) {
      setCloudError(getReadableError(err));
    }
  }, []);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth((user) => {
      if (user) {
        const profile = mapUserToProfile(user);
        setCloudUser(profile);
        setIsCheckingAuth(false);
        void upsertPrivateProfile().catch(() => {});
        void refreshCloudAlbums();
      } else {
        setCloudUser(null);
        setCloudAlbums([]);
        setCloudInvitations([]);
        setIsCheckingAuth(false);
      }
    });
    return () => unsubscribe();
  }, [refreshCloudAlbums]);

  useEffect(() => {
    syncStatusToIframe(cloudUser, cloudAlbums, cloudInvitations);
  }, [cloudUser, cloudAlbums, cloudInvitations, syncStatusToIframe]);

  useEffect(() => {
    const handleHashChange = () => {
      setIframeSrc(buildEmbeddedAppUrl(LUMINA_ASSET_PATH, window.location.hash));
      if (hasInvitationDeepLink(window.location.hash)) {
        setIsGuestInvitation(true);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOrigin(event.origin, window.location.origin)) {
        return;
      }
      if (!isIframeToParentMessage(event.data)) {
        return;
      }

      if (event.data.type === 'LUMINA_CLOUD_READY' || event.data.type === 'LUMINA_DRIVE_READY') {
        syncStatusToIframe(cloudUser, cloudAlbums, cloudInvitations);
      } else if (event.data.type === 'LUMINA_CLOUD_SAVE_ALBUM') {
        void handleCloudSave(event.data.payload);
      } else if (event.data.type === 'LUMINA_CLOUD_REQUEST_FULL_ALBUM') {
        void handleRequestFullAlbum(
          event.data.requestId,
          event.data.albumId,
          event.data.albumCode
        );
      } else if (event.data.type === 'LUMINA_CLOUD_SAVE_INVITATION') {
        void handleSaveInvitation(event.data.payload);
      } else if (event.data.type === 'LUMINA_CLOUD_REQUEST_INVITATION') {
        void handleRequestInvitation(event.data.requestId, event.data.invitationId);
      } else if (event.data.type === 'LUMINA_CLOUD_DELETE_INVITATION') {
        void handleDeleteInvitation(event.data.invitationId);
      } else if (event.data.type === 'LUMINA_CLOUD_OPEN_DRAWER') {
        if (cloudUser?.isAdmin) {
          setDrawerOpen(true);
        }
      } else if (event.data.type === 'LUMINA_REQUEST_DRIVE_SIGNIN') {
        if (cloudUser?.isAdmin) {
          setDrawerOpen(true);
        }
      } else if (event.data.type === 'LUMINA_REQUEST_SIGNOUT') {
        void handleSignOut();
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [
    cloudUser,
    cloudAlbums,
    cloudInvitations,
    handleCloudSave,
    handleRequestFullAlbum,
    handleSaveInvitation,
    handleRequestInvitation,
    handleDeleteInvitation,
    handleSignOut,
    syncStatusToIframe,
  ]);

  const showLoginPage = !isCheckingAuth && !cloudUser && !isGuestInvitation;

  if (isCheckingAuth) {
    return (
      <main className="w-full min-h-[100dvh] bg-[#F8F5F0] text-[#1F1B18] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-14 h-14 rounded-2xl bg-white border border-[#E6DED3] flex items-center justify-center p-1.5 shadow-md">
            <img
              src="/assets/aistudio/logo_hitam_500x500px_4bc94ce3.png"
              alt="Logo Lim Lumina Studio"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex items-center gap-2 text-sm text-[#5E534A]">
            <span
              className="w-4 h-4 rounded-full border-2 border-[#A87C4F]/30 border-t-[#A87C4F] animate-spin"
              aria-hidden="true"
            />
            <span>Menghubungkan ke database cloud...</span>
          </div>
        </div>
      </main>
    );
  }

  if (showLoginPage) {
    return (
      <>
        <GoogleConnectScreen
          loading={authLoading}
          notice={authNotice}
          noticeTone={authNoticeTone}
          onGoogleSignIn={() => void handleSignIn()}
          onEmailSignIn={(email, password) => void handleEmailSignIn(email, password)}
          onEmailSignUp={(email, password, name) => void handleEmailSignUp(email, password, name)}
          onPasswordReset={(email) => void handlePasswordReset(email)}
        />
        <div className="pointer-events-none fixed bottom-4 inset-x-3 md:inset-x-5 z-50 flex justify-end">
          <OfflineIndicator />
        </div>
      </>
    );
  }

  return (
    <main className="studio-iframe-wrap w-full h-[100dvh] overflow-hidden bg-[#F8F5F0] relative">
      <iframe
        ref={iframeRef}
        src={iframeSrc}
        onLoad={() => syncStatusToIframe(cloudUser, cloudAlbums, cloudInvitations)}
        title="Lim Lumina Studio — Studio Album Foto Online & Undangan Digital"
        className="w-full h-full border-0 block touch-auto"
        allow="autoplay; clipboard-write; fullscreen"
      />

      <div className="pointer-events-none fixed bottom-[76px] md:bottom-5 inset-x-3 md:inset-x-5 z-50 flex flex-col-reverse items-start md:flex-row md:items-end md:justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {cloudUser && (
            <ProfileMenu
              user={cloudUser}
              albumCount={cloudAlbums.length}
              onOpenCloudDrawer={() => {
                if (cloudUser.isAdmin) setDrawerOpen(true);
              }}
              onLogout={() => void handleSignOut()}
              onResendVerification={() => void handleResendVerification()}
              onRefreshVerification={() => void handleRefreshVerification()}
            />
          )}
          {cloudUser?.isAdmin && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl bg-[#1F1B18] hover:bg-black text-[#FDE68A] px-3.5 py-2 text-xs font-semibold shadow-xl border border-[#A87C4F]/40 transition cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Database Cloud ({cloudAlbums.length})</span>
            </button>
          )}
          <PWAInstallButton />
        </div>
        <OfflineIndicator />
      </div>

      {cloudUser?.isAdmin && (
        <CloudDatabaseDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          user={cloudUser}
          albums={cloudAlbums}
          loading={cloudLoading}
          error={cloudError}
          onRefresh={() => void refreshCloudAlbums()}
          onLoadAlbum={handleLoadAlbum}
          onDeleteAlbum={handleDeleteAlbum}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
          onResendVerification={() => void handleResendVerification()}
          onRefreshVerification={() => void handleRefreshVerification()}
        />
      )}
    </main>
  );
}
