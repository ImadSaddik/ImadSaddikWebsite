<template>
  <SkipLink />
  <NavBar :visited-page="visitedPage" />
  <RouterView @page-visited="handlePageVisitedEvent" @show-toast="handleShowToastEvent" />
  <StarBackground v-if="starEffectEnabled" />
  <MeteorShowers v-if="meteoriteEffectEnabled" />
  <ScrollBackToTop />
  <FooterSection
    :star-effect-enabled="starEffectEnabled"
    :meteorite-effect-enabled="meteoriteEffectEnabled"
    :custom-cursor-enabled="customCursorEnabled"
    :wide-articles-enabled="wideArticlesEnabled"
    :wrap-code-enabled="wrapCodeEnabled"
    @star-effect-toggle="handleStarEffectToggle"
    @meteorite-effect-toggle="handleMeteoriteEffectToggle"
    @custom-cursor-toggle="handleCustomCursorToggle"
    @wide-articles-toggle="handleWideArticlesToggle"
    @wrap-code-toggle="handleWrapCodeToggle"
  />
  <ToastNotificationManager ref="toastManager" />
  <ImageEnlarger
    :is-visible="isImageModalVisible"
    :enlarged-image-src="enlargedImageSrc"
    @close-image-modal="handleCloseImageModal"
  />
</template>

<script>
// Third-party libraries
import { computed } from "vue";

// Components
import NavBar from "@/components/NavBar.vue";
import StarBackground from "@/components/StarBackground.vue";
import MeteorShowers from "./components/MeteorShowers.vue";
import ScrollBackToTop from "./components/ScrollBackToTop.vue";
import FooterSection from "@/components/FooterSection.vue";
import ToastNotificationManager from "@/components/ToastNotificationManager.vue";
import SkipLink from "./components/SkipLink.vue";
import ImageEnlarger from "@/components/ImageEnlarger.vue";

// Constants
import { STORAGE_KEYS, CUSTOM_CURSOR_CLASS_NAME } from "@/constants";

// Utils
import { loadUserPreferences, saveUserPreference } from "@/utils";

// Composables
import { useImageModal } from "@/composables/useImageModal.js";

export default {
  name: "App",
  components: {
    NavBar,
    MeteorShowers,
    StarBackground,
    ScrollBackToTop,
    FooterSection,
    ToastNotificationManager,
    SkipLink,
    ImageEnlarger,
  },
  provide() {
    return {
      wideArticlesEnabled: computed(() => this.wideArticlesEnabled),
      wrapCodeEnabled: computed(() => this.wrapCodeEnabled),
      showToast: (data) => this.handleShowToastEvent(data),
      openImageModal: (event) => this.handleOpenImageModal(event),
    };
  },
  setup() {
    const { enlargedImageSrc, isImageModalVisible, handleOpenImageModal, handleCloseImageModal } = useImageModal();

    return {
      // Variables
      enlargedImageSrc,
      isImageModalVisible,

      // Methods
      handleOpenImageModal,
      handleCloseImageModal,
    };
  },
  data() {
    return {
      visitedPage: "",
      starEffectEnabled: true,
      meteoriteEffectEnabled: true,
      customCursorEnabled: true,
      wideArticlesEnabled: false,
      wrapCodeEnabled: false,
    };
  },
  created() {
    const userPreferences = loadUserPreferences();

    if (userPreferences.starEffect !== null) this.starEffectEnabled = userPreferences.starEffect;
    if (userPreferences.meteoriteEffect !== null) this.meteoriteEffectEnabled = userPreferences.meteoriteEffect;
    if (userPreferences.customCursor !== null) this.customCursorEnabled = userPreferences.customCursor;
    if (userPreferences.wideArticles !== null) this.wideArticlesEnabled = userPreferences.wideArticles;
    if (userPreferences.wrapCode !== null) this.wrapCodeEnabled = userPreferences.wrapCode;
  },
  mounted() {
    this.updateCursorClass(this.customCursorEnabled);
  },
  methods: {
    handleStarEffectToggle(enabled) {
      this.starEffectEnabled = enabled;
      saveUserPreference(STORAGE_KEYS.STAR_EFFECT, enabled);
    },
    handleMeteoriteEffectToggle(enabled) {
      this.meteoriteEffectEnabled = enabled;
      saveUserPreference(STORAGE_KEYS.METEORITE_EFFECT, enabled);
    },
    handleCustomCursorToggle(enabled) {
      this.customCursorEnabled = enabled;
      this.updateCursorClass(enabled);
      saveUserPreference(STORAGE_KEYS.CUSTOM_CURSOR, enabled);
    },
    handleWideArticlesToggle(enabled) {
      this.wideArticlesEnabled = enabled;
      saveUserPreference(STORAGE_KEYS.WIDE_ARTICLES, enabled);
    },
    handleWrapCodeToggle(enabled) {
      this.wrapCodeEnabled = enabled;
      saveUserPreference(STORAGE_KEYS.WRAP_CODE, enabled);
    },
    handleShowToastEvent(data) {
      this.$refs.toastManager.showToast(data);
    },
    handlePageVisitedEvent(pageKey) {
      this.visitedPage = pageKey;
    },
    updateCursorClass(enabled) {
      if (enabled) {
        document.body.classList.add(CUSTOM_CURSOR_CLASS_NAME);
      } else {
        document.body.classList.remove(CUSTOM_CURSOR_CLASS_NAME);
      }
    },
  },
};
</script>

