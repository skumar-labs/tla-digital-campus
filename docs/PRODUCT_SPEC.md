# TLA Digital Campus — product requirements

## 1. Purpose and scope
A frontend-only interactive prototype for academy founder Khushboo. Demonstrate integrated operations for a personalized language-coaching business, not a generic school ERP. Existing website: https://www.tlaacademy.com/. Public website currently advertises Spanish fluency, English IELTS/CELPIP/PTE Core and interview coaching, French TEF/TCF/DELF preparation, online and Toronto in-person coaching. Use these course names. Do not infer actual staffing, prices, enrolments, policies or internal processes from marketing materials. All operational data and policy defaults below are hypotheses for validation, not actual academy facts.

## 2. Personas and navigation
- Admin: overview, students, student detail/enrolment, teachers, course catalogue, calendar, reschedule requests, payments, notifications, demo settings/reset.
- Teacher: overview, my schedule, my students, student detail, lesson completion, homework and feedback, availability, notifications.
- Student: overview, my classes, request reschedule, homework, progress, payments, notifications.
- Welcome route offers Admin, Teacher, Student demo personas with selectable fictional teacher/student. Global demo role switcher preserves state and moves to appropriate dashboard. Role route guards redirect incompatible paths. Admin may see all data; teacher may only see assigned students/classes; student may only see own data. Parent accounts, multi-tenancy and real authentication are deferred; no misleading security claims.

## 3. Data model
Use string IDs and explicit unions/enums. Suggested entities:
- Student: id, name, email, status, goals, createdAt; optional guardian display label only if needed (no guardian portal).
- Teacher: id, name, languages, status, weekly availability windows in Toronto time.
- Course: id, name, language, format, level, durationMinutes, description; exam courses need not have CEFR levels.
- Enrolment: id, studentId, teacherId, courseId, startDate, status, agreedFeeCents. One-on-one only for MVP; student can have multiple enrolments.
- Session: id, enrolmentId, studentId, teacherId, startsAtUtc, endsAtUtc, mode online/inPerson, status scheduled/completed/cancelled, optional meetingReference (fictional), attendance present/absent/notRecorded, lessonNotes, optional seriesId.
- RescheduleRequest: id, sessionId, requestedByStudentId, proposedStartsAtUtc, proposedEndsAtUtc, reason, status pending/approved/declined, createdAt, resolvedAt, decisionNote.
- Homework: id, sessionId, studentId, teacherId, title, instructions, dueDate, status assigned/submitted/reviewed, studentResponse, teacherFeedback, score optional.
- ProgressEntry: id, studentId, teacherId, enrolmentId, sessionId optional, date, skill ratings 1–5, note, nextGoal. Show internal coaching rubric, not certified exam scores.
- Invoice: id, studentId, enrolmentId, issuedDate, dueDate, amountCents, reference, status derived from payments and due date (paid/partial/overdue/open; preserve balance even if overdue).
- Payment: id, invoiceId, amountCents, receivedDate, method (cash/transfer/card demo), reference, createdAt.
- Notification: id, audienceRole, recipientId where applicable, title, message, createdAt, readAt optional, simulated true for external channel previews.
- Optional audit event: id, actor persona, entity, action, time; not a compliance-grade log.

## 4. Seeds
Create fictional data with approx. 12 students, 3 teachers, 7–9 course variants and 25–35 sessions spread around a reference date. Include upcoming classes today/this week, a completed class, pending reschedule, assigned homework, a partial invoice, overdue and paid invoice, progress entries. Use stable demo IDs, realistic names, example.com emails, CAD. Provide one easily identifiable demo chain: Emma Wilson (Spanish A1), teacher Sofia Martinez, a scheduled class, a free proposed slot, open invoice. Include no real student data or academy metrics. Seed relative to current Toronto date on initial load/reset; support injected fixed clock in tests. Do not re-seed on refresh. Provide reset with confirmation; all changes clear and personas return to defaults.

## 5. Admin workflows
- Dashboard: active student and teacher counts, classes today/this week, unpaid balance, collected payments this month, enrolments by language, next sessions, actionable requests. All derived. Define date boundaries in Toronto and monetary calculations in cents. Cards link to filtered lists where useful.
- Student list: search by name/email, filter by language/status, sort; add/edit student with Zod validation. Detail: profile, enrolments, timetable, homework, progress, invoices.
- Enrolment: choose existing student, active course and qualified active teacher; fee and start date; create enrolment. Schedule one class or weekly recurrence (1–8 sessions). Preview occurrences; conflicts prevent commit for entire batch (atomic action). Create invoice only on explicit option, not double-charge. All views reflect new enrolment and sessions.
- Teachers: list and add/edit fictional teachers, languages, availability; avoid deleting records with historical references. Disable or archive instead of destructive deletion. Prevent deactivation that leaves scheduled sessions without resolution (or explain and reject).
- Course catalogue: list and add/edit course names, language and duration; archive rather than delete referenced courses.
- Calendar: week/list view and date navigation; filter teacher/student; create session; open details and cancel future sessions (confirmation + notifications). No automatic refund or session-credit rules; those are unvalidated.
- Requests: filter by status, inspect original/proposed slot, approve/decline with optional note. Re-check availability and overlap at approval; invalid approval leaves state unchanged. Approved request updates original session ID and time only; decline retains time. Notify student/teacher, retain history.
- Payments: invoices and balances, filters, record full/partial payment with positive amount <= remaining balance, no real money movement. Duplicate submission protection. Simulate reminder with in-app notification only and clear preview label; no actual sending.

