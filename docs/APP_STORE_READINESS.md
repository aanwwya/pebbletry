# Pebble App Store and Google Play Readiness

Last reviewed: 2026-12-25. This checklist describes what is implemented in this repository and what still needs an owner decision or release action before store submission. Store rules change; confirm current Apple App Store Review Guidelines and Google Play policies before submitting. This is not legal advice.

## Release snapshot

| Item | Current state |
| --- | --- |
| App name / version | Pebble / `0.1.0` |
| iOS bundle identifier | `com.aanwwya.pebble` |
| Android package | `com.aanwwya.pebble` |
| Platforms | iOS and Android. Portrait, light-only. iOS tablets are disabled. Web is out of scope. |
| Workflow | Expo managed workflow. No `eas.json`, checked-in `ios/` or `android/` folders, or signing credentials. |
| Backend | FastAPI Learning Engine. Production refuses the local extractive generator and needs Postgres, Supabase auth/storage, and an OpenAI-compatible model provider. |
| Production app config | `EXPO_PUBLIC_API_URL` must point to the production HTTPS engine. No production URL is checked in. |
| Listen | `expo-speech ~58.0.4`; device speech service; no generated audio files; no microphone or speech-recognition permission. |
| Build status | Local verification passed on 2026-12-25: app lint, typecheck, 50 Jest tests, engine Ruff, mypy, 18 pytest tests, and Android Expo export smoke. Signed native builds and physical-device checks are still required before submission. |

## Implemented behavior that supports review

- **Consent first** - the app requires three affirmations (18+, third-party processing, data storage) with a policy version before the first Deck can be built. The Consent screen is part of the onboarding flow.
- **Account lifecycle** - Account creation, sign-in, sign-out, email-confirmation handling in Supabase mode, and in-app Account deletion exist. Deck deletion is also available from Deck detail and stops Listen for that Deck first.
- **Grounded Decks** - Material Requests accept 500-50,000 characters of pasted text, a text PDF up to 10 MB and 40 pages, or both. Decks have 10-15 Cards with verbatim Source Excerpts. Scanned PDFs and images are rejected with clear messages.
- **Revision** - Known/Again ratings, one requeue per Card per session, a Summary at completion, Card Status, Flagged Card reports, and Learning History are implemented.
- **Listen** - reads each Card's Question then Answer through the device's speech service. It supports whole-Deck playback, single-Card playback, previous/next Card, and 0.75x/1x/1.25x/1.5x speeds. Playback pauses when Pebble leaves the foreground and requires an explicit Resume. Resume restarts the current Question or Answer segment from its start. No lock-screen controls, background playback, generated audio files, or saved playback position are claimed.
- **Listen errors** - empty Decks, cards with no text, and speech failures show user-facing messages with retry or replay where applicable. A missing or broken device speech service does not crash the app.
- **Focus** - a 25/5 Pomodoro timer with local-only phase-end notifications. Notification permission is requested when the learner starts a focus session and can be declined; the timer still works. Completed Pomodoros are queued on-device when offline and synced idempotently.
- **No ads, payments, remote push, or tracking** - the app has no advertising SDK, in-app purchases, subscriptions, remote push credentials (`enableRemoteNotifications: false`), analytics SDK, or crash-reporting SDK.
- **No social surface** - there is no user-to-user sharing, public content feed, or admin surface in the app.

## Data and privacy disclosure notes

Use the actual production configuration and provider contracts to complete App Store privacy nutrition labels and the Google Play Data safety form. The repository suggests the following mapping:

| Data category | Where it goes | Why | Notes |
| --- | --- | --- | --- |
| Email address and Account ID | Supabase Auth and engine Postgres | Sign-in, Account ownership, Consent | Provided by the learner. |
| Password | Supabase Auth in production | Sign-in | Local development hashes passwords in the local engine database. Never collect passwords in analytics or logs. |
| Source Text and uploaded text PDFs | Engine, then Supabase Storage/Postgres in production; Source Text is sent to the configured OpenAI-compatible provider during Deck generation | Build grounded Cards | App copy says Source Text is not written to logs and is not used to train models. Before release, confirm the provider contract, data-retention settings, and actual logging behavior match that statement; update copy or configuration if they do not. |
| Decks, Cards, Source Excerpts, Ratings, Revision History, Flags, Pomodoro Sessions, Consent records, timezone | Engine Postgres | Core app features and Learning History | Tied to the Account. Removed from the engine when the Account is deleted. |
| Device speech text | The device/OS speech service | Read Cards aloud with `expo-speech` | Pebble does not receive or store synthesized audio. Depending on the device and installed speech engine, the OS speech service may synthesize on-device or use a network voice. Disclose this if your platform privacy form treats OS speech processing as collection. |
| Local notification permission and scheduled local reminders | Device OS | Pomodoro phase-end reminders | No remote push token is registered. Android receives notification permissions and boot receivers from `expo-notifications`. |
| Auth token and pending Pomodoro queue | Device secure storage / AsyncStorage | Keep the learner signed in; sync offline Pomodoros | Local-only. Sign-out and Account deletion should be reviewed for local queue cleanup (see blockers). |

Data categories that are not collected or used by code in this repository: contacts, precise or coarse location, photos, camera, microphone audio, speech recognition, health data, financial information, browsing history, and advertising identifiers.

## Permissions and platform capabilities

