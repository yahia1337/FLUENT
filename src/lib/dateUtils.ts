export function toJsDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'object') {
    const record = value as {
      toDate?: () => Date;
      seconds?: number;
      _seconds?: number;
    };
    if (typeof record.toDate === 'function') {
      try {
        const d = record.toDate();
        return Number.isNaN(d.getTime()) ? null : d;
      } catch {
        return null;
      }
    }
    const sec =
      typeof record.seconds === 'number'
        ? record.seconds
        : typeof record._seconds === 'number'
          ? record._seconds
          : null;
    if (sec !== null) {
      const d = new Date(sec * 1000);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  return null;
}

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLast7Days(): { key: string; shortLabel: string; fullDate: string }[] {
  const days: { key: string; shortLabel: string; fullDate: string }[] = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    days.push({
      key: toLocalDateKey(dt),
      shortLabel: dt.toLocaleDateString('en-US', { weekday: 'short' }),
      fullDate: dt.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
    });
  }
  return days;
}

export function formatActivityDate(date: Date | null): string {
  if (!date) return 'Just now';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function shiftLocalDateKey(dateKey: string, deltaDays: number): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + deltaDays);
    return toLocalDateKey(fallback);
  }
  const dt = new Date(parts[0], parts[1] - 1, parts[2] + deltaDays);
  return toLocalDateKey(dt);
}

export function getCurrentIsoWeekKey(date: Date = new Date()): string {
  const target = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  );
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export interface WeekWindowDay {
  key: string;
  shortLabel: string;
  dayNumber: string;
  isToday: boolean;
  isFuture: boolean;
}

export function getCurrentWeekWindow(now: Date = new Date()): {
  weekKey: string;
  startMs: number;
  endMs: number;
  daysRemaining: number;
  weekDays: WeekWindowDay[];
} {
  const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon..6=Sat
  const offsetFromMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + offsetFromMonday,
    0,
    0,
    0,
    0
  );
  const sundayEnd = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + 6,
    23,
    59,
    59,
    999
  );
  const todayKey = toLocalDateKey(now);
  const weekDays: WeekWindowDay[] = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + i
    );
    const key = toLocalDateKey(dt);
    weekDays.push({
      key,
      shortLabel: dt.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNumber: String(dt.getDate()),
      isToday: key === todayKey,
      isFuture: key > todayKey,
    });
  }

  const daysRemaining = Math.max(
    1,
    7 - (dayOfWeek === 0 ? 7 : dayOfWeek) + 1
  );

  return {
    weekKey: getCurrentIsoWeekKey(now),
    startMs: monday.getTime(),
    endMs: sundayEnd.getTime(),
    daysRemaining,
    weekDays,
  };
}

export function computeHistoricalStreakFromDates(
  activityDates: Date[],
  today: Date = new Date()
): {
  activeDateKeys: Set<string>;
  longestFromHistory: number;
  consecutiveEndingYesterday: number;
  activeToday: boolean;
} {
  const activeDateKeys = new Set<string>();
  for (const dt of activityDates) {
    if (!Number.isNaN(dt.getTime())) {
      activeDateKeys.add(toLocalDateKey(dt));
    }
  }

  const todayKey = toLocalDateKey(today);
  const yesterdayKey = shiftLocalDateKey(todayKey, -1);
  const activeToday = activeDateKeys.has(todayKey);

  // Count consecutive active days ending yesterday
  let consecutiveEndingYesterday = 0;
  let cursor = yesterdayKey;
  while (activeDateKeys.has(cursor)) {
    consecutiveEndingYesterday += 1;
    cursor = shiftLocalDateKey(cursor, -1);
  }

  // Compute longest historical run across all activeDateKeys
  const sortedKeys = Array.from(activeDateKeys).sort();
  let longestFromHistory = 0;
  let currentRun = 0;
  let prevKey: string | null = null;
  for (const key of sortedKeys) {
    if (prevKey && shiftLocalDateKey(prevKey, 1) === key) {
      currentRun += 1;
    } else {
      currentRun = 1;
    }
    if (currentRun > longestFromHistory) {
      longestFromHistory = currentRun;
    }
    prevKey = key;
  }

  return {
    activeDateKeys,
    longestFromHistory,
    consecutiveEndingYesterday,
    activeToday,
  };
}
