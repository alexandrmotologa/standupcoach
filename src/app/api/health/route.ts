import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase_rest";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    storage: isSupabaseConfigured() ? "supabase" : "local",
    aiEnabled: Boolean(process.env.AI_API_KEY?.trim()),
    timestamp: new Date().toISOString(),
  });
}
