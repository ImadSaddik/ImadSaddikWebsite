# Naming conventions

Clear naming is the primary way code communicates intent to future maintainers. A strong name answers why something exists, what it represents, and how it is used without requiring a comment.

## Core rules

Apply these rules consistently across Python backend code, Vue components, JavaScript utilities, and CSS.

- **Use intention-revealing names**: Reserve single-letter names for short loop indices (`i`, `j`, `k`) and math formulas. Name elapsed days `elapsed_days`, not `d`.
- **Avoid disinformation**: Do not name a set or dictionary `articlesList` unless it is genuinely a list or array. Use `articles` or `articlesByType`.
- **Make meaningful distinctions**: Avoid filler suffixes such as `data`, `info`, or `obj` when the domain noun is clear (`article`, not `articleDataObj`).
- **Use pronounceable, searchable names**: Choose full words you can say aloud and grep across the codebase (`generation_timestamp`, not `genymdhms`).
- **Match casing to the language**: Use `snake_case` for Python variables and functions, `camelCase` for JavaScript variables and functions, `PascalCase` for classes and Vue components, and `UPPER_SNAKE_CASE` for constants.
- **Avoid unnecessary abbreviations**: Write `user`, `config`, `database`, `description`, and `button` instead of `usr`, `cfg`, `db`, `desc`, and `btn`.
- **Prefix booleans as predicates**: Frame boolean names as yes-or-no questions (`is_valid`, `has_permission`, `canShowDotSeparator`, `shouldAbort`).
- **Replace magic numbers and strings**: Extract repeated literals and thresholds into named constants (for example, `SEARCH_DEBOUNCE_MILLISECONDS` in `frontend/src/constants/api.js` or `ArticleType` enums in `backend/enums/article.py`).
- **Pick one verb per concept**: Stick to one verb for equivalent operations (`get`, `fetch`, or `load`) instead of mixing synonyms across sibling modules.
- **Distinguish nouns and verbs**: Use nouns for classes and components (`MeilisearchService`, `BaseCard`), and verbs for functions and methods (`calculateReadingTime`, `increment_view_count`).
- **Do not encode types in names**: Avoid Hungarian prefixes such as `str_title` or `global_count`. Let context and types convey structure.
- **Do not leak implementation mechanics**: Name functions after what they achieve in the domain (`get_article_recommendations`), not how they transport data (`fetch_via_httpx_with_retry`).
- **Avoid contradictions**: Never name a helper `getCount()` if it mutates state, or `isEmpty` if true means populated.

## Examples

Compare vague names with clearer alternatives that communicate domain intent.

```python
# Bad
d = 0
usr_cfg = {}
temp_res = {k: v for k, v in fields.items() if v}

# Good
elapsed_days = 0
user_config = {}
non_empty_updates = {key: value for key, value in fields.items() if value}
```
