import type { PhraseRecord, Sm2Rating } from "./types";

export const RATING_QUALITY: Record<Sm2Rating, number> = {
  stuck: 1,
  okay: 3,
  automatic: 5,
};

export interface Sm2State {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewDate: string;
}

export function formatLocalDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatUtcDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addUtcDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatUtcDate(dt);
}

export function diffUtcDays(fromDateStr: string, toDateStr: string): number {
  const [fy, fm, fd] = fromDateStr.split("-").map(Number);
  const [ty, tm, td] = toDateStr.split("-").map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / 86_400_000);
}

export function calculateNextSm2(
  current: Pick<Sm2State, "easeFactor" | "intervalDays" | "repetitions">,
  rating: Sm2Rating,
  todayStr: string = formatLocalDate()
): Sm2State {
  const quality = RATING_QUALITY[rating];
  let repetitions = current.repetitions;
  let intervalDays = current.intervalDays;
  let easeFactor = current.easeFactor;

  if (rating === "stuck") {
    repetitions = 0;
    intervalDays = 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
  } else if (rating === "okay") {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 3;
    } else {
      intervalDays = Math.max(1, Math.round(intervalDays * easeFactor));
    }
    repetitions += 1;
    const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
    easeFactor = Math.max(1.3, Number((easeFactor + delta).toFixed(2)));
  } else {
    // automatic (q = 5): first review jumps straight to 4d so it clearly differentiates from stuck/okay
    if (repetitions === 0) {
      intervalDays = 4;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.max(1, Math.round(intervalDays * easeFactor * 1.15));
    }
    repetitions += 1;
    const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
    easeFactor = Math.max(1.3, Number((easeFactor + delta).toFixed(2)));
  }

  return {
    easeFactor,
    intervalDays,
    repetitions,
    nextReviewDate: addUtcDays(todayStr, intervalDays),
  };
}

export function isPhraseDue(
  phrase: Pick<PhraseRecord, "nextReviewDate">,
  todayStr: string = formatLocalDate()
): boolean {
  return phrase.nextReviewDate <= todayStr;
}

export function getOverdueDays(
  phrase: Pick<PhraseRecord, "nextReviewDate">,
  todayStr: string = formatLocalDate()
): number {
  const diff = diffUtcDays(phrase.nextReviewDate, todayStr);
  return Math.max(0, diff);
}

export function createInitialSm2State(todayStr: string = formatLocalDate()): Sm2State {
  return {
    easeFactor: 2.5,
    intervalDays: 1,
    repetitions: 0,
    nextReviewDate: todayStr,
  };
}

export function formatIntervalLabel(days: number): string {
  if (days <= 1) return "1d";
  if (days < 30) return `${days}d`;
  const months = Math.round(days / 30);
  return `${months}mo`;
}
