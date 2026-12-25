import { NextResponse } from "next/server";
import { updateDailyStepSchema, uuidSchema } from "@/lib/schemas";
import {
  isSupabaseConfigured,
  mapDailyStepRow,
  supabaseRestFetch,
  type DbDailyStepRow,
} from "@/lib/supabase_rest";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsedWorkspace = uuidSchema.safeParse(searchParams.get("workspaceId"));
  if (!parsedWorkspace.success) {
    return NextResponse.json({ error: "Valid workspaceId UUID is required." }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ steps: [], storage: "local" });
  }

  const rows = await supabaseRestFetch<DbDailyStepRow[]>(
    `standupcoach_daily_steps?select=*&workspace_id=eq.${encodeURIComponent(
      parsedWorkspace.data
    )}&order=activity_date.desc&limit=90`
  );

  if (!rows) {
    return NextResponse.json({ steps: [], storage: "local" });
  }

  return NextResponse.json({
    steps: rows.map(mapDailyStepRow),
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

  const parsed = updateDailyStepSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid step payload." },
      { status: 422 }
    );
  }

  const { workspaceId, activityDate, step, done } = parsed.data;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, storage: "local" });
  }

  const existing = await supabaseRestFetch<DbDailyStepRow[]>(
    `standupcoach_daily_steps?select=*&workspace_id=eq.${encodeURIComponent(
      workspaceId
    )}&activity_date=eq.${encodeURIComponent(activityDate)}&limit=1`
  );

  const row = {
    workspace_id: workspaceId,
    activity_date: activityDate,
    shadow_done: step === "shadow" ? done : existing?.[0]?.shadow_done ?? false,
    voice_done: step === "voice" ? done : existing?.[0]?.voice_done ?? false,
    phrases_done: step === "phrases" ? done : existing?.[0]?.phrases_done ?? false,
    updated_at: new Date().toISOString(),
  };

  const result = await supabaseRestFetch("standupcoach_daily_steps?on_conflict=workspace_id,activity_date", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify(row),
  });

  if (result === null) {
    return NextResponse.json({ error: "Failed to persist daily step." }, { status: 502 });
  }

  return NextResponse.json({
    step: mapDailyStepRow(row),
    storage: "supabase",
  });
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
    `standupcoach_daily_steps?workspace_id=eq.${encodeURIComponent(parsedWorkspace.data)}`,
    { method: "DELETE" }
  );
  if (result === null) {
    return NextResponse.json({ error: "Failed to clear cloud daily steps." }, { status: 502 });
  }

  return NextResponse.json({ deleted: true, storage: "supabase" });
}
