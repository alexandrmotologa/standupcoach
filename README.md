# standupcoach

Spoken English practice coach for daily standups, HR calls, and CTO technical interviews. It uses browser Web Speech API transcription with no audio upload, deterministic clarity scoring, Markdown Phrase Bank import and export, SM-2 spaced repetition, and daily habit streak tracking.

## What it does

- **Speaking drill studio (`/`)**: 22 realistic prompts across four categories (Standup, HR Call, CTO RAG & SQL, and Small Talk). Listen to any prompt at `0.85x` or `1.0x` using Web Speech Synthesis, dictate with the browser Web Speech API (zero raw audio uploaded), or test immediately with editable text and realistic sample answers.
- **Deterministic clarity rubric (`0..100`)**: Scores every answer locally in TypeScript without requiring an LLM key:
  - Sentence simplicity (`25 pts`): ideal average of 9 to 17 words per sentence; flags sentences over 22 words.
  - Filler and hedge control (`25 pts`): detects multi-word and single-word fillers (`uh`, `um`, `erm`, `like`, `actually`, `basically`, `you know`, `sort of`, `kind of`, `maybe like`, `i mean`) with inline highlighting.
  - Speaking pace (`20 pts`): measures WPM when timer duration is at least 5 seconds (ideal 110 to 155 WPM). When duration is shorter or pasted as text, those points redistribute cleanly across the remaining dimensions.
  - Target concept coverage (`30 pts`): matches required terms and aliases for each scenario and lists concrete tips for missed concepts.
- **Concise B1/B2 rewrite**: Produces a cleaner 2-sentence phrasing via an optional Zod-validated OpenAI-compatible endpoint, falling back automatically to a deterministic rule-based rewriter when no API key is configured or rate limits are reached.
- **SM-2 Phrase Bank (`/phrases`)**: Save any rewrite or custom engineering sentence, review due cards with `Stuck` (1d), `Okay`, or `Automatic` ratings, listen aloud at `0.85x` or `1.0x`, and import or export plain-text `.md` bullet phrase banks (max 200 KB, 300 phrases, deduplicated case-insensitively).
- **Progress and 30-day streak (`/progress`)**: Tracks the daily 3-step routine (Shadow, Voice, Phrases), renders 30-day consistency plus trends for clarity score, filler rate, and average sentence length, and exports attempt history as CSV or JSON.

## Ecosystem positioning (0% overlap)

`standupcoach` is a human spoken-English coaching studio. It does not overlap with adjacent public repositories in this portfolio:

| Repository | Responsibility | Boundary vs `standupcoach` |
| --- | --- | --- |
| [convosim](https://github.com/alexandrmotologa/convosim) | Multi-turn adversarial simulator and policy state-machine evaluator for AI chatbots with JUnit XML CI gates | Tests software chatbots against adversarial personas; does not coach human spoken English |
| [voicelens](https://github.com/alexandrmotologa/voicelens) | Real-time voice AI latency profiler and barge-in test harness for OpenAI Realtime, AWS Nova Sonic, and WebRTC audio streams | Benchmarks voice-agent infrastructure latency; not a speaking practice app |
| [voiceprobe](https://github.com/alexandrmotologa/voiceprobe) | Real-time deepfake voice and synthetic audio fraud detector for telephony and voice AI streams | Detects synthetic audio fraud; not an interview drill studio |
| [voiceforge](https://github.com/alexandrmotologa/voiceforge) | WebRTC voice agent server with Silero VAD barge-in and streaming STT/LLM/TTS pipelines | Runs autonomous voice agent servers; does not score human clarity or run SM-2 reviews |
| [voxlocal](https://github.com/alexandrmotologa/voxlocal) | Offline ambient audio capture, Whisper transcription, and local LLM note synthesis | Records and summarizes meetings offline; not a structured standup or interview practice tool |
| [stealth-voice-copilot](https://github.com/alexandrmotologa/stealth-voice-copilot) | Discreet Android voice teleprompter and interview copilot with web mirror streaming and acoustic de-bleeding | Live Android call assistant; `standupcoach` is a browser practice studio for rehearsal before calls |
| [hirescore](https://github.com/alexandrmotologa/hirescore) | Evidence-cited multi-CV screening, weighted rubric scoring, blind review, and interview scheduling | Recruiter-side candidate screening tool; `standupcoach` is for the engineer practicing answers |
| [hr-autopilot](https://github.com/alexandrmotologa/hr-autopilot) | Human-in-the-loop HR operations cockpit for onboarding, leave overlap analysis, and offboarding | Internal HR workflow automation; not spoken English training |
| [offerbench](https://github.com/alexandrmotologa/offerbench) | Compensation band governance, internal pay compression detection, and gross-to-net offer simulator | Compensation modeling; not interview communication practice |
| `standupcoach` | Browser spoken-English practice studio with Web Speech API, deterministic clarity rubric, `.md` Phrase Bank, and SM-2 repetition | Dedicated speaking practice and phrase retention |

## Privacy and limitations

- Raw microphone audio is never recorded or uploaded to any server. Speech recognition runs through the browser's built-in Web Speech API.
- Scoring is a transparent deterministic heuristic for coaching clarity. It is not an official CEFR exam score or language certificate.
- The interface stays in English by design for speaking immersion.

## Tech stack

- Next.js (App Router) and React 19
- TypeScript 5.8
- Tailwind CSS 4
- Zod schema validation
- Vitest unit and route tests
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
