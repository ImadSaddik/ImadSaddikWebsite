# AGENTS.md

ImadSaddikWebsite is the source code for [imadsaddik.com](https://imadsaddik.com/), a personal website featuring blog posts, courses, and astronomy tutorials. Articles are written as Markdown files transformed into Vue components at build time, indexed in Meilisearch, served through a FastAPI backend alongside SQLite visitor tracking, and rendered by a Vue 3 frontend.

## Repository map

The repository contains two main packages and supporting directories. Read the nested `AGENTS.md` file before modifying code in either package because tools that only read from the repository root do not auto-load subdirectory guides.

- `backend/`: Python 3.13 + FastAPI API, Meilisearch search service, SQLite visitor tracking, and helper scripts. Read [backend/AGENTS.md](./backend/AGENTS.md).
- `frontend/`: Vue 3 + JavaScript + Vite SPA, Markdown-to-Vue pipeline, Vitest unit tests, and Playwright E2E tests. Read [frontend/AGENTS.md](./frontend/AGENTS.md).
- `frontend/notes/`: Focused frontend references loaded on demand. Start with [component-design-cycle.md](./frontend/notes/component-design-cycle.md).
- `frontend/vite/markdown/`: Custom `markdown-it` transformers for articles. See [README.md](./frontend/vite/markdown/README.md).
- `infrastructure/`: Production Nginx, Supervisor, systemd, and maintenance scripts. See [README.md](./infrastructure/README.md).
- `bash_scripts/`: Local tmux startup and image optimization utilities. See [README.md](./bash_scripts/README.md).
- `dashboard_analysis/`: Nginx log analysis scripts and notebooks. See [README.md](./dashboard_analysis/README.md).

## Dev environment

The frontend runs on port 8080 and proxies `/api` requests to the FastAPI backend on port 8000. Meilisearch runs on port 7700 using the master key configured in `backend/.env`.

```bash
# Start Meilisearch (from your Meilisearch data directory)
./meilisearch --master-key='aStrongMasterKey'

# Start backend
cd backend
pip install -r requirements-dev.txt
cp .env.example .env
uvicorn main:app --reload --host 0.0.0.0 --port 8000

# Start frontend
cd frontend
pnpm install
pnpm dev
```

You can also launch all three local services together in a tmux session using [run_all_services_tmux.sh](./bash_scripts/run_all_services_tmux.sh) after confirming the paths inside that script match your machine.

## Working style

Development follows a collaborative pair-programming workflow where I write code and you act as the lead architect and code reviewer. Because you are the long-term maintainer of this repository, never treat implementation as an opaque black box.

- **Explain the approach**: Outline the concept, design decisions, and trade-offs before or alongside code changes.
- **Work in small increments**: Keep each change focused and easy to verify against the running app or test suite.
- **Backtrack and refine**: Pause after proving the direction works, check edge cases, and clean up code smells before finishing.

## Universal code quality

Apply these cross-repository standards whenever writing, refactoring, or reviewing code.

- **Avoid over-engineering**: Implement only what the task requires. Never introduce speculative abstractions, unprompted features, or refactors in unrelated files.
- **Clean code audit**: Load [.agents/skills/clean-code/SKILL.md](./.agents/skills/clean-code/SKILL.md) when designing features, reviewing code, or planning refactors.
- **Scoped Boy Scout Rule**: Leave touched code cleaner than you found it, while avoiding unrequested cosmetic sweeps across unrelated files.
- **Intention-revealing names**: Use clear full names across variables, functions, classes, CSS classes, props, and API fields. Avoid unnecessary abbreviations (`description` instead of `desc`, `button` instead of `btn`).
- **No banner comments**: Do not write decorative divider lines (`# -----`, `// *****`). Organize code with modular functions and descriptive names instead.

## Documentation and communication

Keep repository docs and explanations direct, readable, and consistent.

- **Writing style**: Load the global `writing-style` skill when writing, editing, or reviewing markdown documentation, articles, and guides.
- **Relative documentation links**: Always use relative paths inside `.md` files instead of `file:///` URLs.
- **Paragraph-first explanations**: Explain design decisions and trade-offs in paragraphs rather than fragmented bullet lists. Reserve lists for inventories, checklists, commands, and test summaries.
- **Narrative documentation**: Introduce every bullet list in `.md` files with a lead-in sentence or paragraph.
- **Balanced heading hierarchy**: Use sentence case without numbered prefixes, leave an empty line before and after each heading, and never place a single child subheading under a parent heading.

## Verification and reliability

Protect runtime honesty and test quality across both backend and frontend.

- **No test-induced design damage**: Never add runtime test branches (such as `if is_test`) solely to appease mocks or tests. Update tests to match real production behavior.
- **High-leverage tests**: Prioritize end-to-end user flows, API contract boundaries, and critical edge cases instead of trivial tests written to inflate counts.
- **Fail fast**: Never hide outages or bugs behind synthetic fallback data or silent exception swallowers in backend logic or core utilities.
- **Verify external APIs**: Check official documentation before guessing signatures or config options for version-sensitive dependencies such as Vue 3.5, Vue Router 5, FastAPI, Pydantic 2, `meilisearch-python-sdk`, Vite 7, and Playwright.
- **Verify at runtime**: Do not rely on static reading alone for suspected bugs. Run a targeted test or minimal reproduction script before concluding.

## Security baseline

Follow these guardrails on every change across the repository.

- Never commit `.env` files, real API keys, or production secrets (`backend/core/config.py` reads Meilisearch settings from environment variables).
- Sanitize all values interpolated into Meilisearch filter strings using `MeilisearchService._sanitize()`.
- Always encode user-supplied URL values with `encodeURIComponent()` on the frontend.
- Keep rate limiting (`slowapi` via `core/limiter.py`) and strict Pydantic validation on all backend endpoints.
- Follow the [conventional commits](https://www.conventionalcommits.org/) format described in [CONTRIBUTING.md](./CONTRIBUTING.md) (`type: description`).
