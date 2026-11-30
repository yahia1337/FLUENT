import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Edit3,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Plus,
  Search,
  Send,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  addTeacherFeedback,
  assignMaterialToStudent,
  createOrUpdateMaterial,
  promoteUserToTeacher,
  removeAssignment,
  removeMaterial,
  removeWritingSubmission,
  reviewWritingSubmission,
  seedStarterCurriculum,
  subscribePublishedMaterials,
  subscribeStudentsRoster,
  subscribeTeacherAssignments,
  subscribeTeacherGameSessions,
  subscribeTeacherProgress,
  subscribeTeacherSpeakingSessions,
  subscribeTeacherWritingSubmissions,
  updateStudentCefrLevel,
} from '../lib/fluentraService';
import { uploadTeacherAudioFile } from '../lib/aiClient';
import {
  formatActivityDate,
  getLast7Days,
  toJsDate,
  toLocalDateKey,
} from '../lib/dateUtils';
import { BOOTSTRAP_TEACHER_EMAIL, createIdempotencyKey } from '../lib/validation';
import {
  AccentCode,
  Assignment,
  CefrLevel,
  FillInGapExercise,
  GameSession,
  LearningMaterial,
  MaterialCategory,
  ProgressRecord,
  QuizQuestion,
  ReadingTopic,
  SpeakingSession,
  TrueFalseQuestion,
  UserProfile,
  VocabularyNote,
  WritingSubmission,
  WritingType,
} from '../types';
import { RadialProgressRing, SkillIconBadge } from './SkillVisuals';
import { FluentraLogo } from './FluentraLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeSwitcher } from './ThemeSwitcher';
import {
  buildTeacherTabPath,
  getCurrentRoute,
  navigateTo,
  ParsedAppRoute,
  ReviewSubTab,
  subscribeLocationChanges,
  TeacherTab,
} from '../lib/navigation';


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

const WRITING_TYPES: { id: WritingType; label: string }[] = [
  { id: 'daily_challenge', label: 'Daily Challenge' },
  { id: 'paragraph', label: 'Paragraph Writing' },
  { id: 'essay', label: 'Essay Writing' },
  { id: 'email', label: 'Email Writing' },
  { id: 'story', label: 'Story Writing' },
  { id: 'general', label: 'General Prompt' },
];

