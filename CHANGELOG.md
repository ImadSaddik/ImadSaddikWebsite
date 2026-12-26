# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [v3.0.0] - 2026-12-26

### Added

- **Unified articles hub:** Added `ArticlesHubView.vue` at `/articles` with multi-type filtering, disjunctive facets (`type`, `year`, `tags`), URL query synchronization, debounced search with request cancellation, loading skeletons, a redesigned sidebar with grouped filters, a mobile bottom sheet, and article type labels on mixed results.
- **Backend search and latest APIs:** Added `article_types` multi-type filtering, `type` facet distribution, `VisitorPageType.ARTICLES`, and an optional `limit` parameter (`default=3`, `ge=1`, `le=10`) on `LatestArticleRequest`.
- **Homepage loading states:** Added the reusable `BaseCardSkeleton` component and parallelized latest article fetches on the homepage while fetching 4 blogs to avoid duplicating the hero card.
- **Reading and navigation UI:** Added a square reading progress border on the scroll-to-top button, a backdrop overlay with ref-counted body scroll lock for the mobile menu, and mobile table of contents navigation inside `NavBar`.
- **Inline SVG icon system:** Configured `unplugin-icons` with Iconify Font Awesome sets and added `AppIcon` to replace the Font Awesome CDN.
- **Retina custom cursor:** Added `1x` and `2x` PNG custom cursor assets alongside the resized SVG cursor.
- **Content:** Added a new blog post, "How to run Qwen4-35B-A3B at 256K context on an 8 GB GPU laptop".
- **Agent tooling and documentation:** Added hierarchical `AGENTS.md` guides, `frontend/notes/component-design-cycle.md`, and repository skills for `clean-code`, `lighthouse-audit` (small, medium, and large article audits), and `search-console-audit` (first-party Search Console and CrUX CLI).
- **Test coverage:** Expanded unit and E2E test coverage across `AppIcon`, `InlineButton`, the Font Awesome transformer, hub filtering and URL sync, mobile menu overlay, `TableOfContents`, `StarBackground`, `MeteorShowers`, `CodeBlock` lazy highlighting, `HomeView`, `BaseCardSkeleton`, and image dimension resolution.

### Changed

- **Homepage and global shell redesign:** Redesigned the homepage (`HeroSection`, `AboutMeSection`, `HomeView`), `NavBar`, `FooterSection`, `BaseCard`, and `CardGroup` with an updated dark obsidian palette, refreshed design tokens, and a full-bleed layout shell.
- **Article layout and typography:** Migrated article and table of contents pages to a CSS Grid layout with a fixed sidebar rail and added the `--font-size-reading` typography token for long-form prose.
- **Unified hub routing:** Redirected `/blogs`, `/courses`, and `/astronomy` to `/articles` with matching `type` query parameters so that existing links continue to work.
- **Content directory structure:** Moved `blogs`, `courses`, and `astronomy` under `frontend/src/articles/` and updated registries, build scripts, and tests.
- **Styles architecture:** Extracted global styles out of `App.vue` into `frontend/src/styles/` and scoped KaTeX CSS to article pages.
- **Self-hosted fonts:** Replaced external Google Fonts loading with self-hosted Inter and JetBrains Mono variable fonts via Fontsource.
- **Code highlighting and LCP loading:** Lazy-loaded Shiki with deferred off-screen `CodeBlock` highlighting, added `fetchpriority` and `decoding` hints on LCP images, reserved card aspect ratios, and reserved viewport height during article loading to reduce CLS.
- **Image optimization:** Converted raster images to WebP, resized oversized assets, and added explicit `width` and `height` attributes across images.
- **Sky animations:** Reworked `StarBackground` (HiDPI scaling, tiered stars, idle pause) and `MeteorShowers` (varied spawns, stopped idle `rAF` loop, canvas behind content) to cut idle CPU usage.
- **Markdown rendering:** Updated `DataTable` to render content through a default slot (with bold value highlighting) so that inline components work inside table cells, and preserved first-line indentation in fenced code blocks.
- **Descriptive links:** Replaced raw localhost link text with descriptive text in article content.
- **Generated files and Dependabot:** Stopped tracking generated `sitemap.xml`, `llms.txt`, and `llms-full.txt` files in git, and disabled Dependabot version updates.

### Removed

