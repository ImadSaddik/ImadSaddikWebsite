import axios from "axios";
import { flushPromises, mount } from "@vue/test-utils";
import HomeView from "@/views/HomeView.vue";
import { ARTICLE_TYPES } from "@/constants";
import { getCardsDataFromDocumentHits } from "@/utils";

vi.mock("axios");
vi.mock("@/utils", async () => {
  const actual = await vi.importActual("@/utils");
  return {
    ...actual,
    getCardsDataFromDocumentHits: vi.fn(() => []),
    trackVisitorData: vi.fn(),
  };
});

describe("HomeView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.post.mockResolvedValue({ data: { hits: [] } });
    getCardsDataFromDocumentHits.mockReturnValue([]);
  });

  it("renders HeroSection, CardGroups, and AboutMeSection without decorative illustrations", () => {
    const wrapper = mount(HomeView, {
      global: {
        stubs: {
          HeroSection: true,
          AboutMeSection: true,
          CardGroup: true,
        },
      },
    });

    expect(wrapper.findComponent({ name: "HeroSection" }).exists()).toBe(true);
    expect(wrapper.findComponent({ name: "AboutMeSection" }).exists()).toBe(true);
    expect(wrapper.findAllComponents({ name: "CardGroup" })).toHaveLength(3);
    expect(wrapper.findAll("img")).toHaveLength(0);
  });

  it("places AboutMeSection after the card groups", () => {
    const wrapper = mount(HomeView, {
      global: {
        stubs: {
          HeroSection: { template: "<section class='stub-hero' />" },
          CardGroup: { template: "<section class='stub-cards' />" },
          AboutMeSection: { template: "<section class='stub-about' />" },
        },
      },
    });

    const sections = wrapper.find(".main-content").findAll("section");
    expect(sections).toHaveLength(5);
    expect(sections[0].classes()).toContain("stub-hero");
    expect(sections[4].classes()).toContain("stub-about");
  });

  it("fetches 4 latest blogs and slices so the hero card does not repeat in the Blogs grid", async () => {
    const blogCards = [
      { articleId: "blog-1", title: "Blog 1" },
      { articleId: "blog-2", title: "Blog 2" },
      { articleId: "blog-3", title: "Blog 3" },
      { articleId: "blog-4", title: "Blog 4" },
    ];
    getCardsDataFromDocumentHits.mockImplementation(({ articleType }) => {
      if (articleType === ARTICLE_TYPES.BLOG) return blogCards;
      return [];
    });

    const wrapper = mount(HomeView, {
      global: {
        stubs: {
          HeroSection: true,
          AboutMeSection: true,
          CardGroup: true,
        },
      },
    });

    await flushPromises();

    expect(axios.post).toHaveBeenCalledWith("/api/articles/latest", {
      article_type: ARTICLE_TYPES.BLOG,
      limit: 4,
    });
    expect(axios.post).toHaveBeenCalledWith("/api/articles/latest", {
      article_type: ARTICLE_TYPES.COURSE,
      limit: 3,
    });
    expect(axios.post).toHaveBeenCalledWith("/api/articles/latest", {
      article_type: ARTICLE_TYPES.ASTRONOMY,
      limit: 3,
    });

    expect(wrapper.findComponent({ name: "HeroSection" }).props("featuredArticle")).toEqual(blogCards[0]);
    const blogsGroup = wrapper.findAllComponents({ name: "CardGroup" })[0];
    expect(blogsGroup.props("cardsData")).toEqual(blogCards.slice(1, 4));
  });

  it("dispatches all three latest article requests in parallel and toggles isLoading", async () => {
    let resolveAll;
    const pendingPromise = new Promise((resolve) => {
      resolveAll = resolve;
    });
    axios.post.mockReturnValue(pendingPromise);

    const wrapper = mount(HomeView, {
      global: {
        stubs: {
          HeroSection: true,
          AboutMeSection: true,
          CardGroup: true,
        },
      },
    });

    await wrapper.vm.$nextTick();
    expect(axios.post).toHaveBeenCalledTimes(3);
    expect(wrapper.findComponent({ name: "HeroSection" }).props("isLoading")).toBe(true);
    wrapper.findAllComponents({ name: "CardGroup" }).forEach((group) => {
      expect(group.props("isLoading")).toBe(true);
    });

    resolveAll({ data: { hits: [] } });
    await flushPromises();

    expect(wrapper.findComponent({ name: "HeroSection" }).props("isLoading")).toBe(false);
    wrapper.findAllComponents({ name: "CardGroup" }).forEach((group) => {
      expect(group.props("isLoading")).toBe(false);
    });
  });

  it("emits a warning toast on 429 errors and falls back to empty arrays", async () => {
    axios.post.mockRejectedValue({ response: { status: 429 } });

    const wrapper = mount(HomeView, {
      global: {
        stubs: {
          HeroSection: true,
          AboutMeSection: true,
          CardGroup: true,
        },
      },
    });

    await flushPromises();

    expect(wrapper.emitted("show-toast")).toEqual([
      [
        {
          message: "Patience, stargazer! Even the universe needs a second to update the latest discoveries.",
          type: "warning",
        },
      ],
      [
        {
          message: "Patience, stargazer! Even the universe needs a second to update the latest discoveries.",
          type: "warning",
        },
      ],
      [
        {
          message: "Patience, stargazer! Even the universe needs a second to update the latest discoveries.",
          type: "warning",
        },
      ],
    ]);
    expect(wrapper.findComponent({ name: "HeroSection" }).props("isLoading")).toBe(false);
    expect(wrapper.findComponent({ name: "HeroSection" }).props("featuredArticle")).toBeNull();
    wrapper.findAllComponents({ name: "CardGroup" }).forEach((group) => {
      expect(group.props("isLoading")).toBe(false);
      expect(group.props("cardsData")).toEqual([]);
    });
  });

  it("emits error toasts on non-429 and network failures and handles missing response hits", async () => {
    axios.post.mockImplementation((_endpoint, { article_type: articleType }) => {
      if (articleType === ARTICLE_TYPES.BLOG) {
        return Promise.reject({ response: { status: 500 } });
      }
      if (articleType === ARTICLE_TYPES.COURSE) {
        return Promise.reject(new Error("Network error"));
      }
      return Promise.resolve({ data: {} });
    });

    const wrapper = mount(HomeView, {
      global: {
        stubs: {
          HeroSection: true,
          AboutMeSection: true,
          CardGroup: true,
        },
      },
    });

    await flushPromises();

    expect(wrapper.emitted("show-toast")).toEqual([
      [
        {
          message: `Failed to fetch the latest ${ARTICLE_TYPES.BLOG} articles`,
          type: "error",
        },
      ],
      [
        {
          message: `Failed to fetch the latest ${ARTICLE_TYPES.COURSE} articles`,
          type: "error",
        },
      ],
    ]);
    expect(getCardsDataFromDocumentHits).toHaveBeenCalledWith({
      hits: [],
      articleType: ARTICLE_TYPES.ASTRONOMY,
    });
    expect(wrapper.findComponent({ name: "HeroSection" }).props("isLoading")).toBe(false);
  });

  it("handles null response data and nullish blogsCardData fallback gracefully", async () => {
    axios.post.mockResolvedValue({ data: null });

    const wrapper = mount(HomeView, {
      global: {
        stubs: {
          HeroSection: true,
          AboutMeSection: true,
          CardGroup: true,
        },
      },
    });

    await flushPromises();
    await wrapper.setData({ blogsCardData: null });

    expect(wrapper.findComponent({ name: "HeroSection" }).props("featuredArticle")).toBeNull();
    expect(wrapper.findAllComponents({ name: "CardGroup" })[0].props("cardsData")).toEqual([]);
  });
});
