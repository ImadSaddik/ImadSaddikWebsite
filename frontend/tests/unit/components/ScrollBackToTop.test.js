import { mount } from "@vue/test-utils";
import ScrollBackToTop from "@/components/ScrollBackToTop.vue";

describe("ScrollBackToTop", () => {
  let originalScrollTo;

  beforeEach(() => {
    document.body.innerHTML = "";
    originalScrollTo = window.scrollTo;
    window.scrollTo = vi.fn();
    Object.defineProperty(window, "scrollY", { value: 0, writable: true, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: 800, writable: true, configurable: true });
  });

  afterEach(() => {
    document.body.innerHTML = "";
    window.scrollTo = originalScrollTo;
    vi.restoreAllMocks();
  });

  it("is hidden when scrollY is 0", () => {
    const wrapper = mount(ScrollBackToTop);
    expect(wrapper.find(".scroll-back-to-top-button").isVisible()).toBe(false);
  });

  it("becomes visible when scrollY exceeds 500", async () => {
    const wrapper = mount(ScrollBackToTop);
    Object.defineProperty(window, "scrollY", { value: 600, configurable: true });
    wrapper.vm.handleScroll();
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".scroll-back-to-top-button").isVisible()).toBe(true);
  });

  it("scrolls to top smoothly when clicked", async () => {
    const wrapper = mount(ScrollBackToTop);
    Object.defineProperty(window, "scrollY", { value: 600, configurable: true });
    wrapper.vm.handleScroll();
    await wrapper.vm.$nextTick();

    await wrapper.find(".scroll-back-to-top-button").trigger("click");
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  });

  it("scrolls to top when Enter key is pressed", async () => {
    const wrapper = mount(ScrollBackToTop);
    Object.defineProperty(window, "scrollY", { value: 600, configurable: true });
    wrapper.vm.handleScroll();
    await wrapper.vm.$nextTick();

    await wrapper.find(".scroll-back-to-top-button").trigger("keydown.enter");
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  });

  it("sets loading='lazy' on the rocket icon", () => {
    const wrapper = mount(ScrollBackToTop);
    const icon = wrapper.find(".scroll-back-to-top-button-icon");
    expect(icon.attributes("loading")).toBe("lazy");
  });

  it("hides the reading progress indicator when no reading content exists", async () => {
    const wrapper = mount(ScrollBackToTop);
    await wrapper.vm.$nextTick();

    expect(wrapper.vm.hasReadingContent).toBe(false);
    expect(wrapper.vm.readingProgress).toBe(0);
    expect(wrapper.find(".progress-border-indicator").exists()).toBe(false);
  });

  it("computes reading progress against the article body and clamps between 0 and 100", async () => {
    const articleBody = document.createElement("div");
    articleBody.className = "article-body";
    articleBody.getBoundingClientRect = () => ({ top: 200, height: 2600 });
    document.body.appendChild(articleBody);

    const wrapper = mount(ScrollBackToTop);
    await wrapper.vm.$nextTick();

    // contentTop = 200, height = 2600, innerHeight = 800 -> scrollableDistance = 2000
    expect(wrapper.vm.hasReadingContent).toBe(true);
    expect(wrapper.vm.readingProgress).toBe(0);
    expect(wrapper.vm.progressDashOffset).toBe(100);

    Object.defineProperty(window, "scrollY", { value: 1000, configurable: true });
    articleBody.getBoundingClientRect = () => ({ top: -800, height: 2600 });
    wrapper.vm.handleScroll();
    await wrapper.vm.$nextTick();

    expect(wrapper.vm.readingProgress).toBe(50);
    expect(wrapper.vm.progressDashOffset).toBe(50);
    expect(wrapper.find(".progress-border-indicator").attributes("style")).toContain("stroke-dashoffset: 50");

    Object.defineProperty(window, "scrollY", { value: 2500, configurable: true });
    articleBody.getBoundingClientRect = () => ({ top: -2300, height: 2600 });
    wrapper.vm.handleScroll();
    await wrapper.vm.$nextTick();

    expect(wrapper.vm.readingProgress).toBe(100);
    expect(wrapper.vm.progressDashOffset).toBe(0);
  });

  it("sets progress to 100 when reading content fits inside the viewport", async () => {
    const hireMeContent = document.createElement("div");
    hireMeContent.className = "hire-me-content";
    hireMeContent.getBoundingClientRect = () => ({ top: 100, height: 500 });
    document.body.appendChild(hireMeContent);

    const wrapper = mount(ScrollBackToTop);
    await wrapper.vm.$nextTick();

    expect(wrapper.vm.hasReadingContent).toBe(true);
    expect(wrapper.vm.readingProgress).toBe(100);
  });

  it("updates progress on route change and removes scroll and resize listeners on unmount", async () => {
    const removeSpy = vi.spyOn(window, "removeEventListener");
    const wrapper = mount(ScrollBackToTop, {
      global: {
        mocks: {
          $route: { fullPath: "/" },
        },
      },
    });
    await wrapper.vm.$nextTick();

    const scrollSpy = vi.spyOn(wrapper.vm, "handleScroll");
    wrapper.vm.$options.watch.$route.call(wrapper.vm);
    await wrapper.vm.$nextTick();
    expect(scrollSpy).toHaveBeenCalledTimes(1);

    wrapper.unmount();
    expect(removeSpy).toHaveBeenCalledWith("scroll", wrapper.vm.handleScroll);
    expect(removeSpy).toHaveBeenCalledWith("resize", wrapper.vm.handleScroll);
  });
});
