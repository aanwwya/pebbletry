# Pebble

Pebble turns material you already have into a Deck of Cards you can revise or listen to, and pairs that with a simple Pomodoro timer. This repository is the Public Beta monorepo:

- `app/` — Expo React Native app (iOS and Android) using Expo Router
- `engine/` — FastAPI Learning Engine with Postgres/SQLite persistence and pluggable auth, storage, and generation
- `scripts/check-language.mjs` — the product language guard for user-facing and domain code

See `docs/GLOSSARY.md` for the product vocabulary, `docs/ARCHITECTURE.md` for how the pieces fit together, and `docs/APP_STORE_READINESS.md` for the release and store compliance checklist.

## Requirements

- Node.js 24+ and npm 11+
- Python 3.12+ and `uv`
- Expo Go or a local iOS/Android simulator for the app

## Quick start

Install JavaScript dependencies:

```bash
npm install
```

Install the engine dependencies (uv creates `engine/.venv`):

```bash
uv sync --directory engine
```

Start the engine:

```bash
npm run engine:dev
```

In another terminal, start the Expo app:

```bash
npm run app:start
```

Or run both together:

```bash
npm run dev
```

The engine listens on `http://127.0.0.1:8000` and the app defaults to:

- iOS simulator: `http://127.0.0.1:8000`
- Android emulator: `http://10.0.2.2:8000`

For a physical device, copy `app/.env.example` to `app/.env` and set `EXPO_PUBLIC_API_URL` to your computer's LAN address.

## Local development defaults

With no environment configuration, the engine runs entirely locally:

- Local email/password auth with JWTs stored in the app's secure storage
- SQLite at `engine/.data/pebble.db`
- Local PDF storage under `engine/.data/`
- Deterministic extractive Card generation that still enforces grounding and the 10–15 Card rule
- Listen playback through the device's speech service using `expo-speech` (no API key, microphone permission, or audio files)
- No remote push, payments, or admin surface

## Production adapters

The engine supports production adapters through `PEBBLE_*` environment variables (see `engine/.env.example`):

- `PEBBLE_ENV=production` enables runtime validation and disables API docs
- `PEBBLE_AUTH_MODE=supabase` verifies Supabase access tokens
- `PEBBLE_DATABASE_URL=postgresql+asyncpg://...` uses Postgres
- `PEBBLE_STORAGE_MODE=supabase` stores uploaded PDFs in Supabase Storage
- `PEBBLE_LLM_MODE=openai` uses an OpenAI-compatible chat completions endpoint; every generated Card is checked by the grounding verifier before it can be saved
- Production refuses to start with the local extractive generator

The app switches to Supabase auth automatically when both `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are set (see `app/.env.example`).

## Verification

Run the full verification suite from the repository root:

```bash
npm run verify
```

This runs:

1. Product language check
2. App lint, TypeScript typecheck, and Jest tests
3. Engine Ruff lint, mypy strict typecheck, and pytest

Bundle smoke check for the Expo app:

```bash
cd app
npx expo export --platform android --output-dir dist
```

## Metrics

The engine records the Public Beta events needed to compute:

- Activated Learners
- Return rate (at least 5 distinct Cards from the same Deck on a later local calendar day within 7 days)
- Generation success rate
- First Revision Session start rate
- Flagged Card rate

Print the current metrics from the engine data store:

```bash
uv run --directory engine python -m app.metrics
```

## Public Beta scope

Included: Consent, Material Requests from pasted text or a text PDF, Decks of 10–15 grounded Cards, Revision Sessions with Known/Again ratings and one-card requeue per session, Card Status, Flagged Cards, History, account deletion, Listen playback through the device speech service, and a 25/5 Pomodoro timer with local notifications.

Listen reads each Card's Question and Answer in order, supports whole-Deck or single-Card playback and 0.75x–1.5x speeds, and pauses when Pebble leaves the foreground. Resume restarts the current Question or Answer segment from its start.

Out of scope for this beta: Quiz, summaries, generated audio files, lock-screen or background playback, Yap Room, spaced repetition, stickers, OCR/images, Goal Requests, subscriptions, dark mode, web target, remote push, and an admin dashboard.

## Environment files

Copy the examples before adding secrets:

```bash
cp engine/.env.example engine/.env
cp app/.env.example app/.env
```

Real `.env` files are gitignored.
