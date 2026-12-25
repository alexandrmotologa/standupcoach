import type { ClarityScore, ConceptMatch, FillerHit, SentenceDetail, TargetConcept } from "./types";

export const MULTI_WORD_FILLERS = ["maybe like", "you know", "sort of", "kind of", "i mean"];
export const SINGLE_WORD_FILLERS = ["uh", "um", "erm", "like", "actually", "basically"];

const ABBREVIATIONS = new Set(["e.g.", "i.e.", "vs.", "dr.", "mr.", "mrs.", "ms.", "etc.", "st.", "jr.", "sr."]);

export const MIN_WORDS_FOR_SCORING = 5;
export const MAX_TRANSCRIPT_CHARS = 3000;
export const LONG_SENTENCE_WORD_LIMIT = 20;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export interface WordToken {
  text: string;
  start: number;
  end: number;
}

export function tokenizeWords(text: string): WordToken[] {
  const regex = /[A-Za-z0-9]+(?:['’.-][A-Za-z0-9]+)*/g;
  const tokens: WordToken[] = [];
  let match: RegExpExecArray | null = regex.exec(text);
  while (match !== null) {
    tokens.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
    match = regex.exec(text);
  }
  return tokens;
}

export function splitSentences(text: string): SentenceDetail[] {
  const trimmedLength = text.length;
  if (trimmedLength === 0) return [];

  const boundaries: number[] = [];
  for (let i = 0; i < trimmedLength; i++) {
    const ch = text[i];
    if (ch !== "." && ch !== "!" && ch !== "?" && ch !== "\n") {
      continue;
    }

    if (ch === "\n") {
      boundaries.push(i + 1);
      continue;
    }

    if (ch === ".") {
      // Ellipsis "..." does not terminate mid-phrase unless followed by whitespace + uppercase
      if (text[i - 1] === "." || text[i + 1] === ".") continue;
      // Decimal numbers like 1.5 or 99.9
      const prev = text[i - 1] ?? "";
      const next = text[i + 1] ?? "";
      if (/\d/.test(prev) && /\d/.test(next)) continue;

      // Known abbreviations like e.g. or vs.
      const before = text.slice(Math.max(0, i - 8), i + 1).toLowerCase();
      const lastToken = before.split(/\s+/).pop() ?? "";
      if (ABBREVIATIONS.has(lastToken)) continue;
    }

    // Require whitespace or end of string after terminator
    const after = text[i + 1];
    if (after === undefined || /\s/.test(after) || after === '"' || after === ")") {
      boundaries.push(i + 1);
    }
  }

  const rawRanges: Array<{ start: number; end: number }> = [];
  let cursor = 0;
  for (const boundary of boundaries) {
    rawRanges.push({ start: cursor, end: boundary });
    cursor = boundary;
  }
  if (cursor < trimmedLength) {
    rawRanges.push({ start: cursor, end: trimmedLength });
  }

  const details: SentenceDetail[] = [];
  for (const range of rawRanges) {
    const slice = text.slice(range.start, range.end);
    const leading = slice.length - slice.trimStart().length;
    const trailing = slice.length - slice.trimEnd().length;
    const cleanStart = range.start + leading;
    const cleanEnd = range.end - trailing;
    const cleanText = text.slice(cleanStart, cleanEnd);
    const wordCount = tokenizeWords(cleanText).length;
    if (wordCount === 0) continue;
    details.push({
      text: cleanText,
      start: cleanStart,
      end: cleanEnd,
      wordCount,
      isLong: wordCount > LONG_SENTENCE_WORD_LIMIT,
    });
  }

  return details;
}

export function detectFillers(text: string): FillerHit[] {
  const ordered = [...MULTI_WORD_FILLERS, ...SINGLE_WORD_FILLERS];
  const pattern = ordered.map((p) => escapeRegExp(p).replace(/\s+/g, "\\s+")).join("|");
  const regex = new RegExp(`(?<![A-Za-z0-9'])(?:${pattern})(?![A-Za-z0-9'])`, "gi");

  const hits: FillerHit[] = [];
  let match: RegExpExecArray | null = regex.exec(text);
  while (match !== null) {
    hits.push({
      phrase: match[0].toLowerCase().replace(/\s+/g, " "),
      start: match.index,
      end: match.index + match[0].length,
    });
    match = regex.exec(text);
  }
  return hits;
}

export function matchConceptAlias(text: string, concept: TargetConcept): string | null {
  for (const alias of concept.aliases) {
    const escaped = escapeRegExp(alias).replace(/\s+/g, "\\s+");
    const regex = new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, "i");
    if (regex.test(text)) {
      return alias;
    }
  }
  return null;
}

export function scoreTranscript(params: {
  transcript: string;
  durationSeconds?: number | null;
  targetConcepts: TargetConcept[];
}): ClarityScore {
  const raw = params.transcript.trim();
  const words = tokenizeWords(raw);
  const wordCount = words.length;
  const sentences = splitSentences(raw);
  const sentenceCount = Math.max(1, sentences.length);
  const avgSentenceWords = wordCount > 0 ? roundTo(wordCount / sentenceCount, 1) : 0;
  const longSentenceCount = sentences.filter((s) => s.isLong).length;

  // 1. Sentence simplicity (0..25)
  let simplicityScore = 25;
  if (avgSentenceWords > 17) {
    if (avgSentenceWords <= 20) {
      simplicityScore = 25 - ((avgSentenceWords - 17) / 3) * 3;
    } else {
      simplicityScore = 22 - ((avgSentenceWords - 20) / 14) * 22;
    }
  } else if (avgSentenceWords > 0 && avgSentenceWords < 9) {
    simplicityScore = 25 - ((9 - avgSentenceWords) / 6) * 10;
  }
  simplicityScore = roundTo(clamp(simplicityScore, 0, 25), 1);

  // 2. Filler & hedge control (0..25)
  const fillerHits = detectFillers(raw);
  const fillerCount = fillerHits.length;
  const fillerBreakdown: Record<string, number> = {};
  for (const hit of fillerHits) {
    fillerBreakdown[hit.phrase] = (fillerBreakdown[hit.phrase] ?? 0) + 1;
  }
  const fillerRate = roundTo((fillerCount / Math.max(1, wordCount)) * 100, 1);
  let fillerScore = 25;
  if (fillerRate > 2) {
    fillerScore = 25 * (1 - (fillerRate - 2) / 8);
  }
  fillerScore = roundTo(clamp(fillerScore, 0, 25), 1);

  // 3. Speaking pace (0..20, only when duration >= 5s)
  const validDuration =
    typeof params.durationSeconds === "number" &&
    Number.isFinite(params.durationSeconds) &&
    params.durationSeconds >= 5
      ? roundTo(params.durationSeconds, 1)
      : null;

  let wpm: number | null = null;
  let paceScore: number | null = null;
  let paceRedistributed = true;

  if (validDuration !== null) {
    wpm = Math.round((wordCount / validDuration) * 60);
    paceRedistributed = false;
    if (wpm >= 110 && wpm <= 155) {
      paceScore = 20;
    } else if (wpm < 110) {
      paceScore = 20 * clamp((wpm - 60) / 50, 0, 1);
    } else {
      paceScore = 20 * clamp(1 - (wpm - 155) / 65, 0, 1);
    }
    paceScore = roundTo(clamp(paceScore, 0, 20), 1);
  }

  // 4. Target concept coverage (0..30)
  const matchedConcepts: ConceptMatch[] = [];
  const missedConcepts: ConceptMatch[] = [];
  for (const concept of params.targetConcepts) {
    const matchedAlias = matchConceptAlias(raw, concept);
    const entry: ConceptMatch = {
      id: concept.id,
      label: concept.label,
      matchedAlias,
      tip: concept.tip,
    };
    if (matchedAlias !== null) {
      matchedConcepts.push(entry);
    } else {
      missedConcepts.push(entry);
    }
  }

  const coverageRatio =
    params.targetConcepts.length > 0
      ? matchedConcepts.length / params.targetConcepts.length
      : 1;
  const coveragePct = roundTo(coverageRatio * 100, 1);
  const coverageScore = roundTo(coverageRatio * 30, 1);

  // Overall score (0..100), redistributing pace cleanly when N/A
  const baseTotal = simplicityScore + fillerScore + coverageScore;
  const overallScore = paceScore !== null
    ? Math.round(clamp(baseTotal + paceScore, 0, 100))
    : Math.round(clamp((baseTotal / 80) * 100, 0, 100));

  // Actionable coaching tips
  const coachingTips: string[] = [];
  if (longSentenceCount > 0 || avgSentenceWords > LONG_SENTENCE_WORD_LIMIT) {
    coachingTips.push(
      `Average sentence length is ${avgSentenceWords} words. Split sentences past ${LONG_SENTENCE_WORD_LIMIT} words at conjunctions like "and" or "because" for clearer delivery.`
    );
  } else if (avgSentenceWords < 9) {
    coachingTips.push(
      `Your sentences average ${avgSentenceWords} words. Combine short fragments into crisp 10 to 16 word statements.`
    );
  }

  if (fillerCount > 0 && fillerRate > 2) {
    const topFiller = Object.entries(fillerBreakdown).sort((a, b) => b[1] - a[1])[0];
    coachingTips.push(
      `Filler density is ${fillerRate}% (${fillerCount} total, led by "${topFiller[0]}"). Pause silently for half a second instead of filling the gap.`
    );
  }

  if (wpm !== null) {
    if (wpm > 155) {
      coachingTips.push(`Pace is ${wpm} WPM. Slow down toward 125 to 145 WPM so listeners can follow technical terms.`);
    } else if (wpm < 110) {
      coachingTips.push(`Pace is ${wpm} WPM. Keep sentences shorter and connect ideas smoothly to approach 110 to 155 WPM.`);
    }
  }

  for (const missed of missedConcepts.slice(0, 2)) {
    coachingTips.push(`Missed "${missed.label}": ${missed.tip}`);
  }

  if (coachingTips.length === 0) {
    coachingTips.push("Strong clarity profile. Try the follow-up question next without notes.");
  }

  return {
    wordCount,
    sentenceCount,
    avgSentenceWords,
    sentences,
    longSentenceCount,
    fillerCount,
    fillerRate,
    fillerHits,
    fillerBreakdown,
    durationSeconds: validDuration,
    wpm,
    simplicityScore,
    fillerScore,
    paceScore,
    coverageScore,
    coveragePct,
    overallScore,
    matchedConcepts,
    missedConcepts,
    coachingTips,
    paceRedistributed,
  };
}

export function deterministicRewrite(params: {
  transcript: string;
  missedConcepts: ConceptMatch[];
  modelAnswer: string;
}): string {
  const fillerSet = [...MULTI_WORD_FILLERS, ...SINGLE_WORD_FILLERS]
    .map((p) => escapeRegExp(p).replace(/\s+/g, "\\s+"))
    .join("|");
  const fillerRegex = new RegExp(`(?<![A-Za-z0-9'])(?:${fillerSet})(?![A-Za-z0-9'])`, "gi");

  let cleaned = params.transcript
    .replace(fillerRegex, "")
    .replace(/\s+,/g, ",")
    .replace(/,\s*,+/g, ",")
    .replace(/,\s*(and|but|so|or)\s*,/gi, ", $1")
    .replace(/(^|[.!?]\s+)(?:so|well|and|but)\s*,\s*/gi, "$1")
    .replace(/,\s*([.!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .replace(/\(\s*\)/g, "")
    .trim();

  // Split long clauses cleanly to target 10..17 words per sentence
  const sentences = splitSentences(cleaned).map((s) => s.text);
  const tightened: string[] = [];

  for (const sentence of sentences) {
    const words = tokenizeWords(sentence).length;
    if (words > 20) {
      const splitParts = sentence
        .split(/,\s*(?:which|and|but|so|because|while)\s+|\s+(?:and then|because)\s+/i)
        .map((part) => part.trim())
        .filter((part) => tokenizeWords(part).length >= 4);
      if (splitParts.length >= 2) {
        tightened.push(...splitParts);
        continue;
      }
    }
    tightened.push(sentence);
  }

  const normalizedSentences = tightened
    .map((raw) => {
      let s = raw.replace(/^[,;:\s]+/, "").replace(/[,;:\s]+$/, "").trim();
      if (!s) return "";
      s = s.charAt(0).toUpperCase() + s.slice(1);
      if (!/[.!?]$/.test(s)) {
        s = `${s}.`;
      }
      return s;
    })
    .filter(Boolean);

  if (normalizedSentences.length === 0) {
    return params.modelAnswer;
  }

  // Keep up to 6 concise sentences so thorough multi-point answers are never silently truncated.
  const kept = normalizedSentences.slice(0, 6);
  if (params.missedConcepts.length > 0) {
    const cue = params.missedConcepts[0].tip.replace(/\.$/, "");
    kept.push(`${cue}.`);
  }

  cleaned = kept.join(" ").replace(/\s{2,}/g, " ").trim();
  return cleaned;
}
