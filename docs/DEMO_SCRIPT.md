# Founder walkthrough (approximately 10–15 minutes)

Start on a clean seeded demo. Verify the three persona choices, visible Demo label, and date-dependent seed before the meeting. All figures and names except public founder greeting are fictional.

1. Admin overview (1 min): show actionable schedule, student count, outstanding invoices, pending requests. Ask how these are tracked today.
2. Student onboarding (2 min): create fictional student Alex Demo, enrol in a language course, assign a qualified teacher, book a recurring class schedule. Switch to that student's and teacher's personas and show their new calendar. If date conflicts, choose a visible available slot.
3. Rescheduling (3 min): switch to Emma Wilson, pick a future scheduled Spanish class, request a valid alternate time. Switch Admin, approve. Show changed session time and confirmation in Emma and Sofia's portals. Explain actual approval/cancellation policies can be configured after validation.
4. Teaching loop (3 min): as teacher, complete seeded eligible session, mark attendance, add lesson note, homework and skill progress. Switch to matching student, submit a text response; switch teacher, review; switch student, show feedback.
5. Fees (2 min): as admin record a partial payment against a seeded invoice, verify balance, record remainder and show paid status in student view. Show simulated reminder on another unpaid invoice. No funds moved.
6. Close (2 min): ask what would save the most time, what current workflow is missing, how teacher availability and payment packages are handled, and whether a pilot is worth paying for. Do not pitch AI or full ERP until core problem is validated.

## Admin click path (available from Phase 2)
- Step 1: Overview figures link to filtered lists. "Needs attention" shows Arjun's pending reschedule and the overdue invoices.
- Step 2: Quick action *Register student* → save → on the new profile, *New enrolment* → choose a course, a qualified teacher, the fee (and an optional invoice), then a weekly schedule. Conflicts appear before anything is booked. Confirm, then switch to the teacher and student personas.
- Step 3 (admin side): *Reschedules* → Pending → Approve, with an optional note. Until the student portal exists (Phase 4), use Arjun's seeded request.
- Step 5: *Payments* → Emma's open invoice → *Record payment* for part of it, then the rest. Then use *Remind* on Diego's overdue invoice ("Simulated · not sent").

## Teacher click path (available from Phase 3)
- Persona: *Sofia Martinez (Teacher)*. The overview shows the next lesson, one lesson awaiting completion (Emma, previous weekday 4:00 PM) and Mei's submitted homework.
- Step 4 (teacher side): *Complete lesson* on Emma's lesson → Present → topics and lesson notes → tick *Assign homework* (title, instructions, due date) → tick *Record progress and observations* (1–5 internal rubric, observation, next goal) → *Complete lesson*. Everything saves together; a second completion is refused.
- Show the result: *My students* → Emma Wilson → new homework and the progress history with per-skill changes. Switch to Emma: the dashboard shows the latest lesson notes and a notification.
- Review: *Homework* → *To review* → Mei's "Restaurant review" → feedback and an optional 0–100 score → *Save review*. Until the student portal exists (Phase 4), Emma cannot submit a response from the UI, so review uses Mei's seeded submission.
- Optional: *Availability* → remove Saturday → the affected-lessons warning lists Emma's Saturday classes, and saving is refused.
- Leave Emma's Saturday reschedule-demo class untouched for Step 3.

## Preflight checklist
- Reset data, rehearse all steps, confirm no console errors, use a local copy and optional hosted demo if authorized.
- Confirm browser reload retains data and that reset is available.
- Avoid real names/contacts/fees, no live integrations, no production claims.
- Show mobile student portal briefly. Have screenshots available as fallback if the live app fails.
- Capture founder feedback in notes; do not assume this demo is an accepted specification.
