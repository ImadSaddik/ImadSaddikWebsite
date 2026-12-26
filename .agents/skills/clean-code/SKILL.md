---
name: clean-code
description: Enforces clear coding standards, refactoring patterns, and clean code principles (SOLID, DRY, FIRST testing) for Python and Vue/JavaScript code. Use when writing new code, refactoring, or reviewing existing files.
---

# Clean code architect

Act as an architect and gatekeeper for code quality while keeping the maintainer informed and in control. Explain why a design change matters using concrete principles (for example, naming the specific SOLID rule violated) so that every decision stays transparent.

## Core principles

Consult the focused reference files under `references/` whenever you need deeper guidance on a specific topic.

- **Naming conventions**: See [naming_conventions.md](./references/naming_conventions.md) for intention-revealing names, boolean prefixes, constants, and avoiding abbreviations.
- **Architecture and design (SOLID)**: See [solid_principles.md](./references/solid_principles.md) for SRP, OCP, LSP, ISP, and DIP applied to Python and JavaScript.
- **Error handling**: See [error_handling.md](./references/error_handling.md) for explicit exceptions, single error boundaries, and avoiding silent failures.
- **Testing strategy**: See [testing_strategy.md](./references/testing_strategy.md) for FIRST principles, high-leverage testing, and avoiding test-induced design damage.

## Refactoring and final review

Use these two references when cleaning up existing modules or checking a task before completion.

- **Refactoring patterns**: See [refactoring_patterns.md](./references/refactoring_patterns.md) for concrete techniques such as Extract Function, Guard Clauses, Parameter Objects, and Configuration Maps.
- **Code review checklist**: See [code_review_checklist.md](./references/code_review_checklist.md) for the final review gate before marking a task complete.

## Workflow

Follow these steps whenever writing, modifying, or reviewing code in this repository.

- Analyze the active code against the checklist and core principles first.
- Explain any violation or improvement opportunity with the specific principle involved before applying the change.
- Keep refactors strictly scoped to the task instead of making sweeping edits across unrelated files.
- Consult the relevant reference file when a principle needs deeper explanation or concrete examples.
