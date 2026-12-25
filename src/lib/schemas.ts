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
  transcript: z.string().trim().min(1).max(MAX_TRANSCRIPT_CHARS),
  durationSeconds: z.number().finite().min(0).max(1800).nullable().optional(),
  rewriteText: z.string().max(1500).optional(),
  rewriteEngine: z.enum(["deterministic", "ai"]).optional(),
});

export const createPhraseSchema = z.object({
  workspaceId: uuidSchema,
  phraseText: z.string().trim().min(4).max(MAX_PHRASE_LENGTH),
  contextTag: z.string().trim().min(1).max(32).default("general"),
  sourceScenarioId: z.string().max(120).nullable().optional(),
  nextReviewDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const reviewPhraseSchema = z.object({
  workspaceId: uuidSchema,
  id: uuidSchema,
  rating: z.enum(["stuck", "okay", "automatic"]),
  todayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const updatePhraseSchema = z.object({
  workspaceId: uuidSchema,
  id: uuidSchema,
  phraseText: z.string().trim().min(4).max(MAX_PHRASE_LENGTH),
  contextTag: z.string().trim().min(1).max(32),
});

export const importMarkdownSchema = z.object({
  workspaceId: uuidSchema,
  markdown: z.string().min(1).max(MAX_MARKDOWN_BYTES),
  existingTexts: z.array(z.string().max(MAX_PHRASE_LENGTH)).max(600).optional(),
  todayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const updateDailyStepSchema = z.object({
  workspaceId: uuidSchema,
  activityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  step: z.enum(["shadow", "voice", "phrases"]),
  done: z.boolean().default(true),
});

export const categoryQuerySchema = z.enum(["standup", "hr", "cto", "small_talk"]).optional();
