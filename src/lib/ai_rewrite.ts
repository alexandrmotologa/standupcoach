import { z } from "zod";
import { deterministicRewrite } from "./scorer";
import type { ConceptMatch, RewriteEngine } from "./types";

const aiRewritePayloadSchema = z.object({
  rewriteText: z.string().min(10).max(700),
});

export interface RewriteResult {
  rewriteText: string;
  rewriteEngine: RewriteEngine;
}

export async function generateConciseRewrite(params: {
  transcript: string;
  promptText: string;
  modelAnswer: string;
  missedConcepts: ConceptMatch[];
  allowAi: boolean;
}): Promise<RewriteResult> {
  const fallback = (): RewriteResult => ({
    rewriteText: deterministicRewrite({
      transcript: params.transcript,
      missedConcepts: params.missedConcepts,
      modelAnswer: params.modelAnswer,
    }),
    rewriteEngine: "deterministic",
  });

  const apiKey = process.env.AI_API_KEY?.trim();
  if (!params.allowAi || !apiKey) {
    return fallback();
  }

  const baseUrl = (process.env.AI_API_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
    /\/+$/,
    ""
  );
  const model = process.env.AI_MODEL?.trim() || "gpt-4o-mini";

  const missedSummary =
    params.missedConcepts.length > 0
      ? params.missedConcepts.map((c) => c.label).join(", ")
      : "None";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are a concise spoken-English coach for software engineers. Rewrite the user's answer into 2 or 3 clear B1/B2 sentences (10 to 17 words each), removing filler words and naturally weaving in missed concepts if listed. Return strictly JSON: {\"rewriteText\": \"...\"}.",
          },
          {
            role: "user",
            content: JSON.stringify({
              question: params.promptText,
              missedConcepts: missedSummary,
              spokenTranscript: params.transcript,
            }),
          },
        ],
      }),
    });

    if (!response.ok) {
      return fallback();
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      return fallback();
    }

    const parsed = aiRewritePayloadSchema.safeParse(JSON.parse(content));
    if (!parsed.success) {
      return fallback();
    }

    return {
      rewriteText: parsed.data.rewriteText.trim(),
      rewriteEngine: "ai",
    };
  } catch {
    return fallback();
  } finally {
    clearTimeout(timeout);
  }
}
