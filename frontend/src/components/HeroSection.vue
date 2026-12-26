<template>
  <section class="hero-container">
    <div class="actions-column">
      <h1 class="hero-title">I build software, run local AI on Linux, and photograph the night sky.</h1>
      <p class="hero-subtitle">
        I write hands-on guides, full courses, and field notes on engineering and astronomy. Every post comes from
        something I built, broke, fixed, or captured myself.
      </p>

      <div class="buttons-container">
        <button class="hero-button primary-button" @click="navigateToPath(ROUTES.ARTICLES_HUB.path)">
          Explore articles
        </button>
        <button
          class="hero-button secondary-button"
          @click="navigateToPath(`${ROUTES.ARTICLES_HUB.path}?type=${ARTICLE_TYPES.COURSE}`)"
        >
          View courses
        </button>
      </div>
    </div>

    <div class="featured-column">
      <div v-if="isLoading" class="featured-slot" aria-busy="true">
        <p class="featured-label">Latest post</p>
        <BaseCardSkeleton />
      </div>

      <div v-else-if="featuredArticle" class="featured-slot">
        <p class="featured-label">Latest post</p>
        <BaseCard
          :image-src="featuredArticle.imageSrc"
          :alt-text="featuredArticle.altText"
          :title="featuredArticle.title"
          :creation-date="featuredArticle.creationDate"
          :article-type="featuredArticle.articleType"
          :article-id="featuredArticle.articleId"
          :view-count="featuredArticle.viewCount"
          :read-count="featuredArticle.readCount"
          :claps-count="featuredArticle.clapsCount"
          loading="eager"
          fetchpriority="high"
          heading-tag="h2"
        />
      </div>

      <div v-else class="hero-index-panel">
        <p class="featured-label">Browse by section</p>
        <RouterLink :to="`${ROUTES.ARTICLES_HUB.path}?type=${ARTICLE_TYPES.BLOG}`" class="index-row">
          <div class="index-row-text">
            <span class="index-row-title">Blogs</span>
            <span class="index-row-desc">Guides on Linux, local AI, search, and web performance.</span>
          </div>
          <span class="index-row-arrow" aria-hidden="true">&rarr;</span>
        </RouterLink>
        <RouterLink :to="`${ROUTES.ARTICLES_HUB.path}?type=${ARTICLE_TYPES.COURSE}`" class="index-row">
          <div class="index-row-text">
            <span class="index-row-title">Courses</span>
            <span class="index-row-desc">Step-by-step series from deployment to language models.</span>
          </div>
          <span class="index-row-arrow" aria-hidden="true">&rarr;</span>
        </RouterLink>
        <RouterLink :to="`${ROUTES.ARTICLES_HUB.path}?type=${ARTICLE_TYPES.ASTRONOMY}`" class="index-row">
          <div class="index-row-text">
            <span class="index-row-title">Universe</span>
            <span class="index-row-desc">Stargazing notes, planetarium tools, and night-sky photos.</span>
          </div>
          <span class="index-row-arrow" aria-hidden="true">&rarr;</span>
        </RouterLink>
      </div>
    </div>
  </section>
</template>

<script>
import BaseCard from "@/components/BaseCard.vue";
import BaseCardSkeleton from "@/components/BaseCardSkeleton.vue";
import { ROUTES, ARTICLE_TYPES } from "@/constants";

export default {
  name: "HeroSection",
  components: {
    BaseCard,
    BaseCardSkeleton,
  },
  props: {
    featuredArticle: {
      type: Object,
      default: null,
    },
    isLoading: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      ROUTES,
      ARTICLE_TYPES,
    };
  },
  methods: {
    navigateToPath(path) {
      this.$router.push(path);
    },
  },
};
</script>

<style scoped>
.hero-container {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  align-items: center;
  width: 100%;
  gap: var(--gap-2xl);
  padding-top: var(--gap-md);
}

.actions-column {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.hero-title {
  font-size: var(--font-size-display);
  font-weight: 700;
  line-height: 1.12;
  letter-spacing: -0.03em;
  text-wrap: balance;
  color: var(--color-text-primary);
  margin: 0 0 var(--gap-md);
}

.hero-subtitle {
  font-size: var(--font-size-big-small);
  line-height: 1.65;
  color: var(--color-text-secondary);
  max-width: 56ch;
  margin: 0 0 var(--gap-lg);
}

.buttons-container {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: var(--gap-sm);
}

.hero-button {
  padding: 0.875rem 1.75rem;
  font-size: var(--font-size-small);
  font-weight: 600;
  min-width: 180px;
}

.featured-column {
  width: 100%;
}

.featured-slot {
  display: flex;
  flex-direction: column;
}

.featured-label {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--color-text-muted);
  margin: 0 0 var(--gap-xs);
}

.hero-index-panel {
  display: flex;
  flex-direction: column;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  padding: var(--gap-md);
}

.hero-index-panel .featured-label {
  margin-bottom: var(--gap-sm);
}

.index-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gap-sm);
  padding: var(--gap-sm) 0;
  border-top: 1px solid var(--color-border);
  color: inherit;
  text-decoration: none;
  transition: color 0.2s ease;
}

.index-row-text {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.index-row-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--color-text-primary);
  transition: color 0.2s ease;
}

.index-row-desc {
  font-size: var(--font-size-extra-small);
  line-height: 1.45;
  color: var(--color-text-secondary);
}

.index-row-arrow {
  color: var(--color-text-muted);
  font-size: 1.125rem;
  flex-shrink: 0;
  transition:
    color 0.2s ease,
    transform 0.2s ease;
}

@media (hover: hover) {
  .index-row:hover .index-row-title,
  .index-row:hover .index-row-arrow {
    color: var(--color-secondary);
  }

  .index-row:hover .index-row-arrow {
    transform: translateX(4px);
  }
}

@media screen and (max-width: 1100px) {
  .hero-container {
    gap: var(--gap-xl);
  }

  .hero-title {
    font-size: 2.5rem;
  }
}

@media screen and (max-width: 900px) {
  .hero-container {
    grid-template-columns: 1fr;
    gap: var(--gap-lg);
    padding-top: var(--gap-xs);
  }

  .hero-title {
    font-size: 2.125rem;
  }

  .hero-subtitle {
    font-size: var(--font-size-small);
  }
}

@media screen and (max-width: 576px) {
  .hero-title {
    font-size: 1.875rem;
  }

  .buttons-container {
    flex-direction: column;
  }

  .hero-button {
    width: 100%;
  }
}
</style>
