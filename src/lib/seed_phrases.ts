import { createInitialSm2State, formatLocalDate } from "./sm2";
import type { PhraseRecord } from "./types";

function deterministicSeedUuid(workspaceId: string, index: number): string {
  // Pure JS FNV-1a derived deterministic UUIDv4-shaped ID so concurrent GET requests
  // for a brand-new workspace deduplicate safely on primary key without Node crypto in client code.
  const mix = (seed: string, salt: number): string => {
    let hash = (2166136261 ^ salt) >>> 0;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash.toString(16).padStart(8, "0");
  };

  const base = `${workspaceId}:seed:${index}`;
  const p1 = mix(base, 11);
  const p2 = mix(base, 29).slice(0, 4);
  const p3 = `4${mix(base, 47).slice(0, 3)}`;
  const p4 = `8${mix(base, 71).slice(0, 3)}`;
  const p5 = `${mix(base, 97)}${mix(base, 131).slice(0, 4)}`;
  return `${p1}-${p2}-${p3}-${p4}-${p5}`;
}

export function buildSeedPhrases(
  workspaceId: string,
  todayStr: string = formatLocalDate()
): PhraseRecord[] {
  const nowIso = new Date().toISOString();
  const initial = createInitialSm2State(todayStr);

  const items: Array<{ tag: string; text: string; scenarioId: string }> = [
    {
      tag: "standup",
      scenarioId: "standup-daily-status",
      text: "Yesterday I merged the retry logic for failed webhook jobs. Today I will finish the integration tests.",
    },
    {
      tag: "standup",
      scenarioId: "standup-migration-delay",
      text: "I switched the migration to CREATE INDEX CONCURRENTLY with a tested rollback script ready.",
    },
    {
      tag: "hr",
      scenarioId: "hr-ai-coding-transparency",
      text: "I use AI tools for scaffolding and tests, then review every diff line by line before opening a pull request.",
    },
    {
      tag: "cto",
      scenarioId: "cto-hybrid-rag",
      text: "I combine pgvector semantic search with Postgres tsvector full-text search and merge candidates using Reciprocal Rank Fusion.",
    },
    {
      tag: "cto",
      scenarioId: "cto-sql-vs-vector",
      text: "For exact totals and counts, deterministic SQL is faster and safer than top-k vector retrieval.",
    },
    {
      tag: "small-talk",
      scenarioId: "smalltalk-wrap-up",
      text: "To recap, we agreed on the staging test plan. I will post the written summary before tomorrow afternoon.",
    },
  ];

  return items.map((item, idx) => ({
    id: deterministicSeedUuid(workspaceId, idx + 1),
    workspaceId,
    phraseText: item.text,
    contextTag: item.tag,
    sourceScenarioId: item.scenarioId,
    ...initial,
    lastReviewedAt: null,
    createdAt: nowIso,
  }));
}

export const SAMPLE_IMPORT_MARKDOWN = `## Standup
- I deployed the cache warm-up job and verified p95 latency on staging.
- [standup] No blockers on my side, though I need one quick code review today.

## CTO Interviews
- We filter by tenant and active version metadata before running vector ranking.
- [cto] Prompt injection is mitigated with backend allowlists and human approval gates.
`;
