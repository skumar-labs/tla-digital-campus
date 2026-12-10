# Demo readiness

Status on 2026-12-10: **ready for a guided sales demonstration** from a local build, or from a static host once the owner approves publishing. This is a frontend prototype with fictional data, **not a production system**. The evidence is in [qa/phase-5/QA_REPORT.md](qa/phase-5/QA_REPORT.md).

## Final readiness checklist

| Item | Status |
|---|---|
| Admin, teacher and student workflows run end to end in a real browser (desktop and mobile) | Verified by automated browser tests |
| Cross-portal flows: enrolment, reschedule, teaching loop, payments, reminder scoping | Verified |
| Conflict, working-hours, invalid-payment and persona-isolation rules | Verified |
| Reload keeps data; reset restores fresh data after confirmation | Verified |
| No console errors on any page at 6 screen sizes | Verified (screenshot run) |
| No page overflow or clipped tables at 360–1920 px | Verified |
| Automated accessibility scan (axe, WCAG A/AA rules) | 0 violations. Not a conformance claim; no screen-reader testing |
| Typecheck, lint, format, unit and browser tests, build | All passing; no build warnings |
| Production build and static hosting instructions | Available ([DEPLOYMENT.md](DEPLOYMENT.md)); nothing deployed |
| Final screenshots | [qa/phase-5/screenshots/](qa/phase-5/screenshots/) |
| Demo script with a 5-minute version and fallbacks | [DEMO_SCRIPT.md](DEMO_SCRIPT.md) |

## Launching the demo

On the presenting computer (Node.js 22.22 or newer):

```sh
npm ci
npm run build
npm run preview      # open http://localhost:4173
```

`npm run dev` also works, but the preview of the production build is closer to what a host would serve. Use a desktop browser at least 1280 px wide.

## Persona sequence
1. **Academy admin**: overview, onboarding, scheduling.
2. **Emma Wilson** (student): reschedule request.
3. **Academy admin**: approve.
4. **Sofia Martinez** (teacher): complete Emma's lesson, assign homework, record progress.
5. **Emma Wilson**: submit homework.
6. **Sofia Martinez**: review it.
7. **Emma Wilson**: feedback and progress.
8. **Academy admin**: payments. Then **Emma Wilson**: her balance.

Switch from the avatar menu at the top right. Emma and Sofia are tagged "demo journey".

## Resetting
- Use **Reset demo data** on the welcome page, or **Admin** → **Demo settings** → **Reset demo data**, then confirm.
- Reset before every rehearsal and presentation. Each walkthrough uses up its records: Emma's lesson becomes completed, her class gets a request, and her invoice gets paid.
- Data is stored per browser. Reset on the machine you will present from.

## Primary scenarios
1. **Onboarding:** register *Alex Demo*, then enrol them in Spanish Fluency A1 with Sofia, weekly from next Monday at 10:00 AM.
2. **Conflict prevention:** booking Emma over her own class is refused before anything is saved.
3. **Rescheduling:** Emma requests a suggested time, the admin approves, and both calendars update.
4. **Teaching loop:** Sofia completes a lesson with homework and progress, Emma submits, Sofia reviews, and Emma sees the feedback.
5. **Fees:** $200 then $280 on TLA-INV-1051. Emma's balance follows. A simulated reminder goes to Diego.

## Backup plan
- Reset and restart from the admin overview. The 5-minute version in the demo script skips any step that is already used up.
- If the app will not run, present from `docs/qa/phase-5/screenshots/`. The demo script lists a screenshot order.
- Have a second browser profile with a freshly reset copy ready if the meeting is important.

## Static deployment checklist (only after owner approval)
- [ ] `npm ci && npm run build` succeeds with no warnings.
- [ ] The host serves `dist/`, with any unknown path falling back to `index.html` (examples in [DEPLOYMENT.md](DEPLOYMENT.md)).
- [ ] Reloading a deep link (for example a student profile) shows the same page.
- [ ] A made-up path shows the app's *Page not found* page.
- [ ] The browser console is clean, and the "Demo environment" label is visible.
- [ ] The link is shared only with the intended audience: the demo has no sign-in.

## Simulation limits (say these in the meeting)
- All people, classes and fees are fictional. The only real name is the founder's, in the admin greeting.
- No real sign-in: the persona menu lets anyone view any portal.
- Payments are records entered by staff. Nothing is charged, and no money moves.
- Reminders and notifications stay inside the app. No e-mail, SMS or WhatsApp is sent.
- "Join class" is simulated. There is no video service.
- Data lives in one browser. It is not shared between devices or backed up.
- Business rules (rescheduling, fees, the progress rubric) are assumptions for discussion, not the academy's confirmed requirements.
