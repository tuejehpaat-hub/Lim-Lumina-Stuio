import {
  CheckCircle2,
  Download,
  ExternalLink,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { shouldShowInstallPrompt } from '../utils/pwa';

interface PWAInstallButtonProps {
  variant?: 'floating' | 'card';
}

export function PWAInstallButton({ variant = 'floating' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInApp, isInstalling, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);

  const mode = shouldShowInstallPrompt({
    isInstalled,
    isDismissed,
    isInstallable,
    isIOS,
  });

  const handleInstallClick = useCallback(async () => {
    if (isInstallable) {
      const result = await install();
      if (result === 'accepted') {
        setJustInstalled(true);
        setShowGuide(false);
      } else if (result === 'unavailable') {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  }, [install, isInstallable]);

  useEffect(() => {
    const handleOpenRequest = () => {
      if (isInstalled) return;
      void handleInstallClick();
    };
    window.addEventListener('lumina-open-install', handleOpenRequest);
    return () => window.removeEventListener('lumina-open-install', handleOpenRequest);
  }, [handleInstallClick, isInstalled]);

  useEffect(() => {
    if (!showGuide) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowGuide(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGuide]);

  useEffect(() => {
    if (!justInstalled) return;
    const timer = window.setTimeout(() => setJustInstalled(false), 4000);
    return () => window.clearTimeout(timer);
  }, [justInstalled]);

  const buttonLabel = isInstalling
    ? 'Memasang...'
    : isInstallable
      ? 'Install Aplikasi'
      : isIOS
        ? 'Install iOS'
        : isAndroid
          ? 'Install Android'
          : 'Install Aplikasi';

  const cardLabel = isInstalling
    ? 'Membuka pemasangan...'
    : isInstallable
      ? 'Install Aplikasi Sekarang (Android)'
      : isIOS
        ? 'Install di iPhone / iPad (iOS)'
        : 'Install Aplikasi (Android / iOS)';

  return (
    <>
      {justInstalled && (
        <div
          role="status"
          className="pointer-events-auto fixed top-4 left-1/2 -translate-x-1/2 z-[70] flex items-center gap-2 rounded-full bg-emerald-900 text-emerald-50 px-4 py-2 text-xs font-semibold shadow-2xl border border-emerald-500/40"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
          <span>Lim Lumina Studio berhasil dipasang di perangkat Anda.</span>
        </div>
      )}

      {mode !== 'hidden' && variant === 'card' && (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          disabled={isInstalling}
          data-testid="pwa-install-btn"
          className="w-full h-11 rounded-2xl bg-[#1F1B18] hover:bg-black active:scale-[0.99] text-[#FDE68A] border border-[#A87C4F]/50 px-4 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2.5 shadow-sm transition cursor-pointer disabled:opacity-65 disabled:cursor-wait"
        >
          {isInstallable ? (
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{cardLabel}</span>
        </button>
      )}

      {mode !== 'hidden' && variant === 'floating' && (
        <div
          className="pointer-events-auto inline-flex items-center gap-1 rounded-2xl bg-[#1F1B18] text-[#F8F5F0] pl-3 pr-1 py-1 shadow-xl border border-[#A87C4F]/50"
          role="region"
          aria-label="Pasang aplikasi Lim Lumina Studio"
        >
          <button
            type="button"
            onClick={() => void handleInstallClick()}
            disabled={isInstalling}
            data-testid="pwa-install-btn"
            className="h-7 flex items-center gap-1.5 text-xs font-semibold text-[#FDE68A] hover:text-white transition cursor-pointer disabled:opacity-65 whitespace-nowrap"
          >
            {isInstallable ? (
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : isIOS ? (
              <Share className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{buttonLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDismissed(true)}
            aria-label="Tutup tombol install aplikasi"
            className="w-6 h-6 rounded-xl flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {showGuide && !isInstalled && (
        <div
          className="pointer-events-auto fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowGuide(false);
            }
          }}
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#FBF7F1] text-[#1F1B18] p-5 sm:p-6 shadow-2xl border border-[#E6DDD2] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/assets/aistudio/logo_hitam_500x500px_4bc94ce3.png"
                  alt="Logo Lim Lumina Studio"
                  className="w-11 h-11 rounded-2xl bg-white p-1 border border-[#E6DDD2] shadow-xs shrink-0 object-contain"
                />
                <div className="min-w-0">
                  <h2
                    id="pwa-install-title"
                    className="text-base sm:text-lg font-bold leading-tight font-serif"
                  >
                    {isIOS ? 'Pasang di iPhone / iPad' : 'Pasang di Android / HP'}
                  </h2>
                  <p className="text-[11px] text-[#6E655D]">
                    Lim Lumina Studio &bull; Aplikasi Layar Utama
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan instalasi aplikasi"
                className="w-8 h-8 rounded-xl bg-[#EFE8DE] hover:bg-[#E6DDD2] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {isInApp && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950 flex items-start gap-2 leading-relaxed">
                <ExternalLink className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                <span>
                  Anda membuka dari browser dalam aplikasi. Ketuk menu pojok lalu pilih{' '}
                  <strong>{isIOS ? 'Buka di Safari' : 'Buka di Chrome'}</strong> terlebih dahulu
                  agar aplikasi dapat dipasang.
                </span>
              </div>
            )}

            {isInstallable && (
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                disabled={isInstalling}
                className="w-full h-11 rounded-2xl bg-[#1F1B18] hover:bg-black text-[#FDE68A] text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-65"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isInstalling ? 'Memasang...' : 'Install Sekarang (1-Ketuk)'}</span>
              </button>
            )}

            {isIOS ? (
              <ol className="text-xs sm:text-sm text-[#4B423A] space-y-3 leading-relaxed">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#1F1B18] text-[#FDE68A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Ketuk ikon{' '}
                    <span className="inline-flex items-center gap-1 font-semibold text-[#1F1B18]">
                      <Share className="w-3.5 h-3.5 text-[#A87C4F]" aria-hidden="true" />
                      Share (Bagikan)
                    </span>{' '}
                    di bagian bawah browser Safari.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#1F1B18] text-[#FDE68A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Gulir lalu pilih{' '}
                    <span className="inline-flex items-center gap-1 font-semibold text-[#1F1B18]">
                      <PlusSquare className="w-3.5 h-3.5 text-[#A87C4F]" aria-hidden="true" />
                      Add to Home Screen
                    </span>{' '}
                    (Tambah ke Layar Utama).
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#1F1B18] text-[#FDE68A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Ketuk <strong className="text-[#1F1B18]">Add (Tambah)</strong> di pojok kanan
                    atas untuk langsung memasang Lim Lumina di HP.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="text-xs sm:text-sm text-[#4B423A] space-y-3 leading-relaxed">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#1F1B18] text-[#FDE68A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Ketuk ikon menu{' '}
                    <span className="inline-flex items-center gap-0.5 font-semibold text-[#1F1B18]">
                      <MoreVertical className="w-3.5 h-3.5 text-[#A87C4F]" aria-hidden="true" />
                      titik tiga
                    </span>{' '}
                    di pojok kanan atas Chrome / Edge.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#1F1B18] text-[#FDE68A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Pilih <strong className="text-[#1F1B18]">Install app</strong> atau{' '}
                    <strong className="text-[#1F1B18]">Tambahkan ke layar utama</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#1F1B18] text-[#FDE68A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Konfirmasi <strong className="text-[#1F1B18]">Install</strong> untuk memasang
                    ikon Lim Lumina langsung di layar HP Anda.
                  </span>
                </li>
              </ol>
            )}

            <p className="text-[11px] text-[#8A7D72] leading-relaxed">
              {isIOS
                ? 'Catatan: iOS Safari mewajibkan konfirmasi lewat menu Bagikan karena kebijakan keamanan Apple.'
                : 'Di Android Chrome/Edge, tombol ini otomatis membuka popup pasang 1-ketuk begitu browser siap.'}
            </p>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full h-10 rounded-2xl bg-[#EFE8DE] hover:bg-[#E6DDD2] text-[#1F1B18] text-xs font-semibold transition cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </>
  );
}
