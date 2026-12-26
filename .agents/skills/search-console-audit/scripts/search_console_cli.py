from __future__ import annotations

import datetime as dt
import sys
from argparse import ArgumentParser, Namespace, _SubParsersAction
from pathlib import Path
from typing import Any

from auth import ConfigurationError, get_valid_access_token, resolve_crux_api_key
from clients import ApiRequestError, CruxClient, SearchConsoleClient, fetch_sitemap_urls
from reporter import AuditReporter
from rich import box
from rich.console import Console
from rich.panel import Panel
from rich.progress import Progress

DEFAULT_SITE_URL = "sc-domain:imadsaddik.com"
DEFAULT_ORIGIN = "https://imadsaddik.com"
DEFAULT_SITEMAP_URL = "https://imadsaddik.com/sitemap.xml"
DEFAULT_KEY_URLS: tuple[str, ...] = (
    "https://imadsaddik.com/",
    "https://imadsaddik.com/articles",
    "https://imadsaddik.com/about-me",
    "https://imadsaddik.com/hire-me",
)
DEFAULT_REPORTS_DIR = Path(__file__).resolve().parent.parent / "reports"
SEARCH_ANALYTICS_LAG_DAYS = 3

console = Console()


def main() -> None:
    """Parse CLI arguments and dispatch to the requested Search Console or CrUX command."""
    arguments = _parse_arguments()
    reporter = AuditReporter(console=console)
    try:
        _dispatch_command(arguments, reporter)
    except (ConfigurationError, ApiRequestError, ValueError) as error:
        console.print(
            Panel(f"[bold red]{error}[/bold red]", title="Audit error", box=box.ROUNDED)
        )
        sys.exit(1)


def _dispatch_command(arguments: Namespace, reporter: AuditReporter) -> None:
    handlers = {
        "auth": handle_auth_command,
        "sites": handle_sites_command,
        "sitemaps": handle_sitemaps_command,
        "inspect": handle_inspect_command,
        "analytics": handle_analytics_command,
        "cwv": handle_cwv_command,
        "summary": handle_summary_command,
    }
    handlers[arguments.command](arguments, reporter)


def _parse_arguments() -> Namespace:
    parser = ArgumentParser(
        description="First-party read-only Google Search Console and CrUX audit CLI for ImadSaddikWebsite",
    )
    parser.add_argument(
        "--site-url",
        default=DEFAULT_SITE_URL,
        help=f"Search Console property URL (default: {DEFAULT_SITE_URL})",
    )
    parser.add_argument(
        "--output-dir",
        default=str(DEFAULT_REPORTS_DIR),
        help=f"Directory for saved JSON reports (default: {DEFAULT_REPORTS_DIR})",
    )

    subparsers = parser.add_subparsers(dest="command", required=True)
    _configure_auth_parser(subparsers)
    _configure_sites_parser(subparsers)
    _configure_sitemaps_parser(subparsers)
    _configure_inspect_parser(subparsers)
    _configure_analytics_parser(subparsers)
    _configure_cwv_parser(subparsers)
    _configure_summary_parser(subparsers)
    return parser.parse_args()


def _configure_auth_parser(subparsers: _SubParsersAction[ArgumentParser]) -> None:
    auth_parser = subparsers.add_parser(
        "auth", help="Verify or refresh OAuth read-only credentials"
    )
    auth_parser.add_argument(
        "--force",
        action="store_true",
        help="Run a fresh browser OAuth consent flow even if a cached token exists",
    )


def _configure_sites_parser(subparsers: _SubParsersAction[ArgumentParser]) -> None:
    subparsers.add_parser(
        "sites", help="List Search Console properties accessible to your account"
    )


def _configure_sitemaps_parser(subparsers: _SubParsersAction[ArgumentParser]) -> None:
    subparsers.add_parser(
        "sitemaps", help="Check submitted sitemaps, warnings, and errors"
    )


