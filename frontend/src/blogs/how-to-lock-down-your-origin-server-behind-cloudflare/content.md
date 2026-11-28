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

To see where those extra requests came from, I compared my GoAccess numbers against Cloudflare's analytics for the same 30 days. When a CDN sits in front of your server, traffic splits into two paths.

- **Requests for cached assets**, like images, stylesheets, and bundled scripts, stop at Cloudflare's edge servers and never reach your VPS.
- **Requests for dynamic endpoints**, uncached pages, or missing URLs cannot be served from cache, so Cloudflare forwards them to Nginx.

Because Nginx also skips logging certain static files, your server logs should record roughly the same number of requests as Cloudflare's uncached count or fewer.

On November 4, 20, and 21, however, the numbers did not match. Cloudflare forwarded only 3,150 uncached requests on November 4, 3,650 on November 20, and 6,200 on November 21. On those exact days, Nginx recorded 15,173, 14,570, and 19,643 hits. Over 10,000 requests per day were reaching my server directly without passing through Cloudflare.

::: image ./2_cloudflare_vs_nginx_hits.svg "Comparison between Cloudflare uncached requests forwarded to the origin and total requests logged by Nginx over 30 days."
Cloudflare forwarded far fewer uncached requests on November 4, 20, and 21 than Nginx logged, showing that thousands of requests bypassed the CDN.
:::

Two separate issues caused this noise.

Automated scanners found my VPS IP address and sent thousands of malformed requests straight to ports 80 and 443 because my firewall still accepted web traffic from anywhere on the internet.

When bots looked for missing configuration files or framework paths through Nginx, parts of my configuration returned HTTP `200 OK` responses instead of `404 Not Found`. Seeing a `200` status convinced those bots they had found real endpoints, encouraging them to keep hammering the server.

In this guide, you will learn why placing Cloudflare in front of a VPS does not hide your server from direct-IP traffic, how to restrict ports 80 and 443 in UFW to Cloudflare IP ranges manually and with a reusable script, and how to close the remaining Nginx soft-404 and caching traps so scanners stop getting false `200` responses.
