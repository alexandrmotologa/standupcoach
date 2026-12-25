import type { AttemptRecord, DailyStepRecord, PhraseRecord, Scenario } from "./types";

interface SupabaseConfig {
  url: string;
  apiKey: string;
  serverSecret: string;
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const apiKey = process.env.SUPABASE_API_KEY?.trim();
  const serverSecret = process.env.STANDUPCOACH_SERVER_DB_SECRET?.trim();
  if (!url || !apiKey || !serverSecret) {
    return null;
  }
  return { url, apiKey, serverSecret };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export async function supabaseRestFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T | null> {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;

  const headers = new Headers(options.headers);
  headers.set("apikey", cfg.apiKey);
  headers.set("Authorization", `Bearer ${cfg.apiKey}`);
  headers.set("x-standupcoach-server-secret", cfg.serverSecret);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
      ...options,
      headers,
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      return null;
    }
    if (res.status === 204) {
      return undefined as T;
    }
    const text = await res.text();
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface DbScenarioRow {
  id: string;
  category: Scenario["category"];
  level: Scenario["level"];
  title: string;
  prompt_text: string;
  target_concepts: Scenario["targetConcepts"];
  model_answer: string;
  sample_answer: string;
  follow_up_question: string;
  sort_order: number;
}

export function mapScenarioRow(row: DbScenarioRow): Scenario {
  return {
    id: row.id,
    category: row.category,
    level: row.level,
    title: row.title,
    promptText: row.prompt_text,
    targetConcepts: Array.isArray(row.target_concepts) ? row.target_concepts : [],
    modelAnswer: row.model_answer,
    sampleAnswer: row.sample_answer,
    followUpQuestion: row.follow_up_question,
    sortOrder: row.sort_order,
  };
}

export interface DbAttemptRow {
  id: string;
  workspace_id: string;
  scenario_id: string;
  scenario_title: string;
  category: AttemptRecord["category"];
  transcript: string;
  duration_seconds: number | null;
  wpm: number | null;
  word_count: number;
  filler_count: number;
  filler_rate: number;
  avg_sentence_words: number;
  sentence_count: number;
  coverage_pct: number;
  overall_score: number;
  matched_concepts: string[];
  missed_concepts: string[];
  rewrite_text: string;
  rewrite_engine: AttemptRecord["rewriteEngine"];
  created_at: string;
}

export function mapAttemptRow(row: DbAttemptRow): AttemptRecord {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    scenarioId: row.scenario_id,
    scenarioTitle: row.scenario_title,
    category: row.category,
    transcript: row.transcript,
    durationSeconds: row.duration_seconds !== null ? Number(row.duration_seconds) : null,
    wpm: row.wpm,
    wordCount: row.word_count,
    fillerCount: row.filler_count,
    fillerRate: Number(row.filler_rate),
    avgSentenceWords: Number(row.avg_sentence_words),
    sentenceCount: row.sentence_count,
    coveragePct: Number(row.coverage_pct),
    overallScore: row.overall_score,
    matchedConcepts: Array.isArray(row.matched_concepts) ? row.matched_concepts : [],
    missedConcepts: Array.isArray(row.missed_concepts) ? row.missed_concepts : [],
    rewriteText: row.rewrite_text,
    rewriteEngine: row.rewrite_engine,
    createdAt: row.created_at,
  };
}

export interface DbPhraseRow {
  id: string;
  workspace_id: string;
  phrase_text: string;
  context_tag: string;
  source_scenario_id: string | null;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  next_review_date: string;
  last_reviewed_at: string | null;
  created_at: string;
}

export function mapPhraseRow(row: DbPhraseRow): PhraseRecord {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    phraseText: row.phrase_text,
    contextTag: row.context_tag,
    sourceScenarioId: row.source_scenario_id,
    easeFactor: Number(row.ease_factor),
    intervalDays: row.interval_days,
    repetitions: row.repetitions,
    nextReviewDate: row.next_review_date,
    lastReviewedAt: row.last_reviewed_at,
    createdAt: row.created_at,
  };
}

export interface DbDailyStepRow {
  workspace_id: string;
  activity_date: string;
  shadow_done: boolean;
  voice_done: boolean;
  phrases_done: boolean;
}

export function mapDailyStepRow(row: DbDailyStepRow): DailyStepRecord {
  return {
    activityDate: row.activity_date,
    shadowDone: row.shadow_done,
    voiceDone: row.voice_done,
    phrasesDone: row.phrases_done,
  };
}
