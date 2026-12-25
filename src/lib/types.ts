export type ScenarioCategory = "standup" | "hr" | "cto" | "small_talk";
export type CefrLevel = "B1" | "B2" | "C1";
export type Sm2Rating = "stuck" | "okay" | "automatic";
export type RewriteEngine = "deterministic" | "ai";

export interface TargetConcept {
  id: string;
  label: string;
  aliases: string[];
  tip: string;
}

export interface Scenario {
  id: string;
  category: ScenarioCategory;
  level: CefrLevel;
  title: string;
  promptText: string;
  targetConcepts: TargetConcept[];
  modelAnswer: string;
  sampleAnswer: string;
  followUpQuestion: string;
  sortOrder: number;
}

export interface FillerHit {
  phrase: string;
  start: number;
  end: number;
}

export interface SentenceDetail {
  text: string;
  start: number;
  end: number;
  wordCount: number;
  isLong: boolean;
}

export interface ConceptMatch {
  id: string;
  label: string;
  matchedAlias: string | null;
  tip: string;
}

export interface ClarityScore {
  wordCount: number;
  sentenceCount: number;
  avgSentenceWords: number;
  sentences: SentenceDetail[];
  longSentenceCount: number;
  fillerCount: number;
  fillerRate: number;
  fillerHits: FillerHit[];
  fillerBreakdown: Record<string, number>;
  durationSeconds: number | null;
  wpm: number | null;
  simplicityScore: number;
  fillerScore: number;
  paceScore: number | null;
  coverageScore: number;
  coveragePct: number;
  overallScore: number;
  matchedConcepts: ConceptMatch[];
  missedConcepts: ConceptMatch[];
  coachingTips: string[];
  paceRedistributed: boolean;
}

export interface AnalyzeResponse {
  score: ClarityScore;
  rewriteText: string;
  rewriteEngine: RewriteEngine;
  followUpQuestion: string;
  modelAnswer: string;
  rateLimitedFallback: boolean;
}

export interface AttemptRecord {
  id: string;
  workspaceId: string;
  scenarioId: string;
  scenarioTitle: string;
  category: ScenarioCategory;
  transcript: string;
  durationSeconds: number | null;
  wpm: number | null;
  wordCount: number;
  fillerCount: number;
  fillerRate: number;
  avgSentenceWords: number;
  sentenceCount: number;
  coveragePct: number;
  overallScore: number;
  matchedConcepts: string[];
  missedConcepts: string[];
  rewriteText: string;
  rewriteEngine: RewriteEngine;
  createdAt: string;
}

export interface PhraseRecord {
  id: string;
  workspaceId: string;
  phraseText: string;
  contextTag: string;
  sourceScenarioId: string | null;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewDate: string;
  lastReviewedAt: string | null;
  createdAt: string;
}

export interface DailyStepRecord {
  activityDate: string;
  shadowDone: boolean;
  voiceDone: boolean;
  phrasesDone: boolean;
}

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  activeDaysLast30: number;
  completedDaysLast30: number;
  today: DailyStepRecord;
  days: Array<DailyStepRecord & { completedCount: number; isToday: boolean }>;
}

export const CATEGORY_LABELS: Record<ScenarioCategory, string> = {
  standup: "Standup",
  hr: "HR Call",
  cto: "CTO RAG & SQL",
  small_talk: "Small Talk",
};
