# Phase 3 QA report: Teacher Portal

Date: 2026-12-10. Environment: Windows 10, Node 24.22.0, Chromium (Playwright).

App clock in all tests and screenshots: Wednesday 2026-12-09 10:00 Toronto. The fixed browser test suite runs in the Asia/Tokyo time zone, which proves the app displays Toronto time. Screenshots were captured in America/Toronto.

## Automated checks (final run, all actually executed)

| Check | Result |
|---|---|
| `npm run typecheck` | Pass |
| `npm run lint` | Pass, 0 warnings |
| `npm run format:check` | Pass |
| `npm run test` | 20 files, **331 passed**, 0 failed |
| `npm run build` | Pass (Vite warns about a 942.5 kB chunk) |
| `npm run test:e2e` | **24 passed**, 2 skipped (drawer tests run on mobile only, by design), 0 failed |

New tests in Phase 3:
- `tests/domain/teaching.test.ts`: 21 tests.
- `tests/services/teacher-service.test.ts`: 5 tests.
- `tests/ui/teacher-portal.test.tsx`: 9 tests.
- `e2e/teacher.spec.ts`: 3 tests, each run on desktop 1440 and mobile 375.

Updated tests:
- `tests/ui/app-shell.test.tsx`: the placeholder check now targets a Phase 4 student route.
- `e2e/foundation.spec.ts`: the mobile drawer test now expects the real Availability page.

No assertions were removed or weakened.

## Demo walkthrough (DEMO_SCRIPT Step 4, teacher side): automated in the browser
Run on both desktop and mobile:
1. Enter as Sofia Martinez. *Complete lesson* on Emma's previous-weekday lesson.
2. Fill in the form: Present, topics, notes, homework due Dec 15, progress with Speaking 3→4 and an observation. Submit. The dialog closes and the "Lesson completed" toast shows.
3. Reload. The dashboard shows "All caught up".
4. Emma's teacher page shows "Menu dialogue", and the newest progress entry shows "Speaking up 1".
5. Switch persona to Emma. The student dashboard shows the lesson notes.
6. There are no console errors.

Homework review: from the dashboard, review Mei's "Restaurant review" with feedback and a score of 86. After navigating away and back, no submissions remain to review.

Week navigation and availability: Previous, Next and Today work. Removing Saturday lists Emma's Saturday lessons as affected, and saving is refused. The state is unchanged after a reload.

## Screenshots
Saved in `screenshots/` as `{desktop|tablet|mobile}-NN-name.png`:
- 16 screens at each of 1440×900, 768×1024 and 390×844, 48 files in all.
- Every capture measured: horizontal overflow 0 px.
- Console errors: none at any size.

Screens captured: dashboard, schedule week, schedule agenda, awaiting completion, lesson detail, completion validation, completion filled in, after completion, students, student detail, record progress, homework list, homework review, assign homework, availability with affected lessons, and the student dashboard showing the new lesson notes.

Visually reviewed by me:
- desktop dashboard, schedule week, completion form;
- mobile dashboard, availability, completion form;
- tablet student detail.

The other screenshots were captured and checked automatically for overflow and console errors, but not inspected one by one.

## Defects found and fixed during QA
1. **Stale validation summary.** "Check the highlighted fields." stayed visible after every field was fixed. Fixed in the completion, assign-homework, review and record-progress forms: errors appear after the first submit and re-validate live. A regression assertion was added to the UI test.
2. **Time zone not stated.** The completion dialog did not say which time zone it used. It now says "(Toronto time)".

## Not verified
- Screen-reader testing, a keyboard-only walkthrough and an automated axe scan were not done. Coverage comes from jsx-a11y lint, Radix dialogs, labelled controls, and tests that use accessible roles and names.
- Tablet is checked by screenshot only. There is no tablet browser-test project.
- Full-page mobile screenshots show the sticky header part-way down the page. This is a capture artifact.
- Steps that need the student to submit homework or request a reschedule depend on Phase 4.

## Data state
All automated runs use fresh seeds, either in-memory stores or fresh Playwright browser contexts. No persistent demo data was modified, and the preview servers that were started were stopped afterwards.
