/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { getRedirectResult, onAuthStateChanged, signOut, User } from 'firebase/auth';
import { MotionConfig } from 'motion/react';
import {
  auth,
  GOOGLE_REDIRECT_MODE_KEY,
  GOOGLE_REDIRECT_PENDING_KEY,
  GOOGLE_REDIRECT_PROFILE_KEY,
} from './lib/firebase';
import { ensureUserProfile, subscribeUserProfile } from './lib/fluentraService';
import { CefrLevel, UserProfile } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  FluentraSplashIntro,
  shouldSkipFluentraIntro,
} from './components/FluentraSplashIntro';
import { OfflineIndicator } from './components/OfflineIndicator';

const LandingView = lazy(() =>
  import('./components/LandingView').then((m) => ({ default: m.LandingView }))
);
const AuthView = lazy(() =>
  import('./components/AuthView').then((m) => ({ default: m.AuthView }))
);
const EmailVerificationScreen = lazy(() =>
  import('./components/AuthView').then((m) => ({
    default: m.EmailVerificationScreen,
  }))
);
const StudentDashboard = lazy(() =>
  import('./components/StudentDashboard').then((m) => ({
    default: m.StudentDashboard,
  }))
);
const TeacherDashboard = lazy(() =>
  import('./components/TeacherDashboard').then((m) => ({
    default: m.TeacherDashboard,
  }))
);

import {
  buildAuthPath,
  clearPostAuthRedirect,
  consumePostAuthRedirect,
  getCurrentRoute,
  goBackSafely,
  initHistoryRootMarker,
  navigateTo,
  ParsedAppRoute,
  peekPostAuthRedirect,
  resolvePostAuthDestination,
  savePostAuthRedirect,
  subscribeLocationChanges,
} from './lib/navigation';

function WorkspaceLoader({
  label = 'Loading your workspace...',
  suppressed = false,
}: {
  label?: string;
  suppressed?: boolean;
}) {
  if (suppressed) {
    return <div className="min-h-dvh bg-[#07030D]" aria-hidden="true" />;
  }
  return <FluentraSplashIntro mode="loader" statusLabel={label} />;
}

