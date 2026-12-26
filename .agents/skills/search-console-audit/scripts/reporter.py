from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from rich import box
from rich.console import Console
from rich.panel import Panel
from rich.table import Table


@dataclass(frozen=True)
class MetricSpec:
    """Display metadata and rating thresholds for a CrUX metric."""

    key: str
    label: str
    unit: str
    good_max: float
    needs_improvement_max: float


CRUX_METRIC_SPECS: tuple[MetricSpec, ...] = (
    MetricSpec("largest_contentful_paint", "LCP", "ms", 2500.0, 4000.0),
    MetricSpec("cumulative_layout_shift", "CLS", "", 0.10, 0.25),
    MetricSpec("interaction_to_next_paint", "INP", "ms", 200.0, 500.0),
    MetricSpec("first_contentful_paint", "FCP", "ms", 1800.0, 3000.0),
    MetricSpec("experimental_time_to_first_byte", "TTFB", "ms", 800.0, 1800.0),
    MetricSpec(
        "experimental_largest_contentful_paint_with_softnavs",
        "LCP (softnavs)",
        "ms",
        2500.0,
        4000.0,
    ),
    MetricSpec(
        "experimental_cumulative_layout_shift_with_softnavs",
        "CLS (softnavs)",
        "",
        0.10,
        0.25,
    ),
    MetricSpec(
        "experimental_interaction_to_next_paint_with_softnavs",
        "INP (softnavs)",
        "ms",
        200.0,
        500.0,
    ),
    MetricSpec(
        "experimental_first_contentful_paint_with_softnavs",
        "FCP (softnavs)",
        "ms",
        1800.0,
        3000.0,
    ),
)


