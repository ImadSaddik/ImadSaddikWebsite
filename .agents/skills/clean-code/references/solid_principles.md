# SOLID principles

These five design principles help keep backend services, frontend utilities, and Vue components flexible and easy to test.

## Single responsibility principle (SRP)

A module, class, or component should have one clear reason to change. Avoid bundling HTTP transport, business logic, persistence, and presentation inside the same file. In this repository, FastAPI routers in `backend/api/` handle HTTP concerns, services in `backend/services/` handle search and geolocation logic, and Pydantic models in `backend/models/` define data contracts.

## Open/closed principle (OCP)

Design entities so that you can extend behavior without rewriting existing control flow. Instead of expanding long `if/else` chains every time a new article type or format arrives, drive behavior from a shared interface or mapping dictionary (such as `DIRECTORY_MAPPING` in `frontend/src/constants/content.js` or `ICON_MAP` in `frontend/src/components/AppIcon.vue`).

## Liskov substitution principle (LSP)

Subtypes must remain safely substitutable wherever their base type is expected. If a subclass alters expected invariants or silently rejects operations supported by its parent, favor composition over inheritance instead.

## Interface segregation principle (ISP)

Avoid wide interfaces or component prop lists that force callers to supply data they never use. Keep Pydantic schemas, composable options, and Vue component props focused on what each consumer genuinely needs.

## Dependency inversion principle (DIP)

High-level policies should depend on clear boundaries rather than hardcoded low-level details. Passing configuration, clients, or helper objects into functions and classes makes components easier to test and swap without rewriting core logic.
