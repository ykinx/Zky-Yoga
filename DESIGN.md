# DESIGN.md - PranaFlow Yoga Studio

## Context

- Artifact: SaaS application / multi-role operational dashboard
- Positioning: utilitarian, warm, trustworthy
- Audience: studio administrators, tutors, and members
- Primary actions: manage schedules, open attendance QR sessions, and monitor participation
- Adjectives: calm, practical, grounded, precise
- Aesthetic essence: warm, structured, focused
- Single-minded proposition: Daily studio operations should feel organized without feeling clinical
- Reference: tutor dashboard concept supplied by the project owner
- Mode: light
- Density: balanced

## Aesthetic

- Direction: warm earth operations UI
- Defining trait: one clear task surface per view, with the next action placed near the relevant status
- Signature move: restrained cream and earth-brown hierarchy, paired with teal only for active operational states

## Typography

- Display and body: existing project font classes and serif accents
- Scale: base 16px, compact 12-14px metadata, 18-24px section headings
- Measure: 65-75ch for explanatory copy
- Numerals: tabular numerals for capacity, attendance, and time

## Color

- Distribution: warm neutral surfaces, earth-brown brand actions, muted teal active states
- Roles:
  - bg: #F4EFEA
  - surface: #FFFFFF / #F2E7DE
  - fg: #462E1F
  - muted: #745840
  - border: #E6D3C3
  - accent: #6C452C
  - success/active: #4D696A
  - error/cancellation: rose 50-800

## Spacing, Radius, Shadow

- Spacing: 8px base rhythm; 8/16/24px are the core steps, with larger spacing kept to 8px multiples
- Grouping: 8px within related controls, 24px between sections; keep shared page gutters on one alignment line
- Surfaces: use equal padding on all four sides; controls may reserve extra space for leading/trailing icons
- Touch: 28px visual control inside a minimum 44px mobile hit target, with an 8px gap between grouped controls
- Radius: 12px controls, 24px major surfaces
- Shadow: minimal, mainly border-defined surfaces instead of diffuse elevation

## Layout and Components

- Grid: 12-column desktop layout for the tutor schedule view, single column on mobile
- Primary schedule work occupies the left 8 columns; the assigned routine rail occupies the right 4 columns
- Cards avoid nested card-in-card patterns
- Primary actions use filled earth-brown controls; secondary actions use cream or outlined surfaces
- All actions retain visible keyboard focus, 44px minimum mobile target size, and clear text labels
- Empty and error states use explicit copy; data loading uses content-shaped skeletons, while action feedback stays inline

## Authentication Screens

- Artifact: member sign-in and public member registration
- Positioning: calm, warm, and dependable studio access
- Adjectives: grounded, welcoming, clear, reassuring
- Aesthetic: warm studio entry, using earth-brown actions, cream branding, and teal interaction states
- Typography: Plus Jakarta Sans for forms and Cormorant Garamond for the desktop brand statement
- Layout: desktop branding panel alongside a compact form; mobile uses a small wordmark and a single-column form
- Auth card: large softly rounded surface with a fine warm border, centered title and subtitle, roomy fields, and a separated footer link
- Signature move: the same branded split shell and segmented route navigation on both authentication pages
- Components: visible labels, inline password visibility controls, functional remember-device checkbox, Google sign-in option, live password strength/match feedback, explicit loading/error/success states, and a working Firebase password reset dialog
- Google account policy: verified first-time Google sign-ins are provisioned as inactive Member accounts with generated usernames; existing admin/tutor/member claims are preserved and invalid roles are rejected. Enable the Google provider and authorize the app domain in Firebase Console.
- Pending activation: Member accounts without active membership see an activation status instead of schedule or QR navigation; schedule and session APIs also reject inactive/archived members.
- Responsive behavior: forms remain single-column and full-width on narrow screens; registration content can scroll without horizontal overflow
- Accessibility: route links expose the current page; inputs keep native labels and validation; status messages use live regions; dialog supports Escape and visible focus

## Motion

- Transitions: 150-200ms color and opacity changes
- No layout animation
- Reduced-motion behavior remains controlled by browser/system preferences

## Accessibility

- Text and controls meet project contrast conventions
- Interactive elements use native buttons and persistent labels
- Status is conveyed with text and icons, not color alone
- Dialog and focus behavior use existing project components

## Slop Audit

- Date: 2026-12-13
- Result: pass for the tutor schedule and authentication screens
- Avoided: gradient hero, generic three-card stat row, decorative status dots, and isolated icon tiles

## Changelog

- 2026-12-13: Refined the tutor dashboard from the supplied tutor portal reference while preserving existing YogaContext, QR, attendance, and cancellation behavior.
- 2026-12-13: Added the supplied login/register direction as a shared responsive auth shell; preserved Firebase sign-in and registration API behavior, and connected the reset-password interaction to Firebase Auth.
- 2026-12-13: Matched both auth cards to the supplied card reference and connected the remember-device checkbox to Firebase persistence.
- 2026-12-13: Added verified Google sign-in with server-validated Member provisioning and preserved existing roles.
- 2026-12-13: Standardized app spacing to an 8px rhythm, aligned shared page gutters, and set mobile button hit targets to at least 44px.
