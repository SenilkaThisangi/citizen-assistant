# Citizen Service Assistant — Piece-by-Piece Build Guide (Pieces 1–7)

> **Stack (100% \$0, no credit card):**
> - **Frontend:** React + Vite + TypeScript + Tailwind CSS + `shadcn/ui` (bold corporate-civic theme) + `vite-plugin-pwa`
> - **Backend:** Vercel Serverless Functions (`/api/*.ts`), served locally by Vite via `npm run dev`
> - **Auth & DB:** Firebase Spark (Free) — Anonymous/Google Auth + Cloud Firestore
> - **File Storage:** Client-compressed JPEGs (<150 KB) stored in Firestore `documentBlobs/{docId}` (30-day `autoDeleteAt`); blank DS-4 PDF in `public/templates/`; filled PDFs generated in browser via `pdf-lib`
> - **AI:** Google AI Studio (`gemini-3.5-flash-lite` + retry-on-503 + graceful fallback if Search Grounding hits `429`) + Gemini TTS (`gemini-2.5-flash-preview-tts` with browser `speechSynthesis` fallback)

---

## Global Rules Across All Pieces

1. **AI Resilience Helper (`api/_lib/gemini.ts`):** Add a shared `callGeminiWithRetry(fn)` wrapper that retries up to 2 times (1s, 2s backoff) on HTTP `503` / `429` transient spikes.
2. **Search Grounding Fallback:** Always try `tools: [{ googleSearch: {} }]` inside a `try/catch`; if it returns `429 RESOURCE_EXHAUSTED`, fall back to a standard Gemini call and badge the result **`Unverified · confirm with office`**.
3. **Auth Verification on Private APIs:** Every user-private endpoint (`/api/seed-demo-user`, `/api/start-journey`, `/api/check-document`, `/api/cross-check`, `/api/create-officer-packet`, etc.) verifies the Firebase ID token via `verifyBearerToken(req)` from `api/_lib/auth.ts`.
4. **Trilingual Safety:** Always render localized fields using `tField(obj, lang)` from `shared/schemas/index.ts` so missing Sinhala/Tamil strings fall back to English cleanly.
5. **No Real PII:** All seeded/demo documents for Nimali, Thaththa, and Kasun must be **synthetic**.

---

## Piece 1 — Shared Contracts, Sri Lanka Helpers & Seed Data

**Goal:** Lock every data shape in Zod, implement deterministic Sri Lankan logic (NIC normaliser, route resolver, readiness gate) with unit tests, and seed Firestore with the 6 verified hero services + sample office notes.

### Files to Create
- `shared/schemas/service.ts` — Zod schemas for:
  - `IntakeQuestionSchema` (`id`, `text: LocalizedText`, `options: [{ value, label }]`)
  - `RouteSchema` (`id`, `when: Record<string, string>`, `titles`, `prerequisites`, `requiredDocuments`, `conditionalDocuments`, `steps` with optional `docTypes?: string[]`, `fees`, `processingTime`, `appointmentUrl?`, `formTemplateId?`)
  - `ServiceSchema` (`id`, `status`, `category`, `titles`, `summary`, `intakeQuestions`, `routes`, `yearlyFields?`, `sources`, `needsLocalConfirmation`, `verifiedBy`, `verifiedAt`, `version`)
  - `OfficeNoteSchema` (`serviceId`, `district`, `officeName`, `note: LocalizedText`, `status: "verified" | "community_tip" | "pending"`, `createdAt`)
- `shared/schemas/document.ts` — `DocumentTypeSchema`, `WalletDocumentSchema`, `CrossDocMismatchSchema`
- `shared/schemas/journey.ts` — `ProfileSchema`, `JourneyStepSchema`, `JourneySchema`, `OfficerPacketSchema`
- `shared/schemas/index.ts` — Re-export all schemas + `LocalizedTextSchema` + `tField`
- `shared/lk/nic.ts` — Deterministic NIC normaliser:
  - Old 9-digit + `V`/`X` (e.g. `621234567V`) → `196212304567` (`19` + `YYDDD` + `0` + `SSS` + `C`)
  - New 12-digit (e.g. `196212304567` or `200156701234`) → trimmed uppercase digits
  - Helper `areNicsEqual(a, b): boolean` + `extractDobYearFromNic(nic)`
