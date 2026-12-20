import { mount } from "@vue/test-utils";
import StarBackground from "@/components/StarBackground.vue";
import { STAR_CONFIG, STAR_TIERS } from "@/constants";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("StarBackground", () => {
  let mockContext;
  let matchMediaMatches;
  let matchMediaListeners;
  let rafCallbacks;
  let wrappers;

  const mountComponent = () => {
    const wrapper = mount(StarBackground);
    wrappers.push(wrapper);
    return wrapper;
  };

  beforeEach(() => {
    wrappers = [];
    rafCallbacks = [];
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

    let nextId = 1;
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn((cb) => {
        rafCallbacks.push(cb);
        return nextId++;
      })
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

  it("picks all three stellar tiers depending on random roll", () => {
    const wrapper = mountComponent();
    const randomSpy = vi.spyOn(Math, "random");

    randomSpy.mockReturnValue(0.1);
    expect(wrapper.vm.pickStarTier()).toBe(STAR_TIERS.DWARF);

    randomSpy.mockReturnValue(STAR_TIERS.DWARF.weight + 0.05);
    expect(wrapper.vm.pickStarTier()).toBe(STAR_TIERS.MAIN_SEQUENCE);

    randomSpy.mockReturnValue(0.99);
    expect(wrapper.vm.pickStarTier()).toBe(STAR_TIERS.GIANT);
  });

  it("draws halos, diffraction spikes, twinkle, and wraps out-of-bounds stars on animation frames", () => {
    vi.stubGlobal("innerWidth", 800);
    vi.stubGlobal("innerHeight", 600);
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(1000);
    const wrapper = mountComponent();

    wrapper.vm.stars = [
      {
        positionX: -1,
        positionY: 601,
        radius: 1.6,
        baseAlpha: 0.6,
        alpha: 0.6,
        stepSizeX: -0.05,
        stepSizeY: 0.05,
        color: "#b5d0ff",
        haloScale: 4.5,
        haloAlpha: 0.26,
        hasSpikes: true,
        spikeLength: 6,
        twinkles: true,
        twinklePhase: 0.5,
        twinkleSpeed: 0.02,
      },
      {
        positionX: 801,
        positionY: -1,
        radius: 0.5,
        baseAlpha: 0.2,
        alpha: 0.2,
        stepSizeX: 0.05,
        stepSizeY: -0.05,
        color: "#ffb894",
        haloScale: 0,
        haloAlpha: 0,
        hasSpikes: false,
        spikeLength: 0,
        twinkles: false,
        twinklePhase: 0,
        twinkleSpeed: 0,
      },
    ];

    // Advance time past the 30fps interval and trigger the queued animation frame.
    nowSpy.mockReturnValue(1050);
    const cb = rafCallbacks.shift();
    cb();

    expect(mockContext.createRadialGradient).toHaveBeenCalledTimes(1);
    expect(mockContext.createLinearGradient).toHaveBeenCalled();
    expect(mockContext.clearRect).toHaveBeenCalled();
    expect(wrapper.vm.stars[0].positionX).toBe(800);
    expect(wrapper.vm.stars[0].positionY).toBe(0);
    expect(wrapper.vm.stars[1].positionX).toBe(0);
    expect(wrapper.vm.stars[1].positionY).toBe(600);
  });

  it("draws statically without starting requestAnimationFrame when prefers-reduced-motion is enabled", () => {
    matchMediaMatches = true;

    const wrapper = mountComponent();
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    expect(mockContext.clearRect).toHaveBeenCalledTimes(1);
    expect(wrapper.vm.stars.length).toBeGreaterThan(0);

    // Resize updates dimensions and redraws statically under reduced motion.
    vi.stubGlobal("innerWidth", 1280);
    vi.stubGlobal("innerHeight", 720);
    window.dispatchEvent(new Event("resize"));
    expect(wrapper.vm.width).toBe(1280);
    expect(mockContext.clearRect).toHaveBeenCalledTimes(2);
  });

  it("stops and resumes animation on visibilitychange and prefers-reduced-motion change", () => {
    const wrapper = mountComponent();
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);

    const hiddenSpy = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(cancelAnimationFrame).toHaveBeenCalled();
    expect(wrapper.vm.animationFrameId).toBeNull();

    // Calling animateStars while hidden clears animationFrameId without scheduling.
    wrapper.vm.animateStars();
    expect(wrapper.vm.animationFrameId).toBeNull();

    hiddenSpy.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2);

    // Toggle reduced motion on via media query event.
    for (const listener of matchMediaListeners) {
      listener({ matches: true });
    }
    expect(wrapper.vm.animationFrameId).toBeNull();

    hiddenSpy.mockRestore();
  });

  it("handles resize in animated and hidden states, missing matchMedia, and null 2d context", () => {
    const animatedWrapper = mountComponent();
    vi.stubGlobal("innerWidth", 1024);
    vi.stubGlobal("innerHeight", 768);
    window.dispatchEvent(new Event("resize"));
    expect(mockContext.clearRect).not.toHaveBeenCalled();

    const hiddenSpy = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    window.dispatchEvent(new Event("resize"));
    expect(mockContext.clearRect).toHaveBeenCalledTimes(1);
    hiddenSpy.mockRestore();

    vi.stubGlobal("matchMedia", undefined);
    vi.stubGlobal("devicePixelRatio", undefined);
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null);

    const noContextWrapper = mountComponent();
    expect(noContextWrapper.vm.devicePixelRatio).toBe(1);
    noContextWrapper.vm.drawStars();
    window.dispatchEvent(new Event("resize"));
    expect(noContextWrapper.vm.context).toBeNull();
  });
});
