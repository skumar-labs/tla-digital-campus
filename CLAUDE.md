# TLA Digital Campus — repository instructions

## Mission

Build a polished, working sales demonstration of Toronto Languages Academy's private academy management portal. The public marketing website already exists at https://www.tlaacademy.com/ and is out of scope. Use the academy's real course categories, but all student, staff (except public founder name in demo greeting), financial and operational data must be fictional. Display a discreet persistent Demo environment indicator. Do not claim production readiness.

## Sources of truth

Read `docs/PRODUCT_SPEC.md` before implementing; follow `docs/BUILD_PHASES.md` in order and use `docs/DEMO_SCRIPT.md` for final validation. Maintain `docs/IMPLEMENTATION_STATUS.md` with completed tasks, decisions, limitations, and actual test results. If a requirement conflicts, stop and explain the conflict; otherwise use sensible defaults and document them.

## Architecture

- Scope is strictly the frontend demo. Do not select, scaffold, or recommend a production backend framework, database engine, or cloud provider as part of this project. Future technology choices are deferred until after demo validation.
- React, TypeScript strict, Vite, Tailwind CSS, shadcn/ui (or accessible equivalent), React Router, Zustand persist, React Hook Form and Zod, Lucide React, date-fns/date-fns-tz, Recharts, Vitest, Playwright. Select compatible stable dependencies, pin via lockfile; do not install unrelated packages.
- Frontend-only demo; no backend, cloud database, real auth, paid API, analytics tracker, or external messaging. All role views read and mutate the same normalized data. LocalStorage persists versioned demo state; reset restores deterministic seeds. Mock integration boundaries clearly. No sensitive or real student data.
- Separate domain types, pure domain rules, repository/service boundary, store, feature screens, common components. Keep data access replaceable through simple technology-neutral interfaces where useful for the demo; avoid speculative production abstractions. No business rules scattered across JSX.
- Suggested folders: src/app, src/domain, src/data, src/services, src/store, src/features/{admin,teacher,student}, src/components, src/lib, tests, e2e. Use absolute imports if configured.
- Use UTC ISO timestamps for persisted class instants; display Toronto local time (America/Toronto). Store date-only values separately. Test timezone conversion and daylight-saving edges; no ambiguous local strings as storage. Currency CAD integer cents. Use stable IDs; never use array indexes as identity. Derive dashboard totals from state, not hard-coded KPIs.
- The role switcher is a demo mechanism only, not real security. Scope views by selected persona (teacher/student). No secrets or private data; do not introduce login credentials. Never imply real payments/notifications have occurred.

## UX

Premium, calm, responsive SaaS design: proposed forest green #173B35, ivory #FAF7F0, gold #D6A35C, white, charcoal. Verify contrast, avoid low-contrast gold text. Use a text wordmark unless owner-approved logo provided. Do not clone the marketing site. Desktop sidebar, mobile drawer, clear hierarchy, helpful empty/error states, visible focus, keyboard-accessible dialogs and controls. Avoid gradients, excessive cards, gratuitous animation, and stock photography. No inactive buttons; implement, label as simulated, or omit. Keep role switching obvious during demos. Make core paths work at 375px and 1440px.

## Working rules

- Begin each phase by reading existing code/status and outlining a concise plan; implement only the requested phase. Keep previous workflows working.
- Use deterministic seed factory with injectable clock for tests, and seed sessions around current Toronto date on first run/reset. Add realistic diverse fictional data and `example.com` addresses. Avoid real phone numbers.
- Validate inputs and domain transitions, prevent overlaps, duplicate payment submissions, and cross-persona mutations. Never silently swallow errors. Show feedback for successful and invalid operations.
- Add unit and browser tests for required workflows. Run npm run lint, npm run typecheck, npm run test, npm run build, and npm run test:e2e when available. Configure scripts. Never report tests passing if not executed; document failures or environmental blockers.
- Browser review: capture screenshots at desktop and mobile sizes, inspect if tools allow, fix overflow and accessibility issues. Report any unverified visual checks.
- Keep README up to date with setup, commands, demo role switcher, reset, and limitations. Commit only when explicitly requested. Never deploy, push, access external accounts, bypass permissions, or send communications without explicit authorization.
