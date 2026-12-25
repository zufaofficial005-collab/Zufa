import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

function createGoogleProvider(forceConsent: boolean): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  SCOPES.forEach((scope) => provider.addScope(scope));
  provider.setCustomParameters({
    prompt: forceConsent ? 'select_account consent' : 'select_account',
  });
  return provider;
}

export function formatGoogleAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/popup-blocked':
      return 'Jendela login Google diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.';
    case 'auth/popup-closed-by-user':
      return 'Login dibatalkan karena jendela Google ditutup sebelum selesai.';
    case 'auth/cancelled-popup-request':
      return 'Permintaan login sebelumnya dibatalkan. Silakan klik kembali tombol login Google.';
    case 'auth/unauthorized-domain':
      return 'Domain aplikasi ini belum diizinkan pada pengaturan Firebase Authentication (Authorized Domains).';
    case 'auth/operation-not-allowed':
      return 'Metode login Google belum diaktifkan di proyek Firebase ini.';
    case 'auth/network-request-failed':
      return 'Koneksi internet terganggu saat menghubungi layanan login Google.';
    case 'auth/user-disabled':
      return 'Akun Google ini sedang dinonaktifkan.';
    case 'auth/account-exists-with-different-credential':
      return 'Email ini sudah terdaftar dengan metode masuk yang berbeda.';
    default:
      if (error instanceof Error && error.message) {
        return code ? `${error.message} (${code})` : error.message;
      }
      return 'Gagal masuk Google. Izinkan pop-up lalu coba lagi.';
  }
}

let isSigningIn = false;
// Strictly in-memory token cache — never stored in localStorage/sessionStorage
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export interface GoogleSignInOptions {
  forceConsent?: boolean;
}

export const googleSignIn = async (
  options: GoogleSignInOptions = {}
): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    // Do NOT call signOut() before signInWithPopup() so the browser preserves user-gesture popup permission.
    const provider = createGoogleProvider(options.forceConsent ?? true);
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'Tidak mendapatkan izin akses Google Drive. Pastikan Anda mencentang izin Google Drive saat memilih akun.'
      );
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearCachedToken = (): void => {
  cachedAccessToken = null;
};

export const logoutGoogle = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};
