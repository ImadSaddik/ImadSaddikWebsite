from __future__ import annotations

import sys
from argparse import ArgumentParser, Namespace, _SubParsersAction
from pathlib import Path

from analyzer import AuditReport, LighthouseAnalyzer
from rich import box
from rich.console import Console
from rich.panel import Panel
from runner import (
    DEFAULT_BACKEND_URL,
    DEFAULT_PREVIEW_URL,
    DEFAULT_REPORTS_DIR,
    VALID_VIEWS,
    AuditTarget,
    LighthouseRunner,
)

console = Console()


def main() -> None:
    """Parse command-line arguments and route to the selected command handler."""
    arguments = _parse_arguments()
    if arguments.command == "run":
        handle_run_command(arguments)
    elif arguments.command == "analyze":
        handle_analyze_command(arguments)


def _parse_arguments() -> Namespace:
    parser = ArgumentParser(
        description="Automated headless Lighthouse audit suite for ImadSaddikWebsite",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)
    _configure_run_parser(subparsers)
    _configure_analyze_parser(subparsers)
    return parser.parse_args()


def _configure_run_parser(subparsers: _SubParsersAction[ArgumentParser]) -> None:
    run_parser = subparsers.add_parser("run", help="Execute headless Lighthouse audits")
    run_parser.add_argument(
        "--all",
        action="store_true",
        help=f"Run all configured views ({', '.join(VALID_VIEWS)})",
    )
    run_parser.add_argument(
        "--view",
        choices=list(VALID_VIEWS),
        help="Specific view to audit",
    )
    run_parser.add_argument(
        "--url",
        help="Custom URL to audit directly",
    )
    run_parser.add_argument(
        "--form-factor",
        choices=["mobile", "desktop", "both"],
        default="both",
        help="Device form factor (default: both)",
    )
    run_parser.add_argument(
        "--base-url",
        default=DEFAULT_PREVIEW_URL,
        help=f"Base preview server URL (default: {DEFAULT_PREVIEW_URL})",
    )
    run_parser.add_argument(
        "--backend-url",
        default=DEFAULT_BACKEND_URL,
        help=f"Backend API URL for readiness checks (default: {DEFAULT_BACKEND_URL})",
    )
    run_parser.add_argument(
        "--output-dir",
        default=str(DEFAULT_REPORTS_DIR),
        help=f"Directory to save JSON and HTML reports (default: {DEFAULT_REPORTS_DIR})",
    )


def _configure_analyze_parser(subparsers: _SubParsersAction[ArgumentParser]) -> None:
    analyze_parser = subparsers.add_parser(
        "analyze",
        help="Parse and summarize existing JSON reports",
    )
    analyze_parser.add_argument(
        "--file",
        help="Specific JSON report file to analyze",
    )
    analyze_parser.add_argument(
        "--dir",
        default=str(DEFAULT_REPORTS_DIR),
        help=f"Directory containing JSON reports (default: {DEFAULT_REPORTS_DIR})",
    )
    analyze_parser.add_argument(
        "--markdown",
        action="store_true",
        help="Output summary as Markdown instead of a Rich terminal table",
    )
    analyze_parser.add_argument(
        "--diagnostics",
        action="store_true",
        help="Show detailed failure diagnostics for each report",
    )


def handle_run_command(arguments: Namespace) -> None:
    """Execute Lighthouse audits and summarize the resulting reports."""
    runner = LighthouseRunner(
        base_url=arguments.base_url,
        backend_url=arguments.backend_url,
        output_directory=Path(arguments.output_dir),
        console=console,
    )
    analyzer = LighthouseAnalyzer(console=console)

    _ensure_services_ready(runner, arguments.base_url, arguments.backend_url)

    form_factors = _resolve_form_factors(arguments.form_factor)
    reports = (
        _audit_custom_url(runner, analyzer, arguments.url, form_factors)
        if arguments.url
        else _audit_configured_views(runner, analyzer, arguments, form_factors)
    )
    _display_run_results(analyzer, reports)


def _ensure_services_ready(runner: LighthouseRunner, base_url: str, backend_url: str) -> None:
    if not runner.verify_server_readiness():
        console.print(
            Panel(
                f"[bold red]Target preview server is unreachable at {base_url}.[/bold red]\n\n"
                "Lighthouse requires the production preview build to be running.\n"
                "Start it in another terminal:\n\n"
                "  [cyan]cd frontend[/cyan]\n"
                "  [cyan]pnpm build[/cyan]\n"
                "  [cyan]pnpm preview[/cyan]",
                title="Preview server offline",
                box=box.ROUNDED,
            )
        )
        sys.exit(1)

    if not runner.verify_backend_readiness():
        console.print(
            Panel(
                f"[bold red]Backend API is unreachable at {backend_url}/api/health.[/bold red]\n\n"
                "Run the full stack so that API calls do not fail and skew Best Practices scores.\n"
                "Start the backend in another terminal (with Meilisearch running on port 7700):\n\n"
                "  [cyan]cd backend[/cyan]\n"
                "  [cyan]uvicorn main:app --reload --host 0.0.0.0 --port 8000[/cyan]",
                title="Backend API offline",
                box=box.ROUNDED,
            )
        )
        sys.exit(1)


