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
