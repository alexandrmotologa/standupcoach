import { buildSeedPhrases } from "./seed_phrases";
import { emptyDailyStep } from "./streak";
import type { AttemptRecord, DailyStepRecord, PhraseRecord } from "./types";

const STORAGE_VERSION = 1;
const WORKSPACE_KEY = "standupcoach_workspace_id";
const ATTEMPTS_KEY = `standupcoach_attempts_v${STORAGE_VERSION}`;
const PHRASES_KEY = `standupcoach_phrases_v${STORAGE_VERSION}`;
const STEPS_KEY = `standupcoach_daily_steps_v${STORAGE_VERSION}`;

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getOrCreateWorkspaceId(): string {
  if (typeof window === "undefined") {
    return "00000000-0000-4000-8000-000000000000";
  }
  const existing = window.localStorage.getItem(WORKSPACE_KEY);
  if (existing && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(existing)) {
    return existing;
  }
  const created = crypto.randomUUID();
  window.localStorage.setItem(WORKSPACE_KEY, created);
  return created;
}

export function readLocalAttempts(): AttemptRecord[] {
  if (typeof window === "undefined") return [];
  return safeParseJson<AttemptRecord[]>(window.localStorage.getItem(ATTEMPTS_KEY), []);
}

export function writeLocalAttempts(attempts: AttemptRecord[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts.slice(0, 200)));
}

export function readLocalPhrases(workspaceId: string): PhraseRecord[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(PHRASES_KEY);
  if (raw === null) {
    const seeded = buildSeedPhrases(workspaceId);
    writeLocalPhrases(seeded);
    return seeded;
  }
  return safeParseJson<PhraseRecord[]>(raw, []);
}

export function writeLocalPhrases(phrases: PhraseRecord[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PHRASES_KEY, JSON.stringify(phrases));
}

export function readLocalDailySteps(): DailyStepRecord[] {
  if (typeof window === "undefined") return [];
  return safeParseJson<DailyStepRecord[]>(window.localStorage.getItem(STEPS_KEY), []);
}

export function upsertLocalDailyStep(
  activityDate: string,
  step: "shadow" | "voice" | "phrases",
  done = true
): DailyStepRecord[] {
  const existing = readLocalDailySteps();
  const idx = existing.findIndex((r) => r.activityDate === activityDate);
  const current = idx >= 0 ? { ...existing[idx] } : emptyDailyStep(activityDate);
  if (step === "shadow") current.shadowDone = done;
  if (step === "voice") current.voiceDone = done;
  if (step === "phrases") current.phrasesDone = done;
  if (idx >= 0) {
    existing[idx] = current;
  } else {
    existing.push(current);
  }
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STEPS_KEY, JSON.stringify(existing));
  }
  return existing;
}

export function writeLocalDailySteps(steps: DailyStepRecord[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STEPS_KEY, JSON.stringify(steps));
}

export function clearLocalWorkspaceData(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ATTEMPTS_KEY);
  window.localStorage.removeItem(PHRASES_KEY);
  window.localStorage.removeItem(STEPS_KEY);
}
