import { mount } from "@vue/test-utils";
import MeteorShowers from "@/components/MeteorShowers.vue";
import { METEOR_CONFIG } from "@/constants";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("MeteorShowers", () => {
  let mockContext;
  let rafCallbacks;

  beforeEach(() => {
    rafCallbacks = [];
    mockContext = {
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      setTransform: vi.fn(),
      createLinearGradient: vi.fn(() => ({
        addColorStop: vi.fn(),
      })),
      save: vi.fn(),
      restore: vi.fn(),
    };
    HTMLCanvasElement.prototype.getContext = vi.fn(() => mockContext);

    vi.useFakeTimers();
    let rafId = 1;
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn((cb) => {
        rafCallbacks.push(cb);
        return rafId++;
      })
    );
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("renders a canvas element and does not start requestAnimationFrame while idle", () => {
    const wrapper = mount(MeteorShowers);
    expect(wrapper.find("canvas#meteor-canvas").exists()).toBe(true);
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    expect(mockContext.clearRect).not.toHaveBeenCalled();
  });

  it("starts requestAnimationFrame on spawn and stops it when meteors clear", () => {
    const wrapper = mount(MeteorShowers);
    wrapper.vm.spawnMeteor();

    expect(wrapper.vm.meteors.length).toBe(1);
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);

    // Force meteor off-screen so drawMeteors removes it and stops requesting frames.
    wrapper.vm.meteors[0].y = window.innerHeight + METEOR_CONFIG.OFFSCREEN_MARGIN + 50;
    const frameCallback = rafCallbacks.shift();
    frameCallback(16);

    expect(wrapper.vm.meteors.length).toBe(0);
    expect(wrapper.vm.animationFrameId).toBeNull();
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
  });

  it("spawns meteors from top, left, and right edges moving downward", () => {
    const wrapper = mount(MeteorShowers);
    const randomSpy = vi.spyOn(Math, "random");

    // Top edge (edgeRoll = 0.2)
    randomSpy.mockReturnValue(0.2);
    const topTrajectory = wrapper.vm.pickShowerTrajectory();
    expect(topTrajectory.edge).toBe("top");
    expect(Math.sin(topTrajectory.angle)).toBeGreaterThan(0);

    // Left edge (edgeRoll = 0.7)
    randomSpy.mockReturnValue(0.7);
    const leftTrajectory = wrapper.vm.pickShowerTrajectory();
    expect(leftTrajectory.edge).toBe("left");
    expect(Math.cos(leftTrajectory.angle)).toBeGreaterThan(0);
    expect(Math.sin(leftTrajectory.angle)).toBeGreaterThan(0);

    // Right edge (edgeRoll = 0.9)
    randomSpy.mockReturnValue(0.9);
    const rightTrajectory = wrapper.vm.pickShowerTrajectory();
    expect(rightTrajectory.edge).toBe("right");
    expect(Math.cos(rightTrajectory.angle)).toBeLessThan(0);
    expect(Math.sin(rightTrajectory.angle)).toBeGreaterThan(0);
  });

  it("pauses spawning and clears meteors when document is hidden", async () => {
    const wrapper = mount(MeteorShowers);
    wrapper.vm.meteors = [{ x: 10, y: 10, dx: 1, dy: 1, length: 10, lineWidth: 1, opacity: 1 }];

    const hiddenSpy = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(wrapper.vm.meteors.length).toBe(0);

    vi.advanceTimersByTime(METEOR_CONFIG.MAX_PAUSE_MS + 1000);
    expect(wrapper.vm.meteors.length).toBe(0);

    hiddenSpy.mockRestore();
  });

  it("resumes spawning when document is visible", async () => {
    const wrapper = mount(MeteorShowers);

    const hiddenSpy = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));

    hiddenSpy.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));

    // Guarantee a single meteor event (not a delayed burst) or let burst settle too.
    vi.advanceTimersByTime(METEOR_CONFIG.MAX_PAUSE_MS + METEOR_CONFIG.BURST_MAX_DELAY_MS + 100);
    expect(wrapper.vm.meteors.length).toBeGreaterThan(0);

    hiddenSpy.mockRestore();
  });
});
