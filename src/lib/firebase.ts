import { initializeApp } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  getToken as getAppCheckToken,
  type AppCheck,
} from 'firebase/app-check';
import {
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const configuredAuthDomain =
  (typeof import.meta !== 'undefined' &&
    import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN?.trim()) ||
  firebaseConfig.authDomain;

const app = initializeApp({
  ...firebaseConfig,
  authDomain: configuredAuthDomain,
});

function createFirestoreClient(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreClient();
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const GOOGLE_REDIRECT_PENDING_KEY = 'fluentra_google_redirect_pending';
export const GOOGLE_REDIRECT_MODE_KEY = 'fluentra_google_redirect_mode';
export const GOOGLE_REDIRECT_PROFILE_KEY = 'fluentra_google_redirect_profile';

export function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    return true;
  }
  // iPadOS desktop-mode Safari reports MacIntel with touch points
  return (
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1 &&
    /Macintosh/i.test(ua)
  );
}

export function isEmbeddedInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|Instagram|Line\/|MicroMessenger|WhatsApp|Snapchat|TikTok|BytedanceWebview|Twitter|LinkedInApp|; wv\)/i.test(
    ua
  );
}

const USE_EMULATOR =
  typeof import.meta !== 'undefined' &&
  import.meta.env?.VITE_USE_FIREBASE_EMULATOR === 'true';

let emulatorsConnected = false;

if (typeof window !== 'undefined') {
  setPersistence(auth, browserLocalPersistence).catch(() => {
    // Fallback to Firebase Auth default persistence if browser storage is restricted
  });

  if (USE_EMULATOR && !emulatorsConnected) {
    emulatorsConnected = true;
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectStorageEmulator(storage, '127.0.0.1', 9199);
  }
}

let appCheckInstance: AppCheck | null = null;
let warnedInvalidRecaptchaKey = false;

function isValidRecaptchaSiteKey(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed) || trimmed.includes('.')) {
    return false;
  }
  return /^[a-zA-Z0-9_-]{20,}$/.test(trimmed);
}

function initClientAppCheck(): AppCheck | null {
  if (typeof window === 'undefined') return null;
  if (appCheckInstance) return appCheckInstance;

  const isLocalhost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  const isLocalDev = Boolean(import.meta.env?.DEV) || isLocalhost;

  const debugToken = import.meta.env?.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN?.trim();
  const useDebugProvider = Boolean(debugToken && isLocalDev);

  if (useDebugProvider) {
    (self as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN =
      debugToken === 'true' ? true : debugToken;
  }

  const rawSiteKey = (
    import.meta.env?.VITE_RECAPTCHA_SITE_KEY ||
    firebaseConfig.recaptchaSiteKey ||
    ''
  ).trim();
  const validSiteKey = isValidRecaptchaSiteKey(rawSiteKey) ? rawSiteKey : '';

  if (rawSiteKey && !validSiteKey && !warnedInvalidRecaptchaKey) {
    warnedInvalidRecaptchaKey = true;
    console.warn(
      'App Check skipped: VITE_RECAPTCHA_SITE_KEY does not match a valid reCAPTCHA site key.'
    );
  }

  if (!validSiteKey && !useDebugProvider) return null;
  if (USE_EMULATOR && !useDebugProvider) return null;

  try {
    const effectiveKey = validSiteKey || 'firebase-appcheck-debug-mode';
    const provider =
      import.meta.env?.VITE_APPCHECK_PROVIDER === 'v3'
        ? new ReCaptchaV3Provider(effectiveKey)
        : new ReCaptchaEnterpriseProvider(effectiveKey);
    appCheckInstance = initializeAppCheck(app, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
    return appCheckInstance;
  } catch {
    return null;
  }
}

export const appCheck = initClientAppCheck();

export async function getAppCheckTokenHeader(
  forceRefresh = false
): Promise<Record<string, string>> {
  if (!appCheck) return {};
  try {
    const res = await getAppCheckToken(appCheck, forceRefresh);
    return res.token ? { 'X-Firebase-AppCheck': res.token } : {};
  } catch {
    if (!forceRefresh) {
      try {
        const refreshed = await getAppCheckToken(appCheck, true);
        return refreshed.token ? { 'X-Firebase-AppCheck': refreshed.token } : {};
      } catch {
        return {};
      }
    }
    return {};
  }
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
