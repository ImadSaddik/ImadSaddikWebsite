<template>
  <span class="inline-button">
    <button v-bind="$attrs" @click="handleClick">
      <AppIcon :name="iconName" :class="fontAwesomeIcon" class="inline-button-icon" /> {{ label }}
    </button>
  </span>
</template>

<script>
const STYLE_PREFIX_CLASSES = new Set(["fa-solid", "fa-regular", "fa-brands", "fas", "far", "fab"]);

export default {
  name: "InlineButton",
  inheritAttrs: false,
  props: {
    fontAwesomeIcon: {
      type: String,
      required: true,
    },
    label: {
      type: String,
      required: true,
    },
  },
  emits: ["button-clicked"],
  computed: {
    iconName() {
      const token = this.fontAwesomeIcon
        .trim()
        .split(/\s+/)
        .find((cls) => cls.startsWith("fa-") && !STYLE_PREFIX_CLASSES.has(cls));
      return token ? token.slice(3) : "";
    },
  },
  methods: {
    handleClick() {
      this.$emit("button-clicked");
    },
  },
};
</script>

<style scoped>
.inline-button-icon {
  margin-right: var(--gap-xs);
}

button {
  display: flex;
  align-items: center;
  font-weight: 600;
  font-size: var(--font-size-extra-small);
  padding: var(--gap-xs);
  border: 1px solid var(--color-tag-border);
  background-color: var(--color-tag-background);
  color: var(--color-secondary);
  transition: all 0.2s ease;
  cursor: pointer;
}

@media (hover: hover) {
  button:hover {
    background-color: var(--color-tag-background-hover);
    border-color: var(--color-tag-border-hover);
  }
}

.inline-button {
  display: inline-block;
  margin: 0;
  padding: 0;
}
</style>
