import { mount } from "@vue/test-utils";
import BaseCardSkeleton from "@/components/BaseCardSkeleton.vue";

describe("BaseCardSkeleton", () => {
  it("renders placeholder elements hidden from assistive tech", () => {
    const wrapper = mount(BaseCardSkeleton);
    const root = wrapper.find(".card-skeleton");
    expect(root.exists()).toBe(true);
    expect(root.attributes("aria-hidden")).toBe("true");
    expect(wrapper.find(".skeleton-image").exists()).toBe(true);
    expect(wrapper.findAll(".skeleton-line")).toHaveLength(4);
  });
});
