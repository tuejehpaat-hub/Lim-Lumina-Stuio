/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Mail, Lock, User as UserIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import loginCoverImg from '../assets/images/lumina_login_cover_1798305156549.jpg';
import { PWAInstallButton } from './PWAInstallButton';

type AuthMode = 'signin' | 'signup';

interface GoogleConnectScreenProps {
  loading: boolean;
  notice?: string | null;
  noticeTone?: 'warning' | 'success';
  onGoogleSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => void;
  onEmailSignUp: (email: string, password: string, displayName: string) => void;
  onPasswordReset: (email: string) => void;
}

export function GoogleConnectScreen({
  loading,
  notice,
  noticeTone = 'warning',
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
}: GoogleConnectScreenProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (mode === 'signup') {
      onEmailSignUp(email, password, displayName);
    } else {
      onEmailSignIn(email, password);
    }
  };

  return (
    <main className="min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden w-full bg-[#F8F5F0] text-[#1F1B18] grid grid-cols-1 lg:grid-cols-12">
      {/* Editorial Photo Panel */}
      <section className="relative h-44 sm:h-56 lg:h-full lg:col-span-6 overflow-hidden bg-[#1F1B18]">
        <img
          src={loginCoverImg}
          alt="Album foto pernikahan Lim Lumina Studio di atas kertas bertekstur dengan pita sutra dan bunga magnolia"
          className="w-full h-full object-cover object-[center_42%] lg:object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#1F1B18]/95 via-[#1F1B18]/45 to-[#1F1B18]/10"
          aria-hidden="true"
        />
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 lg:p-10 xl:p-12 text-white space-y-2 lg:space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 lg:w-12 lg:h-12 rounded-2xl bg-white border border-white/80 flex items-center justify-center p-1 shadow-lg shrink-0">
              <img
                src="/assets/aistudio/logo_hitam_500x500px_4bc94ce3.png"
                alt="Logo Lim Lumina Studio"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="font-serif text-xl lg:text-2xl font-bold leading-tight drop-shadow-xs">
                Lim Lumina Studio
              </div>
              <div className="text-[11px] lg:text-xs text-[#F3E9DC]/95">
                Studio Album Foto Online &amp; Undangan Digital
              </div>
            </div>
          </div>

          <h2 className="hidden lg:block font-serif text-2xl xl:text-[2.1rem] font-bold leading-snug max-w-md text-[#FFFBF5]">
            Abadikan Setiap Momen dalam Kolase Elegan &amp; Undangan Digital
          </h2>
          <p className="hidden sm:block text-xs lg:text-sm text-[#EFE6DA]/95 tracking-wide">
            20 Template Eksklusif &bull; 22 Halaman &bull; 60 Slot Foto &bull; Database Cloud Terpusat
          </p>
        </div>
      </section>

      {/* Login Form Panel */}
      <section className="lg:col-span-6 lg:overflow-y-auto flex items-start lg:items-center justify-center p-4 pb-10 sm:p-7 lg:p-10">
        <div className="w-full max-w-md rounded-[2rem] bg-white border border-[#E6DED3] shadow-xl p-5 sm:p-8 space-y-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A87C4F]">
              Halaman Login
            </p>
            <h1 className="font-serif text-2xl font-bold leading-tight text-[#1F1B18]">
              {mode === 'signin' ? 'Masuk ke Studio Album' : 'Buat Akun Baru'}
            </h1>
            <p className="text-xs sm:text-[13px] text-[#5E534A] leading-relaxed">
              Masuk menggunakan email atau akun Google Anda untuk membuka{' '}
              <strong>Lim Lumina Studio</strong> dan database album bersama.
            </p>
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 rounded-2xl bg-[#F3EEE7] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode('signin')}
              disabled={loading}
              className={`h-9 rounded-xl transition cursor-pointer ${
                mode === 'signin'
                  ? 'bg-white text-[#1F1B18] shadow-xs'
                  : 'text-[#6E6259] hover:text-[#1F1B18]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              disabled={loading}
              className={`h-9 rounded-xl transition cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-[#1F1B18] shadow-xs'
                  : 'text-[#6E6259] hover:text-[#1F1B18]'
              }`}
            >
              Daftar Email
            </button>
          </div>

          {notice && (
            <div
              role="alert"
              className={`rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                noticeTone === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              {notice}
            </div>
          )}

          {/* Email / Password Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'signup' && (
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-[#5E534A]">Nama / Studio</span>
                <div className="relative">
                  <UserIcon
                    className="w-4 h-4 text-[#8A7D72] absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="cth: Lumina Studio"
                    maxLength={80}
                    required
                    disabled={loading}
                    className="w-full h-10 rounded-xl border border-[#E6DED3] bg-[#F8F5F0] pl-10 pr-3.5 text-xs sm:text-sm focus:outline-none focus:border-[#A87C4F] focus:bg-white disabled:opacity-60"
                  />
                </div>
              </label>
            )}

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-[#5E534A]">Alamat Email</span>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-[#8A7D72] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  required
                  disabled={loading}
                  className="w-full h-10 rounded-xl border border-[#E6DED3] bg-[#F8F5F0] pl-10 pr-3.5 text-xs sm:text-sm focus:outline-none focus:border-[#A87C4F] focus:bg-white disabled:opacity-60"
                />
              </div>
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#5E534A]">Kata Sandi</span>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => onPasswordReset(email)}
                    disabled={loading}
                    className="text-[11px] font-semibold text-[#A87C4F] hover:text-[#8E663D] cursor-pointer disabled:opacity-50"
                  >
                    Lupa sandi?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-[#8A7D72] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'Minimal 6 karakter' : 'Masukkan kata sandi'}
                  minLength={6}
                  required
                  disabled={loading}
                  className="w-full h-10 rounded-xl border border-[#E6DED3] bg-[#F8F5F0] pl-10 pr-3.5 text-xs sm:text-sm focus:outline-none focus:border-[#A87C4F] focus:bg-white disabled:opacity-60"
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-full bg-[#1F1B18] hover:bg-black text-white text-sm font-semibold shadow-sm transition cursor-pointer disabled:opacity-65 disabled:cursor-wait"
            >
              {loading
                ? 'Memproses...'
                : mode === 'signup'
                  ? 'Daftar dengan Email'
                  : 'Masuk dengan Email'}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-3 text-[11px] text-[#8A7D72]">
            <span className="flex-1 h-px bg-[#EFE8DE]" />
            <span>atau masuk dengan</span>
            <span className="flex-1 h-px bg-[#EFE8DE]" />
          </div>

          {/* Google Sign-In */}
          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={loading}
            aria-label="Sign in with Google"
            className="gsi-material-button w-full h-11 rounded-full bg-white hover:bg-[#F8F9FA] active:bg-[#F1F3F4] text-[#1F1F1F] border border-[#747775] font-medium text-sm flex items-center justify-center gap-3 px-5 shadow-xs transition cursor-pointer disabled:opacity-65 disabled:cursor-wait focus:outline-none focus:ring-2 focus:ring-[#A87C4F]/50"
          >
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>Sign in with Google</span>
          </button>

          <p className="text-[11px] text-center text-[#8A7D72] leading-relaxed">
            Akun email baru memerlukan verifikasi inbox sebelum dapat menyimpan album ke database
            pusat.
          </p>

          <div className="pt-1 border-t border-[#EFE8DE]">
            <PWAInstallButton variant="card" />
          </div>
        </div>
      </section>
    </main>
  );
}