class AuditReporter:
    """Renders Search Console and CrUX API results as Rich tables, Markdown, or JSON."""

    def __init__(self, console: Console | None = None) -> None:
        self.console = console or Console()

    def save_json_report(self, output_path: Path, payload: dict[str, Any]) -> Path:
        """Persist a structured JSON report under the skill reports directory."""
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        return output_path

    def print_sites(self, sites: list[dict[str, Any]]) -> None:
        table = Table(
            title="Search Console properties", box=box.ROUNDED, show_lines=False
        )
        table.add_column("Property URL", style="cyan")
        table.add_column("Permission level", style="bold")
        for site in sites:
            table.add_row(site.get("siteUrl", ""), site.get("permissionLevel", ""))
        self.console.print(table)

    def print_sitemaps(self, sitemaps: list[dict[str, Any]]) -> None:
        if not sitemaps:
            self.console.print(
                "[yellow]No sitemaps submitted for this property.[/yellow]"
            )
            return

        table = Table(title="Submitted sitemaps", box=box.ROUNDED)
        table.add_column("Sitemap", style="cyan")
        table.add_column("Last downloaded")
        table.add_column("Submitted", justify="right")
        table.add_column("Warnings", justify="right")
        table.add_column("Errors", justify="right")
        table.add_column("Pending", justify="center")

        for sitemap in sitemaps:
            warnings = str(sitemap.get("warnings", "0"))
            errors = str(sitemap.get("errors", "0"))
            submitted_total = sum(
                int(content.get("submitted", 0))
                for content in sitemap.get("contents", [])
            )
            warning_style = "bold yellow" if warnings != "0" else "green"
            error_style = "bold red" if errors != "0" else "green"
            last_downloaded = (sitemap.get("lastDownloaded") or "Never")[:10]

            table.add_row(
                sitemap.get("path", ""),
                last_downloaded,
                str(submitted_total),
                f"[{warning_style}]{warnings}[/{warning_style}]",
                f"[{error_style}]{errors}[/{error_style}]",
                "Yes" if sitemap.get("isPending") else "No",
            )

        self.console.print(table)
        self.console.print(
            "[dim]Google deprecated the sitemap indexed count in the API, so use URL inspection to check indexing status.[/dim]"
        )

    def print_inspections(self, results: list[dict[str, Any]]) -> None:
        if not results:
            self.console.print("[yellow]No inspection results to display.[/yellow]")
            return

        table = Table(title="URL inspection results", box=box.ROUNDED, show_lines=True)
        table.add_column("URL", style="cyan", overflow="fold")
        table.add_column("Verdict", justify="center")
        table.add_column("Coverage state")
        table.add_column("Last crawl", justify="center")
        table.add_column("Crawled as", justify="center")
        table.add_column("Canonical", justify="center")
        table.add_column("Rich results", justify="center")

        issues: list[str] = []
        for item in results:
            url = item["url"]
            inspection = item.get("inspectionResult", {})
            index_status = inspection.get("indexStatusResult", {})
            verdict = index_status.get("verdict", "VERDICT_UNSPECIFIED")
            coverage_state = index_status.get("coverageState", "Unknown")
            last_crawl = (index_status.get("lastCrawlTime") or "Never")[:10]
            crawled_as = index_status.get("crawledAs", "N/A")
            google_canonical = index_status.get("googleCanonical")
            user_canonical = index_status.get("userCanonical")
            canonical_label = _format_canonical_status(google_canonical, user_canonical)
            rich_verdict = inspection.get("richResultsResult", {}).get(
                "verdict", "NONE"
            )

            verdict_style = _verdict_style(verdict)
            table.add_row(
                url,
                f"[{verdict_style}]{verdict}[/{verdict_style}]",
                coverage_state,
                last_crawl,
                crawled_as,
                canonical_label,
                rich_verdict,
            )

            if verdict != "PASS":
                issues.append(f"- [bold]{url}[/bold]: {coverage_state}")
            if (
                google_canonical
                and user_canonical
                and google_canonical != user_canonical
            ):
                issues.append(
                    f"- [bold]{url}[/bold]: canonical mismatch (user: {user_canonical}, Google: {google_canonical})"
                )

        self.console.print(table)
        if issues:
            self.console.print(
                Panel(
                    "\n".join(issues),
                    title="Indexing and canonical notes",
                    box=box.ROUNDED,
                    border_style="yellow",
                )
            )

    def format_inspections_markdown(self, results: list[dict[str, Any]]) -> str:
        lines = [
            "| URL | Verdict | Coverage state | Last crawl | Crawled as | Canonical match |",
            "| --- | --- | --- | --- | --- | --- |",
        ]
        for item in results:
            status = item.get("inspectionResult", {}).get("indexStatusResult", {})
            google_canonical = status.get("googleCanonical")
            user_canonical = status.get("userCanonical")
            match = (
                "Yes"
                if (not google_canonical or google_canonical == user_canonical)
                else "No"
            )
            lines.append(
                f"| {item['url']} | {status.get('verdict', 'N/A')} | "
                f"{status.get('coverageState', 'Unknown')} | "
                f"{(status.get('lastCrawlTime') or 'Never')[:10]} | "
                f"{status.get('crawledAs', 'N/A')} | {match} |"
            )
        return "\n".join(lines)

    def print_analytics(
        self,
        rows: list[dict[str, Any]],
        dimension: str,
        start_date: str,
        end_date: str,
        comparison_rows: list[dict[str, Any]] | None = None,
        comparison_label: str | None = None,
    ) -> None:
        if not rows:
            self.console.print(
                f"[yellow]No Search Analytics rows between {start_date} and {end_date}.[/yellow]"
            )
            return

        title = f"Search analytics by {dimension} ({start_date} to {end_date})"
        table = Table(title=title, box=box.ROUNDED)
        table.add_column(dimension.capitalize(), style="cyan", overflow="fold")
        table.add_column("Clicks", justify="right")
        if comparison_rows is not None:
            table.add_column("Click delta", justify="right")
        table.add_column("Impressions", justify="right")
        table.add_column("CTR", justify="right")
        table.add_column("Avg position", justify="right")

        previous_by_key = (
            {tuple(row.get("keys", [])): row for row in comparison_rows}
            if comparison_rows is not None
            else {}
        )

        for row in rows:
            keys = tuple(row.get("keys", []))
            label = " | ".join(keys)
            clicks = int(row.get("clicks", 0))
            impressions = int(row.get("impressions", 0))
            ctr_percent = float(row.get("ctr", 0.0)) * 100.0
            position = float(row.get("position", 0.0))

            columns = [label, f"{clicks:,}"]
            if comparison_rows is not None:
                previous_clicks = int(previous_by_key.get(keys, {}).get("clicks", 0))
                delta = clicks - previous_clicks
                style = "green" if delta > 0 else ("red" if delta < 0 else "dim")
                sign = "+" if delta > 0 else ""
                columns.append(f"[{style}]{sign}{delta:,}[/{style}]")

            columns.extend(
                [f"{impressions:,}", f"{ctr_percent:.2f}%", f"{position:.1f}"]
            )
            table.add_row(*columns)

        self.console.print(table)
        if comparison_label:
            self.console.print(
                f"[dim]Click delta compared against {comparison_label}.[/dim]"
            )

    def format_analytics_markdown(
        self,
        rows: list[dict[str, Any]],
        dimension: str,
        comparison_rows: list[dict[str, Any]] | None = None,
    ) -> str:
        previous_by_key = (
            {tuple(row.get("keys", [])): row for row in comparison_rows}
            if comparison_rows is not None
            else {}
        )
        has_comparison = comparison_rows is not None
        header = (
            f"| {dimension.capitalize()} | Clicks | Click delta | Impressions | CTR | Avg position |"
            if has_comparison
            else f"| {dimension.capitalize()} | Clicks | Impressions | CTR | Avg position |"
        )
        separator = (
            "| --- | ---: | ---: | ---: | ---: | ---: |"
            if has_comparison
            else "| --- | ---: | ---: | ---: | ---: |"
        )
        lines = [header, separator]

        for row in rows:
            keys = tuple(row.get("keys", []))
            clicks = int(row.get("clicks", 0))
            impressions = int(row.get("impressions", 0))
            ctr_percent = float(row.get("ctr", 0.0)) * 100.0
            position = float(row.get("position", 0.0))
            if has_comparison:
                delta = clicks - int(previous_by_key.get(keys, {}).get("clicks", 0))
                sign = "+" if delta > 0 else ""
                lines.append(
                    f"| {' / '.join(keys)} | {clicks:,} | {sign}{delta:,} | "
                    f"{impressions:,} | {ctr_percent:.2f}% | {position:.1f} |"
                )
            else:
                lines.append(
                    f"| {' / '.join(keys)} | {clicks:,} | {impressions:,} | "
                    f"{ctr_percent:.2f}% | {position:.1f} |"
                )
        return "\n".join(lines)

    def print_crux_record(
        self, target_label: str, record: dict[str, Any] | None
    ) -> None:
        if record is None:
            self.console.print(
                f"[yellow]No CrUX field data available for {target_label} (insufficient Chrome traffic over 28 days).[/yellow]"
            )
            return

        period = record.get("collectionPeriod", {})
        period_label = f"{_format_date_obj(period.get('firstDate'))} to {_format_date_obj(period.get('lastDate'))}"
        metrics = record.get("metrics", {})

        table = Table(
            title=f"CrUX field metrics for {target_label} ({period_label})",
            box=box.ROUNDED,
        )
        table.add_column("Metric", style="cyan")
        table.add_column("p75", justify="right")
        table.add_column("Rating", justify="center")
        table.add_column("Good", justify="right")
        table.add_column("Needs work", justify="right")
        table.add_column("Poor", justify="right")

        for spec in CRUX_METRIC_SPECS:
            metric = metrics.get(spec.key)
            if not metric:
                continue
            raw_p75 = metric.get("percentiles", {}).get("p75")
            if raw_p75 is None:
                continue
            numeric_p75 = float(raw_p75)
            rating_label, rating_style = _rate_metric(numeric_p75, spec)
            good_pct, needs_pct, poor_pct = _extract_histogram_percentages(
                metric.get("histogram", [])
            )
            formatted_p75 = (
                f"{int(numeric_p75)} ms" if spec.unit == "ms" else f"{numeric_p75:.2f}"
            )
            table.add_row(
                spec.label,
                f"[{rating_style}]{formatted_p75}[/{rating_style}]",
                f"[{rating_style}]{rating_label}[/{rating_style}]",
                good_pct,
                needs_pct,
                poor_pct,
            )

        self.console.print(table)

    def format_crux_markdown(
        self, target_label: str, record: dict[str, Any] | None
    ) -> str:
        if record is None:
            return f"No CrUX field data available for `{target_label}`."

        metrics = record.get("metrics", {})
        lines = [
            "| Metric | p75 | Rating | Good | Needs work | Poor |",
            "| --- | ---: | --- | ---: | ---: | ---: |",
        ]
        for spec in CRUX_METRIC_SPECS:
            metric = metrics.get(spec.key)
            raw_p75 = metric.get("percentiles", {}).get("p75") if metric else None
            if raw_p75 is None:
                continue
            numeric_p75 = float(raw_p75)
            rating_label, _ = _rate_metric(numeric_p75, spec)
            good_pct, needs_pct, poor_pct = _extract_histogram_percentages(
                metric.get("histogram", [])
            )
            formatted_p75 = (
                f"{int(numeric_p75)} ms" if spec.unit == "ms" else f"{numeric_p75:.2f}"
            )
            lines.append(
                f"| {spec.label} | {formatted_p75} | {rating_label} | {good_pct} | {needs_pct} | {poor_pct} |"
            )
        return "\n".join(lines)

    def print_crux_history(
        self, target_label: str, record: dict[str, Any] | None, weeks: int
    ) -> None:
        if record is None:
            self.console.print(
                f"[yellow]No CrUX history data available for {target_label}.[/yellow]"
            )
            return

        periods = record.get("collectionPeriods", [])
        metrics = record.get("metrics", {})
        history_specs = [spec for spec in CRUX_METRIC_SPECS[:4] if spec.key in metrics]
        if not periods or not history_specs:
            self.console.print(
                f"[yellow]No CrUX history series returned for {target_label}.[/yellow]"
            )
            return

        start_index = max(0, len(periods) - weeks)
        table = Table(
            title=f"CrUX weekly p75 trend for {target_label}", box=box.ROUNDED
        )
        table.add_column("Window end", style="cyan")
        for spec in history_specs:
            table.add_column(spec.label, justify="right")

        for index in range(start_index, len(periods)):
            end_date = _format_date_obj(periods[index].get("lastDate"))
            row = [end_date]
            for spec in history_specs:
                values = (
                    metrics[spec.key].get("percentilesTimeseries", {}).get("p75s", [])
                )
                raw_value = values[index] if index < len(values) else None
                if raw_value is None:
                    row.append("N/A")
                    continue
                numeric_value = float(raw_value)
                _, style = _rate_metric(numeric_value, spec)
                formatted = (
                    f"{int(numeric_value)} ms"
                    if spec.unit == "ms"
                    else f"{numeric_value:.2f}"
                )
                row.append(f"[{style}]{formatted}[/{style}]")
            table.add_row(*row)

        self.console.print(table)


