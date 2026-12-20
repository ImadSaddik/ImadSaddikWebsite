import { test, expect } from "@playwright/test";
import { ROUTES } from "@/constants";

async function getContentEdges(page, selector) {
  return page.locator(selector).evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    return {
      left: rect.left + parseFloat(style.paddingLeft),
      right: rect.right - parseFloat(style.paddingRight),
      width: rect.width,
    };
  });
}

test.describe("Article width", () => {
  const desktopTocSelector = "aside.toc-desktop";
  const pagesToTest = [
    {
      name: "Hire me page",
      url: ROUTES.HIRE_ME.path,
      contentSelector: ".hire-me-content",
    },
    {
      name: "About me page",
      url: ROUTES.ABOUT_ME.path,
      contentSelector: ".about-me-full-story-content",
    },
    {
      name: "Article page",
      url: `${ROUTES.BLOGS_HUB.path}/elasticsearch-pre-filtering-with-knn-search`,
      contentSelector: ".article-body",
    },
  ];

  test.describe("Wide screen", () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 });
    });

    for (const { name, url, contentSelector } of pagesToTest) {
      test(`${name} - Aligns edges with navbar and footer and keeps ToC fixed at 280px`, async ({ page }) => {
        await page.goto(url);
        await page.waitForLoadState("networkidle");

        const navEdges = await getContentEdges(page, ".expanded-nav-bar");
        const footerEdges = await getContentEdges(page, ".footer-content");
        const contentRect = await page.locator(contentSelector).evaluate((el) => el.getBoundingClientRect());
        const tocRect = await page.locator(desktopTocSelector).evaluate((el) => el.getBoundingClientRect());

        expect(contentRect.left).toBeCloseTo(navEdges.left, 0);
        expect(contentRect.left).toBeCloseTo(footerEdges.left, 0);
        expect(tocRect.right).toBeCloseTo(navEdges.right, 0);
        expect(tocRect.right).toBeCloseTo(footerEdges.right, 0);
        expect(tocRect.width).toBeCloseTo(280, 0);
        expect(contentRect.width).toBeCloseTo(840, 0);
      });
    }

    test("Article page - Header matches body width", async ({ page }) => {
      await page.goto(`${ROUTES.BLOGS_HUB.path}/elasticsearch-pre-filtering-with-knn-search`);
      await page.waitForLoadState("networkidle");

      const headerRect = await page.locator(".article-header").evaluate((el) => el.getBoundingClientRect());
      const bodyRect = await page.locator(".article-body").evaluate((el) => el.getBoundingClientRect());

      expect(headerRect.left).toBeCloseTo(bodyRect.left, 0);
      expect(headerRect.width).toBeCloseTo(bodyRect.width, 0);
    });
  });

  test.describe("Medium screen", () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
    });

    for (const { name, url, contentSelector } of pagesToTest) {
      test(`${name} - Keeps fixed 280px ToC and shrinks content smoothly without widening`, async ({ page }) => {
        await page.goto(url);
        await page.waitForLoadState("networkidle");

        const contentRect = await page.locator(contentSelector).evaluate((el) => el.getBoundingClientRect());
        const tocRect = await page.locator(desktopTocSelector).evaluate((el) => el.getBoundingClientRect());

        expect(tocRect.width).toBeCloseTo(280, 0);
        expect(contentRect.width).toBeLessThanOrEqual(841);
        expect(contentRect.right).toBeLessThan(tocRect.left);
      });
    }
  });

  test.describe("Small screen", () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
    });

    for (const { name, url, contentSelector } of pagesToTest) {
      test(`${name} - Hides sidebar ToC, shows navbar ToC button, and uses full width content`, async ({ page }) => {
        await page.goto(url);
        await page.waitForLoadState("networkidle");

        await expect(page.locator(desktopTocSelector)).toBeHidden();

        const tocButton = page.locator(".nav-toc-button");
        await expect(tocButton).toBeVisible();
        await expect(tocButton).toHaveAttribute("aria-expanded", "false");

        await tocButton.click();
        await expect(tocButton).toHaveAttribute("aria-expanded", "true");
        await expect(page.locator("#navbar-toc-panel")).toBeVisible();

        const firstLink = page.locator("#navbar-toc-panel .navbar-toc-link").first();
        await firstLink.click();
        await expect(tocButton).toHaveAttribute("aria-expanded", "false");

        const contentWidth = await page.locator(contentSelector).evaluate((el) => el.getBoundingClientRect().width);
        expect(contentWidth).toBeGreaterThan(375 * 0.8);
      });
    }

    test("Phone (320px) - Shows icon-only ToC button with zero horizontal overflow", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto(`${ROUTES.BLOGS_HUB.path}/how-to-run-qwen4-35b-a3b-at-256k-context-on-an-8gb-gpu`);
      await page.waitForLoadState("networkidle");

      await expect(page.locator(".nav-toc-button")).toBeVisible();
      await expect(page.locator(".nav-toc-label")).toBeHidden();
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth).toBeLessThanOrEqual(320);
    });

    test("Phone (375px) - Shows Sections label, locks background scroll, and closes on backdrop tap", async ({
      page,
    }) => {
      await page.goto(`${ROUTES.BLOGS_HUB.path}/how-to-run-qwen4-35b-a3b-at-256k-context-on-an-8gb-gpu`);
      await page.waitForLoadState("networkidle");

      await expect(page.locator(".nav-toc-label")).toBeVisible();
      await expect(page.locator(".nav-toc-label")).toHaveText("Sections");

      await page.locator(".nav-toc-button").click();
      await expect(page.locator(".navbar-toc-backdrop")).toBeVisible();

      const lockState = await page.evaluate(() => ({
        bodyOverflowY: getComputedStyle(document.body).overflowY,
        panelOverscroll: getComputedStyle(document.querySelector(".navbar-toc-panel")).overscrollBehavior,
      }));
      expect(lockState.bodyOverflowY).toBe("hidden");
      expect(lockState.panelOverscroll).toBe("contain");

      await page.mouse.click(180, 620);
      await expect(page.locator("#navbar-toc-panel")).toBeHidden();
      const bodyOverflowAfter = await page.evaluate(() => getComputedStyle(document.body).overflowY);
      expect(bodyOverflowAfter).toBe("visible");
    });

    test("Tablet (768px) - Shows labeled navbar ToC button and lands at target section on click", async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.goto(`${ROUTES.BLOGS_HUB.path}/how-to-run-qwen4-35b-a3b-at-256k-context-on-an-8gb-gpu`);
      await page.waitForLoadState("networkidle");

      await expect(page.locator(".nav-toc-label")).toBeVisible();
      await page.locator(".nav-toc-button").click();
      const targetLink = page.locator("#navbar-toc-panel .navbar-toc-link", {
        hasText: "How speed scales to 256K tokens",
      });
      const targetId = (await targetLink.getAttribute("href")).slice(1);
      await targetLink.click();

      await expect(page.locator(".nav-toc-button")).toHaveAttribute("aria-expanded", "false");
      await expect
        .poll(
          async () => {
            return page.evaluate((id) => Math.round(document.getElementById(id).getBoundingClientRect().top), targetId);
          },
          { timeout: 10000 }
        )
        .toBeGreaterThanOrEqual(80);
      await expect
        .poll(
          async () => {
            return page.evaluate((id) => Math.round(document.getElementById(id).getBoundingClientRect().top), targetId);
          },
          { timeout: 10000 }
        )
        .toBeLessThanOrEqual(96);
    });
  });
});
