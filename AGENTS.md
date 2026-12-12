# PranaFlow Yoga Studio – Agent Rules

> These rules apply to all AI agents working in this project.
> Read `.agents/rules/coding-philosophy.md` for the full standards.

## Quick Reference

### Must Follow
- **Simplicity first** – simplest code that solves the problem.
- **DRY** – never duplicate logic; reuse `useYoga()`, existing components, utils.
- **TypeScript strict** – 0 errors from `npx tsc --noEmit` before finishing.
- **Mobile-first** – all UI uses Tailwind responsive prefixes.
- **Auth guard** – every protected page checks `isAuthenticated` from `useYoga()`.

### Must Not Do
- Do not merge existing files together.
- Do not add packages already covered by existing deps.
- Do not use `any` type unless absolutely unavoidable.
- Do not use inline `style={{}}` – use Tailwind classes.
- Do not add `useEffect` for state that can be computed directly.

### Project Structure
```
src/
  app/           # Next.js App Router pages
  components/
    admin/       # Admin-only components
    tutor/       # Tutor-only components
    member/      # Member-only components
    common/      # Shared UI components
    automated/   # Automated systems showcase
  context/       # YogaContext – single source of truth
  lib/           # Firebase + utility helpers
  types/         # TypeScript types (yoga.ts)
  utils/         # Pure utility functions
.agents/
  skills/        # Installed skills from GitHub
  rules/         # Project coding rules
```

### Available Skills (use when relevant)
- `frontend-craft` – Polished, non-generic UI design
- `frontend-design-deslop` – Avoid AI-slop design patterns
- `vercel-react-best-practices` – React/Next.js performance rules
- `code-quality` (mthines) – 51 skills for code quality, testing, workflows
