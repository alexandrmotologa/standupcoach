"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

function subscribeNoop() {
  return () => {};
}

function getSpeechRecognitionSnapshot(): boolean {
  const win = window as WindowWithSpeech;
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

function getSpeechSynthesisSnapshot(): boolean {
  return "speechSynthesis" in window;
}

export interface StopRecordingResult {
  durationSeconds: number;
  finalTranscript: string;
}

export function useSpeechRecognition(options: {
  onTranscriptUpdate: (finalText: string, interimText: string) => void;
}) {
  const supported = useSyncExternalStore(
    subscribeNoop,
    getSpeechRecognitionSnapshot,
    () => true
  );
  const [isRecording, setIsRecording] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const baseElapsedRef = useRef<number>(0);
  const finalBufferRef = useRef<string>("");
  const interimBufferRef = useRef<string>("");
  const keepRecordingRef = useRef<boolean>(false);
  const onUpdateRef = useRef(options.onTranscriptUpdate);

  useEffect(() => {
    onUpdateRef.current = options.onTranscriptUpdate;
  }, [options.onTranscriptUpdate]);

  useEffect(() => {
    return () => {
      keepRecordingRef.current = false;
      if (timerRef.current) clearInterval(timerRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore teardown errors
        }
      }
    };
  }, []);

  const stop = useCallback((): StopRecordingResult => {
    keepRecordingRef.current = false;
    setIsRecording(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already-stopped recognition errors
      }
      recognitionRef.current = null;
    }

    const merged = [finalBufferRef.current, interimBufferRef.current]
      .filter(Boolean)
      .join(" ")
      .replace(/\s{2,}/g, " ")
      .trim();
    finalBufferRef.current = merged;
    interimBufferRef.current = "";

    let total = baseElapsedRef.current;
    if (startedAtRef.current !== null) {
      total = baseElapsedRef.current + Math.max(0, (Date.now() - startedAtRef.current) / 1000);
      startedAtRef.current = null;
    }
    const rounded = Number(total.toFixed(1));
    baseElapsedRef.current = rounded;
    setElapsedSeconds(rounded);

    return {
      durationSeconds: rounded,
      finalTranscript: merged,
    };
  }, []);

  const start = useCallback(
    (seedText: string, accumulatedSeconds = 0) => {
      const win = window as WindowWithSpeech;
      const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!Ctor) {
        setErrorMessage(
          "Web Speech API dictation is unavailable in this browser. Type your answer or load a sample response below."
        );
        return false;
      }

      setErrorMessage(null);
      finalBufferRef.current = seedText.trim();
      interimBufferRef.current = "";
      baseElapsedRef.current = Math.max(0, accumulatedSeconds);
      setElapsedSeconds(Number(baseElapsedRef.current.toFixed(1)));
      startedAtRef.current = Date.now();
      keepRecordingRef.current = true;
      setIsRecording(true);

      const recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = "";
        let finalizedDelta = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? "";
          if (result.isFinal) {
            finalizedDelta += `${text} `;
          } else {
            interim += text;
          }
        }
        if (finalizedDelta.trim()) {
          finalBufferRef.current = `${finalBufferRef.current} ${finalizedDelta.trim()}`.trim();
        }
        interimBufferRef.current = interim.trim();
        onUpdateRef.current(finalBufferRef.current, interimBufferRef.current);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setErrorMessage(
            "Microphone permission was denied. Allow access in your browser bar or practice with typed text and sample answers."
          );
          stop();
          return;
        }
        if (event.error === "no-speech") {
          return;
        }
        if (event.error === "audio-capture") {
          setErrorMessage(
            "No microphone was detected on this device. You can type or paste your spoken answer below."
          );
          stop();
          return;
        }
        setErrorMessage(`Speech recognition stopped (${event.error}). You can edit the text directly.`);
        stop();
      };

      recognition.onend = () => {
        if (keepRecordingRef.current && recognitionRef.current === recognition) {
          try {
            recognition.start();
          } catch {
            stop();
          }
        }
      };

      recognitionRef.current = recognition;

      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        if (startedAtRef.current !== null) {
          const total = baseElapsedRef.current + (Date.now() - startedAtRef.current) / 1000;
          setElapsedSeconds(Number(total.toFixed(1)));
        }
      }, 250);

      try {
        recognition.start();
        return true;
      } catch {
        setErrorMessage("Could not start microphone dictation. Please try again or type below.");
        stop();
        return false;
      }
    },
    [stop]
  );

  const resetTimer = useCallback(() => {
    baseElapsedRef.current = 0;
    startedAtRef.current = null;
    finalBufferRef.current = "";
    interimBufferRef.current = "";
    setElapsedSeconds(0);
    setErrorMessage(null);
  }, []);

  return {
    supported,
    isRecording,
    elapsedSeconds,
    errorMessage,
    start,
    stop,
    resetTimer,
    clearError: () => setErrorMessage(null),
  };
}

export function useSpeechSynthesis() {
  const supported = useSyncExternalStore(
    subscribeNoop,
    getSpeechSynthesisSnapshot,
    () => true
  );
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const cancel = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }, []);

  const speak = useCallback((id: string, text: string, rate: 0.85 | 1.0 = 1.0) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return false;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = rate;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
    return true;
  }, []);

  return { supported, speakingId, speak, cancel };
}
