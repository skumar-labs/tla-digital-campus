# Founder walkthrough (approximately 10–15 minutes)

Start on a clean seeded demo. Verify the three persona choices, visible Demo label, and date-dependent seed before the meeting. All figures and names except public founder greeting are fictional.

1. Admin overview (1 min): show actionable schedule, student count, outstanding invoices, pending requests. Ask how these are tracked today.
2. Student onboarding (2 min): create fictional student Alex Demo, enrol in a language course, assign a qualified teacher, book a recurring class schedule. Switch to that student's and teacher's personas and show their new calendar. If date conflicts, choose a visible available slot.
3. Rescheduling (3 min): switch to Emma Wilson, pick a future scheduled Spanish class, request a valid alternate time. Switch Admin, approve. Show changed session time and confirmation in Emma and Sofia's portals. Explain actual approval/cancellation policies can be configured after validation.
4. Teaching loop (3 min): as teacher, complete seeded eligible session, mark attendance, add lesson note, homework and skill progress. Switch to matching student, submit a text response; switch teacher, review; switch student, show feedback.
5. Fees (2 min): as admin record a partial payment against a seeded invoice, verify balance, record remainder and show paid status in student view. Show simulated reminder on another unpaid invoice. No funds moved.
6. Close (2 min): ask what would save the most time, what current workflow is missing, how teacher availability and payment packages are handled, and whether a pilot is worth paying for. Do not pitch AI or full ERP until core problem is validated.

All six steps can be shown end to end since Phase 4. Switch personas from the avatar menu at the top right.

## Admin click path
- Step 1: Overview figures link to filtered lists. "Needs attention" shows the pending reschedule requests (Arjun's is seeded) and the overdue invoices.
- Step 2: Quick action *Register student* → save → on the new profile, *New enrolment* → choose a course, a qualified teacher, the fee (and an optional invoice), then a weekly schedule. Conflicts appear before anything is booked. Confirm, then switch to the teacher and student personas.
- Step 3 (admin side): *Reschedules* → Pending → Emma's request → *Approve* (optional note) or *Decline* (reason required).
- Step 5: *Payments* → Emma's open invoice TLA-INV-1051 → *Record payment* for part of it, then the rest. Then send a reminder on Diego's overdue invoice ("Simulated · not sent").

## Student click path (Emma Wilson)
- Overview: the **next lesson** comes first (Saturday 12:00 PM Spanish A1 with Sofia), with *Request reschedule* and *View lesson details*. Below it are homework due, the latest feedback, the latest progress check and lesson notes, then the balance due.
- Step 3 (student side): *Request reschedule* → pick a suggested free time, or *Another time* (a time outside Sofia's hours is flagged straight away) → reason → *Review request* → *Send request*. The class keeps its time and shows the request as **Pending** until the admin decides. After approval, the class detail and Sofia's schedule show the new time, and Emma gets a notification that opens the class. After a decline, the original time stays and the academy's reason is shown.
- Step 4 (student side): after Sofia completes the lesson, the overview shows the new notes, and *Homework* lists the new task. Open it → write a response → *Submit homework* → *Confirm and submit*. After Sofia's review, *Homework* → *Reviewed* shows the feedback.
- Step 5 (student side): *Payments* shows the balance updating after each payment the admin records. There is no pay button; the page explains that the academy records payments.
- *Progress*: the latest assessment, skills over time (one small chart per skill with a table alternative) and history. Ratings are an internal coaching rubric, not a CEFR level.

## Teacher click path (Sofia Martinez)
- The overview shows the next lesson, one lesson awaiting completion (Emma, previous weekday 4:00 PM) and Mei's submitted homework.
- Step 4 (teacher side): *Complete lesson* on Emma's lesson → Present → topics and lesson notes → tick *Assign homework* (title, instructions, due date) → tick *Record progress and observations* (1–5 internal rubric, observation, next goal) → *Complete lesson*. Everything saves together, and a second completion is refused.
- Review: *Homework* → *To review* → Emma's new submission (or Mei's seeded "Restaurant review") → feedback and an optional 0–100 score → *Save review*.
- Optional: *Availability* → remove Saturday → the affected-lessons warning lists Emma's Saturday classes, and saving is refused.
- Do the reschedule (Step 3) before or after this; it uses Emma's Saturday class, not the lesson being completed.

## Preflight checklist
- Reset data, rehearse all steps, confirm no console errors, use a local copy and optional hosted demo if authorized.
- Confirm browser reload retains data and that reset is available.
- Avoid real names/contacts/fees, no live integrations, no production claims.
- Show mobile student portal briefly. Have screenshots available as fallback if the live app fails (`docs/qa/phase-4/screenshots/`).
- Capture founder feedback in notes; do not assume this demo is an accepted specification.
