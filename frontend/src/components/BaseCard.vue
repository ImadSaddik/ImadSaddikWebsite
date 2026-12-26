<template>
  <RouterLink :to="articleRoute" class="card-container">
    <div class="image-wrapper">
      <img
        :src="imageSrc"
        :alt="altText"
        :loading="loading"
        :fetchpriority="fetchpriority"
        :decoding="decoding"
        width="1200"
        height="675"
      />
    </div>
    <div class="card-body">
      <component :is="headingTag" class="card-title">{{ title }}</component>
      <div class="card-subtitle">
        <p class="card-date">
          <template v-if="articleTypeLabel"
            ><span class="card-type-label">{{ articleTypeLabel }}</span
            ><span class="card-dot-separator card-type-dot" aria-hidden="true">&bull;</span></template
          ><span>{{ creationDate }}</span>
        </p>
        <p v-if="canShowDotSeparator" class="card-dot-separator card-stats-dot" aria-hidden="true">&bull;</p>
        <p class="card-stats">
          <span v-if="viewCount" class="stat-item"
            ><AppIcon name="eye" class="fa-eye stat-icon" /><span class="stat-num">{{ viewCount }}</span></span
          >
          <span v-if="readCount" class="stat-item"
            ><AppIcon name="book-open" class="fa-book-open stat-icon" /><span class="stat-num">{{
              readCount
            }}</span></span
          >
          <span v-if="clapsCount" class="stat-item"
            ><AppIcon name="hands-clapping" class="fa-hands-clapping stat-icon" /><span class="stat-num">{{
              clapsCount
            }}</span></span
          >
        </p>
      </div>
    </div>
  </RouterLink>
</template>

<script>
import { ARTICLE_TYPE_SINGULAR_LABELS } from "@/constants";

export default {
  name: "BaseCard",
  props: {
    imageSrc: {
      type: String,
      required: true,
    },
    altText: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    creationDate: {
      type: String,
      required: true,
    },
    articleType: {
      type: String,
      required: true,
    },
    articleId: {
      type: String,
      required: true,
    },
    viewCount: {
      type: Number,
      required: false,
      default: 0,
    },
    readCount: {
      type: Number,
      required: false,
      default: 0,
    },
    clapsCount: {
      type: Number,
      required: false,
      default: 0,
    },
    loading: {
      type: String,
      default: "lazy",
      validator: (value) => ["lazy", "eager"].includes(value),
    },
    fetchpriority: {
      type: String,
      default: "auto",
      validator: (value) => ["high", "low", "auto"].includes(value),
    },
    showArticleType: {
      type: Boolean,
      default: false,
    },
    headingTag: {
      type: String,
      default: "h3",
      validator: (value) => ["h2", "h3"].includes(value),
    },
  },
  data() {
    return {};
  },
  computed: {
    articleRoute() {
      return { name: this.articleType, params: { slug: this.articleId } };
    },
    articleTypeLabel() {
      if (!this.showArticleType) {
        return "";
      }
      return ARTICLE_TYPE_SINGULAR_LABELS[this.articleType] || "";
    },
    canShowDotSeparator() {
      return this.viewCount || this.readCount || this.clapsCount;
    },
    decoding() {
      return this.loading === "eager" ? "sync" : "async";
    },
  },
  methods: {},
};
</script>

<style scoped>
p {
  font-size: var(--font-size-extra-small);
  color: var(--color-text-secondary);
  margin: 0;
}

img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.35s ease;
}

a.card-container {
  text-decoration: none;
  color: inherit;
}

.card-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  cursor: pointer;
  transition:
    transform 0.22s ease,
    border-color 0.22s ease,
    background-color 0.22s ease,
    box-shadow 0.22s ease;
}

@media (hover: hover) {
  .card-container:hover {
    transform: translateY(-3px);
    border-color: var(--color-secondary);
    background-color: var(--color-surface-hover);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
  }

  .card-container:hover img {
    transform: scale(1.025);
  }
}

.image-wrapper {
  position: relative;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-bottom: 1px solid var(--color-border);
  background-color: var(--color-background);
}

.card-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 1.25rem;
  min-height: 6.5rem;
  box-sizing: border-box;
  container-type: inline-size;
}

.card-title {
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: -0.01em;
  color: var(--color-text-primary);
  margin: 0;
  transition: color 0.2s ease;
}

@media (hover: hover) {
  .card-container:hover .card-title {
    color: var(--color-secondary);
  }
}

.card-subtitle {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin-top: auto;
  padding-top: var(--gap-sm);
  gap: 0.55rem;
  color: var(--color-text-muted);
}

.card-date {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  color: var(--color-text-muted);
  white-space: nowrap;
}

.card-type-label {
  color: var(--color-text-secondary);
}

.card-dot-separator {
  color: var(--color-border-hover);
  line-height: 1;
}

.card-stats {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  white-space: nowrap;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  color: var(--color-text-secondary);
}

.stat-item .stat-icon {
  color: var(--color-secondary);
  font-size: 0.85rem;
}

@container (max-width: 390px) {
  .card-subtitle {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.45rem;
  }

  .card-stats-dot {
    display: none;
  }
}

@media screen and (max-width: 900px) {
  .card-subtitle {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.45rem;
  }

  .card-stats-dot {
    display: none;
  }
}
</style>
