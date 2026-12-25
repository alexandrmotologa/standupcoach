import { describe, expect, it } from "vitest";
import { exportAttemptsToCsv } from "@/lib/csv";
import { computeStreakSummary } from "@/lib/streak";
import type { AttemptRecord } from "@/lib/types";

describe("computeStreakSummary", () => {
  it("preserves streak when today has not started yet and yesterday was active", () => {
    const summary = computeStreakSummary(
      [
        { activityDate: "2026-12-22", shadowDone: true, voiceDone: false, phrasesDone: false },
        { activityDate: "2026-12-23", shadowDone: true, voiceDone: true, phrasesDone: true },
        { activityDate: "2026-12-24", shadowDone: false, voiceDone: true, phrasesDone: false },
      ],
      "2026-12-25"
    );
    expect(summary.currentStreak).toBe(3);
    expect(summary.longestStreak).toBe(3);
    expect(summary.completedDaysLast30).toBe(1);
    expect(summary.activeDaysLast30).toBe(3);
    expect(summary.days).toHaveLength(30);
  });

  it("resets current streak to zero when both today and yesterday are inactive", () => {
    const summary = computeStreakSummary(
      [
        { activityDate: "2026-12-20", shadowDone: true, voiceDone: true, phrasesDone: true },
        { activityDate: "2026-12-21", shadowDone: true, voiceDone: true, phrasesDone: true },
      ],
      "2026-12-25"
    );
    expect(summary.currentStreak).toBe(0);
    expect(summary.longestStreak).toBe(2);
  });
});

describe("exportAttemptsToCsv", () => {
  it("neutralizes spreadsheet formula prefixes", () => {
    const attempt: AttemptRecord = {
      id: "a1",
      workspaceId: "w1",
      scenarioId: "standup-daily-status",
      scenarioTitle: "Daily Standup",
      category: "standup",
      transcript: "=SUM(A1:A10) yesterday merged",
      durationSeconds: 12,
      wpm: 120,
      wordCount: 5,
      fillerCount: 0,
      fillerRate: 0,
      avgSentenceWords: 5,
      sentenceCount: 1,
      coveragePct: 33.3,
      overallScore: 60,
      matchedConcepts: ["yesterday"],
      missedConcepts: ["today", "blocker"],
      rewriteText: "@cmd injection test",
      rewriteEngine: "deterministic",
      createdAt: "2026-12-25T10:00:00.000Z",
    };

    const csv = exportAttemptsToCsv([attempt]);
    expect(csv).toContain("\"'=SUM(A1:A10) yesterday merged\"");
    expect(csv).toContain("\"'@cmd injection test\"");
  });
});
