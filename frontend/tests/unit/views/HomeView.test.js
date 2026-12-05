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

  it("renders all 5 below-the-fold illustrations with loading='lazy'", () => {
    const wrapper = mount(HomeView, {
      global: {
        stubs: {
          HeroSection: true,
          AboutMeSection: true,
          CardGroup: true,
        },
      },
    });

    const illustrationClasses = [
      ".orion-image",
      ".scorpius-image",
      ".horizontal-solar-system-image",
      ".vertical-solar-system-image",
      ".quasar-image",
    ];

    illustrationClasses.forEach((selector) => {
      const img = wrapper.find(selector);
      expect(img.exists()).toBe(true);
      expect(img.attributes("loading")).toBe("lazy");
    });
  });
});
