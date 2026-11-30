import {
  BadgeStatus,
  GameSession,
  ProgressRecord,
  SpeakingSession,
  UserProfile,
  WeeklyChallengeStatus,
  XpRankInfo,
} from '../types';
import { WritingSubmission } from '../types';
import { getCurrentWeekWindow, toJsDate } from './dateUtils';

interface RankTier {
  level: number;
  title: string;
  minXp: number;
}

const RANK_TIERS: RankTier[] = [
  { level: 1, title: 'Starter Scholar', minXp: 0 },
  { level: 2, title: 'Foundations Learner', minXp: 200 },
  { level: 3, title: 'Rising Communicator', minXp: 500 },
  { level: 4, title: 'Fluent Explorer', minXp: 1000 },
  { level: 5, title: 'Articulate Speaker', minXp: 1800 },
  { level: 6, title: 'Distinguished Scholar', minXp: 3000 },
  { level: 7, title: 'C2 Virtuoso', minXp: 5000 },
];

export function getXpRankInfo(xp: number): XpRankInfo {
  const safeXp = Math.max(0, Math.round(xp || 0));
  let currentTier = RANK_TIERS[0];
  let nextTier: RankTier | null = RANK_TIERS[1];

  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (safeXp >= RANK_TIERS[i].minXp) {
      currentTier = RANK_TIERS[i];
      nextTier = RANK_TIERS[i + 1] ?? null;
    }
  }

  if (!nextTier) {
    return {
      level: currentTier.level,
      title: currentTier.title,
      nextTitle: null,
      currentXp: safeXp,
      levelMinXp: currentTier.minXp,
      nextLevelXp: null,
      xpIntoLevel: safeXp - currentTier.minXp,
      xpForNextLevel: 0,
      progressPct: 100,
    };
  }

  const span = nextTier.minXp - currentTier.minXp;
  const into = safeXp - currentTier.minXp;
  const pct = Math.min(100, Math.max(0, Math.round((into / span) * 100)));

  return {
    level: currentTier.level,
    title: currentTier.title,
    nextTitle: nextTier.title,
    currentXp: safeXp,
    levelMinXp: currentTier.minXp,
    nextLevelXp: nextTier.minXp,
    xpIntoLevel: into,
    xpForNextLevel: span - into,
    progressPct: pct,
  };
}

export function collectStudentActivityDates(params: {
  progressRecords: ProgressRecord[];
  speakingSessions: SpeakingSession[];
  writingSubmissions: WritingSubmission[];
  gameSessions: GameSession[];
}): Date[] {
  const dates: Date[] = [];
  for (const p of params.progressRecords) {
    const dt = toJsDate(p.updatedAt || p.createdAt);
    if (dt) dates.push(dt);
  }
  for (const s of params.speakingSessions) {
    if (s.status === 'failed') continue;
    const dt = toJsDate(s.endedAt || s.createdAt);
    if (dt) dates.push(dt);
  }
  for (const w of params.writingSubmissions) {
    const dt = toJsDate(w.createdAt);
    if (dt) dates.push(dt);
  }
  for (const g of params.gameSessions) {
    const dt = toJsDate(g.createdAt);
    if (dt) dates.push(dt);
  }
  return dates;
}

