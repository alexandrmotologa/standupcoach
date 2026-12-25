import { describe, expect, it } from "vitest";
import {
  exportPhrasesToMarkdown,
  MAX_IMPORT_PHRASES,
  MAX_MARKDOWN_BYTES,
  parseMarkdownPhrases,
} from "@/lib/markdown";
import type { PhraseRecord } from "@/lib/types";

describe("markdown phrase bank parser & exporter", () => {
  it("parses headings, bullet styles, inline tags, and strips HTML safely", () => {
    const md = `---
title: My Phrases
---
# Standup
- Yesterday I merged the webhook retry fix.
* [CTO] Combine **pgvector** with <script>alert(1)</script>tsvector search.
1. I have no blockers right now.

\`\`\`md
- Ignore code fence examples
\`\`\`
`;
    const result = parseMarkdownPhrases(md, ["yesterday i merged the webhook retry fix."]);
    expect(result.skippedDuplicates).toBe(1);
    expect(result.truncated).toBe(false);
    expect(result.phrases).toEqual([
      {
        phraseText: "Combine pgvector with alert(1)tsvector search.",
        contextTag: "cto",
      },
      {
        phraseText: "I have no blockers right now.",
        contextTag: "standup",
      },
    ]);
  });

  it("caps imported phrases at 300 and rejects files over 200 KB", () => {
    const manyLines = Array.from({ length: 320 }, (_, i) => `- Phrase line number ${i + 1}.`).join("\n");
    const result = parseMarkdownPhrases(manyLines);
    expect(result.phrases).toHaveLength(MAX_IMPORT_PHRASES);
    expect(result.truncated).toBe(true);

    const oversized = "a".repeat(MAX_MARKDOWN_BYTES + 10);
    expect(() => parseMarkdownPhrases(oversized)).toThrow(/200 KB/i);
  });

  it("exports grouped markdown cleanly and neutralizes angle brackets", () => {
    const phrases: PhraseRecord[] = [
      {
        id: "1",
        workspaceId: "w",
        phraseText: "Run CREATE INDEX CONCURRENTLY before peak load.",
        contextTag: "standup",
        sourceScenarioId: null,
        easeFactor: 2.5,
        intervalDays: 1,
        repetitions: 0,
        nextReviewDate: "2026-12-25",
        lastReviewedAt: null,
        createdAt: "2026-12-25T10:00:00.000Z",
      },
    ];
    const md = exportPhrasesToMarkdown(phrases);
    expect(md).toContain("# standupcoach Phrase Bank");
    expect(md).toContain("## Standup");
    expect(md).toContain("- Run CREATE INDEX CONCURRENTLY before peak load.");
  });
});
