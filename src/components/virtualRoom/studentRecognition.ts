import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import { handleFirestoreError, OperationType } from '../../lib/firestoreError';
import { getCoachSessionSnapshot, CoachSessionSnapshot } from '../../lib/coachSessionStore';
import { getStoredTheme, ThemeId } from '../../lib/theme';
import { toJsDate, toLocalDateKey } from '../../lib/dateUtils';
import {
  AccentCode,
  Assignment,
  CefrLevel,
  ProgressRecord,
  SpeakingSession,
  UserProfile,
  VocabWord,
  WritingSubmission,
} from '../../types';
import { RoomObjectId } from './virtualRoomData';

export type LearningFocusSkill =
  | 'Speaking'
  | 'Vocabulary'
  | 'Reading'
  | 'Writing'
  | 'Listening';

export interface StoredVirtualRoomPrefs {
  accent?: AccentCode;
  roomMood?: 'lab' | 'daylight';
}

export interface StudentLearningPreferences {
  accent: AccentCode;
  accentSource: 'virtual_room' | 'speaking_session' | 'default';
  roomMood: 'lab' | 'daylight';
  roomMoodSource: 'virtual_room' | 'fluentra_theme';
  autoSpeak: boolean;
  voiceSpeedMode: 'instant' | 'studio';
  focusSkill: LearningFocusSkill;
  recommendedObjectId: RoomObjectId;
  preferredTopics: string[];
  leaderboardOptIn: boolean;
  dueVocabCount: number;
  pendingAssignmentsCount: number;
}

export interface RecognizedStudentContext {
  uid: string;
  authVerified: boolean;
  authProviderId: string;
  emailVerified: boolean;
  email: string;
  fullName: string;
  displayName: string;
  firstName: string;
  cefrLevel: CefrLevel;
  xp: number;
  streakDays: number;
  lessonsCompleted: number;
  preferences: StudentLearningPreferences;
  recognizedAtIso: string;
  profileSource: 'firestore_live' | 'firestore_cache' | 'session_profile';
}

export interface StudentRecognitionHints {
  speakingSessions?: SpeakingSession[];
  progressRecords?: ProgressRecord[];
  vocabWords?: VocabWord[];
  writingSubmissions?: WritingSubmission[];
  assignments?: Assignment[];
}

