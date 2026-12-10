# Release report: TLA Digital Campus demo

Prepared 2026-12-10 for the first customer demonstration and a static hosting release.

> **Update (later on 2026-12-10):** the entry page has since been redesigned as a demo sign-in page (see `docs/IMPLEMENTATION_STATUS.md`, "Login redesign"). Where this report says "welcome page", read "sign-in page"; reset is at its bottom right. The results below describe the build verified at the time. This was release preparation only: no features were added and no code was changed. Nothing has been deployed, and this report is not committed.

## 1. Version
- Application version **0.1.0** (`package.json`).
- Source: branch `phase-5-qa`, commit `bcb49ad`, with a clean working tree at the time of verification.
- Environment: Windows 10, Node 24.22.0, npm 11, Chromium from Playwright 1.65.2.

## 2. Readiness
**Ready for a guided customer demonstration**, run locally or from a static host after the owner approves publishing.
- Every release check passed.
- No release-blocking defects were found, so no fixes were needed.
- This is a frontend prototype with fictional data. **It is not a production system.**

## 3. Completed functionality
One shared set of fictional records, shown through three portals. Switch between personas from the avatar menu.
- **Admin:**
  - Overview built from live figures.
  - Students: register, profile, enrolment wizard with weekly schedules.
  - Teachers and their availability; courses.
  - Calendar (week and agenda): book, edit and cancel classes. Double-booking is blocked, and booking outside working hours needs an explicit override.
  - Reschedule requests: approve or decline.
  - Invoices and recorded payments: partial and full payments, overdue status, simulated reminders.
  - Notifications; demo settings and reset.
- **Teacher:**
  - Overview of today's work.
  - Schedule.
  - Lesson completion: attendance, notes, homework and a 1–5 progress rubric, saved in one step.
  - Homework review with feedback.
  - Their own students only.
  - Working hours, protected against stranding booked lessons.
- **Student:**
  - Overview led by the next lesson.
  - Classes, with a simulated join.
  - Reschedule requests: suggested free times or their own time.
  - Homework submission and feedback.
  - Progress charts with a table alternative.
  - Read-only invoices and payments; notifications.
- **Demo support:**
  - A "Demo environment" label on every screen.
  - Persona switching, with the journey personas tagged.
  - Data kept across reloads in this browser.
  - A confirmed reset to fresh data generated around today's date.

## 4. Automated test results (this release run)

| Check | Result |
|---|---|
| `npm run typecheck` | Pass |
| `npm run lint` (`--max-warnings=0`) | Pass, 0 problems |
| `npm run format:check` | Pass |
| `npm run test` | 24 files, **365 passed**, 0 failed, 0 skipped |
| `npm run build` | Pass, no warnings |
| `npm run test:e2e` | **114 tests: 108 passed, 0 failed, 6 skipped by design** |

The browser tests run on two Chromium projects: desktop at 1440 × 900, and mobile at 375 × 812 with touch.

The 6 skips are by design:
- 3 drawer tests run on mobile only.
- On mobile, the keyboard walkthrough and 2 payments-table checks don't apply: those are desktop-only tests.

What the browser tests cover:
- Onboarding, scheduling conflicts, rescheduling (approve and decline), the teaching loop, payments and validation, reminder scoping, persona isolation, persistence and reset.
- Axe accessibility scans (0 violations), keyboard focus and reduced motion.

## 5. Browser verification of the production build
`vite preview` served the build, using the **real clock** (Thursday 2026-12-10, Toronto). The tests above use a fixed date, so this checks the data generated around today. The check ran in a throwaway browser context, once at desktop (1440) and once at mobile (390) size. **16 of 16 checks passed:**
- The welcome page, the Demo label and the suggested-journey panel appear.
- The admin portal opens with the founder greeting.
- **Deep-link reload:** opening `/admin/students/stu-emma-wilson` directly renders Emma's profile.
- **Sofia (teacher):** Emma's previous-day lesson is under *Awaiting completion*, with *Complete lesson*.
- **Emma (student):** her next lesson is Spanish Fluency A1 on Sunday, December 13 at 12:00 PM with Sofia, with *Request reschedule*. Her balance is $480.00.
- **Persistence:** a $100 payment on TLA-INV-1051 survived a reload, and Emma's balance showed $380.00.
- **Reset:** from the welcome page, after confirmation, the balance returned to $480.00.
- No console errors at either size.

