<template>
  <span class="base-tag" @click="handleClick">{{ name }}</span>
</template>

<script>
import { DIRECTORY_MAPPING } from "@/constants";

export default {
  name: "BaseTag",
  props: {
    name: {
      type: String,
      required: true,
    },
    articleType: {
      type: String,
      required: true,
    },
  },
  methods: {
    handleClick() {
      const routeName = DIRECTORY_MAPPING[this.articleType];

      if (routeName) {
        this.$router.push({
          name: routeName,
          query: { selectedTag: this.name },
        });
      }
    },
  },
};
</script>

<style scoped>
.base-tag {
  background-color: var(--color-tag-background);
  color: var(--color-secondary);
  padding: var(--gap-xs) var(--gap-sm);
  font-size: var(--font-size-small);
  font-weight: 500;
  border: 1px solid var(--color-tag-border);
  transition: all 0.2s ease;
  cursor: pointer;
}

@media (hover: hover) {
  .base-tag:hover {
    background-color: var(--color-tag-background-hover);
    border-color: var(--color-tag-border-hover);
  }
}

@media screen and (max-width: 576px) {
  .base-tag {
    font-size: var(--font-size-small);
    padding: var(--gap-xs);
    font-weight: 400;
  }
}
</style>
