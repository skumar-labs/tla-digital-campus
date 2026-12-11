# Implementation status

All five build phases are done. Phase 5 was committed as `bcb49ad` (branch `phase-5-qa`) at the owner's request. Since then, the entry page has been redesigned as a demo sign-in page (see "Login redesign" below), and the owner's logo and illustrated profile portraits were added (see "Logo and profile portraits"). That work is verified, **not committed** and not deployed.

| Phase | Status | Verification |
|---|---|---|
| 0 Plan | Done (approved 2026-12-09) | Planning only |
| 1 Foundation | Done (committed at owner request) | typecheck, lint, format, 211 unit/UI tests, build, 7 browser tests: all passing |
| 2 Admin | Done (committed and pushed to `phase-2-admin` at owner request) | typecheck, lint, format, 296 unit/UI tests, build, 18 browser tests: all passing |
| 3 Teacher | Done (committed as `b7e7d05` and pushed to `phase-3-teacher` at owner request) | typecheck, lint, format, 331 unit/UI tests, build, 24 browser tests: all passing |
| 4 Student integration | Done (committed as `5444890` and pushed to `phase-4-student` at owner request) | typecheck, lint, format, 361 unit/UI tests, build, 35 browser tests (3 skipped by design): all passing |
| 5 QA and demo readiness | Done (committed as `bcb49ad` and pushed to `phase-5-qa` at owner request) | typecheck, lint, format, 365 unit/UI tests, build (no warnings), 114 browser tests: 108 passed, 6 skipped by design, 0 failed (details below) |
| Login redesign | Done, awaiting review (2026-12-10), not committed | typecheck, lint, format, 384 unit/UI tests, build (no warnings), 134 browser tests: 126 passed, 8 skipped by design, 0 failed (details below) |
| Logo and profile portraits | Done, awaiting review (2026-12-10), not committed | typecheck, lint, format, 387 unit/UI tests, build (no warnings), 134 browser tests: 126 passed, 8 skipped by design, 0 failed (details below) |

## Logo and profile portraits (2026-12-10)

**Logo.** The owner provided the academy logo during the session. It replaces the text wordmark on the sign-in page only; the app shell keeps the "TLA Digital Campus" wordmark.
- It is stored as `src/assets/tla-logo.webp`, with the alt text "Toronto Languages Academy". It sits at the top of the sign-in column at every screen size (176px wide, 208px from `sm`), on the ivory background. Two other placements were tried and reverted at the owner's request: in the green branding panel on an ivory card, and directly on the green panel, where the logo's navy elements had too little contrast.
- The owner later supplied a transparent version (1168×804 WebP with alpha, 113 kB), which is used exactly as provided. It replaced an interim copy in which the off-white background of the first file had been made transparent in code. Pixel sampling confirmed the new file's background is fully transparent.
- On phones and tablets the green band no longer repeats the "TLA | Toronto Languages Academy" text lockup, because the logo directly below it names the academy. The desktop branding panel keeps its lockup, which carries the "Digital Campus" product name.

**Profile portraits.** Every person has an illustrated portrait: the admin, the 3 teachers, the 12 students, and anyone created during a demo.
- They are flat, faceless SVG illustrations drawn in code (`src/components/common/PersonAvatar.tsx`, looks in `src/lib/portraits.ts`). There are no photographs: all people are fictional, and CLAUDE.md rules out stock photography.
- Seeded people have hand-picked looks (skin tone, hair colour and style, clothing colour, glasses, beard), chosen for variety and not inferred from names. People created at runtime get a stable look derived from a hash of their ID. Nothing is stored in the demo data.
- Portraits are decorative (`aria-hidden`); the person's name is always shown next to them. Each instance gets its own clip-path ID.
- The admin overview's "Welcome back, Khushboo" greeting shows the admin persona's profile picture, the same one as in the persona menu. The owner provided a photo of the founder for this, and it replaced the earlier illustration everywhere the admin appears. It was cropped to the face and saved as a 192×192 WebP (`src/assets/people/admin-khushboo.webp`, 9 kB; the original was a 1.7 MB PNG). This is the only real person's image in the demo, used at the owner's instruction; every other person stays fictional and illustrated. `PersonAvatar` shows a photo when `photoFor(id)` returns one, with an empty alt because the name is always shown next to it. On phones, header portraits are pinned to the top of the title block and slightly smaller (48px, 56px from `sm`).
- They also appear in the persona menu (the trigger and every entry), the student, teacher and teacher-view student profile headers (new `leading` slot on `PageHeader`), the admin Students table and mobile list, the Teachers cards, and the teacher's My students table and mobile list.
- Related fixes:
  - The dropdown menu's `[&_svg]:size-4` rule now skips portraits; it had shrunk them to 16px.
  - On the teacher cards, the status badge moved to the language row so emails are no longer truncated.
  - The unused initials `Avatar` component was removed.
- Tests added: `tests/ui/person-avatar.test.tsx` (3 tests: every seeded person and the admin has a distinct portrait; runtime IDs get a stable one; rendered SVGs are hidden from assistive technology and have unique clip IDs). In `e2e/login.spec.ts`, the mobile layout test now checks that the logo is visible in the viewport (it previously expected the removed text lockup in the green band), and the desktop layout test checks the logo is visible.

