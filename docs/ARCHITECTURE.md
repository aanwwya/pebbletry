# Architecture

## Repository layout

```
app/                       Expo React Native client
  app/                     Expo Router routes
    (auth)/                welcome, sign-in, sign-up, confirm-email
    (onboarding)/consent   required Consent step
    (app)/                 authenticated area
      (tabs)/              Home, Decks, Focus, You
      new-deck             Material Request creation
      decks/[id]           Deck detail, Listen panel, Card list, start/revise, delete
      revision/[id]        Revision Session flow and Summary
      history              Revision Events and Pomodoro Sessions
  src/                     config, auth, data hooks, API client, pure libraries, UI components
engine/                    FastAPI Learning Engine
  app/api/                 HTTP routes under /v1
  app/core/                settings, errors, security
  app/db/                  SQLAlchemy models and session setup
  app/schemas/             Pydantic request/response models
  app/services/            PDF extraction, storage, generation, grounding, revision logic, views
  app/metrics.py           Public Beta metrics computation
  tests/                   API and domain tests
scripts/check-language.mjs Product vocabulary guard
```

## Request flow

1. The app authenticates. In local mode it calls `/v1/auth/sign-up` or `/v1/auth/sign-in` and stores the returned JWT with `expo-secure-store`. In Supabase mode it signs in with Supabase and sends the Supabase access token to the engine.
2. The app creates a Material Request via `POST /v1/material-requests` with pasted text, a PDF upload, or both.
3. The engine validates limits, extracts Source Text (for PDFs via `pypdf`), calls the configured generator, and runs the grounding verifier. Every Source Excerpt must appear verbatim in the Source Text. Unsupported Cards are dropped. The request succeeds only if 10–15 grounded Cards remain; otherwise it returns an error and stores no Deck.
4. The app lists Decks from `GET /v1/decks` and opens a Deck with `GET /v1/decks/{id}`.
5. A Revision Session starts with `POST /v1/decks/{id}/revision-sessions`. The engine returns the session with its current Card and queue state. Ratings are submitted with `POST /v1/revision-sessions/{id}/ratings`, using a client-generated event ID so retries are idempotent.
6. Rating `again` appends the Card to the end of the current queue once. Card Status is derived from the latest Rating. Completing the session returns a Summary.
7. Flags are submitted to `POST /v1/cards/{id}/flags` and stored as reports.
8. Completed Pomodoros are queued locally while offline and sent to `POST /v1/pomodoro-sessions` with `client_session_id` for idempotency.
9. History and the Home/Deck/You summaries are read from `GET /v1/history`, `GET /v1/decks`, and `GET /v1/me`.

## Engine design

- **Persistence** — SQLAlchemy async with SQLite (`sqlite+aiosqlite`) in development and Postgres (`asyncpg`) in production. Tables are created on startup via `init_db()`.
- **Auth** — `core/security.py` supports local JWTs and Supabase JWT verification. In Supabase mode, `/v1/me` provisions the Account on first use. Account deletion removes Account-owned Decks, Cards, sessions, flags, and Pomodoros.
- **Storage** — `services/storage.py` stores uploaded PDFs under `PEBBLE_DATA_DIR` in local mode or in Supabase Storage in production.
- **Generation** — `services/generation.py` selects the local extractive generator or an OpenAI-compatible LLM. `services/grounded.py` implements grounding checks and the batch verifier. Production rejects the local generator.
- **Revision** — `services/revision.py` owns queue state, requeue rules, rating persistence, Card Status updates, and Summary computation.
- **Metrics** — `app/metrics.py` computes Activated Learners, Return rate, generation success, first Revision Session start, and Flagged Card rate.

## App design

- **Expo Router** — route groups enforce the flow: auth screens when signed out, Consent before the first Deck, and the tabbed app area when signed in with Consent.
- **State and data** — `src/auth.tsx` owns the session and Account. `src/hooks.ts` wraps React Query for account-scoped queries and mutations and invalidates related data after writes.
- **API client** — `src/lib/api.ts` centralizes requests, error codes, and error-to-copy mapping. Auth handlers are registered by the provider so token lookup works for both auth modes.
- **Pure logic** — `src/lib/focusTimer.ts` is a timestamp-based Pomodoro state machine so backgrounding the app does not drift. `src/lib/format.ts` contains history grouping, local day keys, and display formatting. `src/lib/listen.ts` owns Listen queue state, speed handling, Card skipping, and segment chunking. All three have Jest unit tests.
- **Listen** — `src/listen.tsx` owns the global `ListenProvider` and reads text with `expo-speech`. It snapshots the Deck, guards stale utterance callbacks with a monotonic token, pauses through `AppState` when Pebble leaves the foreground, and uses stop-and-resume semantics so Pause/Resume works on both iOS and Android. `ListenPanel` lives on Deck detail, per-Card play buttons sit in the Card list, and `ListenMiniPlayer` is rendered above the tab bar. Speech stays on the device's speech service; no audio files are generated or stored.
- **Pomodoro sync** — `src/lib/pomodoroQueue.ts` persists pending completed sessions in AsyncStorage and syncs them idempotently; the Focus screen retries on mount and when the app becomes active.
- **Notifications** — `src/lib/notifications.ts` schedules local notifications for the end of a focus or break phase when permission is granted. Notifications are an enhancement; the timer remains functional without permission.
- **UI** — `src/components/ui.tsx` provides shared primitives; `PebbleCompanion.tsx` is a code-drawn SVG companion with idle, thinking, cheer, and rest poses. The theme is light-only with warm paper, moss, clay, and slate tokens.

## Verification

`npm run verify` runs the language guard, app lint, typecheck, and Jest tests, then engine Ruff, mypy, and pytest. App tests cover timestamped Pomodoro behavior, history formatting, Listen state and segment chunking, and Listen provider speech sequencing, pause/resume, stale callbacks, speed changes, backgrounding, errors, and cleanup. The engine tests cover auth and consent, material limits and PDF extraction, grounded generation, revision requeue and summary behavior, flags, history, Pomodoro idempotency, account deletion, and metrics.