- `shared/lk/routes.ts` — `resolveServiceRoute(service, intakeAnswers)` (deterministic equality match on `route.when`) + `getRequiredDocsForRoute(route, intakeAnswers)` (merges `requiredDocuments` + matching `conditionalDocuments`)
- `shared/lk/readiness.ts` — `evaluateJourneyReadiness(requiredDocTypes, walletDocs, mismatches)` → `{ status: "pre_verified" | "has_issues", missingDocs: string[], blockingIssues: string[] }`
- `seed/documentTypes.json` — Registry (`nic`, `birth_cert`, `passport`, `gn_residence_cert`, `unmarried_affidavit`, `marriage_cert`, `police_complaint`, `pension_letter`, `utility_bill`, `electoral_register`)
- `seed/services/` — 6 validated JSON files (from `hero-services-verified.md`):
  1. `pension_life_cert.json` (Route A: GN + DS paper form · Route B: bank fingerprint if retired after 2016 + fingerprints registered)
  2. `gn_residence_character.json` (DS-4 + conditional marital status proof rule)
  3. `police_report.json` (Route A: local police station, prerequisite `gn_residence_character` · Route B: Police HQ visa clearance with `appointmentUrl`)
  4. `nic_application.json` (Route A: first time · Route B: lost + police complaint prerequisite)
  5. `passport_application.json` (Route A: online + `appointmentUrl` · Route B: in person)
  6. `birth_cert_copy.json` (Route A: eBMD / any DS · Route B: original registering DS)
- `seed/officeNotes.json` — 4–6 realistic seeded notes (e.g., Kurunegala DS Office, Colombo DS Office)
- `scripts/seed-firestore.ts` — One-time Node script (`npx tsx scripts/seed-firestore.ts`) that validates every seed JSON with Zod and upserts `services`, `documentTypes`, and `officeNotes` into Firestore.
- `scripts/test-lk.ts` — Simple test runner verifying `nic.ts`, `routes.ts`, and `readiness.ts` edge cases.

### Verification
- `npx tsx scripts/test-lk.ts` passes all assertions (old vs new NIC match, pension bank route vs paper route, local police vs visa route, unmarried affidavit conditional doc).
- `npx tsx scripts/seed-firestore.ts` populates Firestore with 0 Zod errors; confirm documents appear in Firebase Console → Firestore.
- `npm run typecheck` passes.

### Commit Checkpoint
```bash
git add .
git commit -m "feat: add shared Zod schemas, Sri Lanka NIC/route helpers, and Firestore seed data (Piece 1)"
git push
```

---

## Piece 2 — App Shell, i18n, Isolated Demo Auth & Service Guide

**Goal:** Replace the Piece 0 smoke-test page with the real mobile-first corporate-civic shell, working `en / si / ta` language switcher, isolated "Try Demo (Nimali)" login, family profile switcher, and the complete Service Guide with smart routing + office notes.

### Packages to Install
```bash
npm install i18next react-i18next
```

### Files to Create / Update
- **i18n:**
  - `src/i18n/index.ts` + `src/i18n/en.json`, `src/i18n/si.json`, `src/i18n/ta.json` (UI chrome: nav labels, buttons, badges, disclaimers)
- **Contexts:**
  - `src/context/LangContext.tsx` — Persists `en | si | ta` in `localStorage` and updates `i18next` + `<html lang>`
  - `src/context/AuthContext.tsx` — Tracks Firebase Auth user, provides `tryDemo()` (Anonymous sign-in + calls `/api/seed-demo-user`), `signInWithGoogle()`, `resetDemo()`, `signOut()`, and `getIdToken()`
  - `src/context/ProfileContext.tsx` — Subscribes to `users/{uid}/profiles` via Firestore `onSnapshot`, tracks `activeProfile` (`Me`, `Thaththa`, `Kasun`), allows adding/switching profiles
