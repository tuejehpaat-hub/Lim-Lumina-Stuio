/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { ADMIN_EMAIL, auth } from './firebaseApp';

export interface CloudUserProfile {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

export function mapUserToProfile(user: User): CloudUserProfile {
  const email = user.email ?? '';
  return {
    uid: user.uid,
    email,
    displayName: user.displayName ?? (email.split('@')[0] || 'Pengguna Studio'),
    emailVerified: Boolean(user.emailVerified),
    isAdmin: Boolean(user.emailVerified && email.toLowerCase() === ADMIN_EMAIL.toLowerCase()),
  };
}

export function initAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function googleSignIn(): Promise<CloudUserProfile> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return mapUserToProfile(result.user);
}

export async function emailSignIn(email: string, password: string): Promise<CloudUserProfile> {
  const trimmedEmail = email.trim();
  const result = await signInWithEmailAndPassword(auth, trimmedEmail, password);
  return mapUserToProfile(result.user);
}

export async function emailSignUp(
  email: string,
  password: string,
  displayName: string
): Promise<CloudUserProfile> {
  const trimmedEmail = email.trim();
  const trimmedName = displayName.trim().slice(0, 80);
  const result = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
  if (trimmedName) {
    await updateProfile(result.user, { displayName: trimmedName });
  }
  await sendEmailVerification(result.user).catch(() => {
    // Non-blocking: user can resend verification later
  });
  return mapUserToProfile(result.user);
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Silakan masuk terlebih dahulu.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function refreshCurrentUser(): Promise<CloudUserProfile | null> {
  const user = auth.currentUser;
  if (!user) return null;
  await user.reload();
  return mapUserToProfile(user);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const trimmedEmail = email.trim();
  if (!trimmedEmail) {
    throw new Error('Masukkan alamat email Anda terlebih dahulu.');
  }
  await sendPasswordResetEmail(auth, trimmedEmail);
}

export async function logout(): Promise<void> {
  await signOut(auth);
}

export function formatAuthError(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  if (code === 'auth/popup-closed-by-user') {
    return 'Jendela login ditutup sebelum selesai. Silakan coba lagi.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup login diblokir oleh browser. Izinkan popup untuk situs ini lalu coba kembali.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet bermasalah saat menghubungi server. Periksa jaringan Anda lalu coba lagi.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Domain ini belum diizinkan pada pengaturan Firebase Auth.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Metode login ini belum diaktifkan di Firebase Console. Aktifkan di menu Authentication → Sign-in method.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Email atau kata sandi tidak cocok. Periksa kembali atau daftar akun baru.';
  }
  if (code === 'auth/invalid-email') {
    return 'Format alamat email tidak valid.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Email ini sudah terdaftar. Silakan pindah ke tab Masuk.';
  }
  if (code === 'auth/weak-password') {
    return 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Terlalu banyak percobaan login. Tunggu beberapa saat lalu coba lagi.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'Email ini sudah terdaftar dengan metode login lain (mis. Google). Masuk menggunakan metode sebelumnya.';
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Gagal masuk. Silakan coba beberapa saat lagi.';
}