- **Legacy search request field (breaking):** Replaced `SearchRequest.article_type` with `SearchRequest.article_types` in the backend search API.
- **Legacy hub views:** Removed `CoursesHub.vue` and `AstronomyHub.vue` in favor of `ArticlesHubView.vue`.
- **Unused preferences:** Removed the `wideArticlesEnabled` footer toggle and the unused reading-view star dimming option.

### Fixed

- **Accessibility:** Resolved Lighthouse accessibility findings across pages, including pointing `SkipLink` to `<main id="main-content">`, adjusting card headings to `h2` on hero and hub pages, adding descriptive `aria-label` attributes on mobile controls, and underlining inline prose links.
- **Layout and mobile polish:** Prevented mobile horizontal overflow, kept `NavBar` sticky, anchored the footer to the bottom on short pages, aligned inner page widths with the content max-width, added horizontal padding on the 404 page, allowed the copy markdown prompt in `ArticleHeader` to wrap naturally, and guarded CSS hover rules with `@media (hover: hover)` against sticky mobile states.
- **SEO metadata and sitemap:** Added build-time static HTML shells with page-specific titles, descriptions, Open Graph and Twitter tags, and self-referencing canonical URLs (`og:type: "website"`) for `/articles`, `/about-me`, and `/hire-me` in `generate-og-metadata.js`, and updated `generate-sitemap.js` to add `/articles` and remove the redirecting `/resume` entry.
- **Visual consistency:** Updated the `theme-color` meta tag to match the obsidian background.

### Security

- **Dependency audit fixes:** Updated `vite` (`^7.3.8`) and `axios` (`^1.22.0`), and added pnpm overrides for `semver` (`^7.8.6`), `parse5` (`^8.1.1`), and `postcss-selector-parser` (`^7.1.8`) to resolve frontend audit vulnerabilities.

## [v2.10.0] - 2026-12-05

### Added

- **Markdown images:** Added an optional `eager` keyword to the markdown image transformer to opt specific images out of lazy loading, and documented it in the markdown image container docs.
- **Test coverage:** Added unit tests for lazy and eager image loading (articles, cards, footer, scroll-back-to-top), homepage lazy illustrations, and the responsive hero `picture` element, and updated Playwright E2E specs for lazy-loaded footer timing and article read tracking.

### Changed

- **Image lazy loading:** Lazy loaded below-the-fold and hidden images across the site, including article and story images, article recommendation and hub card thumbnails, the global footer, and the scroll-back-to-top button, while keeping above-the-fold and initial cards eager.
- **Hero illustration:** Rendered the hero illustration with a responsive `picture` element and deferred below-the-fold and hidden homepage illustrations.
- **CI:** Added a `setup-meilisearch` composite action with a pinned Meilisearch release and caching, shared across workflows, and switched Playwright E2E tests to run against the production preview build with a shared API proxy config.

### Fixed

- **Production mount deadlock:** Deferred initial app mounting via `router.isReady().then(...)` so lazy route components resolve before `FooterSection` mounts without triggering a production ESM top-level `await` deadlock.
- **CSP fonts:** Allowed `data:` URIs in the Nginx `font-src` CSP directive so data-embedded fonts load in production.
- **Security audits:** Resolved frontend dependency audit vulnerabilities, including a `minimatch` override update.

## [v2.9.0] - 2026-11-29

### Added

- **Origin firewall automation:** Added `infrastructure/scripts/sync_cloudflare_ufw.sh` (with dry-run support and `--apply`/`--prune-anywhere` flags) to restrict UFW HTTP/HTTPS rules to official Cloudflare IPv4 and IPv6 ranges, and documented the script in `infrastructure/README.md`.
- **Content:**
  - Added a new technical article: "How to stop bots from bypassing Cloudflare and hitting your server directly".
  - Added an "Updating Voxtype" section (covering manual `.deb` upgrades and an automated `update-voxtype` helper script) to "How to set up Voxtype for local voice-to-text on Linux".

### Fixed

- **Origin exposure & Nginx soft-404s:** Added a port 80 `default_server` fallback block returning `444` for unmatched hostnames, prioritized `/assets/` with `try_files $uri =404`, expanded blocked sensitive extensions and framework paths, extended static asset caching and routing extensions, and suppressed `log_not_found` noise for static assets.

## [v2.8.0] - 2026-11-15

### Added