The hosting fallback was also checked: `/admin/students/stu-emma-wilson`, `/teacher/schedule?view=agenda`, `/student/classes/ses-emma-reschedule-demo` and `/nothing-here` all returned HTTP 200 with the app shell. The app then shows the right screen, or its own *Page not found* page.

The full persona journey (reschedule → approval → completion → homework → review → payment) runs end to end in the browser tests above.

## 6. Production build
`dist/` takes about 2.0 MB on disk: `index.html`, `favicon.svg` and `assets/`, which holds 77 JS chunks, 1 CSS file and fonts.

| Largest files | Size | Gzip |
|---|---|---|
| Skill charts (student progress page only) | 413.0 kB | 117.3 kB |
| React vendor | 315.6 kB | 99.5 kB |
| App entry | 285.4 kB | 88.1 kB |
| Validation schemas | 123.0 kB | 37.2 kB |
| CSS | 51.0 kB | 9.8 kB |

Measured in Phase 5, a cold first visit downloads 645–814 kB of JS (uncompressed), and 1,074 kB on the progress page. Before code splitting, every visit downloaded 1,407 kB.

## 7. Remaining defects and warnings
- **No open Critical, High or Medium defects.**
- **Low, accepted:**
  - On phones, the payments summary cards stack above the invoice list.
  - Long student names wrap onto two lines in the admin payments table.
  - Any data change re-renders the open screen; unnoticeable at demo scale.
  - Full-page screenshots show the sticky header part-way down; this is a capture artifact only.
- **Warnings:** the build has none. The test web server prints Node's harmless "NO_COLOR is ignored due to FORCE_COLOR" notice.
- **Not verified:** screen readers (NVDA, JAWS, VoiceOver); browsers other than Chromium; hosting under a sub-path (documented for a domain root only). The reset double-click guard and the notification error message have no dedicated test.

## 8. Simulation limitations (state these in the meeting)
- All people, classes and fees are fictional. E-mail addresses use `example.com`, and there are no phone numbers. The only real name is the founder's, in the admin greeting.
- **No sign-in:** the persona menu is a presentation device. Anyone with the link can view every portal.
- **Payments** are records typed in by staff. Nothing is charged, and the code has no payment provider.
- **Reminders and notifications** stay inside the app and are labelled "Simulated · not sent". The code has no e-mail, SMS or WhatsApp service.
- **"Join class"** is simulated. There is no video service.
- **Data** lives only in the presenting browser's localStorage. It is not shared between devices or backed up, and clearing site data erases it.
- Business rules (reschedule policy, fees, progress rubric) are assumptions to discuss, not confirmed requirements.

Checks behind these statements: the source contains no network calls (`fetch`, XHR, WebSocket, beacons), no environment variables, no keys or secrets, and no external URLs. URLs in the built JS are only library documentation links and XML namespaces.

## 9. Demo personas
- **Academy admin:** the office view, with the founder greeting.
- **Emma Wilson** (student, Spanish Fluency A1). Tagged "demo journey". Her records:
  - an upcoming class 3 days ahead at 12:00 PM, to reschedule;
  - an open invoice, TLA-INV-1051 for $480.00;
  - homework due.
- **Sofia Martinez** (teacher, Spanish). Tagged "demo journey". She has Emma's lesson from the previous weekday at 4:00 PM awaiting completion.
- **Supporting records:**
  - Arjun Mehta's pending reschedule request.
  - Diego Ramírez's overdue invoice TLA-INV-1045, for the simulated reminder.
  - Mei Chen's submitted homework, *Restaurant review*.

## 10. Launching locally
Needs Node.js 22.22 or newer.

```sh
npm ci
npm run build
npm run preview    # open http://localhost:4173
```

1. On the welcome page, select **Reset demo data** and confirm.
2. Present in a desktop browser at least 1280 px wide.
3. Reset again before every rehearsal and presentation.

## 11. Static deployment
Full guide: [DEPLOYMENT.md](DEPLOYMENT.md). **Publishing requires owner approval. Nothing has been deployed.**
1. Run `npm ci && npm run build`, then upload the contents of `dist/`.
2. Configure the host to answer unknown paths with `index.html` (status 200). Examples are given for Netlify `_redirects`, Vercel rewrites, nginx `try_files` and Apache rewrite rules.
3. No backend, database, environment variables, API keys or secrets are needed.
4. Host at a domain root. A subdomain is fine. A sub-path would need extra, untested router configuration.
5. After publishing:
   - Reload a deep link: it should come back.
   - Open a made-up path: the app's *Page not found* page should appear.
   - Check the console is clean and the Demo label is visible.
   - Reset once.
