import type { AttemptRecord } from "./types";

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = formulaSafe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function exportAttemptsToCsv(attempts: AttemptRecord[]): string {
  const headers = [
    "created_at",
    "category",
    "scenario_title",
    "overall_score",
    "wpm",
    "word_count",
    "filler_count",
    "filler_rate_pct",
    "avg_sentence_words",
    "coverage_pct",
    "rewrite_engine",
    "transcript",
    "rewrite_text",
  ];

  const rows = attempts.map((a) =>
    [
      a.createdAt,
      a.category,
      a.scenarioTitle,
      a.overallScore,
      a.wpm ?? "",
      a.wordCount,
      a.fillerCount,
      a.fillerRate,
      a.avgSentenceWords,
      a.coveragePct,
      a.rewriteEngine,
      a.transcript,
      a.rewriteText,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return [headers.join(","), ...rows].join("\n") + "\n";
}
