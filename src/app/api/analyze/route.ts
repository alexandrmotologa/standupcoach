import { NextResponse } from "next/server";
import { generateConciseRewrite } from "@/lib/ai_rewrite";
import { consumeAiRateLimit, extractClientIp } from "@/lib/rate_limit";
import { getScenarioById } from "@/lib/scenarios";
import { analyzeRequestSchema } from "@/lib/schemas";
import { MIN_WORDS_FOR_SCORING, scoreTranscript, tokenizeWords } from "@/lib/scorer";
import {
  isSupabaseConfigured,
  mapScenarioRow,
  supabaseRestFetch,
  type DbScenarioRow,
} from "@/lib/supabase_rest";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = analyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid analysis request." },
      { status: 422 }
    );
  }

  const { scenarioId, transcript, durationSeconds } = parsed.data;
  const wordCount = tokenizeWords(transcript).length;
  if (wordCount < MIN_WORDS_FOR_SCORING) {
    return NextResponse.json(
      {
        error: `Please provide at least ${MIN_WORDS_FOR_SCORING} words so clarity metrics are meaningful.`,
      },
      { status: 422 }
    );
  }

  let scenario = null;
  if (isSupabaseConfigured()) {
    const rows = await supabaseRestFetch<DbScenarioRow[]>(
      `standupcoach_scenarios?select=*&id=eq.${encodeURIComponent(scenarioId)}&limit=1`
    );
    if (rows && rows[0]) {
      scenario = mapScenarioRow(rows[0]);
    }
  }
  if (!scenario) {
    scenario = getScenarioById(scenarioId) ?? null;
  }

  if (!scenario) {
    return NextResponse.json({ error: "Scenario not found." }, { status: 404 });
  }

  const score = scoreTranscript({
    transcript,
    durationSeconds: durationSeconds ?? null,
    targetConcepts: scenario.targetConcepts,
  });

  const aiConfigured = Boolean(process.env.AI_API_KEY?.trim());
  let allowAi = false;
  let rateLimitedFallback = false;

  if (aiConfigured) {
    allowAi = await consumeAiRateLimit(extractClientIp(request));
    if (!allowAi) {
      rateLimitedFallback = true;
    }
  }

  const rewrite = await generateConciseRewrite({
    transcript,
    promptText: scenario.promptText,
    modelAnswer: scenario.modelAnswer,
    missedConcepts: score.missedConcepts,
    allowAi,
  });

  return NextResponse.json({
    score,
    rewriteText: rewrite.rewriteText,
    rewriteEngine: rewrite.rewriteEngine,
    followUpQuestion: scenario.followUpQuestion,
    modelAnswer: scenario.modelAnswer,
    rateLimitedFallback,
  });
}
