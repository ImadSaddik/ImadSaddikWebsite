<template>
  <div
    v-show="showScrollBackToTopButton"
    type="button"
    class="scroll-back-to-top-button"
    role="button"
    aria-label="Scroll back to top"
    tabindex="0"
    @click="scrollToTop"
    @keydown.enter="scrollToTop"
  >
    <svg class="progress-border-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path class="progress-border-track" d="M 32 1.5 H 62.5 V 62.5 H 1.5 V 1.5 Z" pathLength="100" />
      <path
        v-if="hasReadingContent"
        class="progress-border-indicator"
        d="M 32 1.5 H 62.5 V 62.5 H 1.5 V 1.5 Z"
        pathLength="100"
        :style="{ strokeDashoffset: progressDashOffset }"
      />
    </svg>

    <img
      class="scroll-back-to-top-button-icon"
      src="@/assets/rocket.svg"
      alt="Scroll back to the top of the page."
      loading="lazy"
    />
  </div>
</template>

<script>
const READING_CONTENT_SELECTOR = ".article-body, .about-me-full-story-content, .hire-me-content";

export default {
  name: "BackToTop",
  data() {
    return {
      showScrollBackToTopButton: false,
      hasReadingContent: false,
      readingProgress: 0,
    };
  },
  computed: {
    progressDashOffset() {
      return 100 - this.readingProgress;
    },
  },
  watch: {
    $route() {
      this.$nextTick(() => {
        this.handleScroll();
      });
    },
  },
  mounted() {
    window.addEventListener("scroll", this.handleScroll, { passive: true });
    window.addEventListener("resize", this.handleScroll);
    this.$nextTick(() => {
      this.handleScroll();
    });
  },
  beforeUnmount() {
    window.removeEventListener("scroll", this.handleScroll);
    window.removeEventListener("resize", this.handleScroll);
  },
  methods: {
    scrollToTop() {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    },
    handleScroll() {
      this.showScrollBackToTopButton = window.scrollY > 500;
      this.updateReadingProgress();
    },
    updateReadingProgress() {
      const contentEl = document.querySelector(READING_CONTENT_SELECTOR);
      if (!contentEl) {
        this.hasReadingContent = false;
        this.readingProgress = 0;
        return;
      }

      this.hasReadingContent = true;
      const rect = contentEl.getBoundingClientRect();
      const contentTop = rect.top + window.scrollY;
      const scrollableDistance = contentTop + rect.height - window.innerHeight;

      if (scrollableDistance <= 0) {
        this.readingProgress = 100;
        return;
      }

      const rawProgress = (window.scrollY / scrollableDistance) * 100;
      this.readingProgress = Math.min(100, Math.max(0, rawProgress));
    },
  },
};
</script>

<style scoped>
.scroll-back-to-top-button {
  display: flex;
  position: fixed;
  align-items: center;
  justify-content: center;
  width: 4rem;
  height: 4rem;
  bottom: var(--gap-lg);
  right: var(--gap-lg);
  cursor: pointer;
  z-index: 3;
  background-color: var(--color-surface);
  transition:
    background-color 0.2s ease,
    box-shadow 0.2s ease;
  box-shadow:
    0 4px 12px var(--color-shadow),
    0 1px 4px var(--color-shadow);
}

@media (hover: hover) {
  .scroll-back-to-top-button:hover {
    background-color: var(--color-surface-hover);
    box-shadow:
      0 6px 16px var(--color-shadow-hover),
      0 2px 6px var(--color-shadow-hover);
  }

  .scroll-back-to-top-button:hover .progress-border-track {
    stroke: var(--color-primary);
  }
}

.progress-border-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.progress-border-track {
  stroke: var(--color-border-hover);
  stroke-width: 3;
  stroke-linejoin: miter;
  transition: stroke 0.2s ease;
}

.progress-border-indicator {
  stroke: var(--color-primary);
  stroke-width: 3;
  stroke-dasharray: 100;
  stroke-linecap: butt;
  stroke-linejoin: miter;
  transition: stroke-dashoffset 0.08s linear;
}

.scroll-back-to-top-button-icon {
  position: relative;
  width: 1.75rem;
  height: 1.75rem;
  filter: brightness(0) invert(0.95);
}

@media (prefers-reduced-motion: reduce) {
  .progress-border-indicator {
    transition: none;
  }
}

@media screen and (max-width: 1100px) {
  .scroll-back-to-top-button {
    width: 3.5rem;
    height: 3.5rem;
    bottom: var(--gap-md);
    right: var(--gap-md);
  }

  .scroll-back-to-top-button-icon {
    width: 1.5rem;
    height: 1.5rem;
  }
}

@media screen and (max-width: 768px) {
  .scroll-back-to-top-button {
    width: 3.5rem;
    height: 3.5rem;
    bottom: var(--gap-sm);
    right: var(--gap-sm);
  }

  .scroll-back-to-top-button-icon {
    width: 1.5rem;
    height: 1.5rem;
  }
}
</style>
