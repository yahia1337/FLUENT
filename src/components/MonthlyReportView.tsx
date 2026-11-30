import React, { useMemo } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Headphones,
  Mic,
  PenTool,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Assignment,
  GameSession,
  LearningMaterial,
  ProgressRecord,
  SpeakingSession,
  UserProfile,
  WritingSubmission,
} from '../types';
import { toJsDate } from '../lib/dateUtils';
import { getXpRankInfo } from '../lib/gamification';

interface MonthlyReportViewProps {
  student: UserProfile;
  materials: LearningMaterial[];
  progressRecords: ProgressRecord[];
  speakingSessions: SpeakingSession[];
  writingSubmissions: WritingSubmission[];
  gameSessions: GameSession[];
  assignments: Assignment[];
  onNavigateSkill: (
    tab: 'listening' | 'speaking' | 'writing' | 'reading' | 'skills'
  ) => void;
}

export const MonthlyReportView: React.FC<MonthlyReportViewProps> = ({
  student,
  materials,
  progressRecords,
  speakingSessions,
  writingSubmissions,
  gameSessions,
  onNavigateSkill,
}) => {
  const thirtyDaysAgoMs = useMemo(
    () => Date.now() - 30 * 24 * 60 * 60 * 1000,
    []
  );

  const recentProgress = useMemo(
    () =>
      progressRecords.filter((p) => {
        const dt = toJsDate(p.updatedAt || p.createdAt);
        return dt ? dt.getTime() >= thirtyDaysAgoMs : true;
      }),
    [progressRecords, thirtyDaysAgoMs]
  );

  const recentSpeaking = useMemo(
    () =>
      speakingSessions.filter((s) => {
        if (s.status && s.status !== 'completed') return false;
        const dt = toJsDate(s.endedAt || s.createdAt);
        return dt ? dt.getTime() >= thirtyDaysAgoMs : true;
      }),
    [thirtyDaysAgoMs, speakingSessions]
  );

  const recentWriting = useMemo(
    () =>
      writingSubmissions.filter((w) => {
        const dt = toJsDate(w.updatedAt || w.createdAt);
        return dt ? dt.getTime() >= thirtyDaysAgoMs : true;
      }),
    [thirtyDaysAgoMs, writingSubmissions]
  );

  const recentGames = useMemo(
    () =>
      gameSessions.filter((g) => {
        const dt = toJsDate(g.createdAt);
        return dt ? dt.getTime() >= thirtyDaysAgoMs : true;
      }),
    [gameSessions, thirtyDaysAgoMs]
  );

  // 1. Practice Hours Estimation (uses actual speaking duration when recorded)
  const practiceHours = useMemo(() => {
    const speakingMins = recentSpeaking.reduce(
      (sum, s) =>
        sum +
        (typeof s.duration === 'number' && s.duration > 0
          ? Math.max(1, Math.round(s.duration / 60))
          : 10),
      0
    );
    const totalMins =
      recentProgress.filter((p) => p.status === 'completed').length * 15 +
      speakingMins +
      recentWriting.length * 20 +
      recentGames.length * 5 +
      (student.lessonsCompleted || 0) * 5;

    const hours = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return {
      hours,
      mins,
      formatted: hours > 0 ? `${hours} hrs ${mins} mins` : `${mins} mins`,
    };
  }, [recentGames.length, recentProgress, recentSpeaking, recentWriting.length, student.lessonsCompleted]);

  // 2. Skill Averages & Weakest Skill Analysis
  const skillAnalysis = useMemo(() => {
    const calcCatAvg = (cat: string) => {
      const items = recentProgress.filter(
        (p) => p.category === cat && p.status === 'completed' && p.maxScore > 0
      );
      if (items.length === 0) return null;
      const totalPct = items.reduce(
        (sum, p) => sum + (p.score / p.maxScore) * 100,
        0
      );
      return Math.round(totalPct / items.length);
    };

    const listeningAvg = calcCatAvg('listening');
    const readingAvg = calcCatAvg('reading');

    const speakingAvg =
      recentSpeaking.length > 0
        ? Math.round(
            recentSpeaking.reduce((sum, s) => sum + s.overallScore, 0) /
              recentSpeaking.length
          )
        : null;

    const writingScores = recentWriting
      .map((w) =>
        w.status === 'reviewed'
          ? w.score
          : typeof w.aiScore === 'number'
            ? w.aiScore
            : null
      )
      .filter((s): s is number => s !== null);

    const writingAvg =
      writingScores.length > 0
        ? Math.round(
            writingScores.reduce((sum, s) => sum + s, 0) / writingScores.length
          )
        : null;

    const tracks = [
      { id: 'listening' as const, name: 'Listening', avg: listeningAvg ?? 70, count: recentProgress.filter(p => p.category === 'listening').length },
      { id: 'speaking' as const, name: 'Speaking', avg: speakingAvg ?? 70, count: recentSpeaking.length },
      { id: 'writing' as const, name: 'Writing', avg: writingAvg ?? 70, count: recentWriting.length },
      { id: 'reading' as const, name: 'Reading', avg: readingAvg ?? 70, count: recentProgress.filter(p => p.category === 'reading').length },
    ];

    tracks.sort((a, b) => a.avg - b.avg);
    const weakest = tracks[0];
    const strongest = tracks[tracks.length - 1];

    return {
      tracks,
      weakest,
      strongest,
    };
  }, [recentProgress, recentSpeaking, recentWriting]);

  // 3. What Improved & What Needs Improvement
  const insights = useMemo(() => {
    const improved: string[] = [];
    const needsImprovement: string[] = [];

    if ((student.streakDays || 1) >= 3) {
      improved.push(`Maintained a consistent study streak of ${student.streakDays || 1} consecutive days.`);
    } else {
      needsImprovement.push('Build a daily learning habit by practicing at least once every day to grow your streak.');
    }

    if (skillAnalysis.strongest.avg >= 80) {
      improved.push(`Excelled in ${skillAnalysis.strongest.name} with an impressive average score of ${skillAnalysis.strongest.avg}%.`);
    }

    if (recentSpeaking.length >= 2) {
      improved.push(`Completed ${recentSpeaking.length} Live Coach speaking sessions with active pronunciation and grammar feedback.`);
    } else {
      needsImprovement.push('Practice more conversations with Asset Live Coach to boost spoken fluency.');
    }

    if (skillAnalysis.weakest.avg < 75) {
      needsImprovement.push(`${skillAnalysis.weakest.name} is currently your lowest scoring skill track (${skillAnalysis.weakest.avg}% avg). Spend extra time here.`);
    }

    if (recentWriting.length === 0) {
      needsImprovement.push('Submit at least one writing assignment for AI grammar and vocabulary feedback.');
    } else {
      improved.push(`Submitted ${recentWriting.length} written responses for assessment.`);
    }

    if (improved.length === 0) {
      improved.push('Started your Fluentra learning journey and initialized your CEFR study profile.');
    }

    if (needsImprovement.length === 0) {
      needsImprovement.push('Keep up your current momentum across all four English skill tracks!');
    }

    return { improved, needsImprovement };
  }, [recentSpeaking.length, recentWriting.length, skillAnalysis, student.streakDays]);

  // 4. What should they study next?
  const recommendations = useMemo(() => {
    const completedIds = new Set([
      ...progressRecords.filter((p) => p.status === 'completed').map((p) => p.materialId),
      ...writingSubmissions.map((w) => w.materialId),
    ]);

    const targetCat = skillAnalysis.weakest.id === 'speaking' ? 'listening' : skillAnalysis.weakest.id;

    return materials
      .filter((m) => !completedIds.has(m.id) && m.cefrLevel === student.cefrLevel)
      .sort((a, b) => (a.category === targetCat ? -1 : 1))
      .slice(0, 3);
  }, [materials, progressRecords, skillAnalysis.weakest.id, student.cefrLevel, writingSubmissions]);

  const rankInfo = useMemo(() => getXpRankInfo(student.xp), [student.xp]);

  return (
    <section className="space-y-8">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
        <div>
          <p className="text-xs font-semibold text-[#1D4ED8] mb-1">
            Monthly Performance Analytics · CEFR Level {student.cefrLevel}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
            Monthly Performance Report
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            A comprehensive overview of your progress, strengths, practice hours,
            and personalized study recommendations over the past 30 days.
          </p>
        </div>

        <div className="shrink-0 bg-slate-50 border border-slate-200 rounded-xl p-4 sm:px-5 sm:py-4 flex items-center gap-3.5 sm:gap-4">
          <Award className="w-8 h-8 text-[#1D4ED8] shrink-0" />
          <div>
            <p className="text-xs text-slate-500">Rank Tier</p>
            <p className="font-mono text-sm font-semibold text-slate-900">
              Level {rankInfo.level} · {rankInfo.title}
            </p>
            <p className="text-[11px] text-slate-500 font-mono tabular-nums">
              {student.xp} total XP · {student.streakDays || 1}d streak
            </p>
          </div>
        </div>
      </div>

      {/* 5 Key Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-5">
          <p className="text-xs text-slate-500">Practice Time (30d)</p>
          <p className="font-mono text-lg sm:text-xl font-semibold text-slate-900 tabular-nums mt-1 break-words">
            {practiceHours.formatted}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-5">
          <p className="text-xs text-slate-500">Completed Lessons</p>
          <p className="font-mono text-lg sm:text-xl font-semibold text-slate-900 tabular-nums mt-1">
            {student.lessonsCompleted}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-5">
          <p className="text-xs text-slate-500">Live Coach Sessions</p>
          <p className="font-mono text-lg sm:text-xl font-semibold text-slate-900 tabular-nums mt-1">
            {speakingSessions.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-5">
          <p className="text-xs text-slate-500">Strongest Skill</p>
          <p className="font-mono text-base sm:text-xl font-semibold text-[#059669] tabular-nums mt-1 break-words">
            {skillAnalysis.strongest.name} ({skillAnalysis.strongest.avg}%)
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 bg-white border border-slate-200 rounded-xl p-3.5 sm:p-5">
          <p className="text-xs text-slate-500">Weakest Skill</p>
          <p className="font-mono text-base sm:text-xl font-semibold text-[#D97706] tabular-nums mt-1 break-words">
            {skillAnalysis.weakest.name} ({skillAnalysis.weakest.avg}%)
          </p>
        </div>
      </div>

      {/* What Improved vs What Needs Improvement */}
      <div className="grid lg:grid-cols-2 gap-6">
        <article className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#059669]" />
            <h2 className="font-display text-xl font-semibold text-slate-900">
              What Improved?
            </h2>
          </div>
          <ul className="space-y-3">
            {insights.improved.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-slate-700">
                <CheckCircle2 className="w-4 h-4 text-[#059669] mt-0.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-[#D97706]" />
            <h2 className="font-display text-xl font-semibold text-slate-900">
              What Needs Improvement?
            </h2>
          </div>
          <ul className="space-y-3">
            {insights.needsImprovement.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-slate-700">
                <TrendingDown className="w-4 h-4 text-[#D97706] mt-0.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </article>
      </div>

      {/* Skill Tracks Breakdown */}
      <article className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
        <h2 className="font-display text-xl font-semibold text-slate-900">
          Four Main English Skills Analysis
        </h2>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {skillAnalysis.tracks.map((track) => (
            <div
              key={track.id}
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  {track.name}
                </span>
                <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                  {track.avg}% avg
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    track.id === 'listening'
                      ? 'bg-[#1D4ED8]'
                      : track.id === 'speaking'
                        ? 'bg-[#059669]'
                        : track.id === 'writing'
                          ? 'bg-[#D97706]'
                          : 'bg-slate-800'
                  }`}
                  style={{ width: `${track.avg}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500">
                {track.count} activities logged
              </p>
            </div>
          ))}
        </div>
      </article>

      {/* What should they study next? */}
      <article className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              What Should You Study Next?
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Personalized lesson recommendations targeted at strengthening your
              weakest areas for CEFR {student.cefrLevel}.
            </p>
          </div>
        </div>

        {recommendations.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">
            You have completed all available lessons for your current CEFR level! Ask
            your teacher to assign advanced materials or change your CEFR level.
          </p>
        ) : (
          <div className="grid md:grid-cols-3 gap-5">
            {recommendations.map((m) => (
              <div
                key={m.id}
                className="border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 bg-slate-50/50"
              >
                <div>
                  <span className="text-xs text-slate-500 capitalize font-mono">
                    {m.category} · CEFR {m.cefrLevel}
                  </span>
                  <h3 className="text-base font-semibold text-slate-900 mt-1">
                    {m.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                    {m.summary}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {m.durationMinutes} min
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateSkill(
                        m.category === 'listening'
                          ? 'listening'
                          : m.category === 'reading'
                            ? 'reading'
                            : m.category === 'writing'
                              ? 'writing'
                              : 'skills'
                      )
                    }
                    className="min-h-[40px] px-3.5 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] cursor-pointer"
                  >
                    Start Lesson
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  );
};
