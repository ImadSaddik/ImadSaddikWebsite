import axios from "axios";
import { reactive } from "vue";
import ArticlesHub from "@/components/ArticlesHub.vue";
import BaseCard from "@/components/BaseCard.vue";
import BaseCardSkeleton from "@/components/BaseCardSkeleton.vue";
import { mount, flushPromises } from "@vue/test-utils";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { DEFAULT_BATCH_SIZE, ARTICLE_TYPES, SEARCH_DEBOUNCE_MILLISECONDS } from "@/constants";
import * as utils from "@/utils";

vi.mock("axios");
vi.mock("@/utils", async () => {
  const actual = await vi.importActual("@/utils");
  return {
    ...actual,
    getCardsDataFromDocumentHits: vi.fn(),
  };
});

describe("ArticlesHub", () => {
  const props = {
    articleTitle: "Articles",
  };

  let replaceMock;

  beforeEach(() => {
    vi.clearAllMocks();
    replaceMock = vi.fn();
    axios.isCancel.mockImplementation((error) => error?.code === "ERR_CANCELED" || error?.name === "CanceledError");
    axios.post.mockResolvedValue({
      data: {
        hits: [],
        total_hits: 0,
        facet_distribution: { tags: {}, year: {} },
        processing_time_ms: 1,
      },
    });
    utils.getCardsDataFromDocumentHits.mockReturnValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const factory = ({ routeQuery = {}, ...options } = {}) => {
    const route = { query: { ...routeQuery } };
    replaceMock.mockImplementation(({ query }) => {
      route.query = { ...query };
    });

    return mount(ArticlesHub, {
      props,
      global: {
        stubs: {
          SearchBar: true,
          DropDownMenu: true,
          CheckboxGroup: true,
          BaseCard: true,
          BaseCardSkeleton: true,
        },
        mocks: {
          $route: route,
          $router: {
            replace: replaceMock,
          },
        },
      },
      ...options,
    });
  };

  const formatHit = (title, id = title.toLowerCase().replace(/\s+/g, "-")) => ({
    imageSrc: "image.jpg",
    altText: "alt",
    title,
    creationDate: "2024-01-01",
    articleType: ARTICLE_TYPES.BLOG,
    articleId: id,
  });

  it("initializes with default pagination and sort values", async () => {
    const wrapper = factory();
    await flushPromises();
    expect(wrapper.vm.limit).toBe(DEFAULT_BATCH_SIZE);
    expect(wrapper.vm.offset).toBe(0);
    expect(wrapper.vm.sortOption).toBe("date");
    expect(wrapper.vm.sortOrder).toBe("desc");
    expect(axios.post).toHaveBeenCalledWith(
      "/api/search",
      expect.objectContaining({
        article_types: [],
        sort_by: { field: "date", order: "desc" },
      }),
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it("resets offset to 0 when performSearchRequest is called without isLoadMore", async () => {
    const wrapper = factory();
    await flushPromises();
    wrapper.vm.offset = 20;

    await wrapper.vm.performSearchRequest();

    expect(wrapper.vm.offset).toBe(0);
    expect(axios.post).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({ offset: 0 }),
      expect.any(Object)
    );
  });

  it("increments offset and appends data when loadMoreArticles is called", async () => {
    const wrapper = factory();
    await flushPromises();

    const initialHits = [formatHit("Article 1")];
    utils.getCardsDataFromDocumentHits.mockReturnValueOnce(initialHits);
    await wrapper.vm.performSearchRequest();
    expect(wrapper.vm.cardData).toHaveLength(1);

    const moreHits = [formatHit("Article 2")];
    utils.getCardsDataFromDocumentHits.mockReturnValueOnce(moreHits);

    await wrapper.vm.loadMoreArticles();

    expect(wrapper.vm.offset).toBe(DEFAULT_BATCH_SIZE);
    expect(wrapper.vm.cardData).toHaveLength(2);
    expect(wrapper.vm.cardData).toEqual([formatHit("Article 1"), formatHit("Article 2")]);

    expect(axios.post).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({ offset: DEFAULT_BATCH_SIZE }),
      expect.any(Object)
    );
  });

  it("sets isSearchResponseEmpty correctly based on cardData length", async () => {
    const wrapper = factory();
    await flushPromises();

    utils.getCardsDataFromDocumentHits.mockReturnValueOnce([]);
    await wrapper.vm.performSearchRequest();
    expect(wrapper.vm.isSearchResponseEmpty).toBe(true);

    utils.getCardsDataFromDocumentHits.mockReturnValueOnce([formatHit("Art 1")]);
    await wrapper.vm.performSearchRequest();
    expect(wrapper.vm.isSearchResponseEmpty).toBe(false);
  });

  it("clears cardData on error when isLoadMore is false", async () => {
    const wrapper = factory();
    await flushPromises();

    wrapper.vm.cardData = [formatHit("Existing Article")];
    axios.post.mockRejectedValueOnce({ response: { status: 500 } });
    await wrapper.vm.performSearchRequest();

    expect(wrapper.vm.cardData).toEqual([]);
  });

  it("preserves cardData on error when isLoadMore is true", async () => {
    const wrapper = factory();
    await flushPromises();

    const existingCard = formatHit("Existing Article");
    wrapper.vm.cardData = [existingCard];

    axios.post.mockRejectedValueOnce({ response: { status: 500 } });
    await wrapper.vm.performSearchRequest(true);

    expect(wrapper.vm.cardData).toEqual([existingCard]);
  });

  it("emits show-toast with warning type on 429 error", async () => {
    const wrapper = factory();
    await flushPromises();

    axios.post.mockRejectedValueOnce({ response: { status: 429 } });
    await wrapper.vm.performSearchRequest();

    expect(wrapper.emitted("show-toast")).toBeTruthy();
    expect(wrapper.emitted("show-toast")[0][0].type).toBe("warning");
  });

  it("emits show-toast with error type on non-429 error", async () => {
    const wrapper = factory();
    await flushPromises();

    axios.post.mockRejectedValueOnce({ response: { status: 500 } });
    await wrapper.vm.performSearchRequest();

    expect(wrapper.emitted("show-toast")).toBeTruthy();
    expect(wrapper.emitted("show-toast")[0][0].type).toBe("error");
  });

  it("hydrates valid state from route query and falls back to legacy selectedTag", async () => {
    const wrapper = factory({
      routeQuery: {
        q: "linux",
        type: `${ARTICLE_TYPES.BLOG},invalid,${ARTICLE_TYPES.COURSE}`,
        year: "2025,invalid,2024",
        selectedTag: "docker",
        sort: "popularity",
        order: "asc",
      },
    });
    await flushPromises();

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledWith(
      "/api/search",
      expect.objectContaining({
        query: "linux",
        article_types: [ARTICLE_TYPES.BLOG, ARTICLE_TYPES.COURSE],
        sort_by: { field: "popularity", order: "asc" },
        filters: {
          years: ["2025", "2024"],
          tags: ["docker"],
        },
      }),
      expect.any(Object)
    );
    expect(wrapper.vm.searchQuery).toBe("linux");
    expect(wrapper.vm.selectedTypes).toEqual([ARTICLE_TYPES.BLOG, ARTICLE_TYPES.COURSE]);
    expect(wrapper.vm.selectedYears).toEqual(["2025", "2024"]);
    expect(wrapper.vm.selectedTags).toEqual(["docker"]);
  });

  it("ignores invalid sort and order query parameters", async () => {
    const wrapper = factory({
      routeQuery: {
        sort: "unknown",
        order: "sideways",
      },
    });
    await flushPromises();

    expect(wrapper.vm.sortOption).toBe("date");
    expect(wrapper.vm.sortOrder).toBe("desc");
  });

  it("syncs non-default filters to the URL via router.replace and omits defaults", async () => {
    const wrapper = factory();
    await flushPromises();

    wrapper.vm.searchQuery = "  meilisearch  ";
    wrapper.vm.selectedYears = ["2025"];
    wrapper.vm.selectedTags = ["search", "python"];
    await flushPromises();

    expect(replaceMock).toHaveBeenLastCalledWith({
      query: {
        q: "meilisearch",
        year: "2025",
        tags: "search,python",
      },
    });

    wrapper.vm.searchQuery = "";
    wrapper.vm.selectedYears = [];
    wrapper.vm.selectedTags = [];
    wrapper.vm.sortOption = "date";
    wrapper.vm.sortOrder = "desc";
    await flushPromises();

    expect(replaceMock).toHaveBeenLastCalledWith({ query: {} });
  });

  it("debounces auto-search while typing and cancels pending timer on immediate search", async () => {
    vi.useFakeTimers();
    const wrapper = factory();
    await flushPromises();
    axios.post.mockClear();

    wrapper.vm.searchQuery = "py";
    wrapper.vm.scheduleDebouncedSearch();
    wrapper.vm.searchQuery = "python";
    wrapper.vm.scheduleDebouncedSearch();

    expect(axios.post).not.toHaveBeenCalled();

    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MILLISECONDS);
    await flushPromises();

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledWith(
      "/api/search",
      expect.objectContaining({ query: "python" }),
      expect.any(Object)
    );

    axios.post.mockClear();
    wrapper.vm.searchQuery = "fastapi";
    wrapper.vm.scheduleDebouncedSearch();
    wrapper.vm.handleImmediateSearch();
    await flushPromises();

    expect(axios.post).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MILLISECONDS);
    await flushPromises();
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  it("renders skeletons while loading and hides them once resolved", async () => {
    let resolveSearch;
    const pendingSearch = new Promise((resolve) => {
      resolveSearch = resolve;
    });
    axios.post.mockReturnValueOnce(pendingSearch);

    const wrapper = factory();
    await wrapper.vm.$nextTick();

    expect(wrapper.findAllComponents(BaseCardSkeleton)).toHaveLength(4);

    resolveSearch({
      data: {
        hits: [],
        total_hits: 0,
        facet_distribution: { tags: {}, year: {} },
      },
    });
    await flushPromises();

    expect(wrapper.findAllComponents(BaseCardSkeleton)).toHaveLength(0);
  });

  it("aborts an in-flight request when a new search starts and ignores canceled errors", async () => {
    let firstSignal;
    let rejectFirst;
    const firstPromise = new Promise((_, reject) => {
      rejectFirst = reject;
    });

    axios.post
      .mockImplementationOnce((_, __, config) => {
        firstSignal = config.signal;
        return firstPromise;
      })
      .mockResolvedValueOnce({
        data: {
          hits: [],
          total_hits: 0,
          facet_distribution: { tags: {}, year: {} },
        },
      });

    const wrapper = factory();
    await wrapper.vm.$nextTick();

    const secondCall = wrapper.vm.performSearchRequest();
    expect(firstSignal.aborted).toBe(true);

    rejectFirst({ code: "ERR_CANCELED", name: "CanceledError" });
    await secondCall;
    await flushPromises();

    expect(wrapper.emitted("show-toast")).toBeFalsy();
  });

  it("loads the first 4 hub cards eagerly and defers the rest", async () => {
    const hits = Array.from({ length: 6 }, (_, index) => formatHit(`Article ${index + 1}`));
    utils.getCardsDataFromDocumentHits.mockReturnValue(hits);

    const wrapper = factory();
    await flushPromises();
    await wrapper.vm.performSearchRequest();

    const cards = wrapper.findAllComponents(BaseCard);
    expect(cards).toHaveLength(6);
    expect(cards.slice(0, 4).map((card) => card.props("loading"))).toEqual(["eager", "eager", "eager", "eager"]);
    expect(cards.slice(4).map((card) => card.props("loading"))).toEqual(["lazy", "lazy"]);
  });

  it("toggles filter section icons and sort order arrow icons", async () => {
    const wrapper = factory();
    await flushPromises();

    const headers = wrapper.findAll(".collapsible-header");
    expect(headers).toHaveLength(4);

    for (const header of headers) {
      await header.trigger("click");
      expect(header.find("svg.fa-chevron-down").exists()).toBe(true);
      await header.trigger("click");
      expect(header.find("svg.fa-chevron-up").exists()).toBe(true);
    }

    await wrapper.find("svg.fa-arrow-up").trigger("click");
    expect(wrapper.vm.sortOrder).toBe("asc");

    await wrapper.find("svg.fa-arrow-down").trigger("click");
    expect(wrapper.vm.sortOrder).toBe("desc");
  });

  it("assigns distinct groupId props to type, year, and tags checkbox groups", async () => {
    const wrapper = factory();
    await flushPromises();

    const groups = wrapper.findAllComponents({ name: "CheckboxGroup" });
    expect(groups).toHaveLength(3);
    expect(groups[0].props("groupId")).toBe("type");
    expect(groups[1].props("groupId")).toBe("year");
    expect(groups[2].props("groupId")).toBe("tags");
  });

  it("updates state and triggers searches when filter controls emit update:modelValue", async () => {
    vi.useFakeTimers();
    const wrapper = factory();
    await flushPromises();
    axios.post.mockClear();

    const searchBar = wrapper.findComponent({ name: "SearchBar" });
    await searchBar.vm.$emit("update:modelValue", "vitest");
    expect(wrapper.vm.searchQuery).toBe("vitest");
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MILLISECONDS);
    await flushPromises();
    expect(axios.post).toHaveBeenCalledTimes(1);

    axios.post.mockClear();
    const dropDown = wrapper.findComponent({ name: "DropDownMenu" });
    await dropDown.vm.$emit("update:modelValue", "popularity");
    await flushPromises();
    expect(wrapper.vm.sortOption).toBe("popularity");
    expect(axios.post).toHaveBeenCalledWith(
      "/api/search",
      expect.objectContaining({ sort_by: { field: "popularity", order: "desc" } }),
      expect.any(Object)
    );

    axios.post.mockClear();
    const groups = wrapper.findAllComponents({ name: "CheckboxGroup" });
    await groups[0].vm.$emit("update:modelValue", [ARTICLE_TYPES.BLOG]);
    await flushPromises();
    expect(wrapper.vm.selectedTypes).toEqual([ARTICLE_TYPES.BLOG]);

    await groups[1].vm.$emit("update:modelValue", ["2025"]);
    await flushPromises();
    expect(wrapper.vm.selectedYears).toEqual(["2025"]);

    await groups[2].vm.$emit("update:modelValue", ["vue"]);
    await flushPromises();
    expect(wrapper.vm.selectedTags).toEqual(["vue"]);
    expect(axios.post).toHaveBeenCalledTimes(3);
  });

  it("does not re-search when clicking the active sort order or assigning identical filter arrays", async () => {
    const wrapper = factory();
    await flushPromises();

    wrapper.vm.selectedYears = ["2025", "2024"];
    await flushPromises();
    axios.post.mockClear();

    await wrapper.find("svg.fa-arrow-down").trigger("click");
    expect(axios.post).not.toHaveBeenCalled();

    expect(wrapper.vm.areArraysEqual(["2025", "2024"], ["2025", "2024"])).toBe(true);
    expect(wrapper.vm.areArraysEqual(["2025", "2024"], ["2025", "2023"])).toBe(false);

    wrapper.vm.selectedYears = ["2025", "2024"];
    await flushPromises();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it("falls back to default sort field when sortOption is empty and handles missing route query", async () => {
    const wrapper = mount(ArticlesHub, {
      props,
      global: {
        stubs: {
          SearchBar: true,
          DropDownMenu: true,
          CheckboxGroup: true,
          BaseCard: true,
          BaseCardSkeleton: true,
        },
        mocks: {
          $route: {},
          $router: { replace: replaceMock },
        },
      },
    });
    await flushPromises();

    wrapper.vm.sortOption = "";
    await wrapper.vm.performSearchRequest();

    expect(axios.post).toHaveBeenLastCalledWith(
      "/api/search",
      expect.objectContaining({ sort_by: { field: "date", order: "desc" } }),
      expect.any(Object)
    );
  });

  it("clears pending debounce timer and aborts active request on unmount", async () => {
    vi.useFakeTimers();
    let capturedSignal;
    axios.post.mockImplementationOnce((_, __, config) => {
      capturedSignal = config.signal;
      return new Promise(() => {});
    });

    const wrapper = factory();
    await wrapper.vm.$nextTick();

    wrapper.vm.searchQuery = "pending";
    wrapper.vm.scheduleDebouncedSearch();
    expect(wrapper.vm.debounceTimerId).not.toBeNull();

    wrapper.unmount();

    expect(capturedSignal.aborted).toBe(true);
    axios.post.mockClear();
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MILLISECONDS);
    await flushPromises();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it("renders all tag options inside a scrollable container without a show-more toggle", async () => {
    const tagsFacet = Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`tag-${index + 1}`, 20 - index]));
    axios.post.mockResolvedValueOnce({
      data: {
        hits: [],
        total_hits: 0,
        facet_distribution: { tags: tagsFacet, year: {} },
      },
    });

    const wrapper = factory({ routeQuery: { tags: "tag-12" } });
    await flushPromises();

    const tagsGroup = wrapper.findAllComponents({ name: "CheckboxGroup" })[2];
    expect(tagsGroup.props("options")).toHaveLength(12);
    expect(wrapper.find(".filter-options-scroll--tags").exists()).toBe(true);
    expect(wrapper.find(".filter-options-scroll--year").exists()).toBe(true);
    expect(wrapper.find(".toggle-tags-button").exists()).toBe(false);
  });

  it("shows an updating spinner state on the mobile apply button while loading", async () => {
    const wrapper = factory();
    await flushPromises();
    wrapper.vm.totalDocumentsInIndex = 28;
    await wrapper.vm.$nextTick();

    let resolveSearch;
    axios.post.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSearch = resolve;
      })
    );

    const request = wrapper.vm.performSearchRequest();
    await wrapper.vm.$nextTick();

    const applyButton = wrapper.find(".mobile-apply-button");
    expect(applyButton.text()).toBe("Updating");
    expect(applyButton.attributes("aria-busy")).toBe("true");
    expect(applyButton.find(".mobile-apply-spinner").exists()).toBe(true);

    resolveSearch({
      data: {
        hits: [],
        total_hits: 22,
        facet_distribution: { tags: {}, year: {} },
      },
    });
    await request;
    await flushPromises();

    expect(applyButton.text()).toBe("Show 22 results");
    expect(applyButton.attributes("aria-busy")).toBeUndefined();
    expect(applyButton.find(".mobile-apply-spinner").exists()).toBe(false);
  });

  it("formats result count and supports removing active filter tokens and clearing all", async () => {
    const hits = [formatHit("Article 1"), formatHit("Article 2")];
    utils.getCardsDataFromDocumentHits.mockReturnValue(hits);
    axios.post.mockResolvedValue({
      data: {
        hits,
        total_hits: 5,
        facet_distribution: { tags: {}, year: {} },
      },
    });

    const wrapper = factory({
      routeQuery: { q: "vue", type: ARTICLE_TYPES.COURSE, year: "2025", tags: "frontend" },
    });
    await flushPromises();

    expect(wrapper.find(".results-count").text()).toBe("Showing 2 of 5 articles");
    const groups = wrapper.findAll(".active-filter-group");
    expect(groups).toHaveLength(4);
    expect(groups.map((group) => group.find(".active-filter-group-label").text())).toEqual([
      "Search",
      "Type",
      "Year",
      "Tags",
    ]);
    expect(wrapper.findAll(".active-filter-token")).toHaveLength(4);

    await wrapper.find('.active-filter-token[aria-label="Remove year filter 2025"]').trigger("click");
    await flushPromises();
    expect(wrapper.vm.selectedYears).toEqual([]);
    expect(wrapper.findAll(".active-filter-group")).toHaveLength(3);

    await wrapper.find('.active-filter-token[aria-label="Remove type filter Courses"]').trigger("click");
    await flushPromises();
    expect(wrapper.vm.selectedTypes).toEqual([]);

    await wrapper.find(".clear-all-filters-button").trigger("click");
    await flushPromises();
    expect(wrapper.vm.searchQuery).toBe("");
    expect(wrapper.vm.selectedTags).toEqual([]);
    expect(wrapper.findAll(".active-filter-token")).toHaveLength(0);
  });

  it("opens mobile filters drawer with scroll lock and closes via backdrop, Escape, and unmount", async () => {
    document.body.style.overflowY = "auto";
    const wrapper = factory();
    await flushPromises();

    const toggleButton = wrapper.find(".mobile-filters-toggle");
    await toggleButton.trigger("click");
    expect(wrapper.find(".articles-hub-filters-column").classes()).toContain("is-open");
    expect(wrapper.find(".hub-filters-backdrop").exists()).toBe(true);
    expect(document.body.style.overflowY).toBe("hidden");

    await wrapper.find(".hub-filters-backdrop").trigger("click");
    expect(wrapper.find(".articles-hub-filters-column").classes()).not.toContain("is-open");
    expect(document.body.style.overflowY).toBe("auto");

    await toggleButton.trigger("click");
    expect(document.body.style.overflowY).toBe("hidden");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await flushPromises();
    expect(wrapper.find(".articles-hub-filters-column").classes()).not.toContain("is-open");
    expect(document.body.style.overflowY).toBe("auto");

    await toggleButton.trigger("click");
    expect(document.body.style.overflowY).toBe("hidden");
    wrapper.unmount();
    expect(document.body.style.overflowY).toBe("auto");
  });

  it("resets totalDocumentsInIndex on failed non-loadMore search so mobile apply count stays accurate", async () => {
    const wrapper = factory();
    await flushPromises();
    wrapper.vm.totalDocumentsInIndex = 22;

    axios.post.mockRejectedValueOnce({ response: { status: 500 } });
    await wrapper.vm.performSearchRequest();

    expect(wrapper.vm.totalDocumentsInIndex).toBe(0);
    expect(wrapper.find(".mobile-apply-button").text()).toBe("Show 0 results");
  });

  it("does not clear an external body scroll lock when unmounting without opening the drawer", async () => {
    document.body.style.overflowY = "hidden";
    const wrapper = factory();
    await flushPromises();

    wrapper.unmount();
    expect(document.body.style.overflowY).toBe("hidden");
    document.body.style.overflowY = "auto";
  });

  it("closes an open mobile drawer and unlocks scroll when resizing to desktop", async () => {
    document.body.style.overflowY = "auto";
    const wrapper = factory();
    await flushPromises();

    wrapper.vm.isMobileViewport = true;
    await wrapper.find(".mobile-filters-toggle").trigger("click");
    expect(document.body.style.overflowY).toBe("hidden");

    wrapper.vm.handleViewportChange({ matches: false });
    await flushPromises();

    expect(wrapper.vm.isMobileViewport).toBe(false);
    expect(wrapper.vm.isFiltersOpen).toBe(false);
    expect(document.body.style.overflowY).toBe("auto");
  });

  it("closes the mobile drawer using the close and apply buttons", async () => {
    document.body.style.overflowY = "auto";
    const wrapper = factory();
    await flushPromises();

    await wrapper.find(".mobile-filters-toggle").trigger("click");
    expect(wrapper.vm.isFiltersOpen).toBe(true);
    await wrapper.find(".mobile-filters-close").trigger("click");
    expect(wrapper.vm.isFiltersOpen).toBe(false);
    expect(document.body.style.overflowY).toBe("auto");

    await wrapper.find(".mobile-filters-toggle").trigger("click");
    expect(wrapper.vm.isFiltersOpen).toBe(true);
    await wrapper.find(".mobile-apply-button").trigger("click");
    expect(wrapper.vm.isFiltersOpen).toBe(false);
    expect(document.body.style.overflowY).toBe("auto");
  });

  it("clears types, years, and tags using the section clear buttons", async () => {
    const wrapper = factory({
      routeQuery: { type: ARTICLE_TYPES.BLOG, year: "2025,2024", tags: "vue,vitest" },
    });
    await flushPromises();

    const clearButtons = wrapper.findAll(".unselect-all-selected-checkboxes-button");
    expect(clearButtons).toHaveLength(3);

    await wrapper.find(".articles-hub-filters-type .unselect-all-selected-checkboxes-button").trigger("click");
    await flushPromises();
    expect(wrapper.vm.selectedTypes).toEqual([]);

    await wrapper.find(".articles-hub-filters-year .unselect-all-selected-checkboxes-button").trigger("click");
    await flushPromises();
    expect(wrapper.vm.selectedYears).toEqual([]);

    await wrapper.find(".articles-hub-filters-tags .unselect-all-selected-checkboxes-button").trigger("click");
    await flushPromises();
    expect(wrapper.vm.selectedTags).toEqual([]);
  });

  it("removes search query and tag active filter tokens", async () => {
    const wrapper = factory({
      routeQuery: { q: "vue", tags: "frontend" },
    });
    await flushPromises();
    axios.post.mockClear();

    await wrapper.find(".active-filter-token[aria-label='Remove search filter \"vue\"']").trigger("click");
    await flushPromises();
    expect(wrapper.vm.searchQuery).toBe("");

    await wrapper.find('.active-filter-token[aria-label="Remove tags filter frontend"]').trigger("click");
    await flushPromises();
    expect(wrapper.vm.selectedTags).toEqual([]);
    expect(axios.post).toHaveBeenCalledTimes(2);
  });

  it("clears filters from the mobile clear and empty state buttons and ignores clear when none are active", async () => {
    const wrapper = factory({
      routeQuery: { q: "missing", year: "2025" },
    });
    await flushPromises();

    await wrapper.find(".mobile-clear-button").trigger("click");
    await flushPromises();
    expect(wrapper.vm.searchQuery).toBe("");
    expect(wrapper.vm.selectedYears).toEqual([]);

    axios.post.mockClear();
    wrapper.vm.clearAllFilters();
    await flushPromises();
    expect(axios.post).not.toHaveBeenCalled();

    wrapper.vm.selectedTags = ["python"];
    await flushPromises();
    await wrapper.find(".empty-reset-button").trigger("click");
    await flushPromises();
    expect(wrapper.vm.selectedTags).toEqual([]);
  });

  it("formats singular and complete result counts and loads more via button click", async () => {
    const singleHit = [formatHit("Only Article")];
    utils.getCardsDataFromDocumentHits.mockReturnValueOnce(singleHit);
    axios.post.mockResolvedValueOnce({
      data: {
        hits: singleHit,
        total_hits: 1,
        facet_distribution: { tags: {}, year: { 2024: 2, 2025: 5 } },
      },
    });

    const wrapper = factory();
    await flushPromises();

    expect(wrapper.find(".results-count").text()).toBe("1 article");
    expect(wrapper.find(".mobile-apply-button").text()).toBe("Show 1 result");

    const yearGroup = wrapper.findAllComponents({ name: "CheckboxGroup" })[1];
    expect(yearGroup.props("options")).toEqual([
      { value: "2025", label: "2025", count: 5 },
      { value: "2024", label: "2024", count: 2 },
    ]);

    const firstPage = [formatHit("Article 1")];
    utils.getCardsDataFromDocumentHits.mockReturnValueOnce(firstPage);
    axios.post.mockResolvedValueOnce({
      data: {
        hits: firstPage,
        total_hits: 2,
        facet_distribution: { tags: {}, year: {} },
      },
    });
    await wrapper.vm.performSearchRequest();
    await flushPromises();

    const secondPage = [formatHit("Article 2")];
    utils.getCardsDataFromDocumentHits.mockReturnValueOnce(secondPage);
    axios.post.mockResolvedValueOnce({
      data: {
        hits: secondPage,
        total_hits: 2,
        facet_distribution: { tags: {}, year: {} },
      },
    });

    await wrapper.find(".load-more-button").trigger("click");
    await flushPromises();

    expect(wrapper.find(".results-count").text()).toBe("2 articles");
    expect(wrapper.vm.cardData).toHaveLength(2);
  });

  it("subscribes to matchMedia viewport changes on mount and cleans up on unmount", async () => {
    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addEventListener,
      removeEventListener,
    });

    try {
      const wrapper = factory();
      await flushPromises();

      expect(wrapper.vm.isMobileViewport).toBe(true);
      expect(addEventListener).toHaveBeenCalledWith("change", wrapper.vm.handleViewportChange);

      const onChange = addEventListener.mock.calls[0][1];
      onChange({ matches: true });
      expect(wrapper.vm.isMobileViewport).toBe(true);

      await wrapper.find(".mobile-filters-toggle").trigger("click");
      expect(wrapper.find("#hub-filters-panel").attributes("role")).toBe("dialog");
      expect(wrapper.find("#hub-filters-panel").attributes("aria-modal")).toBe("true");

      onChange({ matches: false });
      await flushPromises();
      expect(wrapper.vm.isMobileViewport).toBe(false);
      expect(wrapper.vm.isFiltersOpen).toBe(false);

      wrapper.unmount();
      expect(removeEventListener).toHaveBeenCalledWith("change", onChange);
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it("shows card article type labels only when viewing mixed types", async () => {
    const hits = [formatHit("Mixed Article")];
    utils.getCardsDataFromDocumentHits.mockReturnValue(hits);

    const allTypesWrapper = factory();
    await flushPromises();
    expect(allTypesWrapper.findComponent(BaseCard).props("showArticleType")).toBe(true);

    const singleTypeWrapper = factory({ routeQuery: { type: ARTICLE_TYPES.COURSE } });
    await flushPromises();
    expect(singleTypeWrapper.findComponent(BaseCard).props("showArticleType")).toBe(false);

    const multiTypeWrapper = factory({
      routeQuery: { type: `${ARTICLE_TYPES.BLOG},${ARTICLE_TYPES.ASTRONOMY}` },
    });
    await flushPromises();
    expect(multiTypeWrapper.findComponent(BaseCard).props("showArticleType")).toBe(true);
  });

  it("updates type option counts from the facet distribution response", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        hits: [],
        total_hits: 5,
        facet_distribution: {
          type: { [ARTICLE_TYPES.BLOG]: 3, [ARTICLE_TYPES.COURSE]: 2 },
          tags: {},
          year: {},
        },
      },
    });

    const wrapper = factory();
    await flushPromises();

    const typeGroup = wrapper.findAllComponents({ name: "CheckboxGroup" })[0];
    const countsByType = Object.fromEntries(typeGroup.props("options").map((option) => [option.value, option.count]));
    expect(countsByType[ARTICLE_TYPES.BLOG]).toBe(3);
    expect(countsByType[ARTICLE_TYPES.COURSE]).toBe(2);
    expect(countsByType[ARTICLE_TYPES.ASTRONOMY]).toBe(0);
  });

  it("reacts to external route query changes and ignores matching or hydrating updates", async () => {
    const route = reactive({ query: {} });
    replaceMock.mockImplementation(({ query }) => {
      route.query = { ...query };
    });

    const wrapper = mount(ArticlesHub, {
      props,
      global: {
        stubs: {
          SearchBar: true,
          DropDownMenu: true,
          CheckboxGroup: true,
          BaseCard: true,
          BaseCardSkeleton: true,
        },
        mocks: {
          $route: route,
          $router: { replace: replaceMock },
        },
      },
    });
    await flushPromises();
    axios.post.mockClear();

    route.query = { type: ARTICLE_TYPES.COURSE, year: "2025" };
    await flushPromises();
    expect(wrapper.vm.selectedTypes).toEqual([ARTICLE_TYPES.COURSE]);
    expect(wrapper.vm.selectedYears).toEqual(["2025"]);
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledWith(
      "/api/search",
      expect.objectContaining({
        article_types: [ARTICLE_TYPES.COURSE],
        filters: { years: ["2025"], tags: [] },
      }),
      expect.any(Object)
    );

    axios.post.mockClear();
    route.query = { year: "2025", type: ARTICLE_TYPES.COURSE };
    await flushPromises();
    expect(axios.post).not.toHaveBeenCalled();

    wrapper.vm.isHydratingFromRoute = true;
    route.query = { type: ARTICLE_TYPES.BLOG };
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.selectedTypes).toEqual([ARTICLE_TYPES.COURSE]);
    expect(axios.post).not.toHaveBeenCalled();
    wrapper.vm.isHydratingFromRoute = false;
  });
});
