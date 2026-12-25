"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  clearLocalWorkspaceData,
  getOrCreateWorkspaceId,
  readLocalAttempts,
  readLocalDailySteps,
  readLocalPhrases,
  upsertLocalDailyStep,
  writeLocalAttempts,
  writeLocalDailySteps,
  writeLocalPhrases,
} from "@/lib/local_store";
import { calculateNextSm2, createInitialSm2State, formatLocalDate, isPhraseDue } from "@/lib/sm2";
import { computeStreakSummary } from "@/lib/streak";
import type {
  AttemptRecord,
  DailyStepRecord,
  PhraseRecord,
  RewriteEngine,
  Sm2Rating,
  StreakSummary,
} from "@/lib/types";

export interface ToastMessage {
  id: string;
  tone: "success" | "info" | "error";
  text: string;
}

export interface SaveAttemptInput {
  scenarioId: string;
  scenarioTitle: string;
  category: AttemptRecord["category"];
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
}

interface StudioContextValue {
  ready: boolean;
  workspaceId: string;
  storageMode: "supabase" | "local";
  attempts: AttemptRecord[];
  phrases: PhraseRecord[];
  dueCount: number;
  dailySteps: DailyStepRecord[];
  streak: StreakSummary;
  saveAttempt: (attempt: SaveAttemptInput) => Promise<void>;
  addPhrase: (input: {
    phraseText: string;
    contextTag: string;
    sourceScenarioId?: string | null;
  }) => Promise<boolean>;
  updatePhrase: (input: {
    id: string;
    phraseText: string;
    contextTag: string;
  }) => Promise<boolean>;
  reviewPhrase: (id: string, rating: Sm2Rating) => Promise<void>;
  deletePhrase: (id: string) => Promise<void>;
  importMarkdownPhrases: (markdown: string) => Promise<{
    added: number;
    skippedDuplicates: number;
    truncated: boolean;
    error?: string;
  }>;
  markDailyStep: (step: "shadow" | "voice" | "phrases") => Promise<void>;
  resetWorkspaceData: () => Promise<void>;
  pushToast: (text: string, tone?: ToastMessage["tone"]) => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [workspaceId, setWorkspaceId] = useState("");
  const [storageMode, setStorageMode] = useState<"supabase" | "local">("local");
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [phrases, setPhrases] = useState<PhraseRecord[]>([]);
  const [dailySteps, setDailySteps] = useState<DailyStepRecord[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((text: string, tone: ToastMessage["tone"] = "info") => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const wsId = getOrCreateWorkspaceId();
      if (cancelled) return;
      setWorkspaceId(wsId);

      const localToday = formatLocalDate();
      setAttempts(readLocalAttempts());
      setPhrases(readLocalPhrases(wsId));
      setDailySteps(readLocalDailySteps());
      setReady(true);

      try {
        const healthRes = await fetch("/api/health", { cache: "no-store" });
        if (!healthRes.ok) return;
        const health = (await healthRes.json()) as { storage: "supabase" | "local" };
        if (health.storage !== "supabase") return;

        const [attRes, phrRes, stepRes] = await Promise.all([
          fetch(`/api/attempts?workspaceId=${encodeURIComponent(wsId)}`, { cache: "no-store" }),
          fetch(
            `/api/phrases?workspaceId=${encodeURIComponent(wsId)}&todayDate=${encodeURIComponent(
              localToday
            )}`,
            { cache: "no-store" }
          ),
          fetch(`/api/steps?workspaceId=${encodeURIComponent(wsId)}`, { cache: "no-store" }),
        ]);

        if (cancelled) return;
        let cloudActive = false;

        if (attRes.ok) {
          const json = (await attRes.json()) as { attempts: AttemptRecord[]; storage: string };
          if (json.storage === "supabase") {
            cloudActive = true;
            setAttempts(json.attempts);
            writeLocalAttempts(json.attempts);
          }
        }
        if (phrRes.ok) {
          const json = (await phrRes.json()) as { phrases: PhraseRecord[]; storage: string };
          if (json.storage === "supabase") {
            cloudActive = true;
            setPhrases(json.phrases);
            writeLocalPhrases(json.phrases);
          }
        }
        if (stepRes.ok) {
          const json = (await stepRes.json()) as { steps: DailyStepRecord[]; storage: string };
          if (json.storage === "supabase") {
            cloudActive = true;
            setDailySteps(json.steps);
            writeLocalDailySteps(json.steps);
          }
        }

        if (cloudActive) {
          setStorageMode("supabase");
        }
      } catch {
        // Stay gracefully in localStorage mode
      }
    }

    queueMicrotask(() => {
      void hydrate();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const markDailyStep = useCallback(
    async (step: "shadow" | "voice" | "phrases") => {
      const today = formatLocalDate();
      const updated = upsertLocalDailyStep(today, step, true);
      setDailySteps(updated);

      if (storageMode === "supabase" && workspaceId) {
        try {
          const res = await fetch("/api/steps", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              workspaceId,
              activityDate: today,
              step,
              done: true,
            }),
          });
          if (!res.ok) {
            pushToast("Daily streak saved locally, cloud sync failed.", "error");
          }
        } catch {
          pushToast("Daily streak saved locally, cloud sync unreachable.", "error");
        }
      }
    },
    [pushToast, storageMode, workspaceId]
  );

