import { describe, it, expect, vi } from "vitest";
import {
  parseQueryList,
  normalizeQueryForComparison,
  readHubStateFromQuery,
  buildHubQueryFromState,
  syncHubQueryWithRouter,
} from "@/composables/useHubQuerySync";

const defaults = {
  defaultSortField: "date",
  defaultSortOrder: "desc",
  validSortFields: new Set(["date", "popularity", "engagement", "claps"]),
  validSortOrders: new Set(["asc", "desc"]),
  validArticleTypes: new Set(["blog-post", "course-post", "astronomy-post"]),
};

describe("useHubQuerySync", () => {
  describe("parseQueryList", () => {
    it("returns an empty array for missing values", () => {
      expect(parseQueryList(undefined)).toEqual([]);
      expect(parseQueryList(null)).toEqual([]);
      expect(parseQueryList("")).toEqual([]);
    });

    it("splits comma-separated strings, trims whitespace, and deduplicates", () => {
      expect(parseQueryList("linux, ai , linux,python")).toEqual(["linux", "ai", "python"]);
    });

    it("handles repeated query parameters as arrays", () => {
      expect(parseQueryList(["2025,2024", "2024"])).toEqual(["2025", "2024"]);
    });
  });

  describe("normalizeQueryForComparison", () => {
    it("treats queries with different key order and empty values as equal", () => {
      expect(normalizeQueryForComparison({ tags: "ai", q: "vue", year: "" })).toBe(
        normalizeQueryForComparison({ q: "vue", tags: "ai", sort: undefined })
      );
    });
  });

  describe("readHubStateFromQuery", () => {
    it("reads valid state and filters out invalid types and years", () => {
      const state = readHubStateFromQuery(
        {
          q: "search",
          type: "blog-post,invalid,course-post",
          year: "2025,abc,2024",
          tags: "fastapi,vue",
          sort: "popularity",
          order: "asc",
        },
        defaults
      );

      expect(state).toEqual({
        searchQuery: "search",
        selectedTypes: ["blog-post", "course-post"],
        selectedYears: ["2025", "2024"],
        selectedTags: ["fastapi", "vue"],
        sortOption: "popularity",
        sortOrder: "asc",
      });
    });

    it("falls back to legacy selectedTag when tags is absent", () => {
      const state = readHubStateFromQuery({ selectedTag: "docker" }, defaults);
      expect(state.selectedTags).toEqual(["docker"]);
    });

    it("prefers tags over legacy selectedTag when both are present", () => {
      const state = readHubStateFromQuery({ tags: "linux", selectedTag: "docker" }, defaults);
      expect(state.selectedTags).toEqual(["linux"]);
    });

    it("falls back to defaults for invalid sort and order values", () => {
      const state = readHubStateFromQuery({ sort: "invalid", order: "sideways" }, defaults);
      expect(state.sortOption).toBe("date");
      expect(state.sortOrder).toBe("desc");
    });
  });

  describe("buildHubQueryFromState", () => {
    it("omits default and empty values", () => {
      const query = buildHubQueryFromState(
        {
          searchQuery: "   ",
          selectedTypes: [],
          selectedYears: [],
          selectedTags: [],
          sortOption: "date",
          sortOrder: "desc",
        },
        defaults
      );
      expect(query).toEqual({});
    });

    it("serializes trimmed query and non-default filters", () => {
      const query = buildHubQueryFromState(
        {
          searchQuery: "  python  ",
          selectedTypes: ["blog-post", "course-post"],
          selectedYears: ["2025", "2024"],
          selectedTags: ["ai"],
          sortOption: "claps",
          sortOrder: "asc",
        },
        defaults
      );
      expect(query).toEqual({
        q: "python",
        type: "blog-post,course-post",
        year: "2025,2024",
        tags: "ai",
        sort: "claps",
        order: "asc",
      });
    });
  });

  describe("syncHubQueryWithRouter", () => {
    it("calls router.replace when state differs from current route query", () => {
      const replace = vi.fn();
      syncHubQueryWithRouter({
        router: { replace },
        route: { query: {} },
        state: {
          searchQuery: "linux",
          selectedYears: ["2025"],
          selectedTags: [],
          sortOption: "date",
          sortOrder: "desc",
        },
        defaults,
      });

      expect(replace).toHaveBeenCalledWith({
        query: { q: "linux", year: "2025" },
      });
    });

    it("skips router.replace when normalized queries match", () => {
      const replace = vi.fn();
      syncHubQueryWithRouter({
        router: { replace },
        route: { query: { year: "2025", q: "linux" } },
        state: {
          searchQuery: "linux",
          selectedYears: ["2025"],
          selectedTags: [],
          sortOption: "date",
          sortOrder: "desc",
        },
        defaults,
      });

      expect(replace).not.toHaveBeenCalled();
    });

    it("does nothing when router.replace is unavailable", () => {
      expect(() =>
        syncHubQueryWithRouter({
          router: undefined,
          route: { query: {} },
          state: {
            searchQuery: "linux",
            selectedYears: [],
            selectedTags: [],
            sortOption: "date",
            sortOrder: "desc",
          },
          defaults,
        })
      ).not.toThrow();
    });

    it("treats a missing route query as empty when syncing", () => {
      const replace = vi.fn();
      syncHubQueryWithRouter({
        router: { replace },
        route: undefined,
        state: {
          searchQuery: "linux",
          selectedYears: [],
          selectedTags: [],
          sortOption: "date",
          sortOrder: "desc",
        },
        defaults,
      });

      expect(replace).toHaveBeenCalledWith({ query: { q: "linux" } });
    });
  });
});
