import React, { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import {
  Award,
  BookOpen,
  Box,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  FileText,
  Flame,
  Gamepad2,
  Headphones,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  PenTool,
  Search,
  Shuffle,
  Sparkles,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  subscribeLeaderboard,
  subscribePublishedMaterials,
  subscribeStudentAssignments,
  subscribeStudentGameSessions,
  subscribeStudentProgress,
  subscribeStudentSpeakingSessions,
  subscribeStudentVocabWords,
  subscribeStudentWritingSubmissions,
  syncStudentDailyStreak,
  updateUserDisplayName,
} from '../lib/fluentraService';
import {
  Assignment,
  CefrLevel,
  GameSession,
  LeaderboardEntry,
  LearningMaterial,
  MaterialCategory,
  ProgressRecord,
  ReadingTopic,
  SpeakingSession,
  UserProfile,
  VocabWord,
  WritingSubmission,
} from '../types';
import {
  formatActivityDate,
  getLast7Days,
  toJsDate,
  toLocalDateKey,
} from '../lib/dateUtils';
import {
  collectStudentActivityDates,
  computeBadges,
  computeWeeklyChallenges,
  getXpRankInfo,
} from '../lib/gamification';
import { RadialProgressRing, SkillIconBadge } from './SkillVisuals';
import { FluentraLogo } from './FluentraLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeSwitcher } from './ThemeSwitcher';
import { generateRandomReadingPassage } from '../lib/aiClient';
import {
  buildStudentArenaPath,
  buildStudentLessonPath,
  buildStudentTabPath,
  getCurrentRoute,
  goBackSafely,
  navigateTo,
  ParsedAppRoute,
  StudentTab,
  subscribeLocationChanges,
} from '../lib/navigation';
import {
  isEditableTextElement,
  isMobileKeyboardLikelyOpen,
} from '../lib/audioCoachUi';
import { unlockSpeechAndAudio } from '../lib/speechTts';
import { getAudioController } from '../lib/audioController';

const GamificationPanel = lazy(() =>
  import('./GamificationPanel').then((m) => ({ default: m.GamificationPanel }))
);
const LessonPlayer = lazy(() =>
  import('./LessonPlayer').then((m) => ({ default: m.LessonPlayer }))
);
const LexiconArenaGame = lazy(() =>
  import('./LexiconArenaGame').then((m) => ({ default: m.LexiconArenaGame }))
);
const SpeakingStudio = lazy(() =>
  import('./SpeakingStudio').then((m) => ({ default: m.SpeakingStudio }))
);
const VocabularyBuilder = lazy(() =>
  import('./VocabularyBuilder').then((m) => ({ default: m.VocabularyBuilder }))
);
const VirtualRoomStudio = lazy(() =>
  import('./VirtualRoomStudio').then((m) => ({ default: m.VirtualRoomStudio }))
);
const WritingStudio = lazy(() =>
  import('./WritingStudio').then((m) => ({ default: m.WritingStudio }))
);

function StudioFallback({ label = 'Loading module...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-10 text-center space-y-2"
    >
      <div className="w-6 h-6 mx-auto rounded-full border-2 border-slate-200 dark:border-neutral-800 border-t-[#1D4ED8] dark:border-t-sky-400 motion-safe:animate-spin" />
      <p className="text-xs text-slate-500 dark:text-neutral-400">{label}</p>
    </div>
  );
}

const READINGS_PER_PAGE = 12;

function getWindowedPageNumbers(
  current: number,
  total: number
): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);
  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p++) {
    pages.push(p);
  }
  if (right < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

const LISTENING_SCENARIOS = [
  'All Scenarios',
  'Everyday Life',
  'Conversation',
  'Interview',
  'Storytelling',
  'Workplace',
] as const;


interface StudentDashboardProps {
  student: UserProfile;
}

const CEFR_LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const READING_TOPICS: ReadingTopic[] = [
  'Technology',
  'Science',
  'Education',
  'Psychology',
  'Society',
  'Environment',
  'Everyday Life',
];

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  student,
}) => {
  const [route, setRoute] = useState<ParsedAppRoute>(() => getCurrentRoute());
  const activeTab: StudentTab = route.area === 'student' ? route.studentTab : 'overview';
  const playingGame = route.area === 'student' && route.arenaOpen;
  const activeLessonId = route.area === 'student' ? route.lessonId : null;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileKeyboardOpen, setMobileKeyboardOpen] = useState(false);
  const baselineViewportHeightRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerHeight : 0
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let lastWidth = window.innerWidth;
    let blurTimer: number | null = null;

    const evaluateKeyboardState = () => {
      const width = window.innerWidth;
      const innerH = window.innerHeight;
      if (Math.abs(width - lastWidth) > 40) {
        lastWidth = width;
        baselineViewportHeightRef.current = innerH;
      } else if (innerH > baselineViewportHeightRef.current) {
        baselineViewportHeightRef.current = innerH;
      }

      const active = document.activeElement;
      const isInputFocused = isEditableTextElement(active);
      if (!isInputFocused && innerH >= baselineViewportHeightRef.current - 40) {
        setMobileKeyboardOpen(false);
        return;
      }

      const vvHeight = window.visualViewport?.height ?? innerH;
      setMobileKeyboardOpen(
        isMobileKeyboardLikelyOpen({
          viewportWidth: width,
          visualViewportHeight: vvHeight,
          baselineViewportHeight: baselineViewportHeightRef.current,
          isInputFocused,
        })
      );
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (blurTimer) {
        window.clearTimeout(blurTimer);
        blurTimer = null;
      }
      if (isEditableTextElement(e.target)) {
        evaluateKeyboardState();
      }
    };

    const handleFocusOut = () => {
      if (blurTimer) window.clearTimeout(blurTimer);
      blurTimer = window.setTimeout(() => {
        blurTimer = null;
        evaluateKeyboardState();
      }, 120);
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.addEventListener('resize', evaluateKeyboardState);
    window.visualViewport?.addEventListener('resize', evaluateKeyboardState);

    return () => {
      if (blurTimer) window.clearTimeout(blurTimer);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      window.removeEventListener('resize', evaluateKeyboardState);
      window.visualViewport?.removeEventListener('resize', evaluateKeyboardState);
    };
  }, []);

  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [progressRecords, setProgressRecords] = useState<ProgressRecord[]>([]);
  const [writingSubmissions, setWritingSubmissions] = useState<
    WritingSubmission[]
  >([]);
  const [gameSessions, setGameSessions] = useState<GameSession[]>([]);
  const [speakingSessions, setSpeakingSessions] = useState<SpeakingSession[]>([]);
  const [vocabWords, setVocabWords] = useState<VocabWord[]>([]);
  const [leaderboardEntries, setLeaderboardEntries] = useState<
    LeaderboardEntry[]
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setRoute(getCurrentRoute());
    return subscribeLocationChanges(() => {
      setRoute(getCurrentRoute());
      setMobileMenuOpen(false);
    });
  }, []);

  const selectTab = (tab: StudentTab) => {
    if (tab === 'virtual-room') {
      unlockSpeechAndAudio();
      getAudioController().unlock();
    }
    setMobileMenuOpen(false);
    navigateTo(buildStudentTabPath(tab));
  };

  const openLesson = (material: LearningMaterial) => {
    setMobileMenuOpen(false);
    navigateTo(buildStudentLessonPath(material.id));
  };

  const openArena = () => {
    setMobileMenuOpen(false);
    navigateTo(buildStudentArenaPath());
  };

  const [listeningCefrFilter, setListeningCefrFilter] = useState<
    'all' | CefrLevel
  >('all');
  const [listeningTopicFilter, setListeningTopicFilter] =
    useState<string>('All Scenarios');
  const [listeningSearch, setListeningSearch] = useState('');
  const deferredListeningSearch = useDeferredValue(listeningSearch);
  const [readingCefrFilter, setReadingCefrFilter] = useState<'all' | CefrLevel>(
    'all'
  );
  const [readingTopicFilter, setReadingTopicFilter] = useState<
    'all' | ReadingTopic
  >('all');
  const [readingSearch, setReadingSearch] = useState('');
  const deferredReadingSearch = useDeferredValue(readingSearch);
  const [readingPage, setReadingPage] = useState(1);
  const [libraryReadings, setLibraryReadings] = useState<LearningMaterial[]>([]);
  const [readingLibraryLoaded, setReadingLibraryLoaded] = useState(false);
  const [libraryListening, setLibraryListening] = useState<LearningMaterial[]>([]);
  const [librarySkills, setLibrarySkills] = useState<LearningMaterial[]>([]);
  const [supplementalLibrariesLoaded, setSupplementalLibrariesLoaded] =
    useState(false);
  const [generatedReadings, setGeneratedReadings] = useState<LearningMaterial[]>(
    () => {
      try {
        const raw = localStorage.getItem(`fluentra_ai_readings_${student.uid}`);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as LearningMaterial[]) : [];
      } catch {
        return [];
      }
    }
  );
  const [generatingReading, setGeneratingReading] = useState(false);
  const [readingNotice, setReadingNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [skillsCatFilter, setSkillsCatFilter] = useState<
    'all' | MaterialCategory
  >('all');
  const [nameDraft, setNameDraft] = useState(student.displayName);
  const [nameSaving, setNameSaving] = useState(false);
  const [nameNotice, setNameNotice] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`fluentra_ai_readings_${student.uid}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        setGeneratedReadings(
          Array.isArray(parsed) ? (parsed as LearningMaterial[]) : []
        );
      } else {
        setGeneratedReadings([]);
      }
    } catch {
      setGeneratedReadings([]);
    }
  }, [student.uid]);

  useEffect(() => {
    try {
      localStorage.setItem(
        `fluentra_ai_readings_${student.uid}`,
        JSON.stringify(generatedReadings.slice(0, 30))
      );
    } catch {
      // ignore storage quota errors
    }
  }, [generatedReadings, student.uid]);

  useEffect(() => {
    setReadingPage(1);
  }, [readingCefrFilter, readingTopicFilter, readingSearch]);

  useEffect(() => {
    setNameDraft(student.displayName);
  }, [student.displayName]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleSaveDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (trimmed.length < 2) {
      setNameError('Display name must be at least 2 characters.');
      return;
    }
    setNameSaving(true);
    setNameError(null);
    setNameNotice(null);
    try {
      await updateUserDisplayName(student.uid, trimmed);
      setNameNotice('Updated your display name across your Fluentra workspace.');
    } catch (err) {
      setNameError(
        err instanceof Error ? err.message : 'Unable to update your name right now.'
      );
    } finally {
      setNameSaving(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    const u1 = subscribePublishedMaterials(student.uid, false, false, (data) => {
      setMaterials(data);
      setLoading(false);
    });
    const u2 = subscribeStudentAssignments(student.uid, setAssignments);
    const u3 = subscribeStudentProgress(student.uid, setProgressRecords);
    const u4 = subscribeStudentWritingSubmissions(
      student.uid,
      setWritingSubmissions
    );
    const u5 = subscribeStudentGameSessions(student.uid, setGameSessions);
    const u6 = subscribeStudentSpeakingSessions(
      student.uid,
      setSpeakingSessions
    );
    const u7 = subscribeStudentVocabWords(student.uid, setVocabWords);

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
      u7();
    };
  }, [student.uid]);

  useEffect(() => {
    if (activeTab !== 'gamification') return;
    return subscribeLeaderboard(setLeaderboardEntries);
  }, [activeTab]);

  useEffect(() => {
    if (readingLibraryLoaded) return;
    let cancelled = false;
    const loadReadingLibrary = () => {
      void import('../data/readingLibrary').then(({ ALL_READING_MATERIALS }) => {
        if (cancelled) return;
        setLibraryReadings(
          ALL_READING_MATERIALS.map((seed) => ({
            ...seed,
            teacherId: 'system-curriculum',
            teacherName: 'Fluentra Curriculum',
          }))
        );
        setReadingLibraryLoaded(true);
      });
    };
    if (activeTab === 'reading' || Boolean(activeLessonId)) {
      loadReadingLibrary();
      return () => {
        cancelled = true;
      };
    }
    const timer = window.setTimeout(loadReadingLibrary, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeLessonId, activeTab, readingLibraryLoaded]);

  useEffect(() => {
    if (supplementalLibrariesLoaded) return;
    let cancelled = false;
    const loadSupplemental = () => {
      void Promise.all([
        import('../data/listeningLibrary'),
        import('../data/skillsLibrary'),
      ]).then(([{ EXPANDED_LISTENING_MATERIALS }, { EXPANDED_SKILLS_MATERIALS }]) => {
        if (cancelled) return;
        setLibraryListening(
          EXPANDED_LISTENING_MATERIALS.map((seed) => ({
            ...seed,
            teacherId: 'system-curriculum',
            teacherName: 'Fluentra Curriculum',
          }))
        );
        setLibrarySkills(
          EXPANDED_SKILLS_MATERIALS.map((seed) => ({
            ...seed,
            teacherId: 'system-curriculum',
            teacherName: 'Fluentra Curriculum',
          }))
        );
        setSupplementalLibrariesLoaded(true);
      });
    };
    if (
      activeTab === 'listening' ||
      activeTab === 'skills' ||
      activeTab === 'overview' ||
      Boolean(activeLessonId)
    ) {
      loadSupplemental();
      return () => {
        cancelled = true;
      };
    }
    const timer = window.setTimeout(loadSupplemental, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeLessonId, activeTab, supplementalLibrariesLoaded]);

  const activityDates = useMemo(
    () =>
      collectStudentActivityDates({
        progressRecords,
        speakingSessions,
        writingSubmissions,
        gameSessions,
      }),
    [gameSessions, progressRecords, speakingSessions, writingSubmissions]
  );

  const lastStreakCheckRef = useRef('');
  useEffect(() => {
    if (loading) return;
    const todayKey = toLocalDateKey(new Date());
    const sig = `${student.uid}:${todayKey}:${student.lastActiveDate || ''}:${student.streakDays}:${activityDates.length}`;
    if (lastStreakCheckRef.current === sig) return;
    lastStreakCheckRef.current = sig;
    if (student.lastActiveDate === todayKey && activityDates.length === 0) return;
    void syncStudentDailyStreak(student, activityDates).catch(() => {
      lastStreakCheckRef.current = '';
    });
  }, [activityDates, loading, student]);

  const gamificationSummary = useMemo(() => {
    const rank = getXpRankInfo(student.xp);
    const badges = computeBadges({
      student,
      progressRecords,
      speakingSessions,
      writingSubmissions,
      gameSessions,
    });
    const weekly = computeWeeklyChallenges({
      student,
      progressRecords,
      speakingSessions,
      writingSubmissions,
      gameSessions,
    });
    const unlockedCount = badges.filter((b) => b.unlocked).length;
    const completedChallenges = weekly.challenges.filter(
      (c) => c.isCompleted
    ).length;
    const claimableChallenges = weekly.challenges.filter(
      (c) => c.isCompleted && !c.isClaimed
    ).length;

    return {
      rank,
      unlockedCount,
      totalBadges: badges.length,
      completedChallenges,
      claimableChallenges,
      totalChallenges: weekly.challenges.length,
      bestStreak: Math.max(student.streakDays || 0, student.longestStreak || 0),
    };
  }, [
    gameSessions,
    progressRecords,
    speakingSessions,
    student,
    writingSubmissions,
  ]);

  const progressByMaterial = useMemo(() => {
    const map = new Map<string, ProgressRecord>();
    for (const p of progressRecords) {
      map.set(p.materialId, p);
    }
    return map;
  }, [progressRecords]);

  const assignmentByMaterial = useMemo(() => {
    const map = new Map<string, Assignment>();
    for (const a of assignments) {
      map.set(a.materialId, a);
    }
    return map;
  }, [assignments]);

  const allListeningCatalog = useMemo(() => {
    const map = new Map<string, LearningMaterial>();
    for (const seed of libraryListening) {
      map.set(seed.id, seed);
    }
    for (const m of materials) {
      if (m.category === 'listening') {
        map.set(m.id, m);
      }
    }
    const list = Array.from(map.values());
    const levelOrder: Record<CefrLevel, number> = {
      A1: 1,
      A2: 2,
      B1: 3,
      B2: 4,
      C1: 5,
      C2: 6,
    };
    list.sort((a, b) => {
      const lvlDiff = (levelOrder[a.cefrLevel] || 9) - (levelOrder[b.cefrLevel] || 9);
      if (lvlDiff !== 0) return lvlDiff;
      return a.id.localeCompare(b.id);
    });
    return list;
  }, [libraryListening, materials]);

  const listeningMaterials = useMemo(() => {
    const q = deferredListeningSearch.trim().toLowerCase();
    return allListeningCatalog.filter((m) => {
      if (listeningCefrFilter !== 'all' && m.cefrLevel !== listeningCefrFilter)
        return false;
      if (
        listeningTopicFilter !== 'All Scenarios' &&
        (m.topic || 'Everyday Life') !== listeningTopicFilter
      ) {
        return false;
      }
      if (q) {
        return (
          m.title.toLowerCase().includes(q) ||
          m.summary.toLowerCase().includes(q) ||
          (m.topic || '').toLowerCase().includes(q) ||
          m.cefrLevel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    allListeningCatalog,
    deferredListeningSearch,
    listeningCefrFilter,
    listeningTopicFilter,
  ]);

  const allReadingCatalog = useMemo(() => {
    const map = new Map<string, LearningMaterial>();
    for (const seed of libraryReadings) {
      map.set(seed.id, seed);
    }
    for (const m of materials) {
      if (m.category === 'reading') {
        map.set(m.id, m);
      }
    }
    for (const gen of generatedReadings) {
      if (gen.category === 'reading') {
        map.set(gen.id, gen);
      }
    }
    const list = Array.from(map.values());
    const levelOrder: Record<CefrLevel, number> = {
      A1: 1,
      A2: 2,
      B1: 3,
      B2: 4,
      C1: 5,
      C2: 6,
    };
    list.sort((a, b) => {
      const aAi = a.id.startsWith('ai-reading-') ? 0 : 1;
      const bAi = b.id.startsWith('ai-reading-') ? 0 : 1;
      if (aAi !== bAi) return aAi - bAi;
      const lvlDiff = (levelOrder[a.cefrLevel] || 9) - (levelOrder[b.cefrLevel] || 9);
      if (lvlDiff !== 0) return lvlDiff;
      return a.id.localeCompare(b.id);
    });
    return list;
  }, [generatedReadings, libraryReadings, materials]);

  const readingLevelCounts = useMemo(() => {
    const counts: Record<CefrLevel, number> = {
      A1: 0,
      A2: 0,
      B1: 0,
      B2: 0,
      C1: 0,
      C2: 0,
    };
    for (const m of allReadingCatalog) {
      if (m.cefrLevel in counts) {
        counts[m.cefrLevel]++;
      }
    }
    return counts;
  }, [allReadingCatalog]);

  const readingLevelDoneCounts = useMemo(() => {
    const done: Record<CefrLevel, number> = {
      A1: 0,
      A2: 0,
      B1: 0,
      B2: 0,
      C1: 0,
      C2: 0,
    };
    for (const m of allReadingCatalog) {
      if (
        m.cefrLevel in done &&
        progressByMaterial.get(m.id)?.status === 'completed'
      ) {
        done[m.cefrLevel]++;
      }
    }
    return done;
  }, [allReadingCatalog, progressByMaterial]);

  const continueReadingMaterial = useMemo(() => {
    const unreadSameLevel = allReadingCatalog.find(
      (m) =>
        m.cefrLevel === student.cefrLevel &&
        progressByMaterial.get(m.id)?.status !== 'completed'
    );
    if (unreadSameLevel) return unreadSameLevel;
    return (
      allReadingCatalog.find(
        (m) => progressByMaterial.get(m.id)?.status !== 'completed'
      ) ||
      allReadingCatalog[0] ||
      null
    );
  }, [allReadingCatalog, progressByMaterial, student.cefrLevel]);

  const readingMaterials = useMemo(() => {
    const q = deferredReadingSearch.trim().toLowerCase();
    return allReadingCatalog.filter((m) => {
      if (readingCefrFilter !== 'all' && m.cefrLevel !== readingCefrFilter)
        return false;
      if (readingTopicFilter !== 'all' && m.topic !== readingTopicFilter)
        return false;
      if (q) {
        return (
          m.title.toLowerCase().includes(q) ||
          m.summary.toLowerCase().includes(q) ||
          (m.topic || '').toLowerCase().includes(q) ||
          m.cefrLevel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allReadingCatalog, deferredReadingSearch, readingCefrFilter, readingTopicFilter]);

  const totalReadingPages = Math.max(
    1,
    Math.ceil(readingMaterials.length / READINGS_PER_PAGE)
  );
  const safeReadingPage = Math.min(readingPage, totalReadingPages);
  const paginatedReadings = useMemo(() => {
    const start = (safeReadingPage - 1) * READINGS_PER_PAGE;
    return readingMaterials.slice(start, start + READINGS_PER_PAGE);
  }, [readingMaterials, safeReadingPage]);
  const readingPageItems = useMemo(
    () => getWindowedPageNumbers(safeReadingPage, totalReadingPages),
    [safeReadingPage, totalReadingPages]
  );

  const handlePickRandomLibraryReading = () => {
    setReadingNotice(null);
    const pool =
      readingMaterials.length > 0 ? readingMaterials : allReadingCatalog;
    if (pool.length === 0) return;
    const unread = pool.filter(
      (m) => progressByMaterial.get(m.id)?.status !== 'completed'
    );
    const candidates = unread.length > 0 ? unread : pool;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    openLesson(picked);
  };

  const handleGenerateRandomReading = async () => {
    setGeneratingReading(true);
    const targetLevel: CefrLevel =
      readingCefrFilter === 'all' ? student.cefrLevel : readingCefrFilter;
    const targetTopic =
      readingTopicFilter === 'all' ? undefined : readingTopicFilter;
    setReadingNotice(
      `Crafting a fresh CEFR ${targetLevel}${targetTopic ? ` (${targetTopic})` : ''} reading passage & comprehension exercises...`
    );

    try {
      const excludeTitles = allReadingCatalog
        .filter((m) => m.cefrLevel === targetLevel)
        .slice(0, 15)
        .map((m) => m.title);

      let guardTimer: ReturnType<typeof setTimeout> | undefined;
      const timeoutGuard = new Promise<never>((_, reject) => {
        guardTimer = setTimeout(
          () => reject(new Error('AI generation took longer than expected.')),
          14000
        );
      });

      const { material } = await Promise.race([
        generateRandomReadingPassage({
          cefrLevel: targetLevel,
          topic: targetTopic,
          excludeTitles,
        }),
        timeoutGuard,
      ]).finally(() => {
        if (guardTimer) clearTimeout(guardTimer);
      });

      setGeneratedReadings((prev) => [material, ...prev].slice(0, 30));
      setReadingNotice(
        `Generated new ${material.cefrLevel} reading passage: "${material.title}"`
      );
      openLesson(material);
    } catch (err) {
      const reason =
        err instanceof Error && err.message
          ? err.message
          : 'AI reading generation is temporarily unavailable.';
      console.warn('AI reading passage generation failed:', err);
      const pool = allReadingCatalog.filter((m) => {
        if (m.cefrLevel !== targetLevel) return false;
        if (targetTopic && m.topic !== targetTopic) return false;
        return true;
      });
      const fallbackPool = pool.length > 0 ? pool : allReadingCatalog;
      if (fallbackPool.length > 0) {
        const unread = fallbackPool.filter(
          (m) => progressByMaterial.get(m.id)?.status !== 'completed'
        );
        const candidates = unread.length > 0 ? unread : fallbackPool;
        const picked =
          candidates[Math.floor(Math.random() * candidates.length)];
        setReadingNotice(
          `${reason} Opened "${picked.title}" (${picked.cefrLevel}) from your reading library instead.`
        );
        openLesson(picked);
      } else {
        setReadingNotice(reason);
      }
    } finally {
      setGeneratingReading(false);
    }
  };

  const writingMaterials = useMemo(
    () => materials.filter((m) => m.category === 'writing'),
    [materials]
  );

  const allSkillsCatalog = useMemo(() => {
    const map = new Map<string, LearningMaterial>();
    for (const seed of librarySkills) {
      map.set(seed.id, seed);
    }
    for (const m of materials) {
      if (
        m.category !== 'listening' &&
        m.category !== 'reading' &&
        m.category !== 'writing'
      ) {
        map.set(m.id, m);
      }
    }
    return Array.from(map.values());
  }, [librarySkills, materials]);

  const coreSkillsMaterials = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return allSkillsCatalog.filter((m) => {
      if (
        skillsCatFilter !== 'all' &&
        m.category !== skillsCatFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        (m.topic || '').toLowerCase().includes(q) ||
        m.cefrLevel.toLowerCase().includes(q)
      );
    });
  }, [allSkillsCatalog, deferredSearchQuery, skillsCatFilter]);

  const listeningStats = useMemo(() => {
    const completed = progressRecords.filter(
      (p) => p.category === 'listening' && p.status === 'completed'
    );
    const totalPct = completed.reduce(
      (acc, p) => acc + (p.maxScore > 0 ? (p.score / p.maxScore) * 100 : 0),
      0
    );
    return {
      completedCount: completed.length,
      totalAvailable: allListeningCatalog.length,
      avgScore:
        completed.length > 0 ? Math.round(totalPct / completed.length) : null,
      completedLevels: new Set(completed.map((c) => c.cefrLevel)),
    };
  }, [allListeningCatalog.length, progressRecords]);

  const readingStats = useMemo(() => {
    const completed = progressRecords.filter(
      (p) => p.category === 'reading' && p.status === 'completed'
    );
    const totalPct = completed.reduce(
      (acc, p) => acc + (p.maxScore > 0 ? (p.score / p.maxScore) * 100 : 0),
      0
    );
    return {
      completedCount: completed.length,
      totalAvailable: readingLibraryLoaded
        ? allReadingCatalog.length
        : Math.max(180, allReadingCatalog.length),
      avgScore:
        completed.length > 0 ? Math.round(totalPct / completed.length) : null,
      completedLevels: new Set(completed.map((c) => c.cefrLevel)),
    };
  }, [allReadingCatalog.length, progressRecords, readingLibraryLoaded]);

  const speakingStats = useMemo(() => {
    const completed = speakingSessions.filter(
      (s) => !s.status || s.status === 'completed'
    );
    if (completed.length === 0) {
      return { count: 0, avgScore: null as number | null };
    }
    const avg = Math.round(
      completed.reduce((acc, s) => acc + s.overallScore, 0) / completed.length
    );
    return { count: completed.length, avgScore: avg };
  }, [speakingSessions]);

  const writingStats = useMemo(() => {
    const totalPrompts = writingMaterials.length;
    const uniqueCompletedPrompts = new Set(
      writingSubmissions.map((w) => w.materialId)
    ).size;
    const scoredSubmissions = writingSubmissions
      .map((w) =>
        w.status === 'reviewed'
          ? w.score
          : typeof w.aiScore === 'number'
            ? w.aiScore
            : null
      )
      .filter((s): s is number => s !== null);
    const avgScore =
      scoredSubmissions.length > 0
        ? Math.round(
            scoredSubmissions.reduce((acc, s) => acc + s, 0) /
              scoredSubmissions.length
          )
        : null;
    return {
      submittedCount: writingSubmissions.length,
      completedPrompts: uniqueCompletedPrompts,
      totalAvailable: totalPrompts,
      avgScore,
    };
  }, [writingMaterials.length, writingSubmissions]);

  const skillProgress = useMemo(() => {
    const calcPct = (done: number, total: number, avg: number | null) => {
      if (total > 0) {
        return Math.min(100, Math.round((done / total) * 100));
      }
      return avg !== null ? Math.min(100, avg) : 0;
    };

    const listeningPct = calcPct(
      listeningStats.completedCount,
      listeningStats.totalAvailable,
      listeningStats.avgScore
    );
    const readingPct = calcPct(
      readingStats.completedCount,
      readingStats.totalAvailable,
      readingStats.avgScore
    );
    const writingPct = calcPct(
      writingStats.completedPrompts,
      writingStats.totalAvailable,
      writingStats.avgScore
    );
    // Speaking doesn't have a fixed ceiling of materials; measure against a 6-session fluency milestone or avg score
    const speakingPct =
      speakingStats.count === 0
        ? 0
        : Math.min(
            100,
            Math.round(
              Math.min(1, speakingStats.count / 6) * 60 +
                ((speakingStats.avgScore ?? 70) / 100) * 40
            )
          );

    const overallPct = Math.round(
      (listeningPct + speakingPct + writingPct + readingPct) / 4
    );

    return {
      overallPct,
      tracks: [
        {
          id: 'listening' as const,
          label: 'Listening Progress',
          pct: listeningPct,
          detail: `${listeningStats.completedCount}/${listeningStats.totalAvailable} lessons`,
          avg: listeningStats.avgScore,
          colorClass: 'bg-[#1D4ED8]',
        },
        {
          id: 'speaking' as const,
          label: 'Speaking Progress',
          pct: speakingPct,
          detail: `${speakingStats.count} sessions`,
          avg: speakingStats.avgScore,
          colorClass: 'bg-[#059669]',
        },
        {
          id: 'writing' as const,
          label: 'Writing Progress',
          pct: writingPct,
          detail: `${writingStats.completedPrompts}/${writingStats.totalAvailable} prompts`,
          avg: writingStats.avgScore,
          colorClass: 'bg-[#D97706]',
        },
        {
          id: 'reading' as const,
          label: 'Reading Progress',
          pct: readingPct,
          detail: `${readingStats.completedCount}/${readingStats.totalAvailable} passages`,
          avg: readingStats.avgScore,
          colorClass: 'bg-slate-800',
        },
      ],
    };
  }, [listeningStats, readingStats, speakingStats, writingStats]);

  const avgQuizScore = useMemo(() => {
    const completed = progressRecords.filter(
      (p) => p.status === 'completed' && p.maxScore > 0
    );
    if (completed.length === 0) return null;
    const totalPct = completed.reduce(
      (sum, p) => sum + (p.score / p.maxScore) * 100,
      0
    );
    return Math.round(totalPct / completed.length);
  }, [progressRecords]);

  const pendingAssignments = useMemo(
    () => assignments.filter((a) => a.status !== 'completed'),
    [assignments]
  );

  const weeklyStats = useMemo(() => {
    const days = getLast7Days();
    const countsByDay = new Map<string, { activities: number; xp: number }>();
    for (const d of days) {
      countsByDay.set(d.key, { activities: 0, xp: 0 });
    }

    const addEvent = (rawDate: unknown, xp: number) => {
      const dt = toJsDate(rawDate);
      if (!dt) return;
      const key = toLocalDateKey(dt);
      const bucket = countsByDay.get(key);
      if (bucket) {
        bucket.activities += 1;
        bucket.xp += Math.max(0, xp);
      }
    };

    for (const p of progressRecords) {
      addEvent(p.updatedAt || p.createdAt, p.xpEarned || 0);
    }
    for (const s of speakingSessions) {
      addEvent(s.createdAt, s.xpEarned || 0);
    }
    for (const w of writingSubmissions) {
      addEvent(w.createdAt, 50);
    }
    for (const g of gameSessions) {
      addEvent(g.createdAt, g.xpEarned || 0);
    }

    const dailySeries = days.map((d) => {
      const stat = countsByDay.get(d.key) || { activities: 0, xp: 0 };
      return {
        ...d,
        activities: stat.activities,
        xp: stat.xp,
      };
    });

    const totalActivities = dailySeries.reduce((sum, d) => sum + d.activities, 0);
    const totalXp = dailySeries.reduce((sum, d) => sum + d.xp, 0);
    const activeDays = dailySeries.filter((d) => d.activities > 0).length;
    const maxActivities = Math.max(
      1,
      ...dailySeries.map((d) => d.activities)
    );

    return {
      dailySeries,
      totalActivities,
      totalXp,
      activeDays,
      maxActivities,
    };
  }, [gameSessions, progressRecords, speakingSessions, writingSubmissions]);

  const recentActivities = useMemo(() => {
    type ActivityItem = {
      id: string;
      kind: 'listening' | 'reading' | 'speaking' | 'writing' | 'lesson' | 'game';
      title: string;
      meta: string;
      xpLabel: string;
      date: Date | null;
      sortMs: number;
    };

    const items: ActivityItem[] = [];

    for (const p of progressRecords) {
      const dt = toJsDate(p.updatedAt || p.createdAt);
      const kind =
        p.category === 'listening'
          ? 'listening'
          : p.category === 'reading'
            ? 'reading'
            : 'lesson';
      items.push({
        id: `prog_${p.id}`,
        kind,
        title: p.materialTitle,
        meta: `${p.category} · CEFR ${p.cefrLevel} · Score ${p.score}/${p.maxScore}`,
        xpLabel: `+${p.xpEarned} XP`,
        date: dt,
        sortMs: dt ? dt.getTime() : 0,
      });
    }

    for (const s of speakingSessions) {
      const dt = toJsDate(s.endedAt || s.createdAt);
      const statusLabel = s.status && s.status !== 'completed' ? ` · ${s.status}` : '';
      items.push({
        id: `spk_${s.id}`,
        kind: 'speaking',
        title: s.scenarioTitle,
        meta: `Speaking · CEFR ${s.cefrLevel} · Fluency ${s.overallScore}/100${statusLabel}`,
        xpLabel: s.xpEarned > 0 ? `+${s.xpEarned} XP` : '0 XP',
        date: dt,
        sortMs: dt ? dt.getTime() : 0,
      });
    }

    for (const w of writingSubmissions) {
      const dt = toJsDate(w.updatedAt || w.createdAt);
      items.push({
        id: `wrt_${w.id}`,
        kind: 'writing',
        title: w.materialTitle,
        meta:
          w.status === 'reviewed'
            ? `Writing · Reviewed ${w.score}/100`
            : `Writing · ${w.wordCount} words submitted`,
        xpLabel: '+50 XP',
        date: dt,
        sortMs: dt ? dt.getTime() : 0,
      });
    }

    for (const g of gameSessions) {
      const dt = toJsDate(g.createdAt);
      items.push({
        id: `game_${g.id}`,
        kind: 'game',
        title: `Lexicon Arena (${g.mode})`,
        meta: `${g.wordsSolved} words · ${g.accuracy}% accuracy`,
        xpLabel: `+${g.xpEarned} XP`,
        date: dt,
        sortMs: dt ? dt.getTime() : 0,
      });
    }

    items.sort((a, b) => b.sortMs - a.sortMs);
    return items.slice(0, 6);
  }, [gameSessions, progressRecords, speakingSessions, writingSubmissions]);

  const recommendedMaterials = useMemo(() => {
    const completedMaterialIds = new Set<string>([
      ...progressRecords
        .filter((p) => p.status === 'completed')
        .map((p) => p.materialId),
      ...writingSubmissions.map((w) => w.materialId),
    ]);

    const pendingMaterialIds = new Set(
      pendingAssignments.map((a) => a.materialId)
    );

    const levelIdx = CEFR_LEVELS.indexOf(student.cefrLevel);

    const scoreCandidate = (m: LearningMaterial): number => {
      let score = 0;
      if (pendingMaterialIds.has(m.id)) score += 100;
      const mLevelIdx = CEFR_LEVELS.indexOf(m.cefrLevel);
      const levelDiff = Math.abs(mLevelIdx - levelIdx);
      if (levelDiff === 0) score += 50;
      else if (levelDiff === 1) score += 25;

      // Boost underrepresented skill tracks
      if (m.category === 'listening' && listeningStats.completedCount === 0)
        score += 20;
      if (m.category === 'reading' && readingStats.completedCount === 0)
        score += 20;
      if (m.category === 'writing' && writingStats.submittedCount === 0)
        score += 18;
      return score;
    };

    return materials
      .filter((m) => !completedMaterialIds.has(m.id))
      .sort((a, b) => scoreCandidate(b) - scoreCandidate(a))
      .slice(0, 4);
  }, [
    listeningStats.completedCount,
    materials,
    pendingAssignments,
    progressRecords,
    readingStats.completedCount,
    student.cefrLevel,
    writingStats.submittedCount,
    writingSubmissions,
  ]);

  const activeMaterial = useMemo(() => {
    if (!activeLessonId) return null;
    return (
      materials.find((m) => m.id === activeLessonId) ||
      libraryReadings.find((m) => m.id === activeLessonId) ||
      libraryListening.find((m) => m.id === activeLessonId) ||
      librarySkills.find((m) => m.id === activeLessonId) ||
      generatedReadings.find((m) => m.id === activeLessonId) ||
      null
    );
  }, [
    activeLessonId,
    generatedReadings,
    libraryListening,
    libraryReadings,
    librarySkills,
    materials,
  ]);

  const getLessonFallbackPath = (material: LearningMaterial | null): string => {
    if (!material) return '/dashboard';
    if (material.category === 'listening') return '/dashboard/listening';
    if (material.category === 'reading') return '/dashboard/reading';
    if (material.category === 'writing') return '/dashboard/writing';
    return '/dashboard/skills';
  };

  const openMaterialById = (materialId: string) => {
    navigateTo(buildStudentLessonPath(materialId));
  };

  if (playingGame) {
    return (
      <Suspense fallback={<StudioFallback label="Opening Lexicon Arena..." />}>
        <LexiconArenaGame
          student={student}
          onExit={() => goBackSafely('/dashboard')}
        />
      </Suspense>
    );
  }

  const navItems: { id: StudentTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'listening',
      label: 'A. Listening Practice',
      icon: <Headphones className="w-4 h-4" />,
    },
    {
      id: 'speaking',
      label: 'Asset Live Coach',
      icon: <Mic className="w-4 h-4" />,
    },
    {
      id: 'writing',
      label: 'C. Writing Practice',
      icon: <PenTool className="w-4 h-4" />,
    },
    {
      id: 'reading',
      label: 'D. Reading Practice',
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      id: 'skills',
      label: 'Grammar & Vocab',
      icon: <Sparkles className="w-4 h-4" />,
    },
    {
      id: 'vocabulary',
      label: 'Vocabulary Builder',
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      id: 'virtual-room',
      label: 'Virtual Room',
      icon: <Box className="w-4 h-4" />,
    },
    {
      id: 'assignments',
      label: 'Assignments',
      icon: <ClipboardList className="w-4 h-4" />,
    },
    {
      id: 'gamification',
      label: 'Streaks & Rewards',
      icon: <Trophy className="w-4 h-4" />,
    },
    {
      id: 'progress',
      label: 'My Progress',
      icon: <TrendingUp className="w-4 h-4" />,
    },
  ];

  const currentNavLabel =
    navItems.find((n) => n.id === activeTab)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-black text-[#0F172A] dark:text-neutral-100 flex">
      <a
        href="#student-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#1D4ED8] focus:text-white focus:text-xs"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white dark:bg-[#0A0A0A] border-r border-slate-200 dark:border-neutral-800 shrink-0">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-neutral-800">
          <FluentraLogo size="sm" />
        </div>

        <nav aria-label="Student workspace navigation" className="flex-1 p-4 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              aria-current={activeTab === item.id && !activeLessonId ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === item.id && !activeLessonId
                  ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-sky-400'
                  : 'text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-900 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}

          <div className="pt-4 mt-4 border-t border-slate-200 dark:border-neutral-800">
            <button
              type="button"
              onClick={openArena}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4 text-amber-300" />
              <span>Lexicon Arena</span>
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-neutral-800 space-y-2.5">
          <div className="px-2">
            <p className="text-sm text-slate-900 dark:text-white truncate">
              {student.displayName}
            </p>
            <p className="text-xs text-slate-500 dark:text-neutral-400 truncate">
              {student.email}
            </p>
          </div>
          <PWAInstallButton variant="full" className="w-full justify-center" />
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[40px] text-xs text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-neutral-900 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Student navigation menu"
          className="fixed inset-0 z-40 lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0A0A0A] h-full flex flex-col border-r border-slate-200 dark:border-neutral-800 z-10 pt-[env(safe-area-inset-top)]">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-neutral-800 flex items-center justify-between">
              <FluentraLogo size="sm" />
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Mobile student navigation" className="flex-1 p-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  aria-current={activeTab === item.id && !activeLessonId ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] text-sm rounded-lg whitespace-nowrap cursor-pointer ${
                    activeTab === item.id && !activeLessonId
                      ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-sky-400'
                      : 'text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={openArena}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] mt-3 text-sm rounded-lg bg-slate-900 text-white whitespace-nowrap cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4 text-amber-300" />
                <span>Lexicon Arena</span>
              </button>
            </nav>
            <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-neutral-800 space-y-2">
              <PWAInstallButton variant="full" className="w-full justify-center" />
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="w-full flex items-center gap-2 px-3 py-2.5 min-h-[44px] text-xs text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-900 rounded-lg cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white dark:bg-[#0A0A0A] border-b border-slate-200 dark:border-neutral-800 px-3 sm:px-6 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-1.5 flex items-center justify-center text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 dark:text-neutral-400 truncate">
              <span className="hidden sm:inline">Student</span>
              <span className="hidden sm:inline mx-2">/</span>
              <span className="text-slate-900 dark:text-white">
                {activeMaterial ? activeMaterial.title : currentNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <ThemeSwitcher compactOnMobile />
            <span className="hidden md:inline text-xs text-slate-600 dark:text-neutral-300 tabular-nums">
              {student.streakDays || 1}d streak · CEFR {student.cefrLevel} ·{' '}
              {student.xp} XP
            </span>
            <button
              type="button"
              onClick={openArena}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[40px] text-xs bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Play Lexicon Arena</span>
              <span className="sm:hidden">Arena</span>
            </button>
          </div>
        </header>

        <main
          id="student-main-content"
          className={`flex-1 overflow-y-auto ${
            mobileKeyboardOpen
              ? 'pb-4 lg:pb-8'
              : 'pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-8'
          }`}
        >
          {activeLessonId && !activeMaterial ? (
            <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8">
              {loading || !readingLibraryLoaded || !supplementalLibrariesLoaded ? (
                <StudioFallback label="Loading lesson details..." />
              ) : (
                <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-8 text-center space-y-4">
                  <p className="text-base font-semibold text-slate-900 dark:text-white">
                    This lesson could not be found or was archived.
                  </p>
                  <button
                    type="button"
                    onClick={() => goBackSafely('/dashboard')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] cursor-pointer"
                  >
                    Return to Dashboard
                  </button>
                </div>
              )}
            </div>
          ) : activeMaterial ? (
            <Suspense
              fallback={
                <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8">
                  <StudioFallback label="Opening lesson workspace..." />
                </div>
              }
            >
              <LessonPlayer
                student={student}
                material={activeMaterial}
                existingProgress={progressByMaterial.get(activeMaterial.id)}
                matchingAssignment={assignmentByMaterial.get(activeMaterial.id)}
                writingSubmissions={writingSubmissions.filter(
                  (w) => w.materialId === activeMaterial.id
                )}
                onClose={() => goBackSafely(getLessonFallbackPath(activeMaterial))}
              />
            </Suspense>
          ) : (
            <div
              className={
                activeTab === 'virtual-room'
                  ? 'max-w-[1440px] mx-auto px-3 sm:px-6 py-3 sm:py-5'
                  : 'max-w-[1160px] mx-auto px-3.5 sm:px-6 py-4 sm:py-8 space-y-5 sm:space-y-8'
              }
            >
              {/* OVERVIEW WITH PERSONALIZED ANALYTICS, CHARTS & FOUR SKILL SECTIONS */}
              {activeTab === 'overview' && (
                <>
                  <section className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6 shadow-xs">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-2 h-2 rounded-full bg-[#1D4ED8]" />
                        <p className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 tracking-wide uppercase">
                          Private Student Dashboard · CEFR Level {student.cefrLevel}
                        </p>
                      </div>
                      <h1 className="font-display text-xl sm:text-2xl lg:text-3xl font-semibold text-slate-900 dark:text-white">
                        Welcome back, {student.displayName}
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 mt-1 max-w-2xl leading-relaxed">
                        All lessons, skill progress, weekly activity, and
                        teacher feedback below belong exclusively to your account.
                      </p>
                    </div>

                    <div className="shrink-0 bg-slate-50 dark:bg-neutral-900/60 border border-slate-200 dark:border-neutral-800 rounded-xl px-4 py-3 sm:px-5 sm:py-4 flex items-center justify-between sm:justify-start gap-4">
                      <RadialProgressRing
                        value={skillProgress.overallPct}
                        size={68}
                        strokeWidth={6}
                        accentColor="#1D4ED8"
                        label="Overall Mastery"
                        sublabel={`CEFR ${student.cefrLevel} · ${student.xp} XP`}
                      />
                    </div>
                  </section>

                  {/* Metrics Grid */}
                  <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                    <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-3.5 sm:p-5 active:scale-[0.98] transition-transform shadow-xs">
                      <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-neutral-400">
                        Current English Level
                      </p>
                      <p className="font-mono text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                        CEFR {student.cefrLevel}
                      </p>
                    </div>
                    <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-3.5 sm:p-5 active:scale-[0.98] transition-transform shadow-xs">
                      <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-neutral-400">
                        Completed Lessons
                      </p>
                      <p className="font-mono text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                        {student.lessonsCompleted}
                      </p>
                    </div>
                    <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-3.5 sm:p-5 active:scale-[0.98] transition-transform shadow-xs">
                      <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-neutral-400">
                        Pending Assignments
                      </p>
                      <p className="font-mono text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                        {pendingAssignments.length}
                      </p>
                    </div>
                    <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-3.5 sm:p-5 active:scale-[0.98] transition-transform shadow-xs">
                      <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-neutral-400">
                        Average Mastery Score
                      </p>
                      <p className="font-mono text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                        {avgQuizScore !== null ? `${avgQuizScore}%` : '—'}
                      </p>
                    </div>
                  </section>

                  {/* Daily Streak, XP Rank & Weekly Challenges Summary */}
                  <section className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-3.5 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4 shadow-xs">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4 flex-1">
                      <div className="flex items-center gap-2.5 sm:gap-3 p-2 sm:p-0 rounded-lg sm:rounded-none bg-slate-50 sm:bg-transparent dark:bg-neutral-900/40 sm:dark:bg-transparent">
                        <span
                          aria-hidden="true"
                          className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[#D97706] flex items-center justify-center shrink-0"
                        >
                          <Flame className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-neutral-400">
                            Daily Streak
                          </p>
                          <p className="font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-white tabular-nums truncate">
                            {student.streakDays || 1}d · Best{' '}
                            {gamificationSummary.bestStreak}d
                          </p>
                        </div>
                      </div>

                      <div className="p-2 sm:p-0 rounded-lg sm:rounded-none bg-slate-50 sm:bg-transparent dark:bg-neutral-900/40 sm:dark:bg-transparent">
                        <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-neutral-400">XP &amp; Rank</p>
                        <p className="font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                          {student.xp} XP · L{gamificationSummary.rank.level}
                        </p>
                        <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                          {gamificationSummary.rank.title}
                        </p>
                      </div>

                      <div className="p-2 sm:p-0 rounded-lg sm:rounded-none bg-slate-50 sm:bg-transparent dark:bg-neutral-900/40 sm:dark:bg-transparent">
                        <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-neutral-400">
                          Weekly Challenges
                        </p>
                        <p className="font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                          {gamificationSummary.completedChallenges}/
                          {gamificationSummary.totalChallenges} done
                        </p>
                        <p className="text-[10px] sm:text-[11px] text-[#059669] dark:text-emerald-400 font-medium truncate">
                          {gamificationSummary.claimableChallenges > 0
                            ? `${gamificationSummary.claimableChallenges} ready`
                            : 'Active this week'}
                        </p>
                      </div>

                      <div className="p-2 sm:p-0 rounded-lg sm:rounded-none bg-slate-50 sm:bg-transparent dark:bg-neutral-900/40 sm:dark:bg-transparent">
                        <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-neutral-400">
                          Badges Unlocked
                        </p>
                        <p className="font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                          {gamificationSummary.unlockedCount}/
                          {gamificationSummary.totalBadges}
                        </p>
                        <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-neutral-400">
                          Skill milestones
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => selectTab('gamification')}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-slate-900 text-white dark:bg-white dark:text-slate-900 rounded-lg hover:bg-slate-800 dark:hover:bg-neutral-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
                    >
                      <Trophy className="w-3.5 h-3.5 text-amber-300 dark:text-amber-500" />
                      Streaks &amp; Rewards
                    </button>
                  </section>

                  {/* 4-Skill Progress Bars & Weekly Learning Statistics Chart */}
                  <section className="grid lg:grid-cols-12 gap-4 sm:gap-5">
                    <div className="lg:col-span-6 bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 flex flex-col justify-between shadow-xs">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-4 sm:mb-5">
                          <div>
                            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                              Skill-by-Skill Progress
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                              Live mastery across Listening, Speaking, Writing,
                              and Reading
                            </p>
                          </div>
                          <span className="font-mono text-xs font-semibold text-slate-700 dark:text-neutral-300 tabular-nums">
                            {skillProgress.overallPct}% overall
                          </span>
                        </div>

                        <div className="space-y-3.5 sm:space-y-4">
                          {skillProgress.tracks.map((track) => (
                            <div key={track.id} className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs gap-2">
                                <button
                                  type="button"
                                  onClick={() => selectTab(track.id)}
                                  className="font-semibold text-slate-900 dark:text-neutral-100 hover:text-[#1D4ED8] dark:hover:text-sky-400 cursor-pointer text-left transition-colors min-h-[32px] sm:min-h-0 flex items-center"
                                >
                                  {track.label}
                                </button>
                                <div className="flex items-center gap-2.5 sm:gap-3 font-mono text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums">
                                  <span>{track.detail}</span>
                                  {track.avg !== null && (
                                    <span>Avg {track.avg}%</span>
                                  )}
                                  <span className="font-semibold text-slate-900 dark:text-white w-9 text-right">
                                    {track.pct}%
                                  </span>
                                </div>
                              </div>
                              <div className="w-full h-2.5 bg-slate-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${track.colorClass}`}
                                  style={{ width: `${track.pct}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-6 bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 flex flex-col justify-between shadow-xs">
                      <div>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 sm:mb-5">
                          <div>
                            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                              Weekly Learning Statistics
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                              Last 7 days of completed lessons, speaking, writing &amp;
                              drills
                            </p>
                          </div>
                          <div className="flex items-center gap-3 sm:gap-4 text-xs font-mono tabular-nums text-slate-700 dark:text-neutral-300">
                            <span>{weeklyStats.totalActivities} tasks</span>
                            <span>{weeklyStats.totalXp} XP</span>
                            <span>{weeklyStats.activeDays}/7 days</span>
                          </div>
                        </div>

                        <div className="h-36 sm:h-44 flex items-end gap-1.5 sm:gap-2.5 pt-4 pb-1 border-b border-slate-200 dark:border-neutral-800">
                          {weeklyStats.dailySeries.map((day) => {
                            const heightPct =
                              day.activities > 0
                                ? Math.max(
                                    16,
                                    Math.round(
                                      (day.activities / weeklyStats.maxActivities) *
                                        100
                                    )
                                  )
                                : 4;
                            return (
                              <div
                                key={day.key}
                                className="flex-1 flex flex-col items-center justify-end h-full gap-1.5"
                                title={`${day.fullDate}: ${day.activities} activities, ${day.xp} XP`}
                              >
                                <span className="font-mono text-[10px] sm:text-[11px] text-slate-600 dark:text-neutral-400 tabular-nums">
                                  {day.activities > 0 ? day.activities : ''}
                                </span>
                                <div className="w-full max-w-[38px] flex-1 flex items-end">
                                  <div
                                    className={`w-full rounded-t-md transition-all duration-500 ${
                                      day.activities > 0
                                        ? 'bg-[#1D4ED8]'
                                        : 'bg-slate-200 dark:bg-neutral-800'
                                    }`}
                                    style={{ height: `${heightPct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-1.5 sm:gap-2.5 pt-2">
                          {weeklyStats.dailySeries.map((day) => (
                            <div
                              key={`${day.key}-lbl`}
                              className="flex-1 text-center text-[10px] sm:text-[11px] text-slate-500 dark:text-neutral-400 font-medium"
                            >
                              {day.shortLabel}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* FOUR PROMINENT MAIN ENGLISH SKILL SECTIONS */}
                  <section>
                    <div className="mb-3.5 sm:mb-4">
                      <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white">
                        Core English Skills
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 mt-0.5">
                        Choose a skill track to practice with structured exercises
                        and track your mastery.
                      </p>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4 sm:gap-5">
                      {/* A. Listening Practice */}
                      <article className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 flex flex-col card-interactive active:scale-[0.99] transition-transform shadow-xs">
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <div className="flex items-center gap-2.5 sm:gap-3">
                            <SkillIconBadge skill="listening" size="md" />
                            <div>
                              <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                                A. Listening Practice
                              </h3>
                              <p className="text-xs text-slate-500 dark:text-neutral-400 font-mono tabular-nums">
                                {listeningStats.completedCount}/
                                {listeningStats.totalAvailable} completed
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 tabular-nums">
                            {skillProgress.tracks[0]?.pct ?? 0}%
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 leading-relaxed mb-4 flex-1">
                          Native American &amp; British English audio lessons across
                          CEFR A1–C2 with speed controls, fill-in-the-gap
                          dictation, and listen-and-answer checks.
                        </p>
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-neutral-800 rounded-full overflow-hidden mb-4">
                          <div
                            className="h-full bg-[#1D4ED8] rounded-full transition-all duration-500"
                            style={{ width: `${skillProgress.tracks[0]?.pct ?? 0}%` }}
                          />
                        </div>
                        <div className="pt-3 border-t border-slate-100 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                          <span className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                            {listeningStats.avgScore !== null
                              ? `Listening Avg: ${listeningStats.avgScore}%`
                              : 'Levels A1 – C2 ready'}
                          </span>
                          <button
                            type="button"
                            onClick={() => selectTab('listening')}
                            className="w-full sm:w-auto min-h-[44px] flex items-center justify-center px-4 py-2.5 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap cursor-pointer active:scale-95"
                          >
                            Open Listening Studio
                          </button>
                        </div>
                      </article>

                      {/* B. Asset Live Coach */}
                      <article className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 flex flex-col card-interactive active:scale-[0.99] transition-transform shadow-xs">
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <div className="flex items-center gap-2.5 sm:gap-3">
                            <SkillIconBadge skill="speaking" size="md" />
                            <div>
                              <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                                B. Asset Live Coach
                              </h3>
                              <p className="text-xs text-slate-500 dark:text-neutral-400 font-mono tabular-nums">
                                {speakingStats.count} sessions recorded
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-semibold text-[#059669] dark:text-emerald-400 tabular-nums">
                            {skillProgress.tracks[1]?.pct ?? 0}%
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 leading-relaxed mb-4 flex-1">
                          Your AI voice assistant for one-to-one English conversations,
                          real-life roleplays, job interviews, pronunciation correction,
                          grammar feedback, and end-of-session reports.
                        </p>
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-neutral-800 rounded-full overflow-hidden mb-4">
                          <div
                            className="h-full bg-[#059669] rounded-full transition-all duration-500"
                            style={{ width: `${skillProgress.tracks[1]?.pct ?? 0}%` }}
                          />
                        </div>
                        <div className="pt-3 border-t border-slate-100 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                          <span className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                            {speakingStats.avgScore !== null
                              ? `Fluency Avg: ${speakingStats.avgScore}%`
                              : 'Autonomous AI Coach · Drills'}
                          </span>
                          <button
                            type="button"
                            onClick={() => selectTab('speaking')}
                            className="w-full sm:w-auto min-h-[44px] flex items-center justify-center px-4 py-2.5 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap cursor-pointer active:scale-95"
                          >
                            Open Speaking Studio
                          </button>
                        </div>
                      </article>

                      {/* C. Writing Practice */}
                      <article className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 flex flex-col card-interactive active:scale-[0.99] transition-transform shadow-xs">
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <div className="flex items-center gap-2.5 sm:gap-3">
                            <SkillIconBadge skill="writing" size="md" />
                            <div>
                              <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                                C. Writing Practice
                              </h3>
                              <p className="text-xs text-slate-500 dark:text-neutral-400 font-mono tabular-nums">
                                {writingSubmissions.length} submitted
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-semibold text-[#D97706] dark:text-amber-400 tabular-nums">
                            {skillProgress.tracks[2]?.pct ?? 0}%
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 leading-relaxed mb-4 flex-1">
                          Tackle daily writing challenges, paragraphs, essays,
                          emails, and stories with instant AI grammar &amp;
                          vocabulary suggestions plus teacher review.
                        </p>
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-neutral-800 rounded-full overflow-hidden mb-4">
                          <div
                            className="h-full bg-[#D97706] rounded-full transition-all duration-500"
                            style={{ width: `${skillProgress.tracks[2]?.pct ?? 0}%` }}
                          />
                        </div>
                        <div className="pt-3 border-t border-slate-100 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                          <span className="text-xs text-slate-500 dark:text-neutral-400">
                            {writingMaterials.length} prompts available
                          </span>
                          <button
                            type="button"
                            onClick={() => selectTab('writing')}
                            className="w-full sm:w-auto min-h-[44px] flex items-center justify-center px-4 py-2.5 text-xs font-semibold border border-slate-300 dark:border-neutral-700 text-slate-900 dark:text-white rounded-lg hover:bg-slate-50 dark:hover:bg-neutral-900 transition-colors whitespace-nowrap cursor-pointer active:scale-95"
                          >
                            Open Writing Studio
                          </button>
                        </div>
                      </article>

                      {/* D. Reading Practice */}
                      <article className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 flex flex-col card-interactive active:scale-[0.99] transition-transform shadow-xs">
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <div className="flex items-center gap-2.5 sm:gap-3">
                            <SkillIconBadge skill="reading" size="md" />
                            <div>
                              <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                                D. Reading Practice
                              </h3>
                              <p className="text-xs text-slate-500 dark:text-neutral-400 font-mono tabular-nums">
                                {readingStats.completedCount}/
                                {readingStats.totalAvailable} read
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-semibold text-slate-800 dark:text-neutral-200 tabular-nums">
                            {skillProgress.tracks[3]?.pct ?? 0}%
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 leading-relaxed mb-4 flex-1">
                          Read leveled CEFR A1–C2 passages on technology,
                          science, psychology, environment, and society with
                          vocabulary explanations, True/False, and MCQ checks.
                        </p>
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-neutral-800 rounded-full overflow-hidden mb-4">
                          <div
                            className="h-full bg-slate-800 dark:bg-neutral-200 rounded-full transition-all duration-500"
                            style={{ width: `${skillProgress.tracks[3]?.pct ?? 0}%` }}
                          />
                        </div>
                        <div className="pt-3 border-t border-slate-100 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                          <span className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                            {readingStats.avgScore !== null
                              ? `Reading Avg: ${readingStats.avgScore}%`
                              : 'CEFR A1–C2 · 7 Topics'}
                          </span>
                          <button
                            type="button"
                            onClick={() => selectTab('reading')}
                            className="w-full sm:w-auto min-h-[44px] flex items-center justify-center px-4 py-2.5 text-xs font-semibold border border-slate-300 dark:border-neutral-700 text-slate-900 dark:text-white rounded-lg hover:bg-slate-50 dark:hover:bg-neutral-900 transition-colors whitespace-nowrap cursor-pointer active:scale-95"
                          >
                            Open Reading Studio
                          </button>
                        </div>
                      </article>
                    </div>

                    {/* Grammar, Vocabulary & Lexicon Arena Banner */}
                    <div className="mt-4 sm:mt-5 bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 shadow-xs">
                      <div className="flex items-start gap-3">
                        <Sparkles className="w-5 h-5 text-[#1D4ED8] dark:text-sky-400 mt-0.5 shrink-0" />
                        <div>
                          <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                            Grammar, Vocabulary &amp; Lexicon Arena
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-neutral-400 mt-0.5">
                            {coreSkillsMaterials.length} structured modules plus
                            competitive 2D vocabulary battles.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={openArena}
                          className="flex-1 sm:flex-none min-h-[44px] flex items-center justify-center px-4 py-2 text-xs font-semibold bg-slate-900 text-white dark:bg-white dark:text-slate-900 rounded-lg hover:bg-slate-800 dark:hover:bg-neutral-100 whitespace-nowrap cursor-pointer active:scale-95 transition-all"
                        >
                          Play Lexicon Arena
                        </button>
                        <button
                          type="button"
                          onClick={() => selectTab('skills')}
                          className="flex-1 sm:flex-none min-h-[44px] flex items-center justify-center px-4 py-2 text-xs font-semibold border border-slate-300 dark:border-neutral-700 text-slate-800 dark:text-neutral-200 rounded-lg hover:bg-slate-50 dark:hover:bg-neutral-900 whitespace-nowrap cursor-pointer active:scale-95 transition-all"
                        >
                          Grammar &amp; Vocab
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* Recommended Next Lessons & Recent Activities */}
                  <section className="grid lg:grid-cols-12 gap-4 sm:gap-5">
                    <div className="lg:col-span-6 bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-xs">
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <div>
                          <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                            Recommended Next Lessons
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                            Matched to CEFR {student.cefrLevel}, pending tasks,
                            and open skill tracks
                          </p>
                        </div>
                      </div>

                      {speakingSessions.length === 0 && (
                        <div className="mb-3.5 p-3.5 rounded-lg bg-[#1D4ED8]/5 dark:bg-[#1D4ED8]/10 border border-[#1D4ED8]/20 dark:border-[#1D4ED8]/30 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-400">
                              Speaking Milestone · CEFR {student.cefrLevel}
                            </p>
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              Start your first AI Speaking conversation
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => selectTab('speaking')}
                            className="min-h-[40px] px-3.5 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] shrink-0 cursor-pointer active:scale-95 transition-all"
                          >
                            Practice
                          </button>
                        </div>
                      )}

                      {recommendedMaterials.length === 0 ? (
                        <p className="text-sm text-slate-600 dark:text-neutral-400 py-4">
                          You have completed all published modules! Replay a
                          lesson or challenge yourself in Speaking Studio.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100 dark:divide-neutral-800">
                          {recommendedMaterials.map((m) => (
                            <div
                              key={m.id}
                              className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                  {m.title}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-neutral-400 capitalize">
                                  {m.category} · CEFR {m.cefrLevel} ·{' '}
                                  <span className="tabular-nums">
                                    {m.durationMinutes} min
                                  </span>
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => openLesson(m)}
                                className="min-h-[40px] px-3.5 py-2 text-xs font-semibold border border-slate-300 dark:border-neutral-700 text-slate-900 dark:text-white rounded-lg hover:bg-slate-50 dark:hover:bg-neutral-900 shrink-0 cursor-pointer active:scale-95 transition-all"
                              >
                                Start
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-6 bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-xs">
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <div>
                          <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                            Recent Activities
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                            Real-time log of your completed exercises and scores
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => selectTab('progress')}
                          className="min-h-[36px] flex items-center text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          Full History
                        </button>
                      </div>

                      {recentActivities.length === 0 ? (
                        <div className="py-6 text-center border border-dashed border-slate-200 dark:border-neutral-800 rounded-lg">
                          <p className="text-sm text-slate-600 dark:text-neutral-400">
                            No activity recorded yet. Complete a listening,
                            speaking, writing, or reading exercise to see your
                            timeline here.
                          </p>
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100 dark:divide-neutral-800">
                          {recentActivities.map((act) => (
                            <div
                              key={act.id}
                              className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                  {act.title}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-neutral-400 capitalize truncate">
                                  {act.meta}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="font-mono text-xs font-semibold text-[#059669] dark:text-emerald-400 tabular-nums">
                                  {act.xpLabel}
                                </p>
                                <p className="text-[11px] text-slate-400 dark:text-neutral-500">
                                  {formatActivityDate(act.date)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Assigned by Teacher */}
                  <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <div>
                        <h2 className="text-lg font-semibold text-slate-900">
                          Assigned by Your Teacher
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Lessons and exercises scheduled specifically for you
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectTab('assignments')}
                        className="min-h-[36px] text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer shrink-0"
                      >
                        View All
                      </button>
                    </div>

                    {assignments.length === 0 ? (
                      <div className="py-6 text-center border border-dashed border-slate-200 rounded-lg">
                        <p className="text-sm text-slate-600">
                          No teacher assignments scheduled yet. Start with any
                          Listening, Reading, or Writing track above.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {assignments.slice(0, 4).map((a) => (
                          <div
                            key={a.id}
                            className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
                          >
                            <div>
                              <h3 className="text-sm font-semibold text-slate-900">
                                {a.materialTitle}
                              </h3>
                              <p className="text-xs text-slate-500 mt-1">
                                Assigned by {a.teacherName} · Due {a.dueDate}
                                {a.teacherNote ? ` · "${a.teacherNote}"` : ''}
                              </p>
                            </div>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 shrink-0">
                              <span
                                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                                  a.status === 'completed'
                                    ? 'text-[#059669]'
                                    : 'text-[#D97706]'
                                }`}
                              >
                                {a.status === 'completed' ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5" />
                                )}
                                {a.status === 'completed'
                                  ? `Completed (${a.score}/${a.maxScore})`
                                  : 'Assigned'}
                              </span>
                              <button
                                type="button"
                                onClick={() => openMaterialById(a.materialId)}
                                className="w-full sm:w-auto px-3.5 py-2 min-h-[44px] sm:min-h-0 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                              >
                                {a.status === 'completed'
                                  ? 'Review'
                                  : 'Open Exercise'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </>
              )}

              {/* A. DEDICATED LISTENING PRACTICE VIEW */}
              {activeTab === 'listening' && (
                <section className="space-y-6">
                  <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-7">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-6 border-b border-slate-200 dark:border-neutral-800">
                      <div>
                        <p className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 mb-1">
                          Skill Track A · American &amp; British English
                        </p>
                        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
                          Listening Practice Studio
                        </h1>
                        <p className="text-sm text-slate-600 dark:text-neutral-300 mt-1 max-w-2xl">
                          Develop listening comprehension across CEFR A1–C2 with
                          conversations, interviews, storytelling, and real-world workplace
                          audio in US and UK accents plus speed controls and transcripts.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3 sm:gap-4 shrink-0">
                        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800">
                          <p className="text-xs text-slate-500 dark:text-neutral-400">
                            Exercises Done
                          </p>
                          <p className="font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                            {listeningStats.completedCount}/
                            {listeningStats.totalAvailable}
                          </p>
                        </div>
                        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800">
                          <p className="text-xs text-slate-500 dark:text-neutral-400">
                            Listening Avg
                          </p>
                          <p className="font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                            {listeningStats.avgScore !== null
                              ? `${listeningStats.avgScore}%`
                              : '—'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* CEFR A1-C2 Difficulty Filter + Scenario & Search */}
                    <div className="pt-5 space-y-3">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-neutral-900 rounded-lg">
                          <button
                            type="button"
                            onClick={() => setListeningCefrFilter('all')}
                            className={`px-3 py-1.5 min-h-[40px] sm:min-h-[36px] text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                              listeningCefrFilter === 'all'
                                ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            All ({allListeningCatalog.length})
                          </button>
                          {CEFR_LEVELS.map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setListeningCefrFilter(lvl)}
                              className={`px-3 py-1.5 min-h-[40px] sm:min-h-[36px] text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                                listeningCefrFilter === lvl
                                  ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-sm'
                                  : 'text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              {lvl}
                              {listeningStats.completedLevels.has(lvl)
                                ? ' ✓'
                                : ''}
                            </button>
                          ))}
                        </div>

                        <div className="relative w-full lg:w-64">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={listeningSearch}
                            onChange={(e) => setListeningSearch(e.target.value)}
                            placeholder="Search listening audio..."
                            className="w-full pl-9 pr-3 py-2 min-h-[40px] text-xs bg-white dark:bg-neutral-950 border border-slate-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {LISTENING_SCENARIOS.map((scenario) => (
                          <button
                            key={scenario}
                            type="button"
                            onClick={() => setListeningTopicFilter(scenario)}
                            className={`px-3 py-1.5 min-h-[38px] sm:min-h-[32px] text-xs rounded-md border transition-colors cursor-pointer ${
                              listeningTopicFilter === scenario
                                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                : 'bg-white dark:bg-neutral-950 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-800 hover:bg-slate-50 dark:hover:bg-neutral-900'
                            }`}
                          >
                            {scenario}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {loading && !supplementalLibrariesLoaded ? (
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                      {[1, 2, 3].map((slot) => (
                        <div
                          key={slot}
                          className="h-52 bg-white dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl p-6 animate-pulse"
                        />
                      ))}
                    </div>
                  ) : listeningMaterials.length === 0 ? (
                    <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-8 sm:p-10 text-center text-sm text-slate-600 dark:text-neutral-300">
                      No listening exercises match your current filters.
                    </div>
                  ) : (
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                      {listeningMaterials.map((m) => {
                        const prog = progressByMaterial.get(m.id);
                        return (
                          <article
                            key={m.id}
                            className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 flex flex-col card-interactive"
                          >
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <span className="text-xs text-slate-500 dark:text-neutral-400">
                                {m.topic || 'Everyday Life'} · CEFR {m.cefrLevel} ·{' '}
                                {m.defaultAccent === 'en-GB'
                                  ? 'British'
                                  : 'American'}{' '}
                                · <span className="tabular-nums">{m.durationMinutes} min</span>
                              </span>
                              <SkillIconBadge skill="listening" size="sm" />
                            </div>
                            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                              {m.title}
                            </h2>
                            <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed mb-4 flex-1">
                              {m.summary}
                            </p>
                            <div className="text-xs text-slate-500 dark:text-neutral-400 mb-4">
                              {(m.fillInGaps?.length || 0)} gap dictation ·{' '}
                              {m.quizQuestions.length} comprehension · Transcript
                            </div>
                            <div className="pt-4 border-t border-slate-100 dark:border-neutral-800 flex items-center justify-between gap-3">
                              {prog?.status === 'completed' ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#059669] tabular-nums">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {prog.score}/{prog.maxScore}
                                </span>
                              ) : (
                                <span className="text-xs text-slate-500 dark:text-neutral-400">
                                  Not started
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => openLesson(m)}
                                className="px-4 py-2 min-h-[44px] sm:min-h-[38px] text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] whitespace-nowrap cursor-pointer"
                              >
                                {prog?.status === 'completed'
                                  ? 'Replay & Review'
                                  : 'Start Listening'}
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* B. DEDICATED SPEAKING PRACTICE STUDIO */}
              {activeTab === 'speaking' && (
                <Suspense fallback={<StudioFallback label="Loading Speaking Practice Studio..." />}>
                  <SpeakingStudio
                    student={student}
                    speakingSessions={speakingSessions}
                  />
                </Suspense>
              )}

              {/* C. DEDICATED WRITING PRACTICE STUDIO */}
              {activeTab === 'writing' && (
                <Suspense fallback={<StudioFallback label="Loading Essay & Writing Studio..." />}>
                  <WritingStudio
                    student={student}
                    writingMaterials={writingMaterials}
                    writingSubmissions={writingSubmissions}
                    assignmentByMaterial={assignmentByMaterial}
                  />
                </Suspense>
              )}

              {/* D. READING PRACTICE STUDIO */}
              {activeTab === 'reading' && (
                <section className="space-y-6">
                  <div className="bg-white dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-7">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-6 border-b border-slate-200 dark:border-neutral-800">
                      <div>
                        <p className="text-xs text-[#1D4ED8] mb-1">
                          Skill Track D · CEFR A1–C2 Reading Comprehension (30 Passages per Level)
                        </p>
                        <h1 className="font-display text-2xl sm:text-3xl text-slate-900 dark:text-white">
                          Reading Practice Studio
                        </h1>
                        <p className="text-sm text-slate-600 dark:text-neutral-300 mt-1 max-w-2xl">
                          Explore 30 diverse passages in every CEFR level (A1–C2)
                          across technology, science, education, psychology,
                          society, environment, and everyday life — or generate a
                          fresh random reading passage anytime.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3 sm:gap-4 shrink-0">
                        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800">
                          <p className="text-xs text-slate-500 dark:text-neutral-400">
                            Passages Read
                          </p>
                          <p className="font-mono text-xl text-slate-900 dark:text-white tabular-nums mt-0.5">
                            {readingStats.completedCount}/
                            {readingStats.totalAvailable}
                          </p>
                        </div>
                        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800">
                          <p className="text-xs text-slate-500 dark:text-neutral-400">
                            Reading Avg
                          </p>
                          <p className="font-mono text-xl text-slate-900 dark:text-white tabular-nums mt-0.5">
                            {readingStats.avgScore !== null
                              ? `${readingStats.avgScore}%`
                              : '—'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Random Reading Actions & Search */}
                    <div className="pt-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
                        <button
                          type="button"
                          onClick={handleGenerateRandomReading}
                          disabled={generatingReading}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] sm:min-h-0 text-xs bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          {generatingReading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Sparkles className="w-4 h-4" />
                          )}
                          {generatingReading
                            ? 'Generating Passage...'
                            : `Generate Random ${
                                readingCefrFilter === 'all'
                                  ? student.cefrLevel
                                  : readingCefrFilter
                              } Reading`}
                        </button>

                        <button
                          type="button"
                          onClick={handlePickRandomLibraryReading}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] sm:min-h-0 text-xs bg-white dark:bg-neutral-900 text-slate-800 dark:text-neutral-100 border border-slate-200 dark:border-neutral-700 rounded-lg hover:bg-slate-50 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                        >
                          <Shuffle className="w-3.5 h-3.5" />
                          Pick Random from Library
                        </button>
                      </div>

                      <div className="relative w-full lg:w-72">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={readingSearch}
                          onChange={(e) => setReadingSearch(e.target.value)}
                          placeholder="Search reading titles or topics..."
                          className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-neutral-950 text-slate-900 dark:text-white border border-slate-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>
                    </div>

                    {readingNotice && (
                      <div className="mt-3 px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 text-xs text-slate-700 dark:text-neutral-200 flex items-center justify-between gap-3">
                        <span>{readingNotice}</span>
                        <button
                          type="button"
                          onClick={() => setReadingNotice(null)}
                          className="text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                          aria-label="Dismiss reading notice"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* CEFR Level Mastery & Continue Spotlight */}
                    {readingLibraryLoaded && (
                      <div className="pt-5 space-y-4">
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                          {(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as CefrLevel[]).map(
                            (lvl) => {
                              const total = readingLevelCounts[lvl] || 0;
                              const done = readingLevelDoneCounts[lvl] || 0;
                              const pct =
                                total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
                              return (
                                <button
                                  key={`mastery-${lvl}`}
                                  type="button"
                                  onClick={() => setReadingCefrFilter(lvl)}
                                  className={`p-2.5 min-h-[44px] rounded-lg border text-left transition-colors cursor-pointer ${
                                    readingCefrFilter === lvl
                                      ? 'border-[#1D4ED8] bg-blue-50/70 dark:bg-neutral-900'
                                      : 'border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-900/60 hover:border-slate-300'
                                  }`}
                                >
                                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                                    <span className="font-semibold text-slate-900 dark:text-white">
                                      {lvl}
                                    </span>
                                    <span className="text-slate-500 dark:text-neutral-400">
                                      {done}/{total}
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 bg-slate-200 dark:bg-neutral-800 rounded-full overflow-hidden mt-1.5">
                                    <div
                                      className="h-full bg-[#1D4ED8] rounded-full transition-all"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </button>
                              );
                            }
                          )}
                        </div>

                        {continueReadingMaterial && (
                          <div className="p-3.5 sm:p-4 rounded-xl bg-blue-50/70 dark:bg-neutral-900 border border-blue-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold text-[#1D4ED8] dark:text-sky-400 uppercase tracking-wide">
                                Recommended Next Reading · CEFR {continueReadingMaterial.cefrLevel} · {continueReadingMaterial.topic || 'Reading'}
                              </p>
                              <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                                {continueReadingMaterial.title}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => openLesson(continueReadingMaterial)}
                              className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] sm:min-h-[38px] text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] shrink-0 cursor-pointer"
                            >
                              Continue Reading
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* CEFR & Topic Filters */}
                    <div className="pt-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-neutral-900 rounded-lg">
                          <button
                            type="button"
                            onClick={() => setReadingCefrFilter('all')}
                            className={`px-3 py-1.5 min-h-[40px] sm:min-h-[34px] text-xs rounded-md transition-colors cursor-pointer ${
                              readingCefrFilter === 'all'
                                ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            All Levels ({allReadingCatalog.length})
                          </button>
                          {CEFR_LEVELS.map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setReadingCefrFilter(lvl)}
                              className={`px-3 py-1.5 min-h-[40px] sm:min-h-[34px] text-xs rounded-md transition-colors cursor-pointer tabular-nums ${
                                readingCefrFilter === lvl
                                  ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-sm'
                                  : 'text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              {lvl} ({readingLevelCounts[lvl] || 0})
                              {readingStats.completedLevels.has(lvl)
                                ? ' ✓'
                                : ''}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setReadingTopicFilter('all')}
                          className={`px-3 py-1.5 min-h-[38px] sm:min-h-[32px] text-xs rounded-md border transition-colors cursor-pointer ${
                            readingTopicFilter === 'all'
                              ? 'bg-slate-900 dark:bg-white text-white dark:text-black border-slate-900 dark:border-white'
                              : 'bg-white dark:bg-neutral-950 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-800 hover:bg-slate-50 dark:hover:bg-neutral-900'
                          }`}
                        >
                          All Topics
                        </button>
                        {READING_TOPICS.map((topic) => (
                          <button
                            key={topic}
                            type="button"
                            onClick={() => setReadingTopicFilter(topic)}
                            className={`px-3 py-1.5 min-h-[38px] sm:min-h-[32px] text-xs rounded-md border transition-colors cursor-pointer ${
                              readingTopicFilter === topic
                                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                : 'bg-white dark:bg-neutral-950 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-800 hover:bg-slate-50 dark:hover:bg-neutral-900'
                            }`}
                          >
                            {topic}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {!readingLibraryLoaded && readingMaterials.length === 0 ? (
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {[1, 2, 3, 4, 5, 6].map((slot) => (
                        <div
                          key={slot}
                          className="h-52 bg-white dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl p-6 animate-pulse"
                        />
                      ))}
                    </div>
                  ) : readingMaterials.length === 0 ? (
                    <div className="bg-white dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl p-10 text-center text-sm text-slate-600 dark:text-neutral-300">
                      No reading passages match your selected CEFR level, topic,
                      or search query.
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-neutral-400">
                        <span className="tabular-nums">
                          Showing {(safeReadingPage - 1) * READINGS_PER_PAGE + 1}
                          –
                          {Math.min(
                            safeReadingPage * READINGS_PER_PAGE,
                            readingMaterials.length
                          )}{' '}
                          of {readingMaterials.length} passages
                        </span>
                        <span className="tabular-nums">
                          Page {safeReadingPage} of {totalReadingPages}
                        </span>
                      </div>

                      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {paginatedReadings.map((m) => {
                          const prog = progressByMaterial.get(m.id);
                          const isAiGenerated = m.id.startsWith('ai-reading-');
                          return (
                            <article
                              key={m.id}
                              className="bg-white dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl p-6 flex flex-col card-interactive"
                            >
                              <div className="flex items-center justify-between gap-2 mb-3">
                                <span className="text-xs text-slate-500 dark:text-neutral-400">
                                  {isAiGenerated ? 'AI Generated · ' : ''}
                                  {m.topic || 'Reading'} · CEFR {m.cefrLevel} ·{' '}
                                  <span className="tabular-nums">
                                    {m.durationMinutes} min
                                  </span>
                                </span>
                                <SkillIconBadge skill="reading" size="sm" />
                              </div>
                              <h2 className="text-lg text-slate-900 dark:text-white mb-2">
                                {m.title}
                              </h2>
                              <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed mb-4 flex-1">
                                {m.summary}
                              </p>
                              <div className="text-xs text-slate-500 dark:text-neutral-400 mb-4">
                                {(m.vocabularyNotes?.length || 0)} vocab ·{' '}
                                {(m.trueFalseQuestions?.length || 0)} T/F ·{' '}
                                {m.quizQuestions.length} MCQ
                              </div>
                              <div className="pt-4 border-t border-slate-100 dark:border-neutral-800 flex items-center justify-between gap-3">
                                {prog?.status === 'completed' ? (
                                  <span className="inline-flex items-center gap-1.5 text-xs text-[#059669] tabular-nums">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    {prog.score}/{prog.maxScore}
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-500 dark:text-neutral-400">
                                    Not started
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openLesson(m)}
                                  className="px-4 py-2 min-h-[44px] sm:min-h-0 text-xs bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] cursor-pointer"
                                >
                                  {prog?.status === 'completed'
                                    ? 'Review Passage'
                                    : 'Read Passage'}
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>

                      {totalReadingPages > 1 && (
                        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
                          <button
                            type="button"
                            onClick={() =>
                              setReadingPage((p) => Math.max(1, p - 1))
                            }
                            disabled={safeReadingPage <= 1}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[38px] text-xs bg-white dark:bg-neutral-950 text-slate-700 dark:text-neutral-200 border border-slate-200 dark:border-neutral-800 rounded-lg hover:bg-slate-50 dark:hover:bg-neutral-900 disabled:opacity-40 cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            Previous
                          </button>

                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            {readingPageItems.map((item, idx) =>
                              item === 'ellipsis' ? (
                                <span
                                  key={`ell-${idx}`}
                                  className="px-2 text-xs text-slate-400 select-none"
                                >
                                  …
                                </span>
                              ) : (
                                <button
                                  key={item}
                                  type="button"
                                  onClick={() => setReadingPage(item)}
                                  className={`min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] px-3 py-1.5 text-xs rounded-md border tabular-nums cursor-pointer ${
                                    item === safeReadingPage
                                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                      : 'bg-white dark:bg-neutral-950 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-800 hover:bg-slate-50 dark:hover:bg-neutral-900'
                                  }`}
                                >
                                  {item}
                                </button>
                              )
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setReadingPage((p) =>
                                Math.min(totalReadingPages, p + 1)
                              )
                            }
                            disabled={safeReadingPage >= totalReadingPages}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[38px] text-xs bg-white dark:bg-neutral-950 text-slate-700 dark:text-neutral-200 border border-slate-200 dark:border-neutral-800 rounded-lg hover:bg-slate-50 dark:hover:bg-neutral-900 disabled:opacity-40 cursor-pointer"
                          >
                            Next
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}

              {/* GRAMMAR, PHRASAL VERBS, FILLERS, ROLEPLAYS & EXAMS */}
              {activeTab === 'skills' && (
                <section className="space-y-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
                        Grammar, Phrasal Verbs, Fillers &amp; Exams
                      </h1>
                      <p className="text-sm text-slate-600 dark:text-neutral-300 mt-0.5">
                        Sentence structure, phrasal verbs, conversational fillers, interview &amp; roleplay guides, and CEFR exams.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 w-full md:w-auto">
                      <div className="relative w-full sm:w-52">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search modules..."
                          className="w-full pl-9 pr-3 py-2 min-h-[40px] text-xs bg-white dark:bg-neutral-950 border border-slate-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-neutral-900 rounded-lg">
                        {(
                          ['all', 'grammar', 'vocabulary', 'assessment'] as const
                        ).map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setSkillsCatFilter(cat)}
                            className={`px-3 py-1.5 min-h-[40px] sm:min-h-[34px] text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap cursor-pointer ${
                              skillsCatFilter === cat
                                ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Quick Jump to Spoken Roleplays, Interviews, Phrasal Verbs & Fillers */}
                  <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Practice Interviews, Roleplays, Phrasal Verbs &amp; Fillers Live
                      </p>
                      <p className="text-xs text-slate-600 dark:text-neutral-300 mt-0.5">
                        Switch to the AI Audio Coach to apply conversational fillers, interviews, and roleplay scenarios by voice.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectTab('speaking')}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] sm:min-h-[38px] text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg hover:bg-slate-800 dark:hover:bg-neutral-100 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>Open AI Audio Coach</span>
                    </button>
                  </div>

                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                    {coreSkillsMaterials.map((m) => {
                      const prog = progressByMaterial.get(m.id);
                      return (
                        <article
                          key={m.id}
                          className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 flex flex-col card-interactive"
                        >
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span className="text-xs text-slate-500 dark:text-neutral-400 capitalize">
                              {m.topic ? `${m.topic} · ` : `${m.category} · `}CEFR {m.cefrLevel} ·{' '}
                              <span className="tabular-nums">
                                {m.durationMinutes} min
                              </span>
                            </span>
                            <SkillIconBadge
                              skill={
                                m.category === 'vocabulary'
                                  ? 'vocabulary'
                                  : m.category === 'assessment'
                                    ? 'assessment'
                                    : 'grammar'
                              }
                              size="sm"
                            />
                          </div>
                          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                            {m.title}
                          </h2>
                          <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed mb-5 flex-1">
                            {m.summary}
                          </p>
                          <div className="pt-4 border-t border-slate-100 dark:border-neutral-800 flex items-center justify-between gap-3">
                            {prog?.status === 'completed' ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#059669] tabular-nums">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {prog.score}/{prog.maxScore}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-500 dark:text-neutral-400">
                                {m.quizQuestions.length} questions
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => openLesson(m)}
                              className="px-4 py-2 min-h-[44px] sm:min-h-[38px] text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] whitespace-nowrap cursor-pointer"
                            >
                              {prog?.status === 'completed'
                                ? 'Review Lesson'
                                : 'Open Lesson'}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* VOCABULARY BUILDER */}
              {activeTab === 'vocabulary' && (
                <Suspense fallback={<StudioFallback label="Loading Vocabulary Builder..." />}>
                  <VocabularyBuilder
                    student={student}
                    vocabWords={vocabWords}
                  />
                </Suspense>
              )}

              {/* VIRTUAL ROOM 3D */}
              {activeTab === 'virtual-room' && (
                <Suspense fallback={<StudioFallback label="Entering 3D Virtual Room..." />}>
                  <VirtualRoomStudio
                    student={student}
                    speakingSessions={speakingSessions}
                    progressRecords={progressRecords}
                    vocabWords={vocabWords}
                    writingSubmissions={writingSubmissions}
                    assignments={assignments}
                    onOpenTab={(tab) => selectTab(tab)}
                  />
                </Suspense>
              )}

              {/* ASSIGNMENTS TAB */}
              {activeTab === 'assignments' && (
                <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
                  <h1 className="font-display text-2xl font-semibold text-slate-900 mb-1">
                    My Assignments
                  </h1>
                  <p className="text-sm text-slate-600 mb-5 sm:mb-6">
                    Exercises assigned privately to you by your teacher.
                  </p>

                  {assignments.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-slate-200 rounded-lg">
                      <p className="text-sm text-slate-600">
                        You have no assigned tasks right now.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="md:hidden space-y-3">
                        {assignments.map((a) => (
                          <div
                            key={`mob-asgn-${a.id}`}
                            className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                          >
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {a.materialTitle}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {a.teacherName} · Due{' '}
                                <span className="font-mono tabular-nums">{a.dueDate}</span>
                              </p>
                              {a.teacherNote && (
                                <p className="text-xs text-slate-600 mt-1">
                                  Note: {a.teacherNote}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
                              <span
                                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                                  a.status === 'completed'
                                    ? 'text-[#059669]'
                                    : 'text-[#D97706]'
                                }`}
                              >
                                {a.status === 'completed' ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5" />
                                )}
                                {a.status === 'completed'
                                  ? `Completed (${a.score}/${a.maxScore})`
                                  : 'Assigned'}
                              </span>
                              <button
                                type="button"
                                onClick={() => openMaterialById(a.materialId)}
                                className="px-4 py-2 min-h-[40px] text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] whitespace-nowrap cursor-pointer"
                              >
                                {a.status === 'completed' ? 'Review' : 'Start'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 text-xs text-slate-500">
                              <th className="py-3 pr-4 font-medium">Exercise</th>
                              <th className="py-3 px-4 font-medium">Teacher</th>
                              <th className="py-3 px-4 font-medium">Due Date</th>
                              <th className="py-3 px-4 font-medium">Status</th>
                              <th className="py-3 pl-4 font-medium text-right">
                                Action
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-sm">
                            {assignments.map((a) => (
                              <tr key={a.id} className="hover:bg-slate-50">
                                <td className="py-3.5 pr-4">
                                  <p className="font-semibold text-slate-900">
                                    {a.materialTitle}
                                  </p>
                                  {a.teacherNote && (
                                    <p className="text-xs text-slate-500 mt-0.5">
                                      Note: {a.teacherNote}
                                    </p>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 text-slate-600">
                                  {a.teacherName}
                                </td>
                                <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums">
                                  {a.dueDate}
                                </td>
                                <td className="py-3.5 px-4">
                                  <span
                                    className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                                      a.status === 'completed'
                                        ? 'text-[#059669]'
                                        : 'text-[#D97706]'
                                    }`}
                                  >
                                    {a.status === 'completed' ? (
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    ) : (
                                      <Clock className="w-3.5 h-3.5" />
                                    )}
                                    {a.status === 'completed'
                                      ? `Completed (${a.score}/${a.maxScore})`
                                      : 'Assigned'}
                                  </span>
                                </td>
                                <td className="py-3.5 pl-4 text-right">
                                  <button
                                    type="button"
                                    onClick={() => openMaterialById(a.materialId)}
                                    className="px-3.5 py-1.5 text-xs font-semibold bg-[#1D4ED8] text-white rounded-md hover:bg-[#1E40AF] whitespace-nowrap cursor-pointer"
                                  >
                                    {a.status === 'completed'
                                      ? 'Review'
                                      : 'Start'}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </section>
              )}

              {/* GAMIFICATION: STREAKS, XP, BADGES, WEEKLY CHALLENGES & OPTIONAL LEADERBOARD */}
              {activeTab === 'gamification' && (
                <Suspense fallback={<StudioFallback label="Loading Streaks & Rewards..." />}>
                  <GamificationPanel
                    student={student}
                    progressRecords={progressRecords}
                    speakingSessions={speakingSessions}
                    writingSubmissions={writingSubmissions}
                    gameSessions={gameSessions}
                    leaderboardEntries={leaderboardEntries}
                    onNavigateSkill={(tab) => selectTab(tab)}
                  />
                </Suspense>
              )}

              {/* PROGRESS TAB */}
              {activeTab === 'progress' && (
                <section className="space-y-6 sm:space-y-8">
                  <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
                      <div>
                        <h1 className="font-display text-2xl font-semibold text-slate-900">
                          Private Student Profile &amp; Progress
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5 break-all sm:break-normal">
                          {student.email} · CEFR {student.cefrLevel} · {student.xp} XP
                        </p>
                      </div>
                      <form
                        onSubmit={handleSaveDisplayName}
                        className="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto"
                      >
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={80}
                          aria-label="Display name"
                          value={nameDraft}
                          onChange={(e) => setNameDraft(e.target.value)}
                          className="w-full sm:w-48 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1D4ED8]"
                        />
                        <button
                          type="submit"
                          disabled={
                            nameSaving || nameDraft.trim() === student.displayName
                          }
                          className="w-full sm:w-auto px-3.5 py-2 min-h-[42px] sm:min-h-0 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                        >
                          {nameSaving ? 'Saving...' : 'Update Name'}
                        </button>
                      </form>
                    </div>
                    {nameError && (
                      <p role="alert" className="mt-3 text-xs text-red-700">
                        {nameError}
                      </p>
                    )}
                    {nameNotice && (
                      <p className="mt-3 text-xs text-[#059669] font-medium">
                        {nameNotice}
                      </p>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-6">
                    <h2 className="font-display text-2xl font-semibold text-slate-900 mb-1">
                      Completed Lessons, Listening Scores & Feedback
                    </h2>
                    <p className="text-sm text-slate-600 mb-6">
                      Only you and your teacher can view these records.
                    </p>

                    {progressRecords.length === 0 ? (
                      <p className="text-sm text-slate-500 py-6">
                        Complete your first listening or grammar exercise to
                        record progress here.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {progressRecords.map((p) => (
                          <div
                            key={p.id}
                            className="py-4 first:pt-0 last:pb-0 space-y-2"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-slate-900">
                                  {p.materialTitle}
                                </p>
                                <p className="text-xs text-slate-500 capitalize">
                                  {p.category} · CEFR {p.cefrLevel} · +
                                  {p.xpEarned} XP
                                </p>
                              </div>
                              <div className="flex items-center gap-4">
                                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                                  {p.score}/{p.maxScore}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openMaterialById(p.materialId)}
                                  className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                                >
                                  Review
                                </button>
                              </div>
                            </div>
                            {p.teacherFeedback && (
                              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                                <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                                <span>
                                  <strong>Teacher Feedback:</strong>{' '}
                                  {p.teacherFeedback}
                                </span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {speakingSessions.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-xl p-6">
                      <div className="flex items-center gap-2 mb-4">
                        <Mic className="w-4 h-4 text-[#1D4ED8]" />
                        <h2 className="text-lg font-semibold text-slate-900">
                          Speaking Fluency Assessments
                        </h2>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {speakingSessions.map((s) => {
                          const statusValue = s.status || 'completed';
                          const statusBadgeClass =
                            statusValue === 'completed'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : statusValue === 'interrupted'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-red-50 text-red-700 border-red-200';
                          const dur =
                            typeof s.duration === 'number' && s.duration > 0
                              ? ` · ${Math.floor(s.duration / 60) > 0 ? `${Math.floor(s.duration / 60)}m ${s.duration % 60}s` : `${s.duration}s`}`
                              : '';
                          return (
                            <div key={s.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-slate-900">
                                    {s.scenarioTitle}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 text-[10px] font-medium capitalize rounded border ${statusBadgeClass}`}
                                  >
                                    {statusValue}
                                  </span>
                                </div>
                                <span className="font-mono text-xs tabular-nums font-semibold text-[#1D4ED8]">
                                  {s.overallScore}/100 · {s.xpEarned > 0 ? `+${s.xpEarned} XP` : '0 XP'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 font-mono tabular-nums">
                                CEFR {s.cefrLevel}{dur} · Grammar {s.grammarScore}% · Vocab {s.vocabularyScore}% · Pronunciation {s.pronunciationScore}% · Fluency {s.fluencyScore}%
                              </p>
                              {(s.feedback || s.summaryFeedback) && (
                                <p className="text-xs text-slate-600">{s.feedback || s.summaryFeedback}</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {writingSubmissions.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-xl p-6">
                      <div className="flex items-center gap-2 mb-4">
                        <FileText className="w-4 h-4 text-[#1D4ED8]" />
                        <h2 className="text-lg font-semibold text-slate-900">
                          Writing Submissions
                        </h2>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {writingSubmissions.map((w) => (
                          <div key={w.id} className="py-3.5 first:pt-0 last:pb-0">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-semibold text-slate-900">
                                {w.materialTitle}
                              </span>
                              <span className="font-mono text-xs tabular-nums font-semibold text-slate-700">
                                {w.status === 'reviewed'
                                  ? `${w.score}/100`
                                  : 'Pending review'}
                              </span>
                            </div>
                            {w.teacherFeedback && (
                              <p className="text-xs text-emerald-800 mt-1">
                                Feedback: {w.teacherFeedback}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="bg-white border border-slate-200 rounded-xl p-6">
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <div>
                        <h2 className="text-lg font-semibold text-slate-900">
                          Lexicon Arena Game History
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Recent 2D vocabulary strategy matches
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={openArena}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
                      >
                        <Award className="w-3.5 h-3.5 text-amber-300" />
                        Play Match
                      </button>
                    </div>

                    {gameSessions.length === 0 ? (
                      <p className="text-sm text-slate-500 py-4">
                        No Lexicon Arena sessions recorded yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 text-xs text-slate-500">
                              <th className="py-2.5 pr-4 font-medium">Mode</th>
                              <th className="py-2.5 px-4 font-medium">Round</th>
                              <th className="py-2.5 px-4 font-medium">Words</th>
                              <th className="py-2.5 px-4 font-medium">
                                Accuracy
                              </th>
                              <th className="py-2.5 px-4 font-medium text-right">
                                Score
                              </th>
                              <th className="py-2.5 pl-4 font-medium text-right">
                                XP
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-sm tabular-nums">
                            {gameSessions.map((g) => (
                              <tr key={g.id}>
                                <td className="py-2.5 pr-4 capitalize font-medium text-slate-900">
                                  {g.mode}
                                </td>
                                <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                                  {g.roundReached}/5
                                </td>
                                <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                                  {g.wordsSolved}
                                </td>
                                <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                                  {g.accuracy}%
                                </td>
                                <td className="py-2.5 px-4 font-mono text-xs text-right font-semibold text-slate-900">
                                  {g.score}
                                </td>
                                <td className="py-2.5 pl-4 font-mono text-xs text-right text-[#059669]">
                                  +{g.xpEarned}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (Thumb-Accessible Hubs; hides while mobile keyboard is open) */}
      {!activeLessonId && !mobileKeyboardOpen && (
        <nav
          aria-label="Mobile quick navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#0A0A0A]/95 backdrop-blur-md border-t border-slate-200 dark:border-neutral-800 px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] flex items-center justify-around shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"
        >
          <button
            type="button"
            onClick={() => selectTab('overview')}
            aria-label="Overview"
            aria-current={activeTab === 'overview' ? 'page' : undefined}
            className={`flex-1 flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-lg transition-all active:scale-95 cursor-pointer ${
              activeTab === 'overview'
                ? 'text-[#1D4ED8] dark:text-sky-400 font-semibold'
                : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-white font-medium'
            }`}
          >
            <LayoutDashboard className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">Overview</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab('speaking')}
            aria-label="Speaking Coach"
            aria-current={activeTab === 'speaking' ? 'page' : undefined}
            className={`flex-1 flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-lg transition-all active:scale-95 cursor-pointer relative ${
              activeTab === 'speaking'
                ? 'text-[#059669] dark:text-emerald-400 font-semibold'
                : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-white font-medium'
            }`}
          >
            <div className="relative">
              <Mic className="w-5 h-5 mb-0.5" />
            </div>
            <span className="text-[10px] tracking-tight">Speaking</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab('reading')}
            aria-label="Reading Practice"
            aria-current={activeTab === 'reading' ? 'page' : undefined}
            className={`flex-1 flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-lg transition-all active:scale-95 cursor-pointer ${
              activeTab === 'reading'
                ? 'text-[#1D4ED8] dark:text-sky-400 font-semibold'
                : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-white font-medium'
            }`}
          >
            <BookOpen className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">Reading</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab('writing')}
            aria-label="Writing Practice"
            aria-current={activeTab === 'writing' ? 'page' : undefined}
            className={`flex-1 flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-lg transition-all active:scale-95 cursor-pointer ${
              activeTab === 'writing'
                ? 'text-[#D97706] dark:text-amber-400 font-semibold'
                : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-white font-medium'
            }`}
          >
            <PenTool className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">Writing</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="More navigation options"
            className="flex-1 flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-lg text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-white font-medium transition-all active:scale-95 cursor-pointer"
          >
            <Menu className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">More</span>
          </button>
        </nav>
      )}
    </div>
  );
};
