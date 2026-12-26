from __future__ import annotations

import urllib.parse
import xml.etree.ElementTree as ElementTree
from http import HTTPStatus
from typing import Any

import httpx

SEARCH_CONSOLE_WEBMASTERS_BASE = "https://searchconsole.googleapis.com/webmasters/v3"
URL_INSPECTION_ENDPOINT = (
    "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect"
)
CRUX_QUERY_RECORD_ENDPOINT = (
    "https://chromeuxreport.googleapis.com/v1/records:queryRecord"
)
CRUX_QUERY_HISTORY_ENDPOINT = (
    "https://chromeuxreport.googleapis.com/v1/records:queryHistoryRecord"
)
HTTP_TIMEOUT_SECONDS = 25.0


class ApiRequestError(RuntimeError):
    """Raised when a Google Search Console, CrUX, or sitemap request returns an error."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(f"HTTP {status_code}: {message}")
        self.status_code = status_code
        self.message = message


class SearchConsoleClient:
    """Thin read-only HTTP client for the official Google Search Console REST API."""

    def __init__(
        self,
        access_token: str,
        timeout: float = HTTP_TIMEOUT_SECONDS,
    ) -> None:
        self._http_client = httpx.Client(
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=timeout,
        )

    def __enter__(self) -> SearchConsoleClient:
        return self

    def __exit__(self, *_: object) -> None:
        self._http_client.close()

    def close(self) -> None:
        self._http_client.close()

    def list_sites(self) -> list[dict[str, Any]]:
        """Return all Search Console properties accessible to the authorized account."""
        payload = self._request_json("GET", f"{SEARCH_CONSOLE_WEBMASTERS_BASE}/sites")
        return payload.get("siteEntry", [])

    def list_sitemaps(self, site_url: str) -> list[dict[str, Any]]:
        """Return submitted sitemaps and their processing status for a property."""
        encoded_site = urllib.parse.quote(site_url, safe="")
        payload = self._request_json(
            "GET",
            f"{SEARCH_CONSOLE_WEBMASTERS_BASE}/sites/{encoded_site}/sitemaps",
        )
        return payload.get("sitemap", [])

    def query_search_analytics(
        self,
        site_url: str,
        start_date: str,
        end_date: str,
        dimensions: list[str] | None = None,
        row_limit: int = 25,
    ) -> list[dict[str, Any]]:
        """Query Search Analytics rows for the given date window and dimensions."""
        encoded_site = urllib.parse.quote(site_url, safe="")
        body: dict[str, Any] = {
            "startDate": start_date,
            "endDate": end_date,
            "dimensions": dimensions or ["page"],
            "rowLimit": row_limit,
        }
        payload = self._request_json(
            "POST",
            f"{SEARCH_CONSOLE_WEBMASTERS_BASE}/sites/{encoded_site}/searchAnalytics/query",
            json_body=body,
        )
        return payload.get("rows", [])

    def inspect_url(self, site_url: str, inspection_url: str) -> dict[str, Any]:
        """Inspect one URL against Google's index and return the raw inspection result."""
        payload = self._request_json(
            "POST",
            URL_INSPECTION_ENDPOINT,
            json_body={"siteUrl": site_url, "inspectionUrl": inspection_url},
        )
        return payload.get("inspectionResult", {})

    def _request_json(
        self,
        method: str,
        url: str,
        json_body: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        response = self._http_client.request(method, url, json=json_body)
        if response.status_code >= HTTPStatus.BAD_REQUEST:
            raise ApiRequestError(
                response.status_code, _extract_error_message(response)
            )
        return response.json()


class CruxClient:
    """Thin HTTP client for the free Chrome UX Report (CrUX) REST API."""

    def __init__(self, api_key: str, timeout: float = HTTP_TIMEOUT_SECONDS) -> None:
        self._http_client = httpx.Client(
            headers={"X-Goog-Api-Key": api_key, "Content-Type": "application/json"},
            timeout=timeout,
        )

    def __enter__(self) -> CruxClient:
        return self

    def __exit__(self, *_: object) -> None:
        self._http_client.close()

    def close(self) -> None:
        self._http_client.close()

    def query_record(
        self,
        origin: str | None = None,
        url: str | None = None,
        form_factor: str | None = None,
    ) -> dict[str, Any] | None:
        """Query the latest 28-day rolling CrUX record, returning None when data is unavailable."""
        body = _build_crux_target_body(origin=origin, url=url, form_factor=form_factor)
        return self._post_crux_record(CRUX_QUERY_RECORD_ENDPOINT, body)

    def query_history_record(
        self,
        origin: str | None = None,
        url: str | None = None,
        form_factor: str | None = None,
        metrics: list[str] | None = None,
    ) -> dict[str, Any] | None:
        """Query weekly CrUX history trends, returning None when data is unavailable."""
        body = _build_crux_target_body(origin=origin, url=url, form_factor=form_factor)
        if metrics:
            body["metrics"] = metrics
        return self._post_crux_record(CRUX_QUERY_HISTORY_ENDPOINT, body)

    def _post_crux_record(
        self, endpoint: str, body: dict[str, Any]
    ) -> dict[str, Any] | None:
        response = self._http_client.post(endpoint, json=body)
        if response.status_code == HTTPStatus.NOT_FOUND:
            return None
        if response.status_code >= HTTPStatus.BAD_REQUEST:
            raise ApiRequestError(
                response.status_code, _extract_error_message(response)
            )
        return response.json().get("record")


def fetch_sitemap_urls(
    sitemap_url: str,
    timeout: float = HTTP_TIMEOUT_SECONDS,
) -> list[str]:
    """Download an XML sitemap (or sitemap index) and return the listed page URLs."""
    with httpx.Client(timeout=timeout, follow_redirects=True) as http_client:
        return _collect_sitemap_urls(http_client, sitemap_url, seen_sitemaps=set())


def _collect_sitemap_urls(
    http_client: httpx.Client,
    sitemap_url: str,
    seen_sitemaps: set[str],
) -> list[str]:
    if sitemap_url in seen_sitemaps:
        return []
    seen_sitemaps.add(sitemap_url)

    response = http_client.get(sitemap_url)
    if response.status_code >= HTTPStatus.BAD_REQUEST:
        raise ApiRequestError(
            response.status_code, f"Failed to fetch sitemap {sitemap_url}"
        )

    root = ElementTree.fromstring(response.content)
    urls: list[str] = []
    root_tag = _strip_xml_namespace(root.tag)

    if root_tag == "sitemapindex":
        for child in root:
            if _strip_xml_namespace(child.tag) == "sitemap":
                nested_url = _find_loc_text(child)
                if nested_url:
                    urls.extend(
                        _collect_sitemap_urls(http_client, nested_url, seen_sitemaps)
                    )
        return urls

    for child in root:
        if _strip_xml_namespace(child.tag) == "url":
            page_url = _find_loc_text(child)
            if page_url:
                urls.append(page_url)
    return urls


def _build_crux_target_body(
    origin: str | None,
    url: str | None,
    form_factor: str | None,
) -> dict[str, Any]:
    if bool(origin) == bool(url):
        raise ValueError("Provide exactly one of 'origin' or 'url'.")

    body: dict[str, Any] = {"origin": origin} if origin else {"url": url}
    if form_factor:
        body["formFactor"] = form_factor
    return body


def _strip_xml_namespace(tag: str) -> str:
    return tag.split("}", 1)[-1] if "}" in tag else tag


def _find_loc_text(element: ElementTree.Element) -> str | None:
    for child in element:
        if _strip_xml_namespace(child.tag) == "loc" and child.text:
            return child.text.strip()
    return None


def _extract_error_message(response: httpx.Response) -> str:
    try:
        payload = response.json()
    except ValueError:
        return response.text[:300]

    error_block = payload.get("error")
    if isinstance(error_block, dict) and error_block.get("message"):
        return str(error_block["message"])
    return response.text[:300]
