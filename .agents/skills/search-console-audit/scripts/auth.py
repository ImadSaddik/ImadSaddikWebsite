from __future__ import annotations

import base64
import hashlib
import http.server
import json
import os
import secrets
import time
import urllib.parse
import webbrowser
from http import HTTPStatus
from pathlib import Path
from typing import Any

import httpx

DEFAULT_CONFIG_DIRECTORY = Path.home() / ".config" / "imadsaddik-gsc"
DEFAULT_OAUTH_CLIENT_FILE = DEFAULT_CONFIG_DIRECTORY / "oauth-client.json"
DEFAULT_TOKEN_FILE = DEFAULT_CONFIG_DIRECTORY / "token.json"
DEFAULT_CRUX_KEY_FILE = DEFAULT_CONFIG_DIRECTORY / "crux-api-key"

SEARCH_CONSOLE_READONLY_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"
DEFAULT_AUTHORIZATION_URI = "https://accounts.google.com/o/oauth2/auth"
DEFAULT_TOKEN_URI = "https://oauth2.googleapis.com/token"
TOKEN_EXPIRY_BUFFER_SECONDS = 60
HTTP_TIMEOUT_SECONDS = 15.0


class ConfigurationError(RuntimeError):
    """Raised when required local OAuth or CrUX credentials are missing or invalid."""


def resolve_oauth_client_path() -> Path:
    """Return the configured Desktop OAuth client JSON path."""
    override = os.environ.get("GSC_OAUTH_CLIENT_FILE")
    return Path(override).expanduser() if override else DEFAULT_OAUTH_CLIENT_FILE


def resolve_token_path() -> Path:
    """Return the configured cached OAuth token JSON path."""
    override = os.environ.get("GSC_TOKEN_FILE")
    return Path(override).expanduser() if override else DEFAULT_TOKEN_FILE


def resolve_crux_api_key() -> str:
    """Load the restricted CrUX API key from the environment or local config file."""
    direct_key = os.environ.get("CRUX_API_KEY", "").strip()
    if direct_key:
        return direct_key

    override_path = os.environ.get("CRUX_API_KEY_FILE")
    key_path = (
        Path(override_path).expanduser() if override_path else DEFAULT_CRUX_KEY_FILE
    )
    if not key_path.exists():
        raise ConfigurationError(
            f"CrUX API key file not found at {key_path}. "
            "Set CRUX_API_KEY or save the restricted key with chmod 600."
        )

    api_key = key_path.read_text(encoding="utf-8").strip()
    if not api_key:
        raise ConfigurationError(f"CrUX API key file at {key_path} is empty.")

    return api_key


def get_valid_access_token(
    client_path: Path | None = None,
    token_path: Path | None = None,
    force_reauthorize: bool = False,
) -> str:
    """Return a valid Search Console read-only access token, refreshing or authorizing if needed."""
    resolved_client_path = client_path or resolve_oauth_client_path()
    resolved_token_path = token_path or resolve_token_path()
    client_config = _load_oauth_client_config(resolved_client_path)

    if not force_reauthorize and resolved_token_path.exists():
        cached_token = _read_json_file(resolved_token_path)
        if cached_token.get("expires_at", 0) > time.time():
            access_token = cached_token.get("access_token")
            if isinstance(access_token, str) and access_token:
                return access_token

        refresh_token = cached_token.get("refresh_token")
        if isinstance(refresh_token, str) and refresh_token:
            refreshed = _refresh_token(client_config, cached_token, resolved_token_path)
            if refreshed is not None:
                return refreshed["access_token"]

    authorized = _authorize_with_pkce_loopback(client_config, resolved_token_path)
    return authorized["access_token"]


def _load_oauth_client_config(client_path: Path) -> dict[str, Any]:
    if not client_path.exists():
        raise ConfigurationError(
            f"OAuth client file not found at {client_path}. "
            "Download a Desktop app OAuth client JSON from Google Cloud Console and save it with chmod 600."
        )

    payload = _read_json_file(client_path)
    installed = payload.get("installed")
    if not isinstance(installed, dict):
        raise ConfigurationError(
            f"Expected an 'installed' Desktop app OAuth client JSON in {client_path}."
        )
    if "client_id" not in installed or "client_secret" not in installed:
        raise ConfigurationError(
            f"OAuth client JSON in {client_path} is missing client_id or client_secret."
        )

    return installed


def _refresh_token(
    client_config: dict[str, Any],
    cached_token: dict[str, Any],
    token_path: Path,
) -> dict[str, Any] | None:
    response = httpx.post(
        client_config.get("token_uri", DEFAULT_TOKEN_URI),
        data={
            "client_id": client_config["client_id"],
            "client_secret": client_config["client_secret"],
            "refresh_token": cached_token["refresh_token"],
            "grant_type": "refresh_token",
        },
        timeout=HTTP_TIMEOUT_SECONDS,
    )
    if response.status_code != HTTPStatus.OK:
        return None

    payload = response.json()
    updated_token = {
        **cached_token,
        "access_token": payload["access_token"],
        "expires_at": int(time.time())
        + int(payload["expires_in"])
        - TOKEN_EXPIRY_BUFFER_SECONDS,
    }
    _write_private_json(token_path, updated_token)
    return updated_token