def _configure_inspect_parser(subparsers: _SubParsersAction[ArgumentParser]) -> None:
    inspect_parser = subparsers.add_parser(
        "inspect", help="Inspect indexing status and canonicals for URLs"
    )
    inspect_parser.add_argument(
        "--url",
        action="append",
        dest="urls",
        help="URL to inspect (can be repeated; defaults to key site routes)",
    )
    inspect_parser.add_argument(
        "--all-sitemap",
        action="store_true",
        help=f"Fetch URLs from {DEFAULT_SITEMAP_URL} and inspect them",
    )
    inspect_parser.add_argument(
        "--sitemap-url",
        default=DEFAULT_SITEMAP_URL,
        help=f"Sitemap XML URL used with --all-sitemap (default: {DEFAULT_SITEMAP_URL})",
    )
    inspect_parser.add_argument(
        "--limit",
        type=int,
        default=50,
        help="Maximum number of sitemap URLs to inspect (default: 50)",
    )
    inspect_parser.add_argument(
        "--markdown",
        action="store_true",
        help="Output results as a Markdown table",
    )


def _configure_analytics_parser(subparsers: _SubParsersAction[ArgumentParser]) -> None:
    analytics_parser = subparsers.add_parser(
        "analytics", help="Query Search Analytics clicks, impressions, and CTR"
    )
    analytics_parser.add_argument(
        "--days",
        type=int,
        default=28,
        help="Number of days to query ending 3 days ago (default: 28)",
    )
    analytics_parser.add_argument(
        "--dimension",
        choices=["page", "query", "device", "country"],
        default="page",
        help="Grouping dimension (default: page)",
    )
    analytics_parser.add_argument(
        "--limit",
        type=int,
        default=20,
        help="Maximum number of rows to return (default: 20)",
    )
    analytics_parser.add_argument(
        "--compare",
        action="store_true",
        help="Compare clicks against the preceding equal-length date window",
    )
    analytics_parser.add_argument(
        "--markdown",
        action="store_true",
        help="Output results as a Markdown table",
    )


def _configure_cwv_parser(subparsers: _SubParsersAction[ArgumentParser]) -> None:
    cwv_parser = subparsers.add_parser(
        "cwv", help="Fetch real-world Core Web Vitals from the CrUX API"
    )
    cwv_parser.add_argument(
        "--origin",
        default=DEFAULT_ORIGIN,
        help=f"Site origin to query (default: {DEFAULT_ORIGIN})",
    )
    cwv_parser.add_argument(
        "--url",
        help="Specific page URL to query instead of the site origin",
    )
    cwv_parser.add_argument(
        "--form-factor",
        choices=["DESKTOP", "PHONE", "TABLET"],
        help="Optional device filter (may return 404 on low-traffic sites)",
    )
    cwv_parser.add_argument(
        "--history",
        action="store_true",
        help="Include weekly rolling p75 trend history",
    )
    cwv_parser.add_argument(
        "--weeks",
        type=int,
        default=12,
        help="Number of recent weekly windows to display with --history (default: 12)",
    )
    cwv_parser.add_argument(
        "--markdown",
        action="store_true",
        help="Output the current CrUX summary as a Markdown table",
    )


def _configure_summary_parser(subparsers: _SubParsersAction[ArgumentParser]) -> None:
    summary_parser = subparsers.add_parser(
        "summary",
        help="Run sitemaps, key-route inspection, top analytics, and origin CrUX checks together",
    )
    summary_parser.add_argument(
        "--origin",
        default=DEFAULT_ORIGIN,
        help=f"Site origin for CrUX field data (default: {DEFAULT_ORIGIN})",
    )
    summary_parser.add_argument(
        "--days",
        type=int,
        default=28,
        help="Analytics window length in days (default: 28)",
    )
    summary_parser.add_argument(
        "--limit",
        type=int,
        default=10,
        help="Number of top analytics rows to show (default: 10)",
    )


