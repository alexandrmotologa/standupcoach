"use client";

import { useMemo, useRef, useState } from "react";
import {
  Check,
  Download,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import { useStudio } from "./StudioProvider";
import { useSpeechSynthesis } from "@/hooks/useSpeech";
import { exportPhrasesToMarkdown, MAX_MARKDOWN_BYTES } from "@/lib/markdown";
import { SAMPLE_IMPORT_MARKDOWN } from "@/lib/seed_phrases";
import {
  calculateNextSm2,
  formatIntervalLabel,
  formatLocalDate,
  getOverdueDays,
  isPhraseDue,
} from "@/lib/sm2";
import type { Sm2Rating } from "@/lib/types";

export function PhraseBankClient() {
  const {
    ready,
    phrases,
    addPhrase,
    updatePhrase,
    reviewPhrase,
    deletePhrase,
    importMarkdownPhrases,
    markDailyStep,
    pushToast,
  } = useStudio();

  const tts = useSpeechSynthesis();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [newPhraseText, setNewPhraseText] = useState("");
  const [newTag, setNewTag] = useState("standup");
  const [adding, setAdding] = useState(false);

  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTag, setActiveTag] = useState("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraftText, setEditDraftText] = useState("");
  const [editDraftTag, setEditDraftTag] = useState("general");
  const [savingEdit, setSavingEdit] = useState(false);

  const today = formatLocalDate();

  const dueQueue = useMemo(
    () =>
      phrases
        .filter((p) => isPhraseDue(p, today))
        .sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate)),
    [phrases, today]
  );

  const masteredCount = useMemo(
    () => phrases.filter((p) => p.repetitions >= 3 && p.intervalDays >= 14).length,
    [phrases]
  );

  const availableTags = useMemo(() => {
    const tags = new Set<string>();
    for (const p of phrases) tags.add(p.contextTag || "general");
    return ["all", ...Array.from(tags).sort()];
  }, [phrases]);

  const filteredPhrases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return phrases.filter((p) => {
      if (activeTag !== "all" && p.contextTag !== activeTag) return false;
      if (!q) return true;
      return (
        p.phraseText.toLowerCase().includes(q) ||
        p.contextTag.toLowerCase().includes(q)
      );
    });
  }, [activeTag, phrases, searchQuery]);

  const activeCard = dueQueue[0] ?? null;

  const nextIntervals = useMemo(() => {
    if (!activeCard) return null;
    return {
      stuck: formatIntervalLabel(calculateNextSm2(activeCard, "stuck", today).intervalDays),
      okay: formatIntervalLabel(calculateNextSm2(activeCard, "okay", today).intervalDays),
      automatic: formatIntervalLabel(calculateNextSm2(activeCard, "automatic", today).intervalDays),
    };
  }, [activeCard, today]);

  const handleAddPhrase = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdding(true);
    const ok = await addPhrase({ phraseText: newPhraseText, contextTag: newTag });
    if (ok) {
      setNewPhraseText("");
    }
    setAdding(false);
  };

  const handleStartEdit = (id: string, text: string, tag: string) => {
    setConfirmDeleteId(null);
    setEditingId(id);
    setEditDraftText(text);
    setEditDraftTag(tag);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setSavingEdit(true);
    const ok = await updatePhrase({
      id: editingId,
      phraseText: editDraftText,
      contextTag: editDraftTag,
    });
    setSavingEdit(false);
    if (ok) {
      setEditingId(null);
    }
  };

  const handleRate = async (rating: Sm2Rating) => {
    if (!activeCard) return;
    tts.cancel();
    await reviewPhrase(activeCard.id, rating);
  };

  const handleSpeak = (id: string, text: string, rate: 0.85 | 1.0) => {
    const started = tts.speak(id, text, rate);
    if (!started) {
      pushToast("Speech synthesis is unavailable in this browser.", "error");
      return;
    }
    markDailyStep("shadow");
  };

  const handleExportMd = () => {
    const markdown = exportPhrasesToMarkdown(phrases);
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `standupcoach-phrase-bank-${today}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    pushToast(`Exported ${phrases.length} phrases as Markdown.`, "success");
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_MARKDOWN_BYTES) {
      setImportSummary("File exceeds the 200 KB limit.");
      return;
    }
    const text = await file.text();
    setImportText(text);
    setShowImportPanel(true);
    setImportSummary(null);
    e.target.value = "";
  };

  const handleLoadSampleMd = () => {
    setImportText(SAMPLE_IMPORT_MARKDOWN);
    setImportSummary("Loaded sample Markdown phrases. Click Import phrases to add them.");
  };

  const handleImportSubmit = async () => {
    if (!importText.trim()) {
      setImportSummary("Paste Markdown bullets or select a .md file first.");
      return;
    }
    setImporting(true);
    setImportSummary(null);
    const res = await importMarkdownPhrases(importText);
    setImporting(false);
    if (res.error) {
      setImportSummary(res.error);
      return;
    }
    const notes = [`Imported ${res.added} new phrase${res.added === 1 ? "" : "s"}.`];
    if (res.skippedDuplicates > 0) {
      notes.push(`Skipped ${res.skippedDuplicates} duplicate${res.skippedDuplicates === 1 ? "" : "s"}.`);
    }
    if (res.truncated) {
      notes.push("Reached the 300-phrase import cap.");
    }
    setImportSummary(notes.join(" "));
    if (res.added > 0) {
      setImportText("");
      pushToast(notes[0], "success");
    }
  };

  if (!ready) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-56 rounded-xl bg-surface-muted animate-pulse" />
        <div className="h-52 w-full rounded-2xl bg-surface-muted animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Phrase bank
          </h1>
          <p className="text-sm sm:text-[15px] text-ink-secondary max-w-xl">
            Spaced-repetition review queue scheduled with SM-2 and portable plain-text Markdown sync.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,text/markdown,text/plain"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Upload Markdown phrase bank"
          />
          <button
            type="button"
            onClick={() => setShowImportPanel((prev) => !prev)}
            className="nowrap-control inline-flex items-center gap-1.5 rounded-full border border-hairline-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-muted transition-colors active:scale-[0.98]"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            Import .md
          </button>
          <button
            type="button"
            onClick={handleExportMd}
            disabled={phrases.length === 0}
            className="nowrap-control inline-flex items-center gap-1.5 rounded-full border border-hairline-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-muted disabled:opacity-50 transition-colors active:scale-[0.98]"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            Export .md
          </button>
        </div>
      </div>

      {/* Compact counters */}
      <div className="grid grid-cols-3 gap-3">
        <div className="studio-card p-3.5 sm:p-4">
          <p className="text-xs text-ink-secondary whitespace-nowrap">Due today</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-sage mt-0.5">
            {dueQueue.length}
          </p>
        </div>
        <div className="studio-card p-3.5 sm:p-4">
          <p className="text-xs text-ink-secondary whitespace-nowrap">Total saved</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-ink mt-0.5">
            {phrases.length}
          </p>
        </div>
        <div className="studio-card p-3.5 sm:p-4">
          <p className="text-xs text-ink-secondary whitespace-nowrap">
            Mastered<span className="hidden sm:inline"> (14d+)</span>
          </p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-teal mt-0.5">
            {masteredCount}
          </p>
        </div>
      </div>

      {/* Markdown import panel */}
      {showImportPanel ? (
        <section aria-label="Import Markdown phrase bank" className="studio-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink">Import Markdown (.md)</h2>
              <p className="text-xs text-ink-secondary">
                Supports headings as tags, bullet lists, and inline tags like{" "}
                <code className="font-mono bg-surface-muted px-1 rounded">[standup]</code>. Max 200 KB and 300 phrases.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLoadSampleMd}
                className="nowrap-control inline-flex items-center gap-1 rounded-full border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 text-sage shrink-0" aria-hidden="true" />
                Load sample .md
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="nowrap-control rounded-full border border-hairline-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted transition-colors"
              >
                Choose file
              </button>
            </div>
          </div>
          <label htmlFor="markdown-import-input" className="sr-only">
            Markdown phrase bank content
          </label>
          <textarea
            id="markdown-import-input"
            rows={5}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={"## Standup\n- Yesterday I merged the retry patch for failed webhooks.\n- [cto] We pair pgvector with tsvector using Reciprocal Rank Fusion."}
            className="w-full rounded-xl border border-hairline-strong bg-canvas px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink placeholder:text-ink-secondary"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-ink-secondary">
              {importSummary ?? "Duplicates are skipped case-insensitively."}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowImportPanel(false)}
                className="nowrap-control rounded-full border border-hairline px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleImportSubmit}
                disabled={importing}
                className="nowrap-control rounded-full bg-sage px-4 py-1.5 text-xs font-medium text-white hover:bg-sage-hover disabled:opacity-60"
              >
                {importing ? "Importing..." : "Import phrases"}
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Active SM-2 Review Queue */}
      <section aria-label="SM-2 review queue" className="studio-card p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-xl sm:text-2xl font-medium text-ink">
            Due for review
          </h2>
          {activeCard ? (
            <span className="font-mono tabular-nums text-xs text-ink-secondary">
              {dueQueue.length} remaining
            </span>
          ) : null}
        </div>

        {activeCard && nextIntervals ? (
          <div className="space-y-5">
            <div className="studio-inset p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="nowrap-control rounded-full border border-hairline-strong bg-surface px-2.5 py-0.5 text-xs font-medium text-ink">
                    {activeCard.contextTag}
                  </span>
                  {getOverdueDays(activeCard, today) > 0 ? (
                    <span className="nowrap-control rounded-full bg-ochre-tint px-2 py-0.5 text-xs font-mono font-medium text-ochre">
                      {getOverdueDays(activeCard, today)}d overdue
                    </span>
                  ) : null}
                </div>
                <span className="font-mono tabular-nums text-xs text-ink-secondary">
                  Ease {activeCard.easeFactor.toFixed(2)} | Reps {activeCard.repetitions}
                </span>
              </div>

              <p className="font-serif text-xl sm:text-2xl leading-relaxed text-ink">
                {activeCard.phraseText}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    tts.speakingId === "review-slow"
                      ? tts.cancel()
                      : handleSpeak("review-slow", activeCard.phraseText, 0.85)
                  }
                  className="nowrap-control inline-flex items-center gap-1.5 rounded-full border border-hairline-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted transition-colors"
                >
                  {tts.speakingId === "review-slow" ? (
                    <Square className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {tts.speakingId === "review-slow" ? "Stop" : "Listen 0.85x"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    tts.speakingId === "review-normal"
                      ? tts.cancel()
                      : handleSpeak("review-normal", activeCard.phraseText, 1.0)
                  }
                  className="nowrap-control inline-flex items-center gap-1.5 rounded-full border border-hairline-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted transition-colors"
                >
                  {tts.speakingId === "review-normal" ? (
                    <Square className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {tts.speakingId === "review-normal" ? "Stop" : "Listen 1.0x"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => handleRate("stuck")}
                className="nowrap-control flex items-center justify-between rounded-xl border border-terracotta-border bg-terracotta-tint px-4 py-3 text-sm font-medium text-terracotta hover:opacity-90 transition-opacity active:scale-[0.98]"
              >
                <span>Stuck</span>
                <span className="font-mono tabular-nums text-xs">{nextIntervals.stuck}</span>
              </button>
              <button
                type="button"
                onClick={() => handleRate("okay")}
                className="nowrap-control flex items-center justify-between rounded-xl border border-hairline-strong bg-surface px-4 py-3 text-sm font-medium text-ink hover:bg-surface-muted transition-colors active:scale-[0.98]"
              >
                <span>Okay</span>
                <span className="font-mono tabular-nums text-xs text-ink-secondary">
                  {nextIntervals.okay}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleRate("automatic")}
                className="nowrap-control flex items-center justify-between rounded-xl border border-sage-border bg-sage px-4 py-3 text-sm font-medium text-white hover:bg-sage-hover transition-colors active:scale-[0.98]"
              >
                <span>Automatic</span>
                <span className="font-mono tabular-nums text-xs">{nextIntervals.automatic}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="studio-inset p-6 flex items-center gap-3 text-sm text-ink-secondary">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-sage-tint text-sage shrink-0">
              <Check className="h-4 w-4" aria-hidden="true" />
            </span>
            <p>All caught up for today. Add a phrase below or save a rewrite from the Studio.</p>
          </div>
        )}
      </section>

      {/* Add custom phrase */}
      <form onSubmit={handleAddPhrase} className="studio-card p-5 space-y-3">
        <h2 className="text-base font-semibold text-ink">Add custom phrase</h2>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_160px_auto] gap-2.5 items-end">
          <div className="space-y-1">
            <label htmlFor="new-phrase-input" className="block text-xs font-medium text-ink-secondary">
              Complete spoken sentence
            </label>
            <input
              id="new-phrase-input"
              type="text"
              required
              minLength={4}
              maxLength={500}
              value={newPhraseText}
              onChange={(e) => setNewPhraseText(e.target.value)}
              placeholder="Let us confirm the priority right after standup."
              className="w-full rounded-xl border border-hairline-strong bg-canvas px-3.5 py-2 text-sm text-ink placeholder:text-ink-secondary"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="new-phrase-tag" className="block text-xs font-medium text-ink-secondary">
              Context tag
            </label>
            <select
              id="new-phrase-tag"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              className="w-full rounded-xl border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink"
            >
              <option value="standup">standup</option>
              <option value="hr">hr</option>
              <option value="cto">cto</option>
              <option value="small-talk">small-talk</option>
              <option value="general">general</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={adding}
            className="nowrap-control inline-flex items-center justify-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-sm font-medium text-canvas hover:opacity-90 disabled:opacity-60 h-[38px]"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            Add
          </button>
        </div>
      </form>

      {/* Searchable full bank with inline editing */}
      <section aria-label="Saved phrases" className="studio-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">All phrases</h2>
          <div className="relative w-full sm:w-64">
            <Search
              className="h-4 w-4 text-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="phrase-search" className="sr-only">
              Search saved phrases
            </label>
            <input
              id="phrase-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search phrases..."
              className="w-full rounded-full border border-hairline bg-canvas pl-9 pr-3 py-1.5 text-sm text-ink placeholder:text-ink-secondary"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {availableTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setActiveTag(tag)}
              className={`nowrap-control rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                activeTag === tag
                  ? "bg-ink text-canvas border-ink"
                  : "bg-surface text-ink-secondary border-hairline hover:text-ink"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>

        {filteredPhrases.length === 0 ? (
          <p className="text-sm text-ink-secondary py-4 text-center">
            No phrases match your current filter.
          </p>
        ) : (
          <ul className="divide-y divide-hairline">
            {filteredPhrases.map((item) => {
              const due = isPhraseDue(item, today);
              const confirming = confirmDeleteId === item.id;
              const isEditing = editingId === item.id;
              const excerpt = item.phraseText.slice(0, 48);

              if (isEditing) {
                return (
                  <li key={item.id} className="py-3.5">
                    <form onSubmit={handleSaveEdit} className="studio-inset p-3.5 space-y-2.5">
                      <label htmlFor={`edit-phrase-${item.id}`} className="block text-xs font-medium text-ink-secondary">
                        Edit phrase (keeps SM-2 review history)
                      </label>
                      <input
                        id={`edit-phrase-${item.id}`}
                        type="text"
                        required
                        minLength={4}
                        maxLength={500}
                        value={editDraftText}
                        onChange={(e) => setEditDraftText(e.target.value)}
                        className="w-full rounded-xl border border-hairline-strong bg-surface px-3 py-2 text-sm text-ink"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <label htmlFor={`edit-tag-${item.id}`} className="text-xs text-ink-secondary">
                            Tag
                          </label>
                          <select
                            id={`edit-tag-${item.id}`}
                            value={editDraftTag}
                            onChange={(e) => setEditDraftTag(e.target.value)}
                            className="rounded-lg border border-hairline-strong bg-surface px-2.5 py-1 text-xs text-ink"
                          >
                            <option value="standup">standup</option>
                            <option value="hr">hr</option>
                            <option value="cto">cto</option>
                            <option value="small-talk">small-talk</option>
                            <option value="general">general</option>
                          </select>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="nowrap-control inline-flex items-center gap-1 rounded-full border border-hairline px-3 py-1 text-xs font-medium text-ink-secondary"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={savingEdit}
                            className="nowrap-control inline-flex items-center gap-1 rounded-full bg-sage px-3.5 py-1 text-xs font-medium text-white hover:bg-sage-hover disabled:opacity-60"
                          >
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Save
                          </button>
                        </div>
                      </div>
                    </form>
                  </li>
                );
              }

              return (
                <li
                  key={item.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-[15px] leading-snug text-ink">{item.phraseText}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                      <span className="rounded-full bg-surface-muted border border-hairline px-2 py-0.5 font-medium text-ink">
                        {item.contextTag}
                      </span>
                      <span className="font-mono tabular-nums">
                        {due ? "Due today" : `Next: ${item.nextReviewDate}`}
                      </span>
                      <span className="font-mono tabular-nums">
                        Int {formatIntervalLabel(item.intervalDays)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      aria-label={`Listen to phrase: ${excerpt}`}
                      onClick={() =>
                        tts.speakingId === item.id
                          ? tts.cancel()
                          : handleSpeak(item.id, item.phraseText, 0.85)
                      }
                      className="nowrap-control inline-flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-surface text-ink-secondary hover:text-ink hover:bg-surface-muted"
                    >
                      {tts.speakingId === item.id ? (
                        <Square className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      aria-label={`Edit phrase: ${excerpt}`}
                      onClick={() => handleStartEdit(item.id, item.phraseText, item.contextTag)}
                      className="nowrap-control inline-flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-surface text-ink-secondary hover:text-ink hover:bg-surface-muted"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    {confirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            deletePhrase(item.id);
                            setConfirmDeleteId(null);
                          }}
                          className="nowrap-control rounded-full bg-terracotta px-2.5 py-1 text-xs font-medium text-white"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="nowrap-control rounded-full border border-hairline px-2.5 py-1 text-xs font-medium text-ink-secondary"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Remove phrase: ${excerpt}`}
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="nowrap-control inline-flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-surface text-ink-secondary hover:text-terracotta hover:border-terracotta-border"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
