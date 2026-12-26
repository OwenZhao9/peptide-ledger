import { DoseLogEntry } from '../types';

export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function timestampDateKey(timestamp: string): string {
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return timestamp.slice(0, 10);
  return localDateKey(d);
}

export interface DayActivity {
  key: string;
  dayLabel: string;
  weekdayLabel: string;
  logged: number;
  skipped: number;
}

/**
 * Returns one entry per day for the last `days` days, oldest first, ending today.
 * All counts are derived from the dose log entries only.
 */
export function getRecentDays(
  logs: DoseLogEntry[],
  days: number,
  now: Date = new Date()
): DayActivity[] {
  const loggedByDay = new Map<string, number>();
  const skippedByDay = new Map<string, number>();

  for (const log of logs) {
    const key = timestampDateKey(log.timestamp);
    const bucket = log.status === 'logged' ? loggedByDay : skippedByDay;
    bucket.set(key, (bucket.get(key) ?? 0) + 1);
  }

  const result: DayActivity[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = localDateKey(d);
    result.push({
      key,
      dayLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      weekdayLabel: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
      logged: loggedByDay.get(key) ?? 0,
      skipped: skippedByDay.get(key) ?? 0,
    });
  }
  return result;
}

export function computeCurrentStreak(
  logs: DoseLogEntry[],
  now: Date = new Date()
): number {
  const activeDays = new Set(
    logs.filter((l) => l.status === 'logged').map((l) => timestampDateKey(l.timestamp))
  );
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // A streak is still alive today even if today's dose has not been logged yet.
  if (!activeDays.has(localDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  while (activeDays.has(localDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export interface AdherenceSummary {
  loggedCount: number;
  skippedCount: number;
  /** Percentage of resolved doses that were logged; null when no history exists. */
  adherencePct: number | null;
}

export function computeAdherence(logs: DoseLogEntry[]): AdherenceSummary {
  const loggedCount = logs.filter((l) => l.status === 'logged').length;
  const skippedCount = logs.filter((l) => l.status === 'skipped').length;
  const total = loggedCount + skippedCount;
  return {
    loggedCount,
    skippedCount,
    adherencePct: total > 0 ? Math.round((loggedCount / total) * 100) : null,
  };
}
