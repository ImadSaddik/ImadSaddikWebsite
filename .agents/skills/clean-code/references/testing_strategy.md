# Testing strategy

Clean tests provide reliable feedback without slowing down changes or distorting production architecture. Treat test code with the same care as production code.

## FIRST principles

Good automated tests share five qualities.

- **Fast**: Keep unit tests quick so that you can run them on every change.
- **Independent**: Ensure that each test sets up its own state and passes in any execution order.
- **Repeatable**: Avoid hidden dependencies on local machine timing, live external websites, or leftover state.
- **Self-validating**: Produce a clear pass or fail result without requiring manual log inspection.
- **Timely**: Add or update tests alongside the feature or bug fix while the behavior is fresh.

## Focused assertions and readability

Each test should verify one clear concept. Avoid chaining unrelated flows (such as searching, filtering, navigating, and submitting feedback) inside one sprawling test function. Split them into focused tests so that a failure immediately highlights what broke.

## Quality over quantity

Do not write shallow tests just to increase test counts or chase vanity coverage numbers. A lean suite covering critical end-to-end flows, API contract boundaries, and realistic edge cases gives stronger confidence than dozens of brittle tests checking private internals. Verify observable behavior and public contracts so that safe internal refactors do not break unrelated tests.

## Avoiding test-induced design damage

Never pollute production code with test-only branches or artificial shortcuts solely to make mocks easier. Tests exist to verify real system behavior.

- Avoid checks such as `if is_test` or environment sniffing inside FastAPI services, Vue components, or composables.
- Update tests to await real async behavior (`flushPromises`, `waitFor`, Playwright assertions) instead of forcing synchronous hacks into production code.
- Keep production dependencies direct and unified rather than introducing dual code paths only for mocked test runs.
