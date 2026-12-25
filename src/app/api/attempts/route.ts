import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { createAttemptSchema, uuidSchema } from "@/lib/schemas";
import {
  isSupabaseConfigured,
  mapAttemptRow,
  supabaseRestFetch,
  type DbAttemptRow,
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
    return NextResponse.json({ attempts: [], storage: "local" });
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
  const id = randomUUID();
  const createdAt = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        attempt: { id, createdAt, ...data },
        storage: "local",
      },
      { status: 201 }
    );
  }

  const inserted = await supabaseRestFetch<DbAttemptRow[]>("standupcoach_attempts", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      id,
      workspace_id: data.workspaceId,
      scenario_id: data.scenarioId,
      scenario_title: data.scenarioTitle,
      category: data.category,
      transcript: data.transcript,
      duration_seconds: data.durationSeconds,
      wpm: data.wpm,
      word_count: data.wordCount,
      filler_count: data.fillerCount,
      filler_rate: data.fillerRate,
      avg_sentence_words: data.avgSentenceWords,
      sentence_count: data.sentenceCount,
      coverage_pct: data.coveragePct,
      overall_score: data.overallScore,
      matched_concepts: data.matchedConcepts,
      missed_concepts: data.missedConcepts,
      rewrite_text: data.rewriteText,
      rewrite_engine: data.rewriteEngine,
      created_at: createdAt,
    }),
  });

  if (!inserted || !inserted[0]) {
    return NextResponse.json(
      {
        attempt: { id, createdAt, ...data },
        storage: "local",
      },
      { status: 201 }
    );
  }

  return NextResponse.json(
    {
      attempt: mapAttemptRow(inserted[0]),
      storage: "supabase",
    },
    { status: 201 }
  );
}
