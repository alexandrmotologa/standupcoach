import { z } from "zod";
import { MAX_MARKDOWN_BYTES, MAX_PHRASE_LENGTH } from "./markdown";
import { MAX_TRANSCRIPT_CHARS } from "./scorer";

export const uuidSchema = z.string().uuid();

export const analyzeRequestSchema = z.object({
  scenarioId: z.string().min(1).max(120),
  transcript: z.string().trim().min(1, "Please enter or record a spoken answer.").max(MAX_TRANSCRIPT_CHARS),
  durationSeconds: z.number().finite().min(0).max(1800).nullable().optional(),
  workspaceId: uuidSchema.optional(),
});

export const createAttemptSchema = z.object({
  workspaceId: uuidSchema,
  scenarioId: z.string().min(1).max(120),
  scenarioTitle: z.string().min(1).max(180),
  category: z.enum(["standup", "hr", "cto", "small_talk"]),
  transcript: z.string().trim().min(1).max(MAX_TRANSCRIPT_CHARS),
  durationSeconds: z.number().finite().min(0).max(1800).nullable(),
  wpm: z.number().int().min(0).max(600).nullable(),
  wordCount: z.number().int().min(1).max(2000),
  fillerCount: z.number().int().min(0).max(500),
  fillerRate: z.number().finite().min(0).max(100),
  avgSentenceWords: z.number().finite().min(0).max(500),
  sentenceCount: z.number().int().min(1).max(500),
  coveragePct: z.number().finite().min(0).max(100),
  overallScore: z.number().int().min(0).max(100),
  matchedConcepts: z.array(z.string().max(120)).max(30),
  missedConcepts: z.array(z.string().max(120)).max(30),
  rewriteText: z.string().max(1500),
  rewriteEngine: z.enum(["deterministic", "ai"]),
});

export const createPhraseSchema = z.object({
  workspaceId: uuidSchema,
  phraseText: z.string().trim().min(4).max(MAX_PHRASE_LENGTH),
  contextTag: z.string().trim().min(1).max(32).default("general"),
  sourceScenarioId: z.string().max(120).nullable().optional(),
});

export const reviewPhraseSchema = z.object({
  workspaceId: uuidSchema,
  id: uuidSchema,
  rating: z.enum(["stuck", "okay", "automatic"]),
});

export const importMarkdownSchema = z.object({
  workspaceId: uuidSchema,
  markdown: z.string().min(1).max(MAX_MARKDOWN_BYTES),
});

export const updateDailyStepSchema = z.object({
  workspaceId: uuidSchema,
  activityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  step: z.enum(["shadow", "voice", "phrases"]),
  done: z.boolean().default(true),
});

export const categoryQuerySchema = z.enum(["standup", "hr", "cto", "small_talk"]).optional();
