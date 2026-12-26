---
name: search-console-audit
description: Query Google Search Console (sitemaps, URL inspection, and search analytics) and Chrome UX Report (CrUX) real-world Core Web Vitals directly through official Google REST APIs with zero third-party MCP dependencies.
---

# Search console audit skill

This skill runs read-only checks against Google's official Search Console REST API and the Chrome UX Report (CrUX) API. It avoids third-party MCP servers by keeping all authentication, HTTP requests, and report rendering inside small Python modules under `.agents/skills/search-console-audit/scripts/`.

## System overview and security model

The CLI depends only on the Python standard library plus `httpx` and `rich`. OAuth 2.0 Desktop authorization uses PKCE with CSRF `state` verification and requests only the `https://www.googleapis.com/auth/webmasters.readonly` scope. CrUX requests send the API key through the `X-Goog-Api-Key` header instead of a URL query parameter.

Both APIs are free and require no Google Cloud billing account. All credential files stay outside the repository inside `~/.config/imadsaddik-gsc/` with `chmod 600` permissions, and generated JSON reports save to the gitignored `.agents/skills/search-console-audit/reports/` directory.

## One-time credential setup

Store these two credential files outside the repository before running commands for the first time.

- **OAuth client JSON**: Download a Desktop app OAuth client ID from your Google Cloud project (with the Search Console API enabled and your account added under **Test users**), then save it to `~/.config/imadsaddik-gsc/oauth-client.json` (`chmod 600`). You can override the path with `GSC_OAUTH_CLIENT_FILE`.
- **CrUX API key**: Create an API key restricted solely to the Chrome UX Report API and save it to `~/.config/imadsaddik-gsc/crux-api-key` (`chmod 600`). You can override it with `CRUX_API_KEY` or `CRUX_API_KEY_FILE`.

Because an OAuth app in Testing mode expires refresh tokens after 7 days, run the `auth` command whenever Google asks you to re-authorize. The cached token is written to `~/.config/imadsaddik-gsc/token.json` with `chmod 600` (override with `GSC_TOKEN_FILE`).

## Command-line interface usage

The CLI lives at `.agents/skills/search-console-audit/scripts/search_console_cli.py` and targets `sc-domain:imadsaddik.com` by default (override with `--site-url`).

### Search Console commands

Run these commands to check indexing, sitemap health, and search performance.

- Run or refresh browser OAuth consent:

  ```bash
  python3 .agents/skills/search-console-audit/scripts/search_console_cli.py auth
  ```

- List accessible Search Console properties:

  ```bash
  python3 .agents/skills/search-console-audit/scripts/search_console_cli.py sites
  ```

- Check submitted sitemaps, download dates, warnings, and errors:

  ```bash
  python3 .agents/skills/search-console-audit/scripts/search_console_cli.py sitemaps
  ```

- Inspect key site routes for indexing verdict, coverage state, canonicals, and rich results:

  ```bash
  python3 .agents/skills/search-console-audit/scripts/search_console_cli.py inspect
  ```

- Inspect every URL listed in the live sitemap (capped by `--limit`, default `50`):

  ```bash
  python3 .agents/skills/search-console-audit/scripts/search_console_cli.py inspect --all-sitemap --limit 50
  ```

- Query Search Analytics by page or query, optionally comparing clicks against the previous period:

  ```bash
  python3 .agents/skills/search-console-audit/scripts/search_console_cli.py analytics --days 28 --dimension page --compare
  ```

### CrUX and combined commands

Run these commands to inspect real-world field Core Web Vitals or generate a combined snapshot.

- Fetch the latest 28-day rolling field metrics for the origin:

  ```bash
  python3 .agents/skills/search-console-audit/scripts/search_console_cli.py cwv
  ```

- Include weekly rolling p75 trend history:

  ```bash
  python3 .agents/skills/search-console-audit/scripts/search_console_cli.py cwv --history --weeks 12
  ```

- Run sitemaps, key-route URL inspection, top analytics, and origin CrUX checks together:

  ```bash
  python3 .agents/skills/search-console-audit/scripts/search_console_cli.py summary
  ```

Pass `--markdown` to `inspect`, `analytics`, or `cwv` to emit Markdown tables ready for issues or pull requests.

## Known API limits and caveats

Google's official APIs intentionally omit a few metrics visible in the Search Console web UI.

- **Sitemap indexed counts**: Google deprecated the `indexed` field in the Sitemaps API, so `"indexed": "0"` is expected. Use `inspect` to verify actual indexing states such as `"Submitted and indexed"` or `"Discovered - currently not indexed"`.
- **Crawl stats breakdown**: The Search Console API does not expose the UI's Crawl Stats request-type split (for example, image versus HTML crawl ratios). Use the Nginx logs under `dashboard_analysis/` to monitor Googlebot request ratios.
- **CrUX traffic thresholds**: CrUX returns `404` when an origin, URL, or device split lacks sufficient Chrome traffic over the trailing 28 days. The CLI reports those cases cleanly without failing.

## Relationship with Lighthouse audits

The `lighthouse-audit` skill measures synthetic lab performance on your local preview build before changes deploy. Use this skill after deployment to verify that Google indexes new pages cleanly and that real-world Core Web Vitals trends improve over time.
