# Coding Philosophy & Quality Standards – PranaFlow Yoga Studio

## 1. Simplicity First
- Write the simplest code that solves the actual problem.
- Prefer short, readable, maintainable implementations.
- Avoid unnecessary abstractions, wrappers, and layers.
- Do not overengineer simple features.
- Do not create components for trivial one-time elements.

## 2. DRY (Don't Repeat Yourself)
- Never duplicate existing business logic.
- Reuse existing components, hooks, utilities, and functions.
- Extract shared logic only when there is a genuine reuse case.
- Maintain one source of truth.
- Avoid creating multiple implementations of the same functionality.

## 3. Clean Code
- Keep functions focused and reasonably small.
- Use meaningful variable and function names.
- Remove unused imports, variables, functions, and dependencies.
- Avoid deeply nested conditions.
- Prefer early returns when they improve readability.
- Avoid unnecessary comments that simply describe obvious code.

## 4. React & Next.js
- Follow official React and Next.js conventions.
- Use Server Components by default.
- Use Client Components only when interactivity requires them.
- Avoid unnecessary useEffect and useMemo.
- Keep components reusable without making them excessively generic.
- Separate business logic from UI when it improves maintainability.

## 5. Existing Project Protection
- Inspect existing code before creating new files.
- Reuse the current architecture and design system.
- Never replace working implementations without a clear reason.
- Do not introduce new dependencies when existing tools are sufficient.

## 6. Before Finishing
- Review every changed file.
- Remove duplicated and unnecessary code.
- Run lint, type checking, and relevant tests.
- Fix regressions before declaring completion.
- Explain important architectural decisions briefly.

## Golden Rule

> Do not optimize for the number of lines alone.
> Optimize for the **least amount of code** necessary to achieve the requirement
> while preserving readability, functionality, and maintainability.

---

## Project-Specific Notes (PranaFlow Yoga Studio)

- **Context first:** All shared state lives in `src/context/YogaContext.tsx`. Always use `useYoga()` before creating new state.
- **No file merging:** Each component, page, and utility lives in its own file.
- **Mobile-first:** All UI must work well on mobile. Use Tailwind responsive prefixes (`sm:`, `md:`).
- **Tailwind only:** Do not add inline styles or external CSS unless strictly necessary.
- **No new packages:** Check existing deps (`firebase`, `lucide-react`, `clsx`, `tailwind-merge`) before installing anything new.
- **TypeScript strict:** All new code must pass `npx tsc --noEmit` with 0 errors.
- **Firebase guards:** Any page that requires auth must check `isAuthenticated` from `useYoga()` and redirect if false.