<style>
@import url("https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap");
@import url("https://fonts.googleapis.com/css2?family=JetBrains+Mono:ital,wght@0,100..800;1,100..800&display=swap");
@import url("katex/dist/katex.min.css");

:root {
  /* General colors */
  --color-background: #070a12;
  --color-surface: #0d1320;
  --color-surface-hover: #121a2b;
  --color-border: #1e293b;
  --color-border-hover: #334155;
  --color-navbar-background: rgba(7, 10, 18, 0.84);
  --color-primary: #f08030;
  --color-primary-hover: #d96b1f;
  --color-primary-subtle: rgba(240, 128, 48, 0.12);
  --color-primary-transparent: rgba(240, 128, 48, 0);
  --color-secondary: #5ec8d8;
  --color-secondary-hover: #3fa9b9;
  --color-secondary-subtle: rgba(94, 200, 216, 0.12);
  --color-secondary-transparent: rgba(94, 200, 216, 0);
  --color-disabled: #475569;

  /* Text colors */
  --color-text-primary: #edf2f7;
  --color-text-secondary: #9fb0c7;
  --color-text-muted: #7a8da8;
  --color-text-disabled: #475569;

  /* Tag colors */
  --color-tag-background: #5ec8d81a;
  --color-tag-background-hover: #5ec8d826;
  --color-tag-border: #5ec8d833;
  --color-tag-border-hover: #5ec8d855;

  /* Code colors */
  --color-code-background: #0c111b;
  --color-code-highlighted-background: #5ec8d822;
  --color-code-border: #2a364a;

  /* Toast colors */
  --color-toast-error-background: #af1a1a;
  --color-toast-error-foreground: #ffffff;
  --color-toast-success-background: #10662f;
  --color-toast-success-foreground: #ffffff;
  --color-toast-warning-background: #e87800;
  --color-toast-warning-foreground: #000000;
  --color-toast-info-background: #5996f7;
  --color-toast-info-foreground: #000000;

  /* Admonition colors */
  --color-admonition-tip-background: #22c55e1a;
  --color-admonition-tip-border: #22c55e;
  --color-admonition-info-background: #5996f71a;
  --color-admonition-info-border: #5996f7;
  --color-admonition-warning-background: #e878001a;
  --color-admonition-warning-border: #e87800;
  --color-admonition-danger-background: #ef44441a;
  --color-admonition-danger-border: #ef4444;

  /* Table colors */
  --color-table-header-background: #0d1526;
  --color-table-outside-border: #2a364a;
  --color-table-inside-border: #1e293b;

  /* Modal */
  --color-background-overlay: #04060bcc;

  /* Shadow colors */
  --color-shadow: rgba(0, 0, 0, 0.25);
  --color-shadow-hover: rgba(0, 0, 0, 0.4);

  /* Layout */
  --content-max-width: 1320px;

  /* Fonts */
  --font-family-sans: "Inter", Avenir, Helvetica, Arial, sans-serif;
  --font-family-mono: "JetBrains Mono", "Liberation Mono", Consolas, monospace;

  /* Font sizes */
  --font-size-display: 3.25rem; /* 52px */
  --font-size-big: 2.5rem; /* 40px */
  --font-size-big-medium: 1.875rem; /* 30px */
  --font-size-medium: 1.375rem; /* 22px */
  --font-size-big-small: 1.125rem; /* 18px */
  --font-size-small: 1rem; /* 16px */
  --font-size-extra-small: 0.875rem; /* 14px */

  /* Gaps */
  --gap-xxs: 0.25rem; /* 4px */
  --gap-xs: 0.5rem; /* 8px */
  --gap-sm: 1rem; /* 16px */
  --gap-md: 1.5rem; /* 24px */
  --gap-lg: 2rem; /* 32px */
  --gap-xl: 3rem; /* 48px */
  --gap-2xl: 4rem; /* 64px */

  /* Gaps between sections */
  --gap-between-sections-small: 3rem;
  --gap-between-sections-medium: 4.5rem;
  --gap-between-sections-big: 5.5rem;
}