- **Code wrapping and copy controls:** Added global footer "Wrap code" preference persisted in `localStorage` (`wrapCodeEnabled`), per-block line-wrapping toggles, and clipboard copy support with toast notifications for `CodeOutput` blocks.
- **Shiki language support:** Added `toml` syntax highlighting support in the Shiki highlighter.
- **Content:** Added a new technical article: "How to set up Voxtype for local voice-to-text on Linux".
- **Test coverage:** Added unit tests for `CodeContainer`, `CodeOutput`, `WrapToggleButton`, `CopyCodeButton`, `useCodeWrap`, `useClipboardCopy`, Shiki `toml` highlighting, async highlighting race protection, and `CF-Connecting-IP` rate limiting, along with Playwright E2E tests for code wrapping.

### Changed

- **Code container architecture:** Extracted shared code header layout, wrapping state, and clipboard logic from `CodeBlock` into reusable `CodeContainer`, `WrapToggleButton`, and `CopyCodeButton` components and `useCodeWrap` and `useClipboardCopy` composables.

### Fixed

- **Rate limiting IP detection:** Updated `get_remote_address` to prioritize Cloudflare's `CF-Connecting-IP` header and ignore client-injected `X-Forwarded-For` headers to prevent rate limit bypasses.
- **Security audits:** Resolved frontend dependency audit vulnerabilities.
- **End-to-end test reliability:** Updated Playwright search and metric tracking specs to work reliably against both seeded CI test indices and populated local development indices.

## [v2.7.0] - 2026-10-25

### Added

- **LLM-friendly content standard (llms.txt):** Implemented the `llms.txt` and `llms-full.txt` standards with build-time automation via `generate-llms-txt.js`, exporting raw Markdown endpoints (`.md`) for all articles.
- **AI agent discoverability:** Updated `robots.txt` to allow AI agents, added an `llms.txt` link in the website footer, and included an alternate link tag in `index.html`.
- **Keyboard shortcut component:** Introduced the `KeyboardKey` component and custom `[[key]]` Markdown syntax for rendering styled keyboard shortcuts.
- **Admonition title formatting:** Added support for inline code and Markdown formatting inside admonition block titles.
- **Content:** Added two new educational resources:
  - Course: "Full-stack web deployment from scratch"
  - Article: "How to safely open temporary firewall ports for local development on Linux"

### Changed

- **Nginx configuration:** Added a dedicated `.md` location block with `text/markdown; charset=utf-8` and caching headers.

### Fixed

- **Nginx hub routing:** Removed directory check from `try_files` to eliminate 403 Forbidden errors on hub routes (`/blogs`, `/courses`, `/astronomy`).
- **Process management:** Added `autostart` and `autorestart` directives to Supervisor configuration for improved backend uptime.
- **About Me page:** Fixed assembly code snippet indentation.
- **Security audits:** Resolved frontend dependency audit vulnerabilities.

## [v2.6.0] - 2026-10-11

### Added

- **Syntax highlighting theme:** Switched Shiki highlighter theme to GitHub Dark and added Vue.js syntax highlighting support.
- **Content:** Added two new technical articles:
  - "How to replace Font Awesome with compile-time inline SVGs in Vite"
  - "How to block URLs in browser developer tools to test error handling"
- **Test coverage:** Added unit tests for `CodeBlock` component and Shiki service methods.

### Changed

- **Highlighter performance:** Refactored Shiki highlighter to initialize as a singleton and added a custom background-color purge transformer.
- **Dependencies:** Updated core frontend dependencies including Vue (`^3.5.43`), Vue Router (`^5.4.0`), Shiki (`^4.5.0`), KaTeX (`^0.19.0`), and Vite (`^7.3.7`).

### Fixed

- **Security audits:** Resolved frontend dependency audit vulnerabilities.

## [v2.5.0] - 2026-09-13

### Added

- **Static Open Graph metadata & image generation:** Added build-time generation of static Open Graph / Twitter card HTML shells and automatic conversion of article cover SVGs to high-resolution PNG preview images using `@resvg/resvg-js` and `gray-matter`.
- **Content:** Added a new technical article:
  - "How to self-host Google Fonts with Fontsource to improve web performance"

### Changed

- **Nginx routing:** Updated Nginx fallback configuration to check `$uri/index.html` before `$uri` to eliminate redundant 301 redirects on article routes and serve prerendered OG metadata directly.
- **Repository configuration:** Added `.gitattributes` to enforce consistent LF line endings and exclude Jupyter notebooks from language breakdown statistics.

### Fixed

- **Security audits:** Resolved frontend audit vulnerabilities across dependencies.

## [v2.4.0] - 2026-08-29

