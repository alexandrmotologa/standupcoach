# Architecture

`standupcoach` is a single-runtime Next.js (App Router) and TypeScript application that runs locally, on Vercel, or in a browser with no external media pipeline.

## Data flow

1. The browser displays one speaking scenario from `src/lib/scenarios.ts` (22 prompts across Standup, HR Call, CTO RAG & SQL, and Small Talk).
2. Optional audio playback uses `window.speechSynthesis` at `0.85x` or `1.0x` so the speaker can practice shadowing.
3. Voice input uses the browser `SpeechRecognition` (Web Speech API) to transcribe speech client side. Raw microphone audio is never recorded, buffered to disk, or uploaded.
4. Browsers without Web Speech API support (or with denied microphone permission) use the fallback textarea and clickable sample spoken answers.
5. `POST /api/analyze` validates the payload with Zod and runs `src/lib/scorer.ts` to compute:
   - Sentence simplicity (25 points, ideal 9 to 17 words per sentence)
   - Filler and hedge control (25 points, word-boundary multi-word and single-word scan)
   - Speaking pace (20 points when duration is at least 5 seconds; redistributed otherwise)
   - Target concept coverage (30 points with alias matching)
6. Optional B1/B2 rewriting runs in `src/lib/ai_rewrite.ts`. If `AI_API_KEY` is missing, rate limited (10 requests per 2 minutes per salted IP hash), times out, or fails Zod validation, the deterministic rule-based rewriter runs instead.
7. Attempts, SM-2 phrases, and daily 3-step routine completions persist to Supabase Postgres when configured, and mirror to browser `localStorage` so the app remains usable without login or backend configuration.

## Security and privacy boundaries

- Transcript length is capped at 3,000 characters; Markdown imports are capped at 200 KB and 300 phrases.
- Markdown phrase banks are parsed as plain text lines and rendered strictly as React text nodes with zero HTML injection or `dangerouslySetInnerHTML`.
- All Supabase tables enforce Row-Level Security gated by a SHA-256 hashed server header (`x-standupcoach-server-secret`) stored in the unexposed `standupcoach_internal` schema. No `service_role` key is required.
- Anonymous workspace IDs stored in browser `localStorage` isolate practice data per browser without requiring login. This is workspace isolation for self-practice rather than full multi-user account authentication.
- `POST /api/attempts` recomputes clarity scores server-side from `transcript`, `durationSeconds`, and the scenario definition instead of trusting client-submitted totals.
- Response headers set `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and `Permissions-Policy: microphone=(self)`.
- CSV export neutralizes spreadsheet formula prefixes (`=`, `+`, `-`, `@`, tab, carriage return).
- All scoring metrics are labeled as deterministic clarity heuristics rather than official CEFR certification scores.

## SM-2 scheduling

Each saved phrase stores `{ easeFactor, intervalDays, repetitions, nextReviewDate }`:

- `Stuck` (quality 1): resets `repetitions` to 0, sets `intervalDays` to 1, lowers `easeFactor` (floor 1.30).
- `Okay` (quality 3): schedules 1 day, then 3 days, then `round(intervalDays * easeFactor)`.
- `Automatic` (quality 5): schedules 4 days on the first review, then 6 days, then `round(intervalDays * easeFactor * 1.15)`.

All `nextReviewDate` and daily streak dates use the user's local `YYYY-MM-DD` calendar date on the client.

## Storage tables

- `public.standupcoach_scenarios`: seeded speaking prompts and target concepts
- `public.standupcoach_attempts`: scored speaking attempts isolated by `workspace_id`
- `public.standupcoach_phrases`: SM-2 phrase bank rows isolated by `workspace_id`
- `public.standupcoach_daily_steps`: daily `shadow`, `voice`, and `phrases` checklist state
- `public.standupcoach_rate_limits`: sliding-window limiter for optional AI rewrites