def _authorize_with_pkce_loopback(
    client_config: dict[str, Any],
    token_path: Path,
) -> dict[str, Any]:
    code_verifier = _encode_base64url(secrets.token_bytes(32))
    code_challenge = _encode_base64url(
        hashlib.sha256(code_verifier.encode("ascii")).digest()
    )
    expected_state = _encode_base64url(secrets.token_bytes(16))

    callback_result: dict[str, str] = {}
    handler_class = _build_callback_handler(expected_state, callback_result)
    server = http.server.HTTPServer(("127.0.0.1", 0), handler_class)
    redirect_uri = f"http://127.0.0.1:{server.server_port}"

    authorization_url = _build_authorization_url(
        client_config=client_config,
        redirect_uri=redirect_uri,
        code_challenge=code_challenge,
        state=expected_state,
    )
    print("Open this URL if your browser does not open automatically:\n")
    print(authorization_url)
    print(f"\nWaiting for Google OAuth callback on {redirect_uri} ...")
    webbrowser.open(authorization_url)

    server.handle_request()
    server.server_close()

    if "error" in callback_result:
        raise ConfigurationError(
            f"Google OAuth authorization failed: {callback_result['error']}"
        )

    token_payload = _exchange_authorization_code(
        client_config=client_config,
        authorization_code=callback_result["code"],
        code_verifier=code_verifier,
        redirect_uri=redirect_uri,
    )
    stored_token = {
        "access_token": token_payload["access_token"],
        "refresh_token": token_payload.get("refresh_token"),
        "expires_at": int(time.time())
        + int(token_payload["expires_in"])
        - TOKEN_EXPIRY_BUFFER_SECONDS,
        "scope": token_payload.get("scope", SEARCH_CONSOLE_READONLY_SCOPE),
    }
    _write_private_json(token_path, stored_token)
    return stored_token


def _build_callback_handler(
    expected_state: str,
    callback_result: dict[str, str],
) -> type[http.server.BaseHTTPRequestHandler]:
    class LoopbackCallbackHandler(http.server.BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            query_parameters = urllib.parse.parse_qs(
                urllib.parse.urlparse(self.path).query
            )
            if "error" in query_parameters:
                callback_result["error"] = query_parameters["error"][0]
            elif query_parameters.get("state", [None])[0] != expected_state:
                callback_result["error"] = "state_mismatch"
            elif "code" in query_parameters:
                callback_result["code"] = query_parameters["code"][0]
            else:
                callback_result["error"] = "missing_code"

            is_success = "code" in callback_result
            response_html = (
                "<h2>Authorization complete.</h2><p>You can close this tab.</p>"
                if is_success
                else f"<h2>Authorization failed: {callback_result.get('error')}</h2>"
            )
            self.send_response(HTTPStatus.OK if is_success else HTTPStatus.BAD_REQUEST)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(response_html.encode("utf-8"))

        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            return

    return LoopbackCallbackHandler


def _build_authorization_url(
    client_config: dict[str, Any],
    redirect_uri: str,
    code_challenge: str,
    state: str,
) -> str:
    parameters = {
        "client_id": client_config["client_id"],
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": SEARCH_CONSOLE_READONLY_SCOPE,
        "code_challenge": code_challenge,
        "code_challenge_method": "S256",
        "state": state,
        "access_type": "offline",
        "prompt": "consent",
    }
    base_uri = client_config.get("auth_uri", DEFAULT_AUTHORIZATION_URI)
    return f"{base_uri}?{urllib.parse.urlencode(parameters)}"


def _exchange_authorization_code(
    client_config: dict[str, Any],
    authorization_code: str,
    code_verifier: str,
    redirect_uri: str,
) -> dict[str, Any]:
    response = httpx.post(
        client_config.get("token_uri", DEFAULT_TOKEN_URI),
        data={
            "client_id": client_config["client_id"],
            "client_secret": client_config["client_secret"],
            "code": authorization_code,
            "code_verifier": code_verifier,
            "redirect_uri": redirect_uri,
            "grant_type": "authorization_code",
        },
        timeout=HTTP_TIMEOUT_SECONDS,
    )
    if response.status_code != HTTPStatus.OK:
        raise ConfigurationError(
            f"OAuth token exchange failed with HTTP {response.status_code}: {response.text}"
        )
    return response.json()


def _encode_base64url(raw_bytes: bytes) -> str:
    return base64.urlsafe_b64encode(raw_bytes).rstrip(b"=").decode("ascii")


def _read_json_file(file_path: Path) -> dict[str, Any]:
    try:
        return json.loads(file_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        raise ConfigurationError(f"Invalid JSON in {file_path}: {error}") from error


def _write_private_json(file_path: Path, payload: dict[str, Any]) -> None:
    file_path.parent.mkdir(parents=True, exist_ok=True)
    os.chmod(file_path.parent, 0o700)
    file_descriptor = os.open(file_path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(file_descriptor, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2)
