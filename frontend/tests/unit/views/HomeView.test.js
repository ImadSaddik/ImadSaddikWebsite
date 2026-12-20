import axios from "axios";
import { mount } from "@vue/test-utils";
import HomeView from "@/views/HomeView.vue";

vi.mock("axios");
vi.mock("@/utils", async () => {
  const actual = await vi.importActual("@/utils");
  return {
    ...actual,
    getCardsDataFromDocumentHits: vi.fn(() => []),
    trackVisitorData: vi.fn(),
  };
});

describe("HomeView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.post.mockResolvedValue({ data: { hits: [] } });
  });

  it("renders HeroSection, CardGroups, and AboutMeSection without decorative illustrations", () => {
    const wrapper = mount(HomeView, {
      global: {
        stubs: {
          HeroSection: true,
          AboutMeSection: true,
          CardGroup: true,
        },
      },
    });

    expect(wrapper.findComponent({ name: "HeroSection" }).exists()).toBe(true);
    expect(wrapper.findComponent({ name: "AboutMeSection" }).exists()).toBe(true);
    expect(wrapper.findAllComponents({ name: "CardGroup" })).toHaveLength(3);
    expect(wrapper.findAll("img")).toHaveLength(0);
  });

  it("places AboutMeSection after the card groups", () => {
    const wrapper = mount(HomeView, {
      global: {
        stubs: {
          HeroSection: { template: "<section class='stub-hero' />" },
          CardGroup: { template: "<section class='stub-cards' />" },
          AboutMeSection: { template: "<section class='stub-about' />" },
        },
      },
    });

    const sections = wrapper.find(".main-content").findAll("section");
    expect(sections).toHaveLength(5);
    expect(sections[0].classes()).toContain("stub-hero");
    expect(sections[4].classes()).toContain("stub-about");
  });
});