- **Speech (`expo-speech`)**: uses the platform text-to-speech service. On Android, the library merges a `TTS_SERVICE` query needed for Android 11+ package visibility. There is no microphone recording, speech-recognition, background-audio mode, or lock-screen media integration. Listen pauses when the app leaves the foreground.
- **Notifications (`expo-notifications`)**: local notifications only. The plugin sets `enableRemoteNotifications: false`. The Android manifest merges `POST_NOTIFICATIONS` and `RECEIVE_BOOT_COMPLETED` plus notification receivers. The iOS notification permission prompt is triggered by starting a Pomodoro, not at first launch.
- **Secure storage (`expo-secure-store`)**: stores the local-mode JWT; Supabase session handling is provided by the Supabase client.
- **Other**: no camera, photo library, location, contacts, health, microphone, or tracking permission is requested by the app.

## Store listing inputs

Owner to provide or approve before submission:

- **Name / subtitle / short and full description** - use the app's own vocabulary (Deck, Card, Answer, Source Excerpt, Listen, Revision Session, Pomodoro). Do not describe Listen as generated audio or background playback.
- **Category** - Education is the natural fit. Complete the current age-rating questionnaire consistently with the in-app 18+ Public Beta notice and Consent requirement.
- **Screenshots** - capture real light-mode portrait screens from a signed release build: Welcome, Consent, Home, Deck detail with the Listen panel, Revision, Focus, and You. Supply every size currently required by App Store Connect and Play Console. Do not include debug banners or local-development copy.
- **App icons and splash** - assets exist under `app/assets/`; verify they meet current store icon requirements after native build.
- **Privacy Policy URL, Support URL, and Terms URL** - these pages do not exist in this repository and must be hosted and linked before submission. The Consent screen currently shows in-app statements but does not link to hosted legal pages.
- **Reviewer demo Account** - create a confirmed production Account for reviewers with Consent completed and a small seeded Deck. Provide sign-in steps and note that Listen uses the device's installed speech service. Do not use a real learner's data.
- **Export compliance** - App Store Connect will ask about encryption. If the app only uses standard HTTPS/TLS, answer accordingly or set the corresponding Expo config after confirming with your release owner.
- **Play account-deletion web link** - Google Play expects an account-deletion request path, including an externally reachable web page for apps that let learners create Accounts. Host that page and keep it consistent with the in-app deletion flow.

## Release blockers and owner actions

Complete these before submitting:

1. **Host and link legal pages** - Privacy Policy, Terms, and Support. Ensure the policy covers email, Source Text/PDFs, Decks/Cards, Ratings, History, Pomodoros, Consent, Supabase, the model provider, device speech, data location, retention, and deletion. Bump `PEBBLE_CONSENT_POLICY_VERSION` and `EXPO_PUBLIC_CONSENT_VERSION` together if the Consent statements change.
2. **Verify full Supabase Account deletion** - engine `DELETE /v1/account` deletes engine-owned data and stored PDFs, and the app clears its local session, but in Supabase mode the app only signs out the Supabase session. It does not delete the Supabase Auth user identity. Before release, either implement server-side deletion of the Supabase Auth user using the service key (never in the app) and add coverage, or establish a provider-side deletion process that fully satisfies the stores' account-deletion requirements.
3. **Protect local pending data across Accounts** - the pending Pomodoro queue in AsyncStorage is device-global and is not cleared on sign-out or Account deletion. Clear it on sign-out/deletion or scope entries to the Account so queued sessions cannot move to a different Account on a shared device.
4. **Configure production services** - set an HTTPS `EXPO_PUBLIC_API_URL`, Supabase URL/anon key, and matching consent version in the app build. On the engine set `PEBBLE_ENV=production`, Supabase auth/storage, Postgres URL, `PEBBLE_LLM_MODE=openai`, provider URL/key/model, `PEBBLE_CORS_ORIGINS`, and strong secrets. Confirm the provider's retention/training terms support the Consent copy.
5. **Build and test signed native binaries** - create EAS or prebuild release builds for iOS and Android, inspect the merged Android manifest, and test on real devices: sign-up/confirm-email, Consent, PDF and pasted-text deck creation, revision, flags, Pomodoro notification allow/deny, offline Pomodoro sync, sign-out, and Account deletion. For Listen, test whole-Deck and single-Card playback, speed changes, pause/resume restart, previous/next, background pause with explicit resume, missing Android TTS engine, and OS interruption behavior.
6. **Complete store privacy forms** - App Store privacy labels and Play Data safety should declare the Account/email and user-content data above, encryption in transit, linked-to-user status, deletion availability, and the absence of ads/tracking. Review whether OS speech synthesis needs disclosure for the device speech service. Reconcile every answer with the hosted Privacy Policy.
7. **Capture and attach store assets** - screenshots, description, keywords, category, age rating, support/privacy URLs, reviewer credentials, and export-compliance answer.
8. **Run final verification** - from the repo root run `npm run verify`; then run the Expo bundle smoke check:
   ```bash
   cd app
   npx expo export --platform android --output-dir dist
   ```
   Review `git status` and the release diff before building. Native release builds are still required; a bundle export alone is not a store-ready binary.

## Known product limits to keep out of marketing claims

- Listen uses the device's installed speech service. Voice quality, languages, and availability vary by device; some devices may need a speech engine or voice data installed.
- Backgrounding Pebble pauses Listen; playback does not continue in the background and there are no lock-screen controls.
- No generated audio files, downloadable audio, or audio lesson library exist.
- The app is English-first in its interface and supports only portrait, light mode, and iOS phones.
- Local development defaults use a deterministic extractive generator; production requires a configured model provider.
- There is no self-serve password-reset or email-change screen in this repository; decide whether that is acceptable for the Public Beta or add it before broad release.
