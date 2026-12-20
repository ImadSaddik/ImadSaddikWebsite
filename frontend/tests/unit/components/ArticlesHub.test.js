import axios from "axios";
import ArticlesHub from "@/components/ArticlesHub.vue";
import BaseCard from "@/components/BaseCard.vue";
import { mount } from "@vue/test-utils";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { DEFAULT_BATCH_SIZE, ARTICLE_TYPES } from "@/constants";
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
    articleTitle: "Blog",
    articleType: ARTICLE_TYPES.BLOG,
  };

  beforeEach(() => {
    vi.clearAllMocks();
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

  const factory = (options = {}) =>
    mount(ArticlesHub, {
      props,
      global: {
        stubs: {
          SearchBar: true,
          DropDownMenu: true,
          CheckboxGroup: true,
          BaseCard: true,
        },
        mocks: {
          $route: {
            query: {},
          },
        },
      },
      ...options,
    });

  const formatHit = (title) => ({
    imageSrc: "image.jpg",
    altText: "alt",
    title,
    creationDate: "2024-01-01",
    articleType: ARTICLE_TYPES.BLOG,
    articleId: "some-id",
  });

  it("initializes with default pagination values", async () => {
    const wrapper = factory();
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.limit).toBe(DEFAULT_BATCH_SIZE);
    expect(wrapper.vm.offset).toBe(0);
  });

  it("resets offset to 0 when performSearchRequest is called without isLoadMore", async () => {
    const wrapper = factory();
    await wrapper.vm.$nextTick();
    wrapper.vm.offset = 20;

    await wrapper.vm.performSearchRequest();

    expect(wrapper.vm.offset).toBe(0);
    expect(axios.post).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ offset: 0 }),
      expect.any(Object)
    );
  });

  it("increments offset and appends data when loadMoreArticles is called", async () => {
    utils.getCardsDataFromDocumentHits.mockReturnValueOnce([]);

    const wrapper = factory();
    await wrapper.vm.$nextTick();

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
    await wrapper.vm.$nextTick();

    utils.getCardsDataFromDocumentHits.mockReturnValueOnce([]);
    await wrapper.vm.performSearchRequest();
    expect(wrapper.vm.isSearchResponseEmpty).toBe(true);

    utils.getCardsDataFromDocumentHits.mockReturnValueOnce([formatHit("Art 1")]);
    await wrapper.vm.performSearchRequest();
    expect(wrapper.vm.isSearchResponseEmpty).toBe(false);
  });

  it("clears cardData on error when isLoadMore is false", async () => {
    axios.post.mockRejectedValueOnce({ response: { status: 500 } });

    const wrapper = factory();
    await wrapper.vm.$nextTick();

    wrapper.vm.cardData = [formatHit("Existing Article")];
    await wrapper.vm.performSearchRequest();

    expect(wrapper.vm.cardData).toEqual([]);
  });

  it("preserves cardData on error when isLoadMore is true", async () => {
    const wrapper = factory();
    await wrapper.vm.$nextTick();

    const existingCard = formatHit("Existing Article");
    wrapper.vm.cardData = [existingCard];

    axios.post.mockRejectedValueOnce({ response: { status: 500 } });
    await wrapper.vm.performSearchRequest(true);

    expect(wrapper.vm.cardData).toEqual([existingCard]);
  });

  it("emits show-toast with warning type on 429 error", async () => {
    axios.post.mockRejectedValueOnce({ response: { status: 429 } });

    const wrapper = factory();
    await wrapper.vm.$nextTick();

    await wrapper.vm.performSearchRequest();

    expect(wrapper.emitted("show-toast")).toBeTruthy();
    expect(wrapper.emitted("show-toast")[0][0].type).toBe("warning");
  });

  it("emits show-toast with error type on non-429 error", async () => {
    axios.post.mockRejectedValueOnce({ response: { status: 500 } });

    const wrapper = factory();
    await wrapper.vm.$nextTick();

    await wrapper.vm.performSearchRequest();

    expect(wrapper.emitted("show-toast")).toBeTruthy();
    expect(wrapper.emitted("show-toast")[0][0].type).toBe("error");
  });

  it("loads the first 4 hub cards eagerly and defers the rest", async () => {
    const hits = Array.from({ length: 6 }, (_, index) => formatHit(`Article ${index + 1}`));
    utils.getCardsDataFromDocumentHits.mockReturnValue(hits);

    const wrapper = factory();
    await wrapper.vm.$nextTick();
    await wrapper.vm.performSearchRequest();

    const cards = wrapper.findAllComponents(BaseCard);
    expect(cards).toHaveLength(6);
    expect(cards.slice(0, 4).map((card) => card.props("loading"))).toEqual(["eager", "eager", "eager", "eager"]);
    expect(cards.slice(4).map((card) => card.props("loading"))).toEqual(["lazy", "lazy"]);
  });

  it("toggles filter section icons and sort order arrow icons", async () => {
    const wrapper = factory();
    await wrapper.vm.$nextTick();

    const headers = wrapper.findAll(".collapsible-header");
    expect(headers).toHaveLength(3);

    await headers[0].trigger("click");
    expect(headers[0].find("svg.fa-chevron-down").exists()).toBe(true);
    await headers[0].trigger("click");
    expect(headers[0].find("svg.fa-chevron-up").exists()).toBe(true);

    await headers[1].trigger("click");
    expect(headers[1].find("svg.fa-chevron-down").exists()).toBe(true);
    await headers[1].trigger("click");
    expect(headers[1].find("svg.fa-chevron-up").exists()).toBe(true);

    await headers[2].trigger("click");
    expect(headers[2].find("svg.fa-chevron-down").exists()).toBe(true);
    await headers[2].trigger("click");
    expect(headers[2].find("svg.fa-chevron-up").exists()).toBe(true);

    wrapper.vm.sortOption = "creation_date";
    await wrapper.vm.$nextTick();

    await wrapper.find("svg.fa-arrow-up").trigger("click");
    expect(wrapper.vm.sortOrder).toBe("asc");

    await wrapper.find("svg.fa-arrow-down").trigger("click");
    expect(wrapper.vm.sortOrder).toBe("desc");
  });
});
