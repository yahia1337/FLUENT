export type PublicAuthScreen = 'landing' | 'signin' | 'register';

export type StudentTab =
  | 'overview'
  | 'listening'
  | 'speaking'
  | 'writing'
  | 'reading'
  | 'skills'
  | 'vocabulary'
  | 'virtual-room'
  | 'assignments'
  | 'gamification'
  | 'progress';

export type TeacherTab =
  | 'overview'
  | 'students'
  | 'materials'
  | 'assignments'
  | 'writing';

export type ReviewSubTab = 'writing' | 'lessons';

export interface ParsedAppRoute {
  pathname: string;
  search: string;
  area: 'public' | 'student' | 'teacher' | 'unknown';
  requiresAuth: boolean;
  publicScreen: PublicAuthScreen;
  redirectTarget: string | null;
  studentTab: StudentTab;
  lessonId: string | null;
  arenaOpen: boolean;
  teacherTab: TeacherTab;
  teacherStudentId: string | null;
  reviewSubTab: ReviewSubTab;
}

export interface HistoryNavState {
  fluentraNav?: boolean;
  depth?: number;
}

export const POST_AUTH_REDIRECT_STORAGE_KEY = 'fluentra_post_auth_redirect';
const NAVIGATE_EVENT_NAME = 'fluentra:navigate';

const STUDENT_TABS = new Set<StudentTab>([
  'overview',
  'listening',
  'speaking',
  'writing',
  'reading',
  'skills',
  'vocabulary',
  'virtual-room',
  'assignments',
  'gamification',
  'progress',
]);

export function normalizePathname(rawPathname: string): string {
  const trimmed = (rawPathname || '/').trim();
  if (!trimmed) return '/';
  const collapsed = trimmed.replace(/\/{2,}/g, '/');
  const withLeading = collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
  if (withLeading.length > 1 && withLeading.endsWith('/')) {
    return withLeading.slice(0, -1);
  }
  return withLeading;
}

export function sanitizeInternalRedirect(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return null;
  }
  if (/[\r\n\0\\]/.test(trimmed)) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(trimmed, 'https://fluentra.local');
  } catch {
    return null;
  }
  if (url.origin !== 'https://fluentra.local') {
    return null;
  }
  const cleanPath = normalizePathname(url.pathname);
  if (cleanPath === '/' || cleanPath === '/login' || cleanPath === '/register') {
    return null;
  }
  if (
    cleanPath === '/dashboard' ||
    cleanPath.startsWith('/dashboard/') ||
    cleanPath === '/teacher' ||
    cleanPath.startsWith('/teacher/')
  ) {
    return `${cleanPath}${url.search}${url.hash}`;
  }
  return null;
}

