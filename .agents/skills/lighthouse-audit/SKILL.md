---
name: lighthouse-audit
description: Run headless Google Lighthouse performance, accessibility, best practices, and SEO audits on ImadSaddikWebsite views across desktop and mobile, with automatic small, medium, and large article discovery and JSON report analysis.
---

# Lighthouse audit skill

This skill provides procedural instructions and automation scripts to run headless Google Lighthouse audits across ImadSaddikWebsite frontend views on desktop and mobile devices.

## System overview and environment

Lighthouse evaluates pages across four categories. Those categories are Performance, Accessibility, Best Practices, and SEO.

Audits run against the production preview build rather than the Vite dev server so that CSS bundling, minification, tree-shaking, and code splitting reflect real user conditions. Chrome runs in headless mode (`--headless=new`) without opening visible browser windows.

The Python scripts require only the standard library plus `rich` and `httpx`, along with Node.js (`npx lighthouse`) and a Chrome or Chromium installation.

### Target server requirements

Before running audits, build the frontend and start the preview server on port 8080:

```bash
cd frontend
pnpm build
pnpm preview
```

The runner checks both `http://localhost:8080` and `http://localhost:8000/api/health` before starting audits, and it exits with an actionable message if either service is offline. Keep Meilisearch running on port 7700 as well so that article recommendations, clap counts, search, and visitor tracking succeed without console errors skewing Best Practices scores.

## Audited views

The suite covers the site's main static routes plus three articles chosen automatically by scanning `frontend/src/articles/*/*/content.md` by file size. No browser storage seeding is required because the website uses a single dark space palette and has no watchlist feature.

- **Home (`home`, `/`)**: Landing page load performance, hero rendering, and navigation layout stability.
- **Articles hub (`articles`, `/articles`)**: Search, filter sidebar, and card listing rendering.
- **Small article (`article_small`, smallest `content.md`)**: Lightest article route (for example, a YouTube-first course page) to verify baseline article overhead.
- **Medium article (`article_medium`, median `content.md`)**: Representative blog post with mixed prose, media, and code blocks.
- **Large article (`article_large`, largest `content.md`)**: Heaviest article route to expose regressions in Shiki highlighting, DOM size, lazy-loaded images, TBT, and CLS.
- **About me (`about_me`, `/about-me`)**: Long-form story page typography, images, and layout stability.
- **Hire me (`hire_me`, `/hire-me`)**: Service page rendering and interactive links.

## Command-line interface usage

The CLI lives at `.agents/skills/lighthouse-audit/scripts/lighthouse_cli.py` and exposes two subcommands (`run` and `analyze`).

### Running audits

The `run` command runs headless Lighthouse against configured views or a custom URL, writes JSON and HTML reports to `.agents/skills/lighthouse-audit/reports/`, and prints a Rich summary table plus failure diagnostics.

- Run all default views across both mobile and desktop:

  ```bash
  python3 .agents/skills/lighthouse-audit/scripts/lighthouse_cli.py run --all
  ```

- Run one view on mobile:

  ```bash
  python3 .agents/skills/lighthouse-audit/scripts/lighthouse_cli.py run --view home --form-factor mobile
  ```

- Run a custom URL on desktop:

  ```bash
  python3 .agents/skills/lighthouse-audit/scripts/lighthouse_cli.py run --url http://localhost:8080/courses/elasticsearch-for-beginners --form-factor desktop
  ```

### Analyzing existing reports

The `analyze` command parses saved Lighthouse JSON reports and prints summary tables and optional diagnostics without re-running Chrome.

- Analyze every report in the reports directory:

  ```bash
  python3 .agents/skills/lighthouse-audit/scripts/lighthouse_cli.py analyze
  ```

- Analyze one specific report file:

  ```bash
  python3 .agents/skills/lighthouse-audit/scripts/lighthouse_cli.py analyze --file .agents/skills/lighthouse-audit/reports/home_mobile.json
  ```

- Emit a Markdown table suitable for pull requests or notes:

  ```bash
  python3 .agents/skills/lighthouse-audit/scripts/lighthouse_cli.py analyze --markdown
  ```

## Core Web Vitals thresholds

Evaluate audit outputs against the standard Core Web Vitals targets.

- **Largest Contentful Paint (LCP)**: Good is at most 2.5s, needs improvement is at most 4.0s, and poor is above 4.0s.
- **Cumulative Layout Shift (CLS)**: Good is at most 0.1, needs improvement is at most 0.25, and poor is above 0.25.
- **Total Blocking Time (TBT)**: Good is at most 200ms, needs improvement is at most 600ms, and poor is above 600ms.
- **First Contentful Paint (FCP)**: Good is at most 1.8s.

## Relationship with Playwright

Playwright tests live under `frontend/tests/e2e/` and verify functional flows, navigation, filtering, responsiveness, and accessibility assertions via `pnpm test:e2e`. Use this Lighthouse skill alongside Playwright to verify real-world web performance scores and Core Web Vitals regressions after UI or build changes.
