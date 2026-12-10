# Demo script: TLA Digital Campus

A guided walkthrough for the academy owner: about 13 minutes, with a 5-minute version at the end. The story follows one student, **Emma Wilson**, and her teacher, **Sofia Martinez**, in Spanish Fluency A1. It shows how one shared set of records connects the office, the teacher and the student.

**Say this early and mean it:** this is a demonstration. Every person, class and fee is fictional (the only real name is the founder's, in the admin greeting). Data lives in this browser only. Payments are records typed in by staff; no money moves. Reminders and notifications stay inside the app; nothing is e-mailed or texted. "Join class" is simulated. Policies shown here (rescheduling rules, fees, rubric) are assumptions to discuss, not the academy's requirements.

Dates are generated around the day of the demo. Examples below assume the demo runs on a Wednesday (Emma's reschedulable class then falls on Saturday). On other days the weekday changes, but the steps do not.

## Before you start (2 minutes, before the meeting)
1. Open the demo. On the sign-in page, select **Reset demo data** (bottom right) → **Reset demo data** in the confirmation. Everything returns to fresh fictional records.
2. Check the "Demo environment" label at the top of the page.
3. Use a desktop browser window at least 1280 px wide. Close other tabs that share the demo, because they share the same data.
4. Keep [docs/qa/phase-5/screenshots/](qa/phase-5/screenshots/) open in another window as a fallback.

**Signing in:** the entry page is a demo sign-in. Under *Explore the demo*, select **Admin**, **Teacher** (Sofia Martinez) or **Student** (Emma Wilson) to fill in that fictional account, then select **Sign in**. All demo accounts share one password, `TLA-demo-2026`; the e-mail addresses are `admin@tla-campus.example`, `sofia.martinez@tla-campus.example` and `emma.wilson@tla-campus.example`. This is not real authentication: it only chooses which persona you see, and the password is never stored.

Switch persona at any time from the **avatar menu at the top right**. Emma and Sofia are tagged "demo journey" there. Switching keeps all data and opens that persona's overview. **Sign out** (same menu) returns to the sign-in page and keeps all data.

## Full walkthrough (about 13 minutes)

| # | Part | Time |
|---|---|---|
| 1 | Opening | 0:30 |
| 2 | Admin overview | 1:00 |
| 3 | Student onboarding | 2:00 |
| 4 | Class scheduling | 1:00 |
| 5 | Student reschedule request | 1:00 |
| 6 | Admin approval | 1:00 |
| 7 | Teacher lesson completion | 1:30 |
| 8 | Homework assignment (inside step 7) | 0:30 |
| 9 | Student homework submission | 1:00 |
| 10 | Teacher feedback | 0:45 |
| 11 | Student progress | 0:45 |
| 12 | Payments | 1:30 |
| 13 | Summary | 0:30 |
| 14 | Discovery questions | open |

### 1. Opening
- **Screen:** the sign-in page.
- **Say:** "This is a working prototype of a private portal for the academy, with one space each for the office, teachers and students. Everything you see is fictional sample data. I'd like your view on whether these are the right problems to solve."
- Point out that this is a demo sign-in with fictional accounts, and that *Explore the demo* fills them in.

### 2. Admin overview
- **Persona:** under *Explore the demo*, select **Admin**, then **Sign in**.
- **Show:**
  - "Welcome back, Khushboo".
  - The figures: active students, classes today and this week, pending requests (1: Arjun Mehta), outstanding fees, and collected this month.
  - *Needs attention*: Arjun's reschedule request and two overdue invoices (Priya Nair TLA-INV-1044, Diego Ramírez TLA-INV-1045).
  - *Next classes*.
- **Expected:** every figure is calculated from the records. Selecting a figure opens the filtered list behind it.

### 3. Student onboarding
- **Persona:** Admin.
- **Steps:**
  1. Select **Register student**.
  2. Enter First name *Alex*, Last name *Demo*, E-mail *alex.demo@example.com*, then **Register student**.
  3. On Alex's profile, select **New enrolment**.
  4. Course: **Spanish Fluency A1**.
  5. Teacher: **Sofia Martinez**. Only teachers qualified for the language are offered.
  6. Fee: *480*. Optionally create an invoice.
  7. Schedule: first class date **next Monday**, start time **10:00 AM**, Repeat **Weekly · 4 classes**.
  8. **Continue** → review → confirm.
- **Expected:**
  - The schedule step lists each class with a check mark ("4 classes ready to book") before anything is saved.
  - After confirming, Alex's profile shows the enrolment and classes.
- **Optional:** switch to **Sofia Martinez** → *My schedule* → next week. Alex's Monday classes appear there.
- **If a conflict appears**, the step names it ("Teacher already has a class …"). Pick another hour; nothing is booked until every class is clear.

### 4. Class scheduling and conflict prevention
- **Persona:** Admin.
- **Steps:**
  1. Go to **Students** → **Emma Wilson** → **Schedule class**.
  2. Set the date to Emma's next Spanish class (3 days from today, for example Saturday) and the start time to **12:00 PM**.
- **Expected:** "1 of 1 classes conflict — nothing will be booked until fixed", with the clashing class named. The submit button stays disabled.
- **Optional:** set a time in the evening, for example Monday 8:00 PM. The warning says it is outside the teacher's working hours. The admin can book it only by ticking *I confirm booking outside…*.
- **Close the dialog** without booking.

### 5. Student reschedule request
- **Persona:** avatar menu → **Emma Wilson** (demo journey).
- **Steps:**
  1. On Emma's overview, the next lesson card shows the Spanish class 3 days ahead at 12:00 PM. Select **Request reschedule**.
  2. Pick a **suggested time**. Suggested times are free for both Sofia and Emma and inside Sofia's hours.
  3. Enter a reason, for example *Family visit*.
  4. **Review request** → **Send request**.
- **Expected:** the class keeps its original time and shows **Pending**. Nothing moves until the academy decides.
- **Optional:** in *Another time*, a time outside Sofia's hours is flagged immediately.

### 6. Admin approval
- **Persona:** **Academy admin**.
- **Steps:** **Reschedules** → *Pending* → Emma's request → **Approve** (optional note).
- **Expected:**
  - The request moves to *Approved*.
  - Switch to **Emma**: the class shows the new time, and a notification links to it.
  - Switch to **Sofia**: her schedule shows the new time.
- **Mention:** *Decline* requires a reason, which Emma sees. Approval re-checks for clashes at the moment of approval.

### 7. Teacher lesson completion
- **Persona:** **Sofia Martinez**.
- **Steps:**
  1. On her overview, *Awaiting completion* lists Emma's lesson from the previous weekday at 4:00 PM. Select **Complete lesson**.
  2. Attendance **Present**. Topics, for example *Ordering at a café*. Lesson notes, for example *Role-play at a café; confident with ordering.*
- **Expected:** after step 8, everything saves in one step. A second completion of the same lesson is refused.

### 8. Homework assignment (same form)
- Tick **Assign homework**: title *Write a café dialogue*, short instructions, and a due date (defaults to next week).
- Tick **Record progress and observations**: 1–5 ratings for each skill, an observation and a next goal. Note that this is an internal coaching rubric, not a CEFR level.
- Select **Complete lesson**.
- **Expected:** the lesson leaves *Awaiting completion*, and Emma's notes, homework and progress update immediately.

### 9. Student homework submission
- **Persona:** **Emma Wilson**.
- **Steps:**
  1. The overview's *Your tasks* lists *Write a café dialogue*. Open it from **Homework**.
  2. Write a short response.
  3. **Submit homework** → **Confirm and submit**.
- **Expected:** the item moves to *Submitted*. Sofia gets an in-app notification.

### 10. Teacher feedback
- **Persona:** **Sofia Martinez**.
- **Steps:** **Homework** → *To review* → Emma's submission → feedback and an optional score (0–100) → **Save review**.
- **Expected:** the item moves to *Reviewed*.
- Then switch to **Emma** → **Homework** → *Reviewed* to show the feedback.

### 11. Student progress
- **Persona:** **Emma Wilson** → **Progress**.
- **Show:**
  - The latest ratings, including today's.
  - *Skills over time*: one small chart per skill, with a table alternative.
  - The assessment history and completed lessons.

### 12. Payments
- **Persona:** **Academy admin** → **Payments**.
- **Steps:**
  1. Find **TLA-INV-1051** (Emma Wilson, $480.00, Open).
  2. **Record payment**: amount *200* → save. The balance becomes **$280.00**, and the status becomes *Partially paid*.
  3. **Record payment** again: the remaining $280.00 → save. The status becomes **Paid**, and *Record payment* disappears.
- **Optional validation:** an amount of 0, or more than the balance, is refused with a clear message.
- **Show Emma's side:** switch to **Emma** → **Payments**. The balance and payment history match, and there is no pay button.
- **Reminder:** as admin, on **TLA-INV-1045** (Diego Ramírez, overdue) select **Remind**. The notification is labelled "Simulated · not sent" and appears only in Diego's portal.
- **Say:** "This records what the academy received. It does not take payments."

### 13. Summary
Keep it factual: one set of records, three views. Each change appeared in every portal that needed it:
- Enrolment → the teacher's and student's schedules.
- Request → approval → both calendars.
- Lesson → homework → feedback → progress.
- Payment → the student's balance.

Avoid claims about time saved or revenue; ask instead.

### 14. Discovery questions
- Which of today's tasks take the most time each week: scheduling, rescheduling, chasing homework, or fees?
- How are reschedules handled today? What notice and approval rules apply?
- How do teachers record attendance and lesson notes now? Would they use this?
- How are fees structured: packages, monthly, or per course? How are payments received and reconciled?
- What would students most want to see?
- What is missing that would stop you from piloting this?
- Who else would need to approve a pilot, and what would make it worth paying for?

## 5-minute version
1. **Admin overview** (1 min): on the sign-in page select **Admin** → **Sign in**; show the figures and *Needs attention*.
2. **Reschedule** (1.5 min): switch to **Emma** → **Request reschedule** → a suggested time → reason → **Send request**. Switch to **Admin** → **Reschedules** → **Approve**. Switch to **Emma**: the class shows the new time.
3. **Teaching loop** (1.5 min): switch to **Sofia** → **Complete lesson** on Emma's lesson → Present, notes, **Assign homework** → **Complete lesson**. Switch to **Emma**: the overview shows the new notes and homework.
4. **Payments** (0.5 min): **Admin** → **Payments** → TLA-INV-1051 → **Record payment** $200 → the balance becomes $280.00.
5. **Question** (0.5 min): "Which of these would save your team the most effort?"

## Resetting
- **Sign-in page:** **Reset demo data** (bottom right) → confirm. Reach the sign-in page from the avatar menu → **Sign out**.
- **Or:** **Admin** → **Demo settings** → **Reset demo data** → confirm.
- Reset replaces every record with fresh fictional data around today's date and returns you to the sign-in page. It cannot be undone.
- Reset before every rehearsal and every presentation. If the data is more than 2 days old, a banner suggests it.

## If something goes wrong

| Problem | Do this |
|---|---|
| A step's record was already used (for example, Emma's lesson is already completed, or her class already has a pending request) | Reset, then repeat from the admin overview. In the 5-minute version, skip the used step |
| A suggested reschedule time is missing or refused | Choose another suggested time. If none appear, reset |
| The page is blank or an error page appears | Reload. If it persists, open the site root and reset |
| A different browser or computer shows different data | Expected: data is stored per browser. Reset on the presenting machine |
| The app cannot be opened at all | Present from the screenshots in `docs/qa/phase-5/screenshots/`. Use the `1440-` files in this order: `admin-01`, `admin-12`, `admin-21`, `student-01`, `student-20`, `admin-09`, `teacher-01`, `teacher-20`, `student-21`, `teacher-21`, `student-22`, `student-05`, `admin-10`, `admin-23`, `admin-24`. Mobile views are the `390-` files |
| A question about a feature that isn't built | Note it as a discovery answer. Don't improvise a promise |

## What is real and what is simulated

| Works in the demo | Simulated or not built |
|---|---|
| Registering students, enrolling, booking classes, conflict checks, working-hours checks | Real sign-in and permissions (the persona menu is a presentation device) |
| Reschedule requests, approval and decline, with both calendars updated | E-mail, SMS or WhatsApp messages (notifications stay in the app) |
| Completing lessons, homework, feedback and progress | Video lessons ("Join class" is simulated) |
| Invoices, recorded payments, balances, overdue status | Taking card or bank payments; reminders ("Simulated · not sent") |
| Data kept after reloading, and a reset | Shared data across devices, backups, or a server |
