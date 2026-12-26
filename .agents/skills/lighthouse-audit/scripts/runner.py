from __future__ import annotations

import subprocess
from dataclasses import dataclass
from http import HTTPStatus
from pathlib import Path
from typing import Any

import httpx
from rich.console import Console

DEFAULT_PREVIEW_URL = "http://localhost:8080"
DEFAULT_BACKEND_URL = "http://localhost:8000"
DEFAULT_REPORTS_DIR = Path(__file__).resolve().parent.parent / "reports"
HTTP_TIMEOUT_SECONDS = 5.0

STATIC_VIEW_PATHS = {
    "home": "/",
    "articles": "/articles",
    "about_me": "/about-me",
    "hire_me": "/hire-me",
}
VALID_VIEWS = ("home", "articles", "article_detail", "about_me", "hire_me")


@dataclass(frozen=True)
class AuditTarget:
    """Represents a route to audit with Lighthouse."""

    view_name: str
    path: str


class LighthouseRunner:
    """Coordinates headless Lighthouse audits against the local preview server."""

    def __init__(
        self,
        base_url: str = DEFAULT_PREVIEW_URL,
        backend_url: str = DEFAULT_BACKEND_URL,
        output_directory: Path | None = None,
        console: Console | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.backend_url = backend_url.rstrip("/")
        self.output_directory = output_directory or DEFAULT_REPORTS_DIR
        self.console = console or Console()

    def verify_server_readiness(self) -> bool:
        """Return True when the preview server responds with HTTP 200."""
        try:
            with httpx.Client(timeout=HTTP_TIMEOUT_SECONDS) as client:
                response = client.get(f"{self.base_url}/")
                return response.status_code == HTTPStatus.OK
        except httpx.HTTPError:
            return False

    def resolve_audit_targets(self, view_name: str | None = None) -> list[AuditTarget]:
        """Build the list of audit targets, discovering a live article slug only when needed."""
        if not view_name or view_name == "all":
            latest_blog_slug = self.discover_latest_blog_slug()
            return [
                AuditTarget(view_name="home", path=STATIC_VIEW_PATHS["home"]),
                AuditTarget(view_name="articles", path=STATIC_VIEW_PATHS["articles"]),
                AuditTarget(view_name="article_detail", path=f"/blogs/{latest_blog_slug}"),
                AuditTarget(view_name="about_me", path=STATIC_VIEW_PATHS["about_me"]),
                AuditTarget(view_name="hire_me", path=STATIC_VIEW_PATHS["hire_me"]),
            ]

        if view_name in STATIC_VIEW_PATHS:
            return [AuditTarget(view_name=view_name, path=STATIC_VIEW_PATHS[view_name])]

        if view_name == "article_detail":
            latest_blog_slug = self.discover_latest_blog_slug()
            return [AuditTarget(view_name="article_detail", path=f"/blogs/{latest_blog_slug}")]

        raise ValueError(f"Unknown view name '{view_name}'. Valid views are: {', '.join(VALID_VIEWS)}, all.")

    def discover_latest_blog_slug(self) -> str:
        """Fetch the latest blog post slug from the backend API."""
        endpoint = f"{self.backend_url}/api/articles/latest"
        payload = {"article_type": "blog-post", "limit": 1}

        try:
            with httpx.Client(timeout=HTTP_TIMEOUT_SECONDS) as client:
                response = client.post(endpoint, json=payload)
        except httpx.HTTPError as error:
            raise RuntimeError(
                f"Failed to connect to backend at {self.backend_url} while discovering an article slug: {error}"
            ) from error

        if response.status_code != HTTPStatus.OK:
            raise RuntimeError(
                f"Backend endpoint {endpoint} returned status {response.status_code}: {response.text}"
            )

        slug = self._extract_first_slug(response.json())
        if not slug:
            raise RuntimeError(
                "No blog posts returned by the backend. Ensure Meilisearch is running and seeded before auditing article_detail."
            )
        return slug

    def _extract_first_slug(self, response_data: dict[str, Any]) -> str | None:
        hits = response_data.get("hits", [])
        if not isinstance(hits, list):
            return None

        for hit in hits:
            if isinstance(hit, dict) and isinstance(hit.get("name"), str) and hit["name"]:
                return hit["name"]
        return None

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