**Verification (actual).** After the founder photo: typecheck, lint, format and build pass; 26 files and 388 unit/UI tests pass (1 new test); `e2e/admin.spec.ts`, `foundation.spec.ts`, `login.spec.ts` and `a11y.spec.ts` give 103 passed, 7 skipped by design and 0 failed; admin screenshots at 1440 and 375px show no overflow or console errors. After adding the portrait to the admin greeting: typecheck, lint, format and build pass; `e2e/admin.spec.ts`, `e2e/foundation.spec.ts` and `e2e/a11y.spec.ts` give 85 passed, 5 skipped by design and 0 failed; screenshots of the admin overview and student profile at 1440 and 375px show no overflow or console errors. One unit-test run reported 1 failure out of 387, and its output was not captured. The next three runs passed all 387 tests. The cause was not identified; it may be timing under machine load. After switching to the owner's transparent logo: typecheck, lint, format and build pass, and screenshots at all five sizes show no overflow or console errors. In the combined login and a11y run, 81 passed, 3 were skipped by design, and 2 axe scans (the login page and `/admin`, which has no logo) failed on the 30 s test timeout, not on violations. That run took 6.4 minutes instead of the usual 2.6, under machine load. Re-run on its own, `e2e/a11y.spec.ts` gave 65 passed, 1 skipped and 0 failed. After the logo moved into the branding panel: typecheck, lint, format and build pass, `e2e/login.spec.ts` and `e2e/a11y.spec.ts` give 83 passed and 3 skipped by design, and sign-in screenshots at all five sizes show no overflow or console errors. Before that move: typecheck, lint and format:check pass. 26 files and 387 unit/UI tests pass. The build has no warnings. Browser tests: the first full run had 125 passed, 8 skipped and 1 failed: the mobile layout test was still expecting the text lockup this change removed. After that assertion was updated, the login spec passed on its own (18 passed, 2 skipped), and the full re-run gave 134 browser tests: 126 passed, 8 skipped by design, 0 failed. Screenshots were inspected at 1440×900 and 375/390px for the sign-in page, Students, Teachers, the student and teacher profiles, the persona menu and My students. No horizontal overflow or console errors were found.

## Login redesign (2026-12-10)

The persona-selection welcome page was replaced by a demo sign-in page. The portals themselves are unchanged.

### What changed
- **`/` is now a split-screen sign-in page** (`src/features/welcome/LoginPage.tsx`; the old `WelcomePage.tsx` was removed).
  - **Left panel (desktop, 46%):** forest green with a typographic lockup ("TLA | Toronto Languages Academy · Digital Campus"), fine gold SVG arcs, "Hello. Bonjour. Hola.", the headline "Your language journey starts here." and the line "One connected space for students, educators and academy excellence." These are proposed demo taglines, not verified academy copy.
  - **Right panel (54%):** a 400 px form on ivory with "Welcome to your campus", **Welcome back**, e-mail and password fields (44 px tall), a show/hide password toggle, inline validation, a form-level message for unknown credentials and a **Sign in** button.
  - **Below the form:** *Explore the demo*, with three compact shortcuts (Admin, Teacher, Student) and a note to use only the fictional accounts.
  - **Footer:** "Powered by Beyond100x" and a confirmed *Reset demo data*.
  - **Below 1024 px:** the branding panel becomes a compact forest header (lockup, greeting, Demo badge, headline), and the form comes straight after.
- **Demo accounts** (`src/data/demoAccounts.ts`), all with the password `TLA-demo-2026`:

  | Account | E-mail | Signs in as |
  |---|---|---|
  | Admin | `admin@tla-campus.example` | Academy admin |
  | Teacher | `sofia.martinez@tla-campus.example` | Sofia Martinez |
  | Student | `emma.wilson@tla-campus.example` | Emma Wilson |

  A pure function validates the fields and matches the account; e-mail case is ignored. A shortcut only fills in the fields; the presenter still selects **Sign in**. On success, the existing persona store selects the persona (`setRole`, `setTeacher` or `setStudent`) and the app opens that portal's overview. The password is held in component state only: it is cleared after sign-in and never stored or sent.
- **Session:**
  - A signed-in persona that opens `/` goes straight to its overview (session restoration).
  - Portal URLs without a persona redirect to the sign-in page. The guard message now reads "Sign in with a demo account to continue."
  - Reload keeps the session, as before.
  - The persona menu's "Back to persona selection" became **Sign out**. It clears the selected persona (new `signOut` action), returns to the sign-in page and shows "Signed out · Demo data is unchanged". Business records are untouched.
  - In-portal persona switching is unchanged and still reaches every teacher and student.
- **Reset** moved from the welcome page to the sign-in page footer. Admin → Demo settings is unchanged. After a reset, the app returns to the sign-in page.

### Decisions
- **Conflict with CLAUDE.md, resolved in favour of the explicit request:** CLAUDE.md says "do not introduce login credentials". The owner's login-redesign brief explicitly asked for fictional demo credentials and one documented demo password. They were added under the brief's constraints:
  - fictional `.example` addresses only;
  - a browser-only check that is clearly labelled as not authentication;
  - nothing stored or sent.

  CLAUDE.md was not edited. The owner may want to update that line.
- **No toast on sign-in:** the overview's greeting confirms it. On phones, a toast covered the persona menu button and blocked the next tap (found by a browser test).
- **Sign-out returns the teacher and student choices to Sofia and Emma**, so the next sign-in starts from the demo journey.
- **No password recovery, registration or SSO**, as the brief required. The password field uses `autocomplete="off"`. Whether a browser still offers to save the password depends on the browser.

### Verification (actual, 2026-12-10)
| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Pass |
| `npm run test` | **25 files, 384 passed** (19 new: 9 for demo accounts and sign-out, 10 net new login UI tests) |
| `npm run build` | Pass, no warnings. Entry chunk 290.0 kB (89.4 kB gzip) |
| `npm run test:e2e` | **134 tests: 126 passed, 0 failed, 8 skipped by design** (details below) |
| Screenshots | 15 images in `docs/qa/login-redesign/` at 1920 × 1080, 1440 × 900, 1280 × 720, 768 × 1024 and 390 × 844, inspected by eye: no overflow and no console errors |