export function parseAppRoute(
  rawPathname: string,
  rawSearch = ''
): ParsedAppRoute {
  const pathname = normalizePathname(rawPathname);
  const search = rawSearch.startsWith('?') || rawSearch === '' ? rawSearch : `?${rawSearch}`;
  const params = new URLSearchParams(search);
  const redirectTarget = sanitizeInternalRedirect(params.get('redirect'));

  const base: ParsedAppRoute = {
    pathname,
    search,
    area: 'unknown',
    requiresAuth: false,
    publicScreen: 'landing',
    redirectTarget,
    studentTab: 'overview',
    lessonId: null,
    arenaOpen: false,
    teacherTab: 'overview',
    teacherStudentId: null,
    reviewSubTab: 'writing',
  };

  if (pathname === '/') {
    return { ...base, area: 'public', publicScreen: 'landing' };
  }
  if (pathname === '/login') {
    return { ...base, area: 'public', publicScreen: 'signin' };
  }
  if (pathname === '/register') {
    return { ...base, area: 'public', publicScreen: 'register' };
  }

  if (pathname === '/dashboard') {
    return { ...base, area: 'student', requiresAuth: true, studentTab: 'overview' };
  }

  if (pathname.startsWith('/dashboard/')) {
    const rest = pathname.slice('/dashboard/'.length);
    const segments = rest.split('/').filter(Boolean);
    const head = segments[0] || '';

    if (head === 'arena') {
      return {
        ...base,
        area: 'student',
        requiresAuth: true,
        studentTab: 'overview',
        arenaOpen: true,
      };
    }

    if (head === 'lesson' && segments[1]) {
      let decodedLessonId = segments[1];
      try {
        decodedLessonId = decodeURIComponent(segments[1]);
      } catch {
        // Use raw segment if malformed encoding
      }
      return {
        ...base,
        area: 'student',
        requiresAuth: true,
        studentTab: 'overview',
        lessonId: decodedLessonId,
      };
    }

    if (STUDENT_TABS.has(head as StudentTab)) {
      return {
        ...base,
        area: 'student',
        requiresAuth: true,
        studentTab: head as StudentTab,
      };
    }

    return { ...base, area: 'student', requiresAuth: true, studentTab: 'overview' };
  }

  if (pathname === '/teacher') {
    return { ...base, area: 'teacher', requiresAuth: true, teacherTab: 'overview' };
  }

  if (pathname.startsWith('/teacher/')) {
    const rest = pathname.slice('/teacher/'.length);
    const segments = rest.split('/').filter(Boolean);
    const head = segments[0] || '';

    if (head === 'students') {
      let decodedStudentId: string | null = null;
      if (segments[1]) {
        try {
          decodedStudentId = decodeURIComponent(segments[1]);
        } catch {
          decodedStudentId = segments[1];
        }
      }
      return {
        ...base,
        area: 'teacher',
        requiresAuth: true,
        teacherTab: 'students',
        teacherStudentId: decodedStudentId,
      };
    }

    if (head === 'materials') {
      return { ...base, area: 'teacher', requiresAuth: true, teacherTab: 'materials' };
    }

    if (head === 'assignments') {
      return { ...base, area: 'teacher', requiresAuth: true, teacherTab: 'assignments' };
    }

    if (head === 'reviews' || head === 'writing') {
      return {
        ...base,
        area: 'teacher',
        requiresAuth: true,
        teacherTab: 'writing',
        reviewSubTab: segments[1] === 'lessons' ? 'lessons' : 'writing',
      };
    }

    return { ...base, area: 'teacher', requiresAuth: true, teacherTab: 'overview' };
  }

  return base;
}

export function buildAuthPath(
  mode: 'landing' | 'signin' | 'register',
  redirectTo?: string | null
): string {
  if (mode === 'landing') return '/';
  const basePath = mode === 'register' ? '/register' : '/login';
  const safeRedirect = sanitizeInternalRedirect(redirectTo);
  if (!safeRedirect) return basePath;
  return `${basePath}?redirect=${encodeURIComponent(safeRedirect)}`;
}

export function buildStudentTabPath(tab: StudentTab): string {
  return tab === 'overview' ? '/dashboard' : `/dashboard/${tab}`;
}

export function buildStudentLessonPath(materialId: string): string {
  return `/dashboard/lesson/${encodeURIComponent(materialId)}`;
}

export function buildStudentArenaPath(): string {
  return '/dashboard/arena';
}

export function buildTeacherTabPath(
  tab: TeacherTab,
  options?: { studentId?: string | null; reviewSubTab?: ReviewSubTab }
): string {
  if (tab === 'overview') return '/teacher';
  if (tab === 'students') {
    return options?.studentId
      ? `/teacher/students/${encodeURIComponent(options.studentId)}`
      : '/teacher/students';
  }
  if (tab === 'writing') {
    return options?.reviewSubTab === 'lessons'
      ? '/teacher/reviews/lessons'
      : '/teacher/reviews';
  }
  return `/teacher/${tab}`;
}

