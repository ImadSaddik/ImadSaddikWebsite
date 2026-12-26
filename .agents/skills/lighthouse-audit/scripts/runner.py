from __future__ import annotations

import subprocess
from dataclasses import dataclass
from http import HTTPStatus
from pathlib import Path
from typing import NamedTuple

import httpx
from rich.console import Console

DEFAULT_PREVIEW_URL = "http://localhost:8080"
DEFAULT_BACKEND_URL = "http://localhost:8000"
DEFAULT_REPORTS_DIR = Path(__file__).resolve().parent.parent / "reports"
DEFAULT_ARTICLES_DIR = Path(__file__).resolve().parents[4] / "frontend" / "src" / "articles"
HTTP_TIMEOUT_SECONDS = 5.0

ARTICLE_CATEGORIES = ("blogs", "courses", "astronomy")
STATIC_VIEW_PATHS = {
    "home": "/",
    "articles": "/articles",
    "about_me": "/about-me",
    "hire_me": "/hire-me",
}
ARTICLE_SIZE_VIEWS = ("article_small", "article_medium", "article_large")
VALID_VIEWS = ("home", "articles", *ARTICLE_SIZE_VIEWS, "about_me", "hire_me")


class ArticleEntry(NamedTuple):
    """Represents a Markdown article discovered on disk."""

    size_bytes: int
    category: str
    slug: str


@dataclass(frozen=True)
class AuditTarget:
    """Represents a route to audit with Lighthouse."""

    view_name: str
    path: str
    detail: str = ""


class LighthouseRunner:
    """Coordinates headless Lighthouse audits against the local preview server."""

    def __init__(
        self,
        base_url: str = DEFAULT_PREVIEW_URL,
        backend_url: str = DEFAULT_BACKEND_URL,
        output_directory: Path | None = None,
        articles_directory: Path | None = None,
        console: Console | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.backend_url = backend_url.rstrip("/")
        self.output_directory = output_directory or DEFAULT_REPORTS_DIR
        self.articles_directory = articles_directory or DEFAULT_ARTICLES_DIR
        self.console = console or Console()

    def verify_server_readiness(self) -> bool:
        """Return True when the preview server responds with HTTP 200."""
        return self._check_endpoint_ok(f"{self.base_url}/")

    def verify_backend_readiness(self) -> bool:
        """Return True when the backend health endpoint responds with HTTP 200."""
        return self._check_endpoint_ok(f"{self.backend_url}/api/health")

    def _check_endpoint_ok(self, url: str) -> bool:
        try:
            with httpx.Client(timeout=HTTP_TIMEOUT_SECONDS) as client:
                response = client.get(url)
                return response.status_code == HTTPStatus.OK
        except httpx.HTTPError:
            return False

    def resolve_audit_targets(self, view_name: str | None = None) -> list[AuditTarget]:
        """Build the list of audit targets, discovering small, medium, and large articles when needed."""
        if not view_name or view_name == "all":
            article_targets = self._build_article_size_targets()
            return [
                AuditTarget(view_name="home", path=STATIC_VIEW_PATHS["home"]),
                AuditTarget(view_name="articles", path=STATIC_VIEW_PATHS["articles"]),
                *article_targets.values(),
                AuditTarget(view_name="about_me", path=STATIC_VIEW_PATHS["about_me"]),
                AuditTarget(view_name="hire_me", path=STATIC_VIEW_PATHS["hire_me"]),
            ]

        if view_name in STATIC_VIEW_PATHS:
            return [AuditTarget(view_name=view_name, path=STATIC_VIEW_PATHS[view_name])]

        if view_name in ARTICLE_SIZE_VIEWS:
            article_targets = self._build_article_size_targets()
            return [article_targets[view_name]]

        raise ValueError(f"Unknown view name '{view_name}'. Valid views are: {', '.join(VALID_VIEWS)}, all.")

    def _build_article_size_targets(self) -> dict[str, AuditTarget]:
        entries = self.discover_articles_by_size()
        selected = {
            "article_small": entries[0],
            "article_medium": entries[len(entries) // 2],
            "article_large": entries[-1],
        }
        return {
            view_name: AuditTarget(
                view_name=view_name,
                path=f"/{entry.category}/{entry.slug}",
                detail=f"{entry.size_bytes / 1024:.1f} KB",
            )
            for view_name, entry in selected.items()
        }

    def discover_articles_by_size(self) -> list[ArticleEntry]:
        """Scan article Markdown files and return them sorted from smallest to largest."""
        if not self.articles_directory.exists():
            raise RuntimeError(f"Articles directory not found: {self.articles_directory}")

        entries: list[ArticleEntry] = []
        for markdown_path in self.articles_directory.glob("*/*/content.md"):
            category = markdown_path.parent.parent.name
            if category not in ARTICLE_CATEGORIES:
                continue
            entries.append(
                ArticleEntry(
                    size_bytes=markdown_path.stat().st_size,
                    category=category,
                    slug=markdown_path.parent.name,
                )
            )

        if not entries:
            raise RuntimeError(
                f"No articles found under {self.articles_directory}. Expected <category>/<slug>/content.md files."
            )

        entries.sort(key=lambda entry: (entry.size_bytes, entry.category, entry.slug))
        return entries

    def run_audit(
        self,
        target_url: str,
        output_prefix: str,
        form_factor: str,
    ) -> tuple[Path, Path]:
        """Run Lighthouse in headless Chrome and return the normalized JSON and HTML report paths."""
        command = self._build_lighthouse_command(
            target_url=target_url,
            output_prefix=output_prefix,
            form_factor=form_factor,
        )
        self.output_directory.mkdir(parents=True, exist_ok=True)
        self.console.print(
            f"  [dim]Executing Lighthouse for [cyan]{target_url}[/cyan] ({form_factor})[/dim]"
        )

        try:
            subprocess.run(
                command,
                capture_output=True,
                text=True,
                check=True,
            )
        except subprocess.CalledProcessError as error:
            error_message = error.stderr.strip() or error.stdout.strip()
            raise RuntimeError(
                f"Lighthouse failed for {target_url} with exit code {error.returncode}: {error_message}"
            ) from error

        return self._normalize_report_filenames(output_prefix)

    def _build_lighthouse_command(
        self,
        target_url: str,
        output_prefix: str,
        form_factor: str,
    ) -> list[str]:
        command = [
            "npx",
            "--yes",
            "lighthouse",
            target_url,
            "--chrome-flags=--headless=new --no-sandbox",
            "--output=json",
            "--output=html",
            f"--output-path={self.output_directory / output_prefix}",
            "--quiet",
        ]
        if form_factor == "desktop":
            command.append("--preset=desktop")
        return command

    def _normalize_report_filenames(self, output_prefix: str) -> tuple[Path, Path]:
        json_output_path = self.output_directory / f"{output_prefix}.json"
        html_output_path = self.output_directory / f"{output_prefix}.html"
        default_json = self.output_directory / f"{output_prefix}.report.json"
        default_html = self.output_directory / f"{output_prefix}.report.html"

        if default_json.exists():
            default_json.rename(json_output_path)
        if default_html.exists():
            default_html.rename(html_output_path)

        return json_output_path, html_output_path
