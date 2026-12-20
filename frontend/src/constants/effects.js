// Starfield effect
export const STAR_TIERS = {
  DWARF: {
    weight: 0.78,
    radiusMin: 0.35,
    radiusRange: 0.45,
    alphaMin: 0.14,
    alphaRange: 0.2,
    haloScale: 0,
    haloAlpha: 0,
    spikeChance: 0,
    colors: [
      "#ffb894", // M/K warm dwarf
      "#ffd2a6", // K orange-white dwarf
      "#fff3e0", // G solar tint
      "#f8f7ff", // F yellow-white
      "#cad8ff", // Faint cool star
    ],
  },
  MAIN_SEQUENCE: {
    weight: 0.18,
    radiusMin: 0.75,
    radiusRange: 0.4,
    alphaMin: 0.28,
    alphaRange: 0.22,
    haloScale: 2.2,
    haloAlpha: 0.14,
    spikeChance: 0,
    colors: [
      "#ffffff", // Pure white
      "#ffe9c4", // Pale yellow
      "#cad8ff", // Blue-white
      "#f7f0c6", // Soft cream
    ],
  },
  GIANT: {
    weight: 0.04,
    radiusMin: 1.25,
    radiusRange: 0.5,
    alphaMin: 0.46,
    alphaRange: 0.22,
    haloScale: 4.5,
    haloAlpha: 0.26,
    spikeChance: 0.3,
    colors: [
      "#b5d0ff", // Blue supergiant (Rigel-like)
      "#ffffff", // Bright A-type (Sirius-like)
      "#ffe4b5", // Yellow giant (Capella-like)
      "#ffb370", // Red supergiant (Betelgeuse-like)
    ],
  },
};

export const STAR_CONFIG = {
  AREA_PER_STAR: 11000,
  MIN_NUMBER: 60,
  MAX_NUMBER: 220,
  MAX_DEVICE_PIXEL_RATIO: 2,
  STEP_SIZE_RANGE: 0.06,
  TWINKLE_CHANCE: 0.35,
  TWINKLE_AMPLITUDE: 0.22,
  TWINKLE_SPEED_MIN: 0.008,
  TWINKLE_SPEED_RANGE: 0.015,
  ANIMATION_FPS: 30,
  DIMMED_OPACITY: 0.35,
};

export const STAR_SPIKE_CONFIG = {
  NUMBER: 6,
  LENGTH_MULTIPLIER: 3.4,
  LENGTH_RANDOM: 2.2,
  WIDTH_MIN: 0.45,
  WIDTH_MULTIPLIER: 0.45,
  ALPHA_MULTIPLIER: 0.55,
};

export const METEOR_CONFIG = {
  MAX_DEVICE_PIXEL_RATIO: 2,
  INITIAL_DELAY_MIN_MS: 6000,
  INITIAL_DELAY_MAX_MS: 16000,
  INITIAL_SPAWN_CHANCE: 0.5,
  MIN_PAUSE_MS: 90000, // 1.5 minutes
  MAX_PAUSE_MS: 240000, // 4 minutes
  BURST_CHANCE: 0.12,
  BURST_MIN_COUNT: 2,
  BURST_MAX_COUNT: 3,
  BURST_MAX_DELAY_MS: 900,
  SPEED_MIN: 6,
  SPEED_RANGE: 7,
  LENGTH_MIN: 70,
  LENGTH_RANGE: 150,
  LINE_WIDTH_MIN: 1,
  LINE_WIDTH_RANGE: 2,
  OPACITY_MIN: 0.4,
  OPACITY_RANGE: 0.6,
  TAIL_SCALE: 20,
  FADING_FACTOR: 0.01,
  OFFSCREEN_MARGIN: 150,
  SIDE_SPAWN_MAX_HEIGHT_RATIO: 0.45,
};

// Custom cursor
export const CUSTOM_CURSOR_CLASS_NAME = "custom-cursor";
