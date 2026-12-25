import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { parseMarkdownPhrases } from "@/lib/markdown";
import {
  createPhraseSchema,
  importMarkdownSchema,
  reviewPhraseSchema,
  updatePhraseSchema,
  uuidSchema,
} from "@/lib/schemas";
import { buildSeedPhrases } from "@/lib/seed_phrases";
import { calculateNextSm2, createInitialSm2State, formatUtcDate } from "@/lib/sm2";
import {
  isSupabaseConfigured,
  mapPhraseRow,
  supabaseRestFetch,
  type DbPhraseRow,
} from "@/lib/supabase_rest";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsedWorkspace = uuidSchema.safeParse(searchParams.get("workspaceId"));
  if (!parsedWorkspace.success) {
    return NextResponse.json({ error: "Valid workspaceId UUID is required." }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ phrases: [], storage: "local" });
  }

  const rows = await supabaseRestFetch<DbPhraseRow[]>(
    `standupcoach_phrases?select=*&workspace_id=eq.${encodeURIComponent(
      parsedWorkspace.data
    )}&order=next_review_date.asc,created_at.desc`
  );

  if (!rows) {
    return NextResponse.json({ error: "Failed to load phrases from database." }, { status: 502 });
  }

  // Seed starter phrases idempotently using deterministic per-workspace IDs
  // so concurrent loads never create duplicate rows.
  if (rows.length === 0) {
    const todayParam = searchParams.get("todayDate");
    const todayStr =
      todayParam && /^\d{4}-\d{2}-\d{2}$/.test(todayParam)
        ? todayParam
        : formatUtcDate(new Date());
    const seeds = buildSeedPhrases(parsedWorkspace.data, todayStr).map((p) => ({
      id: p.id,
      workspace_id: p.workspaceId,
      phrase_text: p.phraseText,
      context_tag: p.contextTag,
      source_scenario_id: p.sourceScenarioId,
      ease_factor: p.easeFactor,
      interval_days: p.intervalDays,
      repetitions: p.repetitions,
      next_review_date: p.nextReviewDate,
      last_reviewed_at: null,
      created_at: p.createdAt,
    }));
    await supabaseRestFetch<DbPhraseRow[]>("standupcoach_phrases?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify(seeds),
    });

    const reloaded = await supabaseRestFetch<DbPhraseRow[]>(
      `standupcoach_phrases?select=*&workspace_id=eq.${encodeURIComponent(
        parsedWorkspace.data
      )}&order=next_review_date.asc,created_at.desc`
    );
    if (reloaded) {
      return NextResponse.json({
        phrases: reloaded.map(mapPhraseRow),
        storage: "supabase",
      });
    }
  }

  return NextResponse.json({
    phrases: rows.map(mapPhraseRow),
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

  const parsed = createPhraseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid phrase payload." },
      { status: 422 }
    );
  }

  const data = parsed.data;
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  const initial = createInitialSm2State(data.nextReviewDate ?? formatUtcDate(new Date()));

  const localPhrase = {
    id,
    workspaceId: data.workspaceId,
    phraseText: data.phraseText,
    contextTag: data.contextTag.toLowerCase(),
    sourceScenarioId: data.sourceScenarioId ?? null,
    ...initial,
    lastReviewedAt: null,
    createdAt,
  };

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ phrase: localPhrase, storage: "local" }, { status: 201 });
  }

  const inserted = await supabaseRestFetch<DbPhraseRow[]>("standupcoach_phrases", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      id,
      workspace_id: localPhrase.workspaceId,
      phrase_text: localPhrase.phraseText,
      context_tag: localPhrase.contextTag,
      source_scenario_id: localPhrase.sourceScenarioId,
      ease_factor: localPhrase.easeFactor,
      interval_days: localPhrase.intervalDays,
      repetitions: localPhrase.repetitions,
      next_review_date: localPhrase.nextReviewDate,
      last_reviewed_at: null,
      created_at: localPhrase.createdAt,
    }),
  });

  if (!inserted || !inserted[0]) {
    return NextResponse.json({ error: "Failed to save phrase to database." }, { status: 502 });
  }

  return NextResponse.json(
    { phrase: mapPhraseRow(inserted[0]), storage: "supabase" },
    { status: 201 }
  );
}

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, storage: "local" }, { status: 200 });
  }

  // Inline text/tag edit (preserves SM-2 state)
  if (typeof body === "object" && body !== null && "phraseText" in body) {
    const parsedEdit = updatePhraseSchema.safeParse(body);
    if (!parsedEdit.success) {
      return NextResponse.json(
        { error: parsedEdit.error.issues[0]?.message ?? "Invalid phrase update." },
        { status: 422 }
      );
    }

    const { workspaceId, id, phraseText, contextTag } = parsedEdit.data;
    const updated = await supabaseRestFetch<DbPhraseRow[]>(
      `standupcoach_phrases?workspace_id=eq.${encodeURIComponent(
        workspaceId
      )}&id=eq.${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          phrase_text: phraseText,
          context_tag: contextTag.toLowerCase(),
        }),
      }
    );

    if (!updated || !updated[0]) {
      return NextResponse.json({ error: "Phrase not found or update failed." }, { status: 404 });
    }

    return NextResponse.json({ phrase: mapPhraseRow(updated[0]), storage: "supabase" });
  }

  // SM-2 rating update
  const parsed = reviewPhraseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid review payload." },
      { status: 422 }
    );
  }

  const { workspaceId, id, rating, todayDate } = parsed.data;
  const rows = await supabaseRestFetch<DbPhraseRow[]>(
    `standupcoach_phrases?select=*&workspace_id=eq.${encodeURIComponent(
      workspaceId
    )}&id=eq.${encodeURIComponent(id)}&limit=1`
  );

  if (!rows || !rows[0]) {
    return NextResponse.json({ error: "Phrase not found." }, { status: 404 });
  }

  const current = mapPhraseRow(rows[0]);
  const next = calculateNextSm2(current, rating, todayDate ?? formatUtcDate(new Date()));
  const lastReviewedAt = new Date().toISOString();

  const updated = await supabaseRestFetch<DbPhraseRow[]>(
    `standupcoach_phrases?workspace_id=eq.${encodeURIComponent(
      workspaceId
    )}&id=eq.${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        ease_factor: next.easeFactor,
        interval_days: next.intervalDays,
        repetitions: next.repetitions,
        next_review_date: next.nextReviewDate,
        last_reviewed_at: lastReviewedAt,
      }),
    }
  );

  if (!updated || !updated[0]) {
    return NextResponse.json({ error: "Failed to persist SM-2 update." }, { status: 502 });
  }

  return NextResponse.json({
    phrase: mapPhraseRow(updated[0]),
    storage: "supabase",
  });
}

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = importMarkdownSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid markdown import payload." },
      { status: 422 }
    );
  }

  const { workspaceId, markdown, existingTexts: clientExisting, todayDate } = parsed.data;
  const existingSet = new Set((clientExisting ?? []).map((t) => t.trim()));

  if (isSupabaseConfigured()) {
    const existingRows = await supabaseRestFetch<Array<{ phrase_text: string }>>(
      `standupcoach_phrases?select=phrase_text&workspace_id=eq.${encodeURIComponent(workspaceId)}`
    );
    if (!existingRows) {
      return NextResponse.json({ error: "Failed to check existing phrases before import." }, { status: 502 });
    }
    for (const row of existingRows) {
      existingSet.add(row.phrase_text.trim());
    }
  }

  let parseResult;
  try {
    parseResult = parseMarkdownPhrases(markdown, Array.from(existingSet));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to parse Markdown." },
      { status: 422 }
    );
  }

  const nowIso = new Date().toISOString();
  const initial = createInitialSm2State(todayDate ?? formatUtcDate(new Date()));

  const records = parseResult.phrases.map((item) => ({
    id: randomUUID(),
    workspaceId,
    phraseText: item.phraseText,
    contextTag: item.contextTag,
    sourceScenarioId: null,
    ...initial,
    lastReviewedAt: null,
    createdAt: nowIso,
  }));

  if (!isSupabaseConfigured() || records.length === 0) {
    return NextResponse.json({
      imported: records,
      skippedDuplicates: parseResult.skippedDuplicates,
      truncated: parseResult.truncated,
      storage: isSupabaseConfigured() ? "supabase" : "local",
    });
  }

  const inserted = await supabaseRestFetch<DbPhraseRow[]>("standupcoach_phrases", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(
      records.map((r) => ({
        id: r.id,
        workspace_id: r.workspaceId,
        phrase_text: r.phraseText,
        context_tag: r.contextTag,
        source_scenario_id: null,
        ease_factor: r.easeFactor,
        interval_days: r.intervalDays,
        repetitions: r.repetitions,
        next_review_date: r.nextReviewDate,
        last_reviewed_at: null,
        created_at: r.createdAt,
      }))
    ),
  });

  if (!inserted) {
    return NextResponse.json({ error: "Failed to persist imported phrases." }, { status: 502 });
  }

  return NextResponse.json({
    imported: inserted.map(mapPhraseRow),
    skippedDuplicates: parseResult.skippedDuplicates,
    truncated: parseResult.truncated,
    storage: "supabase",
  });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsedWorkspace = uuidSchema.safeParse(searchParams.get("workspaceId"));
  const scope = searchParams.get("scope");

  if (!parsedWorkspace.success) {
    return NextResponse.json({ error: "Valid workspaceId UUID is required." }, { status: 400 });
  }

  if (scope === "all") {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ deleted: true, storage: "local" });
    }
    const result = await supabaseRestFetch(
      `standupcoach_phrases?workspace_id=eq.${encodeURIComponent(parsedWorkspace.data)}`,
      { method: "DELETE" }
    );
    if (result === null) {
      return NextResponse.json({ error: "Failed to clear cloud phrases." }, { status: 502 });
    }
    return NextResponse.json({ deleted: true, storage: "supabase" });
  }

  const parsedId = uuidSchema.safeParse(searchParams.get("id"));
  if (!parsedId.success) {
    return NextResponse.json({ error: "Valid phrase id UUID is required." }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ deleted: true, storage: "local" });
  }

  const result = await supabaseRestFetch(
    `standupcoach_phrases?workspace_id=eq.${encodeURIComponent(
      parsedWorkspace.data
    )}&id=eq.${encodeURIComponent(parsedId.data)}`,
    { method: "DELETE" }
  );
  if (result === null) {
    return NextResponse.json({ error: "Failed to delete phrase from database." }, { status: 502 });
  }

  return NextResponse.json({ deleted: true, storage: "supabase" });
}
