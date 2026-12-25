import { NextResponse } from "next/server";
import { SEED_SCENARIOS } from "@/lib/scenarios";
import { categoryQuerySchema } from "@/lib/schemas";
import {
  isSupabaseConfigured,
  mapScenarioRow,
  supabaseRestFetch,
  type DbScenarioRow,
} from "@/lib/supabase_rest";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawCategory = searchParams.get("category") ?? undefined;
  const parsedCategory = categoryQuerySchema.safeParse(rawCategory);
  if (!parsedCategory.success) {
    return NextResponse.json({ error: "Invalid scenario category." }, { status: 400 });
  }

  const category = parsedCategory.data;

  if (isSupabaseConfigured()) {
    const filter = category ? `&category=eq.${encodeURIComponent(category)}` : "";
    const rows = await supabaseRestFetch<DbScenarioRow[]>(
      `standupcoach_scenarios?select=*&order=sort_order.asc${filter}`
    );
    if (rows && rows.length > 0) {
      return NextResponse.json({
        scenarios: rows.map(mapScenarioRow),
        source: "supabase",
      });
    }
  }

  const scenarios = category
    ? SEED_SCENARIOS.filter((item) => item.category === category)
    : SEED_SCENARIOS;

  return NextResponse.json({ scenarios, source: "seed" });
}
