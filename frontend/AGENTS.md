# Frontend AGENTS.md

These guidelines apply to the Vue 3 + Vite JavaScript frontend under `frontend/`. See the root [AGENTS.md](../AGENTS.md) for universal working style, verification, and security rules.

## Architecture and conventions

The frontend is an English-only, single-theme (dark space palette) SPA built with Vue 3.5, Vue Router 5, Vite 7, and pnpm. Do not add light/dark theme switching or `vue-i18n` scaffolding unless explicitly requested.

### Directory layout

Organize code by responsibility so views remain clean coordinators.

- `src/views/`: Route-level pages (`HomeView.vue`, `ArticlesHubView.vue`, `ArticlePage.vue`, `AboutMeFullStory.vue`, `HireMe/index.vue`, `NotFoundPage.vue`).
- `src/components/`: Reusable UI components and custom Markdown rendering components. Auto-imported by `unplugin-vue-components` (generated in `components.d.ts`).
- `src/composables/`: Reusable stateful logic (`useHubPage.js`, `useHubQuerySync.js`, `useArticleTracking.js`, `useTableOfContents.js`, `useCodeWrap.js`, `useClipboardCopy.js`, `useImageModal.js`, `useBodyScrollLock.js`).
- `src/constants/`: Shared runtime constants (`routes.js`, `content.js`, `api.js`, `navigation.js`, `markdown.js`, `ui.js`, `storage.js`, `dropdown.js`, `astronomy.js`, `effects.js`) re-exported from `src/constants/index.js`.
- `src/registries/`: Lazy-loaded `import.meta.glob` registries for article Markdown files (`articles.js`) and cover images (`images.js`).
- `src/services/`: External frontend service wrappers such as `shiki.js`.
- `src/utils/`: Pure helpers for search mapping, analytics, formatting, storage, math, and astronomy.
- `src/styles/`: Global CSS loaded via `src/styles/main.css` (`tokens.css`, `base.css`, `components.css`).
- `vite/markdown/`: Custom `markdown-it` transformers used by `unplugin-vue-markdown`. Read [vite/markdown/README.md](./vite/markdown/README.md) before changing Markdown syntax or article rendering.

### Routing, constants, and API calls

Keep URLs, timing values, and domain literals centralized rather than duplicated across components.

- Use `ROUTES`, `ARTICLE_TYPES`, `DIRECTORY_MAPPING`, and `HUB_MAPPING` from `@/constants` instead of hardcoding route paths or article type strings.
- Routes are lazy-loaded with `() => import(...)` in [src/router/index.js](./src/router/index.js). Preserve lazy loading for new views.
- The Vite dev and preview servers run on port 8080 and proxy `/api` to `http://localhost:8000` (configured in [vite.config.js](./vite.config.js)).
- Encode user-supplied query values with `encodeURIComponent()` when building URLs.
- Reuse timeout, debounce, and batch-size constants from `src/constants/api.js` (such as `SEARCH_DEBOUNCE_MILLISECONDS` and `TIME_OUT_MILLISECONDS`).

### Vue component conventions

Existing components predominantly use the Vue Options API, while composables use Composition API hooks. Match the style of the file you are editing so diffs stay small and consistent.

- Extract reusable reactive logic and side effects into `src/composables/` instead of bloating view or hub components.
- Use explicit event handlers (`@click`, `@update:model-value`) for user actions and watchers only for reacting to external state or route changes.
- Always set `type="button"` on `<button>` elements that do not submit forms.
- Use semantic HTML (`<nav>`, `<main>`, `<aside>`, `<article>`, `<button>`) and meaningful `alt` text on every `<img>`.
- Move compound template conditions and repeated logic into `computed` properties rather than complex inline template expressions.
- Use logical, full names for props, emits, CSS classes, and methods. Avoid single-letter variable names outside short loops or math formulas.
- Clean up event listeners, observers, and timers in `beforeUnmount` / `unmounted` (or `onScopeDispose` inside composables).

### Styling, icons, and assets

Keep the dark space visual language consistent and avoid layout shifts or mobile hover bugs.

- Reuse CSS custom properties from [src/styles/tokens.css](./src/styles/tokens.css) for colors, typography, layout widths, and spacing (`--gap-*`, `--font-size-*`, `--color-*`).
- Rely on the central `:focus-visible` rule in [src/styles/base.css](./src/styles/base.css) instead of duplicating focus outlines in every component.
- Wrap hover rules in `@media (hover: hover)` so touch devices do not get stuck with sticky hover states.
- Render Font Awesome icons through [AppIcon.vue](./src/components/AppIcon.vue) using tree-shakeable `~icons/fa7-solid/...` or `~icons/fa7-regular/...` imports. Keep decorative icons marked with `aria-hidden="true"`.
- Self-hosted variable fonts (`@fontsource-variable/inter` and `@fontsource-variable/jetbrains-mono`) are imported in [src/styles/main.css](./src/styles/main.css). Do not load duplicate external font CDNs.
- In Markdown articles, `::: image` defaults to `loading="lazy"`; append `eager` only for above-the-fold hero images.

### Build pipeline and generated outputs

Running `pnpm build` executes `generate-sitemap.js`, `generate-llms-txt.js`, `vite build`, `generate-og-metadata.js`, and `generate-llms-txt.js` again. It also writes bundle metrics to `stats.json` (ignored by git). Verify build-script behavior whenever modifying routes, article frontmatter, or Open Graph metadata.

## Component design cycle and commands

Build new components sequentially through functional implementation, refactoring, visual consistency, accessibility, responsiveness, and testing/validation. Read [component-design-cycle.md](./notes/component-design-cycle.md) for the full checklist.

Run frontend commands from `frontend/` using `pnpm` (v11+):

```bash
# Development server (http://localhost:8080)
pnpm dev

# Production build and preview (http://localhost:8080)
pnpm build
pnpm preview

# Unit tests (Vitest)
pnpm test
pnpm test:run
pnpm test:coverage

# End-to-end tests (Playwright, configured in playwright.config.js)
pnpm test:e2e
pnpm test:e2e:headed
pnpm test:e2e:report

# Linting and formatting (ESLint + Prettier)
pnpm lint
pnpm format
pnpm format:check
```

For performance, accessibility, best practices, and SEO audits against the built preview server, use the `lighthouse-audit` skill from the repository root (`python3 .agents/skills/lighthouse-audit/scripts/lighthouse_cli.py run --all`).
