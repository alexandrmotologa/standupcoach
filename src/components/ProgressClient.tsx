"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, ChevronUp, Download, RotateCcw } from "lucide-react";
import { useStudio } from "./StudioProvider";
import { exportAttemptsToCsv } from "@/lib/csv";
import { formatLocalDate } from "@/lib/sm2";
import { CATEGORY_LABELS } from "@/lib/types";

interface TrendPoint {
  label: string;
  dateLabel: string;
  value: number;
}

function MiniTrendChart({
  title,
  unit,
  color,
  points,
  minValue,
  maxValue,
}: {
  title: string;
  unit: string;
  color: string;
  points: TrendPoint[];
  minValue: number;
  maxValue: number;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (points.length < 2) {
    return (
      <figure className="studio-inset p-4 space-y-2">
        <figcaption className="text-sm font-medium text-ink">{title}</figcaption>
        <p className="text-xs text-ink-secondary py-6">
          Complete at least 2 drills to plot this trend.
        </p>
      </figure>
    );
  }

  const width = 320;
  const height = 104;
  const padX = 12;
  const padY = 14;
  const span = Math.max(1, maxValue - minValue);

  const coords = points.map((pt, i) => {
    const x = padX + (i / (points.length - 1)) * (width - padX * 2);
    const ratio = (pt.value - minValue) / span;
    const clamped = Math.max(0, Math.min(1, ratio));
    const y = height - padY - clamped * (height - padY * 2);
    return { x, y, ...pt };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const displayed = activeIdx !== null && coords[activeIdx] ? coords[activeIdx] : coords[coords.length - 1];

  return (
    <figure className="studio-inset p-4 space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <figcaption className="text-sm font-medium text-ink">{title}</figcaption>
        <span className="font-mono tabular-nums text-sm font-semibold text-ink">
          {displayed.value}
          {unit}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${title} across last ${points.length} drills`}
        className="w-full h-24 overflow-visible"
      >
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="#E7E3DC"
          strokeWidth="1"
        />
        <line
          x1={padX}
          y1={padY}
          x2={width - padX}
          y2={padY}
          stroke="#E7E3DC"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c, idx) => {
          const isSelected = activeIdx === idx;
          return (
            <circle
              key={`${c.label}-${idx}`}
              cx={c.x}
              cy={c.y}
              r={isSelected ? "5" : "3.6"}
              fill={color}
              stroke="#FFFFFF"
              strokeWidth={isSelected ? "1.5" : "0"}
              className="cursor-pointer outline-none"
              role="button"
              tabIndex={0}
              aria-label={`${title} ${c.dateLabel}: ${c.value}${unit}`}
              onClick={() => setActiveIdx(idx)}
              onFocus={() => setActiveIdx(idx)}
              onMouseEnter={() => setActiveIdx(idx)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setActiveIdx(idx);
                }
              }}
            />
          );
        })}
      </svg>
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-ink-secondary">
        <span className="whitespace-nowrap shrink-0">{points[0].dateLabel}</span>
        <span className="truncate min-w-0 text-center">{displayed.label}</span>
        <span className="whitespace-nowrap shrink-0">{points[points.length - 1].dateLabel}</span>
      </div>
    </figure>
  );
}

export function ProgressClient() {
  const { ready, storageMode, attempts, streak, resetWorkspaceData, pushToast } = useStudio();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(formatLocalDate());
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const today = formatLocalDate();

  const selectedDay = useMemo(
    () => streak.days.find((d) => d.activityDate === selectedDate) ?? streak.days[streak.days.length - 1],
    [selectedDate, streak.days]
  );

  const averages = useMemo(() => {
    if (attempts.length === 0) {
      return { score: 0, fillerRate: 0, avgSentence: 0 };
    }
    const totalScore = attempts.reduce((sum, a) => sum + a.overallScore, 0);
    const totalFiller = attempts.reduce((sum, a) => sum + a.fillerRate, 0);
    const totalWords = attempts.reduce((sum, a) => sum + a.avgSentenceWords, 0);
    return {
      score: Math.round(totalScore / attempts.length),
      fillerRate: Number((totalFiller / attempts.length).toFixed(1)),
      avgSentence: Number((totalWords / attempts.length).toFixed(1)),
    };
  }, [attempts]);

  const recentChronological = useMemo(
    () => [...attempts].slice(0, 14).reverse(),
    [attempts]
  );

  const scorePoints = recentChronological.map((a) => ({
    label: a.scenarioTitle,
    dateLabel: a.createdAt.slice(5, 10),
    value: a.overallScore,
  }));
  const fillerPoints = recentChronological.map((a) => ({
    label: a.scenarioTitle,
    dateLabel: a.createdAt.slice(5, 10),
    value: a.fillerRate,
  }));
  const sentencePoints = recentChronological.map((a) => ({
    label: a.scenarioTitle,
    dateLabel: a.createdAt.slice(5, 10),
    value: a.avgSentenceWords,
  }));

  const handleExportCsv = () => {
    const csv = exportAttemptsToCsv(attempts);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `standupcoach-history-${today}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    pushToast("Exported attempt history as CSV.", "success");
  };

  const handleExportJson = () => {
    const json = JSON.stringify({ exportedAt: new Date().toISOString(), attempts }, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `standupcoach-history-${today}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    pushToast("Exported attempt history as JSON.", "success");
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    await resetWorkspaceData();
    setResetting(false);
    setConfirmReset(false);
  };

  if (!ready) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-56 rounded-xl bg-surface-muted animate-pulse" />
        <div className="h-44 w-full rounded-2xl bg-surface-muted animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Progress and streak
          </h1>
          <p className="text-sm sm:text-[15px] text-ink-secondary max-w-xl">
            Track your 30-day speaking consistency, filler rate trend, and sentence length over time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={attempts.length === 0}
            className="nowrap-control inline-flex items-center gap-1.5 rounded-full border border-hairline-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-muted disabled:opacity-50"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={attempts.length === 0}
            className="nowrap-control inline-flex items-center gap-1.5 rounded-full border border-hairline-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-muted disabled:opacity-50"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            Export JSON
          </button>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="studio-card p-4">
          <p className="text-xs text-ink-secondary">Current streak</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-terracotta mt-0.5">
            {streak.currentStreak}d
          </p>
        </div>
        <div className="studio-card p-4">
          <p className="text-xs text-ink-secondary">Longest streak</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-ink mt-0.5">
            {streak.longestStreak}d
          </p>
        </div>
        <div className="studio-card p-4">
          <p className="text-xs text-ink-secondary">Total drills</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-ink mt-0.5">
            {attempts.length}
          </p>
        </div>
        <div className="studio-card p-4">
          <p className="text-xs text-ink-secondary">Average clarity</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-sage mt-0.5">
            {attempts.length > 0 ? `${averages.score}/100` : "N/A"}
          </p>
        </div>
      </div>

      {/* 30-day streak grid (tap/focus accessible on mobile and keyboard) */}
      <section aria-label="30-day consistency calendar" className="studio-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-medium text-ink">Last 30 days</h2>
            <p className="text-xs text-ink-secondary">
              {streak.activeDaysLast30} active days | {streak.completedDaysLast30} full 3-step days
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-ink-secondary">
            <span>Less</span>
            <span className="h-3 w-3 rounded bg-surface-muted border border-hairline" aria-hidden="true" />
            <span className="h-3 w-3 rounded bg-[#D7E8E1] border border-sage-border" aria-hidden="true" />
            <span className="h-3 w-3 rounded bg-[#7EB29F] border border-sage" aria-hidden="true" />
            <span className="h-3 w-3 rounded bg-sage" aria-hidden="true" />
            <span>3/3</span>
          </div>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-[repeat(15,minmax(0,1fr))] gap-1.5">
          {streak.days.map((day) => {
            const bgClass =
              day.completedCount === 0
                ? "bg-surface-muted border-hairline"
                : day.completedCount === 1
                  ? "bg-[#D7E8E1] border-sage-border"
                  : day.completedCount === 2
                    ? "bg-[#7EB29F] border-sage"
                    : "bg-sage border-sage";
            const dayNum = day.activityDate.slice(-2);
            const textClass = day.completedCount >= 2 ? "text-white" : "text-ink-secondary";
            const isSelected = selectedDay?.activityDate === day.activityDate;
            const detail = `${day.activityDate}: ${day.completedCount} of 3 steps`;

            return (
              <button
                key={day.activityDate}
                type="button"
                aria-pressed={isSelected}
                aria-label={detail}
                onClick={() => setSelectedDate(day.activityDate)}
                className={`h-9 rounded-lg border flex items-center justify-center font-mono tabular-nums text-[11px] font-medium transition-shadow ${bgClass} ${textClass} ${
                  isSelected
                    ? "ring-2 ring-ink ring-offset-1 ring-offset-surface"
                    : day.isToday
                      ? "ring-1 ring-sage ring-offset-1 ring-offset-surface"
                      : ""
                }`}
              >
                {dayNum}
              </button>
            );
          })}
        </div>

        {selectedDay ? (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-ink-secondary">
            <span className="font-mono tabular-nums font-medium text-ink mr-1">
              {selectedDay.isToday ? "Today" : selectedDay.activityDate}:
            </span>
            {[
              { label: "Shadow audio", done: selectedDay.shadowDone },
              { label: "Spoken drill", done: selectedDay.voiceDone },
              { label: "Phrase review", done: selectedDay.phrasesDone },
            ].map((step) => (
              <span
                key={step.label}
                className={`nowrap-control inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${
                  step.done
                    ? "bg-sage-tint border-sage-border text-sage"
                    : "bg-surface border-hairline text-ink-secondary"
                }`}
              >
                {step.done ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                {step.label}
              </span>
            ))}
          </div>
        ) : null}
      </section>

      {/* Trend charts */}
      <section aria-label="Clarity trend charts" className="studio-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-xl font-medium text-ink">Clarity trends</h2>
          <p className="text-xs text-ink-secondary font-mono tabular-nums">
            Avg fillers {averages.fillerRate}% | Avg sentence {averages.avgSentence}w
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <MiniTrendChart
            title="Overall clarity"
            unit="/100"
            color="#2F6F5E"
            points={scorePoints}
            minValue={0}
            maxValue={100}
          />
          <MiniTrendChart
            title="Filler rate"
            unit="%"
            color="#D97706"
            points={fillerPoints}
            minValue={0}
            maxValue={Math.max(10, ...fillerPoints.map((p) => p.value))}
          />
          <MiniTrendChart
            title="Sentence length"
            unit="w"
            color="#0F766E"
            points={sentencePoints}
            minValue={5}
            maxValue={Math.max(26, ...sentencePoints.map((p) => p.value))}
          />
        </div>
      </section>

      {/* Recent history */}
      <section aria-label="Recent drills" className="studio-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-xl font-medium text-ink">Recent attempts</h2>
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={resetting}
                onClick={handleConfirmReset}
                className="nowrap-control rounded-full bg-terracotta px-3 py-1 text-xs font-medium text-white disabled:opacity-60"
              >
                {resetting ? "Resetting..." : "Confirm reset"}
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => setConfirmReset(false)}
                className="nowrap-control rounded-full border border-hairline px-3 py-1 text-xs font-medium text-ink-secondary"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="nowrap-control inline-flex items-center gap-1 rounded-full border border-hairline px-3 py-1 text-xs font-medium text-ink-secondary hover:text-terracotta hover:border-terracotta-border"
            >
              <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
              {storageMode === "supabase" ? "Reset workspace" : "Reset local data"}
            </button>
          )}
        </div>

        {attempts.length === 0 ? (
          <div className="studio-inset p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-ink-secondary">
              No drills recorded yet. Analyze one answer in the Studio to start tracking trends.
            </p>
            <Link
              href="/"
              className="nowrap-control inline-flex items-center justify-center gap-1.5 rounded-full bg-sage px-4 py-2 text-sm font-medium text-white hover:bg-sage-hover"
            >
              Open Studio
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-hairline">
            {attempts.slice(0, 25).map((attempt) => {
              const open = expandedId === attempt.id;
              return (
                <li key={attempt.id} className="py-3.5 space-y-2">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setExpandedId(open ? null : attempt.id)}
                    className="w-full flex items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-ink truncate">{attempt.scenarioTitle}</p>
                      <p className="text-xs text-ink-secondary flex flex-wrap items-center gap-2">
                        <span>{CATEGORY_LABELS[attempt.category]}</span>
                        <span className="font-mono tabular-nums">
                          {attempt.createdAt.slice(0, 10)}
                        </span>
                        <span className="font-mono tabular-nums">
                          Fillers {attempt.fillerRate}%
                        </span>
                        <span className="font-mono tabular-nums">
                          {attempt.avgSentenceWords}w/sent
                        </span>
                        {attempt.wpm !== null ? (
                          <span className="font-mono tabular-nums">{attempt.wpm} WPM</span>
                        ) : null}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono tabular-nums text-base font-semibold text-sage">
                        {attempt.overallScore}
                      </span>
                      {open ? (
                        <ChevronUp className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                      )}
                    </div>
                  </button>

                  {open ? (
                    <div className="studio-inset p-4 space-y-2 text-sm">
                      <p className="text-xs font-medium text-ink-secondary">Transcript</p>
                      <p className="text-ink leading-relaxed">{attempt.transcript}</p>
                      <p className="text-xs font-medium text-ink-secondary pt-2">
                        Suggested rewrite ({attempt.rewriteEngine})
                      </p>
                      <p className="font-serif text-[15px] text-ink leading-relaxed">
                        {attempt.rewriteText}
                      </p>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
