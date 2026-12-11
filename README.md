# TLA Digital Campus (demo)

A frontend-only demonstration of an academy management portal for Toronto Languages Academy, with three connected portals: **Admin**, **Teacher** and **Student**. All people, classes, fees and records are fictional and stored only in your browser. There is no backend, no real sign-in, and nothing is ever sent or charged. **This is not a production system.**

Build status: **all five phases are complete. Phase 5 (final QA and demo readiness) is awaiting review.** The demo is ready for a guided presentation. See [docs/DEMO_READINESS.md](docs/DEMO_READINESS.md), [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md), the [Phase 5 QA report](docs/qa/phase-5/QA_REPORT.md) and [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).

## Requirements

- Node.js 22.22 or newer (developed with Node 24.22, npm 11)
- For browser tests only: Playwright's Chromium (`npx playwright install chromium`, a one-time download)

## Run locally

```sh
npm ci          # install the exact versions from package-lock.json
npm run dev     # start the dev server, then open the URL Vite prints (usually http://localhost:5173)
```

To try the production build: `npm run build`, then `npm run preview`. To host it as a static site, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Nothing has been deployed.

## Commands

| Command                           | What it does                                                                                                                                                                                                                                                                               |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run dev`                     | Development server with hot reload                                                                                                                                                                                                                                                         |
| `npm run build`                   | Type-checks, then builds to `dist/`                                                                                                                                                                                                                                                        |
| `npm run preview`                 | Serves the built `dist/` folder                                                                                                                                                                                                                                                            |
| `npm run typecheck`               | Strict TypeScript check (`tsc -b`)                                                                                                                                                                                                                                                         |
| `npm run lint`                    | ESLint, including accessibility rules; fails on any warning                                                                                                                                                                                                                                |
| `npm run format` / `format:check` | Prettier write / check                                                                                                                                                                                                                                                                     |
| `npm run test`                    | Unit, store and UI tests (Vitest + jsdom). Runs with the host time zone forced to UTC                                                                                                                                                                                                      |
| `npm run test:e2e`                | Browser tests (Playwright, Chromium) at 1440px and 375px: workflows, scheduling rules, persona isolation and axe accessibility scans (`e2e/a11y.spec.ts`). Builds and serves the current code on port 4173. If that port is already in use, the run fails rather than testing an old build |

## Using the demo

- **Sign in with a demo account** on the entry page. Under _Explore the demo_, choose **Admin**, **Teacher** (Sofia Martinez) or **Student** (Emma Wilson) to fill in fictional details, then select **Sign in**. All demo accounts use the password `TLA-demo-2026` (addresses `admin@tla-campus.example`, `sofia.martinez@tla-campus.example`, `emma.wilson@tla-campus.example`). This is a presentation device, not authentication: the check runs in the browser and the password is never stored or sent. _Sign out_ in the avatar menu returns to the sign-in page and keeps all data.
- **Switch persona at any time** from the avatar menu at the top right. You can switch between the admin, any teacher and any student. All data is kept, and you land on that persona's overview. This is a presentation device, not authentication.
- **Demo label**: a "Demo environment" badge is always visible.
- **Reset**: select _Reset demo data_ on the sign-in page (or go to Admin → _Demo settings_ → _Reset demo data_) and confirm. This replaces all records (including activity and notifications) with fresh fictional data generated around today's date, and returns the personas to their defaults. Reset before every walkthrough.
- **Stale data**: sample data is generated around the day it was created. If it is more than 2 days old, a banner suggests a reset. Data is never reset automatically.
- **Admin portal**: the overview's quick actions and figures lead to each task. Every change (a new student, an enrolment, a booked or cancelled class, an approved request, a payment) is visible straight away in the affected teacher's and student's overviews. Conflicting bookings are blocked. Booking outside a teacher's working hours needs an explicit override. Payment reminders are simulated: nothing is sent.
- **Teacher Portal**: the overview shows the next lesson and the work waiting: lessons to complete and homework to review. Completing a lesson records attendance, topics, notes and optional homework and progress (an internal 1–5 rubric, not an exam score) in one step. A lesson can't be completed twice, before it starts, or by another teacher. Teachers can also review homework, record progress, browse their own students only, and edit their weekly hours. Changes that would leave a booked lesson outside those hours are refused, with the lessons listed. Teachers cannot move or cancel lessons. Online lessons show a simulated room reference, never a real meeting link.
- **Student Portal**: the overview puts the next lesson first, then homework due, feedback and progress; fees come last. Students can see their classes (with a simulated join for online lessons) and request a new time, either a suggested free slot or their own choice inside the teacher's hours, with a reason. The class only moves once the admin approves. Students can also submit homework as text (one submission, with a confirmation step) and read feedback, follow their progress (an internal 1–5 rubric with charts and a table), and view invoices and payments. Payments are read-only: there is no pay button.
- **Main demo journey**: Emma Wilson (student) and Sofia Martinez (teacher), Spanish Fluency A1. The sign-in shortcuts open these personas, and the persona menu tags both "demo journey". See [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).
- **Loading**: each screen is loaded on demand, and the rest of a portal is fetched in the background shortly after it opens.

## Project layout

```
src/
  app/          routes, navigation config, role guard, app singletons
  domain/       types and pure business rules (time zones, money, scheduling, invoices, access, metrics)
  data/         deterministic seed factory (injectable clock)
  services/     campusService: the only write path (async, atomic)
  store/        Zustand stores (campus data, persona) with versioned LocalStorage persistence; React hooks
  components/   ui/ (shadcn-style primitives), layout/ (shell, sidebar, switcher), common/ (shared pieces)
  features/     admin/, teacher/, student/, welcome/, shared/ screens
tests/          Vitest unit, store and UI tests
e2e/            Playwright browser tests
docs/           specification, build phases, demo script, readiness, deployment, status and QA reports (qa/)
```

## How the project is built

Work proceeds one phase at a time with Claude Code, following [docs/BUILD_PHASES.md](docs/BUILD_PHASES.md), with a review after each phase. [CLAUDE.md](CLAUDE.md) holds the standing repository instructions. [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) records what is done, decisions made, and real test results.

## Limitations

- Browser-local only: each browser or device has its own copy of the data, and clearing site data erases it.
- No real authentication, authorization, payments, e-mail or SMS. The role switcher and route guards only keep the demo views consistent.
- Business rules (rescheduling, availability, fees) are unvalidated assumptions. See [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md).
- Branding (forest green, ivory, gold and a text wordmark in the app) is provisional, pending the owner's approval. The sign-in page shows the academy logo the owner provided.
- Profile pictures are illustrated SVG portraits of fictional people, drawn in the app. No photos are used.
- Accessibility is checked with automated axe scans and a keyboard test (0 violations), but not with screen readers; this is not a WCAG conformance claim. Tested in Chromium only.
- Production backend, database and hosting choices are deliberately out of scope.
