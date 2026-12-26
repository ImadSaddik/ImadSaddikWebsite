# Component design cycle

This document defines the step-by-step process for building frontend components and features in this repository. Focus on one phase at a time to keep momentum high and avoid premature complexity.

This website is English-only and uses a single dark space color palette, so the cycle intentionally omits multi-language (`i18n`) and light/dark theme toggle phases.

## Functional implementation

The priority in this phase is to make the feature work for the primary use case.

- Build the core logic and UI structure using existing routes and constants from `@/constants`.
- Keep changes minimal without worrying about premature abstraction or edge-case polish yet.
- Confirm that the primary user flow works end to end in the local dev server at `http://localhost:8080`.

## Refactoring and architecture

Once the direction is proven, clean up the implementation so that it fits the repository structure and stays easy to maintain.

- Simplify complex logic and extract reusable reactive behavior into `src/composables/`.
- Split large components into smaller, focused components under `src/components/`.
- Reuse existing components (auto-imported via `unplugin-vue-components`) and helpers in `src/utils/` before adding new ones.
- Replace hardcoded literals, route paths, and timing values with named constants in `src/constants/`.
- Match the component API style of the file you are editing (Options API for existing components, Composition API for composables).

## Visual consistency and design tokens

Verify that the new UI matches the existing dark space design language without duplicating hardcoded styles.

- Reuse CSS custom properties from [src/styles/tokens.css](../src/styles/tokens.css) for colors, typography, spacing (`--gap-*`), and layout widths.
- Wrap hover rules in `@media (hover: hover)` to prevent sticky hover states on touch devices.
- Render Font Awesome icons through [AppIcon.vue](../src/components/AppIcon.vue) instead of adding raw SVG copies or external icon fonts.
- Confirm that custom styles do not clash with shared rules in `src/styles/base.css` or `src/styles/components.css`.

## Accessibility

Ensure that every interactive feature works for keyboard and screen reader users.

- Use semantic HTML elements (`<button>`, `<nav>`, `<main>`, `<aside>`, `<article>`).
- Set `type="button"` on non-submit `<button>` elements.
- Verify that every interactive element is reachable and operable with `Tab`, `Enter`, and `Space`.
- Rely on the central `:focus-visible` indicator in `src/styles/base.css` instead of duplicating outlines.
- Keep decorative icons marked with `aria-hidden="true"` (handled automatically by `AppIcon.vue`).
- Provide meaningful `alt` attributes on all images and accessible labels (`<label>` or `aria-label`) on inputs and icon-only buttons.

## Responsiveness

Verify that the layout adapts cleanly from narrow mobile screens up to wide desktop viewports.

- Use Flexbox or Grid with `gap` tokens for consistent spacing across breakpoints.
- Ensure that text, code blocks, and tables do not cause unintended horizontal overflow on mobile.
- Check mobile interactions such as drawers, dropdowns, and touch targets in browser dev tools and Playwright.
- Verify responsive behavior with `tests/e2e/responsive.spec.js` when modifying shared layouts or navigation.

## Testing and validation

Protect long-term reliability by verifying behavior, code quality, accessibility, and web performance before calling the task done.

- Add or update Vitest unit tests under `frontend/tests/unit/`, prioritizing happy paths, public contracts, and important edge cases.
- Add or update Playwright E2E tests under `frontend/tests/e2e/` for critical user journeys (including accessibility and responsive specs when relevant).
- Run `pnpm lint`, `pnpm format:check`, `pnpm test:run`, and `pnpm build` from `frontend/`.
- Run the `lighthouse-audit` skill against the production preview server (`pnpm preview` on port 8080) from the repository root using `python3 .agents/skills/lighthouse-audit/scripts/lighthouse_cli.py run --all` to confirm that Core Web Vitals (LCP, CLS, TBT, FCP) and Accessibility, Best Practices, and SEO scores stay healthy.