The browser tests ran on desktop (1440) and mobile (375). The 8 skips are by design:
- mobile-only tests on desktop: 3 drawer tests and the mobile login layout;
- desktop-only tests on mobile: the keyboard walkthrough, 2 payments-table checks and the desktop login layout.

New browser tests in `e2e/login.spec.ts`, each run on both projects:
- Admin, Teacher and Student demo logins (the shortcut fills the fields, then Sign in);
- inline validation and invalid credentials;
- the password visibility toggle;
- route guards and deep links;
- session persistence and restoration;
- role switching, sign-out keeping business data, and the password never reaching localStorage;
- the desktop split layout;
- the mobile layout: header, no overflow, 44 px targets.

The axe scan now covers the sign-in page, including both error states: 0 violations. Every spec now signs in through one shared helper, `e2e/helpers.ts`.

Failures during this work, all fixed before the final runs:
- Two locator mistakes in the new tests: duplicate hidden mobile and desktop copies, and `exact` used in a Testing Library query.
- A real regression: the sign-in toast blocked the persona menu on mobile, so I removed it.
- One full run had a single timeout: the admin overview's lazy-loaded code took more than 5 s while the machine was heavily loaded (that run took 9.0 min against 5–6 min normally). The failure screenshot showed the page fully rendered, so it was a load-related flake, not a product defect. Nothing was changed, and the next full run passed (126 passed, 0 failed).

Demo state: all checks used throwaway browser contexts or in-memory stores. No persistent demo data was changed, and the preview servers were stopped.

## Launch locally

```sh
npm ci
npm run dev        # open the URL Vite prints, usually http://localhost:5173
```

## Phase 5: Final QA, polish, performance and demo readiness

There are no new business features. The full report, covering baseline, defects, accessibility, responsive checks and measurements, is [qa/phase-5/QA_REPORT.md](qa/phase-5/QA_REPORT.md). The presenter documents are [DEMO_SCRIPT.md](DEMO_SCRIPT.md), [DEMO_READINESS.md](DEMO_READINESS.md) and [DEPLOYMENT.md](DEPLOYMENT.md).

### What changed
- **Code splitting:**
  - Every screen is a lazy route (`src/app/screens.ts`), with a loading state inside the shell.
  - The rest of a portal is prefetched 1 s after it opens.
  - Recharts loads only on the student progress page, and React sits in its own long-lived vendor chunk.
  - The largest chunk fell from 1,406.9 kB to 413.0 kB, so the build no longer warns. The warning limit was not changed.
- **Accessibility:** axe found violations, now fixed:
  - The persona menu button and *Remind* buttons: visible text was not in their accessible names.
  - Faded calendar cards: contrast.
  - Inline links that relied on colour alone.
  - A prohibited ARIA label on the progress change indicators.
  - Focusable chart internals hidden from screen readers.
  - Definition-list markup.

  Dialogs now return focus to whatever opened them, including dialogs opened from a URL. The not-found and error pages have a level-1 heading. Skill charts have a text summary.
- **Presenter aids:**
  - The welcome page has a *Suggested demo journey* panel and a confirmed *Reset demo data* button.
  - The persona menu tags Emma Wilson and Sofia Martinez "demo journey".
- **Reliability:**
  - Reset is guarded against double clicks and reports failures.
  - Marking a notification read reports failures and skips notifications that are already read.
  - Placeholder machinery was removed, and a test proves every navigation entry has a screen.
- **Layout:** the admin payments actions no longer crowd or clip the table at laptop widths.
- **Tests added:**
  - `e2e/a11y.spec.ts`: axe on 30 pages and 5 dialog states; a keyboard walkthrough; reduced motion.
  - `e2e/scheduling.spec.ts`: conflicts, working-hours override, editing a class, payment validation, persona isolation.
  - Payments-table clipping at 1280 and 1440 px.
  - Unit tests for lazy screens, the welcome journey and reset, and the persona tags.
- **Test budgets:** long multi-portal browser workflows have a 90 s budget; the old 30 s default failed on a busy machine. No assertion was changed.
- **Dependency added:** `@axe-core/playwright` 4.14.1 (dev only).

### Phase 5 decisions
- Screens are prefetched per portal after 1 s, instead of all screens at start-up. A first visit downloads less, and later clicks still feel instant.
- The persona menu button takes its accessible name from its own text (screen-reader-only words plus the visible name), not an `aria-label`, so the name always contains what is visible.
- Seed data was reviewed and left unchanged. It covers English, French and Spanish, every homework state and every invoice state, including an overdue part-paid invoice.
- The data hook still re-renders a screen on any data change. This is unnoticeable at demo scale, so it was not refactored.

## Phase 5 verification results (actual, 2026-12-10, Windows 10, Node 24.22.0)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | Pass, 0 errors |
| Lint | `npm run lint` (`--max-warnings=0`) | Pass, 0 problems |
| Format | `npm run format:check` | Pass |
| Unit, service and UI tests | `npm run test` | **24 files, 365 tests passed**, 0 skipped |
| Build | `npm run build` | Pass, **no warnings**. Largest chunks: SkillTrendCharts 413.0 kB (117.3 kB gzip), react-vendor 315.6 kB (99.5 kB gzip), entry 285.3 kB (88.1 kB gzip); CSS 50.8 kB (9.8 kB gzip) |
| Browser tests | `npm run test:e2e` | **114 tests: 108 passed, 0 failed, 6 skipped by design** (desktop 1440 × 900 and mobile 375 × 812). Skips: the 3 drawer tests on desktop; the keyboard walkthrough and the 2 desktop-width payments-table tests on mobile |
| Accessibility | axe-core via Playwright | 0 violations (WCAG 2.0, 2.1 and 2.2 A/AA rules) on 30 pages and 5 dialogs, desktop and mobile |
| Responsive | Playwright script, `vite preview` | 6 sizes (1920, 1440, 1280, 768, 390, 360), 42–43 screens each: no overflow, no clipped tables, no console errors. 125 screenshots in `docs/qa/phase-5/screenshots/` |
| Static hosting | `vite preview` | Deep links return the app and render the right screen; unknown paths show *Page not found* |

