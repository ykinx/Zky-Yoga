# Brief: Fitur Operasional PranaFlow

**Readiness:** ready-with-assumptions
**Branch:** unavailable (workspace is not a Git repository)   **Updated:** 2026-11-22

## Request (verbatim)
“dari teks yang ada, buat fitur yang belum ada, jika belum ada buat”

## Restatement
Implement the missing operational features from t he user's recommendations, in priority order, while keeping existing functionality that already satisfies a recommendation. The requested scope includes durable audit history, studio holidays, notifications, attendance reports and exports, attendance safeguards, profile and password settings, membership/payment history, reminders, analytics, and tutor management.
- [user-stated] Build the features from the recommendation list that do not already exist.
- [user-stated] Implement all priorities in phases, starting with Priority 1.
- [user-stated] Defer reservations; do not make class cancellation depend on a reservation count.
- [user-stated] A holiday blocks creation of new sessions; existing sessions remain for manual cancellation.
- [user-stated] Archive/soft-delete members and preserve their history rather than permanently deleting them.
- [inferred] Notifications should be in-app only, and payment records should be manual with no payment gateway.
- [inferred] Report exports should use CSV unless another format is requested.

## In scope
- Deliver the missing recommendations in staged priority order, reusing existing search, attendance, dashboard, and authorization patterns where they already exist.
- Priority 1: durable actor-attributed audit trail; holiday calendar and prevention of creating sessions on holidays; in-app notifications; date-range attendance reports and CSV export; enforce attendance rules including compensation expiration and safe quota changes.
- Priority 2: complete useful member/attendance filters, session details, profile and password settings, and clear QR status.
- Priority 3: manual payment records, membership history, reminders, studio analytics, and tutor management.
- Soft-delete member accounts while retaining attendance, compensation, and audit history.
- Do not add a reservation feature or automatic cancellation based on a three-person threshold in this scope; retain manual cancellation decisions.

## Out of scope (non-goals)
- External email, WhatsApp, or browser-push notification providers.
- Online payment processing or payment gateway integration.
- Reservation/booking and automatic minimum-participant cancellation.
- Deleting historical attendance or compensation when a member is archived.

## Open questions resolved
- Q: Which recommendation tiers? → A: All tiers, implemented in phases beginning with Priority 1.
- Q: How should the minimum-three rule be counted? → A: Defer reservations for now; no reservation-based or automatic cancellation behavior.
- Q: How should holidays affect sessions? → A: Block new session creation; manually cancel sessions already created.
- Q: How should member deletion work? → A: Soft-delete/archive and retain history.

## Assumptions (advisory)
- In-app notifications are the initial delivery channel; no third-party notification service is configured.
- Payment management means recording payments manually, without charging members.
- CSV is the initial export format; it avoids introducing an export dependency.
- Profile settings can update member-editable identity/contact fields but not role, membership status, or quotas.
- The `.agent/` brief is an untracked workspace artifact; this workspace has no Git repository or `.agent/` ignore rule.

## Success criteria
- High-impact admin, tutor, membership, attendance, and archive actions are durably attributable to an actor and timestamp.
- Studio holidays prevent creation of new sessions on those dates; existing sessions are not silently cancelled.
- In-app notifications and reports reflect authoritative server data and handle empty/error states explicitly.
- Attendance cannot consume expired compensation or drive quota below zero; concurrent check-ins remain consistent.
- Archived members cannot sign in or appear as active members, while historical attendance and compensation remain accessible to authorized staff.
- Priority 2 and 3 features are delivered in later phases without duplicating capabilities already present.
- `npx tsc --noEmit` passes after each implementation phase.

## Constraints
- Next.js App Router, Firebase Auth/Firestore, existing server-side authorization and `useYoga()` patterns.
- TypeScript strict; preserve tutor/member/admin role boundaries.
- Mobile-first Tailwind UI; no inline styles, gradients, or unnecessary packages.
- Preserve historical records and fail explicitly on partial server errors.

## Affected areas (from research)
- `src/context/YogaContext.tsx` — existing local system logs and shared operational actions.
- `src/app/api/` — server-side Firebase routes for sessions, attendance, members, and authentication.
- `src/components/admin/` — existing member, attendance, schedule, membership, and dashboard surfaces.
- `src/components/tutor/` and `src/components/member/` — role-specific attendance, profile, and schedule surfaces.
- `src/types/yoga.ts` — shared domain types for sessions, members, compensation, and attendance.
- `src/lib/firebase-auth-client.ts` — client API helpers and authentication workflows.

## Handoff
Next: implement in priority phases, starting with Priority 1; this brief is the scope contract.
