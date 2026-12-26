<template>
  <div class="search-bar-wrapper">
    <div class="search-bar">
      <AppIcon name="magnifying-glass" class="fa-search search-icon" />
      <input
        class="search-input"
        type="text"
        :value="modelValue"
        :placeholder="placeHolder"
        :aria-label="placeHolder"
        @input="updateSearchQuery($event.target.value)"
        @keydown.enter="sendRequestToPerformSearch"
      />
      <div v-if="modelValue" class="search-actions">
        <AppIcon
          name="xmark"
          class="fa-times search-clear"
          aria-label="Clear search"
          role="button"
          title="Click to clear search"
          @click="clearSearch"
        />
        <AppIcon
          name="paper-plane"
          class="fa-paper-plane search-send"
          aria-label="Perform search"
          role="button"
          title="Click to search or press Enter"
          @click="sendRequestToPerformSearch"
        />
      </div>
    </div>
    <p class="search-hint">Results update as you type, or press Enter to search right away.</p>
  </div>
</template>

<script>
export default {
  name: "SearchBar",
  props: {
    placeHolder: {
      type: String,
      required: true,
    },
    modelValue: {
      type: String,
      default: "",
    },
  },
  emits: ["update:modelValue", "perform-search"],
  data() {
    return {};
  },
  methods: {
    clearSearch() {
      this.$emit("update:modelValue", "");
      this.$emit("perform-search");
    },
    updateSearchQuery(searchQuery) {
      this.$emit("update:modelValue", searchQuery);
    },
    sendRequestToPerformSearch() {
      this.$emit("perform-search");
    },
  },
};
</script>

<style scoped>
.search-bar-wrapper {
  width: 100%;
  min-width: 0;
}

.search-hint {
  font-size: 0.8125rem;
  color: var(--color-text-muted);
  margin: 0.45rem 0 0;
}

.search-bar {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 2.75rem;
  box-sizing: border-box;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border-hover);
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;
}

@media (hover: hover) {
  .search-bar:hover {
    border-color: var(--color-primary);
  }
}

.search-bar:focus-within {
  border-color: var(--color-primary);
}

.search-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1rem;
  height: 1rem;
  padding: 0 0.75rem;
  color: var(--color-text-muted);
  flex-shrink: 0;
}

.search-input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  padding: 0.65rem 0.25rem;
  font-family: var(--font-family-sans);
  font-size: var(--font-size-extra-small);
  color: var(--color-text-primary);
}

.search-input:focus {
  outline: none;
}

.search-input::placeholder {
  color: var(--color-text-muted);
}

.search-actions {
  display: flex;
  align-items: center;
  gap: 0.15rem;
  margin-right: 0.35rem;
  flex-shrink: 0;
}

.search-send,
.search-clear {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1rem;
  height: 1rem;
  padding: 0.4rem;
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: color 0.2s ease;
}

@media (hover: hover) {
  .search-send:hover,
  .search-clear:hover {
    color: var(--color-primary);
  }
}

@media screen and (max-width: 768px) {
  .search-hint {
    display: none;
  }
}
</style>
