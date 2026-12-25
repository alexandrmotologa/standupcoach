import { createInitialSm2State, formatUtcDate } from "./sm2";
import type { PhraseRecord } from "./types";

export function buildSeedPhrases(workspaceId: string): PhraseRecord[] {
  const today = formatUtcDate(new Date());
  const nowIso = new Date().toISOString();
  const initial = createInitialSm2State(today);

  const items: Array<{ id: string; tag: string; text: string; scenarioId: string }> = [
    {
      id: "11111111-1111-4111-8111-111111111101",
      tag: "standup",
      scenarioId: "standup-daily-status",
      text: "Yesterday I merged the retry logic for failed webhook jobs. Today I will finish the integration tests.",
    },
    {
      id: "11111111-1111-4111-8111-111111111102",
      tag: "standup",
      scenarioId: "standup-migration-delay",
      text: "I switched the migration to CREATE INDEX CONCURRENTLY with a tested rollback script ready.",
    },
    {
      id: "11111111-1111-4111-8111-111111111103",
      tag: "hr",
      scenarioId: "hr-ai-coding-transparency",
      text: "I use AI tools for scaffolding and tests, then review every diff line by line before opening a pull request.",
    },
    {
      id: "11111111-1111-4111-8111-111111111104",
      tag: "cto",
      scenarioId: "cto-hybrid-rag",
      text: "I combine pgvector semantic search with Postgres tsvector full-text search and merge candidates using Reciprocal Rank Fusion.",
    },
    {
      id: "11111111-1111-4111-8111-111111111105",
      tag: "cto",
      scenarioId: "cto-sql-vs-vector",
      text: "For exact totals and counts, deterministic SQL is faster and safer than top-k vector retrieval.",
    },
    {
      id: "11111111-1111-4111-8111-111111111106",
      tag: "small-talk",
      scenarioId: "smalltalk-wrap-up",
      text: "To recap, we agreed on the staging test plan. I will post the written summary before tomorrow afternoon.",
    },
  ];

  return items.map((item) => ({
    id: item.id,
    workspaceId,
    phraseText: item.text,
    contextTag: item.tag,
    sourceScenarioId: item.scenarioId,
    ...initial,
    lastReviewedAt: null,
    createdAt: nowIso,
  }));
}