## 6. Teacher workflows
- Dashboard: today's schedule, upcoming lessons, assigned students, homework awaiting review. Calendar and student list scoped to selected teacher.
- Availability: edit weekday working windows; validate start < end, non-overlap and no conflicting existing scheduled sessions. Allow viewing admin-approved schedule. Teacher edits are demo policy, subject to owner validation.
- Lesson completion: teacher may complete their scheduled session after it starts (demo rule). Mark present/absent, write student-visible lesson notes, optional homework and progress entry. Completion and related records committed atomically. No duplicate completion. No completion of cancelled sessions. Provide an eligible seeded session for the walkthrough.
- Homework: assigned, submitted, reviewed. Review submitted work with feedback; optional score 0–100. Student sees updates. No external file upload.
- Progress: view/add 1–5 ratings for speaking, listening, reading, writing and a goal/note; internal learning measure only.

## 7. Student workflows
- Dashboard: next class, schedule, homework due, teacher feedback, outstanding balance and notifications. Only own data.
- Classes: upcoming/history, session detail, online join simulation dialog (not a real meeting link). In-person session shows Toronto location label. Request reschedule for future scheduled session; proposed start in future, duration preserved, valid teacher working hours, no conflicts, one pending request per session. Student may see pending/declined/approved status. Do not silently edit session until approval.
- Homework: display assigned/submitted/reviewed, submit text response with confirmation, see feedback. No fake external upload.
- Progress: timeline and rating trends using actual entries, next goals, teacher notes. No exam score prediction.
- Payments: invoice history and balances; optional simulated pay dialog must explicitly say no charge and not record money without admin action. Prefer omit pay button for MVP. No payment card fields.

## 8. Domain invariants and policy assumptions
- Teacher/student can't be double-booked (scheduled or completed sessions overlap, excluding same session during reschedule); touching endpoints allowed. No new sessions in past. Class duration must be positive and match course/session rules; teacher active and qualified; student/enrolment active.
- Weekly recurrence stays at same Toronto wall-clock time across DST; convert occurrences individually to UTC. Reject nonexistent or ambiguous times with explanation. Proposed times must fall within teacher availability. Completed/cancelled sessions immutable for scheduling. Cancel pending requests when session cancelled via documented decline reason. Direct cancellation is demo policy, not verified contractual entitlement.
- Approval checks latest data; another booking can block a previously valid pending request. Reject duplicate request, invalid transition, past proposed time, invalid payment amount. Derive invoice outstanding = invoice total minus payments. No negative balances.
- Role/ownership constraints are tested domain checks, not actual authentication/authorization. Notifications are state records only. Keep state consistent and persist after refresh. No backend or external integrations in this phase.

## 9. Visual and accessibility requirements
Responsive premium SaaS; consistent sidebar/breadcrumbs, clear page titles, quick actions, actionable dashboard cards, responsive tables or list alternatives, dialogs with focus handling and validation. Use semantic labels, buttons, keyboard navigation, contrast, readable mobile layout. Forest green/ivory/gold provisional; use text TLA wordmark unless owner supplies permission and asset. Use accessible chart legends and no misleading axes. No broken links, dead nav, lorem ipsum, external avatars, real customer data, fake production metrics. Always label Demo environment.

## 10. Acceptance tests
- New student -> enrolment -> recurring schedule -> visible on selected teacher and student dashboards; refresh preserves data.
- Student request -> admin approval -> original session ID preserved with new date/time in both views; notification appears; decline path leaves original time.
- Double booking prevents scheduling and approval; batch recurrence fails atomically; overlapping or nonqualified teacher rejected; teacher/student visibility isolated.
- Teacher completes eligible lesson -> notes/homework/progress visible to student; duplicate completion rejected; student submits -> teacher reviews -> student feedback visible.
- Admin records partial then final payment -> balance and revenue derived correctly; student sees paid status; invalid/duplicate payment rejected; reminder explicitly simulated.
- Test reset restores initial deterministic dataset; local refresh persists changes; empty/error states and mobile navigation functional.
- Run unit tests and browser tests; check keyboard flows and mobile widths; report actual results, screenshot review limitations, and any deferred feature. No claims of production readiness.
