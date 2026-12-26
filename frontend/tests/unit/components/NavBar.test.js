import { mount, RouterLinkStub } from "@vue/test-utils";
import NavBar from "@/components/NavBar.vue";
import { registerTableOfContents, clearTableOfContents } from "@/composables/useTableOfContents";
import { PAGE_KEYS, ROUTES } from "@/constants";

describe("NavBar", () => {
  const sampleSections = [
    { id: "intro", text: "Introduction", level: 2, y: 100 },
    { id: "details", text: "Details", level: 3, y: 300 },
  ];

  const factory = (props = {}) =>
    mount(NavBar, {
      props: {
        visitedPage: "",
        ...props,
      },
      global: {
        stubs: {
          RouterLink: RouterLinkStub,
        },
      },
    });

  beforeEach(() => {
    clearTableOfContents();
    document.body.style.overflowY = "";
  });

  afterEach(() => {
    clearTableOfContents();
    document.body.style.overflowY = "";
  });

  it("renders the home link with site name", () => {
    const wrapper = factory();
    const homeLink = wrapper.find(".nav-bar-home");
    expect(homeLink.text()).toBe("Imad Saddik");
    const homeLinkComponent = homeLink.findComponent(RouterLinkStub);
    expect(homeLinkComponent.props("to")).toBe(ROUTES.HOME.path);
  });

  it("renders all navigation items", () => {
    const wrapper = factory();
    const navItems = wrapper.findAll(".expanded-nav-bar-item");
    const expectedNames = ["Blogs", "Courses", "Astronomy", "About me", "Hire me"];
    expect(navItems).toHaveLength(5);
    navItems.forEach((item, index) => {
      expect(item.text()).toBe(expectedNames[index]);
    });
  });

  it("renders the correct navigation links", () => {
    const wrapper = factory();
    const navItems = wrapper.findAll(".expanded-nav-bar-item");
    const expectedLinks = [
      ROUTES.BLOGS_HUB.path,
      ROUTES.COURSES_HUB.path,
      ROUTES.ASTRONOMY_HUB.path,
      ROUTES.ABOUT_ME.path,
      ROUTES.HIRE_ME.path,
    ];
    navItems.forEach((item, index) => {
      const linkComponent = item.findComponent(RouterLinkStub);
      expect(linkComponent.props("to")).toBe(expectedLinks[index]);
    });
  });

  it("applies selected class to the visited page item", async () => {
    const wrapper = factory({ visitedPage: PAGE_KEYS.BLOGS });
    await wrapper.vm.$nextTick();
    const blogsItem = wrapper.findAll(".expanded-nav-bar-item")[0];
    expect(blogsItem.classes()).toContain("selected");
  });

  it("toggles the collapsed menu when the menu button is clicked", async () => {
    const wrapper = factory();
    expect(wrapper.find(".collapsed-nav-bar").exists()).toBe(false);

    await wrapper.find(".nav-menu").trigger("click");
    expect(wrapper.find(".collapsed-nav-bar").exists()).toBe(true);

    await wrapper.find(".nav-menu").trigger("click");
    expect(wrapper.find(".collapsed-nav-bar").exists()).toBe(false);
  });

  it("closes the collapsed menu when a nav item is clicked", async () => {
    const wrapper = factory();
    await wrapper.find(".nav-menu").trigger("click");
    expect(wrapper.find(".collapsed-nav-bar").exists()).toBe(true);

    await wrapper.find(".collapsed-nav-bar-item").trigger("click");
    expect(wrapper.find(".collapsed-nav-bar").exists()).toBe(false);
  });

  it("hides the mobile ToC button when no sections are registered", () => {
    const wrapper = factory();
    expect(wrapper.find(".nav-toc-button").exists()).toBe(false);
  });

  it("shows the mobile ToC button when sections exist and toggles the panel mutually exclusively", async () => {
    const selectHandler = vi.fn();
    registerTableOfContents({ sections: sampleSections, selectHandler });

    const wrapper = factory();
    await wrapper.vm.$nextTick();

    const tocButton = wrapper.find(".nav-toc-button");
    expect(tocButton.exists()).toBe(true);
    expect(tocButton.attributes("aria-expanded")).toBe("false");

    await tocButton.trigger("click");
    expect(tocButton.attributes("aria-expanded")).toBe("true");
    expect(wrapper.find("#navbar-toc-panel").exists()).toBe(true);

    await wrapper.find(".nav-menu").trigger("click");
    expect(wrapper.find("#navbar-toc-panel").exists()).toBe(false);
    expect(wrapper.find(".collapsed-nav-bar").exists()).toBe(true);

    await tocButton.trigger("click");
    expect(wrapper.find(".collapsed-nav-bar").exists()).toBe(false);
    expect(wrapper.find("#navbar-toc-panel").exists()).toBe(true);

    await tocButton.trigger("click");
    expect(wrapper.find("#navbar-toc-panel").exists()).toBe(false);
  });

  it("calls the registered select handler and closes the ToC panel when a link is clicked", async () => {
    const selectHandler = vi.fn();
    registerTableOfContents({ sections: sampleSections, selectHandler });

    const wrapper = factory();
    await wrapper.vm.$nextTick();

    await wrapper.find(".nav-toc-button").trigger("click");
    await wrapper.findAll(".navbar-toc-link")[1].trigger("click");

    expect(selectHandler).toHaveBeenCalledWith("details");
    expect(wrapper.find("#navbar-toc-panel").exists()).toBe(false);

    registerTableOfContents({ sections: sampleSections, selectHandler: null });
    await wrapper.find(".nav-toc-button").trigger("click");
    await wrapper.findAll(".navbar-toc-link")[0].trigger("click");
    expect(wrapper.find("#navbar-toc-panel").exists()).toBe(false);
  });

  it("closes open panels on Escape and when sections are cleared", async () => {
    registerTableOfContents({ sections: sampleSections, selectHandler: vi.fn() });

    const wrapper = factory();
    await wrapper.vm.$nextTick();

    await wrapper.find(".nav-toc-button").trigger("click");
    expect(wrapper.find("#navbar-toc-panel").exists()).toBe(true);
    expect(document.body.style.overflowY).toBe("hidden");

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find("#navbar-toc-panel").exists()).toBe(true);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find("#navbar-toc-panel").exists()).toBe(false);
    expect(document.body.style.overflowY).toBe("");

    await wrapper.find(".nav-toc-button").trigger("click");
    clearTableOfContents();
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".nav-toc-button").exists()).toBe(false);
    expect(wrapper.find("#navbar-toc-panel").exists()).toBe(false);
    expect(document.body.style.overflowY).toBe("");
  });

  it("locks scroll while open, closes on backdrop click, and restores scroll on unmount", async () => {
    registerTableOfContents({ sections: sampleSections, selectHandler: vi.fn() });

    const wrapper = factory();
    await wrapper.vm.$nextTick();

    await wrapper.find(".nav-toc-button").trigger("click");
    expect(document.body.style.overflowY).toBe("hidden");

    await wrapper.find(".navbar-backdrop").trigger("click");
    expect(wrapper.find("#navbar-toc-panel").exists()).toBe(false);
    expect(document.body.style.overflowY).toBe("");

    await wrapper.find(".nav-toc-button").trigger("click");
    expect(document.body.style.overflowY).toBe("hidden");

    wrapper.unmount();
    expect(document.body.style.overflowY).toBe("");
  });

  it("shows backdrop overlay, locks scroll, and restores scroll for the mobile navigation menu", async () => {
    registerTableOfContents({ sections: sampleSections, selectHandler: vi.fn() });

    const wrapper = factory();
    await wrapper.vm.$nextTick();

    const menuButton = wrapper.find(".nav-menu");
    await menuButton.trigger("click");
    expect(menuButton.classes()).toContain("active");
    expect(wrapper.find(".navbar-backdrop").exists()).toBe(true);
    expect(document.body.style.overflowY).toBe("hidden");

    // Switching directly to ToC panel keeps scroll locked and preserves original overflowY
    await wrapper.find(".nav-toc-button").trigger("click");
    expect(wrapper.find(".collapsed-nav-bar").exists()).toBe(false);
    expect(wrapper.find("#navbar-toc-panel").exists()).toBe(true);
    expect(document.body.style.overflowY).toBe("hidden");

    // Switching back to nav menu and closing via backdrop restores scroll
    await menuButton.trigger("click");
    expect(wrapper.find(".collapsed-nav-bar").exists()).toBe(true);
    expect(document.body.style.overflowY).toBe("hidden");

    await wrapper.find(".navbar-backdrop").trigger("click");
    expect(wrapper.find(".collapsed-nav-bar").exists()).toBe(false);
    expect(wrapper.find(".navbar-backdrop").exists()).toBe(false);
    expect(document.body.style.overflowY).toBe("");

    // Escape closes the nav menu and restores scroll
    await menuButton.trigger("click");
    expect(document.body.style.overflowY).toBe("hidden");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".collapsed-nav-bar").exists()).toBe(false);
    expect(document.body.style.overflowY).toBe("");

    // Unmounting while menu is open restores scroll
    await menuButton.trigger("click");
    expect(document.body.style.overflowY).toBe("hidden");
    wrapper.unmount();
    expect(document.body.style.overflowY).toBe("");
  });
});
