# Refactoring patterns

Use these concrete recipes to simplify messy code without changing observable behavior.

## Extract function or composable

When a function or Vue component mixes unrelated jobs, extract a cohesive unit with a name describing what it accomplishes. In the frontend, move reusable reactive state and side effects into `src/composables/` so that views remain clean coordinators.

## Replace nested conditionals with guard clauses

Deeply nested `if/else` blocks obscure the happy path. Invert preconditions and return early so that the main logic stays flat.

```python
# Before
def get_pay_amount(is_dead, is_separated, is_retired):
    if not is_dead:
        if is_separated:
            return separated_amount
        else:
            if is_retired:
                return retired_amount
            else:
                return normal_pay_amount
    else:
        return dead_amount

# After
def get_pay_amount(is_dead, is_separated, is_retired):
    if is_dead:
        return dead_amount
    if is_separated:
        return separated_amount
    if is_retired:
        return retired_amount
    return normal_pay_amount
```

## Decompose conditional

Extract complex boolean checks into well-named helper functions or Vue `computed` properties so that branches read like plain sentences (for example, `if (canShowDotSeparator)` instead of repeating three conditions inline).

## Replace conditional with polymorphism or configuration map

When adding a new variant (such as a new article type) forces you to edit several parallel `if/else` chains, replace the branching with a configuration map or shared interface. In this repository, `DIRECTORY_MAPPING` and `HUB_MAPPING` in `frontend/src/constants/content.js` follow this pattern so that new types stay centralized.

## Introduce parameter object or dataclass

When several values are always passed together (for example, `query`, `filters`, and `sort_by`), group them into a Pydantic model in Python or a single options object in JavaScript. Parameter objects shrink function signatures and clarify domain boundaries.

## Replace magic numbers with constants

Move unexplained literals (such as `60000`, `300`, or `0.25`) into named constants (`MILLISECONDS_PER_MINUTE`, `SEARCH_DEBOUNCE_MILLISECONDS`, `ARTICLE_READ_THRESHOLD`) so that intent is obvious and updates happen in one place.

## Scoped short-lived async HTTP sessions

Avoid keeping a long-lived mutable HTTP session shared awkwardly across unrelated concurrent tasks. When issuing standalone async requests, scope `async with httpx.AsyncClient(...)` cleanly to the operation or lifespan so that connection cleanup and task isolation remain predictable.
