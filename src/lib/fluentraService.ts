import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type Transaction,
  type Unsubscribe,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { auth, db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';
import {
  BOOTSTRAP_TEACHER_EMAIL,
  clampString,
  createIdempotencyKey,
  LIMITS,
  requireDateKey,
  requireFiniteIntInRange,
  requireOptionalId,
  requireSafeAudioUrl,
  requireStringInBounds,
  requireValidAccent,
  requireValidCategory,
  requireValidCefr,
  requireValidEmail,
  requireValidGameMode,
  requireValidId,
  requireValidSpeakingStatus,
  requireValidSpeakingType,
  requireValidVocabPos,
  requireValidWritingType,
  sanitizeId,
  validateFillInGaps,
  validateFluentraverseCharacterConfig,
  validateQuizQuestions,
  validateTrueFalseQuestions,
  validateVocabularyNotes,
} from './validation';
import {
  computeHistoricalStreakFromDates,
  shiftLocalDateKey,
  toLocalDateKey,
} from './dateUtils';
import {
  Assignment,
  CefrLevel,
  FluentraverseCharacter,
  FluentraverseCharacterConfig,
  GameSession,
  LeaderboardEntry,
  LearningMaterial,
  ProgressRecord,
  SpeakingScenarioType,
  SpeakingSession,
  SpeakingSessionStatus,
  UserProfile,
  VocabPartOfSpeech,
  VocabWord,
  WritingSubmission,
  WritingType,
} from '../types';

function normalizeMaterial(raw: Partial<LearningMaterial>): LearningMaterial {
  return {
    id: raw.id || '',
    title: raw.title || '',
    category: raw.category || 'grammar',
    cefrLevel: raw.cefrLevel || 'B1',
    durationMinutes: raw.durationMinutes || 15,
    summary: raw.summary || '',
    lessonBody: raw.lessonBody || '',
    audioScript: raw.audioScript || '',
    defaultAccent: raw.defaultAccent === 'en-GB' ? 'en-GB' : 'en-US',
    audioUrl: raw.audioUrl || '',
    writingPrompt: raw.writingPrompt || '',
    keyExamples: Array.isArray(raw.keyExamples) ? raw.keyExamples : [],
    quizQuestions: Array.isArray(raw.quizQuestions) ? raw.quizQuestions : [],
    fillInGaps: Array.isArray(raw.fillInGaps) ? raw.fillInGaps : [],
    topic: raw.topic || '',
    writingType: raw.writingType || 'general',
    vocabularyNotes: Array.isArray(raw.vocabularyNotes) ? raw.vocabularyNotes : [],
    trueFalseQuestions: Array.isArray(raw.trueFalseQuestions)
      ? raw.trueFalseQuestions
      : [],
    isPublished: raw.isPublished ?? true,
    teacherId: raw.teacherId || '',
    teacherName: raw.teacherName || 'Teacher',
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export async function ensureUserProfile(
  firebaseUser: User,
  pendingDisplayName?: string,
  pendingCefr: CefrLevel = 'B1'
): Promise<UserProfile> {
  const uid = requireValidId(firebaseUser?.uid, 'user UID');
  const validatedPendingCefr = requireValidCefr(pendingCefr, 'CEFR level');

  const userRef = doc(db, 'users', uid);
  const teacherRef = doc(db, 'teachers', uid);

  const isBootstrapTeacher =
    firebaseUser.email?.toLowerCase() === BOOTSTRAP_TEACHER_EMAIL &&
    firebaseUser.emailVerified;

  const safeName = requireStringInBounds(
    pendingDisplayName ||
      firebaseUser.displayName ||
      firebaseUser.email?.split('@')[0] ||
      'Learner',
    'displayName',
    LIMITS.DISPLAY_NAME_MIN,
    LIMITS.DISPLAY_NAME_MAX
  );
  const safeEmail = requireValidEmail(
    firebaseUser.email || 'learner@fluentra.app',
    'email'
  );
  const todayKey = requireDateKey(toLocalDateKey(new Date()), 'lastActiveDate');

  try {
    try {
      const cachedSnap = await getDocFromCache(userRef);
      if (cachedSnap.exists()) {
        return cachedSnap.data() as UserProfile;
      }
    } catch {
      // Cache miss; fall back to single read before write transaction
    }

    const existingSnap = await getDoc(userRef);
    if (existingSnap.exists()) {
      return existingSnap.data() as UserProfile;
    }

    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (snap.exists()) {
        return snap.data() as UserProfile;
      }

      let isInTeachersRegistry = false;
      if (!isBootstrapTeacher) {
        try {
          const tSnap = await tx.get(teacherRef);
          isInTeachersRegistry = tSnap.exists();
        } catch {
          isInTeachersRegistry = false;
        }
      }

      const role = isBootstrapTeacher || isInTeachersRegistry ? 'teacher' : 'student';
      const newProfile: UserProfile = {
        uid,
        displayName: safeName,
        email: safeEmail,
        role,
        cefrLevel: role === 'teacher' ? 'C2' : validatedPendingCefr,
        xp: 0,
        streakDays: 1,
        longestStreak: 1,
        lastActiveDate: todayKey,
        lessonsCompleted: 0,
        claimedChallengeIds: [],
        leaderboardOptIn: false,
      };

      tx.set(userRef, {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return newProfile;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

export function subscribePublishedMaterials(
  teacherUid: string | null,
  isTeacher: boolean,
  isBootstrap: boolean,
  onData: (materials: LearningMaterial[]) => void
): Unsubscribe {
  if (isTeacher && isBootstrap) {
    return onSnapshot(
      collection(db, 'materials'),
      (snap) => {
        const items = snap.docs.map((d) =>
          normalizeMaterial(d.data() as Partial<LearningMaterial>)
        );
        items.sort((a, b) => a.title.localeCompare(b.title));
        onData(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'materials')
    );
  }

  if (isTeacher && teacherUid) {
    let pubItems: LearningMaterial[] = [];
    let ownItems: LearningMaterial[] = [];
    const mergeAndEmit = () => {
      const map = new Map<string, LearningMaterial>();
      for (const m of pubItems) map.set(m.id, m);
      for (const m of ownItems) map.set(m.id, m);
      const merged = Array.from(map.values()).sort((a, b) =>
        a.title.localeCompare(b.title)
      );
      onData(merged);
    };
    const u1 = onSnapshot(
      query(collection(db, 'materials'), where('isPublished', '==', true)),
      (snap) => {
        pubItems = snap.docs.map((d) =>
          normalizeMaterial(d.data() as Partial<LearningMaterial>)
        );
        mergeAndEmit();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'materials')
    );
    const u2 = onSnapshot(
      query(collection(db, 'materials'), where('teacherId', '==', teacherUid)),
      (snap) => {
        ownItems = snap.docs.map((d) =>
          normalizeMaterial(d.data() as Partial<LearningMaterial>)
        );
        mergeAndEmit();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'materials')
    );
    return () => {
      u1();
      u2();
    };
  }

  return onSnapshot(
    query(collection(db, 'materials'), where('isPublished', '==', true)),
    (snap) => {
      const items = snap.docs.map((d) =>
        normalizeMaterial(d.data() as Partial<LearningMaterial>)
      );
      items.sort((a, b) => a.title.localeCompare(b.title));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'materials')
  );
}

export function subscribeStudentAssignments(
  studentId: string,
  onData: (items: Assignment[]) => void
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, 'assignments'),
      where('studentId', '==', studentId),
      limit(300)
    ),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Assignment));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'assignments')
  );
}

export function subscribeTeacherAssignments(
  teacherId: string,
  isBootstrap: boolean,
  onData: (items: Assignment[]) => void
): Unsubscribe {
  const q = isBootstrap
    ? query(collection(db, 'assignments'), limit(1500))
    : query(
        collection(db, 'assignments'),
        where('teacherId', '==', teacherId),
        limit(1500)
      );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Assignment));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'assignments')
  );
}