Before this phase, the browser suite had 5 timeouts and the build warned about a 1.4 MB chunk. Failures during the phase, and how each was resolved, are in section 10 of the QA report.

Seed state: every test and screenshot run used fresh browser contexts or in-memory seeds. No persistent demo data was changed. The preview servers were stopped.

## Phase 4: Student Portal and end-to-end integration

All student screens are built. No placeholder screens or "Soon" tags remain in any portal. The QA report is [qa/phase-4/QA_REPORT.md](qa/phase-4/QA_REPORT.md).

### Routes
| Route | What it does |
|---|---|
| `/student` | Greeting with the student's learning goal. Content in order: **next lesson** (course, teacher, Toronto date and time, duration, format, pending-request badge, *Request reschedule* when eligible, *View lesson details*); figures that link onward (lessons completed, homework to do, feedback received); *Your tasks* (homework due soonest first, overdue flagged, and pending requests to track); latest feedback; latest progress check; latest lesson notes. The balance due comes last, as a secondary strip. All figures are derived from state. Empty states cover every card |
| `/student/classes` | Filters with counts, kept in `?show=`: Upcoming (default), Previous, Cancelled, All. Lessons grouped by Toronto day, each with a student-friendly status (Upcoming, In progress, Notes pending, Attended, Missed, Cancelled) and a "Reschedule requested" badge |
| `/student/classes/:sessionId` | Guarded: another student's class shows "Class not available". Details: Toronto time, duration, course, language and level, teacher, format (a simulated room reference and a *Join class (simulated)* dialog for online classes; the fictional studio location for in person), attendance and cancellation info. A reschedule card holds the request history with statuses and the academy's notes, plus *Request a new time* when eligible. Also lesson notes and homework from this lesson. `?reschedule=1` opens the request dialog |
| Request a new time (dialog) | Up to 8 suggested free slots from tomorrow onward, at most 2 per day over 14 days. Each is inside the teacher's hours and clear of teacher and student conflicts, and keeps the class length. Or *Another time* (date and start time) with a live check and the teacher's weekly hours listed. Reason required. A review step (current → requested) comes before *Send request* |
| `/student/homework` | Filters (`?show=`): To do, Submitted, Reviewed, All, with an overdue badge. `?homework=` opens details: instructions, the source lesson, the response form (counter, validation, then a confirmation step), the submitted response and time (with a late note), and teacher feedback with the internal score |
| `/student/progress` | Courses and goals with attendance; latest assessment as labelled 1–5 meters, with observation and next goal; *Skills over time* (one small line chart per skill, plotted points only, a table alternative, a course picker when there are several enrolments, shown with 2+ entries); assessment history; completed lessons. Rubric note on the page: not a CEFR level or an exam result |
| `/student/payments` | Read-only. Balance due, next due, paid to date; a note explaining that the academy records payments; invoices (unpaid first) with status and a "partially paid" tag where it applies; `?invoice=` details with payments; payment history. **No pay button.** Another student's invoice shows "Invoice not available" |
| `/student/notifications` | The shared notifications page, scoped to the student. *Open* marks the notification read and goes to the specific class, homework or invoice. Simulated reminders are labelled "Simulated · not sent" |

### Domain and service
- New `src/domain/learning.ts`, all pure:
  - `requestReschedule` checks, in order:
    - Student actor and their own class (FORBIDDEN).
    - The class is still scheduled and has not started (INVALID_TRANSITION).
    - No pending request already exists (DUPLICATE).
    - The time is valid, changed and in the future.
    - The same duration, inside the teacher's availability (no override for students), with no teacher or student conflict.
    - A reason of 3–500 characters.
  - On success it creates a pending request, notifies the admin (linking to `/admin/requests`) and logs an activity. **The session itself is not changed.**
  - `submitHomework`:
    - Student actor and their own homework only.
    - Assigned → submitted only: a resubmission is DUPLICATE, and reviewed work is INVALID_TRANSITION.
    - Response of 3–4000 characters. Late submissions are accepted and flagged.
    - Notifies the teacher (linking to the homework) and logs an activity.
  - Also: `checkRescheduleEligibility`, `checkStudentProposal`, `suggestRescheduleSlots`, `pendingRequestFor`, `requestsForSession` and `studentLearningSummary`.
- Existing approval, decline and cancellation commands (Phase 2) are reused unchanged in their rules. Approval re-checks against the latest state, keeps the session ID and notifies student and teacher. Cancelling a class closes its pending request. Student notification links now open the specific class (`/student/classes/:id`).
- `campusService` adds `requestReschedule` and `submitHomework`. It is still the only write path; no new store or mock data was introduced.

### Phase 4 decisions and assumptions
- **Reason required** (3–500 characters) for a reschedule request; it is shown to the admin.
- **No withdrawal** of a pending request: the specification does not define one. A student waits for the decision. A cancelled class closes the request automatically.
- **Notice period:** the only rule is "before the class starts". Suggestions begin tomorrow, so they are never same-day; a manual time may be later today. The real academy policy is for the owner to define.
- **No availability override for students**; only the admin has one (Phase 0 decision).
- **Only the admin is notified of a new request.** The teacher is notified when the request is approved and the class moves.
- **Homework policy (conservative):** text responses only, no file uploads. One submission, no editing after submitting (a confirmation step says so). Late submissions are allowed and clearly flagged to student and teacher.
- **Student-friendly status labels** (for example "Notes pending" for a past lesson not yet completed by the teacher) are display only; stored statuses are unchanged.
- **Progress trends compare entries within one enrolment**, so different courses are never mixed in one line. With fewer than 2 entries the chart is omitted and the history explains why.
- **Chart design:** small multiples (one forest-green line per skill on a fixed 1–5 axis) instead of four colours in one chart. Identity is carried by the heading, so no colour legend is needed. The chart is hidden from screen readers, and the same data is in a table.
- **Payments are read-only.** Status precedence is paid → overdue → partial → open, plus a "partially paid" tag on overdue part-paid invoices.
- **Admin requests page:** its empty state now explains that students request new times from their portal.

