# Phase 5 QA report: final quality assurance and demo readiness

Date: 2026-12-10. Environment: Windows 10 Pro, Node 24.22.0, npm 11, Chromium from Playwright 1.65.2. Browser tests use a fixed clock (Wednesday 2026-12-09, 10:00 Toronto) and the Asia/Tokyo browser time zone, so time-zone mistakes cannot pass by accident. Unit tests force `TZ=UTC`.

Nothing was committed, pushed or deployed. No new business features were added.

## 1. Summary

| Area | Baseline (start of Phase 5) | Final |
|---|---|---|
| Typecheck, lint, format | Pass | Pass |
| Unit, service and UI tests | 23 files, 361 passed | **24 files, 365 passed**, 0 skipped |
| Browser tests (Playwright) | 38 tests: 30 passed, **5 failed** (timeouts), 3 skipped | **114 tests: 108 passed, 0 failed, 6 skipped by design** |
| Build | One 1,406.9 kB JS chunk (402.8 kB gzip) **and a chunk-size warning** | Largest chunk 413.0 kB (Recharts, progress page only). **No build warnings** |
| Automated accessibility (axe) | Not run | 0 violations on 30 pages and 5 dialog states, on desktop and mobile |
| Responsive pass, 6 sizes | Not run at all sizes | No page overflow, no clipped scroll areas, no console errors |

**Recommendation:** ready for a guided sales demonstration, presented from a local build or a static host after reset. It is not a production system (see section 11).

## 2. Baseline defects and outcomes

| # | Severity | Finding | Outcome |
|---|---|---|---|
| 1 | High | Browser suite unreliable: 5 failures from the 30 s test budget on a busy machine (a dev server and screenshot run in parallel) | Fixed. Long multi-portal workflows get a 90 s budget, and the axe page scans were split into one test per page. No assertion was changed or removed |
| 2 | Medium | Single 1.4 MB JS bundle with a build warning | Fixed by route-level code splitting (section 7). The warning limit was **not** raised |
| 3 | Medium | Axe violations: name-text mismatch (persona menu button, *Remind* buttons), contrast (faded completed and cancelled calendar cards), links distinguished only by colour (2 pages), a prohibited ARIA label (progress change indicators), focusable content hidden from screen readers (Recharts), invalid definition-list markup (progress page) | All fixed (section 5) |
| 4 | Medium | Focus was lost after closing dialogs opened from a URL (for example `?reschedule=1`) | Fixed. Dialogs now return focus to whatever opened them |
| 5 | Medium | Reset was reachable only from Admin → Demo settings | Fixed. The welcome page now has a confirmed *Reset demo data* button |
| 6 | Medium | Nothing marked which personas the walkthrough uses | Fixed. The welcome page has a "Suggested demo journey" panel, and the persona menu tags Emma Wilson and Sofia Martinez "demo journey" |
| 7 | Medium | Admin payments action buttons wrapped awkwardly; at 1280 px the table was clipped inside its scroll area | Fixed. Actions stay on one line from 1440 px and wrap below that, with nothing clipped |
| 8 | Medium | The *Page not found* and error pages had no level-1 heading | Fixed |
| 9 | Medium | Marking a notification read ignored a failed result | Fixed. Failures show an error toast, and an already-read notification is not marked again |
| 10 | Medium | Reset could be started twice in quick succession, and a failure was not reported | Fixed. The button is disabled while resetting, and errors show a toast |
| 11 | Low | Unused placeholder machinery ("Soon" tags, a placeholder screen) remained in code | Removed. A test now proves every navigation entry has a real screen |
| 12 | Low | Payments summary cards stack on phones, so the invoice list starts lower | Not changed. It is readable and every action is reachable |
| 13 | Low | The data hook re-renders a screen on any data change | Not changed. It is unnoticeable at demo scale (about 13 invoices and 40 classes). A real backend would replace it |
| 14 | Low | Full-page screenshots show the sticky header and the sidebar ending part-way down | A capture artifact only. The viewport captures are correct |

There were no Critical findings.

## 3. Workflow results (real browser, desktop 1440 × 900 and mobile 375 × 812)