::selection {
  background: var(--color-primary);
  color: var(--color-background);
}

html {
  scrollbar-width: thin;
  scrollbar-color: var(--color-primary) var(--color-background); /* Thumb color then track color */
}

#app {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;

  font-family: var(--font-family-sans);
  color: var(--color-text-primary);
  caret-color: var(--color-primary);
}

body {
  margin: 0;
  padding: 0;
  overflow-x: hidden;
  background: var(--color-background);
  cursor: auto;
}

body.custom-cursor {
  cursor: url("@/assets/customCursor.svg"), auto;
}

a {
  color: var(--color-primary);
  text-decoration: none;
  transition: color 0.2s ease;
}

a:hover {
  color: var(--color-primary-hover);
}

a:focus-visible,
button:focus-visible {
  outline: 2px solid var(--color-secondary);
  outline-offset: 2px;
}

h2[id],
h3[id],
h4[id] {
  scroll-margin-top: 88px;
}

.title {
  font-size: var(--font-size-big);
  margin-top: 0;
  margin-bottom: var(--gap-xl);
}

.paragraph {
  font-size: var(--font-size-medium);
  color: var(--color-text-secondary);
  margin-bottom: var(--gap-xl);
  margin-top: 0;
  text-align: center;
}

.primary-button {
  cursor: pointer;
  color: var(--color-background);
  background-color: var(--color-primary);
  border: 1px solid var(--color-primary);
  font-family: var(--font-family-sans);
  letter-spacing: 0.01em;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s ease;
}

.primary-button:hover {
  background-color: var(--color-primary-hover);
  border-color: var(--color-primary-hover);
}

.secondary-button {
  cursor: pointer;
  color: var(--color-text-primary);
  background-color: transparent;
  border: 1px solid var(--color-border-hover);
  font-family: var(--font-family-sans);
  letter-spacing: 0.01em;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.secondary-button:hover {
  color: var(--color-secondary);
  border-color: var(--color-secondary);
  background-color: var(--color-secondary-subtle);
}

.clickable-header-link {
  color: var(--color-text-primary);
}

@media screen and (max-width: 1900px) {
  .title {
    font-size: var(--font-size-big-medium);
  }
}
</style>