export function subscribeStudentProgress(
  studentId: string,
  onData: (items: ProgressRecord[]) => void
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, 'progress'),
      where('studentId', '==', studentId),
      limit(500)
    ),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as ProgressRecord));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'progress')
  );
}

export function subscribeTeacherProgress(
  teacherId: string,
  isBootstrap: boolean,
  onData: (items: ProgressRecord[]) => void
): Unsubscribe {
  const q = isBootstrap
    ? query(collection(db, 'progress'), limit(2000))
    : query(
        collection(db, 'progress'),
        where('teacherId', '==', teacherId),
        limit(2000)
      );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as ProgressRecord));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'progress')
  );
}

export function subscribeStudentWritingSubmissions(
  studentId: string,
  onData: (items: WritingSubmission[]) => void
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, 'writingSubmissions'),
      where('studentId', '==', studentId),
      limit(300)
    ),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as WritingSubmission));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'writingSubmissions')
  );
}

export function subscribeTeacherWritingSubmissions(
  teacherId: string,
  isBootstrap: boolean,
  onData: (items: WritingSubmission[]) => void
): Unsubscribe {
  const q = isBootstrap
    ? query(collection(db, 'writingSubmissions'), limit(1000))
    : query(
        collection(db, 'writingSubmissions'),
        where('teacherId', '==', teacherId),
        limit(1000)
      );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as WritingSubmission));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'writingSubmissions')
  );
}

export function subscribeStudentsRoster(
  teacherId: string,
  isBootstrap: boolean,
  onData: (students: UserProfile[]) => void
): Unsubscribe {
  const q = isBootstrap
    ? query(collection(db, 'users'), where('role', '==', 'student'), limit(500))
    : query(
        collection(db, 'users'),
        where('assignedTeacherId', '==', teacherId),
        limit(500)
      );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as UserProfile)
        .filter((u) => u.role === 'student');
      list.sort((a, b) => a.displayName.localeCompare(b.displayName));
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'users')
  );
}

export function subscribeStudentGameSessions(
  studentId: string,
  onData: (sessions: GameSession[]) => void
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, 'gameSessions'),
      where('studentId', '==', studentId),
      limit(300)
    ),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as GameSession));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'gameSessions')
  );
}

export function subscribeTeacherGameSessions(
  isBootstrap: boolean,
  onData: (sessions: GameSession[]) => void
): Unsubscribe {
  if (!isBootstrap) {
    onData([]);
    return () => {};
  }
  return onSnapshot(
    query(collection(db, 'gameSessions'), limit(1000)),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as GameSession));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'gameSessions')
  );
}