### Added

- **Markdown math support:** Integrated KaTeX and created a custom Markdown transformer for rendering inline and block math equations.
- **Video player controls & loop modifier:** Added default browser playback controls (`controls`), `playsinline`, and `preload="metadata"` to `VideoWithCaption.vue`, along with an optional `loop` container modifier for looping clips.
- **Hire Me page markdown migration:** Migrated the Hire Me page to a dynamic markdown-powered layout using `content.md`.
- **Content:** Added four new technical articles:
  - "How to fix sticky hover states on mobile using CSS hover media queries"
  - "Benchmarking laptop coolers and extreme heat performance"
  - "How to enforce code quality with pre-commit"
  - "How to protect a home server from power outages with NUT and a UPS"

### Changed

- **Package manager migration:** Migrated the frontend workspace to `pnpm v11` with supply-chain protections and package override configurations.
- **Infrastructure & performance:** Optimized Nginx configuration for better caching, security header enforcement, and maintainability.
- **Backend architecture:** Split backend Python dependencies into separate production (`requirements.txt`) and development (`requirements-dev.txt`) files.
- **Dependencies:** Upgraded core frontend and backend dependencies including Vue (`^3.5.33`), Vitest (`^4.1.0`), Axios (`^1.16.1`), and esbuild (`^0.28.1`).

### Fixed

- **Security audits:** Resolved backend and frontend audit vulnerabilities across multiple dependencies.
- **CI/CD:** Updated GitHub Actions pipeline to ensure `pipeline-success` accurately fails when prerequisite jobs fail.

## [v2.3.0] - 2026-04-25

### Added

- **Content:** Added three new technical articles: "How to fix soft 404s", "Scanning a server with nmap", and "Optimizing global performance with a CDN and Nginx caching".
- **Feature:** Added `setuprkhis.com` to the "My Websites" showcase column.

### Changed

- **UI/UX:** Improved "Copy" button positioning within sentences and enhanced accessibility with `aria-label`.
- **Dependencies:** Updated several core dependencies including `axios`, `vite`, `pytest`, and `python-dotenv`.

### Fixed

- **Security:** Resolved vulnerabilities in `postcss` (^8.5.10) and `follow-redirects` (^1.16.0) via dependency overrides.

## [v2.2.0] - 2026-04-05

### Added

- **Pagination support:** Introduced `offset` and `limit` to the article search API for better performance and scalability.
- **Batch loading:** The "Load more" functionality now fetches articles in batches instead of one by one.
- **Improved E2E tests:** Refactored metric tracking tests to handle asynchronous index updates and parallel execution more reliably.

### Fixed

- Fixed a bug where "Load more" would redundantly fetch previously loaded articles.
- Resolved flakiness in E2E tests caused by race conditions in metric increments.

## [v2.1.0] - 2026-03-09

### Added

- **Optimistic UI (Claps):** Enhanced the "clap" interaction to update the UI immediately upon click, significantly improving perceived responsiveness.
- **Request batching & debouncing:** Replaced multiple per-click API calls with a single batched request sent after a 1-second debounce, optimizing backend performance.
- **Reliability:** Integrated `fetch` with `keepalive` and `pagehide` listeners to ensure pending claps are successfully transmitted even if the user navigates away or closes the tab.
- **Backend API:** Updated the clap increment endpoint to support bulk updates via a `count` parameter.

### Tests

- Added unit tests for the frontend debounce and batching logic.
- Added backend integration tests for bulk clap count increments.

## [v2.0.1] - 2026-03-03

### Changed

- **Image transformer:** Migrated the `ImageWithCaption` component from the default inline Markdown image syntax (`![alt](path "caption")`) to a `markdown-it-container` block, enabling rich slot-based captions that support Vue components.
- **Content:** Updated all `content.md` files across `blogs/`, `astronomy/`, and `courses/` to use the new `::: image` container syntax (143 images across 10 files).
- **ImageWithCaption component:** Replaced the `image-caption` prop with a default slot, allowing captions to contain arbitrary HTML and Vue components.
- **Views:** Migrated `HireMe.vue` and `AboutMeFullStory.vue` to use the new slot-based caption API.

### Tests

- Rewrote `transformer-image.test.js` to cover the new container syntax.
- Updated `ImageWithCaption.test.js` to use slot-based caption testing.

## [v2.0.0] - 2026-02-26

### Added

