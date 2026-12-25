"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Mic,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import { ClarityReport, type PreviousScoreSnapshot } from "./ClarityReport";
import { useStudio } from "./StudioProvider";
import { useSpeechRecognition, useSpeechSynthesis } from "@/hooks/useSpeech";
import { MAX_TRANSCRIPT_CHARS, tokenizeWords } from "@/lib/scorer";
import {
  CATEGORY_LABELS,
  type AnalyzeResponse,
  type Scenario,
  type ScenarioCategory,
} from "@/lib/types";

interface SpeakingStudioProps {
  initialScenarios: Scenario[];
}

const CATEGORIES: Array<{ id: ScenarioCategory | "all"; label: string }> = [
  { id: "all", label: "All prompts" },
  { id: "standup", label: CATEGORY_LABELS.standup },
  { id: "hr", label: CATEGORY_LABELS.hr },
  { id: "cto", label: CATEGORY_LABELS.cto },
  { id: "small_talk", label: CATEGORY_LABELS.small_talk },
];

function formatTimer(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function SpeakingStudio({ initialScenarios }: SpeakingStudioProps) {
  const { workspaceId, saveAttempt, addPhrase, markDailyStep, streak, pushToast } = useStudio();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [category, setCategory] = useState<ScenarioCategory | "all">("all");
  const [scenarioId, setScenarioId] = useState<string>(initialScenarios[0]?.id ?? "");
  const [transcript, setTranscript] = useState("");
  const [interimText, setInterimText] = useState("");
  const [recordedDuration, setRecordedDuration] = useState<number | null>(null);
  const [showHints, setShowHints] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const [previousScoreMap, setPreviousScoreMap] = useState<Record<string, PreviousScoreSnapshot>>(
    {}
  );
  const [savedRewriteText, setSavedRewriteText] = useState<string | null>(null);
  const [savingPhrase, setSavingPhrase] = useState(false);

  const filteredScenarios = useMemo(
    () =>
      category === "all"
        ? initialScenarios
        : initialScenarios.filter((item) => item.category === category),
    [category, initialScenarios]
  );

  const activeIndex = useMemo(() => {
    const idx = filteredScenarios.findIndex((item) => item.id === scenarioId);
    return idx >= 0 ? idx : 0;
  }, [filteredScenarios, scenarioId]);

  const activeScenario = filteredScenarios[activeIndex] ?? initialScenarios[0];

  const handleTranscriptUpdate = useCallback((finalText: string, interim: string) => {
    setTranscript(finalText);
    setInterimText(interim);
  }, []);

  const mic = useSpeechRecognition({ onTranscriptUpdate: handleTranscriptUpdate });
  const tts = useSpeechSynthesis();

  const combinedText = interimText ? `${transcript} ${interimText}`.trim() : transcript;
  const wordCount = useMemo(() => tokenizeWords(combinedText).length, [combinedText]);
  const liveDuration = mic.isRecording ? mic.elapsedSeconds : recordedDuration;
  const liveWpm =
    liveDuration !== null && liveDuration >= 5 ? Math.round((wordCount / liveDuration) * 60) : null;

  const selectScenario = useCallback(
    (next: Scenario) => {
      if (mic.isRecording) {
        mic.stop();
      }
      tts.cancel();
      setScenarioId(next.id);
      setTranscript("");
      setInterimText("");
      setRecordedDuration(null);
      setAnalysis(null);
      setAnalyzeError(null);
      setSavedRewriteText(null);
      setShowHints(false);
      mic.resetTimer();
    },
    [mic, tts]
  );

  const handleCategoryChange = (nextCategory: ScenarioCategory | "all") => {
    setCategory(nextCategory);
    const matching =
      nextCategory === "all"
        ? initialScenarios
        : initialScenarios.filter((s) => s.category === nextCategory);
    if (matching[0]) {
      selectScenario(matching[0]);
    }
  };

  const handleStepScenario = (delta: number) => {
    if (filteredScenarios.length === 0) return;
    const nextIdx = (activeIndex + delta + filteredScenarios.length) % filteredScenarios.length;
    selectScenario(filteredScenarios[nextIdx]);
  };

  const handleToggleRecording = () => {
    if (mic.isRecording) {
      const result = mic.stop();
      setInterimText("");
      setTranscript(result.finalTranscript);
      setRecordedDuration(result.durationSeconds);
      return;
    }

    tts.cancel();
    setAnalysis(null);
    setAnalyzeError(null);
    setSavedRewriteText(null);
    // Accumulate elapsed speaking time when continuing the same spoken answer.
    mic.start(transcript, recordedDuration ?? 0);
  };

  const handleLoadSample = () => {
    if (mic.isRecording) {
      mic.stop();
    }
    mic.resetTimer();
    setInterimText("");
    setTranscript(activeScenario.sampleAnswer);
    const approxWords = tokenizeWords(activeScenario.sampleAnswer).length;
    setRecordedDuration(Number(((approxWords / 132) * 60).toFixed(1)));
    setAnalysis(null);
    setAnalyzeError(null);
    setSavedRewriteText(null);
    pushToast("Loaded a sample spoken answer with realistic fillers.", "info");
  };

  const handleClear = () => {
    if (mic.isRecording) {
      mic.stop();
    }
    setTranscript("");
    setInterimText("");
    setRecordedDuration(null);
    setAnalysis(null);
    setAnalyzeError(null);
    setSavedRewriteText(null);
    mic.resetTimer();
  };

  const handleTryAgain = () => {
    if (analysis) {
      setPreviousScoreMap((prev) => ({
        ...prev,
        [activeScenario.id]: {
          overallScore: analysis.score.overallScore,
          fillerRate: analysis.score.fillerRate,
          avgSentenceWords: analysis.score.avgSentenceWords,
        },
      }));
    }
    handleClear();
    textareaRef.current?.focus();
    pushToast("Previous score saved for retry comparison.", "info");
  };

  const handleSpeak = (id: string, text: string, rate: 0.85 | 1.0) => {
    const started = tts.speak(id, text, rate);
    if (!started) {
      pushToast("Speech synthesis is unavailable in this browser.", "error");
      return;
    }
    markDailyStep("shadow");
  };

  const handleAnalyze = async () => {
    let finalTranscript = combinedText.trim();
    let durationCandidate = liveDuration;

    if (mic.isRecording) {
      const stopped = mic.stop();
      setInterimText("");
      setTranscript(stopped.finalTranscript);
      setRecordedDuration(stopped.durationSeconds);
      finalTranscript = stopped.finalTranscript.trim();
      durationCandidate = stopped.durationSeconds;
    }

    if (!finalTranscript) {
      setAnalyzeError("Record your answer or enter text before analyzing.");
      return;
    }

    setAnalyzing(true);
    setAnalyzeError(null);
    setSavedRewriteText(null);

    const durationToSend =
      durationCandidate !== null && durationCandidate >= 5
        ? Number(durationCandidate.toFixed(1))
        : null;

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: activeScenario.id,
          transcript: finalTranscript,
          durationSeconds: durationToSend,
          workspaceId: workspaceId || undefined,
        }),
      });
      const json = (await res.json()) as AnalyzeResponse & { error?: string };
      if (!res.ok) {
        setAnalyzeError(json.error ?? "Unable to analyze this answer.");
        return;
      }

      setAnalysis(json);
      await saveAttempt({
        scenarioId: activeScenario.id,
        scenarioTitle: activeScenario.title,
        category: activeScenario.category,
        transcript: finalTranscript,
        durationSeconds: json.score.durationSeconds,
        wpm: json.score.wpm,
        wordCount: json.score.wordCount,
        fillerCount: json.score.fillerCount,
        fillerRate: json.score.fillerRate,
        avgSentenceWords: json.score.avgSentenceWords,
        sentenceCount: json.score.sentenceCount,
        coveragePct: json.score.coveragePct,
        overallScore: json.score.overallScore,
        matchedConcepts: json.score.matchedConcepts.map((c) => c.label),
        missedConcepts: json.score.missedConcepts.map((c) => c.label),
        rewriteText: json.rewriteText,
        rewriteEngine: json.rewriteEngine,
      });
    } catch {
      setAnalyzeError("Network error while analyzing. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveRewrite = async () => {
    if (!analysis) return;
    setSavingPhrase(true);
    const ok = await addPhrase({
      phraseText: analysis.rewriteText,
      contextTag: activeScenario.category.replace("_", "-"),
      sourceScenarioId: activeScenario.id,
    });
    if (ok) {
      setSavedRewriteText(analysis.rewriteText);
    }
    setSavingPhrase(false);
  };

  if (!activeScenario) {
    return (
      <div className="studio-card p-8 text-center text-ink-secondary">
        No speaking scenarios are available.
      </div>
    );
  }

  const promptSpeaking = tts.speakingId === "prompt-slow" || tts.speakingId === "prompt-normal";

  return (
    <div className="space-y-6">
      {/* Page heading + compact daily 3-step routine */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Speaking studio
          </h1>
          <p className="text-sm sm:text-[15px] text-ink-secondary max-w-xl">
            Answer out loud in clear 10 to 16 word sentences. Transcription runs locally in your browser.
          </p>
        </div>

        <div
          aria-label="Today's three-step routine"
          className="flex flex-wrap items-center gap-2 shrink-0"
        >
          {[
            { label: "Shadow", done: streak.today.shadowDone },
            { label: "Speak", done: streak.today.voiceDone },
            { label: "Phrases", done: streak.today.phrasesDone },
          ].map((step) => (
            <span
              key={step.label}
              className={`nowrap-control inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                step.done
                  ? "bg-sage-tint border-sage-border text-sage"
                  : "bg-surface border-hairline text-ink-secondary"
              }`}
            >
              {step.done ? (
                <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-hairline-strong" aria-hidden="true" />
              )}
              {step.label}
            </span>
          ))}
        </div>
      </div>

      {/* Category filter bar */}
      <div
        role="tablist"
        aria-label="Scenario categories"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1"
      >
        {CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleCategoryChange(cat.id)}
              className={`nowrap-control rounded-full px-3.5 py-1.5 text-sm font-medium border transition-colors active:scale-[0.98] ${
                active
                  ? "bg-ink text-canvas border-ink"
                  : "bg-surface text-ink-secondary border-hairline hover:border-hairline-strong hover:text-ink"
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Focused single-question stage */}
      <section aria-label="Active speaking prompt" className="studio-card p-5 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="nowrap-control rounded-full border border-hairline bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-ink">
              {CATEGORY_LABELS[activeScenario.category]}
            </span>
            <span className="nowrap-control rounded-full border border-hairline bg-surface px-2 py-0.5 text-xs font-mono font-medium text-ink-secondary">
              {activeScenario.level}
            </span>
            <span className="text-sm font-medium text-ink-secondary">{activeScenario.title}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-mono tabular-nums text-xs text-ink-secondary mr-1">
              {activeIndex + 1}/{filteredScenarios.length}
            </span>
            <button
              type="button"
              aria-label="Previous prompt"
              onClick={() => handleStepScenario(-1)}
              className="nowrap-control inline-flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-surface text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next prompt"
              onClick={() => handleStepScenario(1)}
              className="nowrap-control inline-flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-surface text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <blockquote className="font-serif text-xl sm:text-2xl lg:text-[27px] leading-[1.35] text-ink max-w-[65ch]">
          {activeScenario.promptText}
        </blockquote>

        {/* Read-aloud controls, hints toggle + scenario selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-hairline">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                tts.speakingId === "prompt-slow"
                  ? tts.cancel()
                  : handleSpeak("prompt-slow", activeScenario.promptText, 0.85)
              }
              className="nowrap-control inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted transition-colors active:scale-[0.98]"
            >
              {tts.speakingId === "prompt-slow" ? (
                <Square className="h-3 w-3 shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              {tts.speakingId === "prompt-slow" ? "Stop" : "Listen 0.85x"}
            </button>
            <button
              type="button"
              onClick={() =>
                tts.speakingId === "prompt-normal"
                  ? tts.cancel()
                  : handleSpeak("prompt-normal", activeScenario.promptText, 1.0)
              }
              className="nowrap-control inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted transition-colors active:scale-[0.98]"
            >
              {promptSpeaking && tts.speakingId === "prompt-normal" ? (
                <Square className="h-3 w-3 shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              {tts.speakingId === "prompt-normal" ? "Stop" : "Listen 1.0x"}
            </button>
            <button
              type="button"
              aria-expanded={showHints}
              onClick={() => setShowHints((prev) => !prev)}
              className="nowrap-control inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors"
            >
              {showHints ? (
                <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              {showHints ? "Hide hints" : "Target hints"}
            </button>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <label htmlFor="scenario-picker" className="text-xs text-ink-secondary sr-only">
              Jump to scenario
            </label>
            <select
              id="scenario-picker"
              value={activeScenario.id}
              onChange={(e) => {
                const picked = filteredScenarios.find((s) => s.id === e.target.value);
                if (picked) selectScenario(picked);
              }}
              className="w-full sm:w-auto max-w-full rounded-full border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink"
            >
              {filteredScenarios.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Optional target concept hints */}
        {showHints ? (
          <div className="rounded-xl border border-hairline bg-surface-muted/60 px-4 py-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-ink-secondary mr-1">Cover these points:</span>
            {activeScenario.targetConcepts.map((concept) => (
              <span
                key={concept.id}
                title={concept.tip}
                className="nowrap-control rounded-full border border-hairline-strong bg-surface px-2.5 py-0.5 text-xs font-medium text-ink"
              >
                {concept.label}
              </span>
            ))}
          </div>
        ) : null}

        {/* Microphone trigger + live telemetry */}
        <div className="studio-inset p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleToggleRecording}
              className={`nowrap-control inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium text-white transition-all active:scale-[0.98] ${
                mic.isRecording
                  ? "bg-terracotta hover:bg-terracotta-hover recording-pulse"
                  : "bg-sage hover:bg-sage-hover"
              }`}
            >
              {mic.isRecording ? (
                <>
                  <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Stop speaking
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Start speaking
                </>
              )}
            </button>
            <span className="text-xs text-ink-secondary hidden sm:inline">
              {mic.isRecording ? "Listening locally..." : "Target: 110 to 155 WPM"}
            </span>
          </div>

          <div className="flex items-center gap-5 font-mono tabular-nums text-sm">
            <div>
              <span className="block text-[11px] font-sans text-ink-secondary">Timer</span>
              <span className="font-medium text-ink">{formatTimer(liveDuration ?? 0)}</span>
            </div>
            <div>
              <span className="block text-[11px] font-sans text-ink-secondary">Words</span>
              <span className="font-medium text-ink">{wordCount}</span>
            </div>
            <div>
              <span className="block text-[11px] font-sans text-ink-secondary">Live WPM</span>
              <span className="font-medium text-ink">{liveWpm !== null ? liveWpm : "N/A"}</span>
            </div>
          </div>
        </div>

        {/* Browser compatibility or mic error notice */}
        {!mic.supported || mic.errorMessage ? (
          <div
            role="status"
            className="rounded-xl border border-hairline-strong bg-surface-muted px-4 py-2.5 text-xs text-ink-secondary"
          >
            {mic.errorMessage ??
              "Your browser does not support Web Speech API dictation. Type or paste your answer below, or load a sample response."}
          </div>
        ) : null}

        {/* Transcript textarea */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="spoken-transcript" className="text-sm font-medium text-ink">
              Your spoken transcript
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLoadSample}
                className="nowrap-control inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-ink hover:bg-surface-muted transition-colors active:scale-[0.98]"
              >
                <Sparkles className="h-3.5 w-3.5 text-sage shrink-0" aria-hidden="true" />
                Sample answer
              </button>
              {transcript ? (
                <button
                  type="button"
                  onClick={handleClear}
                  className="nowrap-control inline-flex items-center gap-1 rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors"
                >
                  <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                  Clear
                </button>
              ) : null}
            </div>
          </div>

          <textarea
            ref={textareaRef}
            id="spoken-transcript"
            rows={5}
            maxLength={MAX_TRANSCRIPT_CHARS}
            value={combinedText}
            onChange={(e) => {
              setInterimText("");
              setTranscript(e.target.value);
              // Clear stale recorded/sample duration so pasted/edited text never displays a fake WPM.
              if (recordedDuration !== null) {
                setRecordedDuration(null);
                mic.resetTimer();
              }
              if (analysis) setAnalysis(null);
              if (analyzeError) setAnalyzeError(null);
            }}
            placeholder="Tap Start speaking to dictate via Web Speech API, or type and paste your answer here..."
            className="w-full rounded-xl border border-hairline-strong bg-canvas px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-ink-secondary resize-y"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <p className="text-xs text-ink-secondary font-mono tabular-nums">
              {combinedText.length}/{MAX_TRANSCRIPT_CHARS} chars
            </p>

            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing}
              className="nowrap-control inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-canvas hover:opacity-90 disabled:opacity-60 transition-opacity active:scale-[0.98]"
            >
              {analyzing ? "Analyzing..." : "Analyze answer"}
            </button>
          </div>

          {analyzeError ? (
            <p role="alert" className="text-sm font-medium text-terracotta">
              {analyzeError}
            </p>
          ) : null}
        </div>
      </section>

      {/* Instant inline clarity report */}
      {analysis ? (
        <ClarityReport
          transcript={combinedText.trim()}
          analysis={analysis}
          previousScore={previousScoreMap[activeScenario.id] ?? null}
          isSavedToBank={savedRewriteText === analysis.rewriteText}
          isSaving={savingPhrase}
          speakingId={tts.speakingId}
          onSaveRewrite={handleSaveRewrite}
          onSpeak={handleSpeak}
          onStopSpeaking={tts.cancel}
          onTryAgain={handleTryAgain}
          onNextScenario={() => handleStepScenario(1)}
        />
      ) : null}
    </div>
  );
}