  const saveAttempt = useCallback(
    async (input: SaveAttemptInput) => {
      let saved: AttemptRecord = {
        id: crypto.randomUUID(),
        workspaceId,
        createdAt: new Date().toISOString(),
        ...input,
      };

      if (storageMode === "supabase" && workspaceId) {
        try {
          const res = await fetch("/api/attempts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              workspaceId,
              scenarioId: input.scenarioId,
              transcript: input.transcript,
              durationSeconds: input.durationSeconds,
              rewriteText: input.rewriteText,
              rewriteEngine: input.rewriteEngine,
            }),
          });
          if (!res.ok) {
            pushToast("Attempt kept locally, could not sync to cloud.", "error");
          } else {
            const json = (await res.json()) as { attempt?: AttemptRecord };
            if (json.attempt) saved = json.attempt;
          }
        } catch {
          pushToast("Attempt kept locally, cloud sync unreachable.", "error");
        }
      }

      setAttempts((prev) => {
        const next = [saved, ...prev].slice(0, 200);
        writeLocalAttempts(next);
        return next;
      });
      await markDailyStep("voice");
    },
    [markDailyStep, pushToast, storageMode, workspaceId]
  );

  const addPhrase = useCallback(
    async (input: { phraseText: string; contextTag: string; sourceScenarioId?: string | null }) => {
      const cleanText = input.phraseText.trim();
      if (cleanText.length < 4) {
        pushToast("Phrase must be at least 4 characters long.", "error");
        return false;
      }

      const duplicate = phrases.some(
        (p) => p.phraseText.trim().toLowerCase() === cleanText.toLowerCase()
      );
      if (duplicate) {
        pushToast("This phrase is already in your Phrase Bank.", "info");
        return false;
      }

      const today = formatLocalDate();
      let created: PhraseRecord = {
        id: crypto.randomUUID(),
        workspaceId,
        phraseText: cleanText,
        contextTag: input.contextTag.trim().toLowerCase() || "general",
        sourceScenarioId: input.sourceScenarioId ?? null,
        ...createInitialSm2State(today),
        lastReviewedAt: null,
        createdAt: new Date().toISOString(),
      };

      if (storageMode === "supabase" && workspaceId) {
        try {
          const res = await fetch("/api/phrases", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              workspaceId,
              phraseText: created.phraseText,
              contextTag: created.contextTag,
              sourceScenarioId: created.sourceScenarioId,
              nextReviewDate: today,
            }),
          });
          if (!res.ok) {
            pushToast("Could not save phrase to cloud storage. Try again.", "error");
            return false;
          }
          const json = (await res.json()) as { phrase?: PhraseRecord };
          if (json.phrase) created = json.phrase;
        } catch {
          pushToast("Cloud storage unreachable. Phrase was not saved.", "error");
          return false;
        }
      }

      setPhrases((prev) => {
        const next = [created, ...prev];
        writeLocalPhrases(next);
        return next;
      });
      await markDailyStep("phrases");
      pushToast("Saved to Phrase Bank for spaced repetition.", "success");
      return true;
    },
    [markDailyStep, phrases, pushToast, storageMode, workspaceId]
  );

  const updatePhrase = useCallback(
    async (input: { id: string; phraseText: string; contextTag: string }) => {
      const cleanText = input.phraseText.trim();
      const cleanTag = input.contextTag.trim().toLowerCase() || "general";
      if (cleanText.length < 4) {
        pushToast("Phrase must be at least 4 characters long.", "error");
        return false;
      }

      const duplicate = phrases.some(
        (p) => p.id !== input.id && p.phraseText.trim().toLowerCase() === cleanText.toLowerCase()
      );
      if (duplicate) {
        pushToast("Another phrase with this exact text already exists.", "info");
        return false;
      }

      if (storageMode === "supabase" && workspaceId) {
        try {
          const res = await fetch("/api/phrases", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              workspaceId,
              id: input.id,
              phraseText: cleanText,
              contextTag: cleanTag,
            }),
          });
          if (!res.ok) {
            pushToast("Failed to update phrase in cloud storage.", "error");
            return false;
          }
        } catch {
          pushToast("Cloud storage unreachable. Update cancelled.", "error");
          return false;
        }
      }

      setPhrases((prev) => {
        const next = prev.map((item) =>
          item.id === input.id
            ? { ...item, phraseText: cleanText, contextTag: cleanTag }
            : item
        );
        writeLocalPhrases(next);
        return next;
      });
      pushToast("Phrase updated. SM-2 schedule preserved.", "success");
      return true;
    },
    [phrases, pushToast, storageMode, workspaceId]
  );

  const reviewPhrase = useCallback(
    async (id: string, rating: Sm2Rating) => {
      const today = formatLocalDate();
      const nowIso = new Date().toISOString();
      const target = phrases.find((item) => item.id === id);
      if (!target) return;

      const sm2 = calculateNextSm2(target, rating, today);
      const optimistic: PhraseRecord = {
        ...target,
        ...sm2,
        lastReviewedAt: nowIso,
      };

      if (storageMode === "supabase" && workspaceId) {
        try {
          const res = await fetch("/api/phrases", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ workspaceId, id, rating, todayDate: today }),
          });
          if (!res.ok) {
            pushToast("Could not sync review rating to cloud. Please try again.", "error");
            return;
          }
        } catch {
          pushToast("Cloud storage unreachable. Review rating was not saved.", "error");
          return;
        }
      }

      setPhrases((prev) => {
        const next = prev.map((item) => (item.id === id ? optimistic : item));
        writeLocalPhrases(next);
        return next;
      });

      await markDailyStep("phrases");
      pushToast(
        `Scheduled next review in ${optimistic.intervalDays} day${
          optimistic.intervalDays === 1 ? "" : "s"
        }.`,
        "success"
      );
    },
    [markDailyStep, phrases, pushToast, storageMode, workspaceId]
  );

  const deletePhrase = useCallback(
    async (id: string) => {
      if (storageMode === "supabase" && workspaceId) {
        try {
          const res = await fetch(
            `/api/phrases?workspaceId=${encodeURIComponent(workspaceId)}&id=${encodeURIComponent(id)}`,
            { method: "DELETE" }
          );
          if (!res.ok) {
            pushToast("Could not remove phrase from cloud storage.", "error");
            return;
          }
        } catch {
          pushToast("Cloud storage unreachable. Phrase was not deleted.", "error");
          return;
        }
      }

      setPhrases((prev) => {
        const next = prev.filter((item) => item.id !== id);
        writeLocalPhrases(next);
        return next;
      });
      pushToast("Removed phrase from your bank.", "info");
    },
    [pushToast, storageMode, workspaceId]
  );

  const importMarkdownPhrases = useCallback(
    async (markdown: string) => {
      const today = formatLocalDate();
      try {
        const res = await fetch("/api/phrases", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workspaceId,
            markdown,
            existingTexts: phrases.map((p) => p.phraseText),
            todayDate: today,
          }),
        });
        const json = (await res.json()) as {
          imported?: PhraseRecord[];
          skippedDuplicates?: number;
          truncated?: boolean;
          error?: string;
        };
        if (!res.ok) {
          return {
            added: 0,
            skippedDuplicates: 0,
            truncated: false,
            error: json.error ?? "Import failed.",
          };
        }

        const fresh = json.imported ?? [];
        if (fresh.length > 0) {
          setPhrases((prev) => {
            const next = [...fresh, ...prev];
            writeLocalPhrases(next);
            return next;
          });
          await markDailyStep("phrases");
        }

        return {
          added: fresh.length,
          skippedDuplicates: json.skippedDuplicates ?? 0,
          truncated: Boolean(json.truncated),
        };
      } catch {
        return {
          added: 0,
          skippedDuplicates: 0,
          truncated: false,
          error: "Could not reach import endpoint.",
        };
      }
    },
    [markDailyStep, phrases, workspaceId]
  );

  const resetWorkspaceData = useCallback(async () => {
    const today = formatLocalDate();
    if (storageMode === "supabase" && workspaceId) {
      try {
        const [attDel, phrDel, stepDel] = await Promise.all([
          fetch(`/api/attempts?workspaceId=${encodeURIComponent(workspaceId)}&scope=all`, {
            method: "DELETE",
          }),
          fetch(`/api/phrases?workspaceId=${encodeURIComponent(workspaceId)}&scope=all`, {
            method: "DELETE",
          }),
          fetch(`/api/steps?workspaceId=${encodeURIComponent(workspaceId)}&scope=all`, {
            method: "DELETE",
          }),
        ]);
        if (!attDel.ok || !phrDel.ok || !stepDel.ok) {
          pushToast("Could not reset cloud workspace completely. Try again.", "error");
          return;
        }
      } catch {
        pushToast("Cloud storage unreachable. Reset cancelled.", "error");
        return;
      }
    }

    clearLocalWorkspaceData();
    setAttempts([]);
    setDailySteps([]);

    if (storageMode === "supabase" && workspaceId) {
      try {
        const res = await fetch(
          `/api/phrases?workspaceId=${encodeURIComponent(workspaceId)}&todayDate=${encodeURIComponent(
            today
          )}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const json = (await res.json()) as { phrases: PhraseRecord[] };
          setPhrases(json.phrases);
          writeLocalPhrases(json.phrases);
          pushToast("Workspace history cleared and starter phrases restored.", "info");
          return;
        }
      } catch {
        // Fall through to local seed
      }
    }

    const freshPhrases = readLocalPhrases(workspaceId);
    setPhrases(freshPhrases);
    pushToast("Local practice history reset. Starter phrases restored.", "info");
  }, [pushToast, storageMode, workspaceId]);

  const dueCount = useMemo(() => {
    const today = formatLocalDate();
    return phrases.filter((p) => isPhraseDue(p, today)).length;
  }, [phrases]);

  const streak = useMemo(() => computeStreakSummary(dailySteps), [dailySteps]);

  const value = useMemo<StudioContextValue>(
    () => ({
      ready,
      workspaceId,
      storageMode,
      attempts,
      phrases,
      dueCount,
      dailySteps,
      streak,
      saveAttempt,
      addPhrase,
      updatePhrase,
      reviewPhrase,
      deletePhrase,
      importMarkdownPhrases,
      markDailyStep,
      resetWorkspaceData,
      pushToast,
    }),
    [
      ready,
      workspaceId,
      storageMode,
      attempts,
      phrases,
      dueCount,
      dailySteps,
      streak,
      saveAttempt,
      addPhrase,
      updatePhrase,
      reviewPhrase,
      deletePhrase,
      importMarkdownPhrases,
      markDailyStep,
      resetWorkspaceData,
      pushToast,
    ]
  );

  return (
    <StudioContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-xl border px-4 py-2.5 text-sm font-medium shadow-sm ${
              toast.tone === "success"
                ? "bg-sage-tint border-sage-border text-ink"
                : toast.tone === "error"
                  ? "bg-terracotta-tint border-terracotta-border text-terracotta"
                  : "bg-surface border-hairline-strong text-ink"
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>
    </StudioContext.Provider>
  );
}

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error("useStudio must be used inside StudioProvider.");
  }
  return ctx;
}
