"use client";

import { LONG_SENTENCE_WORD_LIMIT } from "@/lib/scorer";
import type { FillerHit, SentenceDetail } from "@/lib/types";

interface HighlightedTranscriptProps {
  transcript: string;
  fillerHits: FillerHit[];
  sentences: SentenceDetail[];
}

export function HighlightedTranscript({
  transcript,
  fillerHits,
  sentences,
}: HighlightedTranscriptProps) {
  const sorted = [...fillerHits].sort((a, b) => a.start - b.start);
  const parts: React.ReactNode[] = [];
  let cursor = 0;

  for (const hit of sorted) {
    if (hit.start < cursor) continue;
    if (hit.start > cursor) {
      parts.push(
        <span key={`t-${cursor}`}>{transcript.slice(cursor, hit.start)}</span>
      );
    }
    parts.push(
      <mark
        key={`f-${hit.start}-${hit.end}`}
        title="Filler or hedge word"
        className="rounded px-1 py-0.5 bg-ochre-tint text-ochre font-medium"
      >
        {transcript.slice(hit.start, hit.end)}
      </mark>
    );
    cursor = hit.end;
  }

  if (cursor < transcript.length) {
    parts.push(<span key={`t-end`}>{transcript.slice(cursor)}</span>);
  }

  const longSentences = sentences.filter((s) => s.isLong);

  return (
    <div className="space-y-3">
      <div className="studio-inset p-4 text-[15px] leading-relaxed text-ink">
        {parts}
      </div>
      {longSentences.length > 0 ? (
        <div className="rounded-xl border border-terracotta-border bg-terracotta-tint px-4 py-3 text-sm text-ink space-y-1.5">
          <p className="font-medium text-terracotta">
            {longSentences.length === 1
              ? `1 long sentence flagged (over ${LONG_SENTENCE_WORD_LIMIT} words):`
              : `${longSentences.length} long sentences flagged (over ${LONG_SENTENCE_WORD_LIMIT} words):`}
          </p>
          <ul className="space-y-1 text-ink-secondary">
            {longSentences.map((sentence) => (
              <li key={`${sentence.start}-${sentence.end}`} className="text-[13px] leading-snug">
                <span className="font-mono tabular-nums text-terracotta font-medium mr-2">
                  {sentence.wordCount}w
                </span>
                {sentence.text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
