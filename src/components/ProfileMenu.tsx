/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CheckCircle2,
  ChevronDown,
  Database,
  LogOut,
  MailWarning,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { CloudUserProfile } from '../lib/firebaseAuth';

interface ProfileMenuProps {
  user: CloudUserProfile;
  albumCount: number;
  onOpenCloudDrawer: () => void;
  onLogout: () => void;
  onResendVerification?: () => void;
  onRefreshVerification?: () => void;
}

function getInitial(user: CloudUserProfile): string {
  const source = (user.displayName || user.email || 'U').trim();
  return source.charAt(0).toUpperCase();
}

export function ProfileMenu({
  user,
  albumCount,
  onOpenCloudDrawer,
  onLogout,
  onResendVerification,
  onRefreshVerification,
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const { isInstalled } = usePWAInstall();
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const initial = getInitial(user);

  return (
    <div ref={containerRef} className="pointer-events-auto relative">
      {open && (
        <div
          role="menu"
          aria-label="Menu Profil Pengguna"
          className="absolute bottom-full left-0 mb-2.5 w-72 rounded-2xl bg-white border border-[#E6DED3] shadow-2xl overflow-hidden text-[#1F1B18] z-50"
        >
          <div className="p-4 bg-[#F8F5F0] border-b border-[#EFE8DE] flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#1F1B18] text-[#FDE68A] font-serif font-bold text-base flex items-center justify-center shrink-0">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-sm truncate">{user.displayName}</div>
              <div className="text-[11px] text-[#6E6259] truncate">{user.email}</div>
            </div>
          </div>

          <div className="p-3 space-y-2.5 border-b border-[#EFE8DE]">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
              {user.emailVerified ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  <span>Terverifikasi</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900">
                  <MailWarning className="w-3 h-3" aria-hidden="true" />
                  <span>Belum verifikasi</span>
                </span>
              )}
              {user.isAdmin && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1F1B18] text-[#FDE68A]">
                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  <span>Admin Studio</span>
                </span>
              )}
            </div>

            {!user.emailVerified && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {onResendVerification && (
                  <button
                    type="button"
                    onClick={onResendVerification}
                    className="h-7 px-2.5 rounded-lg bg-[#F8F5F0] border border-[#E6DED3] text-[11px] font-semibold hover:bg-[#EFE8DE] cursor-pointer"
                  >
                    Kirim ulang email
                  </button>
                )}
                {onRefreshVerification && (
                  <button
                    type="button"
                    onClick={onRefreshVerification}
                    className="h-7 px-2.5 rounded-lg bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700 cursor-pointer"
                  >
                    Cek verifikasi
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="p-2 space-y-1">
            {user.isAdmin && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onOpenCloudDrawer();
                }}
                className="w-full h-9 px-3 rounded-xl hover:bg-[#F8F5F0] text-left text-xs font-semibold flex items-center justify-between gap-2 transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Database className="w-3.5 h-3.5 text-[#A87C4F]" aria-hidden="true" />
                  <span>Database Cloud</span>
                </span>
                <span className="font-mono text-[11px] text-[#8A7D72]">{albumCount}</span>
              </button>
            )}

            {!isInstalled && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  window.dispatchEvent(new CustomEvent('lumina-open-install'));
                }}
                className="w-full h-9 px-3 rounded-xl hover:bg-[#F8F5F0] text-left text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#A87C4F]" aria-hidden="true" />
                <span>Install Aplikasi (HP)</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="w-full h-9 px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-left text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Keluar Akun (Logout)</span>
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Buka menu profil"
        className="inline-flex items-center gap-2 rounded-2xl bg-white hover:bg-[#F8F5F0] text-[#1F1B18] pl-1.5 pr-3 py-1.5 text-xs font-semibold shadow-xl border border-[#E6DED3] transition cursor-pointer max-w-[200px]"
      >
        <span className="w-6 h-6 rounded-full bg-[#1F1B18] text-[#FDE68A] font-serif font-bold text-xs flex items-center justify-center shrink-0">
          {initial}
        </span>
        <span className="truncate">{user.displayName}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#6E6259] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
