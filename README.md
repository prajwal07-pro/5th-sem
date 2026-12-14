# Smart College Management System

Unified, real-time college management ecosystem connecting four operational roles (**Student**, **Teacher**, **Security Guard**, **Bus Driver**) across three React applications backed by a single Firebase project.

## Architecture

- **`class_companion/`** (Port `8080`) — Student Dashboard (live classes, attendance, timetable, assignments, bus tracking, gate pass requests, career events, announcements, complaints, focus mode, and AI study assistant).
- **`teacher-page/`** (Port `8081`) — Teacher Command Center (class status toggles, roll-call attendance, timetable editor, assignments, gate pass approvals, career hub, announcements, complaint resolution, and live bus map).
- **`sec-bus-dash/`** (Port `8082`) — Security & Driver Terminal (approved gate pass verification/logging for guards; GPS trip tracking for bus drivers).
- **`shared/`** — Canonical TypeScript types, department/semester normalization, and Firebase environment validation shared by all three apps.
- **`functions/`** — Firebase Cloud Functions v2 (server-side Groq AI endpoints `aiChat`, `aiQuiz`, `aiStudyAssistant` with Firebase ID token verification and rate limiting, plus `approveStaffAccount`).
- **`scripts/`** — Emulator-first development seeder (`seed-dev.mjs`) and idempotent schema migration tool (`migrate-schema.mjs`).

## Prerequisites

- **Node.js 20 LTS** (with `npm`)
- **Firebase CLI** (`npm install -g firebase-tools`) for local emulators and deploying rules/functions
- **Java 17+** (required by Firebase Local Emulator Suite for Firestore)

## Setup Instructions

### 1. Create a Firebase Project
1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a project.
2. Enable **Authentication** -> Sign-in method -> **Email/Password**.
3. Create a **Cloud Firestore** database.
4. Enable **Storage** (optional, for profile photos / submission attachments).
5. Register a **Web App** in Project Settings and copy the Firebase config values.

### 2. Configure Environment Variables
Copy the root template to `.env`:
```bash
cp .env.example .env
```
Fill in the required `VITE_FIREBASE_*` keys in `.env`. All three Vite apps read this single root `.env` file via `envDir: '..'`.

For AI features, set `GROQ_API_KEY` and `GROQ_MODEL` in `.env` (for local emulators) or via Firebase Functions secrets for production:
```bash
firebase functions:secrets:set GROQ_API_KEY
```
> Never prefix `GROQ_API_KEY` or `GOOGLE_APPLICATION_CREDENTIALS` with `VITE_`.

### 3. Install Dependencies
```bash
npm run install:all
```

### 4. Run Locally (with Firebase Emulators)
Terminal 1 — Start Firebase Emulators:
```bash
npm run emulators
```
Terminal 2 — Seed test accounts & sample data into the emulators:
```bash
FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npm run seed:dev
```
Terminal 3 — Start all three dashboards:
```bash
npm run dev
```

Application URLs:
- Student Dashboard: `http://localhost:8080`
- Teacher Dashboard: `http://localhost:8081`
- Security & Driver Dashboard: `http://localhost:8082`

## Creating Initial Staff Accounts (Production)
For security, newly registered `teacher`, `guard`, and `driver` accounts start with `accountStatus: "pending_approval"` and cannot sign in until approved:
1. Create the initial active faculty account in Firebase Console (Authentication + `users/{uid}` with `role: "teacher"`, `accountStatus: "active"`).
2. Subsequent staff registrations can be approved via the `approveStaffAccount` Cloud Function by an active faculty user.

## Deploying Rules, Indexes, and Functions
```bash
firebase deploy --only firestore:rules,firestore:indexes,storage,functions
```

## Schema Migration
Preview legacy-to-canonical normalization without modifying data:
```bash
npm run migrate
```
Apply changes after reviewing the dry-run output:
```bash
node scripts/migrate-schema.mjs --apply
```

## Camera & GPS Notes
- **Biometrics / Focus Camera**: Requires HTTPS or `localhost` and explicit user camera permission. Face verification compares descriptors only against the signed-in user's own `biometrics/{uid}` document; password authentication remains the primary identity boundary.
- **Driver GPS**: Uses `navigator.geolocation.watchPosition` (requires HTTPS or `localhost`). Browser tabs cannot reliably stream GPS in the background when minimized/locked on mobile OSes.

## Available Root Scripts
- `npm run dev` — Run all 3 dashboards concurrently
- `npm run dev:student` / `dev:teacher` / `dev:security` — Run individual dashboards
- `npm run build` — Production build for all 3 apps + Cloud Functions
- `npm run typecheck` — TypeScript check across all 3 apps + Cloud Functions
- `npm run lint` — ESLint across all 3 apps
- `npm run test` — Run unit tests across all 3 apps
- `npm run emulators` — Start Firebase Local Emulator Suite
- `npm run seed:dev` — Seed emulator database with fictional test data