def _resolve_form_factors(form_factor_argument: str) -> list[str]:
    form_factors: list[str] = []
    if form_factor_argument in ("desktop", "both"):
        form_factors.append("desktop")
    if form_factor_argument in ("mobile", "both"):
        form_factors.append("mobile")
    return form_factors


def _audit_custom_url(
    runner: LighthouseRunner,
    analyzer: LighthouseAnalyzer,
    target_url: str,
    form_factors: list[str],
) -> list[AuditReport]:
    reports: list[AuditReport] = []
    for form_factor in form_factors:
        output_prefix = f"custom_{form_factor}"
        json_path, _ = runner.run_audit(
            target_url=target_url,
            output_prefix=output_prefix,
            form_factor=form_factor,
        )
        reports.append(analyzer.parse_file(json_path))
    return reports


def _audit_configured_views(
    runner: LighthouseRunner,
    analyzer: LighthouseAnalyzer,
    arguments: Namespace,
    form_factors: list[str],
) -> list[AuditReport]:
    view_filter = "all" if arguments.all else (arguments.view or "home")
    targets = runner.resolve_audit_targets(view_filter)

    _print_run_header(
        base_url=arguments.base_url,
        targets=targets,
        form_factors=form_factors,
        output_directory=arguments.output_dir,
    )

    reports: list[AuditReport] = []
    for target in targets:
        for form_factor in form_factors:
            full_url = f"{runner.base_url}{target.path}"
            output_prefix = f"{target.view_name}_{form_factor}"
            json_path, _ = runner.run_audit(
                target_url=full_url,
                output_prefix=output_prefix,
                form_factor=form_factor,
            )
            reports.append(analyzer.parse_file(json_path))
    return reports


def _print_run_header(
    base_url: str,
    targets: list[AuditTarget],
    form_factors: list[str],
    output_directory: str,
) -> None:
    target_lines = "\n".join(
        f"  - [cyan]{target.view_name}[/cyan]: {target.path}" + (f" ({target.detail})" if target.detail else "")
        for target in targets
    )
    devices_label = ", ".join(form_factors)
    console.print(
        Panel(
            f"[bold green]Starting Lighthouse audits against {base_url}[/bold green]\n"
            f"[bold]Targets:[/bold]\n{target_lines}\n"
            f"[bold]Devices:[/bold] {devices_label}\n"
            f"[bold]Output directory:[/bold] {output_directory}",
            title="Lighthouse audit suite",
            box=box.ROUNDED,
        )
    )


def _display_run_results(analyzer: LighthouseAnalyzer, reports: list[AuditReport]) -> None:
    console.print("")
    analyzer.print_summary_table(reports)
    for report in reports:
        if report.failing_audits:
            console.print("")
            analyzer.print_diagnostics(report)


def handle_analyze_command(arguments: Namespace) -> None:
    """Parse existing Lighthouse JSON reports without invoking the browser."""
    analyzer = LighthouseAnalyzer(console=console)
    reports = (
        _load_single_report(analyzer, Path(arguments.file))
        if arguments.file
        else _load_reports_from_directory(analyzer, Path(arguments.dir))
    )

    if arguments.markdown:
        console.print(analyzer.generate_markdown(reports))
        return

    _display_analysis_results(
        analyzer=analyzer,
        reports=reports,
        show_diagnostics=arguments.diagnostics or bool(arguments.file),
    )


def _load_single_report(analyzer: LighthouseAnalyzer, file_path: Path) -> list[AuditReport]:
    if not file_path.exists():
        console.print(f"[bold red]File not found:[/bold red] {file_path}")
        sys.exit(1)
    return [analyzer.parse_file(file_path)]


def _load_reports_from_directory(analyzer: LighthouseAnalyzer, directory_path: Path) -> list[AuditReport]:
    if not directory_path.exists():
        console.print(f"[bold red]Reports directory not found:[/bold red] {directory_path}")
        sys.exit(1)

    json_files = sorted(directory_path.glob("*.json"))
    if not json_files:
        console.print(f"[bold yellow]No JSON reports found in:[/bold yellow] {directory_path}")
        sys.exit(0)

    reports: list[AuditReport] = []
    for json_path in json_files:
        try:
            reports.append(analyzer.parse_file(json_path))
        except Exception as error:
            console.print(f"[dim red]Failed to parse {json_path.name}: {error}[/dim red]")
    return reports


def _display_analysis_results(
    analyzer: LighthouseAnalyzer,
    reports: list[AuditReport],
    show_diagnostics: bool,
) -> None:
    analyzer.print_summary_table(reports)
    if not show_diagnostics:
        return

    for report in reports:
        if report.failing_audits:
            console.print("")
            analyzer.print_diagnostics(report)


if __name__ == "__main__":
    main()
