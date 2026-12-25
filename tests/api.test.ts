import { describe, expect, it } from "vitest";
import { POST as analyzePost } from "@/app/api/analyze/route";
import { POST as attemptsPost } from "@/app/api/attempts/route";
import { GET as scenariosGet } from "@/app/api/scenarios/route";
import { getScenarioById } from "@/lib/scenarios";
import { buildSeedPhrases } from "@/lib/seed_phrases";

describe("API routes", () => {
  it("lists seeded scenarios and filters by category", async () => {
    const allRes = await scenariosGet(new Request("http://localhost:3000/api/scenarios"));
    expect(allRes.status).toBe(200);
    const allJson = (await allRes.json()) as { scenarios: unknown[] };
    expect(allJson.scenarios.length).toBe(22);

    const ctoRes = await scenariosGet(new Request("http://localhost:3000/api/scenarios?category=cto"));
    expect(ctoRes.status).toBe(200);
    const ctoJson = (await ctoRes.json()) as { scenarios: Array<{ category: string }> };
    expect(ctoJson.scenarios.length).toBe(7);
    expect(ctoJson.scenarios.every((s) => s.category === "cto")).toBe(true);
  });

  it("rejects transcripts shorter than 5 words with 422", async () => {
    const res = await analyzePost(
      new Request("http://localhost:3000/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: "standup-daily-status",
          transcript: "hello world test",
        }),
      })
    );
    expect(res.status).toBe(422);
  });

  it("scores a valid sample answer with deterministic fallback rewrite", async () => {
    const scenario = getScenarioById("standup-daily-status")!;
    const res = await analyzePost(
      new Request("http://localhost:3000/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: scenario.id,
          transcript: scenario.sampleAnswer,
          durationSeconds: 20,
        }),
      })
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      score: { overallScore: number; wpm: number; fillerCount: number };
      rewriteText: string;
      rewriteEngine: string;
    };
    expect(json.score.overallScore).toBeGreaterThan(0);
    expect(json.score.wpm).toBeGreaterThan(60);
    expect(json.score.fillerCount).toBeGreaterThanOrEqual(4);
    expect(json.rewriteEngine).toBe("deterministic");
    expect(json.rewriteText.length).toBeGreaterThan(20);
  });

  it("recomputes attempt scores server-side instead of trusting spoofed client values", async () => {
    const res = await attemptsPost(
      new Request("http://localhost:3000/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: "11111111-1111-4111-8111-111111111111",
          scenarioId: "cto-hybrid-rag",
          transcript: "um like I basically do not remember the specific database architecture terms here right now",
          durationSeconds: 15,
          overallScore: 100,
          fillerCount: 0,
        }),
      })
    );
    expect(res.status).toBe(201);
    const json = (await res.json()) as {
      attempt: { overallScore: number; fillerCount: number; coveragePct: number };
    };
    expect(json.attempt.overallScore).toBeLessThan(60);
    expect(json.attempt.fillerCount).toBeGreaterThanOrEqual(3);
    expect(json.attempt.coveragePct).toBe(0);
  });

  it("generates deterministic UUIDs for workspace seed phrases", () => {
    const ws = "22222222-2222-4222-8222-222222222222";
    const a = buildSeedPhrases(ws, "2026-12-25");
    const b = buildSeedPhrases(ws, "2026-12-25");
    const other = buildSeedPhrases("33333333-3333-4333-8333-333333333333", "2026-12-25");
    expect(a.map((p) => p.id)).toEqual(b.map((p) => p.id));
    expect(a[0].id).not.toEqual(other[0].id);
    expect(a[0].id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
