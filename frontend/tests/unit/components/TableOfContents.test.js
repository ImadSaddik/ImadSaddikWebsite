import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import TableOfContents from "@/components/TableOfContents.vue";
import { tocSections, tocSelectHandler, clearTableOfContents } from "@/composables/useTableOfContents";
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
    clearTableOfContents();
    originalScrollTo = window.scrollTo;
    originalScrollY = window.scrollY;
    originalElementScrollTo = HTMLElement.prototype.scrollTo;
    window.scrollTo = vi.fn();
    HTMLElement.prototype.scrollTo = vi.fn();
    window.history.replaceState(null, "", "/");
    Object.defineProperty(window, "scrollY", { value: 0, writable: true, configurable: true });
  });

  afterEach(() => {
    document.body.innerHTML = "";
    clearTableOfContents();
    window.scrollTo = originalScrollTo;
    HTMLElement.prototype.scrollTo = originalElementScrollTo;
    Object.defineProperty(window, "scrollY", { value: originalScrollY, writable: true, configurable: true });
    vi.restoreAllMocks();
  });

  it("collects headings into sections on mount and registers them in shared state", async () => {
    vi.spyOn(TableOfContents.methods, "computeAbsoluteYPosition").mockImplementation((element) => {
      return element.id === "introduction" ? 120 : 240;
    });

    const wrapper = mount(TableOfContents);
    await nextTick();
    await nextTick();

    const expectedSections = [
      { id: "introduction", text: "Introduction", level: 2, y: 120 },
      { id: "details", text: "Deep dive", level: 3, y: 240 },
    ];
    expect(wrapper.vm.sections).toEqual(expectedSections);
    expect(tocSections.value).toEqual(expectedSections);
    expect(typeof tocSelectHandler.value).toBe("function");
    expect(wrapper.find("aside.toc-desktop").exists()).toBe(true);
  });

  it("scrolls to the section and updates the URL hash when a link is clicked", async () => {
    const replaceStateSpy = vi.spyOn(window.history, "replaceState");

    const wrapper = mount(TableOfContents);
    await nextTick();

    vi.spyOn(wrapper.vm, "computeAbsoluteYPosition").mockReturnValue(400);

    await wrapper.vm.handleSectionClick("details");

    expect(window.scrollTo).toHaveBeenCalledWith({ top: 400 - SCROLL_OFFSET_PIXELS, behavior: "smooth" });
    expect(wrapper.vm.activeSectionId).toBe("details");
    expect(replaceStateSpy).toHaveBeenCalledWith(null, "", "#details");
  });

  it("ignores clicks for missing section ids", async () => {
    const wrapper = mount(TableOfContents);
    await nextTick();

    wrapper.vm.handleSectionClick("does-not-exist");
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it("handles clicks on desktop links and through the registered select handler", async () => {
    const wrapper = mount(TableOfContents);
    await nextTick();
    await nextTick();

    await wrapper.find("aside.toc-desktop a.toc-link").trigger("click");
    expect(wrapper.vm.activeSectionId).toBe("introduction");

    tocSelectHandler.value("details");
    expect(wrapper.vm.activeSectionId).toBe("details");
  });

  it("scrolls to the section matching the initial URL hash", async () => {
    window.history.replaceState(null, "", "#details");
    const wrapper = mount(TableOfContents);
    await nextTick();
    await nextTick();

    expect(wrapper.vm.activeSectionId).toBe("details");
    expect(window.scrollTo).toHaveBeenCalled();
  });

  it("activates sections scrolled to or above the sticky navbar offset", async () => {
    const wrapper = mount(TableOfContents);
    await nextTick();

    window.scrollY = 400 - SCROLL_OFFSET_PIXELS;
    expect(wrapper.vm.shouldActivateSection(400)).toBe(true);
    expect(wrapper.vm.shouldActivateSection(600)).toBe(false);
  });

  it("recomputes sections on scroll and resize and clears shared state on unmount", async () => {
    const removeSpy = vi.spyOn(window, "removeEventListener");
    const wrapper = mount(TableOfContents);
    await nextTick();
    await nextTick();

    const collectSpy = vi.spyOn(wrapper.vm, "collectSections");
    wrapper.vm.handleScrollEvent();
    wrapper.vm.handleResize();

    expect(collectSpy).toHaveBeenCalledTimes(2);

    wrapper.unmount();
    expect(removeSpy).toHaveBeenCalledWith("scroll", expect.any(Function));
    expect(removeSpy).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(tocSections.value).toEqual([]);
    expect(tocSelectHandler.value).toBeNull();
  });

  it("returns early in scrollToActiveLink when desktopTocList ref is absent", async () => {
    document.body.innerHTML = "";
    const wrapper = mount(TableOfContents);
    await nextTick();

    wrapper.vm.scrollToActiveLink();
    await nextTick();

    expect(HTMLElement.prototype.scrollTo).not.toHaveBeenCalled();
  });

  it("does not scroll desktopTocList when no active links match and skips scroll listener removal if absent", async () => {
    const removeSpy = vi.spyOn(window, "removeEventListener");
    const wrapper = mount(TableOfContents);
    await nextTick();
    await nextTick();

    vi.spyOn(wrapper.vm, "computeAbsoluteYPosition").mockReturnValue(9999);
    wrapper.vm.collectSections();
    await nextTick();

    HTMLElement.prototype.scrollTo.mockClear();
    wrapper.vm.scrollToActiveLink();
    await nextTick();
    expect(HTMLElement.prototype.scrollTo).not.toHaveBeenCalled();

    wrapper.vm.throttledScrollHandler = null;
    wrapper.unmount();
    expect(removeSpy).not.toHaveBeenCalledWith("scroll", expect.any(Function));
    expect(removeSpy).toHaveBeenCalledWith("resize", expect.any(Function));
  });
});