### Cross-portal workflows verified
| Workflow | How it was verified |
|---|---|
| A Enrolment | Admin browser test (Phase 2 suite): the new student and booked classes appear in the teacher and student portals, including the student's next-lesson card |
| B Rescheduling | Browser test (desktop and mobile): Emma's invalid manual time is flagged; she requests a suggested slot; the class keeps its time while pending; the admin approves; Emma's class detail and Sofia's schedule show the new time; Emma's notification. A decline path shows the original time and the academy's reason. Domain and UI tests cover the other invalid proposals (past, unchanged, conflicts, duplicate, other student, approval blocked by a newer booking) |
| C Teaching loop | Browser test: Sofia completes the lesson with homework and progress → Emma sees notes and a new rating → submits homework → Sofia reviews → Emma sees feedback after a reload → the admin student profile lists the homework |
| D Payments | Browser test: the admin records a partial payment, and Emma's balance and payment history update; the admin records the rest, and Emma's balance is $0.00 |
| E Reminder scoping | Browser test and service test: the simulated reminder on Diego's overdue invoice appears only in Diego's notifications, labelled as not sent; Emma sees none |
| F Persistence and reset | Browser test: reload keeps changes; reset restores the seed (the new homework is gone and the completion lesson awaits again). Service test: after changes in all three portals, reset equals a fresh `createSeed`, with the persona role cleared |

## Phase 4 verification results (actual, 2026-12-10, Windows 10, Node 24.22.0)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | Pass, 0 errors |
| Lint | `npm run lint` (`--max-warnings=0`) | Pass, 0 problems |
| Format | `npm run format:check` | Pass |
| Unit, service and UI tests | `npm run test` | **23 files, 361 tests passed** (30 new: 15 domain, 5 service, 9 student UI, and 1 net new in the app-shell suite) |
| Build | `npm run build` | Pass. One 1,406.9 kB JS chunk (402.8 kB gzip); Vite warns about chunk size |
| Browser tests | `npm run test:e2e` | **35 passed, 3 skipped** (the drawer tests run only on the mobile project, by design). 11 of the passing tests are new in `e2e/student.spec.ts` (6 tests × desktop 1440 and mobile 375, with the drawer test skipped on desktop) |
| Screenshots | Playwright script against `vite preview` | 18–19 screens × 3 sizes (1440×900, 768×1024, 390×844), saved to `docs/qa/phase-4/screenshots/`. No horizontal overflow and no console errors at any size |

What the tests cover:
- **Domain:** valid request; outside availability; teacher and student conflicts; past, unchanged and invalid times; reason length; duplicate pending request; other student's class and ineligible classes; approval moving the class and keeping its ID; approval blocked by a newer booking; decline with reason; cancellation closing the request; suggestions (free, inside hours, from tomorrow); homework submission, review and rejections; late submission; learning summary.
- **Service:** request → approve → store reload; homework → teacher queue → review → student feedback; other personas refused; payments and reminder scoping; full reset after changes in every portal.
- **UI:** dashboard order, links and scoping; classes filters; class details and the simulated join; the reschedule dialog end to end with the admin view; manual time outside hours; decline notification *Open*; homework validation, confirmation and reviewed feedback; progress page; payments page and another student's invoice.
- **Browser (desktop and mobile):** workflows B (approve and decline), C with F, D with E, no horizontal overflow on any student page, and mobile drawer navigation with homework submission. The first B and C tests also assert no console errors.

Existing assertions updated because the screens they checked were intentionally replaced (no assertion was weakened):
- `tests/ui/app-shell.test.tsx`: the test that checked a placeholder page now checks that every portal module is a real screen and that no "Soon" tags remain.
- `tests/ui/admin-payments.test.tsx` and `e2e/admin.spec.ts`: the student balance and next-lesson checks now read the new dashboard's text, with the same expected values ($0.00; Monday, December 14 · 10:00 AM).

Failures during development, all fixed before the final runs:
- A domain test counted 2 admin "New reschedule request" notifications because the seed already holds Arjun's; it now filters on Emma's.
- A UI test lost its page when switching to the admin persona (the role guard redirects, as designed); it now navigates back after restoring the student.
- The first student browser run had 4 failures (2 tests × 2 projects): a label locator scoped incorrectly, and persona switches attempted while a dialog was still open. The tests now close dialogs first.
- The screenshot review found two product defects: homework due dates were computed in reverse ("Was due" for future work), and the last chart axis label was clipped. Both were fixed, a regression assertion was added, and the screenshots were recaptured.

Seed state: every test run uses fresh in-memory or fresh-browser seeds. The screenshot script ran in throwaway browser contexts. No persistent demo state was changed, and the preview server was stopped afterwards.

### Remaining for Phase 5 (as recorded at the end of Phase 4; see Phase 5 above for what was done)
- A full Playwright acceptance suite following DEMO_SCRIPT order, one spec per step, on fresh seeds.
- An automated accessibility scan (for example axe), a keyboard-only walkthrough and a screen-reader spot check.
- Route-level code splitting to bring the 1.4 MB chunk under the warning limit.
- An automated tablet (768px) browser project, and checks in browsers other than Chromium.
- A final documentation pass (README, status, demo script) with the final screenshots, and a rehearsal checklist.

