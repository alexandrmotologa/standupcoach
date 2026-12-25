import { describe, expect, it } from "vitest";
import { stripJsonCodeFence } from "@/lib/ai_rewrite";
import { getScenarioById } from "@/lib/scenarios";
import {
  deterministicRewrite,
  detectFillers,
  LONG_SENTENCE_WORD_LIMIT,
  scoreTranscript,
  splitSentences,
  tokenizeWords,
} from "@/lib/scorer";

describe("tokenizeWords & splitSentences", () => {
  it("keeps hyphenated technical terms and contractions as single words", () => {
    const words = tokenizeWords("We don't skip full-text search or RRF in pgvector's index.");
    expect(words.map((w) => w.text)).toEqual([
      "We",
      "don't",
      "skip",
      "full-text",
      "search",
      "or",
      "RRF",
      "in",
      "pgvector's",
      "index",
    ]);
  });

  it("does not split on abbreviations or decimal numbers", () => {
    const sentences = splitSentences(
      "Latency dropped by 1.5x vs. yesterday, e.g. 99.9% passed. That helped the team."
    );
    expect(sentences).toHaveLength(2);
    expect(sentences[0].text).toContain("99.9%");
    expect(sentences[1].text).toBe("That helped the team.");
  });
});

describe("detectFillers", () => {
  it("matches multi-word fillers once without double counting single words", () => {
    const hits = detectFillers("So maybe like we should, you know, basically test it uh now.");
    expect(hits.map((h) => h.phrase)).toEqual(["maybe like", "you know", "basically", "uh"]);
  });

  it("respects word boundaries so substrings are not flagged", () => {
    const hits = detectFillers("We saw unlikely errors in thermal clusters and factual logs.");
    expect(hits).toHaveLength(0);
  });
});

describe("scoreTranscript", () => {
  const hybridRag = getScenarioById("cto-hybrid-rag")!;

  it("redistributes pace points cleanly when duration is missing or under 5 seconds", () => {
    const result = scoreTranscript({
      transcript: hybridRag.modelAnswer,
      durationSeconds: null,
      targetConcepts: hybridRag.targetConcepts,
    });
    expect(result.wpm).toBeNull();
    expect(result.paceScore).toBeNull();
    expect(result.paceRedistributed).toBe(true);
    expect(result.matchedConcepts).toHaveLength(3);
    expect(result.coveragePct).toBe(100);
    expect(result.overallScore).toBeGreaterThanOrEqual(88);
  });

  it("computes WPM and rewards ideal 110..155 WPM speaking pace", () => {
    const text = hybridRag.modelAnswer;
    const words = tokenizeWords(text).length;
    const durationFor130Wpm = (words / 130) * 60;
    const result = scoreTranscript({
      transcript: text,
      durationSeconds: durationFor130Wpm,
      targetConcepts: hybridRag.targetConcepts,
    });
    expect(result.paceRedistributed).toBe(false);
    expect(result.wpm).toBeGreaterThanOrEqual(125);
    expect(result.wpm).toBeLessThanOrEqual(135);
    expect(result.paceScore).toBe(20);
  });

  it("penalizes heavy filler words and flags long run-on sentences", () => {
    const rambling =
      "Um like I actually basically think we should, you know, maybe like store stuff inside a database table and then kind of sort of run some search query when the user asks a question about something important today.";
    const result = scoreTranscript({
      transcript: rambling,
      durationSeconds: 18,
      targetConcepts: hybridRag.targetConcepts,
    });
    expect(result.fillerCount).toBeGreaterThanOrEqual(7);
    expect(result.fillerScore).toBe(0);
    expect(result.longSentenceCount).toBe(1);
    expect(result.missedConcepts).toHaveLength(3);
    expect(result.overallScore).toBeLessThan(40);
  });

  it("produces a clean deterministic rewrite with missing concept guidance", () => {
    const rewrite = deterministicRewrite({
      transcript: "um we basically search docs with pgvector, and it works fast for most questions",
      missedConcepts: hybridRag.targetConcepts.slice(1).map((c) => ({
        id: c.id,
        label: c.label,
        matchedAlias: null,
        tip: c.tip,
      })),
      modelAnswer: hybridRag.modelAnswer,
    });
    expect(rewrite.toLowerCase()).not.toContain("um");
    expect(rewrite.toLowerCase()).not.toContain("basically");
    expect(rewrite.length).toBeGreaterThan(25);
    expect(rewrite).toContain("tsvector");
  });

  it("avoids dangling comma-conjunction-comma artifacts when stripping fillers", () => {
    const standup = getScenarioById("standup-daily-status")!;
    const rewrite = deterministicRewrite({
      transcript: standup.sampleAnswer,
      missedConcepts: [],
      modelAnswer: standup.modelAnswer,
    });
    expect(rewrite).not.toMatch(/,\s*(and|but|so)\s*,/i);
    expect(rewrite).not.toContain(",,");
  });

  it("uses unified 20-word long sentence limit and preserves multi-sentence points", () => {
    expect(LONG_SENTENCE_WORD_LIMIT).toBe(20);
    const fourSentences =
      "Yesterday I fixed the staging timeout issue. Today I will add retry backoff tests. Monitoring alerts are enabled now. I have no blockers waiting on others.";
    const rewrite = deterministicRewrite({
      transcript: fourSentences,
      missedConcepts: [],
      modelAnswer: "",
    });
    expect(rewrite).toContain("Monitoring alerts are enabled now.");
    expect(rewrite).toContain("no blockers waiting on others.");
  });

  it("strips markdown code fences from AI JSON payloads", () => {
    const fenced = "```json\n{\"rewriteText\":\"Clear short answer.\"}\n```";
    expect(stripJsonCodeFence(fenced)).toBe("{\"rewriteText\":\"Clear short answer.\"}");
  });
});
