---
title: "How to stop bots from bypassing Cloudflare and hitting your server directly"
subtitle: "Lock down your VPS firewall to Cloudflare IP ranges and fix the Nginx soft-404 responses that keep scanners coming back."
date: "November 22, 2026"
tags: ["Security", "Cloudflare", "Nginx", "UFW", "Linux"]
---

## Introduction

When I first deployed my personal website, everything lived on a single VPS hosted in Germany. Visitors close to Europe got fast load times, while people visiting from distant regions like the United States, Canada, or China waited seconds for pages to load.

To solve that latency problem, I placed Cloudflare in front of my VPS as a [Content Delivery Network](https://www.cloudflare.com/learning/cdn/what-is-a-cdn/) (CDN). Once DNS propagation finished, I assumed every request hitting my server had to pass through Cloudflare first.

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

When bots looked for missing configuration files or framework paths through Nginx, parts of my configuration returned HTTP `200 OK` responses instead of `404 Not Found`. Seeing a `200` status convinced those bots they had found real endpoints, so they kept hammering the server.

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
- **`sort`**: Orders matching lines next to one another so duplicate requests can be counted cleanly.
- **`uniq -c`**: Collapses consecutive identical lines and places the total occurrence count before each one.
- **`sort -rn`**: Sorts those grouped counts numerically (`-n`) in reverse order (`-r`) so the biggest spikes appear first.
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

Before adding any new firewall rules, confirm that your server still has an active SSH rule in UFW so you never lock yourself out of your terminal session.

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