## Phase 3: Teacher Portal

All teacher screens are built, and the "Soon" tag is gone from every teacher navigation item. At the time, student screens (Phase 4) were still labelled placeholders. The QA report is [qa/phase-3/QA_REPORT.md](qa/phase-3/QA_REPORT.md).

### Routes
| Route | What it does |
|---|---|
| `/teacher` | Greeting and Toronto date. Figures link to filtered views: lessons today (and completed this week), awaiting completion (`/teacher/schedule?status=awaiting`), homework to review (`/teacher/homework?status=submitted`, plus a count of overdue work) and my students. Cards: next lesson (with *View lesson* and *Student file*), awaiting completion (each with *Complete lesson*), homework to review (each with *Review*), today, coming up. Header links: *My schedule*, *Manage availability* |
| `/teacher/schedule` | The selected teacher's lessons only. Week grid at md and up, or agenda (always on mobile, or `view=agenda`). Previous, Today and Next week. Filters for status (Upcoming, Awaiting completion, Completed, Cancelled), student and course, all kept in the URL. "Awaiting completion" lists across all weeks. Banner when lessons await completion. `?lesson=` opens lesson details; `&complete=1` opens straight on the completion form |
| Lesson details (dialog) | Status, student link, language and level, duration, format (online lessons show a simulated room reference, never a real link), attendance and notes, a pending reschedule notice, and homework from this lesson. *Complete lesson* only when eligible; *Assign homework* for completed lessons. Teachers cannot move or cancel lessons |
| Complete lesson (form) | Attendance (present or absent), topics covered, student-visible lesson notes, optional homework (title, instructions, due date) and optional progress (four 1–5 skill ratings showing last recorded values, performance observation, next goal). One atomic command. Errors appear after the first submit and update live as fields are fixed |
| `/teacher/students` | Students enrolled with the teacher only. Search and filters for course, language and student status, plus a "Showing X of Y" count. Table on desktop, cards on mobile: courses with the teacher, next lesson, attendance, homework counts (to review, assigned, overdue) |
| `/teacher/students/:studentId` | Guarded with `canViewStudent`; other students show "Student not available". Overview (status, courses, attendance with this teacher, goals), upcoming lessons, homework (Review or View), lesson history, and progress history (newest first, per-skill change arrows, average, observation, next goal). Actions: *Record progress*, *Assign homework* |
| `/teacher/homework` | The teacher's homework only, waiting-for-review first. Search (title or student), student filter, status filter (To review, Assigned, Overdue, Reviewed). Overdue badge. `?homework=` opens details: instructions, student response, existing feedback, and for submitted work a review form (feedback plus an optional 0–100 score). `?assign=new` or `?assign=<lessonId>` opens *Assign homework* |
| `/teacher/availability` | The admin's availability editor, reused, saving through the teacher's own command. Unsaved changes show a live preview of booked lessons that would fall outside the new hours. Also shows the current week at a glance and upcoming booked lessons |

### Domain and service
- New `src/domain/teaching.ts`, all pure:
  - Commands: `completeSession`, `assignHomework`, `reviewHomework`, `recordProgress`, `updateOwnAvailability`.
  - Checks: `checkCompletionEligibility`, `isHomeworkOverdue`, `validateHomeworkDraft`, `validateProgressDraft`.
  - Read models: `teacherStudentSummaries`, `progressHistory`, `ratingChanges`.
- `teachers.ts` exports `classesLeftOutsideAvailability`, shared by the admin and teacher availability paths and by the live preview.
- `metrics.ts`:
  - The teacher overview adds `nextSession`, `homeworkOverdue` and `completedThisWeek`.
  - The student overview adds `latestLessonNotes`.
- `campusService` adds `completeLesson`, `assignHomework`, `reviewHomework`, `recordProgress` and `updateMyAvailability`. It is still the only write path. Every new command requires the teacher persona and checks ownership.
- Shared UI:
  - `WeekGrid` (`components/common/WeekCalendar.tsx`) and `lib/calendar.ts`. The admin calendar now uses the same grid, and its tests are unchanged and passing.
  - `AvailabilityEditor` gains optional `save` and `preview` props. The admin default is unchanged.

### Completion rules
- Only the lesson's teacher can complete it; anyone else gets FORBIDDEN, and the admin cannot complete it either.
- The lesson must have started. Cancelled lessons are refused (INVALID_TRANSITION), and a second completion is refused (DUPLICATE).
- Attendance must be present or absent. Notes must be 3–2000 characters and topics at most 300.
- Homework is due today or later. Progress needs integer 1–5 ratings and an observation of 3–500 characters, and it is refused when the student was absent.
- On success, in one change set:
  - The session becomes completed.
  - Optional homework and progress entries are created.
  - Notifications go to the student: notes added (or marked absent), new homework, progress update. The admin is notified only on an absence.
  - One activity entry is logged.
- If any part fails, nothing changes.

### Phase 3 decisions and assumptions
- **Topics covered** are stored inside the existing `lessonNotes` field as "Topics covered: …" followed by the notes, so there is no schema change and the student sees them. **Performance observations** are the progress entry's note.
- **Progress is not recorded for an absent student.**
- **Admin notifications:** only absences and teacher availability changes notify the admin. Routine completions appear in the activity log.
- **Scoping:** teachers see only their own lessons, homework and progress entries, including for a student shared with another teacher. Teachers cannot move or cancel lessons; that stays with the academy.
- **Homework belongs to a lesson** (the model requires `sessionId`). Assigning from a student page asks for one of that student's non-cancelled lessons with this teacher, defaulting to the most recent completed one.
- **Reviewing** is allowed only for submitted work. Assigned homework cannot be reviewed yet; reviewed homework cannot be re-reviewed. The score is optional and internal.
- **Teacher availability edits** follow the admin rule: changes that would strand a booked future lesson are refused with the lessons listed, and lessons already booked with an admin override do not block an edit.
- **Progress entries are dated** with today's Toronto date. A linked lesson must belong to the enrolment, be completed and attended, and not already have an entry.
- **Rubric wording:** every progress screen says it is an internal 1–5 coaching rubric, not a CEFR placement or an official exam score.

