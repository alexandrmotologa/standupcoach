# `standupcoach`: Architecture, Engineering and Vercel Deployment Master Plan

> Spoken English, Daily Standup, and Technical Interview Practice Coach designed for non-native software and AI engineers using browser Web Speech dictation, deterministic fluency/clarity diagnostics, spaced-repetition Markdown Phrase Banks, and realistic HR/CTO roleplay prompts.
> Target Positioning: Applied AI Product Engineering, EdTech / Speech UX, Full-Stack Next.js + TypeScript + Supabase.
> Ecosystem Synergy: Practical dual-purpose tool combining **spoken engineering clarity coaching** with **real RAG/SQL/LangGraph interview drills**, with `0%` overlap against adversarial bot policy simulators or acoustic voice QA profilers.

---

## 1. Executive Summary and Strategic Positioning

### 1.1 Real-World User Problem
Many technically strong engineers in Europe and Latin America pass written specs, coding tests, and architecture reviews, yet lose remote roles on **live spoken English calls** because:
1. **Passive Reading ≠ Spoken Reflex:** Traditional grammar apps drill isolated vocabulary rather than speaking short, clear 10 to 16 word engineering sentences under real standup/interview pressure.
2. **No Feedback on Clarity & Filler Density:** Speakers rarely notice excessive fillers (`"uh"`, `"um"`, `"like"`, `"actually"`, `"basically"`), overly long run-on sentences (`> 20` words), or missing key technical anchor terms when explaining their architecture.
3. **Phrases Get Forgotten After One Call:** Corrections from ad-hoc chat sessions disappear instead of cycling back into spaced-repetition mock prompts.

### 1.2 Ecosystem Positioning Across Related Public Repositories (`0% Overlap`)

Verified against the existing workspace and public GitHub repositories so `standupcoach` stays strictly isolated as a human spoken-English rehearsal studio:

