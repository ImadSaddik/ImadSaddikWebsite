import { test, expect } from "@playwright/test";
import { ROUTES } from "@/constants";

const NON_EXISTENT_QUERY = "zxqv9988nonexistentquery";

test.describe("Search functionality", () => {
  test.describe("Happy path", () => {
    test("should display search bar on articles hub", async ({ page }) => {
      await page.goto(ROUTES.ARTICLES_HUB.path);
      await page.waitForLoadState("networkidle");

      const searchBar = page.locator(".search-bar");
      await expect(searchBar).toBeVisible();

      const searchInput = page.locator(".search-input");
      await expect(searchInput).toBeVisible();
      await expect(searchInput).toHaveAttribute("placeholder", "Search articles");
    });

    test("should redirect legacy blogs hub to articles filtered by blog type", async ({ page }) => {
      await page.goto(ROUTES.BLOGS_HUB.path);
      await expect(page).toHaveURL(/\/articles\?type=blog-post/);

      const searchInput = page.locator(".search-input");
      await expect(searchInput).toBeVisible();
      await expect(searchInput).toHaveAttribute("placeholder", "Search articles");
    });

    test("should redirect legacy courses hub to articles filtered by course type", async ({ page }) => {
      await page.goto(ROUTES.COURSES_HUB.path);
      await expect(page).toHaveURL(/\/articles\?type=course-post/);

      const searchInput = page.locator(".search-input");
      await expect(searchInput).toBeVisible();
      await expect(searchInput).toHaveAttribute("placeholder", "Search articles");
    });

    test("should redirect legacy astronomy hub to articles filtered by astronomy type", async ({ page }) => {
      await page.goto(ROUTES.ASTRONOMY_HUB.path);
      await expect(page).toHaveURL(/\/articles\?type=astronomy-post/);

      const searchInput = page.locator(".search-input");
      await expect(searchInput).toBeVisible();
      await expect(searchInput).toHaveAttribute("placeholder", "Search articles");
    });

    test("should allow typing in search bar", async ({ page }) => {
      await page.goto(ROUTES.BLOGS_HUB.path);
      await page.waitForLoadState("networkidle");

      const searchInput = page.locator(".search-input");
      await searchInput.fill("python");

      await expect(searchInput).toHaveValue("python");
    });

    test("should show clear and search buttons when text is entered", async ({ page }) => {
      await page.goto(ROUTES.BLOGS_HUB.path);
      await page.waitForLoadState("networkidle");

      const searchInput = page.locator(".search-input");

      await expect(page.locator(".search-clear")).not.toBeVisible();
      await expect(page.locator(".search-send")).not.toBeVisible();

      await searchInput.fill("test query");

      await expect(page.locator(".search-clear")).toBeVisible();
      await expect(page.locator(".search-send")).toBeVisible();
    });

    test("should clear search when clear button is clicked", async ({ page }) => {
      await page.goto(ROUTES.BLOGS_HUB.path);
      await page.waitForLoadState("networkidle");

      const searchInput = page.locator(".search-input");
      await searchInput.fill("test query");

      const clearButton = page.locator(".search-clear");
      await clearButton.click();

      await expect(searchInput).toHaveValue("");
    });

    test("should trigger search on Enter key", async ({ page }) => {
      await page.goto(ROUTES.BLOGS_HUB.path);
      await page.waitForLoadState("networkidle");

      const searchInput = page.locator(".search-input");
      await searchInput.fill(NON_EXISTENT_QUERY);

      await Promise.all([
        page.waitForResponse((res) => res.url().includes("/api/search") && res.request().method() === "POST"),
        searchInput.press("Enter"),
      ]);

      const noResults = page.locator('text="No results found"');
      await expect(noResults).toBeVisible();
    });

    test("should trigger search on search button click", async ({ page }) => {
      await page.goto(ROUTES.BLOGS_HUB.path);
      await page.waitForLoadState("networkidle");

      const searchInput = page.locator(".search-input");
      await searchInput.fill(NON_EXISTENT_QUERY);

      const searchButton = page.locator(".search-send");
      await Promise.all([
        page.waitForResponse((res) => res.url().includes("/api/search") && res.request().method() === "POST"),
        searchButton.click(),
      ]);

      const noResults = page.locator('text="No results found"');
      await expect(noResults).toBeVisible();
    });
  });

  test.describe("Unhappy path", () => {
    test("should handle empty search gracefully", async ({ page }) => {
      await page.goto(ROUTES.BLOGS_HUB.path);
      await page.waitForLoadState("networkidle");

      const searchInput = page.locator(".search-input");
      await searchInput.press("Enter");

      await expect(searchInput).toBeFocused();
      await expect(searchInput).toHaveValue("");
    });

    test("should handle search with no results", async ({ page }) => {
      await page.route("**/api/search**", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ hits: [], totalHits: 0 }),
        });
      });

      await page.goto(ROUTES.BLOGS_HUB.path);
      await page.waitForLoadState("networkidle");

      const searchInput = page.locator(".search-input");
      await searchInput.fill("Half-life 3");
      await searchInput.press("Enter");

      const noResults = page.locator('text="No results found"');
      await expect(noResults).toBeVisible();
    });

    test("should handle API error during search gracefully", async ({ page }) => {
      await page.goto(ROUTES.BLOGS_HUB.path);
      await page.waitForLoadState("networkidle");

      await page.route("**/api/search**", (route) => route.abort());

      const searchInput = page.locator(".search-input");
      await searchInput.fill("Half-life 3");
      await searchInput.press("Enter");

      const toasts = page.locator(".toast-message");
      await expect(toasts).toHaveCount(1);
    });

    test("should handle special characters in search", async ({ page }) => {
      let dialogFired = false;
      page.on("dialog", () => {
        dialogFired = true;
      });

      await page.goto(ROUTES.BLOGS_HUB.path);
      await page.waitForLoadState("networkidle");

      const searchInput = page.locator(".search-input");
      await searchInput.fill('<script>alert("xss")</script>');

      await expect(searchInput).toHaveValue('<script>alert("xss")</script>');

      await searchInput.press("Enter");
      await page.waitForLoadState("networkidle");

      await expect(page.locator(".articles-hub-container")).toBeVisible();
      expect(dialogFired).toBe(false);
    });

    test("should handle very long search queries", async ({ page }) => {
      await page.goto(ROUTES.BLOGS_HUB.path);
      await page.waitForLoadState("networkidle");

      const searchInput = page.locator(".search-input");
      const longQuery = "a".repeat(500);
      await searchInput.fill(longQuery);

      await searchInput.press("Enter");
      await expect(page.locator(".articles-hub-container")).toBeVisible();

      const noResults = page.locator('text="No results found"');
      await expect(noResults).toBeVisible();
    });
  });
});
