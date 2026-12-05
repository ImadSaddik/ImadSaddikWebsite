import { mount } from "@vue/test-utils";
import ImageWithCaption from "@/components/ImageWithCaption.vue";

describe("ImageWithCaption", () => {
  let openImageModal;

  const factory = (props = {}, slotContent = "A stunning view of M42") => {
    openImageModal = vi.fn();
    return mount(ImageWithCaption, {
      props: {
        imageSrc: "nebula.jpg",
        imageAlt: "Orion Nebula",
        ...props,
      },
      slots: {
        default: slotContent,
      },
      global: {
        provide: { openImageModal },
      },
    });
  };

  it("renders the image with correct src and alt", () => {
    const wrapper = factory();
    const img = wrapper.find("img");
    expect(img.attributes("src")).toBe("nebula.jpg");
    expect(img.attributes("alt")).toBe("Orion Nebula");
  });

  it("renders the caption as HTML via slot", () => {
    const wrapper = factory({}, "<em>Credits:</em> NASA");
    expect(wrapper.find(".image-caption").html()).toContain("<em>Credits:</em> NASA");
  });

  it("calls openImageModal with the event when the image is clicked", async () => {
    const wrapper = factory();
    await wrapper.find("img").trigger("click");
    expect(openImageModal).toHaveBeenCalledTimes(1);
  });

  it("defaults loading attribute to 'lazy'", () => {
    const wrapper = factory();
    expect(wrapper.find("img").attributes("loading")).toBe("lazy");
  });

  it("accepts 'eager' for the loading prop", () => {
    const wrapper = factory({ loading: "eager" });
    expect(wrapper.find("img").attributes("loading")).toBe("eager");
  });

  it("validates the loading prop against allowed values", () => {
    const { validator } = ImageWithCaption.props.loading;
    expect(validator("lazy")).toBe(true);
    expect(validator("eager")).toBe(true);
    expect(validator("invalid")).toBe(false);
  });
});
