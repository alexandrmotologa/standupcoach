"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Flame, Mic } from "lucide-react";
import { useStudio } from "./StudioProvider";

const NAV_ITEMS = [
  { href: "/", label: "Studio", icon: Mic },
  { href: "/phrases", label: "Phrases", icon: BookOpen },
  { href: "/progress", label: "Progress", icon: Flame },
];

export function NavBar() {
  const pathname = usePathname();
  const { dueCount, streak, storageMode } = useStudio();

  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/95 backdrop-blur-sm">
      <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        <Link
          href="/"
          aria-label="standupcoach home"
          className="nowrap-control flex items-center gap-2 text-ink hover:opacity-85 transition-opacity"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-sage text-white shrink-0">
            <Mic className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </span>
          <span className="hidden sm:inline font-serif text-lg font-medium tracking-tight">
            standupcoach
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-1 sm:gap-1.5 min-w-0">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`nowrap-control inline-flex items-center gap-1 sm:gap-1.5 rounded-full px-2.5 sm:px-3 py-1.5 text-[13px] sm:text-sm font-medium transition-colors ${
                  active
                    ? "bg-surface-muted text-ink border border-hairline-strong"
                    : "text-ink-secondary hover:text-ink hover:bg-surface-muted/60 border border-transparent"
                }`}
              >
                <Icon className="h-3.5 w-3.5 hidden sm:block shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{item.label}</span>
                {item.href === "/phrases" && dueCount > 0 ? (
                  <span className="nowrap-control font-mono tabular-nums inline-flex items-center justify-center rounded-full bg-sage-tint border border-sage-border px-1.5 text-[11px] font-medium text-sage">
                    {dueCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2 shrink-0">
          <span
            className="nowrap-control inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary tabular-nums"
            title={
              storageMode === "supabase"
                ? "Synced with Postgres workspace storage"
                : "Stored locally in this browser"
            }
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                storageMode === "supabase" ? "bg-teal" : "bg-ochre-accent"
              }`}
              aria-hidden="true"
            />
            {storageMode === "supabase" ? "Cloud Sync" : "Local Mode"}
          </span>
          <span className="nowrap-control inline-flex items-center gap-1 rounded-full border border-hairline bg-surface px-2.5 py-1 text-xs font-mono font-medium text-ink tabular-nums">
            <Flame className="h-3.5 w-3.5 text-terracotta" strokeWidth={1.75} aria-hidden="true" />
            {streak.currentStreak}d
          </span>
        </div>
      </div>
    </header>
  );
}
