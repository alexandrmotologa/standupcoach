<p align="center">
  <img src="docs/images/logo.png?raw=true" alt="standupcoach Logo" width="130" style="border-radius: 24px;" />
</p>

<h1 align="center">standupcoach</h1>

<p align="center">
  <a href="https://standupcoach.vercel.app"><img src="https://img.shields.io/badge/Live_App-standupcoach.vercel.app-2F6F5E?style=flat-square" alt="Live App" /></a>
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Next.js-16_%2B_React_19-1F1C18?style=flat-square" alt="Next.js 16 and React 19" />
  <img src="https://img.shields.io/badge/Supabase-Postgres_RLS-0F766E?style=flat-square" alt="Supabase Postgres RLS" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-2F6F5E?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  Spoken English practice coach for daily standups, HR calls, and CTO technical interviews. Uses browser Web Speech API transcription with no audio upload, deterministic clarity scoring, Markdown Phrase Bank import and export, SM-2 spaced repetition, and daily habit streak tracking.
</p>

<p align="center">
  <img src="docs/images/standupcoach_demo.gif" alt="standupcoach end-to-end speaking drill, clarity report, SM-2 Phrase Bank, and progress demo" width="900" />
</p>

## Live deployment

- **Production app:** https://standupcoach.vercel.app
- **Routes:** `/` (Speaking studio), `/phrases` (SM-2 Phrase Bank and `.md` sync), `/progress` (30-day streak and clarity trends)

## Screenshots

| Speaking studio | Clarity report |
| --- | --- |
| ![Speaking studio](docs/images/standupcoach_studio.png) | ![Clarity report](docs/images/standupcoach_report.png) |

| SM-2 Phrase Bank | Progress and 30-day streak |
| --- | --- |
| ![Phrase Bank](docs/images/standupcoach_phrases.png) | ![Progress and streak](docs/images/standupcoach_progress.png) |

<p align="center">
  <img src="docs/images/standupcoach_mobile.png" alt="standupcoach mobile layout at 375x812" width="320" />
</p>

## What it does

- **Speaking drill studio (`/`)**: 22 realistic prompts across four categories (Standup, HR Call, CTO RAG & SQL, and Small Talk). Listen to any prompt at `0.85x` or `1.0x` using Web Speech Synthesis, dictate with the browser Web Speech API (zero raw audio uploaded), toggle optional target concept hints, or test immediately with editable text and realistic sample answers.
- **Deterministic clarity rubric (`0..100`)**: Scores every answer locally and recomputes metrics server-side when persisting attempts:
  - Sentence simplicity (`25 pts`): ideal average of 9 to 17 words per sentence; flags sentences over 20 words.
  - Filler and hedge control (`25 pts`): detects multi-word and single-word fillers (`uh`, `um`, `erm`, `like`, `actually`, `basically`, `you know`, `sort of`, `kind of`, `maybe like`, `i mean`) with inline highlighting and per-filler counts.
  - Speaking pace (`20 pts`): measures WPM when timer duration is at least 5 seconds (ideal 110 to 155 WPM). Editing the text manually clears stale duration so pasted text never receives a fake WPM.
  - Target concept coverage (`30 pts`): matches required terms and aliases per scenario and lists concrete tips for missed concepts.
- **Retry delta and concise B1/B2 rewrite**: Re-attempt the same prompt with `Try again` to compare before and after scores and filler rates. Rewrites preserve up to 6 concise sentences and run via an optional Zod-validated OpenAI-compatible endpoint with automatic rule-based fallback when no API key is configured or rate limits are reached.
- **SM-2 Phrase Bank (`/phrases`)**: Save any rewrite or custom sentence, edit wording and tags inline without losing review history, review due cards (`Stuck 1d`, `Okay 1d`, `Automatic 4d` on first review), listen aloud at `0.85x` or `1.0x`, and import or export plain-text `.md` bullet phrase banks (max 200 KB, 300 phrases, deduplicated case-insensitively, plus a built-in sample Markdown loader).
- **Progress and 30-day streak (`/progress`)**: Tracks the daily 3-step routine (`Shadow`, `Speak`, `Phrases`) using the user's local calendar date, plots interactive SVG trends for clarity score, filler rate, and sentence length, lets you inspect any day on touch or keyboard, and exports attempt history as CSV or JSON.

## Ecosystem positioning (0% overlap)

