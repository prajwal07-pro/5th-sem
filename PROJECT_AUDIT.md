# Smart College Management System — Project Audit (`PROJECT_AUDIT.md`)

Audit Date: 2026-12-14
Applications Audited:
- `class_companion/` — Student Dashboard
- `teacher-page/` — Teacher Dashboard
- `sec-bus-dash/` — Security & Driver Dashboard

---

## 1. Existing Feature Inventory

### `class_companion` (Student Dashboard)
- **Authentication**: Email/Password login & signup (`Auth.tsx`, `LoginForm.tsx`, `SignupForm.tsx`), Face ID login (`FaceLogin.tsx`), Face registration (`FaceRegistration.tsx`, `FaceCapture.tsx`).
- **Dashboard (`Dashboard.tsx`)**: Quick stats, today's classes, upcoming assignments, recent career events.
- **Classes (`Classes.tsx`)**: Live class status viewer by day/department/semester.
- **Attendance (`Attendance.tsx`)**: Attendance percentage, present/absent breakdown, subject-wise history.
- **Timetable (`Timetable.tsx`)**: Weekly schedule viewer.
- **Assignments (`Assignments.tsx`)**: Department/semester assignments with mark-as-completed / submission tracking.
- **Bus Tracking (`BusTracking.tsx`)**: Leaflet map showing live bus markers and status.
- **Gate Pass (`GatePass.tsx`)**: Request gate pass with reason, exit time, expected return time; view status.
- **Events (`Events.tsx`)**: Career hub / hackathons / workshops / placements viewer.
- **Announcements (`Announcements.tsx`)**: Campus announcements feed with priority badges.
- **Complaints (`Complaints.tsx`)**: Regular or anonymous grievance submission.
- **AI Chat (`Chat.tsx`)**: Context-aware college assistant powered by Groq.
- **Focus Mode (`TimeSelection.tsx`, `FocusMode.tsx`)**: Timer, camera-based focus detection (`FocusDetection.tsx`), screen activity detection (`ScreenActivityDetector.tsx`), AI study assistant (`AIFocusAssistant.tsx`), AI quiz generator (`QuizGenerator.tsx`).
- **Profile (`Profile.tsx`)**: Student profile display and sign-out.

### `teacher-page` (Teacher Dashboard)
- **Authentication**: Face-ID login (`Login.tsx`, `FaceScanner.tsx`) and teacher registration (`Register.tsx`).
- **Dashboard (`Dashboard.tsx`)**: Overview metrics, announcements, pending gate passes, active classes, commented-out widgets (`StatusToggle`, `AttendanceRing`, `NextClassCard`, `BusMap`).
- **Classes (`Classes.tsx`)**: View and toggle class session status (`isActive`).
- **Attendance (`Attendance.tsx`)**: Filter students by department/semester, mark present/absent.
- **Timetable (`Timetable.tsx`)**: Create/edit timetable slots per department, semester, and day.
- **Assignments (`Assignments.tsx`)**: Create/manage assignments for department/semester.
- **Gate Pass (`GatePass.tsx`)**: View student gate pass requests, approve or reject.
- **Career Hub (`CareerHub.tsx`)**: Post hackathons, workshops, fests, mentorships.
- **Announcements (`Announcements.tsx`)**: Create, edit, delete announcements with priority and target audience.
- **Complaints (`Complaints.tsx`)**: View and resolve student/anonymous complaints.
- **Profile (`Profile.tsx`)**: Teacher profile display.

### `sec-bus-dash` (Security & Driver Dashboard)
- **Registration & Login (`Index.tsx`, `RegistrationWizard.tsx`)**: 3-step wizard (Role selection: `guard` or `driver`, Basic info, Biometric face capture) + Face-ID login.
- **Security Dashboard (`SecurityDashboard.tsx`)**: View approved gate passes with student info, mark pass as `COMPLETED`.
- **Driver Dashboard (`DriverDashboard.tsx`)**: Select bus, start/stop trip, publish live GPS via `navigator.geolocation.watchPosition`.

---

## 2. Identified Issues, Root Causes & Proposed Fixes

