<template>
  <canvas id="star-bg" :class="{ dimmed }"></canvas>
</template>

<script>
import { STAR_CONFIG, STAR_SPIKE_CONFIG, STAR_TIERS } from "@/constants";

export default {
  name: "StarBackground",
  props: {
    dimmed: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      stars: [],
      width: window.innerWidth,
      height: window.innerHeight,
      devicePixelRatio: 1,
      context: null,
      animationFrameId: null,
      fpsValue: STAR_CONFIG.ANIMATION_FPS,
      fpsIntervalMilliseconds: null,
      lastFrameTime: null,
      prefersReducedMotion: false,
      reducedMotionQuery: null,
    };
  },
  mounted() {
    this.setupReducedMotionListener();
    this.setupCanvas();
    this.initStars();
    this.startOrDrawStatic();
    window.addEventListener("resize", this.handleResize);
    document.addEventListener("visibilitychange", this.handleVisibilityChange);
  },
  beforeUnmount() {
    window.removeEventListener("resize", this.handleResize);
    document.removeEventListener("visibilitychange", this.handleVisibilityChange);
    if (this.reducedMotionQuery) {
      this.reducedMotionQuery.removeEventListener("change", this.handleReducedMotionChange);
    }
    this.stopAnimation();
  },
  methods: {
    setupReducedMotionListener() {
      if (typeof window.matchMedia !== "function") return;
      this.reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.prefersReducedMotion = this.reducedMotionQuery.matches;
      this.reducedMotionQuery.addEventListener("change", this.handleReducedMotionChange);
    },
    handleReducedMotionChange(event) {
      this.prefersReducedMotion = event.matches;
      this.stopAnimation();
      this.startOrDrawStatic();
    },
    handleVisibilityChange() {
      if (document.hidden) {
        this.stopAnimation();
      } else {
        this.startOrDrawStatic();
      }
    },
    startOrDrawStatic() {
      if (this.prefersReducedMotion || document.hidden) {
        this.drawStars(false);
        return;
      }
      this.startAnimation();
    },
    startAnimation() {
      this.stopAnimation();
      this.fpsIntervalMilliseconds = 1000 / this.fpsValue;
      this.lastFrameTime = Date.now();
      this.animateStars();
    },
    stopAnimation() {
      if (this.animationFrameId !== null) {
        cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = null;
      }
    },
    computeStarCount() {
      const areaCount = Math.round((this.width * this.height) / STAR_CONFIG.AREA_PER_STAR);
      return Math.min(STAR_CONFIG.MAX_NUMBER, Math.max(STAR_CONFIG.MIN_NUMBER, areaCount));
    },
    pickStarTier() {
      const roll = Math.random();
      if (roll < STAR_TIERS.DWARF.weight) return STAR_TIERS.DWARF;
      if (roll < STAR_TIERS.DWARF.weight + STAR_TIERS.MAIN_SEQUENCE.weight) return STAR_TIERS.MAIN_SEQUENCE;
      return STAR_TIERS.GIANT;
    },
    initStars() {
      const starCount = this.computeStarCount();
      this.stars = [];
      for (let i = 0; i < starCount; i++) {
        const tier = this.pickStarTier();
        const radius = Math.random() * tier.radiusRange + tier.radiusMin;
        const baseAlpha = Math.random() * tier.alphaRange + tier.alphaMin;
        const hasSpikes = Math.random() < tier.spikeChance;
        const twinkles = Math.random() < STAR_CONFIG.TWINKLE_CHANCE;

        this.stars.push({
          positionX: Math.random() * this.width,
          positionY: Math.random() * this.height,
          radius,
          baseAlpha,
          alpha: baseAlpha,
          stepSizeX: (Math.random() - 0.5) * STAR_CONFIG.STEP_SIZE_RANGE,
          stepSizeY: (Math.random() - 0.5) * STAR_CONFIG.STEP_SIZE_RANGE,
          color: tier.colors[Math.floor(Math.random() * tier.colors.length)],
          haloScale: tier.haloScale,
          haloAlpha: tier.haloAlpha,
          hasSpikes,
          spikeLength: hasSpikes
            ? radius * STAR_SPIKE_CONFIG.LENGTH_MULTIPLIER + Math.random() * STAR_SPIKE_CONFIG.LENGTH_RANDOM
            : 0,
          twinkles,
          twinklePhase: Math.random() * Math.PI * 2,
          twinkleSpeed: Math.random() * STAR_CONFIG.TWINKLE_SPEED_RANGE + STAR_CONFIG.TWINKLE_SPEED_MIN,
        });
      }
    },
    animateStars() {
      if (document.hidden || this.prefersReducedMotion) {
        this.animationFrameId = null;
        return;
      }
      this.animationFrameId = requestAnimationFrame(this.animateStars);

      const currentFrameTime = Date.now();
      const elapsedTimeBetweenFrames = currentFrameTime - this.lastFrameTime;

      if (elapsedTimeBetweenFrames > this.fpsIntervalMilliseconds) {
        const elapsedTimeRemainder = elapsedTimeBetweenFrames % this.fpsIntervalMilliseconds;
        this.lastFrameTime = currentFrameTime - elapsedTimeRemainder;
        this.drawStars(true);
      }
    },
    drawStars(shouldAdvance = true) {
      if (!this.context) return;
      this.context.clearRect(0, 0, this.width, this.height);

      for (const star of this.stars) {
        if (shouldAdvance) {
          this.updateStarState(star);
        }

        if (star.haloScale > 0) {
          this.drawStarHalo(star);
        }
        if (star.hasSpikes) {
          this.drawDiffractionSpikes(star);
        }
        this.drawStarCore(star);
      }
    },
    updateStarState(star) {
      if (star.twinkles) {
        star.twinklePhase += star.twinkleSpeed;
        const modulation = 1 + Math.sin(star.twinklePhase) * STAR_CONFIG.TWINKLE_AMPLITUDE;
        star.alpha = Math.min(1, Math.max(0.05, star.baseAlpha * modulation));
      }

      star.positionX += star.stepSizeX;
      star.positionY += star.stepSizeY;
      this.handleStarOutOfBounds(star);
    },
    drawStarHalo(star) {
      const haloRadius = star.radius * star.haloScale;
      const gradient = this.context.createRadialGradient(
        star.positionX,
        star.positionY,
        0,
        star.positionX,
        star.positionY,
        haloRadius
      );
      gradient.addColorStop(0, star.color);
      gradient.addColorStop(1, "rgba(0, 0, 0, 0)");

      this.context.save();
      this.context.globalAlpha = star.alpha * star.haloAlpha;
      this.context.fillStyle = gradient;
      this.context.beginPath();
      this.context.arc(star.positionX, star.positionY, haloRadius, 0, 2 * Math.PI);
      this.context.fill();
      this.context.restore();
    },
    drawDiffractionSpikes(star) {
      const spikeWidth = Math.max(STAR_SPIKE_CONFIG.WIDTH_MIN, star.radius * STAR_SPIKE_CONFIG.WIDTH_MULTIPLIER);
      for (let i = 0; i < STAR_SPIKE_CONFIG.NUMBER; i++) {
        const angle = (i * Math.PI) / (STAR_SPIKE_CONFIG.NUMBER / 2);
        this.context.save();
        this.context.translate(star.positionX, star.positionY);
        this.context.rotate(angle);

        const gradient = this.context.createLinearGradient(0, 0, 0, -star.spikeLength);
        gradient.addColorStop(0, star.color);
        gradient.addColorStop(1, "rgba(0, 0, 0, 0)");

        this.context.beginPath();
        this.context.moveTo(0, 0);
        this.context.lineTo(0, -star.spikeLength);
        this.context.strokeStyle = gradient;
        this.context.lineWidth = spikeWidth;
        this.context.lineCap = "round";
        this.context.globalAlpha = star.alpha * STAR_SPIKE_CONFIG.ALPHA_MULTIPLIER;
        this.context.stroke();
        this.context.restore();
      }
    },
    drawStarCore(star) {
      this.context.save();
      this.context.beginPath();
      this.context.arc(star.positionX, star.positionY, star.radius, 0, 2 * Math.PI);
      this.context.fillStyle = star.color;
      this.context.globalAlpha = star.alpha;
      this.context.fill();
      this.context.restore();
    },
    handleStarOutOfBounds(star) {
      if (star.positionX < 0) star.positionX = this.width;
      if (star.positionX > this.width) star.positionX = 0;
      if (star.positionY < 0) star.positionY = this.height;
      if (star.positionY > this.height) star.positionY = 0;
    },
    handleResize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.updateCanvasDimensions();
      this.initStars();
      if (this.prefersReducedMotion || document.hidden) {
        this.drawStars(false);
      }
    },
    updateCanvasDimensions() {
      const canvas = this.$el;
      this.devicePixelRatio = Math.min(window.devicePixelRatio || 1, STAR_CONFIG.MAX_DEVICE_PIXEL_RATIO);
      canvas.width = Math.round(this.width * this.devicePixelRatio);
      canvas.height = Math.round(this.height * this.devicePixelRatio);
      if (this.context) {
        this.context.setTransform(this.devicePixelRatio, 0, 0, this.devicePixelRatio, 0, 0);
      }
    },
    setupCanvas() {
      const canvas = this.$el;
      this.context = canvas.getContext("2d");
      this.updateCanvasDimensions();
    },
  },
};
</script>

<style scoped>
#star-bg {
  position: fixed;
  top: 0;
  left: 0;
  z-index: -2;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  transition: opacity 0.3s ease;
}

#star-bg.dimmed {
  opacity: 0.35;
}
</style>
