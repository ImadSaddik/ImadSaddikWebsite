from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from rich import box
from rich.console import Console
from rich.panel import Panel
from rich.table import Table

CORE_CATEGORIES = ("performance", "accessibility", "best-practices", "seo")

SCORE_EXCELLENT_THRESHOLD = 90
SCORE_GOOD_THRESHOLD = 50

CLS_GOOD_THRESHOLD = 0.10
CLS_NEEDS_IMPROVEMENT_THRESHOLD = 0.25

MAX_DIAGNOSTIC_ELEMENTS = 3
EXPLANATION_PREVIEW_LIMIT = 160


@dataclass
class CategoryScore:
    """Represents a high-level Lighthouse category score from 0 to 100."""

    key: str
    title: str
    score: int

    @property
    def style(self) -> str:
        """Return a Rich color style matching Lighthouse rating thresholds."""
        if self.score >= SCORE_EXCELLENT_THRESHOLD:
            return "bold green"
        if self.score >= SCORE_GOOD_THRESHOLD:
            return "bold yellow"
        return "bold red"


@dataclass
class CoreWebVitals:
    """Key loading and layout stability metrics from a Lighthouse run."""

    largest_contentful_paint: str = "N/A"
    largest_contentful_paint_numeric: float | None = None

    cumulative_layout_shift: str = "N/A"
    cumulative_layout_shift_numeric: float | None = None

    total_blocking_time: str = "N/A"
    total_blocking_time_numeric: float | None = None

    first_contentful_paint: str = "N/A"
    first_contentful_paint_numeric: float | None = None

    speed_index: str = "N/A"
    speed_index_numeric: float | None = None


@dataclass
class FailedAuditItem:
    """Diagnostic details for a failing Lighthouse audit rule."""

    audit_id: str
    title: str
    category: str
    score: float | None
    display_value: str
    explanation: str
    elements: list[str] = field(default_factory=list)


@dataclass
class AuditReport:
    """Structured representation of a complete Lighthouse JSON report."""

    file_path: Path
    url: str
    form_factor: str
    fetch_time: str
    categories: dict[str, CategoryScore] = field(default_factory=dict)
    vitals: CoreWebVitals = field(default_factory=CoreWebVitals)
    failing_audits: list[FailedAuditItem] = field(default_factory=list)

    @property
    def performance_score(self) -> int:
        category = self.categories.get("performance")
        return category.score if category else 0

    @property
    def accessibility_score(self) -> int:
        category = self.categories.get("accessibility")
        return category.score if category else 0

    @property
    def best_practices_score(self) -> int:
        category = self.categories.get("best-practices")
        return category.score if category else 0

    @property
    def seo_score(self) -> int:
        category = self.categories.get("seo")
        return category.score if category else 0


