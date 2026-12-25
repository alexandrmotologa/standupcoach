import { describe, expect, it } from "vitest";
import {
  addUtcDays,
  calculateNextSm2,
  createInitialSm2State,
  getOverdueDays,
  isPhraseDue,
} from "@/lib/sm2";

describe("SM-2 spaced repetition", () => {
  const today = "2026-12-25";

  it("resets repetitions and lowers ease factor on stuck rating, clamped at 1.3", () => {
    const state = calculateNextSm2(
      { easeFactor: 1.4, intervalDays: 12, repetitions: 4 },
      "stuck",
      today
    );
    expect(state.repetitions).toBe(0);
    expect(state.intervalDays).toBe(1);
    expect(state.easeFactor).toBe(1.3);
    expect(state.nextReviewDate).toBe("2026-12-26");
  });

  it("advances okay rating 1d -> 3d -> round(interval * ease)", () => {
    const first = calculateNextSm2(createInitialSm2State(today), "okay", today);
    expect(first.intervalDays).toBe(1);
    expect(first.repetitions).toBe(1);

    const second = calculateNextSm2(first, "okay", first.nextReviewDate);
    expect(second.intervalDays).toBe(3);
    expect(second.repetitions).toBe(2);

    const third = calculateNextSm2(second, "okay", second.nextReviewDate);
    expect(third.intervalDays).toBe(Math.round(3 * second.easeFactor));
    expect(third.repetitions).toBe(3);
  });

  it("advances automatic rating faster (4d -> 6d -> * 1.15) to differentiate from okay/stuck", () => {
    const first = calculateNextSm2(createInitialSm2State(today), "automatic", today);
    expect(first.intervalDays).toBe(4);
    expect(first.nextReviewDate).toBe("2026-12-29");

    const second = calculateNextSm2(first, "automatic", first.nextReviewDate);
    expect(second.intervalDays).toBe(6);

    const third = calculateNextSm2(second, "automatic", second.nextReviewDate);
    expect(third.intervalDays).toBe(Math.round(6 * second.easeFactor * 1.15));
    expect(third.easeFactor).toBeGreaterThan(2.5);
  });

  it("detects due and overdue dates accurately", () => {
    expect(isPhraseDue({ nextReviewDate: today }, today)).toBe(true);
    expect(isPhraseDue({ nextReviewDate: addUtcDays(today, -3) }, today)).toBe(true);
    expect(getOverdueDays({ nextReviewDate: addUtcDays(today, -3) }, today)).toBe(3);
    expect(isPhraseDue({ nextReviewDate: addUtcDays(today, 2) }, today)).toBe(false);
    expect(getOverdueDays({ nextReviewDate: addUtcDays(today, 2) }, today)).toBe(0);
  });
});