- **Architecture (v2.0):**
  - **Markdown content authoring:** Migrated entire article content from individual Vue files (`index.vue`) to unified Markdown (`content.md`) files for better authoring and separation of concerns.
  - **Custom rendering engine:** Developed a comprehensive system of custom Vue-based Markdown transformers (headers, lists, code blocks, images, videos, admonitions, tables, and YouTube embeds) to render Markdown into functional Vue components.
- **SEO and routing:**
  - **Nginx redirect map:** Added an Nginx configuration map to handle automatic redirection of old camelCase URLs to their new kebab-case equivalents, preserving SEO rankings and external links.
- **New components:**
  - `InlineIcon.vue` for embedding SVG icons directly within text paragraphs.
  - `DataTable.vue` component for rich data presentation.
  - Automated component importing using `unplugin-vue-components`.
- **Content:**
  - New guides on battery capacity monitoring on Linux, configuring UFW/Fail2Ban, and design warping in Inkscape.

### Changed

- **Frontend refactoring:** Consolidated separate blog, course, and astronomy pages into a single abstract layout component, significantly reducing code duplication.
- **CI/CD and security:**
  - Major dependency upgrades including Vue Router v5.0, Gunicorn v24, Meilisearch v0.40, and Pandas v3.0.
  - Improved "Edit on GitHub" links to target the new `content.md` source files.

## [v1.1.0] - 2026-01-27

### Added

- **Content:**
  - New blog post: "How to set up a secure cloud server with Ubuntu and SSH".
  - New course: "Benchmarking Embedding Models".
  - Project showcase section to README with image preview.
  - Monthly maintenance checklist to README.
- **Components and features:**
  - `OrderedList` and `OrderedItem` components.
  - `useImageModal` composable for improved image handling.
- **Community and documentation:**
  - `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, and `CODEOWNERS` files.
  - Issue templates (Bug Report, Feature Request) and Pull Request template.

### Changed

- **Refactoring:**
  - Refactored article components to utilize the `useArticleContent` composable.
  - Optimized SVG images and adjusted CSS styling for better performance and consistency.
- **CI/CD:**
  - Improved pipelines with better caching, retry mechanisms, and fixes for flaky tests.
  - Updated dependencies including Vue, Vite, and FastAPI.

### Security

- Enhanced Content Security Policy (CSP) headers.

## [v1.0.0] - 2026-01-06

### Added

- **Initial release:** Announcing the first official release of [imadsaddik.com](https://imadsaddik.com/), a self-hosted personal website and blog platform.
- **Design:** Custom design created in Inkscape, featuring a dark, space-inspired UI with dedicated sections for technical blogs, free courses, and astronomy tutorials.
- **Tech stack:**
  - **Frontend:** Vue.js (Vite)
  - **Backend:** FastAPI
  - **Search engine:** Self-hosted Meilisearch instance.
- **CI/CD and automation:**
  - **Quality gates:** Automated linting (Ruff, ESLint) and formatting (Prettier).
  - **Testing:** Full suite of Unit, Integration, and End-to-End (Playwright) tests.
  - **Security scanning:** Automated security checks using OWASP ZAP.
  - **Deployment:** Zero-downtime deployment to DigitalOcean via SSH.
- **Infrastructure and security:**
  - **Server:** Ubuntu VM on DigitalOcean protected by UFW firewall and Fail2Ban.
  - **Web server:** Nginx configured with strict caching rules and security headers (CSP).
  - **Monitoring:** Real-time resource tracking with Btop and traffic analysis with GoAccess.
  - **Performance:** Global delivery optimization via Cloudflare CDN.

[v3.0.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v2.10.0...v3.0.0
[v2.10.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v2.9.0...v2.10.0
[v2.9.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v2.8.0...v2.9.0
[v2.8.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v2.7.0...v2.8.0
[v2.7.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v2.6.0...v2.7.0
[v2.6.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v2.5.0...v2.6.0
[v2.5.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v2.4.0...v2.5.0
[v2.4.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v2.3.0...v2.4.0
[v2.3.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v2.2.0...v2.3.0
[v2.2.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v2.1.0...v2.2.0
[v2.1.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v2.0.1...v2.1.0
[v2.0.1]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v2.0.0...v2.0.1
[v2.0.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v1.1.0...v2.0.0
[v1.1.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/compare/v1.0.0...v1.1.0
[v1.0.0]: https://github.com/ImadSaddik/ImadSaddikWebsite/releases/tag/v1.0.0
