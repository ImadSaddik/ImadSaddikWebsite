<template>
  <ArticlesHub
    article-title="Articles"
    search-placeholder="Search articles"
    sort-placeholder="Show me articles sorted by..."
    @show-toast="$emit('show-toast', $event)"
  />
</template>

<script>
// Components
import ArticlesHub from "@/components/ArticlesHub.vue";

// Constants
import { PAGE_KEYS } from "@/constants";

// Composables
import { useHubPage } from "@/composables/useHubPage";

export default {
  name: "ArticlesHubView",
  components: {
    ArticlesHub,
  },
  emits: ["show-toast", "page-visited"],
  setup(props, { emit }) {
    useHubPage({
      pageKey: PAGE_KEYS.ARTICLES,
      title: "Articles by Imad Saddik",
      emit,
    });
  },
};
</script>
