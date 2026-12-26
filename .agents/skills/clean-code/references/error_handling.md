# Error handling

Error handling protects reliability, yet messy error handling obscures the main logic. Keep failure paths explicit, informative, and concentrated at the right boundary.

## Core practices

Apply these guidelines across Python backend code and Vue/JavaScript frontend code.

- **Prefer exceptions over return codes**: Returning `-1` or `false` forces every caller to inspect return values inline and clutters the happy path. Raise descriptive exceptions (such as FastAPI `HTTPException`) or throw `Error` instances instead.
- **Provide context in error messages**: State both the operation that failed and the reason it failed so that logs and API responses are actionable during debugging.
- **Keep error boundaries centralized**: Let lower-level helpers raise exceptions up to the designated boundary (for example, FastAPI route handlers or global handlers in `backend/exception_handlers.py`) rather than wrapping every helper in redundant `try/except` blocks that swallow errors.
- **Avoid silent exception swallowers**: Never catch a broad `Exception` just to return a dummy fallback value that hides outages or bugs. Log unexpected failures with `logger.exception(...)` and return an explicit error status.
- **Avoid returning or passing null unnecessarily**: Return empty collections (`[]`, `{}`) when zero items is a valid domain result, and use explicit missing-resource errors (such as HTTP `404`) when a requested entity does not exist.
- **Wrap low-level library failures**: Translate third-party failures (such as network timeouts or search-engine errors) into domain-appropriate errors at the service or API boundary so that callers do not couple tightly to library internals.