export function computeBadges(params: {
  student: UserProfile;
  progressRecords: ProgressRecord[];
  speakingSessions: SpeakingSession[];
  writingSubmissions: WritingSubmission[];
  gameSessions: GameSession[];
}): BadgeStatus[] {
  const {
    student,
    progressRecords,
    speakingSessions,
    writingSubmissions,
    gameSessions,
  } = params;

  const completedProgress = progressRecords.filter(
    (p) => p.status === 'completed'
  );
  const listeningDone = completedProgress.filter(
    (p) => p.category === 'listening'
  ).length;
  const readingDone = completedProgress.filter(
    (p) => p.category === 'reading'
  ).length;
  const completedSpeaking = speakingSessions.filter(
    (s) => !s.status || s.status === 'completed'
  );
  const speakingDone = completedSpeaking.length;
  const writingDone = writingSubmissions.length;

  const bestQuizPct = completedProgress.reduce((best, p) => {
    if (p.maxScore <= 0) return best;
    return Math.max(best, Math.round((p.score / p.maxScore) * 100));
  }, 0);

  const bestSpeakingScore = completedSpeaking.reduce(
    (best, s) => Math.max(best, s.overallScore),
    0
  );

  const totalWordsSolved = gameSessions.reduce(
    (sum, g) => sum + (g.wordsSolved || 0),
    0
  );

  const bestStreak = Math.max(student.streakDays || 0, student.longestStreak || 0);
  const totalLessons = Math.max(
    student.lessonsCompleted || 0,
    completedProgress.length + speakingDone + writingDone
  );

  const fourSkillsTouched =
    (listeningDone > 0 ? 1 : 0) +
    (speakingDone > 0 ? 1 : 0) +
    (writingDone > 0 ? 1 : 0) +
    (readingDone > 0 ? 1 : 0);

  const makeBadge = (
    id: string,
    title: string,
    description: string,
    category: BadgeStatus['category'],
    current: number,
    target: number,
    unit: string
  ): BadgeStatus => {
    const clamped = Math.min(current, target);
    return {
      id,
      title,
      description,
      category,
      current: clamped,
      target,
      progressPct: Math.min(100, Math.round((clamped / target) * 100)),
      unlocked: current >= target,
      metricLabel: `${clamped}/${target} ${unit}`,
    };
  };

  return [
    makeBadge(
      'first_step',
      'First Milestone',
      'Complete your first lesson, listening check, speaking session, or writing task.',
      'mastery',
      totalLessons,
      1,
      'activity'
    ),
    makeBadge(
      'streak_3',
      '3-Day Momentum',
      'Maintain a 3-day consecutive daily learning streak.',
      'streak',
      bestStreak,
      3,
      'days'
    ),
    makeBadge(
      'streak_7',
      'Weekly Devotion',
      'Reach a 7-day consecutive daily study streak.',
      'streak',
      bestStreak,
      7,
      'days'
    ),
    makeBadge(
      'listening_3',
      'Keen Listener',
      'Complete 3 listening comprehension exercises.',
      'listening',
      listeningDone,
      3,
      'lessons'
    ),
    makeBadge(
      'reading_3',
      'Passage Explorer',
      'Complete 3 CEFR reading comprehension passages.',
      'reading',
      readingDone,
      3,
      'passages'
    ),
    makeBadge(
      'speaking_2',
      'Confident Voice',
      'Complete 2 AI-guided voice conversation sessions.',
      'speaking',
      speakingDone,
      2,
      'sessions'
    ),
    makeBadge(
      'fluency_85',
      'Fluency Distinction',
      'Earn an overall speaking fluency score of 85 or higher.',
      'speaking',
      bestSpeakingScore,
      85,
      'score'
    ),
    makeBadge(
      'writing_2',
      'Crafted Prose',
      'Submit 2 writing tasks for AI and teacher feedback.',
      'writing',
      writingDone,
      2,
      'essays'
    ),
    makeBadge(
      'lexicon_25',
      'Lexicon Strategist',
      'Solve 25 vocabulary clues in Lexicon Arena.',
      'mastery',
      totalWordsSolved,
      25,
      'words'
    ),
    makeBadge(
      'accuracy_90',
      'Sharp Accuracy',
      'Achieve 90% or higher on a listening or reading check.',
      'mastery',
      bestQuizPct,
      90,
      '%'
    ),
    makeBadge(
      'all_four',
      'Balanced Polyglot',
      'Practice all four core skills: Listening, Speaking, Writing, and Reading.',
      'mastery',
      fourSkillsTouched,
      4,
      'skills'
    ),
    makeBadge(
      'xp_1000',
      'Millennial Scholar',
      'Accumulate 1,000 XP across your Fluentra study sessions.',
      'mastery',
      student.xp || 0,
      1000,
      'XP'
    ),
  ];
}

