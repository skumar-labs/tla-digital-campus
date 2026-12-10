# Implementation status

Phase 2 (Admin portal) is implemented and verified, and is awaiting owner review. Phase 3 has not started.

| Phase | Status | Verification |
|---|---|---|
| 0 Plan | Done (approved 2026-12-09) | Planning only |
| 1 Foundation | Done (committed at owner request) | typecheck, lint, format, 211 unit/UI tests, build, 7 browser tests: all passing |
| 2 Admin | Done, awaiting review (2026-12-10) | typecheck, lint, format, 296 unit/UI tests, build, 18 browser tests: all passing (details below) |
| 3 Teacher | Pending | Not run |
| 4 Student integration | Pending | Not run |
| 5 QA | Pending | Not run |

## Launch locally

```sh
npm ci
npm run dev        # open the URL Vite prints, usually http://localhost:5173
```

## Phase 2: Admin portal

All admin screens are built, and the "Soon" tag is gone from every admin navigation item. Teacher and student screens planned for Phases 3 and 4 are still labelled placeholders. No Phase 3 or 4 screens were started.

### Routes
| Route | What it does |
|---|---|
| `/admin` | Founder greeting, 6 quick actions (Register student, Create enrolment, Schedule class, Review requests, Create invoice, Record payment) and 6 derived figures, each linking to a pre-filtered list. A "Needs attention" card lists pending reschedules and overdue invoices. Next 5 classes open a class-details dialog. Also shows enrolments by language and recent activity |
| `/admin/students` | Directory with search and filters for status, language and course, plus sorting, all kept in the URL. Shows a "Showing X of Y" count, a table at md and up and cards on mobile, and an empty state with "Clear filters" |
| `/admin/students/new` | Registration form (React Hook Form + Zod) with inline errors and duplicate-e-mail rejection, both live and from the domain. `?returnTo=enrol` continues straight into the enrolment wizard |
| `/admin/students/:studentId` | Profile showing upcoming classes, attendance, homework and balance. Sections for enrolments, upcoming and previous classes (each opens the class dialog), goals, progress, homework, invoices and payments. Actions: Edit profile, New enrolment, Schedule class, Create invoice, and "Record payment" for each unpaid invoice |
| `/admin/enrol` | 6-step wizard: student → course (grouped by language) → qualified teacher → terms (start date, agreed fee in CAD, optional invoice with a due date) → schedule (first date and time, weekly repeat of 1–8, format, live conflict preview) → review. The review dry-runs the real command, then "Confirm enrolment" commits the enrolment, its classes and any invoice in one atomic update |
| `/admin/teachers` | Card directory with search and filters for language and status. "Add teacher" dialog; new teachers get default weekday availability of 09:00–17:00 |
| `/admin/teachers/:teacherId` | Workload figures, availability editor (add or remove windows, live overlap validation, weekly hours, Discard or Save), upcoming classes, assigned students, and an edit dialog |
| `/admin/courses` | Filters for language and status (default Active), add and edit dialogs, and Archive or Restore with a confirmation |
| `/admin/calendar` | Week grid (at md and up) or agenda view (mobile, or `view=agenda`), with Previous, Today and Next. Filters for teacher, language, course and status; state is kept in the URL. Includes "Schedule class". Selecting a class opens details, where you can edit or reschedule it (with a live conflict check and an optional availability override) or cancel it (reason required, confirmation required) |
| `/admin/requests` | Keyboard-navigable tabs (Pending, Approved, Declined, All) with counts. Each pending request shows a live validity check. Approve takes an optional note and an availability override; Decline requires a reason |
| `/admin/payments` | Fee summary (collected this month, outstanding, overdue). Invoices tab with search and filters for status (including "unpaid") and student, plus a payment history tab. Invoice details via `?invoice=`. Create invoice, Record payment (partial or full, duplicate-safe), and a simulated reminder with confirmation that clearly states nothing is sent |