export async function seedStarterCurriculum(
  teacher: UserProfile
): Promise<number> {
  const teacherUid = requireValidId(teacher?.uid, 'teacherId');
  if (teacher?.role !== 'teacher') {
    throw new Error('Only teachers can seed curriculum materials.');
  }

  if (auth.currentUser) {
    await auth.currentUser.getIdToken(true);
  }

  const safeTeacherName =
    clampString(teacher.displayName, LIMITS.DISPLAY_NAME_MAX) || 'Teacher';

  const { STARTER_CURRICULUM } = await import('../data/curriculumSeed');
  const validatedItems = STARTER_CURRICULUM.map((item) => {
    const id = requireValidId(item.id, 'materialId');
    return {
      id,
      title: requireStringInBounds(item.title, 'title', LIMITS.TITLE_MIN, LIMITS.TITLE_MAX),
      category: requireValidCategory(item.category),
      cefrLevel: requireValidCefr(item.cefrLevel, 'material CEFR level'),
      durationMinutes: requireFiniteIntInRange(item.durationMinutes, 'durationMinutes', 1, 240),
      summary: requireStringInBounds(item.summary, 'summary', LIMITS.SUMMARY_MIN, LIMITS.SUMMARY_MAX),
      lessonBody: requireStringInBounds(item.lessonBody, 'lessonBody', LIMITS.LESSON_BODY_MIN, LIMITS.LESSON_BODY_MAX),
      audioScript: clampString(item.audioScript || '', LIMITS.AUDIO_SCRIPT_MAX),
      defaultAccent: requireValidAccent(item.defaultAccent === 'en-GB' ? 'en-GB' : 'en-US'),
      audioUrl: requireSafeAudioUrl(item.audioUrl),
      writingPrompt: clampString(item.writingPrompt || '', LIMITS.WRITING_PROMPT_MAX),
      keyExamples: item.keyExamples.slice(0, LIMITS.EXAMPLES_MAX),
      quizQuestions: validateQuizQuestions(item.quizQuestions || []),
      fillInGaps: validateFillInGaps(item.fillInGaps || []),
      topic: clampString(item.topic || '', LIMITS.TOPIC_MAX),
      writingType: requireValidWritingType(item.writingType || 'general'),
      vocabularyNotes: validateVocabularyNotes(item.vocabularyNotes || []),
      trueFalseQuestions: validateTrueFalseQuestions(item.trueFalseQuestions || []),
      isPublished: Boolean(item.isPublished),
    };
  });

  const existingIds = new Set<string>();
  try {
    const existingSnap = await getDocs(collection(db, 'materials'));
    for (const snap of existingSnap.docs) {
      existingIds.add(snap.id);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'materials');
  }

  const BATCH_CHUNK_SIZE = 450;
  try {
    for (let i = 0; i < validatedItems.length; i += BATCH_CHUNK_SIZE) {
      const chunk = validatedItems.slice(i, i + BATCH_CHUNK_SIZE);
      const batch = writeBatch(db);

      for (const item of chunk) {
        const ref = doc(db, 'materials', item.id);
        const { id: _id, ...mutableCore } = item;
        const mutableFields = {
          ...mutableCore,
          updatedAt: serverTimestamp(),
        };

        if (existingIds.has(item.id)) {
          batch.update(ref, mutableFields);
        } else {
          batch.set(ref, {
            id: item.id,
            ...mutableFields,
            teacherId: teacherUid,
            teacherName: safeTeacherName,
            createdAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
    }
    return validatedItems.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'materials');
  }
}

export async function createOrUpdateMaterial(
  teacher: UserProfile,
  material: Omit<
    LearningMaterial,
    'teacherId' | 'teacherName' | 'createdAt' | 'updatedAt'
  >,
  isNew: boolean
): Promise<void> {
  const teacherUid = requireValidId(teacher?.uid, 'teacherId');
  if (teacher?.role !== 'teacher') {
    throw new Error('Only teachers can create or edit learning materials.');
  }
  const id = requireValidId(material?.id, 'materialId');
  const title = requireStringInBounds(
    material.title,
    'title',
    LIMITS.TITLE_MIN,
    LIMITS.TITLE_MAX
  );
  const category = requireValidCategory(material.category);
  const cefrLevel = requireValidCefr(material.cefrLevel, 'material CEFR level');
  const durationMinutes = requireFiniteIntInRange(
    material.durationMinutes,
    'durationMinutes',
    1,
    240
  );
  const summary = requireStringInBounds(
    material.summary,
    'summary',
    LIMITS.SUMMARY_MIN,
    LIMITS.SUMMARY_MAX
  );
  const lessonBody = requireStringInBounds(
    material.lessonBody,
    'lessonBody',
    LIMITS.LESSON_BODY_MIN,
    LIMITS.LESSON_BODY_MAX
  );
  const defaultAccent = requireValidAccent(material.defaultAccent ?? 'en-US');
  const writingType = requireValidWritingType(material.writingType ?? 'general');
  const quizQuestions = validateQuizQuestions(material.quizQuestions ?? []);
  const fillInGaps = validateFillInGaps(material.fillInGaps ?? []);
  const vocabularyNotes = validateVocabularyNotes(material.vocabularyNotes ?? []);
  const trueFalseQuestions = validateTrueFalseQuestions(
    material.trueFalseQuestions ?? []
  );

  const ref = doc(db, 'materials', id);
  const payload = {
    id,
    title,
    category,
    cefrLevel,
    durationMinutes,
    summary,
    lessonBody,
    audioScript: clampString(material.audioScript || '', LIMITS.AUDIO_SCRIPT_MAX),
    defaultAccent,
    audioUrl: requireSafeAudioUrl(material.audioUrl),
    writingPrompt: clampString(
      material.writingPrompt || '',
      LIMITS.WRITING_PROMPT_MAX
    ),
    keyExamples: (Array.isArray(material.keyExamples) ? material.keyExamples : [])
      .map((e) => clampString(e, 300))
      .filter(Boolean)
      .slice(0, LIMITS.EXAMPLES_MAX),
    quizQuestions,
    fillInGaps,
    topic: clampString(material.topic || '', LIMITS.TOPIC_MAX),
    writingType,
    vocabularyNotes,
    trueFalseQuestions,
    isPublished: Boolean(material.isPublished),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(ref, {
        ...payload,
        teacherId: teacherUid,
        teacherName:
          clampString(teacher.displayName, LIMITS.DISPLAY_NAME_MAX) ||
          'Teacher',
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(
      err,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `materials/${id}`
    );
  }
}

export async function removeMaterial(materialId: string): Promise<void> {
  const id = requireValidId(materialId, 'materialId');
  try {
    await deleteDoc(doc(db, 'materials', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `materials/${id}`);
  }
}

export async function assignMaterialToStudent(params: {
  teacher: UserProfile;
  student: UserProfile;
  material: LearningMaterial;
  dueDate: string;
  teacherNote: string;
  idempotencyKey?: string;
}): Promise<void> {
  const teacherId = requireValidId(params?.teacher?.uid, 'teacherId');
  if (params.teacher.role !== 'teacher') {
    throw new Error('Only teachers can assign materials.');
  }
  const studentId = requireValidId(params?.student?.uid, 'studentId');
  const materialId = requireValidId(params?.material?.id, 'materialId');
  requireValidCefr(params.material.cefrLevel, 'material CEFR level');
  const materialTitle = requireStringInBounds(
    params.material.title,
    'materialTitle',
    LIMITS.TITLE_MIN,
    LIMITS.TITLE_MAX
  );
  const dueDate = requireStringInBounds(
    params.dueDate,
    'dueDate',
    LIMITS.DUE_DATE_MIN,
    LIMITS.DUE_DATE_MAX
  );

  const suffix = params.idempotencyKey
    ? sanitizeId(params.idempotencyKey)
    : `${Date.now()}`;
  const id = requireValidId(
    sanitizeId(`asgn_${studentId}_${materialId}_${suffix}`),
    'assignmentId'
  );
  const ref = doc(db, 'assignments', id);
  const rawMaxScore =
    params.material.category === 'writing'
      ? 100
      : (params.material.quizQuestions?.length || 0) +
        (params.material.fillInGaps?.length || 0) +
        (params.material.trueFalseQuestions?.length || 0);
  const maxScore = requireFiniteIntInRange(rawMaxScore, 'maxScore', 0, 1000);

  try {
    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(ref);
      if (existingSnap.exists()) {
        return;
      }

      tx.set(ref, {
        id,
        studentId,
        studentName:
          clampString(params.student.displayName, LIMITS.DISPLAY_NAME_MAX) ||
          'Learner',
        teacherId,
        teacherName:
          clampString(params.teacher.displayName, LIMITS.DISPLAY_NAME_MAX) ||
          'Teacher',
        materialId,
        materialTitle,
        dueDate,
        status: 'assigned',
        score: 0,
        maxScore,
        teacherNote: clampString(params.teacherNote, LIMITS.TEACHER_NOTE_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `assignments/${id}`);
  }
}

export async function updateAssignment(
  assignmentId: string,
  updates: { dueDate: string; teacherNote: string }
): Promise<void> {
  const id = requireValidId(assignmentId, 'assignmentId');
  const dueDate = requireStringInBounds(
    updates?.dueDate,
    'dueDate',
    LIMITS.DUE_DATE_MIN,
    LIMITS.DUE_DATE_MAX
  );
  try {
    await updateDoc(doc(db, 'assignments', id), {
      dueDate,
      teacherNote: clampString(updates.teacherNote, LIMITS.TEACHER_NOTE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `assignments/${id}`);
  }
}

export async function removeAssignment(assignmentId: string): Promise<void> {
  const id = requireValidId(assignmentId, 'assignmentId');
  try {
    await deleteDoc(doc(db, 'assignments', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `assignments/${id}`);
  }
}

function applyLeaderboardInTransaction(
  tx: Transaction,
  uid: string,
  fallbackStudent: UserProfile,
  liveUser: Partial<UserProfile> | undefined,
  lbRef: DocumentReference<DocumentData>,
  lbSnap: DocumentSnapshot<DocumentData>,
  overrides?: Partial<{
    displayName: string;
    cefrLevel: CefrLevel;
    xp: number;
    streakDays: number;
    longestStreak: number;
    lessonsCompleted: number;
    optedIn: boolean;
  }>
): void {
  const optedIn =
    overrides?.optedIn ??
    Boolean(liveUser?.leaderboardOptIn ?? fallbackStudent.leaderboardOptIn);
  if (!optedIn && !lbSnap.exists()) return;

  const cefrLevel = requireValidCefr(
    overrides?.cefrLevel ?? liveUser?.cefrLevel ?? fallbackStudent.cefrLevel,
    'leaderboard CEFR level'
  );
  const xp = requireFiniteIntInRange(
    overrides?.xp ?? liveUser?.xp ?? fallbackStudent.xp ?? 0,
    'xp',
    0,
    1000000
  );
  const streakDays = requireFiniteIntInRange(
    overrides?.streakDays ?? liveUser?.streakDays ?? fallbackStudent.streakDays ?? 0,
    'streakDays',
    0,
    10000
  );
  const longestStreak = requireFiniteIntInRange(
    Math.max(
      streakDays,
      overrides?.longestStreak ??
        liveUser?.longestStreak ??
        fallbackStudent.longestStreak ??
        streakDays
    ),
    'longestStreak',
    streakDays,
    10000
  );
  const lessonsCompleted = requireFiniteIntInRange(
    overrides?.lessonsCompleted ??
      liveUser?.lessonsCompleted ??
      fallbackStudent.lessonsCompleted ??
      0,
    'lessonsCompleted',
    0,
    10000
  );
  const displayName =
    clampString(
      overrides?.displayName ?? liveUser?.displayName ?? fallbackStudent.displayName,
      LIMITS.DISPLAY_NAME_MAX
    ) || 'Learner';

  const mutableFields = {
    displayName,
    cefrLevel,
    xp,
    streakDays,
    longestStreak,
    lessonsCompleted,
    optedIn,
    updatedAt: serverTimestamp(),
  };

  if (lbSnap.exists()) {
    tx.update(lbRef, mutableFields);
  } else {
    tx.set(lbRef, {
      uid,
      ...mutableFields,
    });
  }
}

export async function updateUserDisplayName(
  uid: string,
  displayName: string
): Promise<void> {
  const safeUid = requireValidId(uid, 'user UID');
  const cleaned = requireStringInBounds(
    displayName,
    'displayName',
    2,
    LIMITS.DISPLAY_NAME_MAX
  );
  const userRef = doc(db, 'users', safeUid);
  const lbRef = doc(db, 'leaderboard', safeUid);

  try {
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        throw new Error('User profile not found.');
      }
      const lbSnap = await tx.get(lbRef);

      tx.update(userRef, {
        displayName: cleaned,
        updatedAt: serverTimestamp(),
      });
      if (lbSnap.exists()) {
        tx.update(lbRef, {
          displayName: cleaned,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${safeUid}`);
  }
}

export async function updateStudentCefrLevel(
  studentUid: string,
  cefrLevel: CefrLevel,
  teacherUid: string
): Promise<void> {
  const validStudentUid = requireValidId(studentUid, 'studentId');
  const validCefr = requireValidCefr(cefrLevel, 'CEFR level');
  const validTeacherUid = requireValidId(teacherUid, 'teacherId');

  const userRef = doc(db, 'users', validStudentUid);
  const lbRef = doc(db, 'leaderboard', validStudentUid);

  try {
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        throw new Error('Student profile not found.');
      }
      const lbSnap = await tx.get(lbRef);

      tx.update(userRef, {
        cefrLevel: validCefr,
        assignedTeacherId: validTeacherUid,
        updatedAt: serverTimestamp(),
      });
      if (lbSnap.exists()) {
        tx.update(lbRef, {
          cefrLevel: validCefr,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${validStudentUid}`);
  }
}

export async function submitLessonAssessment(params: {
  student: UserProfile;
  material: LearningMaterial;
  answers: number[];
  gapAnswers: string[];
  score: number;
  maxScore: number;
  existingProgress?: ProgressRecord;
  matchingAssignment?: Assignment;
}): Promise<number> {
  const {
    student,
    material,
    answers,
    gapAnswers,
    score,
    maxScore,
    matchingAssignment,
  } = params;

  const studentId = requireValidId(student?.uid, 'studentId');
  const materialId = requireValidId(material?.id, 'materialId');
  const cefrLevel = requireValidCefr(material?.cefrLevel, 'material CEFR level');
  const category = requireValidCategory(material?.category);
  const materialTitle = requireStringInBounds(
    material?.title,
    'materialTitle',
    LIMITS.TITLE_MIN,
    LIMITS.TITLE_MAX
  );
  const teacherId = requireOptionalId(
    student.assignedTeacherId || material.teacherId || '',
    'teacherId'
  );
  const assignmentId = matchingAssignment
    ? requireValidId(matchingAssignment.id, 'assignmentId')
    : null;

  const validMaxScore = requireFiniteIntInRange(maxScore, 'maxScore', 1, 1000);
  const validScore = requireFiniteIntInRange(score, 'score', 0, validMaxScore);

  if (!Array.isArray(answers)) {
    throw new Error('Invalid answers: expected an array.');
  }
  const expectedQuizCount = material.quizQuestions?.length || 0;
  if (expectedQuizCount > 0 && answers.length !== expectedQuizCount) {
    throw new Error('Please answer all quiz questions before submitting.');
  }
  const validatedAnswers = answers.slice(0, LIMITS.QUIZ_MAX).map((ans, idx) =>
    requireFiniteIntInRange(ans, `answer ${idx + 1}`, 0, 10)
  );

  if (!Array.isArray(gapAnswers)) {
    throw new Error('Invalid gapAnswers: expected an array.');
  }
  const expectedGapCount = material.fillInGaps?.length || 0;
  if (expectedGapCount > 0 && gapAnswers.length !== expectedGapCount) {
    throw new Error('Please complete all fill-in-the-gap blanks before submitting.');
  }
  const validatedGapAnswers = gapAnswers
    .slice(0, LIMITS.GAPS_MAX)
    .map((g, idx) => requireStringInBounds(g, `gap answer ${idx + 1}`, 1, 80));

  const progressId = requireValidId(
    sanitizeId(`${studentId}_${materialId}`),
    'progressId'
  );
  const progressRef = doc(db, 'progress', progressId);
  const userRef = doc(db, 'users', studentId);
  const lbRef = doc(db, 'leaderboard', studentId);
  const asgnRef = assignmentId ? doc(db, 'assignments', assignmentId) : null;

  const xpEarned = Math.min(5000, Math.max(0, 40 + validScore * 20));
  const todayKey = requireDateKey(toLocalDateKey(new Date()), 'lastActiveDate');

  try {
    return await runTransaction(db, async (tx) => {
      const progSnap = await tx.get(progressRef);
      const userSnap = await tx.get(userRef);
      const asgnSnap = asgnRef ? await tx.get(asgnRef) : null;
      const lbSnap = await tx.get(lbRef);

      if (!userSnap.exists()) {
        throw new Error('Student profile not found.');
      }

      const alreadyCompleted =
        progSnap.exists() && progSnap.data()?.status === 'completed';

      if (alreadyCompleted) {
        if (asgnRef && asgnSnap?.exists() && asgnSnap.data()?.status !== 'completed') {
          tx.update(asgnRef, {
            status: 'completed',
            score: validScore,
            maxScore: validMaxScore,
            updatedAt: serverTimestamp(),
          });
        }
        return 0;
      }

      const liveUser = userSnap.data() as UserProfile;
      const nextXp = Math.min(1000000, (liveUser.xp || 0) + xpEarned);
      const nextLessons = Math.min(10000, (liveUser.lessonsCompleted || 0) + 1);

      if (progSnap.exists()) {
        tx.update(progressRef, {
          status: 'completed',
          score: validScore,
          maxScore: validMaxScore,
          xpEarned,
          answers: validatedAnswers,
          gapAnswers: validatedGapAnswers,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(progressRef, {
          id: progressId,
          studentId,
          studentName:
            clampString(liveUser.displayName || student.displayName, LIMITS.DISPLAY_NAME_MAX) ||
            'Learner',
          teacherId,
          materialId,
          materialTitle,
          category,
          cefrLevel,
          status: 'completed',
          score: validScore,
          maxScore: validMaxScore,
          xpEarned,
          answers: validatedAnswers,
          gapAnswers: validatedGapAnswers,
          teacherFeedback: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (asgnRef && asgnSnap?.exists() && asgnSnap.data()?.status !== 'completed') {
        tx.update(asgnRef, {
          status: 'completed',
          score: validScore,
          maxScore: validMaxScore,
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(userRef, {
        xp: nextXp,
        lessonsCompleted: nextLessons,
        lastActiveDate: todayKey,
        updatedAt: serverTimestamp(),
      });

      applyLeaderboardInTransaction(tx, studentId, student, liveUser, lbRef, lbSnap, {
        xp: nextXp,
        lessonsCompleted: nextLessons,
      });

      return xpEarned;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `progress/${progressId}`);
  }
}

export async function submitWritingAssignment(params: {
  student: UserProfile;
  material: LearningMaterial;
  responseText: string;
  matchingAssignment?: Assignment;
  writingType?: WritingType;
  aiScore?: number;
  aiFeedbackSummary?: string;
  idempotencyKey?: string;
}): Promise<void> {
  const {
    student,
    material,
    responseText,
    matchingAssignment,
    writingType,
    aiScore,
    aiFeedbackSummary,
    idempotencyKey,
  } = params;

  const studentId = requireValidId(student?.uid, 'studentId');
  const materialId = requireValidId(material?.id, 'materialId');
  const cefrLevel = requireValidCefr(material?.cefrLevel, 'material CEFR level');
  const materialTitle = requireStringInBounds(
    material?.title,
    'materialTitle',
    LIMITS.TITLE_MIN,
    LIMITS.TITLE_MAX
  );
  const teacherId = requireOptionalId(
    student.assignedTeacherId || material.teacherId || '',
    'teacherId'
  );
  const resolvedWritingType = requireValidWritingType(
    writingType || material.writingType || 'general'
  );
  const assignmentId = matchingAssignment
    ? requireValidId(matchingAssignment.id, 'assignmentId')
    : null;

  const cleaned = requireStringInBounds(
    responseText,
    'writing response',
    LIMITS.RESPONSE_TEXT_MIN,
    LIMITS.RESPONSE_TEXT_MAX
  );
  const words = requireFiniteIntInRange(
    cleaned.split(/\s+/).filter(Boolean).length,
    'wordCount',
    1,
    5000
  );

  const uniqueKey = idempotencyKey ? sanitizeId(idempotencyKey) : `${Date.now()}`;
  const id = requireValidId(
    sanitizeId(`write_${studentId}_${materialId}_${uniqueKey}`),
    'submissionId'
  );

  const docPayload: Record<string, unknown> = {
    id,
    studentId,
    studentName:
      clampString(student.displayName, LIMITS.DISPLAY_NAME_MAX) || 'Learner',
    teacherId,
    materialId,
    materialTitle,
    cefrLevel,
    responseText: cleaned,
    wordCount: words,
    status: 'submitted',
    score: 0,
    teacherFeedback: '',
    writingType: resolvedWritingType,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (aiScore !== undefined) {
    docPayload.aiScore = requireFiniteIntInRange(aiScore, 'aiScore', 0, 100);
  }
  if (aiFeedbackSummary) {
    docPayload.aiFeedbackSummary = clampString(
      aiFeedbackSummary,
      LIMITS.WRITING_FEEDBACK_MAX
    );
  }

  const subRef = doc(db, 'writingSubmissions', id);
  const userRef = doc(db, 'users', studentId);
  const lbRef = doc(db, 'leaderboard', studentId);
  const asgnRef = assignmentId ? doc(db, 'assignments', assignmentId) : null;
  const todayKey = requireDateKey(toLocalDateKey(new Date()), 'lastActiveDate');

  try {
    await runTransaction(db, async (tx) => {
      const subSnap = await tx.get(subRef);
      const userSnap = await tx.get(userRef);
      const asgnSnap = asgnRef ? await tx.get(asgnRef) : null;
      const lbSnap = await tx.get(lbRef);

      if (!userSnap.exists()) {
        throw new Error('Student profile not found.');
      }
      if (subSnap.exists()) {
        return;
      }

      const liveUser = userSnap.data() as UserProfile;
      const nextXp = Math.min(1000000, (liveUser.xp || 0) + 50);
      const nextLessons = Math.min(10000, (liveUser.lessonsCompleted || 0) + 1);

      tx.set(subRef, {
        ...docPayload,
        studentName:
          clampString(liveUser.displayName || student.displayName, LIMITS.DISPLAY_NAME_MAX) ||
          'Learner',
      });

      if (asgnRef && asgnSnap?.exists() && asgnSnap.data()?.status !== 'completed') {
        tx.update(asgnRef, {
          status: 'in_progress',
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(userRef, {
        xp: nextXp,
        lessonsCompleted: nextLessons,
        lastActiveDate: todayKey,
        updatedAt: serverTimestamp(),
      });

      applyLeaderboardInTransaction(tx, studentId, student, liveUser, lbRef, lbSnap, {
        xp: nextXp,
        lessonsCompleted: nextLessons,
      });
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `writingSubmissions/${id}`
    );
  }
}

export async function reviewWritingSubmission(params: {
  submissionId: string;
  score: number;
  feedback: string;
  teacherUid: string;
}): Promise<void> {
  const submissionId = requireValidId(params?.submissionId, 'submissionId');
  const teacherUid = requireValidId(params?.teacherUid, 'teacherId');
  const validScore = requireFiniteIntInRange(params?.score, 'score', 0, 100);
  const validFeedback = requireStringInBounds(
    params?.feedback,
    'teacherFeedback',
    1,
    LIMITS.WRITING_FEEDBACK_MAX
  );

  const ref = doc(db, 'writingSubmissions', submissionId);
  try {
    await updateDoc(ref, {
      status: 'reviewed',
      score: validScore,
      teacherFeedback: validFeedback,
      teacherId: teacherUid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `writingSubmissions/${submissionId}`
    );
  }
}

export async function addTeacherFeedback(
  progressId: string,
  feedback: string,
  teacherUid: string,
  adjustedScore?: number
): Promise<void> {
  const validProgressId = requireValidId(progressId, 'progressId');
  const validTeacherUid = requireValidId(teacherUid, 'teacherId');
  const cleanedFeedback = clampString(feedback, LIMITS.TEACHER_FEEDBACK_MAX);
  if (!cleanedFeedback && adjustedScore === undefined) {
    throw new Error('Provide either feedback text or an adjusted score.');
  }

  const ref = doc(db, 'progress', validProgressId);
  const updatePayload: Record<string, unknown> = {
    teacherFeedback: cleanedFeedback,
    teacherId: validTeacherUid,
    updatedAt: serverTimestamp(),
  };
  if (adjustedScore !== undefined) {
    updatePayload.score = requireFiniteIntInRange(
      adjustedScore,
      'adjustedScore',
      0,
      1000
    );
  }
  try {
    await updateDoc(ref, updatePayload);
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `progress/${validProgressId}`
    );
  }
}

export async function recordGameSession(params: {
  student: UserProfile;
  mode: 'classic' | 'timed' | 'mastery';
  score: number;
  roundReached: number;
  wordsSolved: number;
  accuracy: number;
  idempotencyKey?: string;
}): Promise<number> {
  const studentId = requireValidId(params?.student?.uid, 'studentId');
  const mode = requireValidGameMode(params?.mode);
  const score = requireFiniteIntInRange(params?.score, 'game score', 0, 1000000);
  const roundReached = requireFiniteIntInRange(
    params?.roundReached,
    'roundReached',
    1,
    100
  );
  const wordsSolved = requireFiniteIntInRange(
    params?.wordsSolved,
    'wordsSolved',
    0,
    500
  );
  const accuracy = requireFiniteIntInRange(params?.accuracy, 'accuracy', 0, 100);

  const uniqueKey = params.idempotencyKey
    ? sanitizeId(params.idempotencyKey)
    : `${Date.now()}`;
  const id = requireValidId(
    sanitizeId(`game_${studentId}_${uniqueKey}`),
    'gameSessionId'
  );
  const xpEarned = Math.min(
    5000,
    Math.max(10, Math.round(wordsSolved * 15 + score / 25))
  );

  const gameRef = doc(db, 'gameSessions', id);
  const userRef = doc(db, 'users', studentId);
  const lbRef = doc(db, 'leaderboard', studentId);
  const todayKey = requireDateKey(toLocalDateKey(new Date()), 'lastActiveDate');

  try {
    return await runTransaction(db, async (tx) => {
      const gameSnap = await tx.get(gameRef);
      const userSnap = await tx.get(userRef);
      const lbSnap = await tx.get(lbRef);

      if (!userSnap.exists()) {
        throw new Error('Student profile not found.');
      }
      if (gameSnap.exists()) {
        return 0;
      }

      const liveUser = userSnap.data() as UserProfile;
      const nextXp = Math.min(1000000, (liveUser.xp || 0) + xpEarned);

      tx.set(gameRef, {
        id,
        studentId,
        mode,
        score,
        roundReached,
        wordsSolved,
        accuracy,
        xpEarned,
        createdAt: serverTimestamp(),
      });

      tx.update(userRef, {
        xp: nextXp,
        lastActiveDate: todayKey,
        updatedAt: serverTimestamp(),
      });

      applyLeaderboardInTransaction(tx, studentId, params.student, liveUser, lbRef, lbSnap, {
        xp: nextXp,
      });

      return xpEarned;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `gameSessions/${id}`);
  }
}

export function subscribeStudentSpeakingSessions(
  studentId: string,
  onData: (sessions: SpeakingSession[]) => void
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, 'speakingSessions'),
      where('studentId', '==', studentId),
      limit(300)
    ),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as SpeakingSession));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'speakingSessions')
  );
}

export function subscribeTeacherSpeakingSessions(
  teacherId: string,
  isBootstrap: boolean,
  onData: (sessions: SpeakingSession[]) => void
): Unsubscribe {
  const q = isBootstrap
    ? query(collection(db, 'speakingSessions'), limit(1000))
    : query(
        collection(db, 'speakingSessions'),
        where('teacherId', '==', teacherId),
        limit(1000)
      );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as SpeakingSession));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'speakingSessions')
  );
}

export async function recordSpeakingSession(params: {
  student: UserProfile;
  sessionId?: string;
  scenarioId: string;
  scenarioTitle: string;
  scenarioType: SpeakingScenarioType;
  cefrLevel: CefrLevel;
  accent: 'en-US' | 'en-GB';
  turnsCount: number;
  startedAtMs?: number;
  duration?: number;
  transcript?: string;
  retainTranscript?: boolean;
  feedback?: string;
  status?: SpeakingSessionStatus;
  requestId?: string;
  grammarScore: number;
  vocabularyScore: number;
  pronunciationScore: number;
  fluencyScore: number;
  overallScore: number;
  summaryFeedback: string;
  idempotencyKey?: string;
}): Promise<number> {
  const studentUid = requireValidId(params?.student?.uid, 'studentUid');
  const teacherId = requireOptionalId(
    params?.student?.assignedTeacherId || '',
    'teacherId'
  );
  const scenarioId = requireValidId(
    sanitizeId(params?.scenarioId || ''),
    'scenarioId'
  );
  const scenarioTitle = requireStringInBounds(
    params?.scenarioTitle,
    'scenarioTitle',
    LIMITS.TITLE_MIN,
    LIMITS.TITLE_MAX
  );
  const scenarioType = requireValidSpeakingType(params?.scenarioType);
  const cefrLevel = requireValidCefr(params?.cefrLevel, 'CEFR level');
  const accent = requireValidAccent(params?.accent);
  const status = requireValidSpeakingStatus(params?.status ?? 'completed');
  const minTurns = status === 'completed' ? 1 : 0;
  const turnsCount = requireFiniteIntInRange(
    params?.turnsCount,
    'turnsCount',
    minTurns,
    100
  );
  const duration = requireFiniteIntInRange(
    params?.duration ?? 0,
    'duration',
    0,
    LIMITS.SPEAKING_DURATION_MAX
  );

  const fallbackStartedMs = Date.now() - duration * 1000;
  const rawStartedMs =
    typeof params?.startedAtMs === 'number' && Number.isFinite(params.startedAtMs)
      ? Math.round(params.startedAtMs)
      : fallbackStartedMs;
  const safeStartedMs = Math.min(
    Date.now() + 60_000,
    Math.max(946684800000, rawStartedMs)
  );

  const grammarScore = requireFiniteIntInRange(
    params?.grammarScore,
    'grammarScore',
    0,
    100
  );
  const vocabularyScore = requireFiniteIntInRange(
    params?.vocabularyScore,
    'vocabularyScore',
    0,
    100
  );
  const pronunciationScore = requireFiniteIntInRange(
    params?.pronunciationScore,
    'pronunciationScore',
    0,
    100
  );
  const fluencyScore = requireFiniteIntInRange(
    params?.fluencyScore,
    'fluencyScore',
    0,
    100
  );
  const overallScore = requireFiniteIntInRange(
    params?.overallScore,
    'overallScore',
    0,
    100
  );

  const rawRequestId =
    params.requestId || params.idempotencyKey || createIdempotencyKey('req');
  const requestId = requireValidId(sanitizeId(rawRequestId), 'requestId');

  const requestedSessionId = params.sessionId
    ? sanitizeId(params.sessionId)
    : '';
  const id = requireValidId(
    requestedSessionId.startsWith(`spk_${studentUid}_`)
      ? requestedSessionId
      : sanitizeId(`spk_${studentUid}_${requestedSessionId || requestId}`),
    'speakingSessionId'
  );

  const summaryFeedback = clampString(
    params.summaryFeedback,
    LIMITS.SPEAKING_SUMMARY_MAX
  );
  const feedback = clampString(
    params.feedback ?? summaryFeedback,
    LIMITS.SPEAKING_FEEDBACK_MAX
  );
  const transcript =
    params.retainTranscript === false
      ? ''
      : clampString(params.transcript ?? '', LIMITS.SPEAKING_TRANSCRIPT_MAX);

  const xpEarned =
    status === 'completed'
      ? Math.min(
          5000,
          Math.max(25, Math.round(turnsCount * 15 + overallScore * 0.5))
        )
      : 0;

  const sessionRef = doc(db, 'speakingSessions', id);
  const userRef = doc(db, 'users', studentUid);
  const lbRef = doc(db, 'leaderboard', studentUid);
  const todayKey = requireDateKey(toLocalDateKey(new Date()), 'lastActiveDate');

  try {
    return await runTransaction(db, async (tx) => {
      const sessionSnap = await tx.get(sessionRef);
      const userSnap = await tx.get(userRef);
      const lbSnap = await tx.get(lbRef);

      if (!userSnap.exists()) {
        throw new Error('Student profile not found.');
      }
      if (sessionSnap.exists()) {
        return 0;
      }

      const liveUser = userSnap.data() as UserProfile;
      const nextXp =
        status === 'completed'
          ? Math.min(1000000, (liveUser.xp || 0) + xpEarned)
          : liveUser.xp || 0;
      const nextLessons =
        status === 'completed'
          ? Math.min(10000, (liveUser.lessonsCompleted || 0) + 1)
          : liveUser.lessonsCompleted || 0;

      tx.set(sessionRef, {
        id,
        sessionId: id,
        studentId: studentUid,
        studentUid,
        studentName:
          clampString(
            liveUser.displayName || params.student.displayName,
            LIMITS.DISPLAY_NAME_MAX
          ) || 'Learner',
        teacherId,
        scenarioId,
        scenarioTitle,
        scenarioType,
        cefrLevel,
        accent,
        turnsCount,
        duration,
        grammarScore,
        vocabularyScore,
        pronunciationScore,
        fluencyScore,
        overallScore,
        summaryFeedback,
        feedback,
        transcript,
        status,
        requestId,
        xpEarned,
        startedAt: Timestamp.fromMillis(safeStartedMs),
        endedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });

      if (status === 'completed') {
        tx.update(userRef, {
          xp: nextXp,
          lessonsCompleted: nextLessons,
          lastActiveDate: todayKey,
          updatedAt: serverTimestamp(),
        });

        applyLeaderboardInTransaction(
          tx,
          studentUid,
          params.student,
          liveUser,
          lbRef,
          lbSnap,
          {
            xp: nextXp,
            lessonsCompleted: nextLessons,
          }
        );
      }

      return xpEarned;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `speakingSessions/${id}`);
  }
}

export async function promoteUserToTeacher(
  targetUser: UserProfile,
  adminUid: string
): Promise<void> {
  const targetUid = requireValidId(targetUser?.uid, 'target user UID');
  const grantedBy = requireValidId(adminUid, 'admin UID');
  const email = requireValidEmail(targetUser?.email, 'target user email');
  const displayName = requireStringInBounds(
    targetUser?.displayName,
    'displayName',
    LIMITS.DISPLAY_NAME_MIN,
    LIMITS.DISPLAY_NAME_MAX
  );

  const ref = doc(db, 'teachers', targetUid);
  try {
    await setDoc(ref, {
      uid: targetUid,
      email,
      displayName,
      grantedBy,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `teachers/${targetUid}`);
  }
}

export async function removeWritingSubmission(
  submissionId: string
): Promise<void> {
  const id = requireValidId(submissionId, 'submissionId');
  try {
    await deleteDoc(doc(db, 'writingSubmissions', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `writingSubmissions/${id}`);
  }
}

export async function removeProgressRecord(progressId: string): Promise<void> {
  const id = requireValidId(progressId, 'progressId');
  try {
    await deleteDoc(doc(db, 'progress', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `progress/${id}`);
  }
}

export async function syncStudentDailyStreak(
  student: UserProfile,
  activityDates: Date[]
): Promise<void> {
  const studentId = requireValidId(student?.uid, 'studentId');
  requireValidCefr(student?.cefrLevel, 'CEFR level');
  const todayKey = requireDateKey(toLocalDateKey(new Date()), 'lastActiveDate');
  const yesterdayKey = shiftLocalDateKey(todayKey, -1);
  const { longestFromHistory, consecutiveEndingYesterday } =
    computeHistoricalStreakFromDates(Array.isArray(activityDates) ? activityDates : []);

  const userRef = doc(db, 'users', studentId);
  const lbRef = doc(db, 'leaderboard', studentId);

  try {
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) return;
      const lbSnap = await tx.get(lbRef);

      const liveUser = userSnap.data() as UserProfile;
      let nextStreak = liveUser.streakDays || 1;
      if (liveUser.lastActiveDate === todayKey) {
        nextStreak = Math.max(1, liveUser.streakDays || 1, consecutiveEndingYesterday + 1);
      } else if (liveUser.lastActiveDate === yesterdayKey) {
        nextStreak = Math.max((liveUser.streakDays || 0) + 1, consecutiveEndingYesterday + 1);
      } else {
        nextStreak = Math.max(1, consecutiveEndingYesterday + 1);
      }

      const validStreak = requireFiniteIntInRange(nextStreak, 'streakDays', 1, 10000);
      const validLongest = requireFiniteIntInRange(
        Math.max(
          liveUser.longestStreak || 0,
          liveUser.streakDays || 0,
          validStreak,
          longestFromHistory
        ),
        'longestStreak',
        validStreak,
        10000
      );

      const needsUpdate =
        liveUser.lastActiveDate !== todayKey ||
        validStreak !== liveUser.streakDays ||
        validLongest !== (liveUser.longestStreak || 0);

      if (!needsUpdate) return;

      tx.update(userRef, {
        streakDays: validStreak,
        longestStreak: validLongest,
        lastActiveDate: todayKey,
        updatedAt: serverTimestamp(),
      });

      applyLeaderboardInTransaction(tx, studentId, student, liveUser, lbRef, lbSnap, {
        streakDays: validStreak,
        longestStreak: validLongest,
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${studentId}`);
  }
}

export async function claimWeeklyChallengeBonus(
  student: UserProfile,
  challengeId: string,
  bonusXp: number
): Promise<number> {
  const studentId = requireValidId(student?.uid, 'studentId');
  requireValidCefr(student?.cefrLevel, 'CEFR level');
  const safeChallengeId = requireValidId(challengeId, 'challengeId');
  const safeBonus = requireFiniteIntInRange(bonusXp, 'bonusXp', 10, 500);
  const todayKey = requireDateKey(toLocalDateKey(new Date()), 'lastActiveDate');

  const userRef = doc(db, 'users', studentId);
  const lbRef = doc(db, 'leaderboard', studentId);

  try {
    return await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        throw new Error('Student profile not found.');
      }
      const lbSnap = await tx.get(lbRef);

      const liveUser = userSnap.data() as UserProfile;
      const existingClaimed = Array.isArray(liveUser.claimedChallengeIds)
        ? liveUser.claimedChallengeIds
        : [];
      if (existingClaimed.includes(safeChallengeId)) {
        return 0;
      }

      const nextXp = Math.min(1000000, (liveUser.xp || 0) + safeBonus);
      const nextClaimed = [...existingClaimed, safeChallengeId].slice(
        -LIMITS.CLAIMED_CHALLENGES_MAX
      );

      tx.update(userRef, {
        xp: nextXp,
        claimedChallengeIds: nextClaimed,
        lastActiveDate: todayKey,
        updatedAt: serverTimestamp(),
      });

      applyLeaderboardInTransaction(tx, studentId, student, liveUser, lbRef, lbSnap, {
        xp: nextXp,
      });

      return safeBonus;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${studentId}`);
  }
}

export async function toggleLeaderboardOptIn(
  student: UserProfile,
  optedIn: boolean
): Promise<void> {
  const studentId = requireValidId(student?.uid, 'studentId');
  requireValidCefr(student?.cefrLevel, 'CEFR level');
  if (typeof optedIn !== 'boolean') {
    throw new Error('Invalid leaderboardOptIn: expected boolean.');
  }

  const userRef = doc(db, 'users', studentId);
  const lbRef = doc(db, 'leaderboard', studentId);

  try {
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        throw new Error('Student profile not found.');
      }
      const lbSnap = await tx.get(lbRef);
      const liveUser = userSnap.data() as UserProfile;

      tx.update(userRef, {
        leaderboardOptIn: optedIn,
        updatedAt: serverTimestamp(),
      });

      applyLeaderboardInTransaction(tx, studentId, student, liveUser, lbRef, lbSnap, {
        optedIn,
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${studentId}`);
  }
}

export function subscribeLeaderboard(
  onData: (entries: LeaderboardEntry[]) => void
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, 'leaderboard'),
      where('optedIn', '==', true),
      limit(300)
    ),
    (snap) => {
      const items = snap.docs.map((d) => d.data() as LeaderboardEntry);
      items.sort((a, b) => {
        if (b.xp !== a.xp) return b.xp - a.xp;
        if (b.streakDays !== a.streakDays) return b.streakDays - a.streakDays;
        return a.displayName.localeCompare(b.displayName);
      });
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'leaderboard')
  );
}

export function subscribeStudentVocabWords(
  studentId: string,
  onData: (words: VocabWord[]) => void
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, 'vocabWords'),
      where('studentId', '==', studentId),
      limit(500)
    ),
    (snap) => {
      const items = snap.docs.map((d) => d.data() as VocabWord);
      items.sort((a, b) => a.term.localeCompare(b.term));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'vocabWords')
  );
}

export async function addVocabWord(params: {
  student: UserProfile;
  term: string;
  partOfSpeech: VocabPartOfSpeech;
  definition: string;
  example: string;
  cefrLevel: CefrLevel;
  idempotencyKey?: string;
}): Promise<string> {
  const studentId = requireValidId(params?.student?.uid, 'studentId');
  const cleanTerm = requireStringInBounds(
    params?.term,
    'vocabulary term',
    1,
    LIMITS.VOCAB_TERM_MAX
  );
  const partOfSpeech = requireValidVocabPos(params?.partOfSpeech);
  const definition = requireStringInBounds(
    params?.definition,
    'definition',
    LIMITS.VOCAB_TEXT_MIN,
    LIMITS.VOCAB_TEXT_MAX
  );
  const example = requireStringInBounds(
    params?.example,
    'example sentence',
    LIMITS.VOCAB_TEXT_MIN,
    LIMITS.VOCAB_TEXT_MAX
  );
  const cefrLevel = requireValidCefr(params?.cefrLevel, 'CEFR level');

  const suffix = params.idempotencyKey
    ? sanitizeId(params.idempotencyKey)
    : `${cleanTerm.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}`;
  const id = requireValidId(
    sanitizeId(`vocab_${studentId}_${suffix}`),
    'wordId'
  );
  const ref = doc(db, 'vocabWords', id);
  const nextReview = requireDateKey(toLocalDateKey(new Date()), 'nextReviewDate');

  try {
    return await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(ref);
      if (existingSnap.exists()) {
        return id;
      }

      tx.set(ref, {
        id,
        studentId,
        term: cleanTerm,
        partOfSpeech,
        definition,
        example,
        cefrLevel,
        masteryLevel: 0,
        nextReviewDate: nextReview,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return id;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `vocabWords/${id}`);
  }
}

export async function updateVocabWordMastery(
  wordId: string,
  newMasteryLevel: number,
  nextReviewDate: string
): Promise<void> {
  const id = requireValidId(wordId, 'wordId');
  const validMastery = requireFiniteIntInRange(
    newMasteryLevel,
    'masteryLevel',
    0,
    5
  );
  const validReviewDate = requireDateKey(nextReviewDate, 'nextReviewDate');
  try {
    await updateDoc(doc(db, 'vocabWords', id), {
      masteryLevel: validMastery,
      nextReviewDate: validReviewDate,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `vocabWords/${id}`);
  }
}

export async function removeVocabWord(wordId: string): Promise<void> {
  const id = requireValidId(wordId, 'wordId');
  try {
    await deleteDoc(doc(db, 'vocabWords', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `vocabWords/${id}`);
  }
}

export async function getFluentraverseCharacter(
  uid: string
): Promise<FluentraverseCharacter | null> {
  const validUid = requireValidId(uid, 'uid');
  try {
    const snap = await getDoc(doc(db, 'fluentraverseCharacters', validUid));
    if (!snap.exists()) return null;
    return snap.data() as FluentraverseCharacter;
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.GET,
      `fluentraverseCharacters/${validUid}`
    );
  }
}

export function subscribeFluentraverseCharacter(
  uid: string,
  onData: (character: FluentraverseCharacter | null) => void
): Unsubscribe {
  const validUid = requireValidId(uid, 'uid');
  return onSnapshot(
    doc(db, 'fluentraverseCharacters', validUid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as FluentraverseCharacter) : null);
    },
    (err) =>
      handleFirestoreError(
        err,
        OperationType.GET,
        `fluentraverseCharacters/${validUid}`
      )
  );
}

export async function saveFluentraverseCharacter(
  student: UserProfile,
  config: FluentraverseCharacterConfig
): Promise<FluentraverseCharacter> {
  const studentUid = requireValidId(
    auth.currentUser?.uid || student?.uid,
    'uid'
  );
  const displayName =
    clampString(student?.displayName, LIMITS.DISPLAY_NAME_MAX) || 'Explorer';
  const validated = validateFluentraverseCharacterConfig(
    config as unknown as Record<string, unknown>
  );

  const charRef = doc(db, 'fluentraverseCharacters', studentUid);

  try {
    return await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(charRef);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data() as FluentraverseCharacter;
        const nextDoc: FluentraverseCharacter = {
          ...validated,
          uid: studentUid,
          displayName,
          createdAt: existingData.createdAt ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        tx.update(charRef, {
          ...validated,
          displayName,
          updatedAt: serverTimestamp(),
        });
        return nextDoc;
      }

      const createdDoc: FluentraverseCharacter = {
        ...validated,
        uid: studentUid,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      tx.set(charRef, createdDoc);
      return createdDoc;
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `fluentraverseCharacters/${studentUid}`
    );
  }
}

