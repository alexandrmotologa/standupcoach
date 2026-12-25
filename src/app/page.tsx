import { SpeakingStudio } from "@/components/SpeakingStudio";
import { SEED_SCENARIOS } from "@/lib/scenarios";
import {
  isSupabaseConfigured,
  mapScenarioRow,
  supabaseRestFetch,
  type DbScenarioRow,
} from "@/lib/supabase_rest";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let scenarios = SEED_SCENARIOS;
  if (isSupabaseConfigured()) {
    const rows = await supabaseRestFetch<DbScenarioRow[]>(
      "standupcoach_scenarios?select=*&order=sort_order.asc"
    );
    if (rows && rows.length > 0) {
      scenarios = rows.map(mapScenarioRow);
    }
  }

  return <SpeakingStudio initialScenarios={scenarios} />;
}