- **Navigation Shell:**
  - `src/components/layout/AppShell.tsx` — Persistent top bar (Profile Switcher pill, `සිං | தமி | EN` toggle, overflow menu with **Officer View**, **Admin**, **Reset Demo**, **Delete My Data**) + 4-tab mobile bottom nav (**Journeys**, **Services**, **Wallet**, **Letter**)
  - `src/features/auth/WelcomeLanding.tsx` — Bold corporate-civic landing card with one-click **"Try Demo (Nimali's Family)"** primary CTA + Google Sign-In
- **Backend APIs:**
  - `api/_lib/gemini.ts` — Add `callGeminiWithRetry` helper
  - `api/seed-demo-user.ts` (`POST`, auth required) — Clones synthetic **Nimali**, **Thaththa** (Kurunegala, pensioner), and **Kasun** (Kurunegala, unmarried, local job seeker) profiles + 1 starter journey + 2 synthetic sample wallet documents into `users/{uid}/...`
  - `api/service-guide.ts` (`POST`) — Accepts `{ query, lang }`:
    1. Checks published `services` in Firestore and asks Gemini Flash to match `serviceId` (or returns `null` if unknown).
    2. If matched → returns `{ verificationStatus: "verified_kb", serviceId }`.
    3. If unknown → logs to `unverifiedQueries`, attempts Gemini + Search Grounding (falls back to standard Gemini on `429`), returns `{ verificationStatus: "unverified", groundedAnswer, sources }`.
  - `api/submit-office-note.ts` (`POST`, auth required) — Validates and saves a user-submitted tip into `officeNotes` with `status: "pending"`.
- **Service Guide UI:**
  - `src/features/guide/ServicesHomePage.tsx` — Search bar (text + quick category chips: GN, Police, Pension, NIC, Passport, Birth Cert), grid of verified services, and unverified AI fallback panel with amber badge.
  - `src/features/guide/ServicePage.tsx` (`/service/:serviceId`) —
    - Wizard-style **Intake Questions** (1 question per card, back/next)
    - Resolved **Route View**: prerequisites (clickable), required + conditional documents (with bold amber callout for new rules like marital status proof), numbered steps, fees + `needsLocalConfirmation` amber note, `appointmentUrl` button (if present), **Office-Specific Notes** (auto-highlighting notes matching `activeProfile.walletFacts.district` + "Add a local tip" drawer), verified sources, and **"Start this Journey"** primary CTA.

### Verification
- Click **"Try Demo"** → signs in anonymously, clones Nimali/Thaththa/Kasun into a fresh UID, switches profiles cleanly.
- Toggle `EN` → `සිං` → `தமி` → all nav labels and service titles update with zero blank strings.
- Test **Pensioner Life Certificate** intake: retired after 2016 + fingerprints = Yes → shows **Bank Fingerprint Route (no paper form)**.
- Test **Police Report** intake: Local job → shows **GN Residence Certificate prerequisite** + **Kurunegala office note**.
- Search an unknown service (e.g. "driving licence renewal") → returns amber **Unverified** card cleanly.

### Commit Checkpoint
```bash
git add .
git commit -m "feat: add app shell, trilingual i18n, isolated demo auth, and smart-routing service guide (Piece 2)"
git push
```

---

## Piece 3 — My Journeys & Linked Prerequisite Journeys

**Goal:** Citizens can start any service route as a tracked Journey, auto-spawn linked prerequisite journeys (e.g. Local Police Report → GN DS-4), see a live progress ring, focus on a single "Next Step" card, and toggle steps manually.

