import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Headphones,
  Lock,
  Mic,
  PenTool,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import {
  BadgeStatus,
  GameSession,
  LeaderboardEntry,
  ProgressRecord,
  SpeakingSession,
  UserProfile,
  WeeklyChallengeStatus,
  WritingSubmission,
} from '../types';
import {
  computeHistoricalStreakFromDates,
  getCurrentWeekWindow,
  toLocalDateKey,
} from '../lib/dateUtils';
import {
  collectStudentActivityDates,
  computeBadges,
  computeWeeklyChallenges,
  getXpRankInfo,
} from '../lib/gamification';
import {
  claimWeeklyChallengeBonus,
  toggleLeaderboardOptIn,
} from '../lib/fluentraService';
import { RadialProgressRing } from './SkillVisuals';

interface GamificationPanelProps {
  student: UserProfile;
  progressRecords: ProgressRecord[];
  speakingSessions: SpeakingSession[];
  writingSubmissions: WritingSubmission[];
  gameSessions: GameSession[];
  leaderboardEntries: LeaderboardEntry[];
  onNavigateSkill: (
    tab: 'listening' | 'speaking' | 'writing' | 'reading' | 'skills'
  ) => void;
}

type BadgeFilter = 'all' | 'unlocked' | 'in_progress';

export const GamificationPanel: React.FC<GamificationPanelProps> = ({
  student,
  progressRecords,
  speakingSessions,
  writingSubmissions,
  gameSessions,
  leaderboardEntries,
  onNavigateSkill,
}) => {
  const [badgeFilter, setBadgeFilter] = useState<BadgeFilter>('all');
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [togglingLeaderboard, setTogglingLeaderboard] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const claimingRef = useRef(false);

  const rankInfo = useMemo(() => getXpRankInfo(student.xp), [student.xp]);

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

  const weekSummary = useMemo(() => {
    const window = getCurrentWeekWindow();
    const { activeDateKeys, activeToday } =
      computeHistoricalStreakFromDates(activityDates);
    const todayKey = toLocalDateKey(new Date());
    const checkedInToday =
      activeToday || student.lastActiveDate === todayKey;

    const days = window.weekDays.map((d) => ({
      ...d,
      practiced: activeDateKeys.has(d.key),
      checkedIn:
        activeDateKeys.has(d.key) ||
        (d.isToday && student.lastActiveDate === todayKey),
    }));

    return {
      ...window,
      days,
      activeToday,
      checkedInToday,
    };
  }, [activityDates, student.lastActiveDate]);

  const badges = useMemo(
    () =>
      computeBadges({
        student,
        progressRecords,
        speakingSessions,
        writingSubmissions,
        gameSessions,
      }),
    [gameSessions, progressRecords, speakingSessions, student, writingSubmissions]
  );

  const unlockedBadgesCount = useMemo(
    () => badges.filter((b) => b.unlocked).length,
    [badges]
  );

  const filteredBadges = useMemo(() => {
    if (badgeFilter === 'unlocked') return badges.filter((b) => b.unlocked);
    if (badgeFilter === 'in_progress') return badges.filter((b) => !b.unlocked);
    return badges;
  }, [badgeFilter, badges]);

  const weeklyChallengeData = useMemo(
    () =>
      computeWeeklyChallenges({
        student,
        progressRecords,
        speakingSessions,
        writingSubmissions,
        gameSessions,
      }),
    [gameSessions, progressRecords, speakingSessions, student, writingSubmissions]
  );

  const bestStreak = Math.max(
    student.streakDays || 0,
    student.longestStreak || 0
  );

  const handleClaimChallenge = async (challenge: WeeklyChallengeStatus) => {
    if (!challenge.isCompleted || challenge.isClaimed || claimingId || claimingRef.current) return;
    claimingRef.current = true;
    setClaimingId(challenge.id);
    setActionError(null);
    setActionNotice(null);
    try {
      const awarded = await claimWeeklyChallengeBonus(
        student,
        challenge.id,
        challenge.bonusXp
      );
      if (awarded > 0) {
        setActionNotice(
          `Claimed +${awarded} bonus XP for "${challenge.title}".`
        );
      }
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Could not claim weekly challenge bonus right now.'
      );
    } finally {
      claimingRef.current = false;
      setClaimingId(null);
    }
  };

  const handleToggleLeaderboard = async () => {
    if (togglingLeaderboard) return;
    const nextState = !Boolean(student.leaderboardOptIn);
    setTogglingLeaderboard(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await toggleLeaderboardOptIn(student, nextState);
      setActionNotice(
        nextState
          ? 'Your display name, CEFR level, XP, and streak are now shared on the class study board.'
          : 'Removed your profile from the public class study board.'
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to update your leaderboard preference right now.'
      );
    } finally {
      setTogglingLeaderboard(false);
    }
  };

  const renderBadgeIcon = (category: BadgeStatus['category'], unlocked: boolean) => {
    const cls = `w-4 h-4 ${unlocked ? 'text-[#1D4ED8]' : 'text-slate-400'}`;
    switch (category) {
      case 'streak':
        return <Flame className={`w-4 h-4 ${unlocked ? 'text-[#D97706]' : 'text-slate-400'}`} />;
      case 'listening':
        return <Headphones className={cls} />;
      case 'speaking':
        return <Mic className={`w-4 h-4 ${unlocked ? 'text-[#059669]' : 'text-slate-400'}`} />;
      case 'writing':
        return <PenTool className={`w-4 h-4 ${unlocked ? 'text-[#D97706]' : 'text-slate-400'}`} />;
      case 'reading':
        return <BookOpen className={cls} />;
      default:
        return <Award className={cls} />;
    }
  };

  const getChallengeTargetTab = (
    category: WeeklyChallengeStatus['category']
  ): 'listening' | 'speaking' | 'writing' | 'reading' | 'skills' => {
    switch (category) {
      case 'speaking':
        return 'speaking';
      case 'writing':
        return 'writing';
      case 'reading':
        return 'reading';
      case 'listening':
        return 'listening';
      default:
        return 'skills';
    }
  };

  return (
    <section className="space-y-8">
      {(actionNotice || actionError) && (
        <div
          role={actionError ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
            actionError
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <span>{actionError || actionNotice}</span>
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setActionNotice(null);
            }}
            className="text-xs font-semibold underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 1. XP Rank & Daily Learning Streak Hero */}
      <div className="grid lg:grid-cols-12 gap-5">
        <article className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <p className="text-xs font-semibold text-[#1D4ED8] mb-1">
              XP Progression · Level {rankInfo.level}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
              {rankInfo.title}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Earn XP from listening lessons, speaking sessions, writing tasks,
              weekly challenges, and Lexicon Arena drills.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pt-4 border-t border-slate-100">
            <RadialProgressRing
              value={rankInfo.progressPct}
              size={84}
              strokeWidth={7}
              accentColor="#1D4ED8"
              label={
                rankInfo.nextTitle
                  ? `Next: ${rankInfo.nextTitle}`
                  : 'Highest Tier Reached'
              }
              sublabel={
                rankInfo.nextTitle
                  ? `${rankInfo.xpForNextLevel} XP needed`
                  : `${rankInfo.currentXp} total XP`
              }
            />

            <div className="grid grid-cols-2 gap-3 shrink-0">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-[11px] text-slate-500">Total XP</p>
                <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-0.5">
                  {rankInfo.currentXp}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-[11px] text-slate-500">Badges Earned</p>
                <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-0.5">
                  {unlockedBadgesCount}/{badges.length}
                </p>
              </div>
            </div>
          </div>
        </article>

        <article className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#D97706] mb-1">
                Daily Learning Streak
              </p>
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
                  {student.streakDays || 1}
                </span>
                <span className="text-sm font-medium text-slate-600">
                  consecutive {(student.streakDays || 1) === 1 ? 'day' : 'days'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                Personal record: {bestStreak}{' '}
                {bestStreak === 1 ? 'day' : 'days'} ·{' '}
                {weekSummary.activeToday
                  ? 'Practice logged today'
                  : 'Checked in today — complete 1 exercise to log practice'}
              </p>
            </div>
            <span
              aria-hidden="true"
              className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-[#D97706] flex items-center justify-center shrink-0"
            >
              <Flame className="w-5 h-5" />
            </span>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
              <span>This Week ({weekSummary.weekKey})</span>
              <span className="font-mono tabular-nums">
                {weekSummary.days.filter((d) => d.practiced).length}/7 active days
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {weekSummary.days.map((day) => (
                <div
                  key={day.key}
                  className={`rounded-lg border px-0.5 sm:px-1.5 py-2 sm:py-2.5 text-center transition-colors ${
                    day.practiced
                      ? 'bg-emerald-50 border-emerald-200 text-[#059669]'
                      : day.checkedIn
                        ? 'bg-amber-50 border-amber-200 text-[#D97706]'
                        : day.isToday
                          ? 'bg-blue-50 border-blue-200 text-[#1D4ED8]'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  <p className="text-[10px] sm:text-[11px] font-medium truncate">{day.shortLabel}</p>
                  <p className="font-mono text-xs font-semibold tabular-nums mt-1">
                    {day.practiced ? '✓' : day.dayNumber}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </article>
      </div>

      {/* 2. Weekly Challenges */}
      <article className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#1D4ED8]" />
              <h2 className="font-display text-2xl font-semibold text-slate-900">
                Weekly Challenges
              </h2>
            </div>
            <p className="text-sm text-slate-600 mt-0.5">
              Complete weekly targets across English skills to claim bonus XP.
            </p>
          </div>
          <div className="text-xs font-mono text-slate-600 tabular-nums shrink-0">
            {weeklyChallengeData.weekKey} · {weeklyChallengeData.daysRemaining}{' '}
            {weeklyChallengeData.daysRemaining === 1 ? 'day' : 'days'} remaining
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {weeklyChallengeData.challenges.map((ch) => (
            <div
              key={ch.id}
              className="py-4 first:pt-5 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {ch.title}
                    </h3>
                    <p className="text-xs text-slate-600">{ch.description}</p>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                    <span className="text-slate-600">
                      {ch.current}/{ch.target}
                    </span>
                    <span className="font-semibold text-[#1D4ED8]">
                      +{ch.bonusXp} XP
                    </span>
                  </div>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      ch.isCompleted ? 'bg-[#059669]' : 'bg-[#1D4ED8]'
                    }`}
                    style={{ width: `${ch.progressPct}%` }}
                  />
                </div>
              </div>

              <div className="shrink-0 flex items-center md:justify-end">
                {ch.isClaimed ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] whitespace-nowrap">
                    <CheckCircle2 className="w-4 h-4" />
                    Claimed +{ch.bonusXp} XP
                  </span>
                ) : ch.isCompleted ? (
                  <button
                    type="button"
                    disabled={claimingId === ch.id}
                    onClick={() => void handleClaimChallenge(ch)}
                    className="w-full md:w-auto min-h-[42px] px-4 py-2 text-xs font-semibold bg-[#059669] text-white rounded-lg hover:bg-emerald-700 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {claimingId === ch.id
                      ? 'Claiming...'
                      : `Claim +${ch.bonusXp} XP`}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateSkill(getChallengeTargetTab(ch.category))
                    }
                    className="w-full md:w-auto min-h-[42px] px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Practice Skill
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </article>

      {/* 3. Achievements & Badges */}
      <article className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D97706]" />
              <h2 className="font-display text-2xl font-semibold text-slate-900">
                Achievements &amp; Badges
              </h2>
            </div>
            <p className="text-sm text-slate-600 mt-0.5">
              {unlockedBadgesCount} of {badges.length} milestones unlocked from
              your real study history.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-auto">
            {(
              [
                { id: 'all', label: `All (${badges.length})` },
                { id: 'unlocked', label: `Unlocked (${unlockedBadgesCount})` },
                {
                  id: 'in_progress',
                  label: `In Progress (${badges.length - unlockedBadgesCount})`,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setBadgeFilter(opt.id)}
                className={`flex-1 sm:flex-none min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap text-center cursor-pointer ${
                  badgeFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBadges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                badge.unlocked
                  ? 'bg-white border-slate-200'
                  : 'bg-slate-50/70 border-slate-200/80'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span
                    aria-hidden="true"
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                      badge.unlocked
                        ? 'bg-blue-50/60 border-blue-200'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    {renderBadgeIcon(badge.category, badge.unlocked)}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      badge.unlocked ? 'text-[#059669]' : 'text-slate-500'
                    }`}
                  >
                    {badge.unlocked ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Unlocked
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        Locked
                      </>
                    )}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-slate-900">
                  {badge.title}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {badge.description}
                </p>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600">
                  <span>{badge.metricLabel}</span>
                  <span>{badge.progressPct}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-200/70 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      badge.unlocked ? 'bg-[#059669]' : 'bg-[#1D4ED8]'
                    }`}
                    style={{ width: `${badge.progressPct}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </article>

      {/* 4. Optional Privacy-First Class Leaderboard */}
      <article className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1D4ED8]" />
              <h2 className="font-display text-2xl font-semibold text-slate-900">
                Optional Study Leaderboard
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-1 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#059669] shrink-0" />
              <span>
                Opt-in only. Shares display name, CEFR level, XP, and streak
                — your email and private submissions stay hidden.
              </span>
            </p>
          </div>

          <button
            type="button"
            disabled={togglingLeaderboard}
            aria-pressed={Boolean(student.leaderboardOptIn)}
            onClick={() => void handleToggleLeaderboard()}
            className={`w-full lg:w-auto min-h-[44px] px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-normal sm:whitespace-nowrap text-center shrink-0 cursor-pointer disabled:opacity-60 ${
              student.leaderboardOptIn
                ? 'bg-emerald-50 border-emerald-200 text-[#059669] hover:bg-emerald-100'
                : 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            {togglingLeaderboard
              ? 'Updating...'
              : student.leaderboardOptIn
                ? 'Joined Leaderboard · Click to Leave'
                : 'Join Study Leaderboard'}
          </button>
        </div>

        {leaderboardEntries.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg">
            <p className="text-sm font-medium text-slate-700">
              No learners have opted into the study leaderboard yet.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Click &ldquo;Join Study Leaderboard&rdquo; above to share your
              live XP and streak progress.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-700 dark:text-neutral-200">
                  <th className="py-2.5 pr-4 font-medium">Rank</th>
                  <th className="py-2.5 px-4 font-medium">Learner</th>
                  <th className="py-2.5 px-4 font-medium">CEFR</th>
                  <th className="py-2.5 px-4 font-medium text-right">Streak</th>
                  <th className="py-2.5 px-4 font-medium text-right">
                    Lessons
                  </th>
                  <th className="py-2.5 pl-4 font-medium text-right">XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm tabular-nums">
                {leaderboardEntries.slice(0, 20).map((entry, idx) => {
                  const isMe = entry.uid === student.uid;
                  return (
                    <tr
                      key={entry.uid}
                      className={
                        isMe
                          ? 'bg-slate-100 dark:bg-neutral-900'
                          : 'hover:bg-slate-50 dark:hover:bg-neutral-900/70'
                      }
                    >
                      <td className="py-3 pr-4 font-mono text-xs text-slate-900 dark:text-white">
                        #{idx + 1}
                      </td>
                      <td className="py-3 px-4 text-slate-900 dark:text-white">
                        {entry.displayName}
                        {isMe && (
                          <span className="ml-2 text-xs text-emerald-700 dark:text-emerald-400">
                            (You)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-800 dark:text-neutral-200">
                        {entry.cefrLevel}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-right text-amber-700 dark:text-amber-400">
                        {entry.streakDays}d
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-right text-slate-800 dark:text-neutral-200">
                        {entry.lessonsCompleted}
                      </td>
                      <td className="py-3 pl-4 font-mono text-xs text-right text-slate-900 dark:text-white">
                        {entry.xp} XP
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </section>
  );
};