def _verdict_style(verdict: str) -> str:
    if verdict == "PASS":
        return "bold green"
    if verdict == "PARTIAL":
        return "bold yellow"
    if verdict == "FAIL":
        return "bold red"
    return "yellow"


def _format_canonical_status(
    google_canonical: str | None, user_canonical: str | None
) -> str:
    if not google_canonical and not user_canonical:
        return "[dim]N/A[/dim]"
    if google_canonical == user_canonical:
        return "[green]Match[/green]"
    return "[bold yellow]Mismatch[/bold yellow]"


def _rate_metric(value: float, spec: MetricSpec) -> tuple[str, str]:
    if value <= spec.good_max:
        return ("Good", "bold green")
    if value <= spec.needs_improvement_max:
        return ("Needs work", "bold yellow")
    return ("Poor", "bold red")


def _extract_histogram_percentages(
    histogram: list[dict[str, Any]],
) -> tuple[str, str, str]:
    densities = [float(bucket.get("density", 0.0)) * 100.0 for bucket in histogram]
    while len(densities) < 3:
        densities.append(0.0)
    return (f"{densities[0]:.1f}%", f"{densities[1]:.1f}%", f"{densities[2]:.1f}%")


def _format_date_obj(date_obj: dict[str, Any] | None) -> str:
    if not date_obj:
        return "Unknown"
    return f"{int(date_obj['year']):04d}-{int(date_obj['month']):02d}-{int(date_obj['day']):02d}"
