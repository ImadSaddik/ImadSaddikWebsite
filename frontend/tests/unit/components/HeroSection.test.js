import { mount, RouterLinkStub } from "@vue/test-utils";
import HeroSection from "@/components/HeroSection.vue";
import BaseCard from "@/components/BaseCard.vue";
import BaseCardSkeleton from "@/components/BaseCardSkeleton.vue";
import { ARTICLE_TYPES, ROUTES } from "@/constants";

describe("HeroSection", () => {
  const sampleArticle = {
    imageSrc: "cover.png",
    altText: "Sample cover",
    title: "Running local AI on Linux",
    creationDate: "Dec 2026",
    articleType: ARTICLE_TYPES.BLOG,
    articleId: "running-local-ai",
    viewCount: 12,
    readCount: 4,
    clapsCount: 3,
  };

  const factory = (options = {}) =>
    mount(HeroSection, {
      props: options.props || {},
      global: {
        stubs: {
          RouterLink: RouterLinkStub,
        },
        mocks: {
          $router: { push: vi.fn() },
        },
        ...options.global,
      },
    });

  it("renders the hero title and subtitle", () => {
    const wrapper = factory();
    expect(wrapper.find(".hero-title").text()).not.toBe("");
    expect(wrapper.find(".hero-subtitle").text()).not.toBe("");
  });

  it("navigates to articles when 'Explore articles' button is clicked", async () => {
    const push = vi.fn();
    const wrapper = factory({ global: { mocks: { $router: { push } } } });
    await wrapper.find(".primary-button").trigger("click");
    expect(push).toHaveBeenCalledWith(ROUTES.ARTICLES_HUB.path);
  });

  it("navigates to filtered courses when 'View courses' button is clicked", async () => {
    const push = vi.fn();
    const wrapper = factory({ global: { mocks: { $router: { push } } } });
    await wrapper.find(".secondary-button").trigger("click");
    expect(push).toHaveBeenCalledWith(`${ROUTES.ARTICLES_HUB.path}?type=${ARTICLE_TYPES.COURSE}`);
  });

  it("renders the static featured article card with eager loading when provided", () => {
    const wrapper = factory({ props: { featuredArticle: sampleArticle } });
    const card = wrapper.findComponent(BaseCard);
    expect(card.exists()).toBe(true);
    expect(card.props("loading")).toBe("eager");
    expect(card.props("title")).toBe(sampleArticle.title);
    expect(wrapper.find(".hero-index-panel").exists()).toBe(false);
  });

  it("renders the section index panel when no featured article is provided", () => {
    const wrapper = factory();
    expect(wrapper.find(".hero-index-panel").exists()).toBe(true);
    const links = wrapper.findAllComponents(RouterLinkStub);
    expect(links.map((link) => link.props("to"))).toEqual([
      `${ROUTES.ARTICLES_HUB.path}?type=${ARTICLE_TYPES.BLOG}`,
      `${ROUTES.ARTICLES_HUB.path}?type=${ARTICLE_TYPES.COURSE}`,
      `${ROUTES.ARTICLES_HUB.path}?type=${ARTICLE_TYPES.ASTRONOMY}`,
    ]);
  });

  it("renders BaseCardSkeleton with aria-busy while isLoading is true", () => {
    const wrapper = factory({ props: { isLoading: true } });
    expect(wrapper.find(".featured-slot").attributes("aria-busy")).toBe("true");
    expect(wrapper.findComponent(BaseCardSkeleton).exists()).toBe(true);
    expect(wrapper.findComponent(BaseCard).exists()).toBe(false);
    expect(wrapper.find(".hero-index-panel").exists()).toBe(false);
  });
});
