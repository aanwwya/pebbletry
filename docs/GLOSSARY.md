# Pebble Glossary

This glossary is the source of truth for product and code vocabulary.

## Account and access

- **Account** — a person using Pebble, identified by email. An Account may have Decks only after giving Consent.
- **Consent** — the three required confirmations (18+, third-party processing, data storage) recorded with a policy version before the first Deck can be created.
- **Local auth mode** — development authentication handled by the engine with email/password and JWTs.
- **Supabase auth mode** — production authentication backed by Supabase; the engine verifies Supabase access tokens and provisions an Account on first `/v1/me` request.

## Material and Decks

- **Material Request** — a request to build a Deck from provided material. Accepted input is pasted text of 500–50,000 characters or a text PDF of at most 10 MB and 40 pages. Each request is processed by the Learning Engine.
- **Source Text** — the extracted text of a Material Request. Every Card must be grounded in this text.
- **Deck** — a titled collection of 10–15 Cards generated from one Material Request. If fewer than 10 Cards can be grounded, generation fails and no partial Deck is kept.
- **Card** — a question, answer, and verbatim source excerpt drawn from the Source Text.
- **Source Excerpt** — a verbatim span from the Source Text that supports a Card's answer. Excerpts are checked against the Source Text during generation.
- **Card Status** — derived from the latest Rating for that Card: `known` or `needs_revision`.
- **Flagged Card** — a Card reported by a learner for `answer_wrong` or `excerpt_unsupported`. Flagging records a report; it does not edit or delete the Card.
- **Learning Engine** — the FastAPI service in `engine/` that stores Accounts, Decks, Cards, Revision Sessions, Flags, and Pomodoro Sessions.

## Revision

- **Revision Session** — a walk through the Cards of one Deck. A session starts with all Cards in its queue (10–15).
- **Rating** — the learner's answer for a Card: `known` or `again`.
- **Requeue** — when a Card is rated `again`, it is appended to the end of the current Revision Session's queue once. Every Card has one place in a session and is not requeued more than once in that session.
- **Revision Event** — an immutable record of one Rating, used for History and metrics.
- **Summary** — the end-of-session view with first-pass Known/Again counts, Cards needing revision, total ratings, duration, and a companion message.

## Focus and History

- **Pomodoro** — a fixed 25-minute focus phase followed by a 5-minute break, then complete. Pausing stops the current phase; ending a session discards it without recording a Pomodoro Session.
- **Pomodoro Session** — a completed timer, stored with start and completion timestamps, 1500 focus seconds, and 300 break seconds. The app queues completions offline and syncs them idempotently with a client-generated ID.
- **History** — the combined list of Revision Events and Pomodoro Sessions, shown newest first and grouped by local calendar day, with the last seven local days summarized.

## Product language

Prefer the terms above over legacy vocabulary. The language guard (`scripts/check-language.mjs`) blocks banned terms in `app/src`, `app/app`, and `engine/app` so product language stays consistent.
