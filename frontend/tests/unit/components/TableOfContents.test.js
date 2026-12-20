import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import TableOfContents from "@/components/TableOfContents.vue";
import { SCROLL_OFFSET_PIXELS } from "@/constants";

describe("TableOfContents", () => {
  const headingsMarkup = `
    <div>
      <h2 id="introduction" data-table-of-contents>Introduction</h2>
      <h3 id="details" data-table-of-contents>Deep dive</h3>
    </div>
  `;

  let originalScrollTo;
  let originalScrollY;
  let originalElementScrollTo;

  beforeEach(() => {
    document.body.innerHTML = headingsMarkup;
    originalScrollTo = window.scrollTo;
    originalScrollY = window.scrollY;
    originalElementScrollTo = HTMLElement.prototype.scrollTo;
    HTMLElement.prototype.scrollTo = vi.fn();
    Object.defineProperty(window, "scrollY", { value: 0, writable: true, configurable: true });
  });

  afterEach(() => {
    document.body.innerHTML = "";
    window.scrollTo = originalScrollTo;
    HTMLElement.prototype.scrollTo = originalElementScrollTo;
    Object.defineProperty(window, "scrollY", { value: originalScrollY, writable: true, configurable: true });
    vi.restoreAllMocks();
  });

  it("collects headings into sections on mount", async () => {
    vi.spyOn(TableOfContents.methods, "computeAbsoluteYPosition").mockImplementation((element) => {
      return element.id === "introduction" ? 120 : 240;
    });

    const wrapper = mount(TableOfContents);
    await nextTick();
    await nextTick();

    expect(wrapper.vm.sections).toEqual([
      { id: "introduction", text: "Introduction", level: 2, y: 120 },
      { id: "details", text: "Deep dive", level: 3, y: 240 },
    ]);
    expect(wrapper.find("aside.toc-desktop").exists()).toBe(true);
    expect(wrapper.find("nav.toc-mobile").exists()).toBe(true);
  });

  it("scrolls to the section, updates the URL hash, and closes the mobile menu before measuring", async () => {
    const scrollToSpy = vi.fn();
    window.scrollTo = scrollToSpy;
    const replaceStateSpy = vi.spyOn(window.history, "replaceState");

    let mobileOpenWhenMeasured = null;
    const wrapper = mount(TableOfContents);
    await nextTick();

    vi.spyOn(wrapper.vm, "computeAbsoluteYPosition").mockImplementation(() => {
      mobileOpenWhenMeasured = wrapper.vm.isMobileOpen;
      return 400;
    });

    wrapper.vm.isMobileOpen = true;
    await wrapper.vm.handleSectionClick("details");

    expect(mobileOpenWhenMeasured).toBe(false);
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 400 - SCROLL_OFFSET_PIXELS, behavior: "smooth" });
    expect(wrapper.vm.activeSectionId).toBe("details");
    expect(wrapper.vm.isMobileOpen).toBe(false);
    expect(replaceStateSpy).toHaveBeenCalledWith(null, "", "#details");
  });

  it("toggles the mobile drawer button aria-expanded state", async () => {
    vi.spyOn(TableOfContents.methods, "computeAbsoluteYPosition").mockImplementation(() => 120);

    const wrapper = mount(TableOfContents);
    await nextTick();
    await nextTick();

    const toggleButton = wrapper.find(".toc-mobile-toggle");
    expect(toggleButton.attributes("aria-expanded")).toBe("false");

    await toggleButton.trigger("click");
    expect(toggleButton.attributes("aria-expanded")).toBe("true");

    await toggleButton.trigger("click");
    expect(toggleButton.attributes("aria-expanded")).toBe("false");
  });

  it("activates sections scrolled to or above the sticky navbar offset", async () => {
    const wrapper = mount(TableOfContents);
    await nextTick();

    window.scrollY = 400 - SCROLL_OFFSET_PIXELS;
    expect(wrapper.vm.shouldActivateSection(400)).toBe(true);
    expect(wrapper.vm.shouldActivateSection(600)).toBe(false);
  });
});