export function resolvePostAuthDestination(
  role: 'student' | 'teacher',
  intendedRedirect: string | null | undefined
): string {
  const safe = sanitizeInternalRedirect(intendedRedirect);
  if (role === 'teacher') {
    if (safe && (safe === '/teacher' || safe.startsWith('/teacher/'))) {
      return safe;
    }
    return '/teacher';
  }
  if (safe && (safe === '/dashboard' || safe.startsWith('/dashboard/'))) {
    return safe;
  }
  return '/dashboard';
}

export function savePostAuthRedirect(path: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  const safe = sanitizeInternalRedirect(path);
  try {
    if (safe) {
      window.sessionStorage.setItem(POST_AUTH_REDIRECT_STORAGE_KEY, safe);
    } else {
      window.sessionStorage.removeItem(POST_AUTH_REDIRECT_STORAGE_KEY);
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}

export function consumePostAuthRedirect(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(POST_AUTH_REDIRECT_STORAGE_KEY);
    window.sessionStorage.removeItem(POST_AUTH_REDIRECT_STORAGE_KEY);
    return sanitizeInternalRedirect(raw);
  } catch {
    return null;
  }
}

export function peekPostAuthRedirect(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return sanitizeInternalRedirect(
      window.sessionStorage.getItem(POST_AUTH_REDIRECT_STORAGE_KEY)
    );
  } catch {
    return null;
  }
}

export function clearPostAuthRedirect(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(POST_AUTH_REDIRECT_STORAGE_KEY);
  } catch {
    // Ignore sessionStorage restrictions
  }
}

export function getCurrentLocationKey(): string {
  if (typeof window === 'undefined') return '/';
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

export function getCurrentRoute(): ParsedAppRoute {
  if (typeof window === 'undefined') {
    return parseAppRoute('/', '');
  }
  return parseAppRoute(window.location.pathname, window.location.search);
}

function getHistoryDepth(): number {
  if (typeof window === 'undefined') return 0;
  const st = window.history.state as HistoryNavState | null;
  return typeof st?.depth === 'number' && st.depth >= 0 ? st.depth : 0;
}

export function initHistoryRootMarker(): void {
  if (typeof window === 'undefined') return;
  const st = window.history.state as HistoryNavState | null;
  if (!st || st.fluentraNav !== true || typeof st.depth !== 'number') {
    window.history.replaceState(
      { ...(st && typeof st === 'object' ? st : {}), fluentraNav: true, depth: 0 },
      '',
      getCurrentLocationKey()
    );
  }
}

export function canGoBackInternally(): boolean {
  if (typeof window === 'undefined') return false;
  return getHistoryDepth() > 0;
}

export function navigateTo(
  targetPath: string,
  options?: { replace?: boolean }
): boolean {
  if (typeof window === 'undefined') return false;
  const current = getCurrentLocationKey();
  const normalizedTarget = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
  if (current === normalizedTarget) {
    return false;
  }

  const currentDepth = getHistoryDepth();
  if (options?.replace) {
    const nextState: HistoryNavState = {
      fluentraNav: true,
      depth: currentDepth,
    };
    window.history.replaceState(nextState, '', normalizedTarget);
  } else {
    const nextState: HistoryNavState = {
      fluentraNav: true,
      depth: currentDepth + 1,
    };
    window.history.pushState(nextState, '', normalizedTarget);
  }

  window.dispatchEvent(new Event(NAVIGATE_EVENT_NAME));
  return true;
}

export function goBackSafely(fallbackPath: string): void {
  if (typeof window === 'undefined') return;
  if (canGoBackInternally()) {
    window.history.back();
  } else {
    navigateTo(fallbackPath, { replace: true });
  }
}

export function subscribeLocationChanges(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  window.addEventListener('popstate', handler);
  window.addEventListener(NAVIGATE_EVENT_NAME, handler);
  return () => {
    window.removeEventListener('popstate', handler);
    window.removeEventListener(NAVIGATE_EVENT_NAME, handler);
  };
}
