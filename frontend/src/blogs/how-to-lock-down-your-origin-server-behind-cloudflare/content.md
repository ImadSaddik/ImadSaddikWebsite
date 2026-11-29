---
title: "How to stop bots from bypassing Cloudflare and hitting your server directly"
subtitle: "Lock down your VPS firewall to Cloudflare IP ranges and fix the Nginx soft-404 responses that keep scanners coming back."
date: "November 29, 2026"
tags: ["Security", "Cloudflare", "Nginx", "UFW", "Linux", "Firewall"]
---

## Introduction

When I first deployed my personal website, everything lived on a single VPS hosted in Germany. Visitors close to Europe got fast load times, while people visiting from distant regions like the United States, Canada, or China waited seconds for pages to load.

To solve that latency problem, I placed Cloudflare in front of my VPS as a [Content Delivery Network](https://www.cloudflare.com/learning/cdn/what-is-a-cdn/) (CDN). Once DNS propagation finished, I assumed that every request hitting my server had to pass through Cloudflare first.

I inspect my server traffic through [GoAccess](https://goaccess.io/), which parses the raw Nginx access logs into a visual dashboard. On a normal day, the numbers follow a steady rhythm of around 420 to 550 unique visitors and 2,500 to 3,500 hits, roughly a 6-to-1 ratio as browsers load HTML, stylesheets, scripts, and images.

Over the past month, however, a few days stood out. On November 4, hits jumped to 15,173 while unique visitors stayed at 504. Two weeks later, hits surged again to 14,570 on November 20 and 19,643 on November 21, even though unique visitors hovered around 470. Seeing a 42-to-1 ratio made me pause and ask whether someone was trying to [DDoS](https://www.cloudflare.com/learning/ddos/what-is-a-ddos-attack/) the server or whether automated bots were hammering my pages.

::: image ./1_goaccess_traffic_spikes.svg "Chart of daily Nginx hits versus unique visitors over 30 days showing massive spikes on November 4, 20, and 21."
Daily Nginx hits compared to unique visitors over 30 days. Hits jumped above 14,000 on November 4, 20, and 21 while unique visitors stayed steady around 470 to 500.
:::

To see where those extra requests came from, I compared my GoAccess numbers against Cloudflare's analytics for the same 30 days. When a CDN sits in front of your server, incoming traffic splits into two paths.

- **Cached requests** serve static files like bundled JavaScript, stylesheets, and images directly from Cloudflare's edge servers and never reach your VPS.
- **Uncached requests** (`total requests - cached requests`) cover dynamic API calls, uncached pages, and missing URLs that Cloudflare forwards to Nginx, minus any traffic Cloudflare blocks at the edge.

Because Nginx also skips logging certain static files with `access_log off`, your origin logs follow a clear rule when every request passes through Cloudflare.

$$
\text{Nginx logged hits} \le \text{Cloudflare uncached requests}
$$

On normal days in the chart below, that rule holds. For example, on October 23 Cloudflare forwarded 4,570 uncached requests and Nginx logged 3,795 hits. Even on November 11, when a bot burst pushed Cloudflare uncached traffic to 11,500 requests, Nginx logged only 4,907 because Cloudflare and Nginx filtering absorbed the rest.

On November 4, 20, and 21, however, that rule broke. Cloudflare forwarded only 3,150 uncached requests on November 4, 3,650 on November 20, and 6,200 on November 21, while Nginx recorded 15,173, 14,570, and 19,643 hits on those same days. Whenever Nginx logs exceed Cloudflare's uncached count, the difference comes from traffic hitting your server directly without passing through Cloudflare.

::: image ./2_cloudflare_vs_nginx_hits.svg "Comparison between Cloudflare uncached requests forwarded to the origin and total requests logged by Nginx over 30 days."
Cloudflare forwarded far fewer uncached requests on November 4, 20, and 21 than Nginx logged. Thousands of requests bypassed the CDN.
:::

After inspecting the server logs, I found two separate issues causing this noise.

Automated scanners found my VPS IP address and sent thousands of malformed requests straight to ports 80 and 443 because my firewall still accepted web traffic from anywhere on the internet.

When bots looked for missing configuration files or framework paths through Nginx, parts of my configuration returned HTTP `200 OK` responses instead of `404 Not Found`. Seeing a `200` status convinced those bots that they had found real endpoints, so they kept hammering the server.

In this guide, you will learn why placing Cloudflare in front of a VPS does not hide your server from direct-IP traffic, how to restrict ports 80 and 443 in UFW to Cloudflare IP ranges manually and with a reusable script, and how to configure Nginx to return real `404` responses for missing files without breaking your asset caching.

::: info Before you start
This guide assumes you already have a live setup running behind Cloudflare and want to lock it down. Wherever you see text inside angle brackets like `<your_domain>.com` or `<your_vps_ip>`, replace the placeholder with your real value and remove the brackets before running any command.

Before following along, make sure you have:

- A custom domain already connected to and proxied through **Cloudflare**
- Administrative access to your origin firewall (the commands here use **UFW** over **SSH** with `sudo` on Linux)
- Access to your web server configuration and logs (the examples here configure **Nginx**)
- Basic familiarity with terminal commands and editing server configuration files

If you manage your infrastructure through cloud security groups, automation tools, or an orchestrator like Kubernetes, you can apply the exact same Cloudflare IP allowlist and `404` rules in your own firewall and ingress layer.
:::

## Why Cloudflare does not hide your server

Enabling Cloudflare's proxy changes where your domain name resolves, not whether your VPS accepts direct-IP traffic. Knowing how direct requests reach Nginx and how to verify them in your logs lets you confirm whether your server is exposed before changing any firewall rule.

### Domain routing versus direct IP access

When you connect your domain to Cloudflare and enable its proxy, DNS queries for `<your_domain>.com` return Cloudflare edge IP addresses instead of your VPS IP. Normal browsers, search engines, and legitimate crawlers connect using that domain name, so their traffic flows through Cloudflare first.

Your VPS, however, still keeps its own public IPv4 and IPv6 addresses on the internet. Cloudflare does not sit as a physical wire in front of your server. It acts as a reverse proxy that only handles traffic arriving through your domain name. If your firewall leaves ports `80` and `443` open to everyone, any client that connects straight to `<your_vps_ip>` bypasses Cloudflare and reaches Nginx directly.

::: image ./3_cloudflare_vs_direct_ip.svg "Diagram showing normal visitor traffic flowing through Cloudflare versus scanner bots connecting directly to the VPS IP address."
Normal visitors reach your server through Cloudflare via your domain name, while scanners targeting your public IP skip Cloudflare completely.
:::

### How scanners find your server IP

Putting a domain behind Cloudflare does not make your origin IP secret. Automated scanners discover your VPS IP in several reliable ways:

- **Internet-wide port scans**: Automated tools continuously sweep every IPv4 address on ports `80` and `443` looking for listening web servers.
- **Historical DNS records**: Security databases record which IP address a domain pointed to before you switched nameservers to Cloudflare.
- **DNS-only subdomains**: If another subdomain on the same VPS (such as a development, staging, or direct-SSH subdomain) has Cloudflare's proxy turned off, looking up that subdomain returns your real VPS IP.

Once a scanner connects to your IP directly, Cloudflare is no longer in the loop. Its caching, rate limits, bot management, and web application firewall never see those packets.

### How to check if your server is exposed

Inside Nginx, if your site configuration is the only active file in `/etc/nginx/sites-enabled/`, Nginx treats it as the default destination for every incoming request on ports `80` and `443`. When a bot connects straight to your IP address, Nginx accepts the connection and writes it straight into your site access log.

To see why Nginx was receiving direct-IP traffic, I checked the active firewall rules on my VPS.

```bash
sudo ufw status
```

```output
Status: active

To                         Action      From
--                         ------      ----
Nginx Full                 ALLOW       Anywhere
OpenSSH                    ALLOW       Anywhere
22/tcp                     ALLOW       Anywhere
Nginx Full (v6)            ALLOW       Anywhere (v6)
OpenSSH (v6)               ALLOW       Anywhere (v6)
22/tcp (v6)                ALLOW       Anywhere (v6)
```

With `Nginx Full` allowing both IPv4 and IPv6 connections from `Anywhere`, nothing stopped bots from hammering the server directly. To see what those requests looked like, I grouped and counted the most frequent entries in my Nginx access log.

```bash
sudo awk '{print $7, $9}' /var/log/nginx/<your_domain>.com-access.log | sort | uniq -c | sort -rn | head -n 5
```

```output
  11633 400 "-"
    800 /api/health 200
    215 / 200
     69 /api/articles/recommendations 200
     38 /_profiler/phpinfo 200
```

That command links five tools together with `|` and passes each step's output to the next from left to right:

- **`awk '{print $7, $9}'`**: Splits each log line on spaces and extracts only the seventh field (the request path) and the ninth field (the HTTP status code).
- **`sort`**: Orders matching lines next to one another so that duplicate requests can be counted cleanly.
- **`uniq -c`**: Collapses consecutive identical lines and places the total occurrence count before each one.
- **`sort -rn`**: Sorts those grouped counts numerically (`-n`) in reverse order (`-r`) so that the biggest spikes appear first.
- **`head -n 5`**: Prints only the top five results instead of flooding your terminal with every page on the site.

Out of 16,388 entries logged up to that point on November 21, 11,633 lines were `400 "-"` entries. Checking the client IP addresses confirmed that nearly all of those probes came from a single external subnet (`185.177.72.0/24`) hitting the server directly.

The first line prints `400 "-"` instead of a URL path and status code because malformed probes break the space-separated layout that `awk` expects. Compare a normal Nginx access log entry against a scanner probe:

```output
Normal:  172.70.10.5 - - [21/Nov/2026:10:15:02 +0000] "GET /api/health HTTP/2.0" 200 124 "-" "Mozilla/5.0"
Scanner: 185.177.72.5 - - [21/Nov/2026:10:15:03 +0000] "-" 400 157 "-" "-"
```

On the normal line, `"GET /api/health HTTP/2.0"` spans three space-separated tokens, so `$7` is `/api/health` and `$9` is `200`. When a scanner connects on port `80` or `443` and sends invalid bytes or mismatched TLS probes without a valid HTTP request line, Nginx logs `"-"` as a single token instead of three. That shifts the status code `400` into `$7` and the empty referer `"-"` into `$9`.

::: info Verifying whether your server is exposed
You can test whether your own VPS accepts direct web connections from outside Cloudflare in two steps.

First, run this command on your VPS to see whether ports `80` and `443` are open to `Anywhere`:

```bash
sudo ufw status
```

Second, from your local laptop or another machine outside your server, try requesting your VPS public IP directly with a short timeout:

```bash
curl -I --connect-timeout 5 http://<your_vps_ip>
```

If `curl` prints an HTTP response (such as `301 Moved Permanently` or `200 OK`) instead of timing out, your server is reachable directly by IP and traffic can bypass Cloudflare.
:::

## Restricting ports 80 and 443 to Cloudflare IPs

Once you confirm that your VPS accepts direct traffic, the fix happens at the firewall rather than inside Nginx. You replace the wide-open `Nginx Full` rule with allow rules restricted to Cloudflare's published IPv4 and IPv6 ranges, then verify that your SSH access and automated SSL renewals stay intact.

### Allowing Cloudflare IP ranges manually

Before adding any new firewall rules, confirm that your server still has an active SSH rule in UFW so that you never lock yourself out of your terminal session.

```bash
sudo ufw status
```

Make sure either `OpenSSH` or `22/tcp` appears with `ALLOW` next to it before touching your web ports. Next, fetch Cloudflare's current IPv4 and IPv6 lists from its public endpoints.

```bash
curl -fsSL https://www.cloudflare.com/ips-v4
curl -fsSL https://www.cloudflare.com/ips-v6
```

Each output prints CIDR blocks (such as `173.245.48.0/20` for IPv4 and `2400:cb00::/32` for IPv6) that represent all edge servers Cloudflare uses to reach your origin. You allow a single range on ports `80` and `443` with one `ufw allow` command.

```bash
sudo ufw allow proto tcp from <cloudflare_cidr> to any port 80,443 comment "Cloudflare"
```

Notice the order of operations here. You add every IPv4 and IPv6 range first and keep `Nginx Full` active until the last range is in place. If you delete `Nginx Full` before adding all Cloudflare ranges, UFW drops live visitor traffic while you enter the remaining rules.

Once every Cloudflare range is added, remove the open rule and reload UFW.

```bash
sudo ufw delete allow "Nginx Full"
sudo ufw reload
```

Check `sudo ufw status` once more to verify that `Nginx Full` is gone and only Cloudflare ranges appear next to ports `80` and `443` on both IPv4 and IPv6.

```bash
sudo ufw status
```

```output
Status: active

To                         Action      From
--                         ------      ----
OpenSSH                    ALLOW       Anywhere
22/tcp                     ALLOW       Anywhere
80,443/tcp                 ALLOW       173.245.48.0/20            # Cloudflare
80,443/tcp                 ALLOW       103.21.244.0/22            # Cloudflare
80,443/tcp                 ALLOW       103.22.200.0/22            # Cloudflare
...
OpenSSH (v6)               ALLOW       Anywhere (v6)
22/tcp (v6)                ALLOW       Anywhere (v6)
80,443/tcp                 ALLOW       2400:cb00::/32             # Cloudflare
80,443/tcp                 ALLOW       2606:4700::/32             # Cloudflare
...
```

Cloudflare maintains 22 CIDR blocks across both IP versions (15 IPv4 ranges and 7 IPv6 ranges) and periodically updates those lists, so running every command by hand becomes tedious and error-prone.

### Grouping the rules into a safe script

Instead of typing all 22 `ufw` commands manually, I grouped those steps into a reusable Bash script called `sync_cloudflare_ufw.sh`. The script runs in dry-run mode by default so that you can preview every rule change before modifying your firewall.

```bash
#!/usr/bin/env bash
set -euo pipefail

APPLY=false
PRUNE_ANYWHERE=false

for arg in "$@"; do
  case "$arg" in
    --apply)
      APPLY=true
      ;;
    --prune-anywhere)
      PRUNE_ANYWHERE=true
      ;;
    -h|--help)
      cat <<'EOF'
Usage: sync_cloudflare_ufw.sh [--apply] [--prune-anywhere]

Restricts ports 80 and 443 in UFW to official Cloudflare IPv4 and IPv6 ranges.
Runs in dry-run mode by default unless --apply is passed.

Options:
  --apply           Apply the UFW rules (requires root).
  --prune-anywhere  Remove broad "Nginx Full" ALLOW Anywhere rules after adding Cloudflare CIDRs.
EOF
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

if [ "$APPLY" = true ] && [ "$EUID" -ne 0 ]; then
  echo "Error: --apply must be run as root (for example with sudo)." >&2
  exit 1
fi

fetch_cidrs() {
  local url="$1"
  local output
  output=$(curl -fsSL "$url")
  if [ -z "$output" ]; then
    echo "Error: received empty CIDR list from $url" >&2
    exit 1
  fi
  printf '%s\n' "$output" | grep -E '^[0-9a-fA-F.:]+/[0-9]+$'
}

IPV4_CIDRS=$(fetch_cidrs "https://www.cloudflare.com/ips-v4")
IPV6_CIDRS=$(fetch_cidrs "https://www.cloudflare.com/ips-v6")

if [ -z "$IPV4_CIDRS" ] || [ -z "$IPV6_CIDRS" ]; then
  echo "Error: failed to parse Cloudflare IPv4 or IPv6 CIDR ranges." >&2
  exit 1
fi

if [ "$APPLY" = true ]; then
  if ! ufw status | grep -qE '(OpenSSH|22/tcp)[[:space:]]+ALLOW'; then
    echo "Error: no active SSH allow rule found in UFW. Refusing to modify firewall rules." >&2
    exit 1
  fi
fi

for cidr in $IPV4_CIDRS $IPV6_CIDRS; do
  if [ "$APPLY" = true ]; then
    ufw allow proto tcp from "$cidr" to any port 80,443 comment "Cloudflare" >/dev/null
  else
    echo "[dry-run] ufw allow proto tcp from $cidr to any port 80,443 comment 'Cloudflare'"
  fi
done

if [ "$PRUNE_ANYWHERE" = true ]; then
  if [ "$APPLY" = true ]; then
    ufw delete allow "Nginx Full" || true
  else
    echo "[dry-run] ufw delete allow 'Nginx Full'"
  fi
fi

if [ "$APPLY" = true ]; then
  ufw reload >/dev/null
  echo "Applied Cloudflare UFW rules for ports 80 and 443."
  ufw status numbered
else
  echo "Dry run complete. Re-run with --apply (and optionally --prune-anywhere) as root to update UFW."
fi
```

Starting at the top, `set -euo pipefail` paired with the root check prevents half-finished firewall changes:

```bash
set -euo pipefail

if [ "$APPLY" = true ] && [ "$EUID" -ne 0 ]; then
  echo "Error: --apply must be run as root (for example with sudo)." >&2
  exit 1
fi
```

`set -euo pipefail` stops execution if any command fails (`-e`), if an undefined variable appears (`-u`), or if any stage inside a pipe returns an error (`-o pipefail`). Without that safeguard, a network hiccup during `curl` could leave the IP lists empty and let the rest of the script proceed. Checking `$EUID` (where `0` means `root`) ensures that `--apply` exits right away when you forget `sudo` while dry runs continue to work as a normal user.

Next, `fetch_cidrs` downloads and validates each Cloudflare IP list before it ever touches `ufw`:

```bash
fetch_cidrs() {
  local url="$1"
  local output
  output=$(curl -fsSL "$url")
  if [ -z "$output" ]; then
    echo "Error: received empty CIDR list from $url" >&2
    exit 1
  fi
  printf '%s\n' "$output" | grep -E '^[0-9a-fA-F.:]+/[0-9]+$'
}
```

Passing `-fsSL` tells `curl` to follow redirects and fail immediately on HTTP errors rather than silently saving an HTML error page into `$output`. Checking `-z "$output"` aborts on an empty response, and `grep -E '^[0-9a-fA-F.:]+/[0-9]+$'` filters the output so that only valid IPv4 or IPv6 CIDR patterns pass through.

Before modifying any rules under `--apply`, the script checks that SSH access is allowed:

```bash
if [ "$APPLY" = true ]; then
  if ! ufw status | grep -qE '(OpenSSH|22/tcp)[[:space:]]+ALLOW'; then
    echo "Error: no active SSH allow rule found in UFW. Refusing to modify firewall rules." >&2
    exit 1
  fi
fi
```

If `ufw status` does not list an active `ALLOW` rule for `OpenSSH` or `22/tcp`, the script aborts so that you do not lose remote access mid-run. If you configured SSH on a custom port instead of `22`, update that regular expression to match your port before running `--apply`.

Finally, the two loops apply the rules in the safe order shown earlier:

```bash
for cidr in $IPV4_CIDRS $IPV6_CIDRS; do
  if [ "$APPLY" = true ]; then
    ufw allow proto tcp from "$cidr" to any port 80,443 comment "Cloudflare" >/dev/null
  else
    echo "[dry-run] ufw allow proto tcp from $cidr to any port 80,443 comment 'Cloudflare'"
  fi
done

if [ "$PRUNE_ANYWHERE" = true ]; then
  if [ "$APPLY" = true ]; then
    ufw delete allow "Nginx Full" || true
  else
    echo "[dry-run] ufw delete allow 'Nginx Full'"
  fi
fi
```

Every Cloudflare CIDR range is added first, and `--prune-anywhere` removes `Nginx Full` afterward so that live visitors are never disconnected during the transition.

Adding `|| true` on `ufw delete allow "Nginx Full"` keeps future runs safe under `set -e`. Once `Nginx Full` is already deleted, `ufw delete` exits with a failure code because the rule no longer exists, and `|| true` lets the script reload UFW cleanly when you re-run it later to sync updated Cloudflare ranges.

Save `sync_cloudflare_ufw.sh` in a root-owned directory such as `/usr/local/sbin`. Set `root:root` ownership and `755` permissions so that only `root` can modify the file, then run a dry run before you apply the changes.

```bash
sudo chown root:root <path_to_script>/sync_cloudflare_ufw.sh
sudo chmod 755 <path_to_script>/sync_cloudflare_ufw.sh
<path_to_script>/sync_cloudflare_ufw.sh --prune-anywhere
sudo <path_to_script>/sync_cloudflare_ufw.sh --apply --prune-anywhere
```

Cloudflare updates its IP lists rarely, and months or years can pass between changes. Even so, missing a newly added range means visitors routed through those new edge servers will time out at your firewall. To keep the rules updated automatically without maintaining a custom `sudo` rule in `visudo`, open root's crontab with `sudo crontab -e` so that the job runs directly as `root`.

```bash
sudo crontab -e
```

Add a weekly entry that sets `PATH` explicitly because `cron` defaults to `/usr/bin:/bin` and omits `/usr/sbin`, where `ufw` lives on Ubuntu.

```text
0 3 * * 0 PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin <path_to_script>/sync_cloudflare_ufw.sh --apply >/dev/null 2>&1
```

The script automatically appends any new Cloudflare ranges each week, though older `# Cloudflare` rules stay in UFW unless you remove retired ranges yourself.

::: info Let's Encrypt SSL renewals behind Cloudflare
Certbot HTTP-01 renewals continue to work after locking UFW down to Cloudflare IPs. When Let's Encrypt verifies domain ownership at `http://<your_domain>.com/.well-known/acme-challenge/`, DNS routes that validation request through Cloudflare on port `80`. Your firewall sees a normal Cloudflare edge connection as long as your Nginx config does not block the `/.well-known/` directory.

You can confirm that renewals pass through Cloudflare and UFW without modifying your live certificates by running a simulated renewal.

```bash
sudo certbot renew --dry-run
```

If Cloudflare, UFW, and Nginx allow the ACME challenge through, Certbot prints a confirmation line at the bottom of the output.

```output
Congratulations, all simulated renewals succeeded:
  /etc/letsencrypt/live/<your_domain>.com/fullchain.pem (success)
```

:::

## Closing Nginx soft-404 and caching traps

Locking UFW down to Cloudflare IP ranges stopped the 11,600 malformed probes hitting my VPS directly, yet Cloudflare analytics still showed bots probing missing configuration and framework paths through the domain name. Updating Nginx closes those soft-404 loopholes, preserves long-term browser caching on hashed asset bundles, and drops mismatched HTTP host headers.

### Blocking framework probes and missing static files

My access logs showed 38 requests to `/_profiler/phpinfo` returning HTTP `200 OK`, even though Symfony does not exist on my server.

```output
...
    38 /_profiler/phpinfo 200
```

That happens because single-page applications (such as Vue, React, or Angular apps) configure `location /` with `try_files $uri $uri/index.html /index.html;` so that client-side routing works when a visitor refreshes a nested page.

When a scanner requests a missing URL like `/_profiler/phpinfo`, `/app.config.js`, or `/serverless.yaml` that is not matched by a stricter rule first, Nginx falls back to `index.html` and replies with `200 OK`. Bots treat `200 OK` as proof that the file exists and continue scanning neighboring paths.

To fix that, expand both the scanner block and the static-file rule in your Nginx server block so that missing endpoints return a real `404` right away.

```nginx
location ~* \.(php|pl|py|jsp|asp|aspx|sh|cgi|bak|old|sql|conf|ini|zip|tar|gz|log|env|lock)$|^/(wp-admin|wp-includes|wp-content|wp-json|node_modules|_profiler|_ignition|actuator|vendor/phpunit) {
    access_log off;
    log_not_found off;
    return 404;
}

location ~* \.(ico|png|svg|xml|txt|js|css|map|json|yaml|yml|toml|hcl|woff2?|ttf|eot)$ {
    try_files $uri =404;
    expires 1d;
    access_log off;
    log_not_found off;
}
```

The first block stops known exploit and framework scanners unconditionally with `return 404;`. It covers common backend extensions alongside paths like `wp-content`, `wp-json`, `_profiler` (Symfony), `_ignition` (Laravel), `actuator` (Spring Boot), and `vendor/phpunit`. If your own application uses PHP, WordPress, or any extension in that list, remove those entries from the regex to avoid blocking real routes.

Turning on `access_log off;` and `log_not_found off;` keeps high-volume scanner probes out of both your access log and `error.log`.

The second block handles real static file extensions that your site serves, such as `.js`, `.css`, `.json`, `.yaml`, `.svg`, `.woff2`, and `.txt`. Instead of blindly returning `404`, `try_files $uri =404;` tells Nginx to serve the file with a 1-day cache if it exists on disk (such as `/robots.txt` or `/favicon.svg`), and return a hard `404` if it is missing (such as `/app.config.js` or `/serverless.yaml`).

If you also block dotfiles in Nginx (`location ~ /\.(?!well-known).*`), keep the `(?!well-known)` negative lookahead in place so that Certbot HTTP-01 challenges continue to pass.

### Fixing the regex priority trap on `/assets/`

Adding `.js`, `.css`, and `.svg` to a regex location introduces a subtle caching bug if your site also serves bundled frontend assets from a folder like `/assets/`. Nginx does not choose a `location` block strictly from top to bottom in your configuration file. It evaluates `location` blocks in four fixed precedence tiers:

- **Exact matches (`location = /path`)**: Nginx checks these first and stops searching immediately when an exact URI matches.
- **Preferential prefix matches (`location ^~ /prefix/`)**: Nginx evaluates these next, and if the longest matching prefix carries `^~`, it skips all regular expression blocks.
- **Regular expression matches (`location ~` or `location ~*`)**: Nginx evaluates these in file order, and the first matching regex overrides any plain prefix block.
- **Plain prefix matches (`location /prefix/`)**: Nginx finds the longest matching prefix first, then overrides it whenever any regular expression block matches.

If your bundle directory uses a plain prefix (`location /assets/`), any request for `/assets/app-abc123.js` matches both `location /assets/` (Tier 4) and `location ~* \.(...|js|css|...)$` (Tier 3). Tier 3 wins regardless of line order in your configuration file.

As a result, Nginx skips the `/assets/` block altogether. Your hashed JavaScript and CSS bundles lose their 1-year `immutable` `Cache-Control` header and fall back to the `expires 1d` rule from the generic regex block instead.

Adding the `^~` modifier fixes that priority order.

```nginx
location ^~ /assets/ {
    try_files $uri =404;
    log_not_found off;
    add_header Cache-Control "public, max-age=31536000, immutable";
}
```

With `location ^~ /assets/`, Nginx matches `/assets/` in Tier 2 and never runs the generic `.js` and `.css` regex rule against your hashed bundles. Adding `try_files $uri =404;` and `log_not_found off;` inside this block also ensures that missing requests under `/assets/` return a real `404` without filling `error.log`.

If your framework places hashed bundles under a different folder (such as `/_next/static/` or `/static/`), add `^~` to that location prefix instead.

### Dropping unknown hostnames on port 80

Add a fallback `default_server` block at the bottom of your Nginx configuration on port `80` to drop plain HTTP requests with an unknown `Host` header (or direct requests to your server IP if you ever pause UFW rules temporarily).

```nginx
server {
    listen 80 default_server;
    server_name _;
    access_log off;
    return 444;
}
```

Setting `listen 80 default_server;` with `server_name _;` routes any port-`80` request that does not match your real `server_name` into this fallback block. Nginx's `444` status closes the connection right away without sending a response body or headers, and `access_log off;` prevents those dropped probes from cluttering your logs.

This block complements UFW rather than replacing it, because UFW blocks unwanted traffic before packets ever reach Nginx.

Once you update your Nginx configuration, validate the syntax before reloading the service so that a typo does not take your site offline.

```bash
sudo nginx -t && sudo systemctl reload nginx
```

## Verifying the setup

UFW now restricts web traffic to Cloudflare IP ranges, and Nginx returns real `404` responses without breaking asset caching. Before wrapping up, I tested those changes from outside the server (checks that you can repeat on your own VPS) and watched a full week of production logs to verify that the bypass spikes stopped.

### Testing firewall and Nginx responses

From your local computer (not over SSH inside the VPS), try reaching your VPS public IP directly over HTTP and HTTPS with a short five-second timeout.

```bash
curl -I --connect-timeout 5 http://<your_vps_ip>
curl -I --connect-timeout 5 https://<your_vps_ip>
```

Both commands should hang for five seconds and exit with a connection timeout because UFW now drops packets from non-Cloudflare IP addresses on ports `80` and `443`.

```output
curl: (28) Failed to connect to <your_vps_ip> port 80 after 5002 ms: Timeout was reached
curl: (28) Failed to connect to <your_vps_ip> port 443 after 5002 ms: Timeout was reached
```

Next, test your live domain through Cloudflare so that you can verify real routes alongside common scanner paths.

```bash
for path in / /robots.txt /app.config.js /serverless.yaml /_profiler/phpinfo /_ignition/execute-solution; do
  echo "$path -> $(curl -s -o /dev/null -w '%{http_code}' "https://<your_domain>.com$path")"
done
```

Real pages and root static files return `200`, while every missing configuration file and framework path returns `404` instead of falling back to `index.html`.

```output
/ -> 200
/robots.txt -> 200
/app.config.js -> 404
/serverless.yaml -> 404
/_profiler/phpinfo -> 404
/_ignition/execute-solution -> 404
```

You can also inspect headers on one of your hashed bundle URLs under `/assets/` to verify that `Cache-Control` still keeps its one-year `immutable` lifetime.

```bash
curl -sI https://<your_domain>.com/assets/<your_bundle_file> | grep -i cache-control
```

If `location ^~ /assets/` took precedence over the generic regex rule as intended, the response prints `public, max-age=31536000, immutable`.

### Checking the traffic drop in production

After deploying the firewall and Nginx changes on November 22 and running those `curl` checks, I monitored the server for a full week and compared my GoAccess logs against Cloudflare's uncached analytics.

Over the three days before updating the configuration (`November 19` to `November 21`), Nginx logged `8,540`, `14,570`, and `19,643` hits while Cloudflare forwarded only `4,140`, `3,650`, and `6,200` uncached requests.

Across the seven full days after the update (`November 22` to `November 28`), Cloudflare forwarded between `2,490` and `5,250` uncached requests per day, while Nginx hits stayed between `1,702` and `2,427`. Every day stayed under Cloudflare's uncached count.

::: image ./4_after_lockdown_comparison.svg "Bar chart comparing Cloudflare uncached requests to Nginx logged hits from November 15 to November 28, showing direct-IP spikes disappearing on November 22."
Daily Cloudflare uncached requests compared to Nginx logged hits before and after deploying the fix on November 22. After updating the firewall and Nginx rules, Nginx logged hits stayed below Cloudflare uncached requests every single day.
:::

Between November 22 and November 29, the total count of `400 Bad Request` entries in GoAccess did not change. Both that flat count and the `curl` timeouts on ports `80` and `443` confirm that UFW stops direct-IP connections before they reach Nginx rather than a bot stopping on its own.

Bots did not stop scanning the domain, either. On November 26, unique visitors stayed at `360` while Cloudflare uncached traffic climbed to `5,250` requests. Nginx logged only `2,098` hits that day because the updated scanner rules returned `404` and skipped writing noise to the access log. Meanwhile, on November 24, unique visitors grew to `580` (higher than during the November 20 and November 21 spikes), yet Nginx logged only `2,077` hits.

Going forward, comparing both numbers alongside unique visitors in your server analytics tells you what any future traffic change means. When unique visitors and Nginx hits rise together at a steady ratio (around `4:1` to `6:1`), your site is getting more real visitors.

If Nginx hits jump while unique visitors stay flat, check whether Nginx hits remain at or below Cloudflare uncached requests. When that rule holds, bots are hitting valid pages or dynamic API routes through Cloudflare, which still inflates your server hits. To handle those crawlers, look into Cloudflare's Web Application Firewall (WAF) and rate limiting rules at the edge.

Only if Nginx hits exceed Cloudflare uncached requests again do you know that direct-IP traffic has started bypassing the firewall.

## Conclusion

You have now moved your origin server from relying on DNS obfuscation to enforcing a strict firewall boundary behind Cloudflare. By pairing `sync_cloudflare_ufw.sh` with a weekly `cron` job, your VPS accepts web traffic only from Cloudflare's IPv4 and IPv6 ranges, keeps Certbot SSL renewals working, and updates itself without manual effort.

At the Nginx layer, I showed you how to close the soft-`404` traps that convinced bots to keep scanning missing files, protect your long-term `/assets/` cache headers with `^~`, and drop mismatched hostnames on port `80`. Your logs now stay quiet and reflect real visitors rather than automated bot scans.

Next time you check your server analytics and see origin hits climbing while unique visitors stay flat, compare your Nginx logs against Cloudflare's uncached count. As long as your server hits stay at or below Cloudflare's traffic, you know that your firewall rules are holding.
