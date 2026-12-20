import { mount } from "@vue/test-utils";
import StarBackground from "@/components/StarBackground.vue";
import { STAR_CONFIG } from "@/constants";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("StarBackground", () => {
  let mockContext;
  let matchMediaMatches;
  let matchMediaListeners;
  let wrappers;

  const mountComponent = () => {
    const wrapper = mount(StarBackground);
    wrappers.push(wrapper);
    return wrapper;
  };

  beforeEach(() => {
    wrappers = [];
    matchMediaMatches = false;
    matchMediaListeners = [];

    mockContext = {
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      setTransform: vi.fn(),
      createRadialGradient: vi.fn(() => ({
        addColorStop: vi.fn(),
      })),
      createLinearGradient: vi.fn(() => ({
        addColorStop: vi.fn(),
      })),
    };
    HTMLCanvasElement.prototype.getContext = vi.fn(() => mockContext);

    vi.stubGlobal("matchMedia", (query) => ({
      matches: matchMediaMatches,
      media: query,
      addEventListener: vi.fn((event, handler) => {
        if (event === "change") matchMediaListeners.push(handler);
      }),
      removeEventListener: vi.fn(),
    }));

    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn(() => 1)
    );
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
  });

  afterEach(() => {
    for (const wrapper of wrappers) {
      wrapper.unmount();
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders a canvas scaled by capped devicePixelRatio", () => {
    vi.stubGlobal("devicePixelRatio", 3);
    vi.stubGlobal("innerWidth", 1000);
    vi.stubGlobal("innerHeight", 800);

    const wrapper = mountComponent();
    const canvas = wrapper.find("canvas#star-bg").element;

    expect(wrapper.vm.devicePixelRatio).toBe(STAR_CONFIG.MAX_DEVICE_PIXEL_RATIO);
    expect(canvas.width).toBe(1000 * STAR_CONFIG.MAX_DEVICE_PIXEL_RATIO);
    expect(canvas.height).toBe(800 * STAR_CONFIG.MAX_DEVICE_PIXEL_RATIO);
    expect(mockContext.setTransform).toHaveBeenCalledWith(
      STAR_CONFIG.MAX_DEVICE_PIXEL_RATIO,
      0,
      0,
      STAR_CONFIG.MAX_DEVICE_PIXEL_RATIO,
      0,
      0
    );
  });

  it("clamps star count between MIN_NUMBER and MAX_NUMBER based on viewport area", () => {
    vi.stubGlobal("innerWidth", 320);
    vi.stubGlobal("innerHeight", 480);
    const smallWrapper = mountComponent();
    expect(smallWrapper.vm.stars.length).toBe(STAR_CONFIG.MIN_NUMBER);

    vi.stubGlobal("innerWidth", 3840);
    vi.stubGlobal("innerHeight", 2160);
    const largeWrapper = mountComponent();
    expect(largeWrapper.vm.stars.length).toBe(STAR_CONFIG.MAX_NUMBER);
  });

  it("draws statically without starting requestAnimationFrame when prefers-reduced-motion is enabled", () => {
    matchMediaMatches = true;

    const wrapper = mountComponent();
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    expect(mockContext.clearRect).toHaveBeenCalledTimes(1);
    expect(wrapper.vm.stars.length).toBeGreaterThan(0);
  });

  it("stops and resumes animation on visibilitychange and prefers-reduced-motion change", () => {
    const wrapper = mountComponent();
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);

    const hiddenSpy = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(cancelAnimationFrame).toHaveBeenCalled();
    expect(wrapper.vm.animationFrameId).toBeNull();

    hiddenSpy.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2);

    // Toggle reduced motion on via media query event
    for (const listener of matchMediaListeners) {
      listener({ matches: true });
    }
    expect(wrapper.vm.animationFrameId).toBeNull();

    hiddenSpy.mockRestore();
  });
});
