import { mount, RouterLinkStub } from "@vue/test-utils";
import BaseCard from "@/components/BaseCard.vue";
import { ARTICLE_TYPES } from "@/constants";

describe("BaseCard", () => {
  const baseProps = {
    imageSrc: "cover.png",
    altText: "Cover alt",
    title: "Understanding Infrared Telescopes",
    creationDate: "2024-10-20",
    articleType: ARTICLE_TYPES.BLOG,
    articleId: "infrared-telescopes",
  };

  const factory = (props = {}) =>
    mount(BaseCard, {
      props: { ...baseProps, ...props },
      global: {
        stubs: {
          RouterLink: RouterLinkStub,
        },
      },
    });

  it("computes RouterLink target from articleType and articleId", () => {
    const wrapper = factory();
    const routerLink = wrapper.findComponent(RouterLinkStub);
    expect(routerLink.props("to")).toEqual({
      name: baseProps.articleType,
      params: { slug: baseProps.articleId },
    });
  });

  it("shows dot separator and stat icons when counts exist", () => {
    const wrapper = factory({ viewCount: 10, readCount: 5, clapsCount: 2 });
    expect(wrapper.find(".card-dot-separator").exists()).toBe(true);
    const statItems = wrapper.findAll(".stat-item");
    expect(statItems).toHaveLength(3);
    expect(statItems[0].text()).toContain("10");
    expect(statItems[1].text()).toContain("5");
    expect(statItems[2].text()).toContain("2");
  });

  it("hides dot separator when all counters are zero", () => {
    const wrapper = factory({ viewCount: 0, readCount: 0, clapsCount: 0 });
    expect(wrapper.find(".card-dot-separator").exists()).toBe(false);
    expect(wrapper.findAll(".stat-item")).toHaveLength(0);
  });

  it("defaults cover image loading attribute to 'lazy'", () => {
    const wrapper = factory();
    expect(wrapper.find("img").attributes("loading")).toBe("lazy");
  });

  it("accepts 'eager' for the loading prop", () => {
    const wrapper = factory({ loading: "eager" });
    expect(wrapper.find("img").attributes("loading")).toBe("eager");
  });

  it("validates the loading prop against allowed values", () => {
    const { validator } = BaseCard.props.loading;
    expect(validator("lazy")).toBe(true);
    expect(validator("eager")).toBe(true);
    expect(validator("invalid")).toBe(false);
  });

  it("hides the article type prefix by default and shows it when showArticleType is true", () => {
    const defaultWrapper = factory();
    expect(defaultWrapper.find(".card-type-label").exists()).toBe(false);
    expect(defaultWrapper.find(".card-date").text()).toBe("2024-10-20");

    const typedWrapper = factory({ showArticleType: true, articleType: ARTICLE_TYPES.COURSE });
    expect(typedWrapper.find(".card-type-label").text()).toBe("Course");
    expect(typedWrapper.find(".card-date").text()).toContain("Course•2024-10-20");

    const unknownTypeWrapper = factory({ showArticleType: true, articleType: "unknown" });
    expect(unknownTypeWrapper.find(".card-type-label").exists()).toBe(false);
    expect(unknownTypeWrapper.find(".card-date").text()).toBe("2024-10-20");
  });
});