const VALID_CEFR_SET = new Set<CefrLevel>(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
const ROOM_PREFS_PREFIX = 'fluentra_virtual_room_prefs_';

export function normalizeRecognizedCefr(
  rawLevel: unknown,
  fallback: CefrLevel = 'B1'
): CefrLevel {
  if (typeof rawLevel === 'string') {
    const upper = rawLevel.trim().toUpperCase() as CefrLevel;
    if (VALID_CEFR_SET.has(upper)) {
      return upper;
    }
  }
  return VALID_CEFR_SET.has(fallback) ? fallback : 'B1';
}

export function extractStudentFirstName(displayName: string, email?: string): string {
  const cleaned = displayName.trim().replace(/\s+/g, ' ');
  if (cleaned) {
    const first = cleaned.split(' ')[0];
    if (first) return first.slice(0, 28);
  }
  if (email && email.includes('@')) {
    const prefix = email.split('@')[0]?.replace(/[._-]+/g, ' ').trim();
    if (prefix) {
      const token = prefix.split(' ')[0];
      if (token) {
        return token.charAt(0).toUpperCase() + token.slice(1, 28);
      }
    }
  }
  return 'Explorer';
}

export function formatAuthProviderLabel(providerId: string): string {
  if (providerId === 'google.com') return 'Google Sign-In';
  if (providerId === 'password') return 'Email & Password';
  return providerId || 'Fluentra Auth';
}

export function readVirtualRoomPreferences(uid: string): StoredVirtualRoomPrefs {
  if (typeof window === 'undefined' || !uid) return {};
  try {
    const raw = window.localStorage.getItem(`${ROOM_PREFS_PREFIX}${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredVirtualRoomPrefs;
    const out: StoredVirtualRoomPrefs = {};
    if (parsed.accent === 'en-US' || parsed.accent === 'en-GB') {
      out.accent = parsed.accent;
    }
    if (parsed.roomMood === 'lab' || parsed.roomMood === 'daylight') {
      out.roomMood = parsed.roomMood;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveVirtualRoomPreferences(
  uid: string,
  patch: StoredVirtualRoomPrefs
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const existing = readVirtualRoomPreferences(uid);
    const merged: StoredVirtualRoomPrefs = { ...existing, ...patch };
    window.localStorage.setItem(`${ROOM_PREFS_PREFIX}${uid}`, JSON.stringify(merged));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function readSavedSpeakingTopics(uid: string): string[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`fluentra_ai_coach_topics_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      .slice(0, 6);
  } catch {
    return [];
  }
}

export function resolveStudentLearningPreferences(params: {
  profile: Pick<UserProfile, 'uid' | 'leaderboardOptIn'>;
  themePreference: ThemeId;
  virtualRoomPrefs: StoredVirtualRoomPrefs;
  coachSnapshot: CoachSessionSnapshot | null;
  savedTopics: string[];
  speakingSessions: SpeakingSession[];
  progressRecords: ProgressRecord[];
  vocabWords: VocabWord[];
  writingSubmissions: WritingSubmission[];
  assignments: Assignment[];
}): StudentLearningPreferences {
  const {
    profile,
    themePreference,
    virtualRoomPrefs,
    coachSnapshot,
    savedTopics,
    speakingSessions,
    progressRecords,
    vocabWords,
    writingSubmissions,
    assignments,
  } = params;

  const sortedSessions = [...speakingSessions].sort((a, b) => {
    const da = toJsDate(a.endedAt || a.createdAt)?.getTime() || 0;
    const dbTime = toJsDate(b.endedAt || b.createdAt)?.getTime() || 0;
    return dbTime - da;
  });

  // 1. Resolve Accent Preference
  let accent: AccentCode = 'en-US';
  let accentSource: StudentLearningPreferences['accentSource'] = 'default';
  if (virtualRoomPrefs.accent === 'en-US' || virtualRoomPrefs.accent === 'en-GB') {
    accent = virtualRoomPrefs.accent;
    accentSource = 'virtual_room';
  } else if (coachSnapshot?.accent === 'en-US' || coachSnapshot?.accent === 'en-GB') {
    accent = coachSnapshot.accent;
    accentSource = 'speaking_session';
  } else if (sortedSessions[0]?.accent === 'en-US' || sortedSessions[0]?.accent === 'en-GB') {
    accent = sortedSessions[0].accent;
    accentSource = 'speaking_session';
  }

  // 2. Resolve Lab Atmosphere from Virtual Room override or Fluentra global theme
  let roomMood: 'lab' | 'daylight' = themePreference === 'light' ? 'daylight' : 'lab';
  let roomMoodSource: StudentLearningPreferences['roomMoodSource'] = 'fluentra_theme';
  if (virtualRoomPrefs.roomMood === 'lab' || virtualRoomPrefs.roomMood === 'daylight') {
    roomMood = virtualRoomPrefs.roomMood;
    roomMoodSource = 'virtual_room';
  }

  // 3. Resolve Due Vocab, Pending Assignments, and Focus Skill / Station
  const todayKey = toLocalDateKey(new Date());
  const dueVocabCount = vocabWords.filter(
    (w) => !w.nextReviewDate || w.nextReviewDate <= todayKey || w.masteryLevel < 3
  ).length;
  const pendingAssignmentsCount = assignments.filter(
    (a) => a.status !== 'completed'
  ).length;

  const categoryCounts: Record<LearningFocusSkill, number> = {
    Speaking: sortedSessions.length,
    Vocabulary: vocabWords.length,
    Reading: progressRecords.filter((p) => p.category === 'reading').length,
    Writing: writingSubmissions.length,
    Listening: progressRecords.filter((p) => p.category === 'listening').length,
  };

  let focusSkill: LearningFocusSkill = 'Speaking';
  let recommendedObjectId: RoomObjectId = 'desk';

  if (dueVocabCount > 0) {
    focusSkill = 'Vocabulary';
    recommendedObjectId = 'bookshelf';
  } else if (pendingAssignmentsCount > 0) {
    focusSkill = 'Reading';
    recommendedObjectId = 'whiteboard';
  } else {
    let topSkill: LearningFocusSkill = 'Speaking';
    let topCount = -1;
    (Object.keys(categoryCounts) as LearningFocusSkill[]).forEach((skill) => {
      if (categoryCounts[skill] > topCount) {
        topCount = categoryCounts[skill];
        topSkill = skill;
      }
    });
    if (topCount > 0) {
      focusSkill = topSkill;
      if (topSkill === 'Speaking') recommendedObjectId = 'speaker';
      else if (topSkill === 'Vocabulary') recommendedObjectId = 'bookshelf';
      else if (topSkill === 'Writing') recommendedObjectId = 'desk';
      else if (topSkill === 'Listening') recommendedObjectId = 'globe';
      else recommendedObjectId = 'whiteboard';
    }
  }

  const topicSet = new Set<string>();
  for (const t of savedTopics) {
    if (t.trim()) topicSet.add(t.trim());
  }
  for (const s of sortedSessions) {
    if (s.scenarioTitle && s.scenarioTitle.trim()) {
      topicSet.add(s.scenarioTitle.trim());
    }
    if (topicSet.size >= 4) break;
  }

  return {
    accent,
    accentSource,
    roomMood,
    roomMoodSource,
    autoSpeak: coachSnapshot?.autoSpeak ?? true,
    voiceSpeedMode: coachSnapshot?.voiceSpeedMode ?? 'instant',
    focusSkill,
    recommendedObjectId,
    preferredTopics: Array.from(topicSet).slice(0, 4),
    leaderboardOptIn: Boolean(profile.leaderboardOptIn),
    dueVocabCount,
    pendingAssignmentsCount,
  };
}

async function waitForVerifiedAuthUser(): Promise<User> {
  if (typeof (auth as { authStateReady?: () => Promise<void> }).authStateReady === 'function') {
    await (auth as { authStateReady: () => Promise<void> }).authStateReady();
  }

  if (auth.currentUser) {
    return auth.currentUser;
  }

  return await new Promise<User>((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      unsub();
      reject(new Error('Active Fluentra authentication session could not be verified.'));
    }, 3500);

    const unsub = onAuthStateChanged(auth, (user) => {
      if (settled) return;
      if (user) {
        settled = true;
        window.clearTimeout(timer);
        unsub();
        resolve(user);
      }
    });
  });
}

function isOfflineReadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return msg.includes('offline') || msg.includes('unavailable') || msg.includes('network');
}

export async function recognizeAuthenticatedStudent(
  fallbackStudent: UserProfile,
  hints: StudentRecognitionHints = {}
): Promise<RecognizedStudentContext> {
  // 1. Identify student strictly from trusted Firebase Auth session
  const authUser = await waitForVerifiedAuthUser();
  const trustedUid = authUser.uid;
  if (!trustedUid) {
    throw new Error('Authenticated user ID is unavailable.');
  }
  if (fallbackStudent?.uid && fallbackStudent.uid !== trustedUid) {
    throw new Error('Authenticated session mismatch detected. Please refresh or sign in again.');
  }

  // 2. Retrieve existing student profile from Firestore `/users/{uid}`
  const userRef = doc(db, 'users', trustedUid);
  let resolvedProfile: UserProfile = fallbackStudent;
  let profileSource: RecognizedStudentContext['profileSource'] = 'session_profile';

  try {
    const liveSnap = await getDoc(userRef);
    if (liveSnap.exists()) {
      resolvedProfile = liveSnap.data() as UserProfile;
      profileSource = 'firestore_live';
    }
  } catch (err) {
    if (!isOfflineReadError(err)) {
      handleFirestoreError(err, OperationType.GET, `users/${trustedUid}`);
    }
    try {
      const cachedSnap = await getDocFromCache(userRef);
      if (cachedSnap.exists()) {
        resolvedProfile = cachedSnap.data() as UserProfile;
        profileSource = 'firestore_cache';
      }
    } catch {
      profileSource = 'session_profile';
    }
  }

  // 3. Retrieve any missing student activity / preferences from Firestore when not preloaded
  let speakingSessions = hints.speakingSessions;
  if (!speakingSessions) {
    try {
      const spkSnap = await getDocs(
        query(
          collection(db, 'speakingSessions'),
          where('studentId', '==', trustedUid),
          limit(10)
        )
      );
      speakingSessions = spkSnap.docs.map((d) => d.data() as SpeakingSession);
    } catch (err) {
      if (!isOfflineReadError(err)) {
        handleFirestoreError(err, OperationType.LIST, 'speakingSessions');
      }
      speakingSessions = [];
    }
  }

  let vocabWords = hints.vocabWords;
  if (!vocabWords) {
    try {
      const vocabSnap = await getDocs(
        query(
          collection(db, 'vocabWords'),
          where('studentId', '==', trustedUid),
          limit(25)
        )
      );
      vocabWords = vocabSnap.docs.map((d) => d.data() as VocabWord);
    } catch (err) {
      if (!isOfflineReadError(err)) {
        handleFirestoreError(err, OperationType.LIST, 'vocabWords');
      }
      vocabWords = [];
    }
  }

  const displayName = (
    resolvedProfile.displayName ||
    authUser.displayName ||
    fallbackStudent.displayName ||
    extractStudentFirstName('', authUser.email || resolvedProfile.email)
  ).trim();
  const fullName = (authUser.displayName || displayName).trim();
  const firstName = extractStudentFirstName(displayName, authUser.email || resolvedProfile.email);
  const cefrLevel = normalizeRecognizedCefr(
    resolvedProfile.cefrLevel,
    fallbackStudent.cefrLevel
  );

  const preferences = resolveStudentLearningPreferences({
    profile: resolvedProfile,
    themePreference: getStoredTheme(),
    virtualRoomPrefs: readVirtualRoomPreferences(trustedUid),
    coachSnapshot: getCoachSessionSnapshot(trustedUid),
    savedTopics: readSavedSpeakingTopics(trustedUid),
    speakingSessions,
    progressRecords: hints.progressRecords || [],
    vocabWords,
    writingSubmissions: hints.writingSubmissions || [],
    assignments: hints.assignments || [],
  });

  return {
    uid: trustedUid,
    authVerified: true,
    authProviderId: authUser.providerData?.[0]?.providerId || 'password',
    emailVerified: Boolean(authUser.emailVerified),
    email: authUser.email || resolvedProfile.email || '',
    fullName,
    displayName,
    firstName,
    cefrLevel,
    xp: typeof resolvedProfile.xp === 'number' ? resolvedProfile.xp : fallbackStudent.xp || 0,
    streakDays:
      typeof resolvedProfile.streakDays === 'number'
        ? resolvedProfile.streakDays
        : fallbackStudent.streakDays || 1,
    lessonsCompleted:
      typeof resolvedProfile.lessonsCompleted === 'number'
        ? resolvedProfile.lessonsCompleted
        : fallbackStudent.lessonsCompleted || 0,
    preferences,
    recognizedAtIso: new Date().toISOString(),
    profileSource,
  };
}