### Files to Create / Update
- **Backend API:**
  - `api/start-journey.ts` (`POST`, auth required) — Accepts `{ profileId, serviceId, routeId, intakeAnswers, sourceLetterId? }`:
    - Loads `services/{serviceId}`, resolves route, copies `route.steps` into the new journey doc (so future service edits never break in-progress journeys).
    - Checks `route.prerequisites`: if any prerequisite service doesn't already have an active/completed journey for this profile, automatically creates a linked prerequisite journey and stores its ID in `linkedJourneyIds`.
    - Pre-ticks any `type: "document"` steps if the profile's wallet *already* has a valid matching `docType`.
    - Sets `deadline` from `service.yearlyFields.deadline` if present.
- **UI Components:**
  - `src/shared/ProgressRing.tsx` — Clean SVG circular progress ring in Deep Navy / Emerald.
  - `src/features/journeys/JourneysListPage.tsx` (`/` and `/journeys`) —
    - Shows active profile's journeys (plus a "Whole Family Overview" toggle showing Thaththa + Kasun together for the demo opening!).
    - Deadline banner at top if any journey has an upcoming deadline.
    - Filter tabs: `Active` / `Saved for later` / `Completed`.
  - `src/features/journeys/JourneyPage.tsx` (`/journey/:id`) —
    - Live Firestore `onSnapshot` subscription so progress updates immediately.
    - **Prominent "Next Step" CTA card** at the top (e.g., *"Next: Scan Kasun's NIC"* → deep-links to `/wallet`, or *"Next: Fill DS-4 by Voice"* → deep-links to `/voice-form/:journeyId`).
    - Linked Prerequisite Journeys card (clickable jump to GN DS-4 journey).
    - Full step checklist with manual check/uncheck (`completedBy: "user"`) and green `"Auto-verified"` badge when `completedBy === "auto"`.
    - Status actions: Save for later, Mark completed, Generate Counter Token (links to Piece 6).

### Verification
- Start **Local Police Report** under Kasun → verify it automatically creates and links the **GN Residence Certificate (DS-4)** journey.
- Check off a step manually → progress ring updates live and persists across page reload.
- Switch from Kasun to Thaththa → journeys list switches to Thaththa's journeys.

### Commit Checkpoint
```bash
git add .
git commit -m "feat: add My Journeys, linked prerequisite journeys, and live progress tracking (Piece 3)"
git push
```

---

## Piece 4 — Document Wallet, Client Compression & Cross-Document Mismatch Check

**Goal:** Scan or upload physical documents, compress them client-side to fit Firestore for \$0, extract fields & issues with Gemini Vision, auto-tick matching journey steps, and run cross-document mismatch checks using deterministic NIC normalisation + Gemini name/address comparison.