`standupcoach` is a human spoken-English rehearsal studio. It does not overlap with adjacent public repositories in this portfolio:

| Repository | Responsibility | Boundary vs `standupcoach` |
| --- | --- | --- |
| [convosim](https://github.com/alexandrmotologa/convosim) | Multi-turn adversarial simulator and policy state-machine evaluator for AI chatbots with JUnit XML CI gates | Tests software chatbots against adversarial personas; does not coach human spoken English |
| [voicelens](https://github.com/alexandrmotologa/voicelens) | Real-time voice AI latency profiler and barge-in test harness for OpenAI Realtime, AWS Nova Sonic, and WebRTC audio streams | Benchmarks voice-agent infrastructure latency; not a speaking practice app |
| [voiceprobe](https://github.com/alexandrmotologa/voiceprobe) | Real-time deepfake voice and synthetic audio fraud detector for telephony and voice AI streams | Detects synthetic audio fraud; not an interview drill studio |
| [voiceforge](https://github.com/alexandrmotologa/voiceforge) | WebRTC voice agent server with Silero VAD barge-in and streaming STT/LLM/TTS pipelines | Runs autonomous voice agent servers; does not score human clarity or run SM-2 reviews |
| [voxlocal](https://github.com/alexandrmotologa/voxlocal) | Offline ambient audio capture, Whisper transcription, and local LLM note synthesis | Records and summarizes meetings offline; not a structured standup or interview practice tool |
| [stealth-voice-copilot](https://github.com/alexandrmotologa/stealth-voice-copilot) | Discreet Android voice teleprompter and interview copilot with web mirror streaming and acoustic de-bleeding | Live Android call assistant; `standupcoach` is a browser rehearsal studio used before calls |
| [hirescore](https://github.com/alexandrmotologa/hirescore) | Evidence-cited multi-CV screening, weighted rubric scoring, blind review, and interview scheduling | Recruiter-side candidate screening tool; `standupcoach` is for engineers practicing answers |
| [hr-autopilot](https://github.com/alexandrmotologa/hr-autopilot) | Human-in-the-loop HR operations cockpit for onboarding, leave overlap analysis, and offboarding | Internal HR workflow automation; not spoken English training |
| [offerbench](https://github.com/alexandrmotologa/offerbench) | Compensation band governance, internal pay compression detection, and gross-to-net offer simulator | Compensation modeling; not interview communication practice |
| `standupcoach` | Browser spoken-English rehearsal studio with Web Speech API, deterministic clarity rubric, `.md` Phrase Bank, and SM-2 repetition | Dedicated speaking practice and phrase retention |

## Privacy and security

- Raw microphone audio is never recorded or uploaded to any server. Speech recognition runs through the browser's built-in Web Speech API.
- `POST /api/attempts` recomputes scores server-side from `transcript`, `durationSeconds`, and the scenario definition rather than trusting client totals.
- Response headers set `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and `Permissions-Policy: microphone=(self)`.
- Scoring is a transparent deterministic heuristic for coaching clarity. It is not an official CEFR exam score or language certificate.
- The interface stays in English by design for speaking immersion.

## Tech stack

- Next.js 16 (App Router) and React 19
- TypeScript 5.8
- Tailwind CSS 4
- Zod schema validation
- Vitest unit and API tests (26 tests)
- Optional Supabase Postgres with RLS (`standupcoach_*` tables) and automatic browser `localStorage` fallback

## Local setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

All environment variables in `.env.example` are optional. With an empty `.env.local`, the app runs in local storage mode using the deterministic clarity scorer and rule-based rewriter.

To enable Supabase persistence, apply [docs/supabase_schema.sql](docs/supabase_schema.sql) to your Postgres database, register the SHA-256 hex digest of `STANDUPCOACH_SERVER_DB_SECRET` inside `standupcoach_internal.app_config`, and populate `SUPABASE_URL`, `SUPABASE_API_KEY`, and `STANDUPCOACH_SERVER_DB_SECRET`.

## Verification commands

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## Documentation

- [MASTER_PLAN.md](MASTER_PLAN.md): product scope, scoring rubric, edge cases, and roadmap
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): data flow, security boundaries, and SM-2 rules
- [docs/supabase_schema.sql](docs/supabase_schema.sql): idempotent Postgres schema with RLS and rate-limit RPC

## License

MIT. See [LICENSE](LICENSE).