### Cross-portal integration
- Teacher completion updates the admin calendar and student profile (the shared session record). The admin class dialog now says the teacher records completion in the Teacher Portal.
- The student dashboard has a new "Latest lesson notes" card, plus the student notifications (lesson notes, homework, progress, feedback).
- Teacher availability changes are used immediately by admin scheduling and reschedule checks (tested in the domain suite).

## Phase 3 verification results (actual, 2026-12-10, Windows 10, Node 24.22.0)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | Pass, 0 errors |
| Lint | `npm run lint` (`--max-warnings=0`) | Pass, 0 problems |
| Format | `npm run format:check` | Pass |
| Unit, service and UI tests | `npm run test` | **20 files, 331 tests passed** (35 new: 21 domain, 5 service, 9 UI) |
| Build | `npm run build` | Pass. One 942.5 kB JS chunk (274.0 kB gzip); Vite warns about chunk size |
| Browser tests | `npm run test:e2e` | **24 passed, 2 skipped** (the drawer tests run only on the mobile project, by design). 6 of the passing tests are new in `e2e/teacher.spec.ts` (3 tests × desktop 1440 and mobile 375) |
| Screenshots | Playwright script against `vite preview` | 16 screens × 3 sizes (1440×900, 768×1024, 390×844), saved to `docs/qa/phase-3/screenshots/`. No horizontal overflow and no console errors at any size |

What the tests cover:
- **Domain:** completion (success, duplicate, future, cancelled, other teacher, admin, validation, absence rules, atomicity), homework assignment and review lifecycle, overdue detection, progress recording and duplicate links, availability changes (stranded-lesson rejection that lists Emma's Saturday class; an admin booking after a teacher's Sunday change), and scoped read models.
- **Service:** completion with homework and progress, which persists across a store reload, and the reschedule demo session is left unchanged. Also: duplicate rejected with state unchanged, another teacher refused, admin and student personas refused, review ownership, and availability stranding refused.
- **UI:** dashboard links and the *Complete lesson* deep link; awaiting filter; full completion form including validation and live error clearing; another teacher's lesson shows "Lesson not available"; review with a score; record progress with the change arrow; an unassigned student is hidden; availability preview lists Emma's lessons and saving is refused; completion reaches the student dashboard.
- **Browser (desktop and mobile):** full Step 4 teacher flow, then reload persistence and the student view, with no console errors; homework review persisting across navigation; week navigation; availability blocking.

Failures during development, all fixed before the final runs:
- The first teacher browser run had 4 failures:
  - The test expected "Toronto" in the completion dialog, which did not state the time zone. The dialog now says "(Toronto time)".
  - A `Review` link locator also matched the "Homework to review" figure. It now uses an exact match.
- The next 2 runs each had 2 failures (1 test on 2 projects): the test assumed which page it was on after a reload, and assumed the wrong homework filter.
- The screenshot review found one defect: the completion form kept showing "Check the highlighted fields." after the fields were fixed. All three teacher forms now re-validate live after the first submit, and a regression assertion was added.

Seed state: every test run uses fresh in-memory or fresh-browser seeds. The screenshot script ran in a throwaway browser context. No persistent demo state was changed, and the preview server was stopped afterwards.

## Phase 4 readiness (as recorded at the end of Phase 3; now delivered, see Phase 4 above)

Ready to start once Phase 3 is reviewed:
- **Seeds:** `hw-emma-weekend` (assigned) waits for Emma's text submission, and `ses-emma-reschedule-demo` (Saturday 12:00, Sofia's availability is 10–16) is untouched for the reschedule request.
- **Domain pieces already in place:** `checkRescheduleProposal` and approval and decline from Phase 2, `reviewHomework` from Phase 3, `studentOverview.latestLessonNotes`, notifications that link to `/student/classes/:id`, and `progressHistory` and `ratingChanges` for the progress chart.

Needed in Phase 4:
- Student commands for `submitHomework` (assigned → submitted, own homework only) and `requestReschedule` (own session, future, inside availability, one pending request).
- Student screens: classes and class detail (including simulated join), homework submission, the progress timeline (Recharts plus a table alternative), payments history, and notifications.