class LighthouseAnalyzer:
    """Parser and Rich/Markdown presenter for Lighthouse JSON reports."""

    def __init__(self, console: Console | None = None) -> None:
        self.console = console or Console()

    def parse_file(self, file_path: Path) -> AuditReport:
        """Read and parse a Lighthouse JSON report from disk."""
        content = file_path.read_text(encoding="utf-8")
        return self.parse_dict(json.loads(content), file_path=file_path)

    def parse_dict(self, raw_data: dict[str, Any], file_path: Path) -> AuditReport:
        """Convert raw Lighthouse JSON into an AuditReport."""
        return AuditReport(
            file_path=file_path,
            url=raw_data.get("requestedUrl") or raw_data.get("finalUrl") or "Unknown URL",
            form_factor=raw_data.get("configSettings", {}).get("formFactor") or "desktop",
            fetch_time=raw_data.get("fetchTime", ""),
            categories=self._extract_categories(raw_data),
            vitals=self._extract_vitals(raw_data),
            failing_audits=self._extract_failing_audits(raw_data),
        )

    def _extract_categories(self, raw_data: dict[str, Any]) -> dict[str, CategoryScore]:
        categories: dict[str, CategoryScore] = {}
        raw_categories = raw_data.get("categories", {})
        for key, category_data in raw_categories.items():
            score_float = category_data.get("score")
            score = int(round(score_float * 100)) if score_float is not None else 0
            title = category_data.get("title") or key.capitalize()
            categories[key] = CategoryScore(key=key, title=title, score=score)
        return categories

    def _extract_vitals(self, raw_data: dict[str, Any]) -> CoreWebVitals:
        audits = raw_data.get("audits", {})
        return CoreWebVitals(
            largest_contentful_paint=self._extract_metric_display(audits, "largest-contentful-paint"),
            largest_contentful_paint_numeric=self._extract_metric_numeric(audits, "largest-contentful-paint"),
            cumulative_layout_shift=self._extract_metric_display(audits, "cumulative-layout-shift"),
            cumulative_layout_shift_numeric=self._extract_metric_numeric(audits, "cumulative-layout-shift"),
            total_blocking_time=self._extract_metric_display(audits, "total-blocking-time"),
            total_blocking_time_numeric=self._extract_metric_numeric(audits, "total-blocking-time"),
            first_contentful_paint=self._extract_metric_display(audits, "first-contentful-paint"),
            first_contentful_paint_numeric=self._extract_metric_numeric(audits, "first-contentful-paint"),
            speed_index=self._extract_metric_display(audits, "speed-index"),
            speed_index_numeric=self._extract_metric_numeric(audits, "speed-index"),
        )

    def _extract_metric_display(self, audits: dict[str, Any], metric_key: str) -> str:
        return audits.get(metric_key, {}).get("displayValue") or "N/A"

    def _extract_metric_numeric(self, audits: dict[str, Any], metric_key: str) -> float | None:
        return audits.get(metric_key, {}).get("numericValue")

    def _extract_failing_audits(self, raw_data: dict[str, Any]) -> list[FailedAuditItem]:
        audit_category_map = self._build_audit_category_map(raw_data.get("categories", {}))
        raw_audits = raw_data.get("audits", {})

        failing_audits: list[FailedAuditItem] = []
        for audit_id, audit_data in raw_audits.items():
            category = audit_category_map.get(audit_id)
            if not category or not self._is_failing_audit(audit_data):
                continue
            failing_audits.append(self._create_failed_audit_item(audit_id, category, audit_data))
        return failing_audits

    def _build_audit_category_map(self, raw_categories: dict[str, Any]) -> dict[str, str]:
        audit_map: dict[str, str] = {}
        for category_name in CORE_CATEGORIES:
            category_data = raw_categories.get(category_name, {})
            for ref in category_data.get("auditRefs", []):
                ref_id = ref.get("id")
                if ref_id:
                    audit_map[ref_id] = category_name
        return audit_map

    def _is_failing_audit(self, audit_data: dict[str, Any]) -> bool:
        score = audit_data.get("score")
        score_mode = audit_data.get("scoreDisplayMode")
        return score is not None and score < 1.0 and score_mode != "informative"

    def _create_failed_audit_item(
        self,
        audit_id: str,
        category: str,
        audit_data: dict[str, Any],
    ) -> FailedAuditItem:
        return FailedAuditItem(
            audit_id=audit_id,
            title=audit_data.get("title") or audit_id,
            category=category,
            score=audit_data.get("score"),
            display_value=audit_data.get("displayValue") or "",
            explanation=audit_data.get("explanation") or audit_data.get("description") or "",
            elements=self._extract_failed_elements(audit_data),
        )

    def _extract_failed_elements(self, audit_data: dict[str, Any]) -> list[str]:
        elements: list[str] = []
        details = audit_data.get("details", {})
        if not isinstance(details, dict):
            return elements

        for item in details.get("items", []):
            node = item.get("node")
            if not isinstance(node, dict):
                continue

            selector = node.get("selector") or ""
            snippet = node.get("snippet") or ""
            label = f"`{selector}` ({snippet})" if selector else snippet
            if label and label not in elements:
                elements.append(label)
            if len(elements) >= MAX_DIAGNOSTIC_ELEMENTS:
                break
        return elements

    def print_summary_table(self, reports: list[AuditReport]) -> None:
        """Render a Rich comparison table across audit reports."""
        table = Table(
            title="Lighthouse audit summary",
            box=box.ROUNDED,
            header_style="bold cyan",
            expand=True,
        )
        self._configure_summary_columns(table)
        for report in reports:
            self._add_summary_row(table, report)
        self.console.print(table)

    def _configure_summary_columns(self, table: Table) -> None:
        table.add_column("View", style="bold white")
        table.add_column("Device", justify="center")
        table.add_column("Performance", justify="center")
        table.add_column("Accessibility", justify="center")
        table.add_column("Best practices", justify="center")
        table.add_column("SEO", justify="center")
        table.add_column("CLS", justify="center")
        table.add_column("LCP", justify="center")
        table.add_column("TBT", justify="center")
        table.add_column("FCP", justify="center")

    def _add_summary_row(self, table: Table, report: AuditReport) -> None:
        file_stem = report.file_path.stem if report.file_path.name else report.url
        view_name = self._extract_view_name(file_stem)
        device_label = "[cyan]Desktop[/cyan]" if report.form_factor == "desktop" else "[magenta]Mobile[/magenta]"
        table.add_row(
            view_name,
            device_label,
            self._format_category_score(report.categories.get("performance")),
            self._format_category_score(report.categories.get("accessibility")),
            self._format_category_score(report.categories.get("best-practices")),
            self._format_category_score(report.categories.get("seo")),
            self._format_cls_metric(report.vitals),
            report.vitals.largest_contentful_paint,
            report.vitals.total_blocking_time,
            report.vitals.first_contentful_paint,
        )

    def _extract_view_name(self, file_stem: str) -> str:
        for device_suffix in ("_desktop", "_mobile"):
            if file_stem.endswith(device_suffix):
                return file_stem[: -len(device_suffix)]
        return file_stem

    def _format_category_score(self, category: CategoryScore | None) -> str:
        if not category:
            return "-"
        return f"[{category.style}]{category.score}%[/{category.style}]"

    def _format_cls_metric(self, vitals: CoreWebVitals) -> str:
        value = vitals.cumulative_layout_shift
        numeric = vitals.cumulative_layout_shift_numeric

        if numeric is None:
            return value
        if numeric <= CLS_GOOD_THRESHOLD:
            return f"[green]{value}[/green]"
        if numeric <= CLS_NEEDS_IMPROVEMENT_THRESHOLD:
            return f"[yellow]{value}[/yellow]"
        return f"[bold red]{value}[/bold red]"

    def print_diagnostics(self, report: AuditReport) -> None:
        """Render failing audits and element selectors for a single report."""
        report_label = report.file_path.name or report.url
        if not report.failing_audits:
            self.console.print(
                Panel(
                    "[bold green]No audit failures detected across tested rules.[/bold green]",
                    title=f"Diagnostics: {report_label}",
                    box=box.ROUNDED,
                )
            )
            return

        table = Table(
            title=f"Failing audits and diagnostics: {report_label} ({report.form_factor})",
            box=box.ROUNDED,
            header_style="bold red",
        )
        table.add_column("Category", style="cyan", no_wrap=True)
        table.add_column("Audit name", style="bold white", overflow="fold")
        table.add_column("Value / impact", style="yellow", overflow="fold")
        table.add_column("Elements and context", style="dim white", overflow="fold")

        for failure in report.failing_audits:
            table.add_row(
                failure.category.upper(),
                failure.title,
                self._format_failure_score(failure),
                self._format_failure_context(failure),
            )
        self.console.print(table)

    def _format_failure_score(self, failure: FailedAuditItem) -> str:
        if failure.display_value:
            return failure.display_value
        if failure.score is not None:
            return f"{int(failure.score * 100)}%"
        return "-"

    def _format_failure_context(self, failure: FailedAuditItem) -> str:
        if failure.elements:
            return "\n".join(f"- {element}" for element in failure.elements)
        return failure.explanation[:EXPLANATION_PREVIEW_LIMIT]

    def generate_markdown(self, reports: list[AuditReport]) -> str:
        """Generate a Markdown summary table for saved audit reports."""
        lines = [
            "## Lighthouse audit results",
            "",
            "The table below summarizes category scores and Core Web Vitals across audited views.",
            "",
            "| View | Device | Performance | Accessibility | Best practices | SEO | CLS | LCP | TBT | FCP |",
            "| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |",
        ]
        for report in reports:
            lines.append(self._build_markdown_row(report))
        return "\n".join(lines)

    def _build_markdown_row(self, report: AuditReport) -> str:
        file_stem = report.file_path.stem if report.file_path.name else report.url
        view_name = self._extract_view_name(file_stem)
        device = report.form_factor.capitalize()
        return (
            f"| {view_name} | {device} | {report.performance_score}% | {report.accessibility_score}% | "
            f"{report.best_practices_score}% | {report.seo_score}% | {report.vitals.cumulative_layout_shift} | "
            f"{report.vitals.largest_contentful_paint} | {report.vitals.total_blocking_time} | "
            f"{report.vitals.first_contentful_paint} |"
        )
