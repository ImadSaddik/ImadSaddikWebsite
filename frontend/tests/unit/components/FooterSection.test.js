import { mount, RouterLinkStub } from "@vue/test-utils";
import FooterSection from "@/components/FooterSection.vue";

describe("FooterSection", () => {
  const factory = () =>
    mount(FooterSection, {
      global: {
        stubs: {
          RouterLink: RouterLinkStub,
        },
      },
    });

  it("renders all 13 footer images with loading='lazy'", () => {
    const wrapper = factory();
    const images = wrapper.findAll("img");
    expect(images).toHaveLength(13);

    images.forEach((img) => {
      expect(img.attributes("loading")).toBe("lazy");
    });
  });
});
