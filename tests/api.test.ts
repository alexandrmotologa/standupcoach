import { describe, expect, it } from "vitest";
import { POST as analyzePost } from "@/app/api/analyze/route";
import { GET as scenariosGet } from "@/app/api/scenarios/route";
import { getScenarioById } from "@/lib/scenarios";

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
});