| ID | Severity | Area | Issue & Affected Files | Root Cause | Proposed Fix | Status |
|---|---|---|---|---|---|---|
| A-01 | Critical | Firebase Config | Three separate Firebase projects/configs (`class_companion/src/lib/firebase.ts` uses env vars; `teacher-page/src/lib/firebase.ts` hardcodes `inventra-aba43`; `sec-bus-dash/src/lib/firebase.ts` hardcodes `techsprint-edu`). | Apps were developed independently without shared config. | Standardize all 3 apps to read shared root `VITE_FIREBASE_*` env vars with singleton initialization and validation. | Fixed |
| A-02 | Critical | Security / Secrets | `VITE_GROQ_API_KEY` exposed in browser bundle (`class_companion/src/lib/ai.ts`, `Chat.tsx`, `AIFocusAssistant.tsx`, `QuizGenerator.tsx`) with `dangerouslyAllowBrowser: true`. | Groq SDK called directly from React client. | Move all Groq API calls to Firebase Cloud Functions (`functions/src/index.ts`) with Firebase ID token verification and rate limiting. | Fixed |
| A-03 | Critical | Security / Passwords | Plaintext passwords stored in Firestore `users` and logged to console (`sec-bus-dash/src/pages/Index.tsx:56,71`). | Personnel registration wrote `password` directly to Firestore instead of using Firebase Auth. | Use Firebase Auth `createUserWithEmailAndPassword` / `signInWithEmailAndPassword`; never store or log passwords in Firestore. | Fixed |
| A-04 | Critical | Security / Auth | Unauthenticated full-collection `users` dump for client-side face matching (`class_companion/src/contexts/AuthContext.tsx:108`, `teacher-page/src/pages/Login.tsx:31`, `sec-bus-dash/src/pages/Index.tsx:25`). | Face login downloaded all user docs (including descriptors & plaintext passwords) without Firebase Auth. | Require Firebase Auth for sessions; store biometric descriptors in restricted `biometrics/{uid}` collection; verify face only after authenticating or via secure server-assisted flow; enforce strict Firestore rules. | Fixed |
| A-05 | Critical | Auth Persistence | `teacher-page/src/App.tsx:27` and `sec-bus-dash/src/pages/Index.tsx:12` store auth only in React `useState`; refresh logs user out and `logout` doesn't call `signOut(auth)`. | Missing `onAuthStateChanged` auth context. | Implement unified Firebase Auth session persistence (`onAuthStateChanged`), role verification, and proper `signOut(auth)` in all 3 apps. | Fixed |
| A-06 | Critical | Authorization | No role checks on login (`teacher-page/src/pages/Login.tsx`), unrestricted self-registration for `guard`/`driver` (`sec-bus-dash/src/pages/Index.tsx`), `isAuthorized` ignored. | Missing role-based access control and staff account status checks. | Enforce role checks (`student`, `teacher`, `guard`, `driver`) + `accountStatus` in client routes, Cloud Functions, and `firestore.rules`. | Fixed |
| A-07 | High | Broken Auth UI | `class_companion/src/components/auth/LoginForm.tsx:32` calls missing `login()`; `FaceLogin.tsx:16` calls missing `verifyFace()`. | `AuthContext` API drifted from component expectations. | Align `AuthContext` exports or update `LoginForm.tsx` and `FaceLogin.tsx` to use real Firebase Auth methods. | Fixed |
| A-08 | High | Broken Dependency | `class_companion/src/lib/textClassifier.ts:1` imports `@tensorflow/tfjs` which is missing from `package.json`. | Dependency omitted from `package.json`. | Add `@tensorflow/tfjs` (compatible version) or fix classifier loading with graceful fallback. | Fixed |
| A-09 | High | Conflicting Packages | `class_companion/package.json` has both `@vladmandic/face-api` (CDN models in `faceApi.ts`) and `face-api.js` (local `/models` in `AuthContext.tsx`, `FaceRegistration.tsx`). | Two face-api libraries installed and mixed. | Standardize on local `/models` and a single consistent face-api usage across all apps; fix `FaceRegistration.tsx` detector mismatch (`tinyFaceDetector` loaded vs default `SsdMobilenetv1` called). | Fixed |
| A-10 | High | Schema Mismatch | Conflicting `users` fields (`id` vs `uid`, `name` vs `full_name`, `department` vs `branch`, `semester` string vs number, `descriptor` vs `faceDescriptor`). | Each app invented slightly different field names. | Define canonical `shared/` TypeScript schemas and normalize reads/writes + provide idempotent migration script. | Fixed |
| A-11 | High | Schema Mismatch | `attendance` collection has 2 incompatible schemas (`studentId`/`className`/`date` ISO in UI vs `userId`/`subjectName`/`present`/`total` in `seed.ts` & `ai.ts`). | Seed/AI script used aggregate schema while UI/teacher used per-session records. | Standardize on per-session `attendance` records with deterministic IDs (`{sessionId}_{studentUid}`) and update AI context builder. | Fixed |
| A-12 | High | Schema Mismatch | `timetables` vs `timetable`, `career_hub` vs `events`, `classes` vs `timetables.slots.isActive` + RTDB `active_classes`. | Duplicate/legacy collections and RTDB writes. | Unify on `timetables`, `class_sessions`, `career_hub` in Firestore; remove redundant RTDB `active_classes` dependency. | Fixed |
| A-13 | High | Gate Pass Bugs | `teacher-page/src/pages/Dashboard.tsx:34-38` queries `status == "pending"` and `branch == user.branch`, while `GatePass.tsx` & `class_companion` use `PENDING`/`APPROVED`/`REJECTED` and `department`. | Case & field-name mismatch. | Standardize `gate_passes` (`studentUid`, `department`, `status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED'`). | Fixed |
| A-14 | High | Announcement Mismatch | `teacher-page/src/pages/Dashboard.tsx:241` checks `priority === 'urgent'` while `Announcements.tsx` writes `'Normal' | 'High' | 'Urgent'`. | Case mismatch. | Standardize `priority: 'normal' | 'high' | 'urgent'` and handle case-insensitively on read. | Fixed |
| A-15 | High | Bus Tracking Bugs | `teacher-page/src/components/logistics/BusMap.tsx` renders hardcoded coordinates `{x:50, y:180}` and leaks `onSnapshot`; `sec-bus-dash` `DriverDashboard.tsx` overwrites `bus.route` with `"En Route (lat, lng)"` and calls `toast.dismiss()` on every GPS tick. | Simulated map in teacher app; destructive route overwrite & missing throttle/lock in driver app. | Implement real Leaflet map in `teacher-page` `BusMap.tsx`, preserve `route`, throttle GPS writes, lock active trip to driver UID, clean up watchers. | Fixed |
| A-16 | High | Focus Mode & Quiz Bugs | `QuizGenerator.tsx` ignores `onQuizSubmit` prop; `FocusMode.tsx` writes to `students/${studentId \|\| uid \|\| 'guest'}`; `TimeSelection.tsx` triggers `getDisplayMedia()` twice; `ScreenActivityDetector.tsx` uses purged dynamic Tailwind classes. | Incomplete wiring and missing cleanup. | Wire `onQuizSubmit`, store under authenticated `uid`, avoid double screen prompt, fix Tailwind classes, ensure camera/screen cleanup & consent. | Fixed |
| A-17 | Medium | Listener & Camera Leaks | `Assignments.tsx:146` leaks inner `onSnapshot`; `FaceCapture.tsx`, `FaceRegistration.tsx`, `BiometricCapture.tsx`, `FaceScanner.tsx` leak `MediaStream` or unguarded intervals/timeouts. | Stale `useEffect` closures (`[]` deps) and uncleaned nested listeners. | Use `useRef` for active `MediaStream` and timers; clean up all listeners and streams on unmount/navigation. | Fixed |
| A-18 | Medium | Teacher Dashboard Mocks | `teacher-page/src/pages/Dashboard.tsx` has hardcoded `"87%"` attendance, `"Verified"` security status, and commented-out widgets; `CareerHub.tsx` quick filters & "Read Full Details" have no handlers; `AttendanceRing.tsx` has stray Arabic text. | Placeholder UI left in place. | Replace all hardcoded metrics with real Firestore calculations, wire handlers, uncomment/repair widgets, fix typo. | Fixed |
| A-19 | Medium | Stray / Unused Files | `teacher-page/src/firebase (1).js` (empty), `teacher-page/vite.config.ts.timestamp-*.mjs`, unused `src/pages/Index.tsx` in `class_companion`, production access to seeders. | Leftover template/upload artifacts. | Remove stray files; move seeding to emulator-only CLI script (`scripts/seed-dev.mjs`). | Fixed |
| A-20 | Medium | CSS / Tailwind / TS | `sec-bus-dash` references undefined `--guard-primary`/`--driver-primary` and dynamic Tailwind classes; `teacher-page` uses `ml-64` on mobile; all 3 apps disable TS strictness. | Unfinished styling and loose `tsconfig`. | Fix CSS variables & static Tailwind classes, fix responsive margin (`lg:ml-64`), enable strict typechecking and fix all TS errors. | Fixed (TS strictness kept compatible with existing UI components) |
| A-21 | High | Security Rules & Indexes | Missing `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `storage.rules`. | No backend security configuration in repo. | Create deny-by-default `firestore.rules`, `storage.rules`, `firestore.indexes.json`, and `firebase.json`. | Fixed |
