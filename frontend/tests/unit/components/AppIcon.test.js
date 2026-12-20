import { mount } from "@vue/test-utils";
import AppIcon from "@/components/AppIcon.vue";

describe("AppIcon", () => {
  it("renders a known icon as an inline SVG with aria-hidden", () => {
    const wrapper = mount(AppIcon, { props: { name: "eye" } });
    const svg = wrapper.find("svg");
    expect(svg.exists()).toBe(true);
    expect(svg.classes()).toContain("app-icon");
    expect(svg.attributes("aria-hidden")).toBe("true");
  });

  it("resolves legacy Font Awesome aliases", () => {
    const wrapper = mount(AppIcon, { props: { name: "search" } });
    expect(wrapper.find("svg").exists()).toBe(true);
  });

  it("applies the spin class when spin prop is true", () => {
    const wrapper = mount(AppIcon, { props: { name: "circle-notch", spin: true } });
    expect(wrapper.find("svg").classes()).toContain("app-icon-spin");
  });

  it("renders nothing for an unknown icon name", () => {
    const wrapper = mount(AppIcon, { props: { name: "non-existent-icon" } });
    expect(wrapper.find("svg").exists()).toBe(false);
  });
});
