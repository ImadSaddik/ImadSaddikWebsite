import { mount } from "@vue/test-utils";
import BaseTag from "@/components/BaseTag.vue";
import { ARTICLE_TYPES, ROUTES } from "@/constants";

describe("BaseTag", () => {
  const factory = (props = {}, options = {}) =>
    mount(BaseTag, {
      props: {
        name: "python",
        articleType: ARTICLE_TYPES.BLOG,
        ...props,
      },
      global: {
        mocks: {
          $router: { push: vi.fn() },
        },
        ...options.global,
      },
    });

  it("renders the tag name", () => {
    const wrapper = factory();
    expect(wrapper.text()).toBe("python");
  });

  it("navigates to the unified articles hub with tags query across all content types", async () => {
    const push = vi.fn();
    const wrapper = factory(
      { name: "fastapi", articleType: ARTICLE_TYPES.BLOG },
      { global: { mocks: { $router: { push } } } }
    );
    await wrapper.trigger("click");
    expect(push).toHaveBeenCalledWith({ name: ROUTES.ARTICLES_HUB.name, query: { tags: "fastapi" } });
  });

  it.each([ARTICLE_TYPES.BLOG, ARTICLE_TYPES.COURSE, ARTICLE_TYPES.ASTRONOMY])(
    "routes tag clicks from '%s' to the unified articles archive",
    async (articleType) => {
      const push = vi.fn();
      const wrapper = factory({ articleType }, { global: { mocks: { $router: { push } } } });
      await wrapper.trigger("click");
      expect(push).toHaveBeenCalledWith({ name: ROUTES.ARTICLES_HUB.name, query: { tags: "python" } });
    }
  );
});
