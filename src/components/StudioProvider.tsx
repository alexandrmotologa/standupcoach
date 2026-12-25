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
import { calculateNextSm2, createInitialSm2State, formatUtcDate, isPhraseDue } from "@/lib/sm2";
import { computeStreakSummary } from "@/lib/streak";
import type {
  AttemptRecord,
  DailyStepRecord,
  PhraseRecord,
  Sm2Rating,
  StreakSummary,
} from "@/lib/types";

export interface ToastMessage {
  id: string;
  tone: "success" | "info" | "error";
  text: string;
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
  saveAttempt: (attempt: Omit<AttemptRecord, "id" | "workspaceId" | "createdAt">) => Promise<void>;
  addPhrase: (input: {
    phraseText: string;
    contextTag: string;
    sourceScenarioId?: string | null;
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
  resetWorkspaceData: () => void;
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
    }, 3600);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const wsId = getOrCreateWorkspaceId();
      if (cancelled) return;
      setWorkspaceId(wsId);

      // Hydrate immediately from localStorage for zero-latency startup
      const localAttempts = readLocalAttempts();
      const localPhrases = readLocalPhrases(wsId);
      const localSteps = readLocalDailySteps();
      setAttempts(localAttempts);
      setPhrases(localPhrases);
      setDailySteps(localSteps);
      setReady(true);

      try {
        const healthRes = await fetch("/api/health", { cache: "no-store" });
        if (!healthRes.ok) return;
        const health = (await healthRes.json()) as { storage: "supabase" | "local" };
        if (health.storage !== "supabase") return;

        const [attRes, phrRes, stepRes] = await Promise.all([
          fetch(`/api/attempts?workspaceId=${encodeURIComponent(wsId)}`, { cache: "no-store" }),
          fetch(`/api/phrases?workspaceId=${encodeURIComponent(wsId)}`, { cache: "no-store" }),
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
      const today = formatUtcDate(new Date());
      const updated = upsertLocalDailyStep(today, step, true);
      setDailySteps(updated);

      if (storageMode === "supabase" && workspaceId) {
        try {
          await fetch("/api/steps", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              workspaceId,
              activityDate: today,
              step,
              done: true,
            }),
          });
        } catch {
          // Local update already succeeded
        }
      }
    },
    [storageMode, workspaceId]
  );

  const saveAttempt = useCallback(
    async (input: Omit<AttemptRecord, "id" | "workspaceId" | "createdAt">) => {
      const fallbackRecord: AttemptRecord = {
        id: crypto.randomUUID(),
        workspaceId,
        createdAt: new Date().toISOString(),
        ...input,
      };

      let saved = fallbackRecord;
      if (storageMode === "supabase" && workspaceId) {
        try {
          const res = await fetch("/api/attempts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ workspaceId, ...input }),
          });
          if (res.ok) {
            const json = (await res.json()) as { attempt: AttemptRecord };
            if (json.attempt) saved = json.attempt;
          }
        } catch {
          // Persist locally below
        }
      }

      setAttempts((prev) => {
        const next = [saved, ...prev].slice(0, 200);
        writeLocalAttempts(next);
        return next;
      });
      await markDailyStep("voice");
    },
    [markDailyStep, storageMode, workspaceId]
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

      const today = formatUtcDate(new Date());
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
            }),
          });
          if (res.ok) {
            const json = (await res.json()) as { phrase?: PhraseRecord };
            if (json.phrase) created = json.phrase;
          }
        } catch {
          // Fall back to local state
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

  const reviewPhrase = useCallback(
    async (id: string, rating: Sm2Rating) => {
      const today = formatUtcDate(new Date());
      const nowIso = new Date().toISOString();
      let updatedPhrase: PhraseRecord | null = null;

      setPhrases((prev) => {
        const next = prev.map((item) => {
          if (item.id !== id) return item;
          const sm2 = calculateNextSm2(item, rating, today);
          updatedPhrase = {
            ...item,
            ...sm2,
            lastReviewedAt: nowIso,
          };
          return updatedPhrase;
        });
        writeLocalPhrases(next);
        return next;
      });

      if (storageMode === "supabase" && workspaceId) {
        try {
          await fetch("/api/phrases", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ workspaceId, id, rating }),
          });
        } catch {
          // Local update already saved
        }
      }

      await markDailyStep("phrases");
      if (updatedPhrase) {
        const rec = updatedPhrase as PhraseRecord;
        pushToast(`Scheduled next review in ${rec.intervalDays} day${rec.intervalDays === 1 ? "" : "s"}.`, "success");
      }
    },
    [markDailyStep, pushToast, storageMode, workspaceId]
  );

  const deletePhrase = useCallback(
    async (id: string) => {
      setPhrases((prev) => {
        const next = prev.filter((item) => item.id !== id);
        writeLocalPhrases(next);
        return next;
      });

      if (storageMode === "supabase" && workspaceId) {
        try {
          await fetch(
            `/api/phrases?workspaceId=${encodeURIComponent(workspaceId)}&id=${encodeURIComponent(id)}`,
            { method: "DELETE" }
          );
        } catch {
          // Already removed locally
        }
      }

      pushToast("Removed phrase from your bank.", "info");
    },
    [pushToast, storageMode, workspaceId]
  );

  const importMarkdownPhrases = useCallback(
    async (markdown: string) => {
      try {
        const res = await fetch("/api/phrases", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workspaceId, markdown }),
        });
        const json = (await res.json()) as {
          imported?: PhraseRecord[];
          skippedDuplicates?: number;
          truncated?: boolean;
          error?: string;
        };
        if (!res.ok) {
          return { added: 0, skippedDuplicates: 0, truncated: false, error: json.error ?? "Import failed." };
        }

        const existingKeys = new Set(phrases.map((p) => p.phraseText.trim().toLowerCase()));
        const fresh = (json.imported ?? []).filter((item) => {
          const key = item.phraseText.trim().toLowerCase();
          if (existingKeys.has(key)) return false;
          existingKeys.add(key);
          return true;
        });
        const skippedLocal = (json.imported?.length ?? 0) - fresh.length;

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
          skippedDuplicates: (json.skippedDuplicates ?? 0) + skippedLocal,
          truncated: Boolean(json.truncated),
        };
      } catch {
        return { added: 0, skippedDuplicates: 0, truncated: false, error: "Could not reach import endpoint." };
      }
    },
    [markDailyStep, phrases, workspaceId]
  );

  const resetWorkspaceData = useCallback(() => {
    clearLocalWorkspaceData();
    const freshPhrases = readLocalPhrases(workspaceId);
    setAttempts([]);
    setDailySteps([]);
    setPhrases(freshPhrases);
    pushToast("Local practice history reset. Starter phrases restored.", "info");
  }, [pushToast, workspaceId]);

  const dueCount = useMemo(() => {
    const today = formatUtcDate(new Date());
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