function FluentraApp({
  splashActive,
  onReadyChange,
}: {
  splashActive: boolean;
  onReadyChange: (ready: boolean) => void;
}) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [emailVerifiedFlag, setEmailVerifiedFlag] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileRetryKey, setProfileRetryKey] = useState(0);

  const [route, setRoute] = useState<ParsedAppRoute>(() => getCurrentRoute());
  const [redirectChecking, setRedirectChecking] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [initialAuthError, setInitialAuthError] = useState<string | null>(null);

  const pendingNameRef = useRef<string | undefined>(undefined);
  const pendingCefrRef = useRef<CefrLevel>('B1');
  const wasAuthenticatedRef = useRef<boolean>(false);

  useEffect(() => {
    initHistoryRootMarker();
    setRoute(getCurrentRoute());
    return subscribeLocationChanges(() => {
      setRoute(getCurrentRoute());
    });
  }, []);

  useEffect(() => {
    let active = true;
    let wasRedirectPending = false;
    let savedMode: 'signin' | 'register' = 'signin';
    try {
      wasRedirectPending = sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY) === 'true';
      const rawMode = sessionStorage.getItem(GOOGLE_REDIRECT_MODE_KEY);
      if (rawMode === 'register' || rawMode === 'signin') {
        savedMode = rawMode;
      }
      const rawProfile = sessionStorage.getItem(GOOGLE_REDIRECT_PROFILE_KEY);
      if (rawProfile) {
        const parsed = JSON.parse(rawProfile) as { displayName?: string; cefrLevel?: CefrLevel };
        if (parsed.displayName) pendingNameRef.current = parsed.displayName;
        if (parsed.cefrLevel) pendingCefrRef.current = parsed.cefrLevel;
      }
    } catch {
      // Ignore sessionStorage restrictions
    }

    const clearRedirectMarkers = () => {
      try {
        sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
        sessionStorage.removeItem(GOOGLE_REDIRECT_MODE_KEY);
        sessionStorage.removeItem(GOOGLE_REDIRECT_PROFILE_KEY);
      } catch {
        // Ignore sessionStorage restrictions
      }
    };

    void getRedirectResult(auth)
      .then((result) => {
        if (!active) return;
        if (result?.user) {
          clearRedirectMarkers();
          setRedirectChecking(false);
          return;
        }
        if (wasRedirectPending && !auth.currentUser) {
          clearRedirectMarkers();
          navigateTo(buildAuthPath(savedMode, peekPostAuthRedirect()), {
            replace: true,
          });
          setInitialAuthError(
            'Mobile browser storage blocked the Google redirect response. Please tap "Continue with Google" again (enable popups if prompted) or sign in with your email and password.'
          );
        } else {
          clearRedirectMarkers();
        }
        setRedirectChecking(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        clearRedirectMarkers();
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: string }).code)
            : '';
        navigateTo(buildAuthPath(savedMode, peekPostAuthRedirect()), {
          replace: true,
        });
        if (code === 'auth/unauthorized-domain') {
          setInitialAuthError(
            `Google Sign-In is not authorized on "${window.location.hostname}". Add this domain in Firebase Console -> Authentication -> Settings -> Authorized domains.`
          );
        } else if (code === 'auth/account-exists-with-different-credential') {
          setInitialAuthError(
            'An account with this email already exists using Email/Password. Please sign in with your email and password.'
          );
        } else {
          setInitialAuthError(
            err instanceof Error
              ? err.message
              : 'Google sign-in could not complete on this mobile browser. Please try again.'
          );
        }
        setRedirectChecking(false);
      });

    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setEmailVerifiedFlag(Boolean(user?.emailVerified));
      setAuthReady(true);
      if (user) {
        clearRedirectMarkers();
        setInitialAuthError(null);
      } else {
        setProfile(null);
        setProfileError(null);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!firebaseUser || !emailVerifiedFlag) return;

    let unsubProfile: (() => void) | undefined;
    let cancelled = false;

    setProfileLoading(true);
    setProfileError(null);
    void (async () => {
      try {
        await firebaseUser.getIdToken(false);
        await ensureUserProfile(
          firebaseUser,
          pendingNameRef.current,
          pendingCefrRef.current
        );
        if (cancelled) return;
        unsubProfile = subscribeUserProfile(firebaseUser.uid, (p) => {
          setProfile(p);
          setProfileLoading(false);
        });
      } catch (err) {
        console.error('Failed to initialize Fluentra profile:', err);
        if (!cancelled) {
          setProfileError(
            err instanceof Error
              ? err.message
              : 'Unable to load your Fluentra workspace profile.'
          );
          setProfileLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (unsubProfile) unsubProfile();
    };
  }, [emailVerifiedFlag, firebaseUser, profileRetryKey]);

  // Synchronize route guards once Firebase Auth & profile state have settled
  useEffect(() => {
    if (!authReady || redirectChecking) return;

    if (!firebaseUser) {
      if (wasAuthenticatedRef.current) {
        wasAuthenticatedRef.current = false;
        clearPostAuthRedirect();
        if (route.pathname !== '/') {
          navigateTo('/', { replace: true });
        }
        return;
      }

      if (route.requiresAuth) {
        const intended = `${route.pathname}${route.search}`;
        savePostAuthRedirect(intended);
        navigateTo(buildAuthPath('signin', intended), { replace: true });
        return;
      }

      if (route.area === 'unknown') {
        navigateTo('/', { replace: true });
        return;
      }

      if (
        (route.publicScreen === 'signin' || route.publicScreen === 'register') &&
        route.redirectTarget
      ) {
        savePostAuthRedirect(route.redirectTarget);
      }
      return;
    }

    if (!emailVerifiedFlag) return;
    if (profileLoading || !profile) return;

    wasAuthenticatedRef.current = true;
    const roleMismatch =
      (profile.role === 'teacher' && route.area === 'student') ||
      (profile.role === 'student' && route.area === 'teacher');

    if (route.area === 'public' || route.area === 'unknown' || roleMismatch) {
      const storedRedirect = consumePostAuthRedirect();
      const intended = route.redirectTarget || storedRedirect;
      const target = resolvePostAuthDestination(profile.role, intended);
      navigateTo(target, { replace: true });
    } else {
      consumePostAuthRedirect();
    }
  }, [
    authReady,
    emailVerifiedFlag,
    firebaseUser,
    profile,
    profileLoading,
    redirectChecking,
    route,
  ]);

  useEffect(() => {
    if (!authReady || firebaseUser || route.publicScreen !== 'landing') return;
    const timer = window.setTimeout(() => {
      void import('./components/AuthView');
    }, 600);
    return () => window.clearTimeout(timer);
  }, [authReady, firebaseUser, route.publicScreen]);

  useEffect(() => {
    const profilePending =
      Boolean(firebaseUser) && emailVerifiedFlag && !profile && !profileError;
    const baseLoading = !authReady || redirectChecking || profilePending;
    if (baseLoading) {
      onReadyChange(false);
      return;
    }

    let cancelled = false;
    const preloadActiveChunk = async () => {
      try {
        if (firebaseUser && !emailVerifiedFlag) {
          await import('./components/AuthView');
        } else if (firebaseUser && profile) {
          if (profile.role === 'teacher') {
            await import('./components/TeacherDashboard');
          } else {
            await import('./components/StudentDashboard');
          }
        } else if (route.publicScreen === 'signin' || route.publicScreen === 'register') {
          await import('./components/AuthView');
        } else {
          await import('./components/LandingView');
        }
      } catch {
        // Fallback smoothly to Suspense boundary if preload hits a transient error
      }
      if (!cancelled) {
        onReadyChange(true);
      }
    };

    void preloadActiveChunk();
    return () => {
      cancelled = true;
    };
  }, [
    authReady,
    emailVerifiedFlag,
    firebaseUser,
    onReadyChange,
    profile,
    profileError,
    redirectChecking,
    route.publicScreen,
  ]);

  if (!authReady || redirectChecking || (firebaseUser && emailVerifiedFlag && profileLoading)) {
    return (
      <WorkspaceLoader
        suppressed={splashActive}
        label={redirectChecking ? 'Completing Google sign-in...' : 'Loading your workspace...'}
      />
    );
  }

  if (firebaseUser && !emailVerifiedFlag) {
    return (
      <Suspense fallback={<WorkspaceLoader suppressed={splashActive} label="Opening verification..." />}>
        <EmailVerificationScreen
          user={firebaseUser}
          onVerified={() => setEmailVerifiedFlag(true)}
        />
      </Suspense>
    );
  }

  if (firebaseUser && profileError && !profile) {
    return (
      <div className="min-h-dvh bg-[#F8FAFC] dark:bg-black flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-5 sm:p-8 space-y-4">
          <h1 className="font-display text-xl sm:text-2xl text-slate-900 dark:text-white">
            Workspace connection issue
          </h1>
          <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed">
            We couldn&apos;t synchronize your profile with the database right now.
            Please retry or sign out and sign back in.
          </p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setProfileRetryKey((k) => k + 1)}
              className="min-h-[44px] px-4 py-2.5 text-xs bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] cursor-pointer"
            >
              Retry Sync
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="min-h-[44px] px-4 py-2.5 text-xs bg-white dark:bg-black text-slate-700 dark:text-neutral-200 border border-slate-300 dark:border-neutral-700 rounded-lg hover:bg-slate-50 dark:hover:bg-neutral-900 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (firebaseUser && profile) {
    return (
      <Suspense fallback={<WorkspaceLoader suppressed={splashActive} label="Opening your dashboard..." />}>
        {profile.role === 'teacher' ? (
          <TeacherDashboard teacher={profile} />
        ) : (
          <StudentDashboard student={profile} />
        )}
      </Suspense>
    );
  }

  if (route.publicScreen === 'signin' || route.publicScreen === 'register') {
    const activeRedirect = route.redirectTarget || peekPostAuthRedirect();
    return (
      <Suspense fallback={<WorkspaceLoader suppressed={splashActive} label="Loading sign in..." />}>
        <AuthView
          initialMode={route.publicScreen}
          initialError={initialAuthError}
          onClearInitialError={() => setInitialAuthError(null)}
          onModeChange={(nextMode) => {
            navigateTo(buildAuthPath(nextMode, activeRedirect), { replace: true });
          }}
          onBack={() => {
            setInitialAuthError(null);
            clearPostAuthRedirect();
            goBackSafely('/');
          }}
          onPendingRegistration={(displayName, cefr) => {
            pendingNameRef.current = displayName;
            pendingCefrRef.current = cefr;
          }}
        />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<WorkspaceLoader suppressed={splashActive} label="Loading Fluentra..." />}>
      <LandingView
        onOpenAuth={(mode) => {
          navigateTo(buildAuthPath(mode, route.redirectTarget || peekPostAuthRedirect()));
        }}
      />
    </Suspense>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(() => !shouldSkipFluentraIntro());
  const [appReady, setAppReady] = useState(false);

  useEffect(() => {
    if (!showSplash && typeof document !== 'undefined') {
      document.getElementById('boot-splash')?.remove();
    }
  }, [showSplash]);

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <OfflineIndicator />
        {showSplash && (
          <FluentraSplashIntro
            readyToFinish={appReady}
            onComplete={() => setShowSplash(false)}
          />
        )}
        <FluentraApp splashActive={showSplash} onReadyChange={setAppReady} />
      </MotionConfig>
    </ErrorBoundary>
  );
}
