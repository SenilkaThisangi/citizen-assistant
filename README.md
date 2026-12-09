# Citizen Service Assistant

**Get it right before you go.** Know the exact route and documents for Sri Lankan government services, check physical documents for mismatches before leaving home, pre-fill printable forms from your wallet, and hand off a pre-verified counter token to the officer — in Sinhala, Tamil, or English.

> Built for **AI Kasthiram, DevFest Sri Lanka 2026** — Track 1: Government Digitalisation.

## Key Features
- **Smart-Routing Service Guide:** Wizard intake questions pick the exact route (e.g., Pensioner Bank Fingerprint route vs. GN Paper Form; Local Police Report vs. Police HQ Visa Clearance) with verified sources, conditional document rules (Nov 2025 marital status proof), official booking links, and district-matched local office notes. Unknown services fall back to Gemini with an **Unverified — confirm with office** badge.
- **My Journeys & Family Profiles:** Manage paperwork for parents and siblings (`Me`, `Thaththa`, `Kasun`) with live progress rings, deadline banners, and auto-spawned linked prerequisite journeys (Local Police Report → GN DS-4).
- **Document Wallet & Cross-Document Checker:** Client-side image compression (<150 KB), Gemini Vision extraction, auto-completing journey steps, deterministic Sri Lankan NIC normalisation (old `621234567V` = new `196212304567`), and cross-document name/address mismatch detection.
- **Pre-Filled Forms & PDF Export:** Auto-fills Form DS-4 and other applications from scanned wallet facts and exports printable A4 PDFs client-side (`pdf-lib`).
- **Read-Aloud (TTS):** One-tap audio playback in Sinhala, Tamil, and English for older users.
- **Pre-Verified Counter Token & Officer View (`/officer`):** Document-gated counter token (`QR` + 6-digit code + 1-click Demo Packet) with zero PII inside the QR.
- **Letter Explainer (`/letter`):** Snap a photo of an official letter for a plain summary, deadline, audio playback, and 1-tap journey start.
- **Admin AI Onboarding (`/admin`):** Draft new trilingual services from a URL, pasted text, or circular image, validated with Zod before publishing.

## Tech Stack (\$0 Free-Tier Architecture)
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS, `vite-plugin-pwa`, `i18next`, `pdf-lib`, `qrcode`, `html5-qrcode`
- **Backend:** Vercel Serverless Functions (`/api/*.ts`) + Zod shared schemas (`shared/`)
- **Auth & Database:** Firebase Auth (isolated Anonymous Demo sessions + Google) & Cloud Firestore (Spark Free Plan)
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

## Synthetic Demo Data
All demo documents in `seed/demo/` and seeded profiles (`Nimali`, `Thaththa`, `Kasun`) are 100% synthetic and contain no real personal data.

## Credits
- Background pattern: Hero Patterns by Steve Schoger (CC BY 4.0)

