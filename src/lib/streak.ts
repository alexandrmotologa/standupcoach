import { addUtcDays, formatUtcDate } from "./sm2";
import type { DailyStepRecord, StreakSummary } from "./types";

export function emptyDailyStep(activityDate: string): DailyStepRecord {
  return {
    activityDate,
    shadowDone: false,
    voiceDone: false,
    phrasesDone: false,
  };
}

export function countStepsDone(step: DailyStepRecord): number {
  return (step.shadowDone ? 1 : 0) + (step.voiceDone ? 1 : 0) + (step.phrasesDone ? 1 : 0);
}

export function computeStreakSummary(
  records: DailyStepRecord[],
  todayStr: string = formatUtcDate(new Date())
): StreakSummary {
  const map = new Map<string, DailyStepRecord>();
  for (const rec of records) {
    map.set(rec.activityDate, rec);
  }

  const activeDates = new Set<string>();
  for (const rec of records) {
    if (countStepsDone(rec) > 0) {
      activeDates.add(rec.activityDate);
    }
  }

  // Current streak: counts today if active; if today has not started yet, checks yesterday.
  let currentStreak = 0;
  let cursor = activeDates.has(todayStr) ? todayStr : addUtcDays(todayStr, -1);
  while (activeDates.has(cursor)) {
    currentStreak += 1;
    cursor = addUtcDays(cursor, -1);
  }

  // Longest streak across all recorded dates
  const sortedDates = Array.from(activeDates).sort();
  let longestStreak = 0;
  let running = 0;
  let prev: string | null = null;
  for (const dateStr of sortedDates) {
    if (prev !== null && addUtcDays(prev, 1) === dateStr) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prev = dateStr;
  }

  // Last 30 calendar days ending today
  const days: StreakSummary["days"] = [];
  let activeDaysLast30 = 0;
  let completedDaysLast30 = 0;
  for (let offset = 29; offset >= 0; offset--) {
    const dateStr = addUtcDays(todayStr, -offset);
    const rec = map.get(dateStr) ?? emptyDailyStep(dateStr);
    const completedCount = countStepsDone(rec);
    if (completedCount > 0) activeDaysLast30 += 1;
    if (completedCount === 3) completedDaysLast30 += 1;
    days.push({
      ...rec,
      completedCount,
      isToday: dateStr === todayStr,
    });
  }

  return {
    currentStreak,
    longestStreak,
    activeDaysLast30,
    completedDaysLast30,
    today: map.get(todayStr) ?? emptyDailyStep(todayStr),
    days,
  };
}
