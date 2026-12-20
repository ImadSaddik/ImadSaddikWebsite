<template>
  <section class="article-container">
    <div class="article-grid">
      <ArticleHeader
        class="article-header-slot"
        :title="title"
        :sub-title="subTitle"
        :article-tags="articleTags"
        :cover-image="coverImage"
        :creation-date="creationDate"
        :reading-time="readingTime"
        :markdown-content="markdownContent"
        :article-type="articleType"
      />

      <TableOfContents class="article-toc-slot" />

      <div class="article-body">
        <slot></slot>
        <EditArticleOnGitHub :slug="slug" :article-type="articleType" />
      </div>
    </div>

    <div class="clap-container">
      <button class="clap-button" :disabled="hasReachedMaxClaps" @click="handleClap">
        <AppIcon name="hands-clapping" class="fa-hands-clapping" />
        <span>{{ totalClapCount }}</span>

        <div v-if="showClapAnimation" :key="clapsGiven" class="clap-animation-circle" @animationend="onAnimationEnd">
          +{{ clapsGiven }}
        </div>
      </button>
    </div>

    <ArticleFooter :card-data="cardData" :article-type="articleType" />
  </section>
</template>

<script>
// Third-party libraries
import axios from "axios";
import "katex/dist/katex.min.css";

// Utils
import { getCardsDataFromDocumentHits } from "@/utils";

// Components
import ArticleHeader from "@/components/ArticleHeader.vue";
import ArticleFooter from "@/components/ArticleFooter.vue";
import EditArticleOnGitHub from "./EditArticleOnGitHub.vue";
import TableOfContents from "./TableOfContents.vue";

// Composables
import { useArticleTracking } from "@/composables/useArticleTracking";

// Constants
import { CLAP_DEBOUNCE_MILLISECONDS } from "@/constants";

export default {
  name: "ArticleLayout",
  components: {
    ArticleHeader,
    ArticleFooter,
    EditArticleOnGitHub,
    TableOfContents,
  },
  inject: ["showToast"],
  props: {
    title: {
      type: String,
      required: true,
    },
    subTitle: {
      type: String,
      required: true,
    },
    articleTags: {
      type: Array,
      default: () => [],
    },
    coverImage: {
      type: String,
      required: true,
    },
    creationDate: {
      type: String,
      required: true,
    },
    readingTime: {
      type: String,
      required: true,
    },
    slug: {
      type: String,
      required: true,
    },
    markdownContent: {
      type: String,
      required: true,
    },
    articleType: {
      type: String,
      required: true,
    },
  },
  setup() {
    const { incrementClapCount, fetchInitialClapCount, sendBeaconClapCount } = useArticleTracking();
    return { incrementClapCount, fetchInitialClapCount, sendBeaconClapCount };
  },
  data() {
    return {
      cardData: [],
      clapsGiven: 0,
      queuedClaps: 0,
      totalClapCount: 0,
      maxPossibleClaps: 30,
      clapDebounceTimer: null,
      showClapAnimation: false,
      pagehideHandler: null,
    };
  },
  computed: {
    hasReachedMaxClaps() {
      return this.clapsGiven >= this.maxPossibleClaps;
    },
  },
  async mounted() {
    await this.getArticleRecommendations();
    await this.loadInitialClaps();

    this.pagehideHandler = () => this.submitQueuedClapsOnPageHide();
    window.addEventListener("pagehide", this.pagehideHandler);
  },
  beforeUnmount() {
    window.removeEventListener("pagehide", this.pagehideHandler);
    this.cleanupClapTimerAndSubmitRemainingClaps();
  },
  methods: {
    async getArticleRecommendations() {
      try {
        const response = await axios.post("/api/articles/recommendations", {
          document_name_to_ignore: this.slug,
          article_type: this.articleType,
          document_tags: this.articleTags,
        });

        const recommendations = response.data;
        const hits = recommendations?.hits || [];
        this.cardData = getCardsDataFromDocumentHits({
          hits,
          articleType: this.articleType,
        });
      } catch (error) {
        if (error.response && error.response.status === 429) {
          this.showToast({
            message: "Are you a bot? Take a tiny break while I cool down the recommendation engine.",
            type: "warning",
          });
        } else {
          this.showToast({
            message: "Failed to fetch article recommendations",
            type: "error",
          });
        }
      }
    },
    async loadInitialClaps() {
      const count = await this.fetchInitialClapCount(this.slug);
      if (count !== null) {
        this.totalClapCount = count;
      }
    },
    cleanupClapTimerAndSubmitRemainingClaps() {
      clearTimeout(this.clapDebounceTimer);
      if (this.queuedClaps > 0) {
        // Fire and forget the API call since the component is unmounting.
        this.incrementClapCount(this.slug, this.queuedClaps);
      }
    },
    submitQueuedClapsOnPageHide() {
      if (this.queuedClaps <= 0) return;

      clearTimeout(this.clapDebounceTimer);
      const count = this.queuedClaps;
      this.queuedClaps = 0;
      this.clapDebounceTimer = null;

      this.sendBeaconClapCount(this.slug, count);
    },
    handleClap() {
      if (this.hasReachedMaxClaps) {
        return;
      }

      this.clapsGiven += 1;
      this.queuedClaps += 1;
      this.totalClapCount += 1;
      this.showClapAnimation = true;

      clearTimeout(this.clapDebounceTimer);
      this.clapDebounceTimer = setTimeout(() => this.submitClapChanges(), CLAP_DEBOUNCE_MILLISECONDS);
    },
    async submitClapChanges() {
      const count = this.queuedClaps;
      this.queuedClaps = 0;
      this.clapDebounceTimer = null;

      const data = await this.incrementClapCount(this.slug, count);
      if (data) {
        // Sync the total clap count with the server's response.
        this.totalClapCount = data.claps_count;
      } else {
        // If the API call fails, undo the claps the user made.
        this.clapsGiven -= count;
        this.totalClapCount -= count;
      }
    },
    onAnimationEnd() {
      this.showClapAnimation = false;
    },
  },
};
</script>