export function computeWeeklyChallenges(params: {
  student: UserProfile;
  progressRecords: ProgressRecord[];
  speakingSessions: SpeakingSession[];
  writingSubmissions: WritingSubmission[];
  gameSessions: GameSession[];
}): {
  weekKey: string;
  daysRemaining: number;
  challenges: WeeklyChallengeStatus[];
} {
  const { weekKey, startMs, endMs, daysRemaining } = getCurrentWeekWindow();
  const isInCurrentWeek = (raw: unknown): boolean => {
    const dt = toJsDate(raw);
    if (!dt) return false;
    const t = dt.getTime();
    return t >= startMs && t <= endMs;
  };

  let lessonsThisWeek = 0;
  let xpThisWeek = 0;

  for (const p of params.progressRecords) {
    if (p.status === 'completed' && isInCurrentWeek(p.updatedAt || p.createdAt)) {
      lessonsThisWeek += 1;
      xpThisWeek += p.xpEarned || 0;
    }
  }

  let speakingThisWeek = 0;
  for (const s of params.speakingSessions) {
    if ((!s.status || s.status === 'completed') && isInCurrentWeek(s.endedAt || s.createdAt)) {
      speakingThisWeek += 1;
      xpThisWeek += s.xpEarned || 0;
    }
  }

  let writingThisWeek = 0;
  for (const w of params.writingSubmissions) {
    if (isInCurrentWeek(w.createdAt)) {
      writingThisWeek += 1;
      xpThisWeek += 50;
    }
  }

  let gamesThisWeek = 0;
  for (const g of params.gameSessions) {
    if (isInCurrentWeek(g.createdAt)) {
      gamesThisWeek += 1;
      xpThisWeek += g.xpEarned || 0;
    }
  }

  const claimedSet = new Set(params.student.claimedChallengeIds || []);

  const makeChallenge = (
    slug: string,
    title: string,
    description: string,
    category: WeeklyChallengeStatus['category'],
    current: number,
    target: number,
    bonusXp: number
  ): WeeklyChallengeStatus => {
    const id = `${weekKey}_${slug}`;
    const clamped = Math.min(current, target);
    const isCompleted = current >= target;
    return {
      id,
      title,
      description,
      category,
      current: clamped,
      target,
      progressPct: Math.min(100, Math.round((clamped / target) * 100)),
      bonusXp,
      isCompleted,
      isClaimed: claimedSet.has(id),
    };
  };

  const challenges: WeeklyChallengeStatus[] = [
    makeChallenge(
      'lessons_3',
      'Cross-Skill Study Sprint',
      'Complete 3 listening, reading, or grammar lessons this week.',
      'reading',
      lessonsThisWeek,
      3,
      120
    ),
    makeChallenge(
      'speaking_2',
      'Voice Fluency Check-In',
      'Finish 2 AI speaking conversation sessions this week.',
      'speaking',
      speakingThisWeek,
      2,
      100
    ),
    makeChallenge(
      'writing_1',
      'Weekly Composition',
      'Draft and submit 1 writing assignment this week.',
      'writing',
      writingThisWeek,
      1,
      90
    ),
    makeChallenge(
      'lexicon_2',
      'Lexicon Arena Drills',
      'Play 2 Lexicon Arena vocabulary matches this week.',
      'vocabulary',
      gamesThisWeek,
      2,
      80
    ),
    makeChallenge(
      'xp_250',
      'Weekly XP Milestone',
      'Earn 250 XP from learning activities during this week.',
      'xp',
      xpThisWeek,
      250,
      150
    ),
  ];

  return {
    weekKey,
    daysRemaining,
    challenges,
  };
}
