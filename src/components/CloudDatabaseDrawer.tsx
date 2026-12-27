/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Database, LogOut, RefreshCw, Search, Trash2, Upload, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CloudUserProfile } from '../lib/firebaseAuth';
import type { CentralAlbumRecord } from '../utils/cloudAlbums';

interface CloudDatabaseDrawerProps {
  open: boolean;
  onClose: () => void;
  user: CloudUserProfile | null;
  albums: CentralAlbumRecord[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onLoadAlbum: (album: CentralAlbumRecord) => void;
  onDeleteAlbum: (albumId: string) => Promise<void>;
  onSignIn: () => void;
  onSignOut: () => void;
  onResendVerification?: () => void;
  onRefreshVerification?: () => void;
}

export function CloudDatabaseDrawer({
  open,
  onClose,
  user,
  albums,
  loading,
  error,
  onRefresh,
  onLoadAlbum,
  onDeleteAlbum,
  onSignIn,
  onSignOut,
  onResendVerification,
  onRefreshVerification,
}: CloudDatabaseDrawerProps) {
  const [queryText, setQueryText] = useState('');
  const [pendingDelete, setPendingDelete] = useState<CentralAlbumRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return albums;
    return albums.filter((a) =>
      `${a.code} ${a.title} ${a.clientName} ${a.category} ${a.ownerName}`.toLowerCase().includes(q)
    );
  }, [albums, queryText]);

  if (!open) {
    return null;
  }

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await onDeleteAlbum(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Database Cloud Terpusat"
        className="w-full max-w-md h-full bg-[#F8F5F0] text-[#1F1B18] shadow-2xl border-l border-[#E6DED3] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 bg-white border-b border-[#E6DED3] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1F1B18] text-[#FDE68A] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-base font-bold truncate">Database Cloud Terpusat</h2>
              <p className="text-[11px] text-[#6E6259] truncate">
                {user
                  ? `${user.displayName}${user.isAdmin ? ' • Admin' : ''} • ${albums.length} album`
                  : 'Belum terhubung'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel database"
            className="w-9 h-9 rounded-xl bg-[#F3EEE7] hover:bg-[#E6DED3] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!user ? (
          <div className="p-6 flex-1 flex flex-col items-center justify-center text-center space-y-4">
            <Database className="w-10 h-10 text-[#A87C4F]" aria-hidden="true" />
            <div className="space-y-1.5">
              <h3 className="font-serif text-lg font-bold">Masuk untuk Sinkronisasi Cloud</h3>
              <p className="text-xs text-[#6E6259] max-w-xs leading-relaxed">
                Masuk dengan Google agar semua album tersimpan dan terbaca dari 1 database cloud
                terpusat yang sama.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="h-10 px-5 rounded-full bg-[#1F1B18] text-white text-xs font-semibold hover:bg-black transition cursor-pointer"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <>
            <div className="p-4 space-y-3 border-b border-[#E6DED3] bg-white/70">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-[#8A7D72] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={queryText}
                    onChange={(e) => setQueryText(e.target.value)}
                    placeholder="Cari kode, klien, judul..."
                    className="w-full h-9 rounded-xl border border-[#E6DED3] bg-white pl-9 pr-3 text-xs focus:outline-none focus:border-[#A87C4F]"
                  />
                </div>
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={loading}
                  aria-label="Segarkan database"
                  className="h-9 px-3 rounded-xl border border-[#E6DED3] bg-white hover:bg-[#F3EEE7] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Segarkan</span>
                </button>
              </div>
              <p className="text-[11px] text-[#6E6259] leading-relaxed">
                Menyimpan kode, klien, template, tata letak, musik bawaan, dan teks 22 halaman.
                Foto resolusi tinggi &amp; PDF tetap tersimpan lokal di perangkat Anda.
              </p>
              {!user.emailVerified && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2 text-[11px] text-amber-950">
                  <p className="leading-relaxed">
                    <strong>Email belum terverifikasi.</strong> Cek kotak masuk{' '}
                    <strong>{user.email}</strong> agar Anda bisa menyimpan album ke database pusat.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {onResendVerification && (
                      <button
                        type="button"
                        onClick={onResendVerification}
                        className="h-7 px-2.5 rounded-lg bg-white border border-amber-300 font-semibold hover:bg-amber-100 cursor-pointer"
                      >
                        Kirim ulang email
                      </button>
                    )}
                    {onRefreshVerification && (
                      <button
                        type="button"
                        onClick={onRefreshVerification}
                        className="h-7 px-2.5 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 cursor-pointer"
                      >
                        Saya sudah verifikasi
                      </button>
                    )}
                  </div>
                </div>
              )}
              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-[11px] text-red-800 break-words"
                >
                  {error}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {loading && albums.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#6E6259]">
                  Memuat album dari database cloud...
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded-2xl bg-white border border-dashed border-[#D8CEC1] p-8 text-center space-y-2">
                  <p className="font-serif font-bold text-sm">Belum ada album di database pusat</p>
                  <p className="text-xs text-[#6E6259]">
                    Tekan tombol <strong>Simpan</strong> di editor untuk menyimpan album pertama ke
                    database bersama.
                  </p>
                </div>
              ) : (
                filtered.map((album) => {
                  const canDelete = user.isAdmin || album.ownerId === user.uid;
                  return (
                    <article
                      key={album.id}
                      className="rounded-2xl bg-white border border-[#E6DED3] p-3.5 shadow-xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#1F1B18] text-[#FDE68A]">
                              {album.code}
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A87C4F]">
                              {album.category}
                            </span>
                            {album.hasPin && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                PIN
                              </span>
                            )}
                          </div>
                          <h3 className="font-serif font-bold text-sm truncate mt-1">
                            {album.title}
                          </h3>
                          <p className="text-xs text-[#6E6259] truncate">
                            {album.clientName}
                            {album.eventDate ? ` • ${album.eventDate}` : ''}
                          </p>
                        </div>
                        <span className="font-mono text-[10px] text-[#8A7D72] shrink-0">
                          {album.orientation === 'landscape' ? '30×20' : '20×30'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-[#8A7D72]">
                        <span className="truncate">
                          {album.templateId} • {album.photoCount}/60 foto
                        </span>
                        <span className="truncate ml-2">Oleh: {album.ownerName || 'Studio'}</span>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onLoadAlbum(album)}
                          className="flex-1 h-8 rounded-xl bg-[#A87C4F] hover:bg-[#8E663D] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Muat ke Editor</span>
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setPendingDelete(album)}
                            aria-label={`Hapus ${album.title} dari database`}
                            className="h-8 px-2.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>

            {pendingDelete && (
              <div className="p-4 bg-red-50 border-t border-red-200 space-y-2.5">
                <p className="text-xs text-red-900 leading-relaxed">
                  Hapus album <strong>{pendingDelete.title}</strong> ({pendingDelete.code}) dari
                  database cloud terpusat? Tindakan ini tidak dapat dibatalkan.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setPendingDelete(null)}
                    className="flex-1 h-8 rounded-xl bg-white border border-[#E6DED3] text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleConfirmDelete()}
                    className="flex-1 h-8 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {deleting ? 'Menghapus...' : 'Ya, Hapus'}
                  </button>
                </div>
              </div>
            )}

            <div className="p-3.5 bg-white border-t border-[#E6DED3] flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#6E6259] truncate">{user.email}</span>
              <button
                type="button"
                onClick={onSignOut}
                className="h-8 px-3 rounded-xl bg-[#F3EEE7] hover:bg-[#E6DED3] text-[#1F1B18] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