<style scoped>
.article-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--toc-width);
  column-gap: var(--gap-2xl);
  align-items: start;
}

.article-header-slot {
  grid-column: 1;
  grid-row: 1;
}

.article-body {
  grid-column: 1;
  grid-row: 2;
  width: 100%;
  max-width: var(--article-reading-max-width);
}

.article-toc-slot {
  grid-column: 2;
  grid-row: 2;
}

.article-container {
  max-width: var(--content-max-width);
  margin-left: auto;
  margin-right: auto;
  padding: var(--gap-xl);
  margin-top: var(--gap-2xl);
}

.article-body :deep(.article-body-header) {
  font-size: var(--font-size-big-medium);
  margin: var(--gap-md) 0;
}

.article-body :deep(.article-body-subheader) {
  font-size: var(--font-size-medium);
  margin: var(--gap-md) 0;
}

.article-body :deep(.article-body-sub-subheader) {
  font-size: 1.25rem;
  margin: var(--gap-md) 0;
}

.article-body :deep(p) {
  font-size: var(--font-size-reading);
  color: var(--color-text-secondary);
  margin: var(--gap-md) 0;
  line-height: 1.6;
}

.article-body :deep(a) {
  overflow-wrap: anywhere;
}

.article-body :deep(.katex-display) {
  overflow-x: auto;
  overflow-y: hidden;
  max-width: 100%;
  padding: var(--gap-xxs) 0;
}

.clap-container {
  display: flex;
  margin: 2rem 0;
}

.clap-button {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border: none;
  background: none;
  cursor: pointer;
  font-size: var(--font-size-big-medium);
  color: var(--color-secondary);
  transition: color 0.3s ease;
}

.clap-button:active {
  color: var(--color-secondary-hover);
}

.clap-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.clap-animation-circle {
  position: absolute;
  top: -10px;
  left: -10px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  color: white;
  background-color: var(--color-primary);
  border-radius: 50%;
  font-size: var(--font-size-extra-small);
  font-weight: bold;
  pointer-events: none;
  animation: clapRiseAndFade 1.5s ease-out forwards;
}

@keyframes clapRiseAndFade {
  0% {
    transform: translateY(0) scale(0.5);
    opacity: 1;
  }
  15% {
    transform: translateY(-20px) scale(1);
    opacity: 1;
  }
  70% {
    transform: translateY(-20px) scale(1);
    opacity: 1;
  }
  100% {
    transform: translateY(-20px) scale(0.5);
    opacity: 0;
  }
}

@media (hover: hover) and (pointer: fine) {
  .clap-button:hover {
    color: var(--color-secondary-hover);
  }
}

@media screen and (max-width: 1300px) {
  .article-grid {
    column-gap: var(--gap-xl);
  }
}

@media screen and (max-width: 1100px) {
  .article-grid {
    grid-template-columns: minmax(0, 1fr);
    column-gap: 0;
  }

  .article-header-slot {
    grid-column: 1;
    grid-row: 1;
  }

  .article-toc-slot {
    grid-column: 1;
    grid-row: 2;
  }

  .article-body {
    grid-column: 1;
    grid-row: 3;
    max-width: none;
  }

  .article-body :deep(.article-body-header) {
    font-size: var(--font-size-medium);
  }

  .article-body :deep(.article-body-subheader) {
    font-size: var(--font-size-big-small);
  }

  .article-body :deep(.article-body-sub-subheader) {
    font-size: var(--font-size-small);
  }

  .article-container {
    padding: var(--gap-lg);
    margin-top: var(--gap-md);
  }
}

@media screen and (max-width: 768px) {
  .article-container {
    padding: var(--gap-md);
  }
}
</style>
