import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { getScenarioById } from "@/lib/scenarios";
import { createAttemptSchema, uuidSchema } from "@/lib/schemas";
import {
  deterministicRewrite,
  MIN_WORDS_FOR_SCORING,
  scoreTranscript,
  tokenizeWords,
} from "@/lib/scorer";
import {
  isSupabaseConfigured,
  mapAttemptRow,
  mapScenarioRow,
  supabaseRestFetch,
  type DbAttemptRow,
  type DbScenarioRow,
} from "@/lib/supabase_rest";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsedWorkspace = uuidSchema.safeParse(searchParams.get("workspaceId"));
  if (!parsedWorkspace.success) {
    return NextResponse.json({ error: "Valid workspaceId UUID is required." }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ attempts: [], storage: "local" });
  }

  const rows = await supabaseRestFetch<DbAttemptRow[]>(
    `standupcoach_attempts?select=*&workspace_id=eq.${encodeURIComponent(
      parsedWorkspace.data
    )}&order=created_at.desc&limit=120`
  );

  if (!rows) {
    return NextResponse.json({ error: "Failed to load attempts from database." }, { status: 502 });
  }

  return NextResponse.json({
    attempts: rows.map(mapAttemptRow),
    storage: "supabase",
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = createAttemptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid attempt payload." },
      { status: 422 }
    );
  }

  const data = parsed.data;
  if (tokenizeWords(data.transcript).length < MIN_WORDS_FOR_SCORING) {
    return NextResponse.json(
      { error: `Transcript must contain at least ${MIN_WORDS_FOR_SCORING} words.` },
      { status: 422 }
    );
  }

  let scenario = null;
  if (isSupabaseConfigured()) {
    const rows = await supabaseRestFetch<DbScenarioRow[]>(
      `standupcoach_scenarios?select=*&id=eq.${encodeURIComponent(data.scenarioId)}&limit=1`
    );
    if (rows && rows[0]) {
      scenario = mapScenarioRow(rows[0]);
    }
  }
  if (!scenario) {
    scenario = getScenarioById(data.scenarioId) ?? null;
  }
  if (!scenario) {
    return NextResponse.json({ error: "Scenario not found." }, { status: 404 });
  }

  // Always recompute clarity metrics server-side so scores cannot be spoofed by clients.
  const score = scoreTranscript({
    transcript: data.transcript,
    durationSeconds: data.durationSeconds ?? null,
    targetConcepts: scenario.targetConcepts,
  });

  const rewriteText =
    data.rewriteText?.trim() ||
    deterministicRewrite({
      transcript: data.transcript,
      missedConcepts: score.missedConcepts,
      modelAnswer: scenario.modelAnswer,
    });
  const rewriteEngine = data.rewriteEngine ?? "deterministic";

  const id = randomUUID();
  const createdAt = new Date().toISOString();

  const computedAttempt = {
    id,
    workspaceId: data.workspaceId,
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    category: scenario.category,
    transcript: data.transcript,
    durationSeconds: score.durationSeconds,
    wpm: score.wpm,
    wordCount: score.wordCount,
    fillerCount: score.fillerCount,
    fillerRate: score.fillerRate,
    avgSentenceWords: score.avgSentenceWords,
    sentenceCount: score.sentenceCount,
    coveragePct: score.coveragePct,
    overallScore: score.overallScore,
    matchedConcepts: score.matchedConcepts.map((c) => c.label),
    missedConcepts: score.missedConcepts.map((c) => c.label),
    rewriteText,
    rewriteEngine,
    createdAt,
  };

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ attempt: computedAttempt, storage: "local" }, { status: 201 });
  }

  const inserted = await supabaseRestFetch<DbAttemptRow[]>("standupcoach_attempts", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      id,
      workspace_id: computedAttempt.workspaceId,
      scenario_id: computedAttempt.scenarioId,
      scenario_title: computedAttempt.scenarioTitle,
      category: computedAttempt.category,
      transcript: computedAttempt.transcript,
      duration_seconds: computedAttempt.durationSeconds,
      wpm: computedAttempt.wpm,
      word_count: computedAttempt.wordCount,
      filler_count: computedAttempt.fillerCount,
      filler_rate: computedAttempt.fillerRate,
      avg_sentence_words: computedAttempt.avgSentenceWords,
      sentence_count: computedAttempt.sentenceCount,
      coverage_pct: computedAttempt.coveragePct,
      overall_score: computedAttempt.overallScore,
      matched_concepts: computedAttempt.matchedConcepts,
      missed_concepts: computedAttempt.missedConcepts,
      rewrite_text: computedAttempt.rewriteText,
      rewrite_engine: computedAttempt.rewriteEngine,
      created_at: createdAt,
    }),
  });

  if (!inserted || !inserted[0]) {
    return NextResponse.json({ error: "Failed to save attempt to database." }, { status: 502 });
  }

  return NextResponse.json(
    { attempt: mapAttemptRow(inserted[0]), storage: "supabase" },
    { status: 201 }
  );
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsedWorkspace = uuidSchema.safeParse(searchParams.get("workspaceId"));
  const scope = searchParams.get("scope");
  if (!parsedWorkspace.success || scope !== "all") {
    return NextResponse.json(
      { error: "Valid workspaceId UUID and scope=all are required." },
      { status: 400 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ deleted: true, storage: "local" });
  }

  const result = await supabaseRestFetch(
    `standupcoach_attempts?workspace_id=eq.${encodeURIComponent(parsedWorkspace.data)}`,
    { method: "DELETE" }
  );
  if (result === null) {
    return NextResponse.json({ error: "Failed to clear cloud attempts." }, { status: 502 });
  }

  return NextResponse.json({ deleted: true, storage: "supabase" });
}
