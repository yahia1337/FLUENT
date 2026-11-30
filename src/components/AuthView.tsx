import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { ArrowLeft, CheckCircle2, ExternalLink, Mail, RefreshCw } from 'lucide-react';
import {
  auth,
  GOOGLE_REDIRECT_MODE_KEY,
  GOOGLE_REDIRECT_PENDING_KEY,
  GOOGLE_REDIRECT_PROFILE_KEY,
  googleProvider,
  isEmbeddedInAppBrowser,
  isMobileBrowser,
  isRunningInIframe,
} from '../lib/firebase';
import { CefrLevel } from '../types';
import { FluentraLogo } from './FluentraLogo';
import { ThemeSwitcher } from './ThemeSwitcher';

const REDIRECT_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
  'auth/cancelled-popup-request',
  'auth/web-storage-unsupported',
]);

function formatGoogleAuthError(code: string, rawMsg: string, inIframe: boolean): string {
  if (code === 'auth/unauthorized-domain' || rawMsg.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Google Sign-In is not authorized on "${host}". Add it in Firebase Console -> Authentication -> Settings -> Authorized domains.`;
  }
  if (code === 'auth/popup-blocked' || rawMsg.includes('auth/popup-blocked')) {
    return inIframe
      ? 'Your browser blocked the Google sign-in popup inside this embedded preview. Please allow popups for this site or open Fluentra in a full browser tab.'
      : 'Your mobile browser blocked the Google sign-in popup. Tap "Try Redirect Sign-In" below or allow popups in browser settings.';
  }
  if (code === 'auth/popup-closed-by-user' || rawMsg.includes('auth/popup-closed-by-user')) {
    return inIframe
      ? 'Google sign-in window closed before finishing. Please try again.'
      : 'Google sign-in window closed before completing. On mobile browsers, tap "Try Redirect Sign-In" below to sign in without a popup.';
  }
  if (code === 'auth/network-request-failed' || rawMsg.includes('auth/network-request-failed')) {
    return 'Network error while reaching Google Sign-In. Please check your internet connection and try again.';
  }
  if (
    code === 'auth/account-exists-with-different-credential' ||
    rawMsg.includes('auth/account-exists-with-different-credential')
  ) {
    return 'An account with this email already exists using Email/Password. Please sign in with your email and password above.';
  }
  return rawMsg || 'Google sign-in failed. Please try again.';
}

interface AuthViewProps {
  initialMode: 'signin' | 'register';
  initialError?: string | null;
  onClearInitialError?: () => void;
  onModeChange?: (mode: 'signin' | 'register') => void;
  onBack: () => void;
  onPendingRegistration: (displayName: string, cefrLevel: CefrLevel) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  initialMode,
  initialError = null,
  onClearInitialError,
  onModeChange,
  onBack,
  onPendingRegistration,
}) => {
  const [mode, setMode] = useState<'signin' | 'register'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cefrLevel, setCefrLevel] = useState<CefrLevel>('B1');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [showEmailProviderHint, setShowEmailProviderHint] = useState(false);
  const [offerRedirectRetry, setOfferRedirectRetry] = useState(false);

  const inIframe = isRunningInIframe();
  const inAppWebView = isEmbeddedInAppBrowser();

  const persistRedirectMarkers = () => {
    try {
      sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, 'true');
      sessionStorage.setItem(GOOGLE_REDIRECT_MODE_KEY, mode);
      if (mode === 'register' && name.trim()) {
        sessionStorage.setItem(
          GOOGLE_REDIRECT_PROFILE_KEY,
          JSON.stringify({ displayName: name.trim(), cefrLevel })
        );
      }
    } catch {
      // Ignore sessionStorage restrictions
    }
  };

  const startRedirectSignIn = async () => {
    persistRedirectMarkers();
    if (mode === 'register' && name.trim().length >= 2) {
      onPendingRegistration(name.trim(), cefrLevel);
    }
    setError(null);
    setOfferRedirectRetry(false);
    setLoading(true);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err: unknown) {
      try {
        sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
      } catch {
        // Ignore
      }
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      const rawMsg = err instanceof Error ? err.message : 'Google redirect sign-in failed.';
      setError(formatGoogleAuthError(code, rawMsg, inIframe));
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    // Trigger signInWithPopup synchronously from the tap handler to preserve mobile Safari/Chrome user activation
    const popupPromise = signInWithPopup(auth, googleProvider);
    setError(null);
    onClearInitialError?.();
    setShowEmailProviderHint(false);
    setOfferRedirectRetry(false);
    setLoading(true);
    if (mode === 'register' && name.trim().length >= 2) {
      onPendingRegistration(name.trim(), cefrLevel);
    }

    try {
      await popupPromise;
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      const rawMsg = err instanceof Error ? err.message : 'Google sign-in failed.';

      const shouldAutoRedirect =
        !inIframe &&
        (REDIRECT_FALLBACK_CODES.has(code) ||
          (isMobileBrowser() && code === 'auth/internal-error'));

      if (shouldAutoRedirect) {
        await startRedirectSignIn();
        return;
      }

      if (!inIframe && (code === 'auth/popup-closed-by-user' || isMobileBrowser())) {
        setOfferRedirectRetry(true);
      }
      setError(formatGoogleAuthError(code, rawMsg, inIframe));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setShowEmailProviderHint(false);

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (mode === 'register' && trimmedName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!trimmedEmail || password.length < 6) {
      setError('Please enter a valid email and a password of at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        onPendingRegistration(trimmedName, cefrLevel);
        const cred = await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );
        await updateProfile(cred.user, { displayName: trimmedName });
        await sendEmailVerification(cred.user);
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      }
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        setShowEmailProviderHint(true);
        setError(
          'Email/Password sign-in is not enabled in your Firebase project yet. Enable it in Firebase Console -> Authentication -> Sign-in method, or use Continue with Google below.'
        );
      } else if (code === 'auth/email-already-in-use') {
        setError('An account with this email already exists. Try signing in instead.');
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setError('Incorrect email or password. Please check your credentials.');
      } else {
        setError(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F8FAFC] dark:bg-black flex flex-col justify-center py-6 sm:py-10 px-4 sm:px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="max-w-md w-full mx-auto">
        <div className="flex items-center justify-between gap-3 mb-5 sm:mb-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 min-h-[44px] px-2 -ml-2 text-sm text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors touch-manipulation"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Fluentra
          </button>
          <ThemeSwitcher compactOnMobile />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-8 shadow-xs">
          <div className="mb-6">
            <div className="mb-4">
              <FluentraLogo size="md" />
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-slate-900">
              {mode === 'signin'
                ? 'Sign in to Fluentra'
                : 'Create your Student Account'}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {mode === 'signin'
                ? 'Access your private lessons, progress, or teacher console.'
                : 'Register with your name, email, and password to begin learning.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
                setOfferRedirectRetry(false);
                onClearInitialError?.();
                onModeChange?.('signin');
              }}
              className={`min-h-[40px] py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'signin'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setOfferRedirectRetry(false);
                onClearInitialError?.();
                onModeChange?.('register');
              }}
              className={`min-h-[40px] py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Register Student
            </button>
          </div>

          {inAppWebView && (
            <div
              role="note"
              className="mb-5 p-3.5 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900 leading-relaxed flex items-start gap-2.5"
            >
              <ExternalLink className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold mb-0.5">In-App Browser Detected</p>
                <p>
                  Google Sign-In often blocks embedded app browsers. For best results on mobile, open Fluentra in Safari or Chrome from your menu, or sign in with email below.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800 leading-relaxed"
            >
              <p className="font-semibold mb-0.5">Authentication Notice</p>
              <p>{error}</p>
              {offerRedirectRetry && !inIframe && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void startRedirectSignIn()}
                  className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] font-semibold bg-red-700 text-white rounded-md hover:bg-red-800 disabled:opacity-60 cursor-pointer touch-manipulation"
                >
                  Try Redirect Sign-In
                </button>
              )}
              {showEmailProviderHint && (
                <p className="mt-2 text-red-700">
                  Tip: In Firebase Console, open Authentication -&gt; Sign-in
                  method -&gt; Add new provider -&gt; Email/Password and enable
                  it.
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="auth-cefr"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Starting English Level (CEFR)
                  </label>
                  <select
                    id="auth-cefr"
                    value={cefrLevel}
                    onChange={(e) => setCefrLevel(e.target.value as CefrLevel)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                  >
                    <option value="A1">A1 — Beginner</option>
                    <option value="A2">A2 — Elementary</option>
                    <option value="B1">B1 — Intermediate</option>
                    <option value="B2">B2 — Upper-Intermediate</option>
                    <option value="C1">C1 — Advanced</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@university.edu"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] py-2.5 px-4 text-sm font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer touch-manipulation"
            >
              {loading
                ? 'Please wait...'
                : mode === 'signin'
                ? 'Sign In with Email'
                : 'Create Student Account'}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="text-xs text-slate-500">or</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogleSignIn()}
            className="w-full min-h-[44px] py-2.5 px-4 text-sm font-semibold bg-white text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer touch-manipulation"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            Continue with Google
          </button>
        </div>
      </div>
    </div>
  );
};

interface EmailVerificationScreenProps {
  user: User;
  onVerified: () => void;
}

export const EmailVerificationScreen: React.FC<EmailVerificationScreenProps> = ({
  user,
  onVerified,
}) => {
  const [checking, setChecking] = useState(false);
  const [resent, setResent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleCheck = async () => {
    setChecking(true);
    setMessage(null);
    try {
      await reload(user);
      await user.getIdToken(true);
      if (user.emailVerified) {
        onVerified();
      } else {
        setMessage(
          'Email is not verified yet. Please click the verification link in your inbox, then try again.'
        );
      }
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : 'Unable to refresh verification.'
      );
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    setMessage(null);
    try {
      await sendEmailVerification(user);
      setResent(true);
      setMessage('A fresh verification link was sent to your inbox.');
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : 'Could not resend email right now.'
      );
    }
  };

  return (
    <div className="min-h-dvh bg-[#F8FAFC] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-5 sm:p-8">
        <div className="w-10 h-10 rounded-lg bg-[#1D4ED8]/10 text-[#1D4ED8] flex items-center justify-center mb-4">
          <Mail className="w-5 h-5" />
        </div>
        <h1 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 mb-2">
          Verify your email address
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          To protect student privacy and database access, Fluentra requires
          verified accounts. We sent a verification link to{' '}
          <span className="font-semibold text-slate-900 break-all">{user.email}</span>.
        </p>

        {message && (
          <div className="mb-5 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
            {message}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={checking}
            onClick={handleCheck}
            className="w-full min-h-[44px] py-2.5 px-4 text-sm font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {checking ? 'Checking...' : "I've Verified — Enter Workspace"}
          </button>
          <button
            type="button"
            disabled={resent}
            onClick={handleResend}
            className="w-full min-h-[44px] py-2.5 px-4 text-sm font-medium bg-white text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            {resent ? 'Verification Email Sent' : 'Resend Verification Email'}
          </button>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="w-full min-h-[40px] py-2 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            Sign Out / Switch Account
          </button>
        </div>
      </div>
    </div>
  );
};