| Workflow | Evidence | Result |
|---|---|---|
| A Onboarding | `e2e/admin.spec.ts`: register a student (with validation), enrol with a weekly schedule; the classes appear in the admin, teacher and student portals after a reload | Pass |
| B Scheduling and conflicts | `e2e/scheduling.spec.ts`: a teacher double-booking is refused before anything is saved ("Teacher already has a class Sat Dec 12, 12:00 PM–1:00 PM"); a weekly series shows "2 of 3 classes conflict"; a time outside working hours needs the explicit override; editing a class keeps it and moves it for teacher and student; the change persists after a reload | Pass |
| C Rescheduling | `e2e/student.spec.ts` (approve and decline) and `e2e/admin.spec.ts` (Arjun's request). Conflicting, duplicate, stale (a newer booking), outside-availability and cancelled-class cases are covered by domain and service unit tests | Pass |
| D Teaching loop | `e2e/teacher.spec.ts` and `e2e/student.spec.ts`: complete the lesson with homework and progress → the student submits → the teacher reviews → the student sees feedback after a reload. A second completion is refused | Pass |
| E Finance | `e2e/admin.spec.ts` and `e2e/student.spec.ts`: a partial then a full payment, with the balance reaching the student's portal; `e2e/scheduling.spec.ts`: $0 and over-balance payments are refused, and a paid invoice offers no *Record payment*. Duplicate submissions are blocked by a request ID (domain test) and a busy guard (UI test). The overdue part-paid invoice (TLA-INV-1044) shows both tags. The reminder is labelled "Simulated · not sent" | Pass |
| F Notifications and isolation | Diego's reminder reaches only Diego. Direct links to another person's class, invoice, student or lesson show "not available"; a teacher URL redirects a student to their own overview; unknown routes show *Page not found* | Pass |
| G Persistence and reset | Reloads keep changes; reset (from settings or the welcome page) restores the seed, after confirmation | Pass |

Screenshot runs also checked every page for console errors: none were found.

## 4. Visual and portal refinements
- The welcome page shows the suggested journey and a reset button. The persona menu tags the two journey personas.
- Completed and cancelled calendar cards use a muted background with a coloured edge instead of transparency, which keeps text contrast.
- Inline links in text are underlined.
- Student progress: each skill chart has a text summary for screen readers, and the latest-assessment meters have accessible names.
- Admin payments: tidier action cells at every width.

## 5. Accessibility
- **Tool:** axe-core through `@axe-core/playwright` 4.14.1 (new dev dependency), with tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` and `wcag22aa`. Spec: `e2e/a11y.spec.ts`.
- **Coverage:** the welcome page, 14 admin, 8 teacher and 7 student pages, plus 5 dialog states (reschedule request, homework, lesson completion, record payment, reset confirmation). All run on both projects.
- **Result:** 0 violations in the final run.
- **Keyboard (desktop, automated):** the skip link moves focus to the main region; the persona menu opens from the keyboard and Escape returns focus to it; a dialog keeps focus through 25 Tab presses and returns it on Escape.
- **Reduced motion:** dialog animation is effectively off when reduced motion is requested.
- **During this phase:** the persona button's accessible name first used an `aria-label`. Axe still flagged it, because the visible initials (and on phones, only the initials) were not in the label. The name now comes from the button's own text, with the decorative initials hidden from screen readers. This mistake was caught by the final regression run, before sign-off.
- **Not done:** no testing with a real screen reader (NVDA, JAWS or VoiceOver), no manual keyboard pass of every form, and no testing in browsers other than Chromium. Automated tools find only part of the possible issues. **This is not a claim of WCAG conformance.**

## 6. Responsive results
- Sizes: 1920 × 1080, 1440 × 900, 1280 × 720, 768 × 1024, 390 × 844 and 360 × 800. Each size covered 42–43 screens (all portal pages, key dialogs, the persona menu, the reset confirmation and the mobile drawer).
- Checks at each size: page-level horizontal overflow; elements past the right edge; dialogs larger than the viewport; console errors. From 1280 px up, it also checked scroll areas that clip their content (added during this phase).
- Findings: the payments table was clipped by 128 px inside its scroll area at 1280 px. This was fixed and rechecked. **Final result: no findings at any size.** I also reviewed a sample of the images by eye; nothing else was found.

## 7. Performance (measured on the production build)

Build output:

| | Before | After |
|---|---|---|
| JS chunks | 1 | 77 (route screens, plus shared and vendor chunks) |
| Largest chunk | 1,406.9 kB (402.8 kB gzip) | 413.0 kB (117.3 kB gzip): the Recharts skill charts, loaded only on the student progress page |
| Main entry | the whole app | 285.3 kB (88.1 kB gzip), plus a 315.6 kB (99.5 kB gzip) React vendor chunk that stays cached between releases |
| CSS | 49.8 kB (9.7 kB gzip) | 50.8 kB (9.8 kB gzip) |
| Size warning | Yes | No (the limit is unchanged) |

JS downloaded on a cold first load (fresh browser context, empty cache, uncompressed bytes, measured before the 1-second background prefetch):

| Route | Before | After |
|---|---|---|
| Welcome `/` | 1,406.9 kB | 645.1 kB |
| `/admin` | 1,406.9 kB | 814.0 kB |
| `/teacher` | 1,406.9 kB | 660.9 kB |
| `/student` | 1,406.9 kB | 661.0 kB |
| `/student/progress` | 1,406.9 kB | 1,074.2 kB (includes charts) |

How:
- Every screen is a lazy route. One second after a portal opens, its other screens are prefetched in the background, so moving between pages stays instant during a demo.
- The Recharts code is lazy inside the progress page.
- Load-time and interaction timings were **not** measured, so no speed claim is made beyond the bytes above.

## 8. Static hosting
- Verified with `vite preview`: deep links such as `/admin/students/stu-emma-wilson`, `/student/classes/ses-emma-reschedule-demo` and `/teacher/schedule?view=agenda` return the app shell (HTTP 200), and the app renders the right screen.
- An unknown path shows the app's *Page not found* page.
- There are no environment variables, no external URLs and no absolute host names in the source.
- See [../../DEPLOYMENT.md](../../DEPLOYMENT.md). Nothing was deployed.

## 9. Final screenshots
- 125 images in [screenshots/](screenshots/), named `<width>-<portal>-<nn>-<screen>.png`.
- Every screen and dialog is captured at 1440 and 390. A sample set plus the shared screens (welcome, persona menu, reset, mobile drawer) is captured at 1920, 1280, 768 and 360.
- The images were captured before the final persona-button change, which did not change its appearance (compared at 1440 and 390).

## 10. Final regression run (2026-12-10)

| Check | Result |
|---|---|
| `npm run typecheck` | Pass |
| `npm run lint` (`--max-warnings=0`) | Pass, 0 problems |
| `npm run format:check` | Pass |
| `npm run test` | 24 files, 365 tests passed, 0 skipped |
| `npm run build` | Pass, no warnings |
| `npm run test:e2e` | 114 tests: 108 passed, 6 skipped, 0 failed, on 2 projects: desktop (1440 × 900) and mobile (375 × 812, touch) |

The 6 skips are by design:
- On desktop: the 3 mobile-drawer tests (admin, foundation and student specs).
- On mobile: the keyboard walkthrough (it needs a physical keyboard model), and the 2 payments-table tests, which check desktop widths only.

Regression coverage added for Phase 5 fixes:
- Axe scans for the accessibility fixes.
- The keyboard test for dialog focus return.
- Payments-table clipping at 1280 and 1440 px. I confirmed this test fails (128 px clipped) when the old layout class is restored.
- The *Page not found* level-1 heading (persona-isolation test).
- Unit tests for lazy screens, the welcome reset and journey panel, and the persona tags.

The reset double-click guard and the notification mark-read error toast have no dedicated test.

The only console warning comes from Node: "The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set", printed by Playwright's web server. It is harmless.

Failures during this phase, all resolved before the final run:
- Baseline e2e timeouts (row 1 of section 2).
- An earlier final run failed every axe page scan on the persona button (section 5).
- The next run had one mobile axe scan time out while 14 pages shared one test, which led to the per-page split.
- The run after that had one failure in the keyboard skip-link step: Chromium started Tab navigation from the removed welcome button after an in-app navigation. The test now loads the page fresh first, which is the case the skip link exists for. It then passed 5 of 5 repeats and the full run.

## 11. Limitations (unchanged by this phase)
- Frontend-only. Data lives in one browser's localStorage; there is no sign-in, server or sync between devices.
- Payments, reminders, notifications and the online-class join are simulated. No money moves and no message is sent.
- Business rules are assumptions awaiting the academy's confirmation (see `docs/PRODUCT_SPEC.md`).
- Testing is Chromium only, with no real screen reader and no tablet browser project (768 px was checked by screenshot).

## 12. Dependency added
- `@axe-core/playwright` 4.14.1 (dev only), for automated accessibility scans in the browser tests. No runtime dependencies were added.