def handle_auth_command(arguments: Namespace, reporter: AuditReporter) -> None:
    """Refresh or authorize the Search Console read-only OAuth token."""
    get_valid_access_token(force_reauthorize=arguments.force)
    console.print(
        "[bold green]Search Console OAuth token is valid and ready.[/bold green]"
    )


def handle_sites_command(arguments: Namespace, reporter: AuditReporter) -> None:
    """List Search Console properties accessible to the authorized account."""
    access_token = get_valid_access_token()
    with SearchConsoleClient(access_token) as client:
        sites = client.list_sites()
    reporter.print_sites(sites)


def handle_sitemaps_command(arguments: Namespace, reporter: AuditReporter) -> None:
    """Fetch sitemap submission and download health for the configured property."""
    access_token = get_valid_access_token()
    with SearchConsoleClient(access_token) as client:
        sitemaps = client.list_sitemaps(arguments.site_url)
    reporter.print_sitemaps(sitemaps)
    reporter.save_json_report(
        Path(arguments.output_dir) / "sitemaps.json",
        {"siteUrl": arguments.site_url, "sitemaps": sitemaps},
    )


def handle_inspect_command(arguments: Namespace, reporter: AuditReporter) -> None:
    """Inspect indexing verdict, coverage state, canonicals, and rich results for target URLs."""
    target_urls = _resolve_inspection_urls(arguments)
    access_token = get_valid_access_token()
    results = _inspect_url_batch(access_token, arguments.site_url, target_urls)

    reporter.save_json_report(
        Path(arguments.output_dir) / "url_inspection.json",
        {"siteUrl": arguments.site_url, "results": results},
    )
    if arguments.markdown:
        console.print(reporter.format_inspections_markdown(results))
        return
    reporter.print_inspections(results)


def handle_analytics_command(arguments: Namespace, reporter: AuditReporter) -> None:
    """Query Search Analytics metrics with an optional previous-period comparison."""
    start_date, end_date = _compute_date_window(arguments.days)
    access_token = get_valid_access_token()
    comparison_rows: list[dict[str, Any]] | None = None
    comparison_label: str | None = None

    with SearchConsoleClient(access_token) as client:
        rows = client.query_search_analytics(
            site_url=arguments.site_url,
            start_date=start_date,
            end_date=end_date,
            dimensions=[arguments.dimension],
            row_limit=arguments.limit,
        )
        if arguments.compare:
            previous_start, previous_end = _compute_previous_window(
                current_start_iso=start_date,
                days=arguments.days,
            )
            comparison_label = f"{previous_start} to {previous_end}"
            comparison_rows = client.query_search_analytics(
                site_url=arguments.site_url,
                start_date=previous_start,
                end_date=previous_end,
                dimensions=[arguments.dimension],
                row_limit=max(arguments.limit, 100),
            )

    reporter.save_json_report(
        Path(arguments.output_dir) / f"analytics_{arguments.dimension}.json",
        {
            "siteUrl": arguments.site_url,
            "startDate": start_date,
            "endDate": end_date,
            "dimension": arguments.dimension,
            "rows": rows,
            "comparisonRows": comparison_rows,
        },
    )
    if arguments.markdown:
        console.print(
            reporter.format_analytics_markdown(
                rows, arguments.dimension, comparison_rows
            )
        )
        return
    reporter.print_analytics(
        rows=rows,
        dimension=arguments.dimension,
        start_date=start_date,
        end_date=end_date,
        comparison_rows=comparison_rows,
        comparison_label=comparison_label,
    )