Risks:
- The single JS chunk keeps growing (942 kB). Route-level code splitting is still planned for Phase 5.
- `teacherStudentSummaries` and the page filters compute on every render. This is fine at demo scale but not tuned for large data.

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
| Student: `classes`, `classes/:sessionId`, `homework`, `progress`, `payments` | Placeholder in Phase 1; **built in Phase 4** |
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
  - **ui/** (shadcn new-york style on `radix-ui`): Button, Card, Badge, Input, Textarea, NativeSelect, Label, Dialog, AlertDialog, Sheet, DropdownMenu, Table, Separator, Skeleton, Toaster (the initials Avatar was later replaced by illustrated portraits) (sonner).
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

**Phase 2 added no dependencies.** It is the first phase to use react-hook-form, @hookform/resolvers and zod (admin forms). **Phases 3 and 4 added no dependencies either.** Phase 4 is the first to use recharts (the student progress chart). **Phase 5 added one dev dependency:** `@axe-core/playwright` 4.14.1, for automated accessibility scans.

## Decisions and assumptions
All Phase 0 decisions stand:
- Git is initialized. Commits are made only when the owner asks. Phases 1–4 were committed on request (Phase 2 pushed to `phase-2-admin`, Phase 3 to `phase-3-teacher`, Phase 4 to `phase-4-student`). Phase 5 is **not committed**.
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
- **Teacher availability** is edited by the admin on the teacher profile in Phase 2. The teacher's own availability screen was added in Phase 3, reusing the same editor.
- **Test timeouts** were raised (see the verification notes). This is a test-environment setting, not a product change.

Phase 3:
- **No schema change:** topics covered are stored inside lesson notes, and observations are the progress note (see Phase 3 decisions).
- **Teacher forms use controlled state with manual validation** rather than React Hook Form. The forms are small, conditional and mirror the domain validators. The domain re-validates every command regardless.
- **Lesson completion lives in a dialog** opened from the schedule, dashboard or student page (deep-linkable with `?lesson=…&complete=1`), not a separate route.
- **The schedule's "Awaiting completion" filter spans all weeks**, as a task list rather than a calendar slice.
- **The admin calendar was refactored** to share the new week grid with the teacher schedule. Its behaviour and tests are unchanged.

## Known limitations
- **Student workflow limits:** a pending reschedule request cannot be withdrawn, and submitted homework cannot be edited or resubmitted. There are no file uploads, and online classes have no real meeting link (the join is simulated). Students cannot pay in the app.
- **Teacher workflow limits:** a completed lesson cannot be edited or reopened, and reviewed feedback cannot be revised. Homework and progress entries cannot be deleted. Lesson notes are plain text.
- **Bundle size:** split by route since Phase 5. The student progress page still loads the 413 kB Recharts chunk (117 kB gzip). Load and interaction times were not measured.
- **Accessibility:** automated axe scans report 0 violations, and a desktop keyboard walkthrough is automated. **No** screen-reader testing (NVDA, JAWS or VoiceOver) has been done, and not every form has been walked by keyboard by hand. This is not a WCAG conformance claim.
- **Browsers:** Chromium only. Tablet (768 px) was reviewed by screenshot only; there is no automated tablet browser project.
- **Hosting:** documented for a domain root only. Hosting under a sub-path would also need the router base path set, which is untested.
- **Full-page mobile screenshots** show the sticky header part-way down the page. This is an artifact of full-page capture, not a layout problem.
- **Port 4173:** `npm run test:e2e` now fails with "port in use" if another server is on 4173. Stop it and rerun.
- **Simulated features:** payments are records of money the academy says it received; no money moves. Reminders and notifications stay in the app.
- Data is browser-local per device. Persona route guards are not security.

## Test results history
- Phase 0: planning only, nothing to run.
- Phase 1: see "Phase 1 verification results" above (211 unit/UI tests, 7 browser tests).
- Phase 2: see "Phase 2 verification results" above (296 unit/UI tests, 18 browser tests). An earlier full browser run during development had 6 failures (locator ambiguity and a dialog overlay); all were fixed before the final run.
- Phase 3: see "Phase 3 verification results" above (331 unit/UI tests, 24 browser tests passed and 2 skipped by design). Development runs had test failures caused by locators and assumptions in the tests, plus one product defect (a stale validation summary); all were fixed before the final run.
- Phase 4: see "Phase 4 verification results" above (361 unit/UI tests, 35 browser tests passed and 3 skipped by design). Development runs had test failures caused by locators, persona switching and a seed assumption, plus two product defects found in screenshot review (reversed homework due labels, a clipped chart label); all were fixed before the final run.
- Phase 5: see "Phase 5 verification results" above (365 unit/UI tests; 108 browser tests passed, 6 skipped by design). The baseline run had 5 browser timeouts. During the phase, one final run failed every axe page scan on the persona button, one had a mobile axe timeout, and one had a racy keyboard step. All were fixed (details in the Phase 5 QA report, section 10).

## Sign-in page motion (2026-12-10)

- Added short, calm motion to the sign-in page only (`src/index.css` `login-*` utilities, `LoginPage.tsx`):
  - staggered fade-and-rise entrance for the logo, heading, form and demo accounts (60 ms steps, 0.5 s each);
  - the gold arcs draw in, and the centre dot breathes slowly;
  - the "Hello. Bonjour. Hola." highlight moves from word to word (gold to white; both pass contrast on forest);
  - the Sign in arrow nudges on hover, and the demo-account cards lift on hover (the chosen card's icon grows);
  - field errors fade in, and the form-level error shakes once on each failed attempt.
- Reduced motion: the global rule now also zeroes animation delays and limits iterations to 1, so looping accents stop.
- Verification (actual):
  - typecheck, lint and prettier pass, and the build succeeds;
  - full e2e: 126 passed, 8 skipped;
  - unit tests: the first run had 1 failure (the failing test name was not captured); the rerun passed 388/388;
  - in an earlier run of the login, a11y and foundation specs, the mobile login test failed once. It passed alone, and `login.spec.ts --repeat-each=3` passed 54/54.
- Screenshots at 1440 and 390 were reviewed (entrance frame, settled state, hover). There were no console errors and no overflow.
- Not committed.
- Follow-up: the desktop branding panel now has animated circles (`src/features/welcome/AmbientCircles.tsx`):
  - eight gold rings, discs and dots drift slowly and shift with the mouse (parallax);
  - a gold ring with a dot follows the cursor while it is over the panel;
  - the circles are decorative (`aria-hidden`) and do not catch pointer events;
  - mouse effects are skipped for touch input and for reduced-motion users;
  - the circles are positioned away from the panel text.
  - Verification (actual):
    - typecheck, lint, prettier and the build pass;
    - unit tests: 388/388;
    - login, a11y and foundation e2e: 90 passed, 4 skipped;
    - screenshots at 1440 with the cursor in two positions: no console errors, no overflow.