### Files to Create / Update
- **Client Utilities:**
  - `src/lib/imageCompress.ts` — Uses HTML `<canvas>` to resize to max `1024px` wide and encode as `image/jpeg` (quality `0.68`) → guarantees base64 payload < `150 KB` (well under Firestore's 1 MB doc limit and fast to send to `/api`).
  - `src/shared/CameraCapture.tsx` — Mobile-friendly camera (`<input type="file" accept="image/*" capture="environment">`) + desktop file upload fallback + preview.
- **Backend APIs:**
  - `api/check-document.ts` (`POST`, auth required) — Accepts `{ profileId, imageBase64, mimeType, expectedDocType? }`:
    1. Calls Gemini Flash Vision with `docCheckSchema` (`docType`, `isReadable`, `readabilityReason`, `expiryDate?`, `isExpired`, `extractedFields`, `issues`).
    2. Normalises `extractedFields.nicNumber` via `normaliseNic()` from `shared/lk/nic.ts`.
    3. Writes metadata to `users/{uid}/profiles/{profileId}/documents/{docId}` and compressed image to `users/{uid}/profiles/{profileId}/documentBlobs/{docId}` with `autoDeleteAt` = +30 days.
    4. Merges high-confidence fields into `profiles/{profileId}.walletFacts`.
    5. Auto-completes matching `type: "document"` steps (`completedBy: "auto"`) on all active journeys for that profile when `status === "valid"`.
  - `api/cross-check.ts` (`POST`, auth required) — Accepts `{ profileId }`:
    1. Reads all documents in `users/{uid}/profiles/{profileId}/documents`.
    2. **Code-first NIC check:** Compares `normaliseNic(docA.nic)` vs `normaliseNic(docB.nic)` — old `621234567V` and new `196212304567` match with **zero false positive**.
    3. Sends extracted names & addresses across all docs to Gemini with `crossDocSchema` — instructed to tolerate minor Sinhala/English transliteration or initials (`W. A. Silva` vs `Wijesinghe Arachchige Silva`) and flag real discrepancies (e.g., NIC address vs Electoral Register / utility bill address) with trilingual explanations.
    4. Saves mismatches to `profiles/{profileId}.crossDocMismatches` and returns them.
- **Wallet UI:**
  - `src/features/wallet/WalletPage.tsx` (`/wallet`) —
    - Prominent crimson **Cross-Document Mismatch Banner** when issues exist (showing `Doc A value` vs `Doc B value` + plain explanation in active language).
    - Grid of scanned documents with status badges (`Valid`, `Warning`, `Expired`, `Unreadable`), extracted fields (tap to edit/confirm), and delete button.
    - **"Scan / Upload Document"** button + **"Re-run Cross-Check"** button.

### Verification
- Upload a synthetic NIC + synthetic utility bill with a **different address** → mismatch banner flags the address discrepancy immediately.
- Upload two docs where one has `621234567V` and one has `196212304567` → **no** NIC mismatch raised.
- Return to Kasun's journey → the NIC document step is automatically ticked green (`Auto-verified`).

### Commit Checkpoint
```bash
git add .
git commit -m "feat: add document wallet, client compression, auto-progress, and cross-document mismatch checker (Piece 4)"
git push
```

---

## Piece 5 — Speak Your Form (Voice → PDF) + Read-Aloud (TTS)

**Goal:** Let citizens fill forms by speaking in Sinhala, Tamil, English, or Singlish; pre-fill known wallet facts; allow tap-to-edit on every field; export a filled DS-4 PDF (plus printable summary PDF for all other services); and add 🔊 Read-Aloud (TTS) for older users.

### Packages to Install
```bash
npm install pdf-lib
```

### Files to Create / Update
- **Audio & TTS Shared Components:**
  - `src/shared/AudioRecorder.tsx` — **Tap-to-start / Tap-to-stop** `MediaRecorder` using `MediaRecorder.isTypeSupported()` (selects `audio/webm;codecs=opus` on Android/Chrome, `audio/mp4` on iOS Safari), returns `{ audioBase64, mimeType }`.
  - `src/shared/ListenButton.tsx` — Reusable 🔊 **Listen** button: calls `/api/speak` (`{ text, lang }`), plays returned audio clip, and falls back to `window.speechSynthesis` if TTS quota is exceeded.
- **Backend APIs:**
  - `api/extract-form.ts` (`POST`, auth required) — Accepts `{ audioBase64, mimeType, lang, formFields, currentValues }`:
    - Sends audio + remaining unfilled fields to Gemini Flash with `formExtractSchema` (`transcript`, `detectedLanguage`, `answers: [{ fieldKey, valueEn, valueDisplay, confidence }]`, `nextQuestionInUserLang`, `isComplete`).
    - Transliterates Sinhala/Tamil answers into clean **English block letters** (`valueEn`) for PDF compatibility while keeping `valueDisplay` in the user's language.
  - `api/speak.ts` (`POST`) — Accepts `{ text, lang }` (`en | si | ta`), calls Gemini TTS (`MODELS.tts`) to return base64 audio (or `{ fallback: true }` so the client uses `speechSynthesis` cleanly).
- **PDF Generation (100% Client-Side):**
  - `public/templates/ds4.pdf` — Blank DS-4 form (or clean official-style demo replica clearly marked *"Demo Template"*).
  - `src/lib/pdfGenerator.ts`:
    - `generateDs4Pdf(formData)` — Loads `/templates/ds4.pdf` with `pdf-lib`, writes English block-letter values at mapped `(x, y)` coordinates, triggers download.
    - `generateSummaryPdf(journey, profile, formData)` — Uses `pdf-lib` to generate a clean, formal corporate-civic summary PDF for any other service + `@media print` HTML fallback for Sinhala/Tamil script printing.
- **Voice Form UI:**
  - `src/features/voice-form/VoiceFormPage.tsx` (`/voice-form/:journeyId`) —
    - Pre-fills fields from `activeProfile.walletFacts`.
    - Shows current question card with **🔊 Listen** button + big **Tap to Speak** mic button.
    - Renders editable confirmation cards for every field (low-confidence fields highlighted in amber for user review).
    - Saves `formData` to the journey doc, ticks the `"form"` step, and shows **"Download Filled PDF"** + **"Print Preview"**.
- **Wire 🔊 ListenButton** onto the Journey **"Next Step"** card (`JourneyPage.tsx`).

### Verification
- Speak a short Sinhala or Singlish sentence (e.g., *"Mage nama Kasun Perera, address eka 45 Kandy Road Kurunegala"*) → fields populate accurately in both display text and English block letters.
- Tap a field and edit one digit manually → persists cleanly.
- Click **"Download Filled PDF"** → opens valid PDF with text aligned cleanly.
- Click **🔊 Listen** on a Sinhala step → plays audio cleanly (or falls back gracefully without errors).

### Commit Checkpoint
```bash
git add .
git commit -m "feat: add multilingual voice form filler, client-side PDF generator, and TTS read-aloud (Piece 5)"
git push
```

---

## Piece 6 — Pre-Verified Counter Token, Officer View, Letter Explainer & Admin AI

**Goal:** Complete the end-to-end demo story: document-gated Pre-Verified Counter Token (QR + 6-digit code), `/officer` scanner & summary view, Letter Explainer with 1-tap journey launch, and Admin "Add with AI."

### Packages to Install
```bash
npm install qrcode @types/qrcode html5-qrcode
```

### Files to Create / Update
- **Backend APIs:**
  - `api/create-officer-packet.ts` (`POST`, auth required) — Accepts `{ profileId, journeyId, allowDraftOverride? }`:
    - Runs `evaluateJourneyReadiness()` from `shared/lk/readiness.ts`.
    - Generates a short-lived `token` (UUID), 6-digit `code6`, sequential/readable `tokenNumber` (e.g. `A-04`), and `expiresAt` (+24h).
    - Stores a **snapshot** (profile name, service/route title, formData, document statuses, mismatches, and compressed doc preview blobs) in `qrSessions/{token}` (server-only collection; zero PII inside the QR string itself).
    - Returns `{ token, code6, tokenNumber, readinessStatus, expiresAt }`.
  - `api/resolve-officer-packet.ts` (`POST`) — Accepts `{ token?, code6?, demo?, officerPin? }`:
    - Verifies demo Officer PIN (or `demo: true` for the judge 1-click **"Open Demo Packet"** button).
    - Looks up `qrSessions` by `token` or `code6`, checks `expiresAt`, returns the snapshot.
  - `api/analyze-letter.ts` (`POST`, auth required) — Accepts `{ imageBase64, mimeType, lang }`:
    - Calls Gemini with `letterSchema` (`plainSummary`, `senderAuthority`, `deadlineDate?`, `urgency`, `actionItems[]`, `matchedServiceId?`), passing the list of published `services` IDs/titles so it can match accurately (e.g., Department of Pensions letter → `pension_life_cert`).
  - `api/draft-service.ts` (`POST`, admin PIN required) — Accepts `{ url?, text?, fileBase64?, mimeType? }`:
    - If `url` is provided, fetches HTML/text server-side with a 10s timeout (graceful error if `.gov.lk` SSL/server fails, prompting PDF/text paste).
    - Calls Gemini with `serviceDraftSchema` to draft a full trilingual `Service` record + `sourceQuotes[]` for human verification.
  - `api/publish-service.ts` (`POST`, admin PIN required) — Validates draft with `ServiceSchema.parse()` and writes to `services/{id}` with `status: "published"`.
- **UI Pages:**
  - `src/features/officer/CounterTokenModal.tsx` — Shows readiness check (green **Pre-Verified Counter Token `#A-04`** vs amber warning if mismatches remain), QR code (`qrcode`), big 6-digit code, and "Open in Officer View" shortcut.
  - `src/features/officer/OfficerPage.tsx` (`/officer`) — Desktop/mobile officer view: QR scanner (`html5-qrcode`) + **6-digit code input** + **"Open Demo Packet"** button for judges. Displays token badge, filled form table, document thumbnails/statuses, and highlighted flags.
  - `src/features/letter/LetterPage.tsx` (`/letter`) — Camera/upload photo of a government letter → plain summary in `en/si/ta` + **🔊 Listen** button, sender, deadline badge, action checklist, and 1-tap **"Start This Journey"** button if `matchedServiceId` is found.
  - `src/features/admin/AdminPage.tsx` (`/admin`) — Demo PIN gate, list of services + pending `officeNotes` to approve, and **"Add with AI"** (tabs for URL, PDF/Image upload, or Paste Text) → editable JSON/form preview → **Publish Live**.

### Verification
- **Full Demo Flow End-to-End:**
  1. Upload synthetic pension letter in `/letter` → Sinhala summary + 🔊 Listen → Start Journey → bank fingerprint route.
  2. Start Local Police Report under Kasun → linked GN DS-4 journey + marital status warning + Kurunegala office note → scan docs → address mismatch blocks green token → resolve/override → voice form → DS-4 PDF → Counter Token `#A-04` → open in `/officer` via 6-digit code.
  3. Toggle Tamil (`தமி`) → verify UI renders cleanly.
  4. In `/admin`, paste an official service description → draft → publish → appears immediately in `/services`.

### Commit Checkpoint
```bash
git add .
git commit -m "feat: add pre-verified counter token, officer view, letter explainer, and admin AI onboarding (Piece 6)"
git push
```

---

## Piece 7 — Synthetic Demo Data, Privacy Controls, Polish & Production Deploy

**Goal:** Make the app judge-proof on real Android & iPhone devices, ensure zero real PII, add privacy controls, and deploy live to Vercel.

### Checklist
1. **Synthetic Demo Assets (`seed/demo/`):**
   - Create clean, realistic **synthetic** mock images (fictional NIC, mock Department of Pensions letter, mock CEB/electoral address slip with intentional address mismatch for Kasun). Never use real family documents.
2. **Privacy & Responsible AI Controls:**
   - Wire **"Delete My Data"** button (`api/delete-my-data.ts`) to wipe `users/{uid}` and all subcollections cleanly.
   - Verify Firestore rules (`firestore.rules`) are deployed in Firebase Console → Firestore → Rules.
   - Confirm every AI result shows appropriate disclaimers (*"Possible issue — confirm before visiting"*, *"Unverified — confirm with office"*).
3. **Mobile & Trilingual QA:**
   - Test on a real Android phone (Chrome) and iPhone (Safari): camera capture, `MediaRecorder` audio, PDF download, QR scan, and Tamil/Sinhala button wrapping.
   - Verify empty states, loading spinners, and friendly error messages (never raw JSON stack traces).
4. **Vercel Production Deploy:**
   - Import the GitHub repo in [vercel.com](https://vercel.com/).
   - Add all variables from `.env.local` in **Vercel → Project Settings → Environment Variables**.
   - Deploy and run 3 full dry runs on the **live production URL** (not localhost!).
5. **Submission Prep (by Thu 10 Dec evening):**
   - Record **≤ 3-minute demo video** on a real phone following the 9-beat outline in `build_plan_v3.md`.
   - Take **Google Antigravity screenshot** (+5 bonus) and attach **Gemini credits proof** (+5 bonus).
   - Write the submission with 2–3 real interview quotes + architecture diagram + list of AI tools used.

### Final Commit Checkpoint
```bash
git add .
git commit -m "chore: polish trilingual UX, add delete-my-data, synthetic demo assets, and deploy (Piece 7)"
git push
```