6. Share the link only with the intended audience, because there is no sign-in.

## 12. Five-minute walkthrough
1. **Admin overview** (1 min): the live figures and *Needs attention*: Arjun's request and two overdue invoices.
2. **Reschedule** (1.5 min):
   1. Switch to **Emma**. On her next lesson, select **Request reschedule**.
   2. Pick a suggested time and enter a reason, then **Review request** → **Send request**. The class stays put while the request is pending.
   3. Switch to **Admin** → **Reschedules** → **Approve**.
   4. Switch to **Emma**: the class shows the new time.
3. **Teaching loop** (1.5 min):
   1. Switch to **Sofia**. On Emma's lesson, select **Complete lesson**.
   2. Mark *Present*, add notes, tick **Assign homework** and fill it in, then **Complete lesson**.
   3. Switch to **Emma**: the overview shows the new notes and homework.
4. **Payments** (0.5 min): **Admin** → **Payments** → TLA-INV-1051 → **Record payment** of $200. The balance becomes $280.00.
5. **Close** (0.5 min): "Which of these would save your team the most effort?"

## 13. Fifteen-minute walkthrough
The detailed version, with what to say and the expected result at each step, is [DEMO_SCRIPT.md](DEMO_SCRIPT.md).

| Time | Persona | Steps | Expected result |
|---|---|---|---|
| 0:00 | — | **Opening:** introduce the demo and say it uses fictional data. Show the suggested-journey panel | — |
| 0:30 | Admin | **Overview:** the figures, *Needs attention*, the next classes | Figures open the filtered lists behind them |
| 1:30 | Admin | **Onboarding:** **Register student** *Alex Demo* (alex.demo@example.com) → **New enrolment**: Spanish Fluency A1, Sofia Martinez, fee 480, next Monday 10:00 AM, weekly × 4 → confirm | "4 classes ready to book" before saving; the classes appear for Sofia |
| 3:30 | Admin | **Conflict prevention:** Emma → **Schedule class** at her next class's day and 12:00 PM | "1 of 1 classes conflict — nothing will be booked until fixed". Close without booking |
| 4:30 | Emma | **Reschedule request:** suggested time → reason → **Send request** | The class shows *Pending* and keeps its time |
| 5:30 | Admin | **Approval:** **Reschedules** → Emma → **Approve** | Emma's class and Sofia's schedule show the new time; Emma is notified |
| 6:30 | Sofia | **Lesson completion and homework:** **Complete lesson** → Present, notes → **Assign homework** → **Record progress** → **Complete lesson** | Everything saves at once; a second completion is refused |
| 8:30 | Emma | **Homework submission:** **Homework** → the new task → response → **Submit homework** → **Confirm and submit** | Moves to *Submitted*; Sofia is notified |
| 9:30 | Sofia | **Feedback:** **Homework** → *To review* → Emma → feedback and score → **Save review** | Moves to *Reviewed* |
| 10:15 | Emma | **Feedback and progress:** **Homework** → *Reviewed*; **Progress** | The feedback, the new ratings and the skill charts appear |
| 11:15 | Admin | **Payments:** TLA-INV-1051: $200, then $280. **Remind** on TLA-INV-1045 (Diego) | *Partially paid*, then *Paid*. The reminder is labelled "Simulated · not sent" |
| 12:30 | Emma | **The student's side of payments:** **Payments** | A balance of $0.00, with the payment history |
| 13:00 | — | **Summary:** one set of records, three views. Make no claims about time or revenue | — |
| 13:30 | — | **Discovery questions:** current pain points, reschedule policy, fee structure, what would justify a pilot | Capture the answers |

**Fallbacks:**
- If a step's record is already used, reset and restart from the admin overview.
- If the app cannot be opened, present from `docs/qa/phase-5/screenshots/`. The order is listed in the demo script.

## Demo state
- All verification ran in throwaway browser contexts against fresh data, and the smoke test ended with a reset.
- No persistent demo data, browser profile or user storage was changed.
- The preview servers were stopped. The working tree differs from `bcb49ad` only by this report.