### Domain commands added (pure; the service applies their ChangeSet atomically)
- `students.ts`: `createStudent`, `updateStudent`.
- `teachers.ts`: `createTeacher`, `updateTeacher` (profile, status and availability), `validateAvailabilityWindows`.
- `courses.ts`: `createCourse`, `updateCourse`, `setCourseArchived`.
- `enrolment.ts`: `validateEnrolmentChoice`, `createEnrolment` (the enrolment plus optional classes and an optional invoice).
- `sessions.ts`: `planSessions` (dry-run preview), `scheduleSessions`, `rescheduleSessionByAdmin`, `cancelSession`.
- `reschedule.ts`: `checkRescheduleProposal`, `approveRescheduleRequest`, `declineRescheduleRequest`.
- `billing.ts`: `nextInvoiceReference`, `createInvoice`, `recordPayment`, `sendPaymentReminder` (simulated).

`campusService` wraps each of these. It is still the only write path, and every command checks that the acting persona is the admin. Screens preview outcomes by running the same pure command against the current state without applying it, so what the preview shows is exactly what will be booked.

Shared UI added: `Field`, `DomainErrorAlert`, `useCommand` (blocks double submits, shows success and error toasts, inline errors), `StatusBadges`, `fieldAria`, and clickable `SessionList` rows. The schedule controls and preview are shared by the wizard, the "Schedule class" dialog and the class-details dialog.

### Phase 2 decisions and assumptions
- **No price list:** the spec defines none, so the fee is agreed per enrolment in the wizard, and invoices are created only when requested (in the wizard or with "Create invoice").
- **Teacher qualifications** are represented by the languages they teach plus a free-text bio.
- **Student status** cannot leave "active" while the student still has future scheduled classes. The error lists those classes.
- **Teacher changes** that would strand future classes are rejected, with the affected classes listed. This covers deactivating a teacher, dropping a language that an upcoming class needs, and narrowing availability so that it no longer covers a class. Classes already booked with an admin override do not block an availability edit.
- **Course edits:** the language is locked once any enrolment exists. The duration is locked, and a format that upcoming classes use cannot be removed, while future classes are scheduled. Archiving hides a course from new enrolments only. Existing enrolments and classes are kept, and the confirmation says how many are affected.
- **Admin moves a class directly:** any pending request for that class is declined automatically, with a note.
- **Approving one request** declines any other pending request for the same class.
- **Cancelling a class** auto-declines its pending requests, as decided in Phase 0. A reason is required.
- **Started, completed or cancelled classes** cannot be moved or cancelled.
- **The availability override** is an explicit checkbox. It never permits a double-booking.
- **Reminders** only add an activity entry and an in-app notification tagged "Simulated · not sent". Nothing leaves the browser.

## Phase 1: what was built

### Screens and routes
| Route | State |
|---|---|
| `/` | **Built.** Welcome page: choose the Admin persona, a teacher or a student; "Continue" as the last persona |
| `/admin` | **Built (read-only overview).** Founder greeting and 6 figures derived from data (active students, classes today and this week, pending requests, outstanding fees and overdue count, collected this month); next 5 classes; active enrolments by language; recent activity |
| `/teacher` | **Built (read-only overview).** Classes today, awaiting completion, homework to review, my students; today / awaiting completion / coming up lists |
| `/student` | **Built (read-only overview).** Next class, homework to do, balance due, feedback received; upcoming classes; latest feedback |
| `/{admin,teacher,student}/notifications` | **Built.** Persona-scoped list, All/Unread filter, mark one or all as read, links, "Simulated · not sent" tag support. Reached from the bell icon |
| `/admin/settings` | **Built.** Seed reference date, freshness, confirmed reset, stored record counts, about-the-demo notes |
| Admin: `students`, `students/new`, `students/:studentId`, `enrol`, `teachers`, `teachers/:teacherId`, `courses`, `calendar`, `requests`, `payments` | **Placeholder (Phase 2).** Labelled "Not built yet · planned for Phase 2". No controls |
| Teacher: `schedule`, `students`, `students/:studentId`, `homework`, `availability` | **Placeholder (Phase 3)** |
| Student: `classes`, `classes/:sessionId`, `homework`, `progress`, `payments` | **Placeholder (Phase 4)** |
| `*` | Not-found page |