interface TeacherDashboardProps {
  teacher: UserProfile;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  teacher,
}) => {
  const isBootstrap =
    teacher.email.toLowerCase() === BOOTSTRAP_TEACHER_EMAIL;

  const [route, setRoute] = useState<ParsedAppRoute>(() => getCurrentRoute());
  const activeTab: TeacherTab = route.area === 'teacher' ? route.teacherTab : 'overview';
  const selectedStudentId = route.area === 'teacher' ? route.teacherStudentId : null;
  const reviewSubTab: ReviewSubTab = route.area === 'teacher' ? route.reviewSubTab : 'writing';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [students, setStudents] = useState<UserProfile[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [progressRecords, setProgressRecords] = useState<ProgressRecord[]>([]);
  const [writingSubmissions, setWritingSubmissions] = useState<
    WritingSubmission[]
  >([]);
  const [gameSessions, setGameSessions] = useState<GameSession[]>([]);
  const [speakingSessions, setSpeakingSessions] = useState<SpeakingSession[]>([]);
  const [materialsLoaded, setMaterialsLoaded] = useState(false);

  useEffect(() => {
    setRoute(getCurrentRoute());
    return subscribeLocationChanges(() => {
      setRoute(getCurrentRoute());
      setMobileMenuOpen(false);
    });
  }, []);

  const selectTab = (
    tab: TeacherTab,
    options?: { studentId?: string | null; reviewSubTab?: ReviewSubTab }
  ) => {
    setMobileMenuOpen(false);
    navigateTo(buildTeacherTabPath(tab, options));
  };

  const [studentSearch, setStudentSearch] = useState('');
  const deferredStudentSearch = useDeferredValue(studentSearch);
  const [studentCefrFilter, setStudentCefrFilter] = useState<'all' | CefrLevel>(
    'all'
  );
  const [studentActivityFilter, setStudentActivityFilter] = useState<
    'all' | 'active' | 'needs_attention'
  >('all');
  const [studentsPage, setStudentsPage] = useState(1);
  const STUDENTS_PER_PAGE = 25;

  const [writingStatusFilter, setWritingStatusFilter] = useState<
    'all' | 'submitted' | 'reviewed'
  >('all');

  // Assign Material Modal state
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignStudentId, setAssignStudentId] = useState('');
  const [assignMaterialId, setAssignMaterialId] = useState('');
  const [assignDueDate, setAssignDueDate] = useState('2026-12-01');
  const [assignNote, setAssignNote] = useState('');
  const [assignSaving, setAssignSaving] = useState(false);
  const assignSavingRef = useRef(false);
  const assignDraftKeyRef = useRef<string>(createIdempotencyKey('asgn'));
  const matSavingRef = useRef(false);

  // Create / Edit Material Modal state
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(
    null
  );
  const [matTitle, setMatTitle] = useState('');
  const [matCategory, setMatCategory] =
    useState<MaterialCategory>('listening');
  const [matCefr, setMatCefr] = useState<CefrLevel>('B1');
  const [matDuration, setMatDuration] = useState(15);
  const [matTopic, setMatTopic] = useState<string>('Technology');
  const [matWritingType, setMatWritingType] = useState<WritingType>('essay');
  const [matSummary, setMatSummary] = useState('');
  const [matBody, setMatBody] = useState('');
  const [matAudioScript, setMatAudioScript] = useState('');
  const [matAccent, setMatAccent] = useState<AccentCode>('en-US');
  const [matAudioUrl, setMatAudioUrl] = useState('');
  const [audioUploading, setAudioUploading] = useState(false);
  const [matWritingPrompt, setMatWritingPrompt] = useState('');
  const [matExamplesText, setMatExamplesText] = useState('');

  // Multi-item exercise & quiz lists + current item drafts
  const [matVocabList, setMatVocabList] = useState<VocabularyNote[]>([]);
  const [matVocabTerm, setMatVocabTerm] = useState('');
  const [matVocabPos, setMatVocabPos] = useState('noun');
  const [matVocabDef, setMatVocabDef] = useState('');
  const [matVocabExample, setMatVocabExample] = useState('');

  const [matTfList, setMatTfList] = useState<TrueFalseQuestion[]>([]);
  const [matTfStatement, setMatTfStatement] = useState('');
  const [matTfIsTrue, setMatTfIsTrue] = useState(true);
  const [matTfExplanation, setMatTfExplanation] = useState('');

  const [matGapList, setMatGapList] = useState<FillInGapExercise[]>([]);
  const [matGapBefore, setMatGapBefore] = useState('');
  const [matGapAnswer, setMatGapAnswer] = useState('');
  const [matGapAfter, setMatGapAfter] = useState('');
  const [matGapHint, setMatGapHint] = useState('');

  const [matMcqList, setMatMcqList] = useState<QuizQuestion[]>([]);
  const [matQuestionPrompt, setMatQuestionPrompt] = useState('');
  const [matOpt0, setMatOpt0] = useState('');
  const [matOpt1, setMatOpt1] = useState('');
  const [matOpt2, setMatOpt2] = useState('');
  const [matCorrectIdx, setMatCorrectIdx] = useState(0);
  const [matExplanation, setMatExplanation] = useState('');
  const [matSaving, setMatSaving] = useState(false);

  // Feedback & Review drafts
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>(
    {}
  );
  const [progressScoreDrafts, setProgressScoreDrafts] = useState<
    Record<string, number>
  >({});
  const [writingScores, setWritingScores] = useState<Record<string, number>>(
    {}
  );
  const [writingFeedbacks, setWritingFeedbacks] = useState<
    Record<string, string>
  >({});

  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [seedingStarter, setSeedingStarter] = useState(false);
  const [deletingMaterialId, setDeletingMaterialId] = useState<string | null>(null);
  const [confirmDeleteMaterialId, setConfirmDeleteMaterialId] = useState<string | null>(null);
  const [deletingAssignmentId, setDeletingAssignmentId] = useState<string | null>(null);
  const [confirmDeleteAssignmentId, setConfirmDeleteAssignmentId] = useState<string | null>(null);
  const [deletingSubmissionId, setDeletingSubmissionId] = useState<string | null>(null);
  const [confirmDeleteSubmissionId, setConfirmDeleteSubmissionId] = useState<string | null>(null);
  const [savingFeedbackId, setSavingFeedbackId] = useState<string | null>(null);
  const [gradingWritingId, setGradingWritingId] = useState<string | null>(null);
  const [promotingUid, setPromotingUid] = useState<string | null>(null);
  const hasAutoSeededRef = useRef(false);

  useEffect(() => {
    if (!mobileMenuOpen && !showAssignModal && !showMaterialModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setShowAssignModal(false);
        setShowMaterialModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, showAssignModal, showMaterialModal]);

  const runStarterSeed = async (bannerTemplate: (count: number) => string) => {
    setSeedingStarter(true);
    setErrorBanner(null);
    try {
      const count = await seedStarterCurriculum(teacher);
      setStatusBanner(bannerTemplate(count));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to load starter modules.';
      setErrorBanner(
        message.includes('Missing or insufficient permissions')
          ? 'Could not write starter modules due to permissions. Please ensure your teacher email is verified and reload.'
          : 'Could not load starter modules right now. Please try again.'
      );
    } finally {
      setSeedingStarter(false);
    }
  };

  useEffect(() => {
    const u1 = subscribeStudentsRoster(teacher.uid, isBootstrap, setStudents);
    const u2 = subscribePublishedMaterials(
      teacher.uid,
      true,
      isBootstrap,
      (data) => {
        setMaterials(data);
        setMaterialsLoaded(true);
      }
    );
    const u3 = subscribeTeacherAssignments(
      teacher.uid,
      isBootstrap,
      setAssignments
    );
    const u4 = subscribeTeacherProgress(
      teacher.uid,
      isBootstrap,
      setProgressRecords
    );
    const u5 = subscribeTeacherWritingSubmissions(
      teacher.uid,
      isBootstrap,
      setWritingSubmissions
    );
    const u6 = subscribeTeacherGameSessions(isBootstrap, setGameSessions);
    const u7 = subscribeTeacherSpeakingSessions(
      teacher.uid,
      isBootstrap,
      setSpeakingSessions
    );

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
      u7();
    };
  }, [isBootstrap, teacher.uid]);

  useEffect(() => {
    if (!materialsLoaded || hasAutoSeededRef.current) return;
    let cancelled = false;
    void import('../data/curriculumSeed').then(({ STARTER_CURRICULUM }) => {
      if (cancelled || hasAutoSeededRef.current) return;
      const existingIds = new Set(materials.map((m) => m.id));
      const hasMissingStarter = STARTER_CURRICULUM.some(
        (item) => !existingIds.has(item.id)
      );
      if (hasMissingStarter) {
        hasAutoSeededRef.current = true;
        void runStarterSeed(
          (count) =>
            `Synced ${count} CEFR curriculum modules (including 30 reading passages per level A1–C2) into Firestore.`
        );
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [materials, materialsLoaded]);

  const activeSelectedStudent = useMemo(() => {
    if (!selectedStudentId) return null;
    return students.find((s) => s.uid === selectedStudentId) || null;
  }, [selectedStudentId, students]);

  const filteredStudents = useMemo(() => {
    const q = deferredStudentSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (studentCefrFilter !== 'all' && s.cefrLevel !== studentCefrFilter) {
        return false;
      }
      if (
        studentActivityFilter === 'active' &&
        (s.lessonsCompleted || 0) === 0
      ) {
        return false;
      }
      if (
        studentActivityFilter === 'needs_attention' &&
        (s.lessonsCompleted || 0) > 0
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.displayName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.cefrLevel.toLowerCase().includes(q)
      );
    });
  }, [deferredStudentSearch, studentActivityFilter, studentCefrFilter, students]);

  const totalStudentPages = Math.max(
    1,
    Math.ceil(filteredStudents.length / STUDENTS_PER_PAGE)
  );
  const safeStudentsPage = Math.min(studentsPage, totalStudentPages);
  const paginatedStudents = useMemo(() => {
    const start = (safeStudentsPage - 1) * STUDENTS_PER_PAGE;
    return filteredStudents.slice(start, start + STUDENTS_PER_PAGE);
  }, [filteredStudents, safeStudentsPage]);

  useEffect(() => {
    setStudentsPage(1);
  }, [studentSearch, studentCefrFilter, studentActivityFilter]);

  const avgClassMastery = useMemo(() => {
    const valid = progressRecords.filter(
      (p) => p.status === 'completed' && p.maxScore > 0
    );
    if (valid.length === 0) return null;
    const sumPct = valid.reduce(
      (acc, p) => acc + (p.score / p.maxScore) * 100,
      0
    );
    return Math.round(sumPct / valid.length);
  }, [progressRecords]);

  const pendingWritingCount = useMemo(
    () => writingSubmissions.filter((w) => w.status === 'submitted').length,
    [writingSubmissions]
  );

  const filteredWritingSubmissions = useMemo(() => {
    if (writingStatusFilter === 'all') return writingSubmissions;
    return writingSubmissions.filter((w) => w.status === writingStatusFilter);
  }, [writingStatusFilter, writingSubmissions]);

  const classPerformanceStats = useMemo(() => {
    const avgForCat = (cat: MaterialCategory): number | null => {
      const rows = progressRecords.filter(
        (p) => p.category === cat && p.status === 'completed' && p.maxScore > 0
      );
      if (rows.length === 0) return null;
      const sum = rows.reduce((acc, p) => acc + (p.score / p.maxScore) * 100, 0);
      return Math.round(sum / rows.length);
    };

    const listeningAvg = avgForCat('listening');
    const readingAvg = avgForCat('reading');

    const completedSpeaking = speakingSessions.filter(
      (s) => !s.status || s.status === 'completed'
    );
    const speakingAvg =
      completedSpeaking.length > 0
        ? Math.round(
            completedSpeaking.reduce((acc, s) => acc + s.overallScore, 0) /
              completedSpeaking.length
          )
        : null;

    const scoredWriting = writingSubmissions
      .map((w) =>
        w.status === 'reviewed'
          ? w.score
          : typeof w.aiScore === 'number'
            ? w.aiScore
            : null
      )
      .filter((v): v is number => v !== null);
    const writingAvg =
      scoredWriting.length > 0
        ? Math.round(
            scoredWriting.reduce((acc, v) => acc + v, 0) / scoredWriting.length
          )
        : null;

    const cefrDistribution = CEFR_LEVELS.map((lvl) => {
      const count = students.filter((s) => s.cefrLevel === lvl).length;
      const pct =
        students.length > 0 ? Math.round((count / students.length) * 100) : 0;
      return { level: lvl, count, pct };
    });

    const days = getLast7Days();
    const bucketMap = new Map<string, number>();
    for (const d of days) bucketMap.set(d.key, 0);

    const addTimestamp = (raw: unknown) => {
      const dt = toJsDate(raw);
      if (!dt) return;
      const k = toLocalDateKey(dt);
      if (bucketMap.has(k)) {
        bucketMap.set(k, (bucketMap.get(k) || 0) + 1);
      }
    };

    for (const p of progressRecords) addTimestamp(p.updatedAt || p.createdAt);
    for (const s of speakingSessions) addTimestamp(s.createdAt);
    for (const w of writingSubmissions) addTimestamp(w.createdAt);
    for (const g of gameSessions) addTimestamp(g.createdAt);

    const dailyActivity = days.map((d) => ({
      ...d,
      count: bucketMap.get(d.key) || 0,
    }));
    const maxDailyCount = Math.max(1, ...dailyActivity.map((d) => d.count));
    const totalWeeklySubmissions = dailyActivity.reduce(
      (sum, d) => sum + d.count,
      0
    );

    return {
      skills: [
        {
          label: 'Listening Avg',
          avg: listeningAvg,
          samples: progressRecords.filter(
            (p) => p.category === 'listening' && p.status === 'completed'
          ).length,
          colorClass: 'bg-[#1D4ED8]',
        },
        {
          label: 'Speaking Avg',
          avg: speakingAvg,
          samples: speakingSessions.length,
          colorClass: 'bg-[#059669]',
        },
        {
          label: 'Writing Avg',
          avg: writingAvg,
          samples: scoredWriting.length,
          colorClass: 'bg-[#D97706]',
        },
        {
          label: 'Reading Avg',
          avg: readingAvg,
          samples: progressRecords.filter(
            (p) => p.category === 'reading' && p.status === 'completed'
          ).length,
          colorClass: 'bg-slate-800',
        },
      ],
      cefrDistribution,
      dailyActivity,
      maxDailyCount,
      totalWeeklySubmissions,
    };
  }, [
    gameSessions,
    progressRecords,
    speakingSessions,
    students,
    writingSubmissions,
  ]);

  const selectedStudentProgress = useMemo(() => {
    if (!activeSelectedStudent) return [];
    return progressRecords.filter(
      (p) => p.studentId === activeSelectedStudent.uid
    );
  }, [activeSelectedStudent, progressRecords]);

  const selectedStudentAssignments = useMemo(() => {
    if (!activeSelectedStudent) return [];
    return assignments.filter(
      (a) => a.studentId === activeSelectedStudent.uid
    );
  }, [activeSelectedStudent, assignments]);

  const selectedStudentWriting = useMemo(() => {
    if (!activeSelectedStudent) return [];
    return writingSubmissions.filter(
      (w) => w.studentId === activeSelectedStudent.uid
    );
  }, [activeSelectedStudent, writingSubmissions]);

  const selectedStudentGames = useMemo(() => {
    if (!activeSelectedStudent) return [];
    return gameSessions.filter(
      (g) => g.studentId === activeSelectedStudent.uid
    );
  }, [activeSelectedStudent, gameSessions]);

  const selectedStudentSpeaking = useMemo(() => {
    if (!activeSelectedStudent) return [];
    return speakingSessions.filter(
      (s) => s.studentId === activeSelectedStudent.uid
    );
  }, [activeSelectedStudent, speakingSessions]);

  const selectedStudentSkillBars = useMemo(() => {
    if (!activeSelectedStudent) return [];
    const avgCat = (cat: MaterialCategory) => {
      const items = selectedStudentProgress.filter(
        (p) => p.category === cat && p.status === 'completed' && p.maxScore > 0
      );
      if (items.length === 0) return { pct: 0, count: 0 };
      const avg = Math.round(
        items.reduce((acc, p) => acc + (p.score / p.maxScore) * 100, 0) /
          items.length
      );
      return { pct: avg, count: items.length };
    };

    const listen = avgCat('listening');
    const read = avgCat('reading');
    const completedStudentSpeaking = selectedStudentSpeaking.filter(
      (s) => !s.status || s.status === 'completed'
    );
    const speakPct =
      completedStudentSpeaking.length > 0
        ? Math.round(
            completedStudentSpeaking.reduce(
              (acc, s) => acc + s.overallScore,
              0
            ) / completedStudentSpeaking.length
          )
        : 0;
    const writeScores = selectedStudentWriting
      .map((w) =>
        w.status === 'reviewed'
          ? w.score
          : typeof w.aiScore === 'number'
            ? w.aiScore
            : null
      )
      .filter((v): v is number => v !== null);
    const writePct =
      writeScores.length > 0
        ? Math.round(
            writeScores.reduce((acc, v) => acc + v, 0) / writeScores.length
          )
        : 0;

    return [
      {
        label: 'Listening',
        pct: listen.pct,
        meta: `${listen.count} done`,
        color: 'bg-[#1D4ED8]',
      },
      {
        label: 'Speaking',
        pct: speakPct,
        meta: `${selectedStudentSpeaking.length} sessions`,
        color: 'bg-[#059669]',
      },
      {
        label: 'Writing',
        pct: writePct,
        meta: `${selectedStudentWriting.length} submitted`,
        color: 'bg-[#D97706]',
      },
      {
        label: 'Reading',
        pct: read.pct,
        meta: `${read.count} done`,
        color: 'bg-slate-800',
      },
    ];
  }, [
    activeSelectedStudent,
    selectedStudentProgress,
    selectedStudentSpeaking,
    selectedStudentWriting,
  ]);

  const needsCurriculumSync = useMemo(() => {
    if (!materialsLoaded || materials.length === 0) return false;
    return (
      !materials.some((m) => m.id === 'mat-reading-a1-everyday') ||
      !materials.some((m) => m.id === 'mat-writing-daily')
    );
  }, [materials, materialsLoaded]);

  const resetMaterialForm = () => {
    setEditingMaterialId(null);
    setMatTitle('');
    setMatCategory('listening');
    setMatCefr('B1');
    setMatDuration(15);
    setMatTopic('Technology');
    setMatWritingType('essay');
    setMatSummary('');
    setMatBody('');
    setMatAudioScript('');
    setMatAccent('en-US');
    setMatAudioUrl('');
    setAudioUploading(false);
    setMatWritingPrompt('');
    setMatExamplesText('');
    setMatVocabList([]);
    setMatVocabTerm('');
    setMatVocabPos('noun');
    setMatVocabDef('');
    setMatVocabExample('');
    setMatTfList([]);
    setMatTfStatement('');
    setMatTfIsTrue(true);
    setMatTfExplanation('');
    setMatGapList([]);
    setMatGapBefore('');
    setMatGapAnswer('');
    setMatGapAfter('');
    setMatGapHint('');
    setMatMcqList([]);
    setMatQuestionPrompt('');
    setMatOpt0('');
    setMatOpt1('');
    setMatOpt2('');
    setMatCorrectIdx(0);
    setMatExplanation('');
  };

  const openEditMaterial = (m: LearningMaterial) => {
    setEditingMaterialId(m.id);
    setMatTitle(m.title);
    setMatCategory(m.category);
    setMatCefr(m.cefrLevel);
    setMatDuration(m.durationMinutes);
    setMatTopic(m.topic || 'Technology');
    setMatWritingType(m.writingType || 'essay');
    setMatSummary(m.summary);
    setMatBody(m.lessonBody);
    setMatAudioScript(m.audioScript || '');
    setMatAccent(m.defaultAccent || 'en-US');
    setMatAudioUrl(m.audioUrl || '');
    setAudioUploading(false);
    setMatWritingPrompt(m.writingPrompt || '');
    setMatExamplesText((m.keyExamples || []).join('\n'));
    setMatVocabList(m.vocabularyNotes || []);
    setMatVocabTerm('');
    setMatVocabPos('noun');
    setMatVocabDef('');
    setMatVocabExample('');
    setMatTfList(m.trueFalseQuestions || []);
    setMatTfStatement('');
    setMatTfIsTrue(true);
    setMatTfExplanation('');
    setMatGapList(m.fillInGaps || []);
    setMatGapBefore('');
    setMatGapAnswer('');
    setMatGapAfter('');
    setMatGapHint('');
    setMatMcqList(m.quizQuestions || []);
    setMatQuestionPrompt('');
    setMatOpt0('');
    setMatOpt1('');
    setMatOpt2('');
    setMatCorrectIdx(0);
    setMatExplanation('');
    setShowMaterialModal(true);
  };

  const handleUploadTextFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'reading' | 'audioScript'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    if (target === 'audioScript') {
      setMatAudioScript(text.slice(0, 8000));
    } else {
      setMatBody(text.slice(0, 8000));
    }
    setStatusBanner(`Loaded "${file.name}" into lesson editor.`);
  };

  const handleUploadAudioFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAudioUploading(true);
    setErrorBanner(null);
    try {
      const uploadedUrl = await uploadTeacherAudioFile(file);
      setMatAudioUrl(uploadedUrl);
      setStatusBanner(`Uploaded audio "${file.name}" to Fluentra media server.`);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Could not upload audio file. Use MP3, WAV, OGG, M4A, or WebM under 8MB.'
      );
    } finally {
      setAudioUploading(false);
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (assignSavingRef.current) return;
    const stu = students.find((s) => s.uid === assignStudentId);
    const mat = materials.find((m) => m.id === assignMaterialId);
    if (!stu || !mat) return;
    const alreadyPending = assignments.some(
      (a) =>
        a.studentId === stu.uid &&
        a.materialId === mat.id &&
        a.status !== 'completed'
    );
    if (alreadyPending) {
      setErrorBanner(
        `"${mat.title}" is already assigned and pending for ${stu.displayName}.`
      );
      return;
    }
    assignSavingRef.current = true;
    setAssignSaving(true);
    setErrorBanner(null);
    try {
      await assignMaterialToStudent({
        teacher,
        student: stu,
        material: mat,
        dueDate: assignDueDate,
        teacherNote: assignNote,
        idempotencyKey: assignDraftKeyRef.current,
      });
      assignDraftKeyRef.current = createIdempotencyKey('asgn');
      setShowAssignModal(false);
      setAssignNote('');
      setStatusBanner(`Assigned "${mat.title}" to ${stu.displayName}.`);
    } catch {
      setErrorBanner('Could not assign exercise. Please verify student & material exist.');
    } finally {
      assignSavingRef.current = false;
      setAssignSaving(false);
    }
  };

  const handleAddVocabItem = () => {
    if (!matVocabTerm.trim() || !matVocabDef.trim() || matVocabList.length >= 20)
      return;
    setMatVocabList((prev) => [
      ...prev,
      {
        term: matVocabTerm.trim(),
        partOfSpeech: matVocabPos.trim() || 'noun',
        definition: matVocabDef.trim(),
        example: matVocabExample.trim(),
      },
    ]);
    setMatVocabTerm('');
    setMatVocabPos('noun');
    setMatVocabDef('');
    setMatVocabExample('');
  };

  const handleAddTfItem = () => {
    if (!matTfStatement.trim() || matTfList.length >= 15) return;
    setMatTfList((prev) => [
      ...prev,
      {
        id: `tf-${Date.now()}-${prev.length + 1}`,
        statement: matTfStatement.trim(),
        isTrue: matTfIsTrue,
        explanation: matTfExplanation.trim() || 'Check the passage details.',
      },
    ]);
    setMatTfStatement('');
    setMatTfIsTrue(true);
    setMatTfExplanation('');
  };

  const handleAddGapItem = () => {
    if (
      !matGapBefore.trim() ||
      !matGapAnswer.trim() ||
      matGapList.length >= 15
    )
      return;
    setMatGapList((prev) => [
      ...prev,
      {
        id: `gap-${Date.now()}-${prev.length + 1}`,
        sentenceBefore: matGapBefore.trim(),
        sentenceAfter: matGapAfter.trim(),
        answer: matGapAnswer.trim(),
        hint: matGapHint.trim() || 'Listen closely to the audio clip.',
        audioPrompt: `${matGapBefore.trim()} ${matGapAnswer.trim()} ${matGapAfter.trim()}`,
      },
    ]);
    setMatGapBefore('');
    setMatGapAnswer('');
    setMatGapAfter('');
    setMatGapHint('');
  };

  const handleAddMcqItem = () => {
    if (
      !matQuestionPrompt.trim() ||
      !matOpt0.trim() ||
      !matOpt1.trim() ||
      matMcqList.length >= 20
    )
      return;
    const opts = [matOpt0.trim(), matOpt1.trim(), matOpt2.trim()].filter(
      Boolean
    );
    setMatMcqList((prev) => [
      ...prev,
      {
        id: `q-${Date.now()}-${prev.length + 1}`,
        prompt: matQuestionPrompt.trim(),
        options: opts,
        correctIndex: Math.min(matCorrectIdx, opts.length - 1),
        explanation:
          matExplanation.trim() || 'Review the lesson examples above.',
      },
    ]);
    setMatQuestionPrompt('');
    setMatOpt0('');
    setMatOpt1('');
    setMatOpt2('');
    setMatCorrectIdx(0);
    setMatExplanation('');
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (matSavingRef.current) return;
    if (matTitle.trim().length < 2 || matBody.trim().length < 10) return;
    matSavingRef.current = true;
    setMatSaving(true);
    setErrorBanner(null);
    try {
      const examples = matExamplesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const finalGapList: FillInGapExercise[] = [...matGapList];
      if (
        matGapBefore.trim() &&
        matGapAnswer.trim() &&
        finalGapList.length < 15
      ) {
        finalGapList.push({
          id: `gap-${Date.now()}`,
          sentenceBefore: matGapBefore.trim(),
          sentenceAfter: matGapAfter.trim(),
          answer: matGapAnswer.trim(),
          hint: matGapHint.trim() || 'Listen closely to the audio clip.',
          audioPrompt: `${matGapBefore.trim()} ${matGapAnswer.trim()} ${matGapAfter.trim()}`,
        });
      }

      const finalMcqList: QuizQuestion[] = [...matMcqList];
      if (
        matQuestionPrompt.trim() &&
        matOpt0.trim() &&
        matOpt1.trim() &&
        finalMcqList.length < 20
      ) {
        const opts = [matOpt0.trim(), matOpt1.trim(), matOpt2.trim()].filter(
          Boolean
        );
        finalMcqList.push({
          id: `q-${Date.now()}`,
          prompt: matQuestionPrompt.trim(),
          options: opts,
          correctIndex: Math.min(matCorrectIdx, opts.length - 1),
          explanation:
            matExplanation.trim() || 'Review the lesson examples above.',
        });
      }

      const finalVocabList: VocabularyNote[] = [...matVocabList];
      if (
        matVocabTerm.trim() &&
        matVocabDef.trim() &&
        finalVocabList.length < 20
      ) {
        finalVocabList.push({
          term: matVocabTerm.trim(),
          partOfSpeech: matVocabPos.trim() || 'noun',
          definition: matVocabDef.trim(),
          example: matVocabExample.trim(),
        });
      }

      const finalTfList: TrueFalseQuestion[] = [...matTfList];
      if (matTfStatement.trim() && finalTfList.length < 15) {
        finalTfList.push({
          id: `tf-${Date.now()}`,
          statement: matTfStatement.trim(),
          isTrue: matTfIsTrue,
          explanation:
            matTfExplanation.trim() || 'Check the passage details.',
        });
      }

      const isNew = !editingMaterialId;
      await createOrUpdateMaterial(
        teacher,
        {
          id: editingMaterialId || `mat_${Date.now()}`,
          title: matTitle.trim(),
          category: matCategory,
          cefrLevel: matCefr,
          durationMinutes: matDuration,
          summary:
            matSummary.trim() ||
            `Teacher-authored ${matCategory} lesson for CEFR ${matCefr}.`,
          lessonBody: matBody.trim(),
          audioScript: matAudioScript.trim(),
          defaultAccent: matAccent,
          audioUrl: matAudioUrl.trim(),
          writingPrompt: matWritingPrompt.trim(),
          keyExamples: examples.length
            ? examples
            : ['Review the core structure and complete the exercises.'],
          quizQuestions: finalMcqList,
          fillInGaps: finalGapList,
          topic: matCategory === 'reading' ? matTopic.trim() : '',
          writingType: matCategory === 'writing' ? matWritingType : 'general',
          vocabularyNotes: finalVocabList,
          trueFalseQuestions: finalTfList,
          isPublished: true,
        },
        isNew
      );
      setShowMaterialModal(false);
      resetMaterialForm();
      setStatusBanner(
        isNew
          ? 'Published new learning material to Fluentra.'
          : 'Updated learning material in Firestore.'
      );
    } catch {
      setErrorBanner('Could not save learning material. Please check field lengths and try again.');
    } finally {
      matSavingRef.current = false;
      setMatSaving(false);
    }
  };

  const handleSaveFeedback = async (
    progressId: string,
    defaultFeedback?: string,
    maxScore?: number
  ) => {
    const text = (feedbackDrafts[progressId] ?? defaultFeedback ?? '').trim();
    const scoreDraft = progressScoreDrafts[progressId];
    const boundedScore =
      typeof scoreDraft === 'number' && !Number.isNaN(scoreDraft)
        ? Math.max(0, Math.min(maxScore ?? 1000, scoreDraft))
        : undefined;
    if (!text && boundedScore === undefined) return;
    setSavingFeedbackId(progressId);
    setErrorBanner(null);
    try {
      await addTeacherFeedback(
        progressId,
        text || 'Reviewed by teacher.',
        teacher.uid,
        boundedScore
      );
      setStatusBanner('Saved teacher score and personalized feedback.');
    } catch {
      setErrorBanner('Could not save teacher feedback right now.');
    } finally {
      setSavingFeedbackId(null);
    }
  };

  const handleGradeWriting = async (sub: WritingSubmission) => {
    const score = writingScores[sub.id] ?? (sub.score || 85);
    const feedback =
      (writingFeedbacks[sub.id] ?? sub.teacherFeedback ?? '').trim() ||
      'Well-structured response. Keep practicing clear topic transitions.';
    setGradingWritingId(sub.id);
    setErrorBanner(null);
    try {
      await reviewWritingSubmission({
        submissionId: sub.id,
        score,
        feedback,
        teacherUid: teacher.uid,
      });
      setStatusBanner(`Reviewed ${sub.studentName}'s writing assignment.`);
    } catch {
      setErrorBanner('Could not publish writing grade right now.');
    } finally {
      setGradingWritingId(null);
    }
  };

  const handleDeleteMaterial = async (materialId: string, title: string) => {
    setDeletingMaterialId(materialId);
    setErrorBanner(null);
    try {
      await removeMaterial(materialId);
      setConfirmDeleteMaterialId(null);
      setStatusBanner(`Deleted "${title}" from Fluentra curriculum.`);
    } catch {
      setErrorBanner('Could not delete this learning material right now.');
    } finally {
      setDeletingMaterialId(null);
    }
  };

  const handleDeleteAssignment = async (assignmentId: string, title: string) => {
    setDeletingAssignmentId(assignmentId);
    setErrorBanner(null);
    try {
      await removeAssignment(assignmentId);
      setConfirmDeleteAssignmentId(null);
      setStatusBanner(`Removed assignment "${title}".`);
    } catch {
      setErrorBanner('Could not delete assignment right now.');
    } finally {
      setDeletingAssignmentId(null);
    }
  };

  const handleDeleteWritingSubmission = async (submissionId: string) => {
    setDeletingSubmissionId(submissionId);
    setErrorBanner(null);
    try {
      await removeWritingSubmission(submissionId);
      setConfirmDeleteSubmissionId(null);
      setStatusBanner('Deleted writing submission record.');
    } catch {
      setErrorBanner('Could not delete writing submission right now.');
    } finally {
      setDeletingSubmissionId(null);
    }
  };

  const navItems: { id: TeacherTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'students',
      label: 'Students Roster',
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'materials',
      label: 'Materials & Uploads',
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      id: 'assignments',
      label: 'Assignments',
      icon: <ClipboardCheck className="w-4 h-4" />,
    },
    {
      id: 'writing',
      label:
        pendingWritingCount > 0
          ? `Submissions Review (${pendingWritingCount})`
          : 'Submissions Review',
      icon: <FileText className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-black text-[#0F172A] dark:text-neutral-100 flex">
      <a
        href="#teacher-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#1D4ED8] focus:text-white focus:text-xs"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white dark:bg-[#0A0A0A] border-r border-slate-200 dark:border-neutral-800 shrink-0">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-neutral-800">
          <FluentraLogo size="sm" />
          <p className="text-xs text-[#2563EB] dark:text-sky-400 mt-1">
            Teacher Admin Console
          </p>
        </div>

        <nav aria-label="Teacher workspace navigation" className="flex-1 p-4 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              aria-current={activeTab === item.id ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === item.id
                  ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-sky-400'
                  : 'text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-900 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-neutral-800 space-y-2.5">
          <div className="px-2">
            <p className="text-sm text-slate-900 dark:text-white truncate">
              {teacher.displayName}
            </p>
            <p className="text-xs text-slate-500 dark:text-neutral-400 truncate">
              {teacher.email}
            </p>
          </div>
          <PWAInstallButton variant="full" className="w-full justify-center" />
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[40px] text-xs text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-neutral-900 rounded-lg cursor-pointer"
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
          aria-label="Teacher navigation menu"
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
            <nav aria-label="Mobile teacher navigation" className="flex-1 p-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  aria-current={activeTab === item.id ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] text-sm rounded-lg whitespace-nowrap cursor-pointer ${
                    activeTab === item.id
                      ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-sky-400'
                      : 'text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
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

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white dark:bg-[#0A0A0A] border-b border-slate-200 dark:border-neutral-800 px-3 sm:px-6 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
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
              <span className="hidden sm:inline">Teacher Admin</span>
              <span className="hidden sm:inline mx-2">/</span>
              <span className="text-slate-900 dark:text-white capitalize">
                {activeTab}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <ThemeSwitcher compactOnMobile />
            <button
              type="button"
              aria-label="Assign Exercise"
              onClick={() => {
                if (students[0]) setAssignStudentId(students[0].uid);
                if (materials[0]) setAssignMaterialId(materials[0].id);
                assignDraftKeyRef.current = createIdempotencyKey('asgn');
                setShowAssignModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 min-h-[40px] text-xs border border-slate-300 dark:border-neutral-700 bg-white dark:bg-black text-slate-800 dark:text-neutral-100 rounded-lg hover:bg-slate-50 dark:hover:bg-neutral-900 whitespace-nowrap cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Assign Exercise</span>
              <span className="sm:hidden">Assign</span>
            </button>
            <button
              type="button"
              aria-label="Create Lesson"
              onClick={() => {
                resetMaterialForm();
                setShowMaterialModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 min-h-[40px] text-xs bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Create Lesson</span>
              <span className="sm:hidden">Create</span>
            </button>
          </div>
        </header>

        {/* Responsive Tablet & Mobile Quick-Nav Bar */}
        <nav
          aria-label="Mobile and tablet teacher navigation"
          className="lg:hidden bg-white dark:bg-[#0A0A0A] border-b border-slate-200 dark:border-neutral-800 px-3 sm:px-4 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          {navItems.map((item) => (
            <button
              key={`mob-${item.id}`}
              type="button"
              onClick={() => selectTab(item.id)}
              aria-current={activeTab === item.id ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === item.id
                  ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-sky-400'
                  : 'text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-900 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <main id="teacher-main-content" className="flex-1 overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="max-w-[1200px] mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-6">
            {statusBanner && (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-4">
                <span>{statusBanner}</span>
                <button
                  type="button"
                  onClick={() => setStatusBanner(null)}
                  className="text-emerald-700 hover:text-emerald-950 font-semibold cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {errorBanner && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 flex items-center justify-between gap-4"
              >
                <span>{errorBanner}</span>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="text-red-700 hover:text-red-950 font-semibold cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {needsCurriculumSync && (
              <div className="p-3.5 rounded-lg bg-[#1D4ED8]/5 border border-[#1D4ED8]/20 text-xs text-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span>
                  New CEFR A1–C2 Reading passages (7 topics, True/False &amp;
                  vocabulary glossaries) and 5 Writing Practice prompts are
                  ready to sync.
                </span>
                <button
                  type="button"
                  disabled={seedingStarter}
                  onClick={() =>
                    void runStarterSeed(
                      (count) =>
                        `Synchronized ${count} CEFR A1–C2 starter modules.`
                    )
                  }
                  className="px-3.5 py-1.5 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 whitespace-nowrap cursor-pointer shrink-0"
                >
                  {seedingStarter ? 'Syncing...' : 'Sync New Starter Modules'}
                </button>
              </div>
            )}

            {/* OVERVIEW */}
            {activeTab === 'overview' && (
              <>
                <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  <div>
                    <p className="text-xs font-semibold text-[#1D4ED8] mb-1">
                      Academic Control Center
                    </p>
                    <h1 className="font-display text-3xl font-semibold text-slate-900">
                      Teacher Admin Dashboard
                    </h1>
                    <p className="text-sm text-slate-600 mt-1 max-w-xl">
                      Monitor student activity, speaking fluency, publish
                      listening &amp; reading materials, assign exercises, and
                      review writing.
                    </p>
                  </div>
                  <div className="flex items-center gap-6 shrink-0">
                    <RadialProgressRing
                      value={avgClassMastery ?? 0}
                      size={88}
                      strokeWidth={7}
                      accentColor="#1D4ED8"
                      label="Class Avg. Mastery"
                      sublabel={`${progressRecords.length} assessments`}
                    />
                  </div>
                </section>

                <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 card-interactive">
                    <p className="text-xs text-slate-500">
                      Registered Students
                    </p>
                    <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
                      {students.length}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5 card-interactive">
                    <p className="text-xs text-slate-500">
                      Published Lessons
                    </p>
                    <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
                      {materials.length}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5 card-interactive">
                    <p className="text-xs text-slate-500">
                      Pending Writing Reviews
                    </p>
                    <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
                      {pendingWritingCount}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5 card-interactive">
                    <p className="text-xs text-slate-500">Avg. Quiz Mastery</p>
                    <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
                      {avgClassMastery !== null ? `${avgClassMastery}%` : '—'}
                    </p>
                  </div>
                </section>

                {/* Class Performance Statistics & Analytics Charts */}
                <section className="grid lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
                    <h2 className="text-base font-semibold text-slate-900">
                      Class Skill Mastery
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5 mb-4">
                      Average student scores across the four core tracks
                    </p>
                    <div className="space-y-3.5">
                      {classPerformanceStats.skills.map((sk) => (
                        <div key={sk.label} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-800">
                              {sk.label}
                            </span>
                            <span className="font-mono text-slate-600 tabular-nums">
                              {sk.avg !== null ? `${sk.avg}%` : '—'} ·{' '}
                              {sk.samples} records
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${sk.colorClass}`}
                              style={{ width: `${sk.avg ?? 0}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-6">
                    <h2 className="text-base font-semibold text-slate-900">
                      CEFR Distribution
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5 mb-4">
                      Registered student levels
                    </p>
                    <div className="space-y-2.5">
                      {classPerformanceStats.cefrDistribution.map((row) => (
                        <div
                          key={row.level}
                          className="flex items-center gap-2.5 text-xs"
                        >
                          <span className="font-mono font-semibold text-slate-700 w-6">
                            {row.level}
                          </span>
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#1D4ED8] rounded-full transition-all duration-500"
                              style={{ width: `${row.pct}%` }}
                            />
                          </div>
                          <span className="font-mono text-slate-600 tabular-nums w-6 text-right">
                            {row.count}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-semibold text-slate-900">
                          7-Day Class Activity
                        </h2>
                        <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                          {classPerformanceStats.totalWeeklySubmissions} total
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 mb-4">
                        Daily submissions &amp; speaking sessions
                      </p>
                      <div className="h-32 flex items-end gap-2 pt-2 pb-1 border-b border-slate-200">
                        {classPerformanceStats.dailyActivity.map((day) => {
                          const hPct =
                            day.count > 0
                              ? Math.max(
                                  18,
                                  Math.round(
                                    (day.count /
                                      classPerformanceStats.maxDailyCount) *
                                      100
                                  )
                                )
                              : 5;
                          return (
                            <div
                              key={day.key}
                              className="flex-1 flex flex-col items-center justify-end h-full gap-1"
                              title={`${day.fullDate}: ${day.count} submissions`}
                            >
                              <span className="font-mono text-[10px] text-slate-600 tabular-nums">
                                {day.count > 0 ? day.count : ''}
                              </span>
                              <div className="w-full flex-1 flex items-end">
                                <div
                                  className={`w-full rounded-t transition-all duration-500 ${
                                    day.count > 0
                                      ? 'bg-[#059669]'
                                      : 'bg-slate-200'
                                  }`}
                                  style={{ height: `${hPct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-2 pt-1.5">
                        {classPerformanceStats.dailyActivity.map((day) => (
                          <div
                            key={`${day.key}-t`}
                            className="flex-1 text-center text-[10px] text-slate-500 font-medium"
                          >
                            {day.shortLabel}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>

                {/* Student Activity & Progress Feed */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <h2 className="text-lg font-semibold text-slate-900">
                      Recent Student Submissions &amp; Activity
                    </h2>
                    <button
                      type="button"
                      onClick={() => selectTab('writing', { reviewSubTab: 'lessons' })}
                      className="min-h-[36px] text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      Open Submissions Queue
                    </button>
                  </div>
                  {progressRecords.length === 0 ? (
                    <p className="text-sm text-slate-500 py-6">
                      Student listening, reading, and assessment submissions
                      will appear here in real time.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {progressRecords.slice(0, 6).map((p) => (
                        <div
                          key={p.id}
                          className="py-4 first:pt-0 last:pb-0 flex flex-col gap-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {p.studentName} · {p.materialTitle}
                              </p>
                              <p className="text-xs text-slate-500 capitalize">
                                {p.category} · CEFR {p.cefrLevel} · Score{' '}
                                <span className="font-mono tabular-nums font-semibold text-slate-800">
                                  {p.score}/{p.maxScore}
                                </span>{' '}
                                · {formatActivityDate(toJsDate(p.updatedAt || p.createdAt))}
                              </p>
                            </div>
                            {p.teacherFeedback && (
                              <span className="text-xs text-[#059669] font-medium">
                                Feedback sent
                              </span>
                            )}
                          </div>

                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={
                                feedbackDrafts[p.id] ?? p.teacherFeedback ?? ''
                              }
                              onChange={(e) =>
                                setFeedbackDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value,
                                }))
                              }
                              placeholder="Write feedback on student performance..."
                              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                            />
                            <button
                              type="button"
                              disabled={savingFeedbackId === p.id}
                              onClick={() =>
                                void handleSaveFeedback(
                                  p.id,
                                  p.teacherFeedback,
                                  p.maxScore
                                )
                              }
                              className="w-full sm:w-auto px-3.5 py-2 min-h-[44px] sm:min-h-0 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                            >
                              {savingFeedbackId === p.id
                                ? 'Saving...'
                                : 'Save Feedback'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {/* STUDENTS ROSTER & INDIVIDUAL PERFORMANCE */}
            {activeTab === 'students' && (
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
                  <div className="space-y-3 mb-5">
                    <div>
                      <h1 className="font-display text-2xl font-semibold text-slate-900">
                        Registered Students ({filteredStudents.length})
                      </h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Search by name/email, filter by CEFR level or activity,
                        and inspect individual skill mastery.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="relative flex-1 min-w-[180px]">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={studentSearch}
                          onChange={(e) => setStudentSearch(e.target.value)}
                          placeholder="Search name, email..."
                          className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>
                      <select
                        aria-label="Filter by CEFR level"
                        value={studentCefrFilter}
                        onChange={(e) =>
                          setStudentCefrFilter(
                            e.target.value as 'all' | CefrLevel
                          )
                        }
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="all">All CEFR</option>
                        {CEFR_LEVELS.map((l) => (
                          <option key={l} value={l}>
                            CEFR {l}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Filter by activity"
                        value={studentActivityFilter}
                        onChange={(e) =>
                          setStudentActivityFilter(
                            e.target.value as 'all' | 'active' | 'needs_attention'
                          )
                        }
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="all">All Activity</option>
                        <option value="active">Active Learners</option>
                        <option value="needs_attention">No Lessons Yet</option>
                      </select>
                    </div>
                  </div>

                  {filteredStudents.length === 0 ? (
                    <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg">
                      <p className="text-sm text-slate-600">
                        No registered student accounts match your filter yet.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-2.5 pr-3 font-medium">Student</th>
                            <th className="py-2.5 px-3 font-medium">CEFR</th>
                            <th className="py-2.5 px-3 font-medium text-right">
                              Completed
                            </th>
                            <th className="py-2.5 pl-3 font-medium text-right">
                              XP
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {paginatedStudents.map((stu) => (
                            <tr
                              key={stu.uid}
                              onClick={() => selectTab('students', { studentId: stu.uid })}
                              className={`cursor-pointer transition-colors ${
                                activeSelectedStudent?.uid === stu.uid
                                  ? 'bg-[#1D4ED8]/5'
                                  : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-3 pr-3">
                                <p className="font-semibold text-slate-900">
                                  {stu.displayName}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {stu.email}
                                </p>
                              </td>
                              <td className="py-3 px-3 font-mono text-xs text-slate-700">
                                {stu.cefrLevel}
                              </td>
                              <td className="py-3 px-3 font-mono text-xs text-right tabular-nums text-slate-700">
                                {stu.lessonsCompleted}
                              </td>
                              <td className="py-3 pl-3 font-mono text-xs text-right tabular-nums font-semibold text-slate-900">
                                {stu.xp}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {filteredStudents.length > STUDENTS_PER_PAGE && (
                        <div className="flex items-center justify-between pt-4 mt-2 border-t border-slate-100 text-xs text-slate-600">
                          <span>
                            Showing {(safeStudentsPage - 1) * STUDENTS_PER_PAGE + 1}–
                            {Math.min(
                              safeStudentsPage * STUDENTS_PER_PAGE,
                              filteredStudents.length
                            )}{' '}
                            of {filteredStudents.length} students
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={safeStudentsPage <= 1}
                              onClick={() =>
                                setStudentsPage((p) => Math.max(1, p - 1))
                              }
                              className="px-2.5 py-1 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                            >
                              Previous
                            </button>
                            <span className="font-mono tabular-nums">
                              {safeStudentsPage} / {totalStudentPages}
                            </span>
                            <button
                              type="button"
                              disabled={safeStudentsPage >= totalStudentPages}
                              onClick={() =>
                                setStudentsPage((p) =>
                                  Math.min(totalStudentPages, p + 1)
                                )
                              }
                              className="px-2.5 py-1 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                            >
                              Next
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {/* Individual Student Performance & Activity Dossier */}
                <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
                  {!activeSelectedStudent ? (
                    <div className="py-12 text-center">
                      <Users className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                      <p className="text-sm font-medium text-slate-700">
                        Select a student from the roster
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Monitor individual scores, 4-skill progress, writing
                        submissions, and assign targeted exercises.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                        <div className="min-w-0">
                          <h2 className="font-display text-xl font-semibold text-slate-900">
                            {activeSelectedStudent.displayName}
                          </h2>
                          <p className="text-xs text-slate-500 break-all">
                            {activeSelectedStudent.email}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAssignStudentId(activeSelectedStudent.uid);
                            if (materials[0])
                              setAssignMaterialId(materials[0].id);
                            setShowAssignModal(true);
                          }}
                          className="px-3 py-2 min-h-[40px] text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] whitespace-nowrap cursor-pointer"
                        >
                          Assign Exercise
                        </button>
                      </div>

                      {/* Quick Student Profile KPIs */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                          <p className="text-[11px] text-slate-500">XP</p>
                          <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {activeSelectedStudent.xp}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                          <p className="text-[11px] text-slate-500">Streak</p>
                          <p className="font-mono text-sm font-semibold text-[#D97706] tabular-nums">
                            {activeSelectedStudent.streakDays || 1}d
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                          <p className="text-[11px] text-slate-500">Lessons</p>
                          <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {activeSelectedStudent.lessonsCompleted}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                          <p className="text-[11px] text-slate-500">Speaking</p>
                          <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {selectedStudentSpeaking.length}
                          </p>
                        </div>
                      </div>

                      {/* Student 4-Skill Progress Bars */}
                      <div className="space-y-2.5 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                        <p className="text-xs font-semibold text-slate-800">
                          Skill Performance Breakdown
                        </p>
                        {selectedStudentSkillBars.map((bar) => (
                          <div key={bar.label} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-medium text-slate-700">
                                {bar.label}
                              </span>
                              <span className="font-mono text-slate-600 tabular-nums">
                                {bar.meta} · {bar.pct}%
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${bar.color}`}
                                style={{ width: `${bar.pct}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <label
                          htmlFor="cefr-select"
                          className="text-xs font-semibold text-slate-700"
                        >
                          CEFR Placement
                        </label>
                        <select
                          id="cefr-select"
                          value={activeSelectedStudent.cefrLevel}
                          onChange={(e) => {
                            const lvl = e.target.value as CefrLevel;
                            void updateStudentCefrLevel(
                              activeSelectedStudent.uid,
                              lvl,
                              teacher.uid
                            ).then(() => {
                              setStudents((prev) =>
                                prev.map((s) =>
                                  s.uid === activeSelectedStudent.uid
                                    ? { ...s, cefrLevel: lvl }
                                    : s
                                )
                              );
                              setStatusBanner(
                                `Updated ${activeSelectedStudent.displayName} to CEFR ${lvl}.`
                              );
                            });
                          }}
                          className="px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                        >
                          {CEFR_LEVELS.map((l) => (
                            <option key={l} value={l}>
                              {l}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <h3 className="text-xs font-semibold text-slate-700 mb-2">
                          Listening & Lesson Performance (
                          {selectedStudentProgress.length})
                        </h3>
                        {selectedStudentProgress.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No completed exercises yet.
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {selectedStudentProgress.map((p) => (
                              <div
                                key={p.id}
                                className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-slate-900">
                                    {p.materialTitle}
                                  </span>
                                  <span className="font-mono font-semibold tabular-nums">
                                    {p.score}/{p.maxScore}
                                  </span>
                                </div>
                                <div className="flex gap-1.5">
                                  <input
                                    type="text"
                                    value={
                                      feedbackDrafts[p.id] ??
                                      p.teacherFeedback ??
                                      ''
                                    }
                                    onChange={(e) =>
                                      setFeedbackDrafts((prev) => ({
                                        ...prev,
                                        [p.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="Add feedback..."
                                    className="flex-1 px-2.5 py-1 text-xs bg-white border border-slate-300 rounded"
                                  />
                                  <button
                                    type="button"
                                    disabled={savingFeedbackId === p.id}
                                    onClick={() => void handleSaveFeedback(p.id)}
                                    className="px-2.5 py-1 text-xs font-semibold bg-slate-900 text-white rounded disabled:opacity-60 cursor-pointer"
                                  >
                                    {savingFeedbackId === p.id ? '...' : 'Save'}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div>
                        <h3 className="text-xs font-semibold text-slate-700 mb-2">
                          Writing Submissions ({selectedStudentWriting.length})
                        </h3>
                        {selectedStudentWriting.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No writing submissions yet.
                          </p>
                        ) : (
                          <ul className="space-y-1.5 text-xs text-slate-700">
                            {selectedStudentWriting.map((w) => (
                              <li
                                key={w.id}
                                className="flex items-center justify-between"
                              >
                                <span className="truncate pr-2">
                                  {w.materialTitle} ({w.wordCount}w)
                                </span>
                                <span className="font-mono text-slate-600 shrink-0">
                                  {w.status === 'reviewed'
                                    ? `${w.score}/100`
                                    : 'Pending'}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div>
                        <h3 className="text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
                          <Mic className="w-3.5 h-3.5 text-[#1D4ED8]" />
                          Speaking Assessments ({selectedStudentSpeaking.length})
                        </h3>
                        {selectedStudentSpeaking.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No AI speaking sessions recorded yet.
                          </p>
                        ) : (
                          <ul className="space-y-1.5 text-xs text-slate-700">
                            {selectedStudentSpeaking.slice(0, 5).map((s) => (
                              <li
                                key={s.id}
                                className="flex items-center justify-between"
                              >
                                <span className="truncate pr-2">
                                  {s.scenarioTitle} ({s.cefrLevel})
                                </span>
                                <span className="font-mono text-[#1D4ED8] font-semibold shrink-0 tabular-nums">
                                  {s.overallScore}/100
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div>
                        <h3 className="text-xs font-semibold text-slate-700 mb-2">
                          Lexicon Arena Activity ({selectedStudentGames.length})
                        </h3>
                        {selectedStudentGames.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No game sessions played yet.
                          </p>
                        ) : (
                          <p className="text-xs text-slate-600 font-mono tabular-nums">
                            {selectedStudentGames.length} matches · Best score{' '}
                            {Math.max(
                              ...selectedStudentGames.map((g) => g.score)
                            )}
                          </p>
                        )}
                      </div>

                      <div>
                        <h3 className="text-xs font-semibold text-slate-700 mb-2">
                          Assigned Work ({selectedStudentAssignments.length})
                        </h3>
                        {selectedStudentAssignments.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No materials assigned to this student.
                          </p>
                        ) : (
                          <ul className="space-y-1.5 text-xs text-slate-700">
                            {selectedStudentAssignments.map((a) => (
                              <li
                                key={a.id}
                                className="flex items-center justify-between"
                              >
                                <span className="truncate pr-2">
                                  {a.materialTitle}
                                </span>
                                <span className="font-mono text-slate-500 shrink-0">
                                  {a.status === 'completed'
                                    ? `${a.score}/${a.maxScore}`
                                    : a.dueDate}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {isBootstrap && (
                        <div className="pt-3 border-t border-slate-200">
                          <button
                            type="button"
                            disabled={promotingUid === activeSelectedStudent.uid}
                            onClick={() => {
                              setPromotingUid(activeSelectedStudent.uid);
                              setErrorBanner(null);
                              void promoteUserToTeacher(
                                activeSelectedStudent,
                                teacher.uid
                              )
                                .then(() =>
                                  setStatusBanner(
                                    `Added ${activeSelectedStudent.displayName} to teachers registry.`
                                  )
                                )
                                .catch(() =>
                                  setErrorBanner(
                                    `Could not promote ${activeSelectedStudent.displayName} to teacher.`
                                  )
                                )
                                .finally(() => setPromotingUid(null));
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50 cursor-pointer"
                          >
                            <Shield className="w-3.5 h-3.5" />
                            {promotingUid === activeSelectedStudent.uid
                              ? 'Granting Access...'
                              : 'Grant Teacher Registry Access'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </aside>
              </div>
            )}

            {/* MATERIALS STUDIO (CREATE, EDIT, UPLOAD READING/LISTENING, DELETE) */}
            {activeTab === 'materials' && (
              <section className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-semibold text-slate-900">
                      Materials & Exercises Studio
                    </h1>
                    <p className="text-sm text-slate-600 mt-0.5">
                      Create, edit, delete, or upload reading passages and
                      listening exercises across CEFR A1–C2.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={seedingStarter}
                      onClick={() =>
                        void runStarterSeed(
                          (count) =>
                            `Synchronized ${count} CEFR A1–C2 starter modules.`
                        )
                      }
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] text-xs font-semibold border border-slate-300 bg-white text-slate-800 rounded-lg hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {seedingStarter
                        ? 'Synchronizing...'
                        : 'Load A1–C2 Starter Pack'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetMaterialForm();
                        setShowMaterialModal(true);
                      }}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[42px] text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Create Lesson
                    </button>
                  </div>
                </div>

                {!materialsLoaded ? (
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                    {[1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 rounded-xl p-6 h-48 motion-safe:animate-pulse"
                      />
                    ))}
                  </div>
                ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {materials.map((m) => (
                    <article
                      key={m.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 flex flex-col card-interactive"
                    >
                      <div className="flex items-center gap-3 mb-3">
                        <SkillIconBadge skill={m.category} size="sm" />
                        <div className="text-xs text-slate-500 capitalize">
                          {m.category}
                          {m.topic ? ` · ${m.topic}` : ''}
                          {m.writingType && m.writingType !== 'general'
                            ? ` · ${m.writingType.replace('_', ' ')}`
                            : ''}{' '}
                          · CEFR {m.cefrLevel} ·{' '}
                          <span className="tabular-nums">
                            {m.durationMinutes} min
                          </span>
                        </div>
                      </div>
                      <h2 className="text-base font-semibold text-slate-900 mb-2">
                        {m.title}
                      </h2>
                      <p className="text-xs text-slate-600 leading-relaxed mb-4 flex-1">
                        {m.summary}
                      </p>
                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-slate-500">
                          {m.quizQuestions.length} MCQ ·{' '}
                          {m.trueFalseQuestions?.length || 0} T/F ·{' '}
                          {m.fillInGaps?.length || 0} gaps
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditMaterial(m)}
                            aria-label={`Edit ${m.title}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAssignMaterialId(m.id);
                              if (students[0])
                                setAssignStudentId(students[0].uid);
                              setShowAssignModal(true);
                            }}
                            className="px-2.5 py-1.5 min-h-[38px] text-xs font-semibold text-[#1D4ED8] hover:bg-[#1D4ED8]/10 rounded-md cursor-pointer"
                          >
                            Assign
                          </button>
                          {confirmDeleteMaterialId === m.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={deletingMaterialId === m.id}
                                onClick={() =>
                                  void handleDeleteMaterial(m.id, m.title)
                                }
                                className="px-2.5 py-1.5 min-h-[38px] text-[11px] font-semibold bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                              >
                                {deletingMaterialId === m.id
                                  ? 'Deleting...'
                                  : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMaterialId(null)}
                                className="px-2 py-1.5 min-h-[38px] text-[11px] text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMaterialId(m.id)}
                              aria-label={`Delete ${m.title}`}
                              className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
                )}
              </section>
            )}

            {/* ASSIGNMENTS */}
            {activeTab === 'assignments' && (
              <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-5 sm:mb-6">
                  <div>
                    <h1 className="font-display text-2xl font-semibold text-slate-900">
                      Student Assignments
                    </h1>
                    <p className="text-sm text-slate-600 mt-0.5">
                      Track due dates and completion scores across your roster.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (students[0]) setAssignStudentId(students[0].uid);
                      if (materials[0]) setAssignMaterialId(materials[0].id);
                      setShowAssignModal(true);
                    }}
                    className="w-full sm:w-auto px-4 py-2 min-h-[42px] text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] whitespace-nowrap cursor-pointer"
                  >
                    New Assignment
                  </button>
                </div>

                {assignments.length === 0 ? (
                  <p className="text-sm text-slate-500 py-8 text-center">
                    No assignments created yet.
                  </p>
                ) : (
                  <>
                    <div className="md:hidden space-y-3">
                      {assignments.map((a) => (
                        <div
                          key={`mob-tasgn-${a.id}`}
                          className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {a.studentName}
                              </p>
                              <p className="text-xs text-slate-700 mt-0.5">
                                {a.materialTitle}
                              </p>
                              <p className="text-xs font-mono text-slate-500 tabular-nums mt-0.5">
                                Due {a.dueDate}
                              </p>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${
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
                                ? `${a.score}/${a.maxScore}`
                                : 'Assigned'}
                            </span>
                          </div>
                          <div className="pt-2 border-t border-slate-200 flex justify-end">
                            {confirmDeleteAssignmentId === a.id ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={deletingAssignmentId === a.id}
                                  onClick={() =>
                                    void handleDeleteAssignment(
                                      a.id,
                                      a.materialTitle
                                    )
                                  }
                                  className="px-3 py-1.5 min-h-[36px] text-xs font-semibold bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                                >
                                  {deletingAssignmentId === a.id
                                    ? 'Removing...'
                                    : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDeleteAssignmentId(null)
                                  }
                                  className="px-2.5 py-1.5 min-h-[36px] text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteAssignmentId(a.id)
                                }
                                aria-label={`Remove assignment ${a.materialTitle}`}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-3 pr-4 font-medium">Student</th>
                            <th className="py-3 px-4 font-medium">Exercise</th>
                            <th className="py-3 px-4 font-medium">Due</th>
                            <th className="py-3 px-4 font-medium text-right">
                              Status
                            </th>
                            <th className="py-3 pl-4 font-medium text-right">
                              Manage
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {assignments.map((a) => (
                            <tr key={a.id}>
                              <td className="py-3 pr-4 font-semibold text-slate-900">
                                {a.studentName}
                              </td>
                              <td className="py-3 px-4 text-slate-700">
                                {a.materialTitle}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                                {a.dueDate}
                              </td>
                              <td className="py-3 px-4 text-right">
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
                              <td className="py-3 pl-4 text-right">
                                {confirmDeleteAssignmentId === a.id ? (
                                  <span className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={deletingAssignmentId === a.id}
                                      onClick={() =>
                                        void handleDeleteAssignment(
                                          a.id,
                                          a.materialTitle
                                        )
                                      }
                                      className="px-2 py-1 text-[11px] font-semibold bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                                    >
                                      {deletingAssignmentId === a.id
                                        ? 'Removing...'
                                        : 'Confirm'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmDeleteAssignmentId(null)
                                      }
                                      className="text-[11px] text-slate-600 hover:text-slate-900 cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteAssignmentId(a.id)
                                    }
                                    aria-label={`Remove assignment ${a.materialTitle}`}
                                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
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

            {/* SUBMISSIONS REVIEW & FEEDBACK QUEUE */}
            {activeTab === 'writing' && (
              <section className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-semibold text-slate-900">
                      Review Student Submissions &amp; Feedback
                    </h1>
                    <p className="text-sm text-slate-600 mt-0.5">
                      Grade essays, review quiz &amp; listening scores, and send
                      personalized teacher feedback.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => selectTab('writing', { reviewSubTab: 'writing' })}
                      className={`flex-1 sm:flex-none px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        reviewSubTab === 'writing'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Writing Assignments ({writingSubmissions.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => selectTab('writing', { reviewSubTab: 'lessons' })}
                      className={`flex-1 sm:flex-none px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        reviewSubTab === 'lessons'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Lesson &amp; Quiz Submissions ({progressRecords.length})
                    </button>
                  </div>
                </div>

                {reviewSubTab === 'writing' && (
                  <>
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'submitted', label: 'Needs Review' },
                          { id: 'reviewed', label: 'Reviewed' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setWritingStatusFilter(f.id)}
                          className={`px-3 py-1 text-xs font-medium rounded-md border cursor-pointer ${
                            writingStatusFilter === f.id
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    {filteredWritingSubmissions.length === 0 ? (
                      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                        No writing submissions match this filter yet.
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {filteredWritingSubmissions.map((sub) => (
                          <article
                            key={sub.id}
                            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                              <div>
                                <h2 className="text-base font-semibold text-slate-900">
                                  {sub.studentName} — {sub.materialTitle}
                                </h2>
                                <p className="text-xs text-slate-500 font-mono tabular-nums capitalize">
                                  {sub.writingType
                                    ? `${sub.writingType.replace('_', ' ')} · `
                                    : ''}
                                  CEFR {sub.cefrLevel} · {sub.wordCount} words
                                  {typeof sub.aiScore === 'number'
                                    ? ` · AI Pre-Check ${sub.aiScore}/100`
                                    : ''}
                                </p>
                              </div>
                              <span
                                className={`text-xs font-semibold ${
                                  sub.status === 'reviewed'
                                    ? 'text-[#059669]'
                                    : 'text-[#D97706]'
                                }`}
                              >
                                {sub.status === 'reviewed'
                                  ? `Reviewed (${sub.score}/100)`
                                  : 'Needs Review'}
                              </span>
                            </div>

                            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                              {sub.responseText}
                            </div>

                            {sub.aiFeedbackSummary && (
                              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                                <span className="font-semibold text-[#1D4ED8]">
                                  AI Pre-Check Summary:{' '}
                                </span>
                                {sub.aiFeedbackSummary}
                              </div>
                            )}

                            <div className="grid sm:grid-cols-12 gap-3 items-end">
                              <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                  Score (/100)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={writingScores[sub.id] ?? (sub.score || 85)}
                                  onChange={(e) =>
                                    setWritingScores((prev) => ({
                                      ...prev,
                                      [sub.id]: Number(e.target.value),
                                    }))
                                  }
                                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                                />
                              </div>
                              <div className="sm:col-span-7">
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                  Teacher Feedback
                                </label>
                                <input
                                  type="text"
                                  value={
                                    writingFeedbacks[sub.id] ??
                                    sub.teacherFeedback ??
                                    ''
                                  }
                                  onChange={(e) =>
                                    setWritingFeedbacks((prev) => ({
                                      ...prev,
                                      [sub.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Praise clarity, note grammar corrections..."
                                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                                />
                              </div>
                              <div className="sm:col-span-3 flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={gradingWritingId === sub.id}
                                  onClick={() => void handleGradeWriting(sub)}
                                  className="flex-1 py-2 px-4 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                                >
                                  {gradingWritingId === sub.id
                                    ? 'Saving...'
                                    : sub.status === 'reviewed'
                                    ? 'Update Review'
                                    : 'Publish Grade'}
                                </button>
                                {confirmDeleteSubmissionId === sub.id ? (
                                  <button
                                    type="button"
                                    disabled={deletingSubmissionId === sub.id}
                                    onClick={() =>
                                      void handleDeleteWritingSubmission(sub.id)
                                    }
                                    className="px-2.5 py-2 text-[11px] font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                                  >
                                    {deletingSubmissionId === sub.id
                                      ? '...'
                                      : 'Confirm'}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteSubmissionId(sub.id)
                                    }
                                    aria-label={`Delete submission from ${sub.studentName}`}
                                    className="p-2 text-slate-400 hover:text-red-600 rounded-lg border border-slate-200 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {reviewSubTab === 'lessons' && (
                  <div className="space-y-4">
                    {progressRecords.length === 0 ? (
                      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                        No listening, reading, or grammar quiz submissions
                        recorded yet.
                      </div>
                    ) : (
                      progressRecords.map((p) => (
                        <article
                          key={p.id}
                          className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <h2 className="text-sm font-semibold text-slate-900">
                                {p.studentName} — {p.materialTitle}
                              </h2>
                              <p className="text-xs text-slate-500 capitalize">
                                {p.category} · CEFR {p.cefrLevel} · +{p.xpEarned}{' '}
                                XP ·{' '}
                                {formatActivityDate(
                                  toJsDate(p.updatedAt || p.createdAt)
                                )}
                              </p>
                            </div>
                            <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
                              Score: {p.score}/{p.maxScore}
                            </span>
                          </div>

                          <div className="grid sm:grid-cols-12 gap-3 items-end">
                            <div className="sm:col-span-2">
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Score (/{p.maxScore})
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={Math.max(1, p.maxScore)}
                                value={progressScoreDrafts[p.id] ?? p.score}
                                onChange={(e) =>
                                  setProgressScoreDrafts((prev) => ({
                                    ...prev,
                                    [p.id]: Number(e.target.value),
                                  }))
                                }
                                className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-lg"
                              />
                            </div>
                            <div className="sm:col-span-7">
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Personalized Feedback
                              </label>
                              <input
                                type="text"
                                value={
                                  feedbackDrafts[p.id] ??
                                  p.teacherFeedback ??
                                  ''
                                }
                                onChange={(e) =>
                                  setFeedbackDrafts((prev) => ({
                                    ...prev,
                                    [p.id]: e.target.value,
                                  }))
                                }
                                placeholder="Add coaching notes or next steps..."
                                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <button
                                type="button"
                                disabled={savingFeedbackId === p.id}
                                onClick={() =>
                                  void handleSaveFeedback(
                                    p.id,
                                    p.teacherFeedback,
                                    p.maxScore
                                  )
                                }
                                className="w-full py-2 px-4 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                              >
                                {savingFeedbackId === p.id
                                  ? 'Saving...'
                                  : 'Save Review'}
                              </button>
                            </div>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        </main>
      </div>

      {/* ASSIGN MATERIAL MODAL */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-5 sm:p-6 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-semibold text-slate-900">
                Assign Exercise to Student
              </h2>
              <button
                type="button"
                aria-label="Close assign modal"
                onClick={() => setShowAssignModal(false)}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {students.length === 0 ? (
              <p className="text-sm text-slate-600 py-4">
                No students have registered yet.
              </p>
            ) : (
              <form onSubmit={handleAssignSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student
                  </label>
                  <select
                    required
                    value={assignStudentId}
                    onChange={(e) => setAssignStudentId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Select a student...</option>
                    {students.map((s) => (
                      <option key={s.uid} value={s.uid}>
                        {s.displayName} ({s.cefrLevel})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Lesson or Exercise
                  </label>
                  <select
                    required
                    value={assignMaterialId}
                    onChange={(e) => setAssignMaterialId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Select a material...</option>
                    {materials.map((m) => (
                      <option key={m.id} value={m.id}>
                        [{m.category.toUpperCase()}] {m.title} ({m.cefrLevel})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    required
                    value={assignDueDate}
                    onChange={(e) => setAssignDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Teacher Note (optional)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={600}
                    value={assignNote}
                    onChange={(e) => setAssignNote(e.target.value)}
                    placeholder="Listen in both US and UK accents before answering."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAssignModal(false)}
                    className="px-4 py-2 min-h-[44px] text-xs font-medium text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={assignSaving}
                    className="px-4 py-2 min-h-[44px] text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] cursor-pointer"
                  >
                    {assignSaving ? 'Assigning...' : 'Assign Exercise'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* CREATE / EDIT / UPLOAD MATERIAL MODAL */}
      {showMaterialModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="max-w-2xl w-full bg-white border border-slate-200 rounded-xl p-4 sm:p-6 my-4 sm:my-8 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-semibold text-slate-900">
                {editingMaterialId
                  ? 'Edit Learning Material'
                  : 'Create or Upload Material'}
              </h2>
              <button
                type="button"
                aria-label="Close material modal"
                onClick={() => {
                  setShowMaterialModal(false);
                  resetMaterialForm();
                }}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMaterial} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={matTitle}
                    onChange={(e) => setMatTitle(e.target.value)}
                    placeholder="British vs American Airport Announcements"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Skill Category
                  </label>
                  <select
                    value={matCategory}
                    onChange={(e) =>
                      setMatCategory(e.target.value as MaterialCategory)
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="listening">A. Listening Practice</option>
                    <option value="reading">D. Reading Material</option>
                    <option value="writing">C. Writing Assignment</option>
                    <option value="grammar">Grammar</option>
                    <option value="vocabulary">Vocabulary</option>
                    <option value="assessment">Diagnostic Assessment</option>
                  </select>
                </div>

                {matCategory === 'reading' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Reading Topic
                    </label>
                    <select
                      value={matTopic}
                      onChange={(e) => setMatTopic(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {READING_TOPICS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {matCategory === 'writing' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Writing Task Type
                    </label>
                    <select
                      value={matWritingType}
                      onChange={(e) =>
                        setMatWritingType(e.target.value as WritingType)
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {WRITING_TYPES.map((wt) => (
                        <option key={wt.id} value={wt.id}>
                          {wt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      CEFR Level
                    </label>
                    <select
                      value={matCefr}
                      onChange={(e) => setMatCefr(e.target.value as CefrLevel)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const).map(
                        (l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Minutes
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={matDuration}
                      onChange={(e) => setMatDuration(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Summary
                </label>
                <input
                  type="text"
                  required
                  minLength={5}
                  maxLength={500}
                  value={matSummary}
                  onChange={(e) => setMatSummary(e.target.value)}
                  placeholder="Concise description shown to students."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Lesson Guide / Reading Passage
                  </label>
                  <label className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Upload .txt / .md Passage
                    <input
                      type="file"
                      accept=".txt,.md"
                      onChange={(e) => void handleUploadTextFile(e, 'reading')}
                      className="hidden"
                    />
                  </label>
                </div>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  maxLength={8000}
                  value={matBody}
                  onChange={(e) => setMatBody(e.target.value)}
                  placeholder="Paste or upload reading passage / grammar explanation..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              {/* Listening Specific Fields */}
              {matCategory === 'listening' && (
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">
                      Listening Audio File, Script &amp; Accent
                    </span>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        {audioUploading
                          ? 'Uploading audio...'
                          : 'Upload Audio File (.mp3, .wav)'}
                        <input
                          type="file"
                          accept=".mp3,.wav,.ogg,.m4a,.aac,.webm,audio/*"
                          disabled={audioUploading}
                          onChange={(e) => void handleUploadAudioFile(e)}
                          className="hidden"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:underline cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        Upload Script (.txt)
                        <input
                          type="file"
                          accept=".txt,.md"
                          onChange={(e) =>
                            void handleUploadTextFile(e, 'audioScript')
                          }
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {matAudioUrl && (
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-600">
                        <span className="font-mono truncate pr-2">
                          Audio attached: {matAudioUrl}
                        </span>
                        <button
                          type="button"
                          onClick={() => setMatAudioUrl('')}
                          className="text-red-600 hover:underline shrink-0 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                      <audio controls src={matAudioUrl} className="w-full h-8" />
                    </div>
                  )}

                  <textarea
                    rows={3}
                    maxLength={8000}
                    value={matAudioScript}
                    onChange={(e) => setMatAudioScript(e.target.value)}
                    placeholder="Speaker A: Good morning! Could I book a ticket to London?..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Default Native Accent
                      </label>
                      <select
                        value={matAccent}
                        onChange={(e) =>
                          setMatAccent(e.target.value as AccentCode)
                        }
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="en-US">American English (en-US)</option>
                        <option value="en-GB">British English (en-GB)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Audio File URL (uploaded or external)
                      </label>
                      <input
                        type="text"
                        maxLength={500}
                        value={matAudioUrl}
                        onChange={(e) => setMatAudioUrl(e.target.value)}
                        placeholder="/api/media/audio/... or https://..."
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Writing Prompt Field */}
              {matCategory === 'writing' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Writing Prompt Instructions
                  </label>
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={matWritingPrompt}
                    onChange={(e) => setMatWritingPrompt(e.target.value)}
                    placeholder="Write 150 words arguing whether..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Spoken Example Sentences (one per line)
                </label>
                <textarea
                  rows={2}
                  value={matExamplesText}
                  onChange={(e) => setMatExamplesText(e.target.value)}
                  placeholder="Could you clarify the arrival gate?"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              {/* Multi-Item Vocabulary Explanation Builder */}
              {matCategory !== 'writing' && (
                <div className="pt-3 border-t border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-800">
                      Vocabulary Notes ({matVocabList.length})
                    </p>
                    <button
                      type="button"
                      onClick={handleAddVocabItem}
                      disabled={!matVocabTerm.trim() || !matVocabDef.trim()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-900 text-white rounded-md disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Add Term
                    </button>
                  </div>
                  {matVocabList.length > 0 && (
                    <div className="space-y-1.5">
                      {matVocabList.map((v, idx) => (
                        <div
                          key={`${v.term}-${idx}`}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200 text-xs"
                        >
                          <span className="truncate">
                            <strong>{v.term}</strong> ({v.partOfSpeech}) —{' '}
                            {v.definition}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setMatVocabList((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-slate-400 hover:text-red-600 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={matVocabTerm}
                      onChange={(e) => setMatVocabTerm(e.target.value)}
                      placeholder="Vocabulary word or phrase"
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={matVocabPos}
                      onChange={(e) => setMatVocabPos(e.target.value)}
                      placeholder="Part of speech (noun, verb...)"
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <input
                    type="text"
                    value={matVocabDef}
                    onChange={(e) => setMatVocabDef(e.target.value)}
                    placeholder="Clear definition..."
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={matVocabExample}
                    onChange={(e) => setMatVocabExample(e.target.value)}
                    placeholder="Example sentence..."
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              {/* Multi-Item True / False Question Builder */}
              {matCategory !== 'writing' && (
                <div className="pt-3 border-t border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-800">
                      True / False Statements ({matTfList.length})
                    </p>
                    <button
                      type="button"
                      onClick={handleAddTfItem}
                      disabled={!matTfStatement.trim()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] text-[11px] font-semibold bg-slate-900 text-white rounded-md disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Add T/F
                    </button>
                  </div>
                  {matTfList.length > 0 && (
                    <div className="space-y-1.5">
                      {matTfList.map((tf, idx) => (
                        <div
                          key={tf.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200 text-xs"
                        >
                          <span className="truncate">
                            [{tf.isTrue ? 'True' : 'False'}] {tf.statement}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setMatTfList((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-slate-400 hover:text-red-600 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <input
                    type="text"
                    value={matTfStatement}
                    onChange={(e) => setMatTfStatement(e.target.value)}
                    placeholder="Statement based on the passage..."
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={matTfIsTrue ? 'true' : 'false'}
                      onChange={(e) => setMatTfIsTrue(e.target.value === 'true')}
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="true">Correct Answer: True</option>
                      <option value="false">Correct Answer: False</option>
                    </select>
                    <input
                      type="text"
                      value={matTfExplanation}
                      onChange={(e) => setMatTfExplanation(e.target.value)}
                      placeholder="Explanation..."
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {/* Multi-Item Fill-in-the-gap Builder */}
              {matCategory !== 'writing' && (
                <div className="pt-3 border-t border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-800">
                      Fill-in-the-Gap Exercises ({matGapList.length})
                    </p>
                    <button
                      type="button"
                      onClick={handleAddGapItem}
                      disabled={!matGapBefore.trim() || !matGapAnswer.trim()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] text-[11px] font-semibold bg-slate-900 text-white rounded-md disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Add Gap
                    </button>
                  </div>
                  {matGapList.length > 0 && (
                    <div className="space-y-1.5">
                      {matGapList.map((gap, idx) => (
                        <div
                          key={gap.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200 text-xs"
                        >
                          <span className="truncate">
                            {gap.sentenceBefore}{' '}
                            <strong className="text-[#1D4ED8]">
                              [{gap.answer}]
                            </strong>{' '}
                            {gap.sentenceAfter}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setMatGapList((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-slate-400 hover:text-red-600 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={matGapBefore}
                      onChange={(e) => setMatGapBefore(e.target.value)}
                      placeholder="Text before gap..."
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={matGapAnswer}
                      onChange={(e) => setMatGapAnswer(e.target.value)}
                      placeholder="Missing word"
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={matGapAfter}
                      onChange={(e) => setMatGapAfter(e.target.value)}
                      placeholder="Text after gap..."
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <input
                    type="text"
                    value={matGapHint}
                    onChange={(e) => setMatGapHint(e.target.value)}
                    placeholder="Gap hint (optional)..."
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              {/* Multi-Item Multiple Choice Quiz Builder */}
              {matCategory !== 'writing' && (
                <div className="pt-3 border-t border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-800">
                      Multiple-Choice Quiz Questions ({matMcqList.length})
                    </p>
                    <button
                      type="button"
                      onClick={handleAddMcqItem}
                      disabled={
                        !matQuestionPrompt.trim() ||
                        !matOpt0.trim() ||
                        !matOpt1.trim()
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] text-[11px] font-semibold bg-slate-900 text-white rounded-md disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Add Question
                    </button>
                  </div>
                  {matMcqList.length > 0 && (
                    <div className="space-y-1.5">
                      {matMcqList.map((q, idx) => (
                        <div
                          key={q.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200 text-xs"
                        >
                          <span className="truncate">
                            Q{idx + 1}: {q.prompt} (Ans:{' '}
                            {q.options[q.correctIndex] || 'A'})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setMatMcqList((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-slate-400 hover:text-red-600 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <input
                    type="text"
                    value={matQuestionPrompt}
                    onChange={(e) => setMatQuestionPrompt(e.target.value)}
                    placeholder="Question prompt..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={matOpt0}
                      onChange={(e) => setMatOpt0(e.target.value)}
                      placeholder="Option A"
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={matOpt1}
                      onChange={(e) => setMatOpt1(e.target.value)}
                      placeholder="Option B"
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={matOpt2}
                      onChange={(e) => setMatOpt2(e.target.value)}
                      placeholder="Option C"
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={matCorrectIdx}
                      onChange={(e) => setMatCorrectIdx(Number(e.target.value))}
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value={0}>Correct: Option A</option>
                      <option value={1}>Correct: Option B</option>
                      <option value={2}>Correct: Option C</option>
                    </select>
                    <input
                      type="text"
                      value={matExplanation}
                      onChange={(e) => setMatExplanation(e.target.value)}
                      placeholder="Explanation..."
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowMaterialModal(false);
                    resetMaterialForm();
                  }}
                  className="px-4 py-2 min-h-[44px] text-xs font-medium text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={matSaving}
                  className="px-4 py-2 min-h-[44px] text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] cursor-pointer"
                >
                  {matSaving
                    ? 'Saving...'
                    : editingMaterialId
                    ? 'Save Changes'
                    : 'Publish Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
