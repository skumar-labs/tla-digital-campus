# Claude Code implementation prompts

Run one phase at a time. Start a fresh session when useful; persistent instructions and implementation status retain context. Do not run all phases in a single unreviewed prompt. Review diffs, run app, then proceed. Every phase updates docs/IMPLEMENTATION_STATUS.md with actual verification and limitations.

## Phase 0 — plan (use Plan mode)
Read CLAUDE.md and every file under docs/. Inspect the repository and tools installed. Propose a phased implementation, concrete file layout, compatible dependencies, seed design, domain contracts, routes, test strategy and definition of done. Identify conflicts and assumptions. Do not edit yet. Keep the scope frontend-only. Prioritize end-to-end workflows over decorative screens. Wait for plan approval before modifying code.

## Phase 1 — foundation
Implement foundation only: scaffold Vite React TypeScript in existing root without overwriting project docs, strict TS, lint/typecheck/test/build scripts, UI library, responsive layout, routes, demo welcome/role switcher, shared domain types, versioned persisted store, injectable-clock seed factory, repository/service boundary, reset, base form/table/dialog/toast components. Create dashboard shells with functional navigation; explicitly label unfinished features rather than dead controls. Implement initial domain utilities and tests. Add README run commands. Run lint, typecheck, unit tests and build; fix failures. Update status. Do not start Phase 2 yet.

## Phase 2 — admin
Read current status and code. Implement Admin dashboard, students/detail/enrolment, teachers/availability, courses, calendar and one-off/recurring booking. Implement conflict detection, qualification, recurrence across Toronto DST, atomic mutations, searchable tables and forms. Implement requests approval/decline service and queue with fixtures. Implement invoices, partial/full payment recording and simulated reminders. Derive dashboard numbers from state. Cover core domain rules with unit tests and test at least one admin browser workflow if Playwright available. Run checks and update status. Stop before Phase 3.

## Phase 3 — teacher
Read current status. Implement teacher dashboard, scoped schedule, assigned students, availability, class completion, notes, homework, progress and homework review. Use existing shared entities and services; no duplicate stores. Seed an eligible lesson for demo. Ensure teacher changes immediately propagate to admin and relevant student data. Add validation, ownership checks and tests. Run lint/typecheck/unit/build, update status. Stop before Phase 4.

## Phase 4 — student and cross-role integration
Implement student dashboard, calendar/list, session details, reschedule request, status tracking, notifications, homework submission, progress timeline and payment history. Make online joining a clearly labelled simulation. Implement complete student request -> admin decision -> all views update; teacher completion -> student sees homework -> submits -> teacher reviews -> student sees feedback. Add integration tests and ensure persistence/reset works. Run all checks. Update status. Stop before Phase 5.

## Phase 5 — quality and rehearsal
Read DEMO_SCRIPT.md and acceptance criteria. Implement and run Playwright end-to-end tests for all core flows, including invalid overlaps, decline, cross-persona scope, payment validation and reset. Use deterministic test clock or stable relative dates. Capture screenshots of key desktop/mobile screens; inspect where available and fix issues. Check accessibility basics, empty/error states, reload/deep links, navigation, no dead buttons, no console errors, consistent demo labels. Run lint, typecheck, unit tests, build, browser tests. Do not suppress failures. Update README and status with actual results, screenshots, and remaining limitations. No deployment or push without approval.

## Optional Phase 6 — deployment preparation
Only after demo acceptance: confirm target host with user. Prepare static SPA hosting instructions including fallback routing, npm ci and build, no real secrets, localStorage-per-browser limitation, and demo reset. Do not deploy or push until explicitly authorized. Production architecture is explicitly out of scope. No backend framework, database engine, or cloud provider has been selected. Revisit those decisions only after the demo is validated and production requirements are agreed.