Placeholder items show a quiet "Soon" tag in the sidebar.

### Shell and navigation
- Desktop sidebar (forest green, gold active indicator) and a mobile/tablet drawer below 1024px. The drawer is an accessible dialog with a focus trap that closes on Escape and on navigation.
- The top bar has breadcrumbs (with parent links on detail screens), a "Demo environment" badge (on its own strip on mobile), a notification bell with an unread count, and an avatar/persona menu.
- **Persona switcher:** switches instantly between the admin, all 3 teachers and all 12 students. It keeps all data and goes to that persona's overview, with a confirmation toast. It also links to Demo settings and back to persona selection.
- **Route guard:** with no persona chosen it redirects to `/`. A portal that doesn't match the persona redirects to the persona's own overview, with an explanatory toast. This is a navigation aid, not security.
- There is a skip-to-content link and a route error boundary that shows the error and offers Reload and Back to start.

### Design system
- Tokens live in [src/index.css](../src/index.css): forest `#173B35`, ivory `#FAF7F0`, gold `#D6A35C` (accents, borders and focus rings only), white, charcoal `#23272A`, plus a gold-ink text tone, a muted tone and success/warning/danger/info pairs. Radii, two shadow levels, and reduced-motion support are defined there too.
- Type: Inter (UI) and Source Serif 4 (wordmark and page titles). Both are self-hosted, so no external font requests are made.
- Components:
  - **ui/** (shadcn new-york style on `radix-ui`): Button, Card, Badge, Input, Textarea, NativeSelect, Label, Dialog, AlertDialog, Sheet, DropdownMenu, Table, Separator, Skeleton, Avatar (initials only), Toaster (sonner).
  - **common/**: PageHeader, StatCard (optionally linked), SessionList with status badge, EmptyState, ErrorState, LoadingState, PlannedScreen, ResetDemoDialog.
- **Contrast check (WCAG AA, computed):** every text and background pair used passes. Examples: muted text on ivory 6.24:1, demo badge 6.07:1, white on forest 12.26:1, sidebar muted text 7.07:1. Raw gold on ivory is 2.12:1, which fails, so gold is never used for text.

### Architecture
- **`src/domain/`:** pure and framework-free.
  - `types.ts` defines every entity: Student, Teacher (with AvailabilityWindow), Course, Enrolment, ClassSession (attendance, notes, cancellation), RescheduleRequest, Homework (assignment plus its single text submission and review), ProgressEntry, Invoice, Payment, Notification, ActivityEvent, DemoSettings.
  - `result.ts` has the typed `DomainError`.
  - `changes.ts` has `ChangeSet`, `CommandContext` and `applyChangeSet`.
  - `time.ts` handles Toronto conversions with DST gap and overlap rejection.
  - `money.ts` handles integer cents, CAD formatting and string-based dollar parsing.
  - `scheduling.ts` has overlap, availability, mode and duration checks, the admin availability override (warning, never a double-booking), and weekly recurrence.
  - `invoices.ts` derives status and balance and validates payments, including duplicate `clientRequestId`.
  - `access.ts` handles persona scoping.
  - `metrics.ts` derives the admin, teacher and student overviews.
  - `notifications.ts` holds the first commands: mark one or all notifications read.
  - `demo.ts` has the stale-seed check and a structural validator for persisted data.
- **`src/data/seed.ts`:** `createSeed(clock)` is deterministic for a given Toronto date.
- **`src/services/campusService.ts`:** the only write path. It is async, resolves the acting persona, runs a pure command, and applies its ChangeSet in a single store update, so changes are atomic. A failed command changes nothing. `resetDemo()` lives here too.
- **`src/store/`:**
  - `campusStore` is a normalized Zustand store persisted under `tla-demo-state`, version 1.
  - `personaStore` is persisted under `tla-demo-persona`.
  - `hooks.ts` gives React access through a context, so screens never touch persistence and tests inject isolated stores and a fixed clock.
- **Persistence rules:** valid saved data is always restored and never overwritten. Malformed JSON, structurally invalid data or an unknown schema version are replaced with a fresh seed, and a toast explains why. The first-run seed is saved immediately.

### Seed data (fictional, regenerated around today's Toronto date)
- **People:** 3 teachers, each with weekday and weekend windows; 12 students (10 active, 1 paused, 1 completed), all with `@example.com` addresses and no phone numbers.
- **Courses:** 9 active variants plus 1 archived (Spanish Summer Intensive, still referenced historically).
- **Records:** 12 enrolments; 34 classes between 14 days ago and 14 days ahead, including 3 today, 1 cancelled, 1 absent, and in-person and online modes; 3 reschedule requests (pending, approved, declined); 7 homework items (assigned, submitted, reviewed); 11 progress entries; 13 invoices (paid, open, partial, overdue, and overdue and part-paid); 10 payments; 13 notifications; 4 activity events.
- **Demo journey (Emma Wilson ↔ Sofia Martinez, Spanish Fluency A1):**
  - Completion demo: `ses-emma-completion-demo` on the previous weekday at 16:00, scheduled and already started.
  - Reschedule demo: a separate `ses-emma-reschedule-demo` 3 days ahead. Day +4 at 15:00 is guaranteed free.
  - An open invoice (`inv-emma-current`), an assigned homework item, and 3 progress entries.
  - For the reminder step: Diego's overdue invoice (`inv-diego-pte`).
  - For the admin queue: Arjun's pending request, which stays approvable.
- Tests prove the seed has no double-booking, every class sits inside its teacher's availability with the right duration and mode, and every reference resolves. They run at 11 reference instants: each weekday, both 2026 DST days, New Year, and late evening.

## Phase 2 verification results (actual, 2026-12-10, Windows 10, Node 24.22.0)

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | Pass, 0 errors |
| Lint (including jsx-a11y) | `npm run lint` (`--max-warnings=0`) | Pass, 0 problems |
| Formatting | `npm run format:check` | Pass |
| Unit / service / UI tests | `npm run test` | **17 files, 296 tests passed**. Passed 5 runs in a row after the timeout fix below |
| Production build | `npm run build` | Pass. Warning: one JS chunk of 876.7 kB (259.8 kB gzip), above Vite's 500 kB advisory |
| Browser tests | `npm run test:e2e` | **18 passed, 2 skipped by design** (the mobile-only drawer tests on the desktop project). Chromium at 1440px and 375px, browser time zone Asia/Tokyo, clock fixed at 2026-12-09 10:00 Toronto |

New tests in Phase 2:
- **`tests/domain/admin-commands.test.ts` (41 tests):**
  - Student creation, duplicate e-mails, and the status rules.
  - Teacher availability overlap and stranded-class checks.
  - Course duplicates, edit locks, and archiving (existing enrolments kept, new enrolments blocked).
  - Atomic enrolment (with classes and an invoice, all or nothing).
  - Recurring scheduling with conflicts and the override.
  - Admin reschedule, which closes pending requests.
  - Cancel, which auto-declines requests and rejects started classes.
  - Approve and decline, including stale re-checks and sibling requests.
  - Invoice references.
  - Partial and final payments, overpayment, and duplicate submissions.
  - Simulated reminders.
- **`tests/services/service-access.test.ts` (additions):**
  - The enrolment commits atomically and survives a store reload.
  - Admin commands are refused for a teacher persona.
- **UI tests on real routes in jsdom:**
  - Students: directory, filters, registration, validation, duplicates, profile and edit (8).
  - Teachers and dashboard: directory, add, availability editing, quick actions and filtered links (10).
  - Courses (4), enrolment wizard (3), calendar (7), requests (4), payments (4).
  - Cross-portal (2): changes made by the admin appear in the teacher and student overviews.
- **`e2e/admin.spec.ts` (6 tests × 2 viewports):**
  - Register → enrol with a weekly schedule → reload → visible in Sofia's and the new student's portals.
  - Approve Arjun's request.
  - Emma pays in two parts until her balance is $0, and Diego gets a simulated reminder.
  - Cancel a class from the calendar with a confirmation.
  - No horizontal overflow on 11 admin routes.
  - Mobile drawer → register with validation.

Issues found and fixed during verification:
- **Unit-test timeouts:** under load, 1 run in 3 timed out route-level UI tests at Vitest's 5 s default. I raised `testTimeout` to 30 s and Testing Library's `asyncUtilTimeout` to 5 s, and documented both settings in the config. No assertions changed.
- **Stale preview server:** Playwright no longer reuses a server already on port 4173 (`reuseExistingServer: false`). If the port is busy, `--strictPort` makes the run fail loudly instead of testing an old build.
- **Accessible names:** they differed between jsdom and Chromium, so the row and tab buttons now have explicit `aria-label`s.
- **Enrolment wizard:** the first-class date field could not be cleared. Clamping now happens only when moving from Terms to Schedule.
- **Wording:** "a active" became "an active", and the dashboard quick action became "Review requests" so it no longer wraps to 3 lines at 1440px.

**Visual review:** screenshots were captured at 1440×900, 768×1024 and 375×812 (45 in total) of:
- The dashboard.
- The student directory, a student profile and the registration form with validation errors.
- The enrolment schedule step showing a conflict.
- The teacher directory and the availability editor.
- Courses.
- The calendar week view and the class-details dialog.
- The requests page and the approve dialog.
- Payments, invoice details and the record-payment dialog.

No horizontal overflow and no console errors were found at any size. I inspected a sample of desktop, tablet and mobile captures by eye; the rest were checked automatically only.

## Phase 1 verification results (actual, 2026-12-09, Windows 10, Node 24.22.0)

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | Pass, 0 errors |
| Lint (including jsx-a11y) | `npm run lint` (`--max-warnings=0`) | Pass, 0 problems |
| Formatting | `npm run format:check` | Pass |
| Unit / store / UI tests | `npm run test` | **8 files, 211 tests passed**, no React warnings in output |
| Production build | `npm run build` | Pass. Warning: one JS chunk is 607 kB (189 kB gzip), above Vite's 500 kB advisory |
| Browser tests | `npm run test:e2e` | **7 passed, 1 skipped by design** (mobile-drawer test on the desktop project), Chromium, 1440px and 375px, browser time zone Asia/Tokyo |

Unit and UI test coverage:
- **Time** (`tests/domain/time.test.ts`): nonexistent 2026-03-08 02:30 and ambiguous 2026-11-01 01:30 are rejected; a 15-minute round-trip sweep across both DST days; 23- and 25-hour days; late-evening Toronto dates.
- **Money:** float-free parsing and summing.
- **Scheduling:** conflicts, touching endpoints, the excluded session, past times, duration, mode, qualification, inactive teacher, the availability override and its warning, override never bypassing a double-booking, and weekly recurrence keeping 18:00 Toronto time across both DST changes with atomic failure.
- **Invoices and payments:** status precedence; payment validation for zero, negative, fractional, excessive and duplicate amounts, already-paid invoices and future dates.
- **Dashboard metrics:** exact derived figures.
- **Seed:** integrity and determinism.
- **Store:** first-run save, restore without overwrite, corrupt, invalid and incompatible data, atomic single update.
- **Persona:** persistence, invalid fallback, switching leaves data untouched.
- **Reset:** clears changes and activity and restores personas.
- **Persona scoping and service:** commands refused without a persona, failed commands leave state unchanged.
- **UI** (real routes in jsdom):
  - Welcome and portal entry.
  - Route guards and not-found.
  - Every route renders for its persona, 27 routes in all.
  - Active nav state, the placeholder label and breadcrumbs.
  - Switching admin → student and teacher → teacher.
  - Notifications unread count and mark read.
  - Persistence across remount.
  - Reset cancel and confirm.
  - The stale-data banner.

Browser test coverage (`e2e/foundation.spec.ts`): persona entry; Toronto date shown while the browser is in Tokyo; persona switch; reload persistence; deep-link redirect; no console errors; mobile drawer; reset confirmation; no horizontal overflow on the three overviews.

**Visual review:** screenshots were captured and inspected at 1440×900, 768×1024 and 375×812 for the welcome page, the three overviews, settings, a placeholder, the persona menu, notifications, the drawer and the reset dialog.

Issues found and fixed:
- Mobile overflow of 121px from implicit grid columns.
- Class names over-truncated on mobile.
- Colliding bullets on tablet.
- A truncated sidebar label.
- Today's class duplicated under "Upcoming".

Full-page captures show the sticky header mid-page. That is a capture artifact; a viewport capture confirmed the header is correct.

## Installed versions (exact, pinned in package-lock.json)

Runtime:
- react 19.3.1, react-dom 19.3.1, react-router 8.5.4
- zustand 5.1.0, zod 4.6.7, react-hook-form 7.93.0, @hookform/resolvers 7.0.12
- date-fns 4.4.0, date-fns-tz 3.2.0
- recharts 3.11.3, lucide-react 1.89.0, sonner 2.0.8
- radix-ui 1.8.4, class-variance-authority 0.7.1, clsx 2.1.1, tailwind-merge 3.7.3
- @fontsource-variable/inter 5.3.1, @fontsource-variable/source-serif-4 5.3.2

Development:
- vite 8.4.2, @vitejs/plugin-react 6.3.1, typescript 6.0.3
- tailwindcss 4.3.5, @tailwindcss/vite 4.3.5, tw-animate-css 1.4.0
- eslint 9.39.5, @eslint/js 9.39.5, typescript-eslint 8.75.0, eslint-plugin-react-hooks 7.1.1, eslint-plugin-react-refresh 0.5.8, eslint-plugin-jsx-a11y 6.10.2, eslint-config-prettier 10.2.0, globals 17.15.0, prettier 3.10.2
- vitest 5.1.2, jsdom 31.0.1, @testing-library/react 16.3.3, @testing-library/dom 10.4.2, @testing-library/jest-dom 8.0.0, @testing-library/user-event 14.6.14
- @playwright/test 1.65.2 (Chromium downloaded by `npx playwright install chromium`)
- @types/react 19.3.3, @types/react-dom 19.3.0, @types/node 26.6.11

**Phase 2 added no dependencies.** It is the first phase to use react-hook-form, @hookform/resolvers and zod (admin forms). recharts is still unused until the Phase 4 progress chart.

## Decisions and assumptions
All Phase 0 decisions stand:
- Git is initialized. Commits are made only when the owner asks; Phase 1 was committed on request, and Phase 2 is **not committed**.
- The admin can override availability with a warning, but double-booking is always blocked.
- Invoice status precedence is paid → overdue → partial → open.
- Emma's completion lesson is on the previous weekday.
- Stale-seed banner after 2 days, and no automatic reseed.
- There is no student pay button.
- One Emma/Sofia demo chain is used throughout.
- Cancelling a session auto-declines its pending requests (to be built in Phase 2).
- Payments carry a `clientRequestId`.
- A lightweight activity log, labelled as not an audit trail.
- The founder's name appears only in the admin greeting.

Added in Phase 1:
- **Branding source:** the public website's text was reachable, but its colours and fonts could not be read, so the approved provisional palette is used. Course names match the site and the spec. No site copy, taglines or logo were reused.
- **Teacher availability** includes weekend windows. This is fictional and keeps "today" scenarios available on any day.
- **Admin persona** is labelled "Academy admin". "Khushboo" appears only in the dashboard greeting.
- **Overviews show real derived data** (read-only) rather than empty shells, so Phase 1 already demonstrates that the portals share one data set.

## Deviations from the approved plan
- **Newer majors than planned:** Vite 8, React Router 8, Vitest 5, Zod 4.
- **TypeScript 6.0.3, not 7.x:** typescript-eslint supports only TypeScript below 6.1.
- **ESLint 9.39.5, not 10:** eslint-plugin-jsx-a11y does not support ESLint 10 yet. npm flags ESLint 9 as no longer supported upstream. Revisit when jsx-a11y adds ESLint 10 support.
- **Time-zone offsets come from `Intl` directly.** `date-fns-tz` 3.2.0 `getTimezoneOffset` returned wrong offsets around DST transitions here (for example −5h at 2026-11-01T04:00Z, which should be −4h). Unit tests caught this. `formatInTimeZone` is still used for display and is covered by DST-edge tests.
- **shadcn/ui components were written by hand** in shadcn's new-york style rather than generated by its CLI. This avoids network-driven file changes. Forms use a native `<select>` (accessible and mobile-friendly) instead of the Radix Select.
- **Store hooks** live in `src/store/hooks.ts` and the provider component in `CampusProvider.tsx` (needed for Fast Refresh lint).
- **Welcome page** offers a "Continue as …" shortcut instead of auto-redirecting, so persona selection is always reachable.
- **A Playwright smoke suite was added in Phase 1** (the plan scheduled browser tests from Phase 2).
- **Extra dependency:** `@fontsource-variable/source-serif-4` for the wordmark and title typeface.

Phase 2:
- **Dashboard quick actions:** "Create invoice" and "Schedule class" open dialogs directly. "Record payment" opens Payments filtered to unpaid invoices, because a payment needs an invoice chosen first.
- **Teacher qualifications** are recorded as the languages taught plus a bio. There are no certificate or document uploads, which would need a backend.
- **The calendar** offers week and agenda views, not a month view. The week view is the main scheduling view on desktop, and mobile always uses the agenda.
- **The requests page** is labelled "Reschedules" in the sidebar, which says what it is about more clearly. The route stays `/admin/requests`.
- **Teacher availability** is edited by the admin on the teacher profile in Phase 2. The teacher's own availability screen is Phase 3.
- **Test timeouts** were raised (see the verification notes). This is a test-environment setting, not a product change.

## Known limitations
- **Later-phase screens:** the teacher screens (Phase 3) and student screens (Phase 4) are still labelled placeholders. Until those are built:
  - Students cannot submit reschedule requests from the UI. The admin queue works on the seeded requests.
  - Teachers cannot complete classes from the UI.
  - Steps 3 and 4 of DEMO_SCRIPT can't yet be shown end to end.
- **Bundle size:** one 876.7 kB JS chunk (259.8 kB gzip). Route-level code splitting is planned for Phase 5.
- **Accessibility:** checked with jsx-a11y lint, Radix focus management, computed contrast and keyboard-operable tabs and dialogs. Unit and browser tests use accessible names and roles. A full keyboard-only walkthrough, screen-reader testing and an automated axe scan have **not** been done.
- **Tablet (768px)** was reviewed by screenshot only. There is no automated tablet browser test.
- **Port 4173:** `npm run test:e2e` now fails with "port in use" if another server is on 4173. Stop it and rerun.
- **Simulated features:** payments are records of money the academy says it received; no money moves. Reminders and notifications stay in the app.
- Data is browser-local per device. Persona route guards are not security.

## Test results history
- Phase 0: planning only, nothing to run.
- Phase 1: see "Phase 1 verification results" above (211 unit/UI tests, 7 browser tests).
- Phase 2: see "Phase 2 verification results" above (296 unit/UI tests, 18 browser tests). An earlier full browser run during development had 6 failures (locator ambiguity and a dialog overlay); all were fixed before the final run.
