import { mount } from "@vue/test-utils";
import MeteorShowers from "@/components/MeteorShowers.vue";
import { METEOR_CONFIG } from "@/constants";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("MeteorShowers", () => {
  let mockContext;
  let rafCallbacks;
  let matchMediaMatches;
  let matchMediaListeners;
  let wrappers;

  const mountComponent = () => {
    const wrapper = mount(MeteorShowers);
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

    vi.stubGlobal("matchMedia", (query) => ({
      matches: matchMediaMatches,
      media: query,
      addEventListener: vi.fn((event, handler) => {
        if (event === "change") matchMediaListeners.push(handler);
      }),
      removeEventListener: vi.fn(),
    }));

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
    for (const wrapper of wrappers) {
      wrapper.unmount();
    }
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("renders a canvas element and does not start requestAnimationFrame while idle", () => {
    const wrapper = mountComponent();
    expect(wrapper.find("canvas#meteor-canvas").exists()).toBe(true);
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    expect(mockContext.clearRect).not.toHaveBeenCalled();
  });

  it("draws active meteors, continues rAF while visible, and stops when meteors clear", () => {
    const wrapper = mountComponent();
    wrapper.vm.meteors = [
      {
        x: 200,
        y: 100,
        dx: 6,
        dy: 6,
        length: 100,
        lineWidth: 2,
        opacity: 0.8,
      },
    ];

    wrapper.vm.startAnimationIfNeeded();
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);

    // Frame 1: meteor stays active and schedules next frame.
    const frame1 = rafCallbacks.shift();
    frame1(16);
    expect(mockContext.stroke).toHaveBeenCalledTimes(1);
    expect(wrapper.vm.meteors.length).toBe(1);
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2);

    // Frame 2: move meteor off-screen so drawMeteors removes it and stops requesting frames.
    wrapper.vm.meteors[0].y = window.innerHeight + METEOR_CONFIG.OFFSCREEN_MARGIN + 50;
    const frame2 = rafCallbacks.shift();
    frame2(32);

    expect(wrapper.vm.meteors.length).toBe(0);
    expect(wrapper.vm.animationFrameId).toBeNull();
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
  });

  it("spawns meteors across top sub-zones, left, and right edges moving downward", () => {
    const wrapper = mountComponent();
    const randomSpy = vi.spyOn(Math, "random");

    // Top-left zone (edgeRoll = 0.1, startX = 0.1 * width)
    randomSpy.mockReturnValue(0.1);
    const topLeft = wrapper.vm.pickShowerTrajectory();
    expect(topLeft.edge).toBe("top");
    expect(Math.cos(topLeft.angle)).toBeGreaterThan(0);
    expect(Math.sin(topLeft.angle)).toBeGreaterThan(0);

    // Top-middle zone (both < 0.5 and >= 0.5 direction rolls)
    randomSpy.mockReturnValueOnce(0.2).mockReturnValueOnce(0.5).mockReturnValue(0.1);
    const topMiddleLeftAngle = wrapper.vm.pickShowerTrajectory();
    expect(topMiddleLeftAngle.edge).toBe("top");
    expect(Math.cos(topMiddleLeftAngle.angle)).toBeGreaterThan(0);
    expect(Math.sin(topMiddleLeftAngle.angle)).toBeGreaterThan(0);

    randomSpy.mockReturnValue(0.5);
    const topMiddle = wrapper.vm.pickShowerTrajectory();
    expect(topMiddle.edge).toBe("top");
    expect(Math.sin(topMiddle.angle)).toBeGreaterThan(0);

    // Top-right zone (edgeRoll = 0.2, startX = 0.85 * width)
    randomSpy.mockReturnValueOnce(0.2).mockReturnValueOnce(0.85).mockReturnValue(0.5);
    const topRight = wrapper.vm.pickShowerTrajectory();
    expect(topRight.edge).toBe("top");
    expect(Math.cos(topRight.angle)).toBeLessThan(0);
    expect(Math.sin(topRight.angle)).toBeGreaterThan(0);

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

  it("spawns bursts sharing a trajectory for both top and side edges", () => {
    const wrapper = mountComponent();
    const randomSpy = vi.spyOn(Math, "random");

    // Trigger burst from top edge
    randomSpy.mockReturnValue(0.05);
    wrapper.vm.triggerMeteorEvent();
    vi.advanceTimersByTime(METEOR_CONFIG.BURST_MAX_DELAY_MS + 10);
    expect(wrapper.vm.meteors.length).toBeGreaterThanOrEqual(METEOR_CONFIG.BURST_MIN_COUNT);

    // Spawn side-edge burst meteor directly
    wrapper.vm.meteors = [];
    wrapper.vm.spawnMeteor({ edge: "left", startX: -10, startY: 120, angle: 0.6 });
    expect(wrapper.vm.meteors.length).toBe(1);
  });

  it("does not cancel burst meteors when scheduling the next meteor cycle", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.05);
    const wrapper = mountComponent();

    // Advance through initial delay (spawns 1 initial meteor) and then the first scheduled pause (burst).
    vi.advanceTimersByTime(METEOR_CONFIG.INITIAL_DELAY_MAX_MS + 10);
    wrapper.vm.meteors = [];

    vi.advanceTimersByTime(METEOR_CONFIG.MAX_PAUSE_MS + METEOR_CONFIG.BURST_MAX_DELAY_MS + 10);
    expect(wrapper.vm.meteors.length).toBeGreaterThanOrEqual(METEOR_CONFIG.BURST_MIN_COUNT);
    expect(wrapper.vm.burstTimeoutIds).toEqual([]);
  });

  it("schedules initial meteor and updates canvas dimensions on resize", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    const wrapper = mountComponent();

    vi.advanceTimersByTime(METEOR_CONFIG.INITIAL_DELAY_MAX_MS + 10);
    expect(wrapper.vm.meteors.length).toBeGreaterThan(0);

    vi.stubGlobal("innerWidth", 1600);
    vi.stubGlobal("innerHeight", 900);
    vi.stubGlobal("devicePixelRatio", 2);
    window.dispatchEvent(new Event("resize"));
    expect(wrapper.vm.width).toBe(1600);
    expect(wrapper.vm.height).toBe(900);
    expect(mockContext.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
  });

  it("pauses spawning and clears meteors when document is hidden or prefers-reduced-motion changes", () => {
    const wrapper = mountComponent();
    wrapper.vm.meteors = [{ x: 10, y: 10, dx: 1, dy: 1, length: 10, lineWidth: 1, opacity: 1 }];

    const hiddenSpy = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(wrapper.vm.meteors.length).toBe(0);

    // Calling drawMeteors while hidden stops animation safely.
    wrapper.vm.drawMeteors(16);
    expect(wrapper.vm.animationFrameId).toBeNull();

    vi.advanceTimersByTime(METEOR_CONFIG.MAX_PAUSE_MS + 1000);
    expect(wrapper.vm.meteors.length).toBe(0);

    // Resume visibility, then toggle reduced motion on and back off.
    hiddenSpy.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));

    for (const listener of matchMediaListeners) {
      listener({ matches: true });
    }
    expect(wrapper.vm.prefersReducedMotion).toBe(true);
    vi.advanceTimersByTime(METEOR_CONFIG.MAX_PAUSE_MS + 1000);
    expect(wrapper.vm.meteors.length).toBe(0);

    for (const listener of matchMediaListeners) {
      listener({ matches: false });
    }
    expect(wrapper.vm.prefersReducedMotion).toBe(false);

    vi.advanceTimersByTime(METEOR_CONFIG.MAX_PAUSE_MS + METEOR_CONFIG.BURST_MAX_DELAY_MS + 100);
    expect(wrapper.vm.meteors.length).toBeGreaterThan(0);

    hiddenSpy.mockRestore();
  });

  it("cancels pending burst timeouts on pause and handles skipped initial spawns and cross-guards", () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.8);
    const wrapper = mountComponent();

    // Initial roll >= INITIAL_SPAWN_CHANCE skips initial meteor and moves on to scheduleNextMeteor.
    vi.advanceTimersByTime(METEOR_CONFIG.INITIAL_DELAY_MAX_MS + 10);
    expect(wrapper.vm.meteors.length).toBe(0);

    // Queue a burst, then pause before burst timers fire so clearScheduledMeteors cancels them.
    randomSpy.mockReturnValue(0.05);
    wrapper.vm.triggerMeteorEvent();
    expect(wrapper.vm.burstTimeoutIds.length).toBeGreaterThan(0);

    const hiddenSpy = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(wrapper.vm.burstTimeoutIds).toEqual([]);
    vi.advanceTimersByTime(METEOR_CONFIG.BURST_MAX_DELAY_MS + 10);
    expect(wrapper.vm.meteors.length).toBe(0);

    // Disabling reduced motion while still hidden does not schedule meteors.
    for (const listener of matchMediaListeners) {
      listener({ matches: true });
      listener({ matches: false });
    }
    expect(wrapper.vm.meteorTimeoutId).toBeNull();

    // Becoming visible while reduced motion is enabled does not schedule meteors.
    for (const listener of matchMediaListeners) {
      listener({ matches: true });
    }
    hiddenSpy.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(wrapper.vm.meteorTimeoutId).toBeNull();

    // Direct calls while paused return early without scheduling or spawning.
    wrapper.vm.spawnMeteor();
    wrapper.vm.triggerMeteorEvent();
    wrapper.vm.scheduleInitialMeteor();
    wrapper.vm.scheduleNextMeteor();
    wrapper.vm.drawMeteors(16);
    expect(wrapper.vm.meteors.length).toBe(0);

    hiddenSpy.mockRestore();
  });

  it("handles missing matchMedia, missing 2d context, undefined devicePixelRatio, and hidden timer callbacks", () => {
    vi.stubGlobal("matchMedia", undefined);
    vi.stubGlobal("devicePixelRatio", undefined);
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null);

    const wrapper = mountComponent();
    expect(wrapper.vm.devicePixelRatio).toBe(1);

    wrapper.vm.clearCanvas();
    wrapper.vm.drawMeteors(16);
    expect(wrapper.vm.animationFrameId).toBeNull();

    // If document becomes hidden before scheduled callbacks fire, callbacks bail out safely.
    const hiddenSpy = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    vi.advanceTimersByTime(METEOR_CONFIG.INITIAL_DELAY_MAX_MS + 10);
    wrapper.vm.meteors = [];

    hiddenSpy.mockReturnValue(false);
    wrapper.vm.scheduleNextMeteor();
    hiddenSpy.mockReturnValue(true);
    vi.advanceTimersByTime(METEOR_CONFIG.MAX_PAUSE_MS + 10);
    expect(wrapper.vm.meteors.length).toBe(0);

    hiddenSpy.mockRestore();
  });
});