def handle_cwv_command(arguments: Namespace, reporter: AuditReporter) -> None:
    """Query current CrUX field metrics and optional weekly trend history."""
    api_key = resolve_crux_api_key()
    target_origin = None if arguments.url else arguments.origin
    target_label = arguments.url or arguments.origin
    if arguments.form_factor:
        target_label = f"{target_label} ({arguments.form_factor})"

    with CruxClient(api_key) as client:
        record = client.query_record(
            origin=target_origin,
            url=arguments.url,
            form_factor=arguments.form_factor,
        )
        history_record = (
            client.query_history_record(
                origin=target_origin,
                url=arguments.url,
                form_factor=arguments.form_factor,
            )
            if arguments.history
            else None
        )

    reporter.save_json_report(
        Path(arguments.output_dir) / "crux_cwv.json",
        {"target": target_label, "record": record, "history": history_record},
    )
    if arguments.markdown:
        console.print(reporter.format_crux_markdown(target_label, record))
        return

    reporter.print_crux_record(target_label, record)
    if arguments.history:
        console.print("")
        reporter.print_crux_history(target_label, history_record, weeks=arguments.weeks)


def handle_summary_command(arguments: Namespace, reporter: AuditReporter) -> None:
    """Run sitemaps, analytics, key-route URL inspection, and CrUX origin checks together."""
    start_date, end_date = _compute_date_window(arguments.days)
    access_token = get_valid_access_token()
    crux_api_key = resolve_crux_api_key()

    with SearchConsoleClient(access_token) as gsc_client:
        sitemaps = gsc_client.list_sitemaps(arguments.site_url)
        analytics_rows = gsc_client.query_search_analytics(
            site_url=arguments.site_url,
            start_date=start_date,
            end_date=end_date,
            dimensions=["page"],
            row_limit=arguments.limit,
        )
        inspections = [
            {
                "url": url,
                "inspectionResult": gsc_client.inspect_url(arguments.site_url, url),
            }
            for url in DEFAULT_KEY_URLS
        ]

    with CruxClient(crux_api_key) as crux_client:
        crux_record = crux_client.query_record(origin=arguments.origin)

    reporter.save_json_report(
        Path(arguments.output_dir) / "summary.json",
        {
            "siteUrl": arguments.site_url,
            "origin": arguments.origin,
            "sitemaps": sitemaps,
            "analytics": {
                "startDate": start_date,
                "endDate": end_date,
                "rows": analytics_rows,
            },
            "inspections": inspections,
            "crux": crux_record,
        },
    )

    reporter.print_sitemaps(sitemaps)
    console.print("")
    reporter.print_inspections(inspections)
    console.print("")
    reporter.print_analytics(analytics_rows, "page", start_date, end_date)
    console.print("")
    reporter.print_crux_record(arguments.origin, crux_record)


def _resolve_inspection_urls(arguments: Namespace) -> list[str]:
    if arguments.all_sitemap:
        sitemap_urls = fetch_sitemap_urls(arguments.sitemap_url)
        return sitemap_urls[: max(1, arguments.limit)]
    if arguments.urls:
        return arguments.urls
    return list(DEFAULT_KEY_URLS)


def _inspect_url_batch(
    access_token: str,
    site_url: str,
    target_urls: list[str],
) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    with (
        SearchConsoleClient(access_token) as client,
        Progress(console=console) as progress,
    ):
        task_id = progress.add_task("Inspecting URLs...", total=len(target_urls))
        for url in target_urls:
            inspection_result = client.inspect_url(site_url, url)
            results.append({"url": url, "inspectionResult": inspection_result})
            progress.advance(task_id)
    return results


def _compute_date_window(days: int) -> tuple[str, str]:
    if days < 1:
        raise ValueError("--days must be at least 1.")

    end_date = dt.date.today() - dt.timedelta(days=SEARCH_ANALYTICS_LAG_DAYS)
    start_date = end_date - dt.timedelta(days=days - 1)
    return (start_date.isoformat(), end_date.isoformat())


def _compute_previous_window(current_start_iso: str, days: int) -> tuple[str, str]:
    previous_end = dt.date.fromisoformat(current_start_iso) - dt.timedelta(days=1)
    previous_start = previous_end - dt.timedelta(days=days - 1)
    return (previous_start.isoformat(), previous_end.isoformat())


if __name__ == "__main__":
    main()
