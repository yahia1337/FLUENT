import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildAuthPath,
  buildStudentArenaPath,
  buildStudentLessonPath,
  buildStudentTabPath,
  buildTeacherTabPath,
  canGoBackInternally,
  consumePostAuthRedirect,
  getCurrentLocationKey,
  getCurrentRoute,
  goBackSafely,
  initHistoryRootMarker,
  navigateTo,
  parseAppRoute,
  peekPostAuthRedirect,
  resolvePostAuthDestination,
  sanitizeInternalRedirect,
  savePostAuthRedirect,
  subscribeLocationChanges,
} from './src/lib/navigation';

interface HistoryEntry {
  url: string;
  state: unknown;
}

function installMockBrowser(initialUrl = '/') {
  const stack: HistoryEntry[] = [{ url: initialUrl, state: null }];
  let index = 0;
  const listeners = new Map<string, Set<() => void>>();
  const store = new Map<string, string>();

  const syncLocation = (rawUrl: string) => {
    const u = new URL(rawUrl, 'https://fluentra.app');
    (mockWindow.location as { pathname: string; search: string; hash: string }).pathname =
      u.pathname;
    (mockWindow.location as { pathname: string; search: string; hash: string }).search =
      u.search;
    (mockWindow.location as { pathname: string; search: string; hash: string }).hash =
      u.hash;
  };

  const mockWindow = {
    location: { pathname: '/', search: '', hash: '' },
    history: {
      get state() {
        return stack[index]?.state ?? null;
      },
      get length() {
        return stack.length;
      },
      pushState(state: unknown, _title: string, url: string) {
        stack.splice(index + 1);
        stack.push({ url, state });
        index = stack.length - 1;
        syncLocation(url);
      },
      replaceState(state: unknown, _title: string, url: string) {
        stack[index] = { url, state };
        syncLocation(url);
      },
      back() {
        if (index <= 0) {
          throw new Error('EXITED_EXTERNAL_SITE');
        }
        index -= 1;
        syncLocation(stack[index].url);
        for (const fn of listeners.get('popstate') ?? []) fn();
      },
      forward() {
        if (index < stack.length - 1) {
          index += 1;
          syncLocation(stack[index].url);
          for (const fn of listeners.get('popstate') ?? []) fn();
        }
      },
    },
    sessionStorage: {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
    addEventListener(type: string, fn: () => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: () => void) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(event: { type: string }) {
      for (const fn of listeners.get(event.type) ?? []) fn();
      return true;
    },
  };

  syncLocation(initialUrl);
  (globalThis as Record<string, unknown>).window = mockWindow;
  (globalThis as Record<string, unknown>).Event = class MockEvent {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  };

  return {
    mockWindow,
    getStack: () => stack.map((e) => ({ ...e })),
    getIndex: () => index,
    cleanup: () => {
      delete (globalThis as Record<string, unknown>).window;
    },
  };
}

test('parseAppRoute accurately parses public, student, teacher, and deep routes', () => {
  assert.equal(parseAppRoute('/').publicScreen, 'landing');
  assert.equal(parseAppRoute('/login').publicScreen, 'signin');
  assert.equal(parseAppRoute('/register').publicScreen, 'register');

  const loginRedirect = parseAppRoute('/login', '?redirect=%2Fdashboard%2Fspeaking');
  assert.equal(loginRedirect.publicScreen, 'signin');
  assert.equal(loginRedirect.redirectTarget, '/dashboard/speaking');

  const studentSpeaking = parseAppRoute('/dashboard/speaking/');
  assert.equal(studentSpeaking.area, 'student');
  assert.equal(studentSpeaking.requiresAuth, true);
  assert.equal(studentSpeaking.studentTab, 'speaking');

  const studentVirtualRoom = parseAppRoute('/dashboard/virtual-room');
  assert.equal(studentVirtualRoom.area, 'student');
  assert.equal(studentVirtualRoom.requiresAuth, true);
  assert.equal(studentVirtualRoom.studentTab, 'virtual-room');
  assert.equal(buildStudentTabPath('virtual-room'), '/dashboard/virtual-room');

  const studentLesson = parseAppRoute('/dashboard/lesson/mat%20123');
  assert.equal(studentLesson.area, 'student');
  assert.equal(studentLesson.lessonId, 'mat 123');

  const arenaRoute = parseAppRoute('/dashboard/arena');
  assert.equal(arenaRoute.area, 'student');
  assert.equal(arenaRoute.arenaOpen, true);

  const teacherStudent = parseAppRoute('/teacher/students/stu_99');
  assert.equal(teacherStudent.area, 'teacher');
  assert.equal(teacherStudent.teacherTab, 'students');
  assert.equal(teacherStudent.teacherStudentId, 'stu_99');

  const teacherLessonReviews = parseAppRoute('/teacher/reviews/lessons');
  assert.equal(teacherLessonReviews.area, 'teacher');
  assert.equal(teacherLessonReviews.teacherTab, 'writing');
  assert.equal(teacherLessonReviews.reviewSubTab, 'lessons');

  assert.equal(parseAppRoute('/non-existent-path').area, 'unknown');
});

test('sanitizeInternalRedirect blocks external/open redirects and auth redirect loops', () => {
  assert.equal(sanitizeInternalRedirect('https://google.com'), null);
  assert.equal(sanitizeInternalRedirect('//evil.example/dashboard'), null);
  assert.equal(sanitizeInternalRedirect('/\\evil.example'), null);
  assert.equal(sanitizeInternalRedirect('/login'), null);
  assert.equal(sanitizeInternalRedirect('/register?foo=1'), null);
  assert.equal(sanitizeInternalRedirect('/'), null);
  assert.equal(sanitizeInternalRedirect('/dashboard/writing'), '/dashboard/writing');
  assert.equal(sanitizeInternalRedirect('/dashboard/virtual-room'), '/dashboard/virtual-room');
  assert.equal(
    sanitizeInternalRedirect('/teacher/students/uid_123'),
    '/teacher/students/uid_123'
  );
});

test('resolvePostAuthDestination preserves intended route compatible with role', () => {
  assert.equal(
    resolvePostAuthDestination('student', '/dashboard/reading'),
    '/dashboard/reading'
  );
  assert.equal(
    resolvePostAuthDestination('student', '/dashboard/virtual-room'),
    '/dashboard/virtual-room'
  );
  assert.equal(
    resolvePostAuthDestination('student', '/teacher/students'),
    '/dashboard'
  );
  assert.equal(
    resolvePostAuthDestination('teacher', '/teacher/reviews/lessons'),
    '/teacher/reviews/lessons'
  );
  assert.equal(
    resolvePostAuthDestination('teacher', '/dashboard/speaking'),
    '/teacher'
  );
  assert.equal(resolvePostAuthDestination('student', null), '/dashboard');
});

test('Browser Back and Forward stay inside Fluentra across Landing -> Login -> Dashboard -> Lesson', () => {
  const browser = installMockBrowser('/');
  try {
    initHistoryRootMarker();

    const observedPaths: string[] = [];
    const unsub = subscribeLocationChanges(() => {
      observedPaths.push(getCurrentLocationKey());
    });

    navigateTo(buildAuthPath('signin'));
    navigateTo('/dashboard', { replace: true });
    navigateTo(buildStudentTabPath('reading'));
    navigateTo(buildStudentLessonPath('b1-read-01'));
    navigateTo(buildStudentArenaPath());

    // Duplicate navigation should not push an extra history frame
    const pushedDuplicate = navigateTo(buildStudentArenaPath());
    assert.equal(pushedDuplicate, false);

    assert.equal(getCurrentLocationKey(), '/dashboard/arena');
    assert.equal(canGoBackInternally(), true);

    // Browser Back traverses internal stack without throwing EXITED_EXTERNAL_SITE
    browser.mockWindow.history.back();
    assert.equal(getCurrentLocationKey(), '/dashboard/lesson/b1-read-01');
    assert.equal(getCurrentRoute().lessonId, 'b1-read-01');

    browser.mockWindow.history.back();
    assert.equal(getCurrentLocationKey(), '/dashboard/reading');
    assert.equal(getCurrentRoute().studentTab, 'reading');

    browser.mockWindow.history.back();
    assert.equal(getCurrentLocationKey(), '/dashboard');
    assert.equal(getCurrentRoute().studentTab, 'overview');

    // Browser Forward moves back into reading -> lesson -> arena
    browser.mockWindow.history.forward();
    assert.equal(getCurrentLocationKey(), '/dashboard/reading');
    browser.mockWindow.history.forward();
    assert.equal(getCurrentLocationKey(), '/dashboard/lesson/b1-read-01');

    // In-app Back from lesson uses internal history when depth > 0
    goBackSafely('/dashboard/reading');
    assert.equal(getCurrentLocationKey(), '/dashboard/reading');

    assert.ok(observedPaths.length >= 6);
    unsub();
  } finally {
    browser.cleanup();
  }
});

test('Direct deep-URL visit never exits Fluentra when clicking in-app Back/Close', () => {
  const browser = installMockBrowser('/dashboard/lesson/b1-read-07');
  try {
    initHistoryRootMarker();
    assert.equal(canGoBackInternally(), false);

    // Would throw EXITED_EXTERNAL_SITE if goBackSafely naively called history.back()
    goBackSafely('/dashboard/reading');
    assert.equal(getCurrentLocationKey(), '/dashboard/reading');
    assert.equal(getCurrentRoute().studentTab, 'reading');
  } finally {
    browser.cleanup();
  }
});

test('Page refresh preserves history depth and post-auth redirect destination', () => {
  const browser = installMockBrowser('/dashboard/writing');
  try {
    initHistoryRootMarker();
    // Simulate user navigating to /dashboard/writing, then refreshing (history.state already has depth: 1)
    navigateTo('/dashboard/lesson/w1');
    assert.equal(canGoBackInternally(), true);

    // Re-running initHistoryRootMarker on page load must preserve depth > 0
    initHistoryRootMarker();
    assert.equal(canGoBackInternally(), true);
    assert.equal(getCurrentRoute().lessonId, 'w1');

    // Post-auth redirect storage roundtrip (e.g. mobile OAuth signInWithRedirect)
    savePostAuthRedirect('/dashboard/speaking');
    assert.equal(peekPostAuthRedirect(), '/dashboard/speaking');
    assert.equal(consumePostAuthRedirect(), '/dashboard/speaking');
    assert.equal(peekPostAuthRedirect(), null);

    // Teacher path builder roundtrip
    assert.equal(
      buildTeacherTabPath('students', { studentId: 'stu 1' }),
      '/teacher/students/stu%201'
    );
    assert.equal(
      buildTeacherTabPath('writing', { reviewSubTab: 'lessons' }),
      '/teacher/reviews/lessons'
    );
  } finally {
    browser.cleanup();
  }
});

test('SPA fallback configuration, service worker fallback, and external links are safe', () => {
  const redirectsPath = path.resolve(process.cwd(), 'public/_redirects');
  assert.equal(fs.existsSync(redirectsPath), true, 'public/_redirects should exist for Render static SPA');
  assert.match(fs.readFileSync(redirectsPath, 'utf8'), /\/\*\s+\/index\.html\s+200/);

  const sw = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
  assert.ok(
    !sw.includes("caches.match('/index.html') || caches.match('/')"),
    'sw.js must chain promise with .then() instead of logical OR on Promise'
  );
  assert.ok(sw.includes("caches.match('/index.html').then("));

  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.ok(serverSrc.includes("app.use('/api'"), 'server.ts should guard unknown /api/* paths with JSON 404');
  assert.ok(serverSrc.includes("app.get('*',"), 'server.ts should serve dist/index.html for SPA routes in production');

  const speakingSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/SpeakingStudio.tsx'),
    'utf8'
  );
  assert.ok(
    speakingSrc.includes('target="_blank"') && speakingSrc.includes('rel="noopener noreferrer"'),
    'External links in SpeakingStudio should open safely in new tabs'
  );
});