| Companion Project | Primary Responsibility | Clear Boundary vs `standupcoach` |
| --- | --- | --- |
| [convosim](https://github.com/alexandrmotologa/convosim) | Automated adversarial multi-turn simulator testing AI chatbot policy FSMs with JUnit XML CI gates | Evaluates software chatbots against adversarial personas; does not coach human spoken English or track personal phrase banks |
| [voicelens](https://github.com/alexandrmotologa/voicelens) | Real-time voice AI latency profiler and barge-in test harness for OpenAI Realtime, AWS Nova Sonic, and WebRTC audio streams | Profiles voice-agent infrastructure latency; not a human speaking or phrase-bank practice app |
| [voiceprobe](https://github.com/alexandrmotologa/voiceprobe) | Real-time deepfake voice and synthetic audio fraud detector for telephony and voice AI streams | Detects synthetic speech fraud; not an interview drill studio |
| [voiceforge](https://github.com/alexandrmotologa/voiceforge) | Open-source WebRTC voice agent server with Silero VAD barge-in and streaming STT/LLM/TTS pipelines | Runs autonomous voice agent servers; does not score human clarity or run SM-2 reviews |
| [voxlocal](https://github.com/alexandrmotologa/voxlocal) | Offline ambient audio intelligence, dual-stream meeting capture, Whisper transcription, and local LLM note synthesis | Captures and summarizes live meetings offline; not a structured standup or interview practice tool |
| [stealth-voice-copilot](https://github.com/alexandrmotologa/stealth-voice-copilot) | Discreet Android voice teleprompter and interview copilot with web mirror streaming and acoustic de-bleeding | Live Android call assistant; `standupcoach` is a browser rehearsal studio used before calls |
| [hirescore](https://github.com/alexandrmotologa/hirescore) | Evidence-cited multi-CV screening, weighted rubric scoring, blind review, and interview scheduling | Recruiter-side candidate screening; `standupcoach` is for engineers practicing spoken answers |
| [hr-autopilot](https://github.com/alexandrmotologa/hr-autopilot) | Human-in-the-loop HR operations cockpit for onboarding, leave overlap analysis, and offboarding | Internal HR workflow automation; not spoken English training |
| [offerbench](https://github.com/alexandrmotologa/offerbench) | Compensation band governance, internal pay compression detection, and gross-to-net offer simulator | Compensation modeling; not interview communication practice |
| `standupcoach` (this project) | Interactive spoken-English and technical interview drill app with browser Web Speech API, pasted-transcript fallback, deterministic filler/pace/clarity rubric, technical concept coverage checker, Markdown Phrase Bank import/export, SM-2 spaced repetition, and optional AI phrasing rewrites | Dedicated human spoken-English coaching studio |

### 1.3 Portfolio and GitHub Positioning
- **GitHub Metadata Coupling (12 Topics across 4 Dimensions):**
  - *Primary Domain*: `english-practice`, `interview-prep`, `speech-to-text`, `edtech`
  - *Protocols / Formats*: `web-speech-api`, `markdown`, `spaced-repetition`, `json-schema`
  - *Engineering Patterns*: `deterministic-scoring`, `sm2-algorithm`, `human-coaching`, `offline-fallback`
  - *Stack / Category*: `typescript`, `nextjs`, `supabase`
- **90-Second Demo Hook:** Pick a scenario (`Daily Standup`, `HR Intro`, or `CTO Technical Deep Dive: Hybrid RAG + pgvector`), tap **Start Speaking** (or click a sample spoken transcript to test without a microphone), watch the live timer + transcript appear, click **Analyze Answer**, and immediately see **Words Per Minute (WPM)**, **Filler Word Highlights**, **Long-Sentence Flags**, **Key Concept Coverage**, a **Cleaner B1/B2 Rewrite**, and **+1 Save to Phrase Bank** scheduled via SM-2 spaced repetition.

---

## 2. System Architecture

```text
+-----------------------------------------------------------------------+
|          Next.js Warm Editorial Coaching Studio (src/app/)            |
|  Scenario Picker + Live Mic / Timer + Inline Highlights + Phrase Bank |
+-----------------------------------------------------------------------+
                                   |
        Browser Web Speech API + Local Audio Timer (zero mic upload!)
                                   |
                                   v
+-----------------------------------------------------------------------+
|         Next.js API Route Handlers (src/app/api/*, TypeScript)        |
|                                                                       |
|  +-----------------------------+     +-----------------------------+  |
|  | Deterministic Speech Scorer |     | Optional AI Rewrite Layer   |  |
|  | - WPM & pause/duration math |     | - Concise B1/B2 2-sentence  |  |
|  | - Filler & hedge counter    |     |   natural IT rewrite        |  |
|  | - Avg sentence length check |     | - Zod-validated + rate-lim. |  |
|  | - Target keyword coverage   |     | - Deterministic fallback    |  |
|  +--------------+--------------+     +--------------+--------------+  |
|                 |                                   |                 |
|                 +-----------------+-----------------+                 |
|                                   v                                   |
|  +-----------------------------------------------------------------+  |
|  |        SM-2 Spaced Repetition & Markdown Phrase Bank Sync       |  |
|  |  - Import/export standard .md bullet phrase banks cleanly       |  |
|  |  - Daily 3-step streak tracking (Shadow / Voice / Phrases)      |  |
|  +-----------------------------------------------------------------+  |
+-----------------------------------------------------------------------+
                                   |
                                   v
+-----------------------------------------------------------------------+
|   Supabase Postgres (standupcoach_* w/ RLS workspace isolation)       |
|   + localStorage offline fallback for instant zero-login usage        |
+-----------------------------------------------------------------------+
```

---

## 3. Scoring Formulas, Spaced Repetition & Privacy Specifications

### 3.1 Deterministic Spoken-Clarity Rubric (`0..100`)
Calculated transparently in TypeScript on every answer without requiring any external LLM key:
1. **Sentence Simplicity (`25 pts`):**
   - Ideal B1/B2 engineering clarity: average `9..17` words per sentence.
   - Deducts points linearly when average sentence length exceeds `20` words (flags run-on sentences for splitting).
2. **Filler & Hedge Control (`25 pts`):**
   - Counts case-insensitive word-boundary occurrences of: `uh`, `um`, `erm`, `like`, `actually`, `basically`, `you know`, `sort of`, `kind of`, `maybe like`.
   - `filler_rate = (filler_count / max(1, word_count)) * 100`.
   - Full score at `<= 2.0%`; linear penalty down to `0` at `>= 10.0%`.
3. **Speaking Pace (`20 pts`):**
   - Measured only when live timer `duration_seconds >= 5` (otherwise marked neutral `N/A` and redistributed cleanly to avoid unfair zeros on pasted text).
   - Ideal clear international standup pace: `110..155 WPM`.
4. **Target Concept Coverage (`30 pts`):**
   - Matches normalized required + synonym concepts defined per scenario (e.g., for *Hybrid Search*: `["pgvector", "full-text", "bm25", "tsvector", "rrf", "exact"]`).
   - Returns exact matched vs missed concepts with suggested one-line phrase for each missed item.

### 3.2 SM-2 Spaced Repetition Scheduler (Phrase Bank)
Each saved complete sentence stores `{ease_factor, interval_days, repetitions, next_review_date}`:
- Rating **`Stuck` (`q = 1`):** resets `repetitions = 0`, `interval_days = 1`, reduces `ease_factor`.
- Rating **`Okay` (`q = 3`):** advances `1d -> 3d -> round(interval * ease_factor)`.
- Rating **`Automatic` (`q = 5`):** advances faster (`4d -> 6d -> round(interval * ease_factor * 1.15)`), clearly differentiating mastered phrases from `Okay` (`1d`) and `Stuck` (`1d`) on the first review.

### 3.3 Privacy-First Audio Handling
- Uses the browser's built-in **Web Speech API** (`SpeechRecognition`) exclusively for live text transcription; **raw microphone audio is never recorded or uploaded to any server**.
- Includes clean fallback textarea + **browser compatibility notice** (for browsers lacking Web Speech API) + **clickable realistic sample responses** so evaluators on any device can test full scoring immediately.
- Personal phrase-bank import/export works with plain standard Markdown (`.md`) files client-side without touching any private local disk paths.

### 3.4 Storage Schema (`standupcoach_*`)
- `standupcoach_scenarios` (`id`, `category`, `level`, `title`, `prompt_text`, `target_concepts jsonb`, `model_answer`, `follow_up_question`) seeded with 20+ realistic IT/AI scenarios (`Standup`, `HR Intro`, `AI-Assisted Coding Transparency`, `RAG & pgvector`, `SQL vs Vector`, `n8n & Security`, `Casual Small Talk`).
- `standupcoach_attempts` (`id`, `workspace_id`, `scenario_id`, `transcript`, `duration_seconds`, `wpm`, `filler_count`, `avg_sentence_words`, `coverage_pct`, `overall_score`, `missed_concepts jsonb`, `rewrite_text`, `created_at`)
- `standupcoach_phrases` (`id`, `workspace_id`, `phrase_text`, `context_tag`, `source_scenario_id`, `ease_factor`, `interval_days`, `repetitions`, `next_review_date`, `last_reviewed_at`)
- `standupcoach_rate_limits` + RPC `standupcoach_consume_rate_limit` protecting optional LLM rewrites (`10` / 2 min per salted IP hash, falling back cleanly to deterministic rule-based split-and-tighten rewrite when absent or exhausted).

### 3.5 Edge Cases & Security Guardrails
1. **Empty / Very Short Transcript:** `< 5` words returns clear validation hint (`422` on API) instead of NaN or fake high score.
2. **Input Bounds & XSS Safety:** Transcript capped at `3,000` chars; Markdown import capped at `200 KB` / `300` phrases, parsed as plain text lines only (no HTML rendering or `dangerouslySetInnerHTML`).
3. **Browser Mic Permission Denied / Unsupported Browser:** Graceful fallback banner allowing instant typed/dictated practice with zero crashed UI.
4. **Word Tokenization & Sentence Splitting:** Preserves contractions, hyphenated technical terms (`full-text`, `cross-encoder`, `rate-limit`), and acronyms while avoiding false splits on abbreviations (`e.g.`, `i.e.`, `vs.`) and decimals (`1.5x`, `99.9%`).
5. **Multi-Word Filler Precedence:** Matches multi-word fillers (`you know`, `sort of`, `kind of`, `maybe like`, `i mean`) before single-word fillers so overlapping spans are never double-counted.
6. **Pace Redistribution on Pasted Text:** When `duration_seconds < 5`, speaking pace is marked `N/A` and the 20 pace points redistribute proportionally across simplicity (25), fillers (25), and concept coverage (30).
7. **SM-2 Bounds & Deduplication:** Clamps `ease_factor >= 1.30`, stores review dates in `YYYY-MM-DD`, deduplicates imported Markdown phrases case-insensitively, and handles overdue queues accurately.
8. **CSV Formula Injection Defense:** Prefixes exported CSV cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote.
9. **Security Headers & Rate Limiting:** Configures `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, and `Permissions-Policy: microphone=(self)`. Optional AI rewrites enforce 10 requests per 2 minutes per salted IP hash with automatic deterministic fallback.
10. **No Fake Perfection Claims:** Clearly labels the rubric as deterministic clarity heuristics (not an official CEFR exam certificate).

---

## 4. Core Workflows and UI Routes

1. **`/` (Active Speaking Drill Studio):**
   - Scenario category pills (`Standup` | `HR Call` | `CTO RAG & SQL` | `Small Talk`) + single focused question card (`Read Aloud` via Web Speech Synthesis optional at `0.85x / 1.0x` so users train listening too!).
   - Clean microphone button (`Start Speaking` / `Stop` with live WPM timer) + transcript box + **Sample Answer** button for instant testing.
   - Instant **Clarity Report** highlighting filler words inline, flagging long sentences, showing missed technical concepts, offering a concise `2-sentence` B1/B2 rewrite, and one-click **`Save to Phrase Bank`**.
2. **`/phrases` (SM-2 Phrase Bank & Markdown Import/Export):**
   - Due-today review queue with `Listen (0.85x / 1.0x)`, `Stuck / Okay / Automatic` SM-2 buttons, custom phrase entry, and **Import / Export `.md`** for seamless sync with any personal Markdown vault.
3. **`/progress` (30-Day Habit Streak & Clarity Trend):**
   - Daily streak calendar (`>= 1` drill/day), weekly trend charts for **Filler Rate %**, **Avg Sentence Length**, and **Overall Clarity Score**, plus CSV/JSON history export.

---

## 5. UX, Visual Design Identity and Technical Stack

### 5.1 Distinct Visual Identity (Calm Warm Studio Editorial)
- **Genre & Palette:** *Focused Language Studio Light Theme* on Soft Linen (`#FDFCFA`), Elevated Cream Card (`#FFFFFF`), Subtle Hairline (`#E7E3DC`), Warm Espresso Ink (`#1F1C18`), Secondary Taupe (`#645E55`), Calm Sage Primary (`#2F6F5E` for recording-ready / progress), Focus Terracotta (`#C2410C` for active mic recording), Filler Highlight Ochre (`#D97706`), Concept Match Teal (`#0F766E`).
- **Typography:** `Fraunces` (or `Lora`) for interview question prompts and model B1/B2 phrases (high readability when reading aloud), `Inter` for controls and coaching cards, `JetBrains Mono` (`tabular-nums`) for timer, WPM, filler %, and SM-2 intervals.
- **Anti-Slop Floor:** Zero gamified cartoon badges, zero clutter, zero gradient text, `white-space: nowrap; flex-shrink: 0` on all buttons/tabs/pills, WCAG 2.1 AA contrast `>= 4.5:1`, generous whitespace optimized for calm daily speaking.
- **Distinct Home (`/`) Layout:** Centered **Single-Question Focus Stage** with oversized microphone trigger, live timer, and gentle inline feedback directly below.

### 5.2 Stack & Vercel Deployment
- **Single-Runtime Clean Architecture:** Next.js 15+ (App Router), React 19, TypeScript, Tailwind CSS, Zod validation, `vitest` unit tests, Supabase Postgres (`standupcoach_*` tables) + `localStorage` offline fallback.
- **Zero Heavy Infra:** Deploys straight to Vercel with sub-second cold starts; no external Python server or GPU required.
- **Localization:** English-only clean interface (intentional immersion for English speaking practice!), with zero raw internal enums or snake_case labels.

---

## 6. Directory Structure

```text
standupcoach/
├── src/
│   ├── app/                                 # /, /phrases, /progress + api/ + layout.tsx + globals.css
│   │   └── api/
│   │       ├── analyze/route.ts             # Deterministic clarity scorer + optional AI rewrite
│   │       ├── attempts/route.ts            # Persist & list practice attempts
│   │       ├── phrases/route.ts             # CRUD + SM-2 review + Markdown import
│   │       └── scenarios/route.ts           # Seeded Standup/HR/CTO scenarios
│   ├── components/                          # QuestionStage, MicRecorder, ClarityReport, PhraseCard, StreakGrid, NavBar
│   └── lib/
│       ├── scorer.ts                        # WPM, filler detection, sentence length, concept coverage
│       ├── sm2.ts                           # Pure SM-2 spaced repetition scheduler
│       ├── markdown.ts                      # Safe plain-text .md phrase-bank parser & exporter
│       ├── scenarios.ts                     # 20+ realistic IT/AI/RAG/HR/Standup prompts
│       ├── storage.ts                       # Supabase Postgres + localStorage fallback
│       └── ai_rewrite.ts                    # Optional Zod-validated rewrite + deterministic fallback
├── docs/
│   ├── ARCHITECTURE.md
│   ├── supabase_schema.sql
│   └── images/
├── tests/                                   # vitest unit tests (scorer, SM-2, markdown parser, API validation)
├── package.json
├── next.config.ts
├── tsconfig.json
├── .env.example
├── LICENSE
├── README.md
└── MASTER_PLAN.md
```

---

## 7. Implementation and Verification Roadmap

1. **Phase 1: Ecosystem Audit, Docs & Public GitHub Repo**
   - Confirm `0%` overlap, create public GitHub repo (`About` + 12 topics), add `LICENSE`, `.env.example`, `docs/`, and initial `README.md`.
2. **Phase 2: Supabase Schema & Pure TypeScript Core (`src/lib/`, `tests/`)**
   - Author `docs/supabase_schema.sql` (`standupcoach_*` tables, RLS, rate-limit RPC), implement deterministic clarity scorer, SM-2 scheduler, safe `.md` phrase parser, and 20+ realistic IT/AI/RAG scenarios with full `vitest` coverage.
3. **Phase 3: API Routes & Offline Persistence (`src/app/api/`)**
   - Build Zod-validated routes with dual Supabase + `localStorage` fallback and optional AI rewrite with deterministic fallback.
4. **Phase 4: Warm Studio UI (`src/app/`, `src/components/`)**
   - Build `/`, `/phrases`, `/progress` with Web Speech API dictation, optional Speech Synthesis prompt playback (`0.85x / 1.0x`), inline filler highlights, SM-2 review queue, Markdown import/export, and streak calendar.
5. **Phase 5: Automated QA, Vercel Live Deployment & Responsive/A11y Audit**
   - Verify `vitest`, `tsc --noEmit`, `eslint .`, `next build`, deploy live to Vercel, verify live endpoints + mic fallback behavior, and run 6-viewport Playwright + accessibility checks.
6. **Phase 6 (Deferred to Final Stage): Branding, Screenshots & Demo GIF**
   - Logo, live screenshots, and `docs/images/standupcoach_demo.gif` deferred until the final stage.
