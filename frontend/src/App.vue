<template>
  <SkipLink />
  <NavBar :visited-page="visitedPage" />
  <main id="main-content" class="app-main" tabindex="-1">
    <RouterView @page-visited="handlePageVisitedEvent" @show-toast="handleShowToastEvent" />
  </main>
  <StarBackground v-if="starEffectEnabled" />
  <MeteorShowers v-if="meteoriteEffectEnabled" />
  <ScrollBackToTop />
  <FooterSection
    :star-effect-enabled="starEffectEnabled"
    :meteorite-effect-enabled="meteoriteEffectEnabled"
    :custom-cursor-enabled="customCursorEnabled"
    :wrap-code-enabled="wrapCodeEnabled"
    @star-effect-toggle="handleStarEffectToggle"
    @meteorite-effect-toggle="handleMeteoriteEffectToggle"
    @custom-cursor-toggle="handleCustomCursorToggle"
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
      wrapCodeEnabled: false,
    };
  },
  created() {
    const userPreferences = loadUserPreferences();

    if (userPreferences.starEffect !== null) this.starEffectEnabled = userPreferences.starEffect;
    if (userPreferences.meteoriteEffect !== null) this.meteoriteEffectEnabled = userPreferences.meteoriteEffect;
    if (userPreferences.customCursor !== null) this.customCursorEnabled = userPreferences.customCursor;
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

<style scoped>
.app-main {
  flex: 1 0 auto;
  width: 100%;
}
</style>
