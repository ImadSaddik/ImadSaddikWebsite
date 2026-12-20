<template>
  <canvas id="meteor-canvas"></canvas>
</template>

<script>
import { toRaw } from "vue";
import { METEOR_CONFIG } from "@/constants";

export default {
  name: "MeteorShowers",
  data() {
    return {
      context: null,
      width: window.innerWidth,
      height: window.innerHeight,
      devicePixelRatio: 1,
      meteors: [],
      animationFrameId: null,
      lastFrameTime: null,
      meteorTimeoutId: null,
      burstTimeoutIds: [],
      prefersReducedMotion: false,
      reducedMotionQuery: null,
    };
  },
  mounted() {
    this.setupReducedMotionListener();
    this.setupCanvas();
    this.scheduleInitialMeteor();
    window.addEventListener("resize", this.handleResize);
    document.addEventListener("visibilitychange", this.handleVisibilityChange);
  },
  beforeUnmount() {
    window.removeEventListener("resize", this.handleResize);
    document.removeEventListener("visibilitychange", this.handleVisibilityChange);
    if (this.reducedMotionQuery) {
      this.reducedMotionQuery.removeEventListener("change", this.handleReducedMotionChange);
    }
    this.clearScheduledMeteors();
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
      if (this.prefersReducedMotion) {
        this.pauseAndReset();
      } else if (!document.hidden) {
        this.scheduleNextMeteor();
      }
    },
    handleVisibilityChange() {
      if (document.hidden) {
        this.pauseAndReset();
      } else if (!this.prefersReducedMotion) {
        this.scheduleNextMeteor();
      }
    },
    pauseAndReset() {
      this.clearScheduledMeteors();
      this.meteors = [];
      this.stopAnimation();
      this.clearCanvas();
    },
    clearMeteorTimeout() {
      clearTimeout(this.meteorTimeoutId);
      this.meteorTimeoutId = null;
    },
    clearScheduledMeteors() {
      this.clearMeteorTimeout();
      for (const id of this.burstTimeoutIds) {
        clearTimeout(id);
      }
      this.burstTimeoutIds = [];
    },
    clearCanvas() {
      if (this.context) {
        this.context.clearRect(0, 0, this.width, this.height);
      }
    },
    randomBetween(min, max) {
      return Math.random() * (max - min) + min;
    },
    pickShowerTrajectory() {
      const edgeRoll = Math.random();

      if (edgeRoll < 0.6) {
        const startX = Math.random() * this.width;
        const startY = -10;

        let angle;
        if (startX < this.width * 0.3) {
          angle = this.randomBetween(0.35, 1.25); // Down-right
        } else if (startX > this.width * 0.7) {
          angle = this.randomBetween(Math.PI - 1.25, Math.PI - 0.35); // Down-left
        } else {
          angle =
            Math.random() < 0.5 ? this.randomBetween(0.35, 1.2) : this.randomBetween(Math.PI - 1.2, Math.PI - 0.35);
        }

        return { edge: "top", startX, startY, angle };
      }

      if (edgeRoll < 0.8) {
        return {
          edge: "left",
          startX: -10,
          startY: Math.random() * (this.height * METEOR_CONFIG.SIDE_SPAWN_MAX_HEIGHT_RATIO),
          angle: this.randomBetween(0.25, 1.05), // Down-right
        };
      }

      return {
        edge: "right",
        startX: this.width + 10,
        startY: Math.random() * (this.height * METEOR_CONFIG.SIDE_SPAWN_MAX_HEIGHT_RATIO),
        angle: this.randomBetween(Math.PI - 1.05, Math.PI - 0.25), // Down-left
      };
    },
    spawnMeteor(sharedTrajectory = null) {
      if (document.hidden || this.prefersReducedMotion) return;

      const base = sharedTrajectory || this.pickShowerTrajectory();
      let startX = base.startX;
      let startY = base.startY;
      let angle = base.angle;

      if (sharedTrajectory) {
        // Keep burst meteors roughly parallel from the same sky region with slight natural spread.
        const jitter = this.randomBetween(-90, 90);
        if (base.edge === "top") {
          startX = Math.max(0, Math.min(this.width, base.startX + jitter));
        } else {
          startY = Math.max(0, Math.min(this.height * METEOR_CONFIG.SIDE_SPAWN_MAX_HEIGHT_RATIO, base.startY + jitter));
        }
        angle = base.angle + this.randomBetween(-0.1, 0.1);
      }

      const speed = Math.random() * METEOR_CONFIG.SPEED_RANGE + METEOR_CONFIG.SPEED_MIN;
      const length = Math.random() * METEOR_CONFIG.LENGTH_RANGE + METEOR_CONFIG.LENGTH_MIN;
      const lineWidth = Math.random() * METEOR_CONFIG.LINE_WIDTH_RANGE + METEOR_CONFIG.LINE_WIDTH_MIN;
      const opacity = Math.random() * METEOR_CONFIG.OPACITY_RANGE + METEOR_CONFIG.OPACITY_MIN;

      this.meteors.push({
        x: startX,
        y: startY,
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed,
        length,
        lineWidth,
        opacity,
      });

      this.startAnimationIfNeeded();
    },
    startAnimationIfNeeded() {
      if (this.animationFrameId !== null || this.meteors.length === 0) return;
      this.lastFrameTime = null;
      this.animationFrameId = requestAnimationFrame(this.drawMeteors);
    },
    stopAnimation() {
      if (this.animationFrameId !== null) {
        cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = null;
      }
      this.lastFrameTime = null;
    },
    drawMeteors(timestamp) {
      if (!this.context || document.hidden || this.prefersReducedMotion) {
        this.stopAnimation();
        return;
      }

      // Normalize movement and fade to 60fps so 120Hz displays match 60Hz timing.
      const frameDeltaMs = this.lastFrameTime !== null ? timestamp - this.lastFrameTime : 1000 / 60;
      const dtScale = Math.min(Math.max(frameDeltaMs / (1000 / 60), 0.1), 3);
      this.lastFrameTime = timestamp;

      this.clearCanvas();
      const margin = METEOR_CONFIG.OFFSCREEN_MARGIN;

      for (let i = this.meteors.length - 1; i >= 0; i--) {
        const meteor = this.meteors[i];

        const headX = meteor.x;
        const headY = meteor.y;
        const tailX = meteor.x - meteor.dx * (meteor.length / METEOR_CONFIG.TAIL_SCALE);
        const tailY = meteor.y - meteor.dy * (meteor.length / METEOR_CONFIG.TAIL_SCALE);

        const gradient = this.context.createLinearGradient(headX, headY, tailX, tailY);
        gradient.addColorStop(0, "white");
        gradient.addColorStop(1, "rgba(255, 255, 255, 0)");

        this.context.save();
        this.context.globalAlpha = meteor.opacity;
        this.context.strokeStyle = gradient;
        this.context.lineWidth = meteor.lineWidth;
        this.context.lineCap = "round";
        this.context.beginPath();
        this.context.moveTo(headX, headY);
        this.context.lineTo(tailX, tailY);
        this.context.stroke();
        this.context.restore();

        meteor.x += meteor.dx * dtScale;
        meteor.y += meteor.dy * dtScale;
        meteor.opacity -= METEOR_CONFIG.FADING_FACTOR * dtScale;

        const isFadedOut = meteor.opacity <= 0;
        const isOffLeft = meteor.x < -margin;
        const isOffRight = meteor.x > this.width + margin;
        const isOffBottom = meteor.y > this.height + margin;

        if (isFadedOut || isOffLeft || isOffRight || isOffBottom) {
          this.meteors.splice(i, 1);
        }
      }

      if (this.meteors.length > 0) {
        this.animationFrameId = requestAnimationFrame(this.drawMeteors);
      } else {
        this.clearCanvas();
        this.stopAnimation();
      }
    },
    handleResize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.updateCanvasDimensions();
    },
    updateCanvasDimensions() {
      const canvas = this.$el;
      this.devicePixelRatio = Math.min(window.devicePixelRatio || 1, METEOR_CONFIG.MAX_DEVICE_PIXEL_RATIO);
      canvas.width = Math.round(this.width * this.devicePixelRatio);
      canvas.height = Math.round(this.height * this.devicePixelRatio);
      if (this.context && typeof this.context.setTransform === "function") {
        this.context.setTransform(this.devicePixelRatio, 0, 0, this.devicePixelRatio, 0, 0);
      }
    },
    setupCanvas() {
      const canvas = this.$el;
      this.context = canvas.getContext("2d");
      this.updateCanvasDimensions();
    },
    triggerMeteorEvent() {
      if (document.hidden || this.prefersReducedMotion) return;

      if (Math.random() < METEOR_CONFIG.BURST_CHANCE) {
        const burstCount =
          Math.floor(Math.random() * (METEOR_CONFIG.BURST_MAX_COUNT - METEOR_CONFIG.BURST_MIN_COUNT + 1)) +
          METEOR_CONFIG.BURST_MIN_COUNT;
        const sharedTrajectory = this.pickShowerTrajectory();

        for (let i = 0; i < burstCount; i++) {
          const timeoutId = setTimeout(() => {
            this.burstTimeoutIds = this.burstTimeoutIds.filter((id) => toRaw(id) !== timeoutId);
            this.spawnMeteor(sharedTrajectory);
          }, Math.random() * METEOR_CONFIG.BURST_MAX_DELAY_MS);
          this.burstTimeoutIds.push(timeoutId);
        }
      } else {
        this.spawnMeteor();
      }
    },
    scheduleInitialMeteor() {
      if (this.prefersReducedMotion || document.hidden) return;
      this.clearScheduledMeteors();

      const initialDelay = this.randomBetween(METEOR_CONFIG.INITIAL_DELAY_MIN_MS, METEOR_CONFIG.INITIAL_DELAY_MAX_MS);
      this.meteorTimeoutId = setTimeout(() => {
        this.meteorTimeoutId = null;
        if (document.hidden || this.prefersReducedMotion) return;

        if (Math.random() < METEOR_CONFIG.INITIAL_SPAWN_CHANCE) {
          this.spawnMeteor();
        }
        this.scheduleNextMeteor();
      }, initialDelay);
    },
    scheduleNextMeteor() {
      if (this.prefersReducedMotion || document.hidden) return;
      this.clearMeteorTimeout();

      const pauseMs = this.randomBetween(METEOR_CONFIG.MIN_PAUSE_MS, METEOR_CONFIG.MAX_PAUSE_MS);
      this.meteorTimeoutId = setTimeout(() => {
        this.meteorTimeoutId = null;
        if (document.hidden || this.prefersReducedMotion) return;
        this.triggerMeteorEvent();
        this.scheduleNextMeteor();
      }, pauseMs);
    },
  },
};
</script>

<style scoped>
#meteor-canvas {
  position: fixed;
  top: 0;
  left: 0;
  z-index: -1;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
}
</style>
