# Backend AGENTS.md

These guidelines apply to the Python 3.13 FastAPI backend under `backend/`. See the root [AGENTS.md](../AGENTS.md) for universal working style, verification, and security rules.

## Architecture and conventions

Follow these backend-specific conventions when adding or updating API routes, services, models, database helpers, or scripts.

### Module layout

Keep code separated by concern so routes stay thin and easy to read.

- `api/`: FastAPI route handlers (`search.py`, `article.py`, `visitors.py`). All routers mount under `/api` in [main.py](./main.py), with `visitors` mounted at `/api/visitors`.
- `services/`: External integrations and business logic (`meilisearch.py` for search and metrics, `geolocation.py` for IP lookup and bot checks).
- `models/`: Pydantic request and response schemas (`document.py`, `search.py`, `article.py`, `visitor.py`).
- `enums/`: String enums for domain values (`ArticleType`, `SortableField`, `SortOrder`, `VisitorPageType`).
- `core/`: Application configuration (`config.py`) and `slowapi` rate limiter (`limiter.py`).
- `database.py`: Async SQLite (`aiosqlite`) schema initialization and visitor persistence using WAL mode.
- `scripts/`: Standalone CLI utilities such as [seed_meilisearch.py](./scripts/seed_meilisearch.py).

### Configuration and Meilisearch

Settings load from environment variables via `Settings(BaseSettings)` in [core/config.py](./core/config.py). The backend uses a single Meilisearch index configured by `MEILISEARCH_INDEX_NAME` (defaulting to `articles`), using `meilisearch-python-sdk` 7.0.4.

- Always sanitize user-supplied filter values (`year`, `tags`, `name`, `document_type`) with `MeilisearchService._sanitize()` before embedding them in Meilisearch filter expressions.
- Use `ArticleType` values (`blog-post`, `course-post`, `astronomy-post`) rather than hardcoded type strings.
- Disjunctive facet queries run concurrently via `asyncio.gather` in `MeilisearchService.search()` so sibling options remain visible when filters are active. Keep new facet queries parallel instead of sequential.

### Rate limiting and exception handling

Apply `@limiter.limit(...)` from `core/limiter.py` to every new public endpoint (existing routes use `"30/minute"`). Global handlers registered in [main.py](./main.py) live in [exception_handlers.py](./exception_handlers.py) and handle `RequestValidationError`, `HTTPException`, and unhandled `Exception`. Log unexpected errors with `logger.exception(...)` from [logger.py](./logger.py), and raise explicit `HTTPException` responses with accurate status codes (for example, `404` when a document is not found).

### Validation, payloads, and typing

Protect API boundaries and keep Python functions concise and readable.

- **Validate at the edge**: Use Pydantic models, enums, and `Field` bounds (such as `ge=1, le=10` on limits or 4-digit year validation in `SearchFilters`) so invalid input returns `422` before reaching service logic.
- **Keep payloads minimal**: Return only fields the frontend renders. Use dedicated response models in `models/` instead of returning raw Meilisearch dictionaries.
- **Prefer clear types over raw structures**: Use domain `NamedTuple` classes or Pydantic models instead of anonymous multi-item tuples, and Python 3.12+ `type` aliases when nested generics become hard to scan.
- **Keep comprehensions simple**: Use list or dict comprehensions only for straightforward one-line transformations. Use explicit `for` loops with early guard clauses (`if not condition: continue`) when logic involves multiple checks or conversions.
- **Use Rich for CLI scripts**: When writing or updating scripts under `scripts/`, use the `rich` library for clean terminal output and progress reporting.

## Commands

Run backend commands from `backend/` using Python 3.13 with dependencies installed from `requirements-dev.txt`.

### Development server and seeding

Start the FastAPI server on port 8000, and seed Meilisearch from the repository root when setting up a fresh index:

```bash
pip install -r requirements-dev.txt
cp .env.example .env
uvicorn main:app --reload --host 0.0.0.0 --port 8000

# From the repository root (requires Meilisearch running on port 7700)
python backend/scripts/seed_meilisearch.py
```

### Testing

Tests live under `backend/tests/` and run with `pytest` and `pytest-asyncio` (configured in [pytest.ini](./pytest.ini)). Unit tests run in isolation, while integration tests require a running Meilisearch instance.

```bash
pytest -vv
pytest tests/unit -vv
pytest tests/integration -vv
pytest --cov -vv
```

### Linting and formatting

Ruff is configured in [ruff.toml](./ruff.toml) with line length 120, Python 3.13 target, and double quotes. Run both checks before finishing backend changes:

```bash
ruff check .
ruff format .
```
