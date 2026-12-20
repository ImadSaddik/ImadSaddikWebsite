<template>
  <section class="cards-group-container">
    <div class="cards-group-header">
      <h2 class="cards-group-title">{{ title }}</h2>
      <button class="cards-group-button secondary-button" @click="navigateToPath">{{ buttonText }}</button>
    </div>

    <div class="cards-group" :aria-busy="isLoading ? 'true' : undefined">
      <template v-if="isLoading">
        <BaseCardSkeleton v-for="n in skeletonCount" :key="`skeleton-${n}`" />
      </template>
      <template v-else>
        <BaseCard
          v-for="(card, idx) in cardsData"
          :key="idx"
          :image-src="card.imageSrc"
          :alt-text="card.altText"
          :title="card.title"
          :creation-date="card.creationDate"
          :article-type="card.articleType"
          :article-id="card.articleId"
          :view-count="card.viewCount"
          :read-count="card.readCount"
          :claps-count="card.clapsCount"
          :loading="loading"
        />
      </template>
    </div>
  </section>
</template>

<script>
import BaseCard from "@/components/BaseCard.vue";
import BaseCardSkeleton from "@/components/BaseCardSkeleton.vue";

export default {
  name: "CardGroup",
  components: {
    BaseCard,
    BaseCardSkeleton,
  },
  props: {
    title: {
      type: String,
      default: null,
    },
    cardsData: {
      type: Array,
      default: () => [],
    },
    buttonText: {
      type: String,
      default: null,
    },
    path: {
      type: String,
      required: true,
    },
    loading: {
      type: String,
      default: "lazy",
      validator: (value) => ["lazy", "eager"].includes(value),
    },
    isLoading: {
      type: Boolean,
      default: false,
    },
    skeletonCount: {
      type: Number,
      default: 3,
    },
  },
  data() {
    return {};
  },
  methods: {
    navigateToPath() {
      this.$router.push({ path: this.path });
    },
  },
};
</script>

<style scoped>
.cards-group-container {
  display: flex;
  flex-direction: column;
  margin-top: var(--gap-between-sections-big);
  width: 100%;
}

.cards-group-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--gap-md);
  margin-bottom: var(--gap-md);
}

.cards-group-title {
  font-size: var(--font-size-big);
  font-weight: 700;
  letter-spacing: -0.025em;
  line-height: 1.1;
  color: var(--color-text-primary);
  margin: 0;
}

.cards-group {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  width: 100%;
  gap: var(--gap-md);
  align-items: stretch;
}

.cards-group-button {
  padding: 0.65rem 1.25rem;
  font-size: var(--font-size-extra-small);
  font-weight: 600;
  white-space: nowrap;
}

@media screen and (max-width: 1500px) {
  .cards-group-container {
    margin-top: var(--gap-between-sections-medium);
  }
}

@media screen and (max-width: 1100px) {
  .cards-group-container {
    margin-top: var(--gap-between-sections-small);
  }

  .cards-group {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media screen and (max-width: 768px) {
  .cards-group-header {
    align-items: center;
    margin-bottom: var(--gap-md);
  }

  .cards-group-title {
    font-size: var(--font-size-big-medium);
  }

  .cards-group {
    grid-template-columns: repeat(1, 1fr);
  }
}

@media screen and (max-width: 480px) {
  .cards-group-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .cards-group-button {
    width: 100%;
    text-align: center;
  }
}
</style>
