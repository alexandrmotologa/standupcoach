"use client";

import { useState } from "react";
import { ArrowRight, BookmarkPlus, Check, Copy, RotateCcw, Square, Volume2 } from "lucide-react";
import { HighlightedTranscript } from "./HighlightedTranscript";
import type { AnalyzeResponse } from "@/lib/types";

export interface PreviousScoreSnapshot {
  overallScore: number;
  fillerRate: number;
  avgSentenceWords: number;
}

interface ClarityReportProps {
  transcript: string;
  analysis: AnalyzeResponse;
  previousScore: PreviousScoreSnapshot | null;
  isSavedToBank: boolean;
  isSaving: boolean;
  speakingId: string | null;
  onSaveRewrite: () => void;
  onSpeak: (id: string, text: string, rate: 0.85 | 1.0) => void;
  onStopSpeaking: () => void;
  onTryAgain: () => void;
  onNextScenario: () => void;
}

export function ClarityReport({
  transcript,
  analysis,
  previousScore,
  isSavedToBank,
  isSaving,
  speakingId,
  onSaveRewrite,
  onSpeak,
  onStopSpeaking,
  onTryAgain,
  onNextScenario,
}: ClarityReportProps) {
  const [copied, setCopied] = useState(false);

  const { score, rewriteText, rewriteEngine, followUpQuestion, modelAnswer, rateLimitedFallback } =
    analysis;

  const rewriteSpeaking = speakingId === "rewrite";
  const modelSpeaking = speakingId === "model";

  const scoreTone =
    score.overallScore >= 80
      ? "text-teal"
      : score.overallScore >= 60
        ? "text-sage"
        : "text-terracotta";

  const sortedFillers = Object.entries(score.fillerBreakdown).sort((a, b) => b[1] - a[1]);
  const scoreDelta = previousScore ? score.overallScore - previousScore.overallScore : null;
  const fillerDelta = previousScore
    ? Number((score.fillerRate - previousScore.fillerRate).toFixed(1))
    : null;

  const handleCopyRewrite = async () => {
    try {
      await navigator.clipboard.writeText(rewriteText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section aria-label="Clarity report" className="studio-card scroll-mt-20 p-5 sm:p-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-1">
          <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">
            Clarity report
          </h2>
          <p className="text-sm text-ink-secondary">
            Deterministic speech rubric across sentence length, fillers, pace, and concept coverage.
          </p>
        </div>
        <div className="flex items-baseline gap-1.5 shrink-0">
          <span className={`font-mono tabular-nums text-4xl font-semibold ${scoreTone}`}>
            {score.overallScore}
          </span>
          <span className="font-mono tabular-nums text-sm text-ink-secondary">/100</span>
        </div>
      </div>

      {/* Before / After comparison banner on retry */}
      {previousScore && scoreDelta !== null && fillerDelta !== null ? (
        <div className="rounded-xl border border-sage-border bg-sage-tint px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <p className="text-ink font-medium">
            Retry delta:{" "}
            <span className="font-mono tabular-nums">
              {previousScore.overallScore} → {score.overallScore}
            </span>{" "}
            <span
              className={`font-mono tabular-nums text-xs font-semibold ${
                scoreDelta >= 0 ? "text-teal" : "text-terracotta"
              }`}
            >
              ({scoreDelta >= 0 ? "+" : ""}
              {scoreDelta} pts)
            </span>
          </p>
          <p className="font-mono tabular-nums text-xs text-ink-secondary">
            Fillers {previousScore.fillerRate}% → {score.fillerRate}% (
            {fillerDelta <= 0 ? "" : "+"}
            {fillerDelta}%)
          </p>
        </div>
      ) : null}

      {/* Four metric columns */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="studio-inset p-3.5 space-y-1">
          <p className="text-xs text-ink-secondary">Sentence length</p>
          <p className="font-mono tabular-nums text-xl font-medium text-ink">
            {score.avgSentenceWords}{" "}
            <span className="text-xs text-ink-secondary font-normal">words</span>
          </p>
          <p className="font-mono tabular-nums text-xs text-ink-secondary">
            {score.simplicityScore}/25 pts
          </p>
        </div>

        <div className="studio-inset p-3.5 space-y-1">
          <p className="text-xs text-ink-secondary">Filler words</p>
          <p className="font-mono tabular-nums text-xl font-medium text-ink">
            {score.fillerRate}%{" "}
            <span className="text-xs text-ink-secondary font-normal">({score.fillerCount})</span>
          </p>
          <p className="font-mono tabular-nums text-xs text-ink-secondary">
            {score.fillerScore}/25 pts
          </p>
        </div>

        <div className="studio-inset p-3.5 space-y-1">
          <p className="text-xs text-ink-secondary">Speaking pace</p>
          <p className="font-mono tabular-nums text-xl font-medium text-ink">
            {score.wpm !== null ? (
              <>
                {score.wpm} <span className="text-xs text-ink-secondary font-normal">WPM</span>
              </>
            ) : (
              "N/A"
            )}
          </p>
          <p className="font-mono tabular-nums text-xs text-ink-secondary">
            {score.paceScore !== null ? `${score.paceScore}/20 pts` : "Redistributed"}
          </p>
        </div>

        <div className="studio-inset p-3.5 space-y-1">
          <p className="text-xs text-ink-secondary">Concept coverage</p>
          <p className="font-mono tabular-nums text-xl font-medium text-ink">
            {score.matchedConcepts.length}/
            {score.matchedConcepts.length + score.missedConcepts.length}
          </p>
          <p className="font-mono tabular-nums text-xs text-ink-secondary">
            {score.coverageScore}/30 pts
          </p>
        </div>
      </div>

      {/* Inline highlighted transcript + filler breakdown */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink">Annotated transcript</h3>
          <span className="font-mono tabular-nums text-xs text-ink-secondary">
            {score.wordCount} words across {score.sentenceCount}{" "}
            {score.sentenceCount === 1 ? "sentence" : "sentences"}
          </span>
        </div>
        <HighlightedTranscript
          transcript={transcript}
          fillerHits={score.fillerHits}
          sentences={score.sentences}
        />
        {sortedFillers.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5" aria-label="Filler word counts">
            <span className="text-xs text-ink-secondary mr-1">Breakdown:</span>
            {sortedFillers.map(([phrase, count]) => (
              <span
                key={phrase}
                className="nowrap-control rounded-full bg-ochre-tint px-2.5 py-0.5 text-xs font-mono font-medium text-ochre tabular-nums"
              >
                {phrase} ×{count}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {/* Target concepts */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-ink">Key concepts</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {score.matchedConcepts.map((concept) => (
            <div
              key={concept.id}
              className="rounded-xl border border-teal-border bg-teal-tint px-3.5 py-2.5 text-sm"
            >
              <p className="font-medium text-teal flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                <span>{concept.label}</span>
              </p>
              <p className="text-xs text-ink-secondary mt-1">
                Matched term: <span className="font-mono text-ink">{concept.matchedAlias}</span>
              </p>
            </div>
          ))}
          {score.missedConcepts.map((concept) => (
            <div
              key={concept.id}
              className="rounded-xl border border-hairline bg-surface-muted/70 px-3.5 py-2.5 text-sm"
            >
              <p className="font-medium text-ink">Missed: {concept.label}</p>
              <p className="text-xs text-ink-secondary mt-1 leading-snug">{concept.tip}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Cleaner B1/B2 rewrite */}
      <div className="rounded-2xl border border-sage-border bg-sage-tint/70 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-ink">Cleaner B1/B2 rewrite</h3>
            <span className="nowrap-control rounded-full border border-sage-border bg-surface px-2 py-0.5 text-[11px] font-medium text-sage">
              {rewriteEngine === "ai" ? "AI assisted" : "Rule-based"}
            </span>
            {rateLimitedFallback ? (
              <span className="text-xs text-ink-secondary">
                AI rate limit reached; used deterministic fallback.
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyRewrite}
              className="nowrap-control inline-flex items-center gap-1.5 rounded-full border border-sage-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted transition-colors active:scale-[0.98]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-teal shrink-0" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Copy
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                rewriteSpeaking ? onStopSpeaking() : onSpeak("rewrite", rewriteText, 0.85)
              }
              className="nowrap-control inline-flex items-center gap-1.5 rounded-full border border-sage-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted transition-colors active:scale-[0.98]"
            >
              {rewriteSpeaking ? (
                <>
                  <Square className="h-3 w-3 shrink-0" aria-hidden="true" />
                  Stop
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Listen 0.85x
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onSaveRewrite}
              disabled={isSavedToBank || isSaving}
              className="nowrap-control inline-flex items-center gap-1.5 rounded-full bg-sage px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sage-hover disabled:opacity-60 transition-colors active:scale-[0.98]"
            >
              {isSavedToBank ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Saved
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Save phrase
                </>
              )}
            </button>
          </div>
        </div>
        <p className="font-serif text-lg leading-relaxed text-ink">{rewriteText}</p>
      </div>

      {/* Coaching notes + reference model */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-ink">Coaching notes</h3>
          <ul className="space-y-1.5 text-sm text-ink-secondary leading-relaxed">
            {score.coachingTips.map((tip) => (
              <li key={tip} className="pl-3 border-l border-hairline-strong">
                {tip}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">Reference answer</h3>
            <button
              type="button"
              onClick={() =>
                modelSpeaking ? onStopSpeaking() : onSpeak("model", modelAnswer, 1.0)
              }
              className="nowrap-control inline-flex items-center gap-1 text-xs font-medium text-sage hover:underline"
            >
              {modelSpeaking ? "Stop audio" : "Play 1.0x"}
            </button>
          </div>
          <p className="text-sm leading-relaxed text-ink-secondary">{modelAnswer}</p>
        </div>
      </div>

      {/* Follow-up question + retry / next actions */}
      <div className="border-t border-hairline pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-ink-secondary">Likely follow-up question</p>
          <p className="text-sm font-medium text-ink">{followUpQuestion}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onTryAgain}
            className="nowrap-control inline-flex items-center justify-center gap-1.5 rounded-full border border-hairline-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted transition-colors active:scale-[0.98]"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Try again
          </button>
          <button
            type="button"
            onClick={onNextScenario}
            className="nowrap-control inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-medium text-canvas hover:opacity-90 transition-opacity active:scale-[0.98]"
          >
            Next prompt
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
