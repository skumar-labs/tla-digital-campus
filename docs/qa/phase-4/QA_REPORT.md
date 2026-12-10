# Phase 4 QA report: Student Portal and end-to-end integration

Date: 2026-12-10. Environment: Windows 10, Node 24.22.0, Chromium (Playwright 1.65.2). Demo clock fixed at Wednesday 2026-12-09, 10:00 Toronto (15:00 UTC).

## Method
- A Playwright script ran against `vite preview` (the production build) at three sizes: **1440×900**, **768×1024** and **390×844**, using the Toronto time zone and locale en-CA.
- It walked the student journey on fresh seed data. It submitted a reschedule request, checked the admin queue and submitted homework, so the later screens show the updated state.
- At each step it measured horizontal overflow (`scrollWidth − clientWidth`) and collected console and page errors.
- Screenshots are in [screenshots/](screenshots/), named `{desktop|tablet|mobile}-NN-screen.png`. There are 19 screens on mobile, including the navigation drawer, and 18 each on desktop and tablet.

| # | Screen | What it shows |
|---|---|---|
| 01 | Dashboard | Greeting with goal; next lesson first (Request reschedule, View lesson details); counts; tasks; latest feedback, progress and notes; fees strip |
| 02 | Mobile drawer | Student navigation (mobile only) |
| 03–04 | My classes | Upcoming and Previous filters with counts, grouped by day |
| 05 | Class detail | Toronto time, duration, course and level, teacher, format and room, reschedule card, notes, homework |
| 06 | Join (simulated) | Dialog saying no meeting is started |
| 07 | Reschedule dialog | 8 suggested free slots (from tomorrow) plus "Another time" and a reason |
| 08 | Invalid proposal | 17:00 Saturday flagged as outside Sofia's hours; reason required |
| 09 | Review step | Current → requested time before sending |
| 10 | Pending request | Toast; class keeps its time; request tracked as Pending |
| 11 | Admin requests | Emma's request in the admin queue |
| 12–14 | Homework | To do list; empty-response validation; confirmation step |
| 15 | Reviewed homework | Response, submitted time, teacher feedback and internal score |
| 16 | Progress | Latest assessment, skills-over-time small multiples, table toggle, history, completed lessons |
| 17–18 | Payments | Balance, next due, paid to date, note on how payments are recorded, invoices, payment history, invoice detail |
| 19 | Notifications | Scoped student notifications |

## Results
- **Overflow:** 0 px on every screen at every size.
- **Console errors:** none at any size.
- **Defects found and fixed** (screenshots recaptured after the fixes):
  1. **Homework due label was reversed.** The homework dialog said "Was due Dec 11" for work due in two days, because `diffIsoDates` was called with its arguments swapped. The dashboard had the same reversal, so "Due tomorrow" would never have shown. Both are fixed, and the student UI test now asserts "Due Fri Dec 11 (in 2 days)".
  2. **Chart axis label clipped.** In the progress charts the last x-axis date ("Dec 3") was cut off at the right edge. Axis padding was added.
- **Not defects:**
  - Full-page mobile captures show the sticky header part-way down the page.
  - Full-page desktop captures show the sidebar ending at the viewport height.
  - Both are artifacts of full-page capture of sticky elements; in the live browser the header and sidebar stay fixed.

## Accessibility checks performed
- jsx-a11y lint passes with 0 warnings.
- Every interactive element is located by role and accessible name in unit and browser tests: filters use `aria-pressed`, dialogs are labelled, the next-lesson card is a named region, rating meters are `role="img"` with text labels, and the payment history is a named list.
- The chart is `aria-hidden`, and a `<details>` table carries the same data. Each chart is a single series with its name in a heading, so colour is never the only cue.
- Gold is used only for accents and the focus ring, never as text on light backgrounds.

## Not verified
- No screen-reader session, keyboard-only walkthrough or automated axe scan was run.
- Tablet (768px) was checked by screenshot only. Automated browser tests run at 1440px and 375px.
- Real devices and browsers other than Chromium were not tested.
