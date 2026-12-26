# Code review checklist

Use this checklist as a final gate before marking code changes complete.

## Cleanliness and readability

Confirm that the code reads clearly without unnecessary clutter or hidden intent.

- [ ] **Names**: Variables, functions, classes, and CSS classes reveal intent, with no single-letter names outside short loops or math formulas.
- [ ] **Length**: Functions and components stay focused and concise instead of bundling unrelated responsibilities.
- [ ] **Comments**: Comments explain why rather than what, decorative banner comments are absent, and commented-out code is removed.
- [ ] **Formatting**: Backend code passes `ruff check .` and `ruff format .`, and frontend code passes `pnpm lint` and `pnpm format:check`.

## Robustness and safety

Verify that invalid states and failures surface cleanly instead of slipping through silently.

- [ ] **Input validation**: External inputs are validated at the API boundary using Pydantic models, enums, and bounds checks.
- [ ] **Error handling**: Explicit exceptions replace magic return codes, and catch blocks handle specific error conditions without swallowing bugs silently.
- [ ] **Magic values**: Arbitrary numbers, route paths, and repeated strings live in named constants (such as `frontend/src/constants/` or backend enums).
- [ ] **Cleanup**: Event listeners, timers, observers, and async connections are cleaned up cleanly when no longer needed.

## Architecture and design

Ensure that changes stay cohesive and respect repository boundaries.

- [ ] **SOLID**: Modules follow Single Responsibility and depend on clean boundaries rather than tightly coupled internals.
- [ ] **DRY**: Repeated logic is extracted into shared utilities, composables, or service methods without creating speculative abstractions.
- [ ] **Scoped diff**: Changes stay limited to the active task with no unrelated cosmetic sweeps.

## Testing

Confirm that tests protect real behavior rather than inflating counts.

- [ ] **Happy path**: Core user journeys and API contracts have clear tests.
- [ ] **Edge cases**: Boundary conditions, empty responses, and error paths are verified where they matter.
- [ ] **Independence**: Tests pass in isolation and in any order without relying on shared mutable state.
- [ ] **No test-induced damage**: Production code contains no test-only branches or hacks added solely to appease mocks.

## Security

Check the repository's core security guardrails on every change that touches user input, URLs, or backend services.

- [ ] **Secrets**: No `.env` files, API keys, or real tokens are committed.
- [ ] **Filter sanitization**: Values interpolated into Meilisearch filter expressions pass through `MeilisearchService._sanitize()`.
- [ ] **URL encoding**: User-supplied values placed into frontend URLs are encoded with `encodeURIComponent()`.
- [ ] **Rate limiting**: New public backend endpoints apply `@limiter.limit(...)` from `core/limiter.py`.
- [ ] **External links**: Markdown and template external links use `target="_blank"` with `rel="noopener noreferrer"`.
