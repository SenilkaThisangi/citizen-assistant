# Ekawara

**Get it right before you go.** Know the exact route and documents for Sri Lankan government services, check physical documents for mismatches before leaving home, pre-fill printable forms from your wallet, and hand off a pre-verified counter token to the officer — in සිංහල, தமிழ், or English.

> Built for **AI Kasthiram, DevFest Sri Lanka 2026** — Track 1: Government Digitalisation. *(Not an official government app.)*

## Key Features
- **Smart-Routing Service Guide:** Wizard intake questions pick the exact route (e.g., Pensioner Bank Fingerprint route vs. GN Paper Form; Local Police Report vs. Police HQ Visa Clearance) with verified sources, conditional document rules (Nov 2025 marital status proof), official booking links, and district-matched local office notes. Unknown services fall back to Gemini with an **Unverified — confirm with office** badge.
- **My Journeys & Family Profiles:** Manage paperwork for parents and siblings (`Me`, `Thaththa`, `Kasun`) with live progress rings, deadline banners, and auto-spawned linked prerequisite journeys (Local Police Report → GN DS-4).
- **Document Wallet & Cross-Document Checker:** Client-side image compression (<150 KB), Gemini Vision extraction, auto-completing journey steps, deterministic Sri Lankan NIC normalisation (old `621234567V` = new `196212304567`), and cross-document name/address mismatch detection.
- **Pre-Filled Forms & PDF Export:** Auto-fills Form DS-4 and other applications from scanned wallet facts and exports printable A4 PDFs client-side (`pdf-lib`).
- **Read-Aloud (TTS):** One-tap audio playback in Sinhala, Tamil, and English for older users.
- **Pre-Verified Counter Token & Officer View (`/officer`):** Document-gated counter token (`QR` + 6-digit code + 1-click Demo Packet) with zero PII inside the QR.
- **Letter Explainer (`/letter`):** Snap a photo of an official letter for a plain summary, deadline, audio playback, and 1-tap journey start.
- **Admin Service Editor & Staff Roles (`/admin`):** Draft trilingual service guides from an official URL, pasted text, photo/PDF circular, or a blank form—then review and edit in a visual form with live citizen preview and Zod validation before publishing, plus manage Officer/Admin roles by email.

## Tech Stack (\$0 Free-Tier Architecture)
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS, `vite-plugin-pwa`, `i18next`, `react-hook-form`, `pdf-lib`, `qrcode`, `html5-qrcode`
- **Backend:** Consolidated Vercel Serverless router (`api/index.ts` → `api/_handlers/`) + shared Zod schemas & deterministic Sri Lanka rules (`shared/`)
- **Auth & Database:** Firebase Auth (Custom Claims RBAC + isolated Anonymous Demo sessions + Google) & Cloud Firestore (Spark Free Plan)
- **AI:** Google Gemini (`@google/genai`) for Vision, structured JSON, grounding fallback, and TTS

## Local Development
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Firebase Web config, Firebase Service Account credentials, and `GEMINI_API_KEY`.
3. Seed the 6 verified services, document types, and office notes to Firestore:
   ```bash
   npm run seed
   ```
4. Run the app (Vite serves both the PWA and `/api/*` locally):
   ```bash
   npm run dev
   ```

## Roles & Staff Access (Firebase Custom Claims)
Access to `/officer`, `/admin`, and their backing `/api/*` routes is enforced via Firebase Auth custom claims (`role: "officer" | "admin"`; everyone else defaults to `citizen`), both on the server (`api/_lib/auth.ts`) and in `firestore.rules`.

1. **Bootstrap your first Admin (one-time):** Sign in with Google once in the app, then run:
   ```bash
   npm run set-role -- --email you@example.com --role admin
   ```
   Sign out and sign back in with Google so Firebase refreshes your ID token with the `admin` claim.
2. **Add Officers or Admins in the UI:** Open `/admin` → **Staff & Roles**, enter the staff member's Google email (after they've signed in once), choose **Officer** or **Admin**, and click **Update Role**. Ask them to sign out and sign in again to pick up the new role.
3. **Demo Staff Accounts (for judging):** The login screen includes **Demo officer** and **Demo admin** buttons backed by dedicated Firebase accounts (`demo-officer`, `demo-admin`). Set `DISABLE_DEMO_ROLES=true` in Vercel environment variables to disable them in production.

## Synthetic Demo Data
All demo documents in `seed/demo/` and seeded profiles (`Nimali`, `Thaththa`, `Kasun`) are 100% synthetic and contain no real personal data.

## Credits
- Background pattern: Hero Patterns by Steve Schoger (CC BY 4.0)
- Built with Gemini API and Google Antigravity

