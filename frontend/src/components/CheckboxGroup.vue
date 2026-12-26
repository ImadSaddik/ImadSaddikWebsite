<template>
  <section>
    <ul v-if="options.length > 0" class="checkbox-group">
      <li v-for="option in options" :key="option.value" class="checkbox-item" @click="toggleSelection(option.value)">
        <input
          :id="getCheckboxId(option.value)"
          type="checkbox"
          :value="option.value"
          :checked="isSelected(option.value)"
        />
        <label :for="getCheckboxId(option.value)" @click.prevent>
          <span class="checkbox-label-text">{{ option.label }}</span>
          <span class="checkbox-count">({{ option.count }})</span>
        </label>
      </li>
    </ul>
    <div v-else>
      <p class="empty-message">No options available</p>
    </div>
  </section>
</template>

<script>
let nextCheckboxGroupId = 0;

export default {
  name: "CheckboxGroup",
  props: {
    options: {
      type: Array,
      default: () => [],
    },
    modelValue: {
      type: Array,
      default: () => [],
    },
    groupId: {
      type: String,
      default: "",
    },
  },
  emits: ["update:modelValue"],
  data() {
    nextCheckboxGroupId += 1;
    return {
      generatedGroupId: `group-${nextCheckboxGroupId}`,
    };
  },
  computed: {
    resolvedGroupId() {
      return this.groupId || this.generatedGroupId;
    },
  },
  methods: {
    getCheckboxId(optionValue) {
      const sanitizedValue = String(optionValue)
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-");
      return `checkbox-${this.resolvedGroupId}-${sanitizedValue}`;
    },
    isSelected(optionValue) {
      return this.modelValue.includes(optionValue);
    },
    toggleSelection(optionValue) {
      const newSelection = [...this.modelValue];
      const index = newSelection.indexOf(optionValue);

      const canAddToSelection = index === -1;
      if (canAddToSelection) {
        newSelection.push(optionValue);
      } else {
        newSelection.splice(index, 1);
      }
      this.$emit("update:modelValue", newSelection);
    },
  },
};
</script>

<style scoped>
.empty-message {
  font-size: var(--font-size-extra-small);
  color: var(--color-text-muted);
  margin: 0;
}

.checkbox-group {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
  gap: 0.125rem;
}

.checkbox-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.3rem 0;
  cursor: pointer;
}

.checkbox-item input[type="checkbox"] {
  appearance: none;
  -webkit-appearance: none;
  -moz-appearance: none;

  position: relative;
  flex-shrink: 0;
  margin: 0;
  width: 16px;
  height: 16px;
  background-color: transparent;
  border: 1.5px solid var(--color-border-hover);
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.checkbox-item input[type="checkbox"]:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

@media (hover: hover) {
  .checkbox-item:hover input[type="checkbox"] {
    border-color: var(--color-primary);
  }

  .checkbox-item:hover .checkbox-label-text {
    color: var(--color-text-primary);
  }
}

.checkbox-item input[type="checkbox"]:checked {
  border-color: var(--color-primary);
  background-color: var(--color-primary);
}

@media (hover: hover) {
  .checkbox-item input[type="checkbox"]:checked:hover {
    border-color: var(--color-primary-hover);
    background-color: var(--color-primary-hover);
  }
}

.checkbox-item input[type="checkbox"]:checked::after {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;

  width: 4px;
  height: 8px;
  border: solid var(--color-background);
  border-width: 0 2px 2px 0;
  transform: translate(-50%, -62%) rotate(45deg);
}

.checkbox-item label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  flex: 1;
  min-width: 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-extra-small);
  line-height: 1.35;
  cursor: pointer;
  user-select: none;
  transition: color 0.15s ease;
}

.checkbox-item input[type="checkbox"]:checked + label .checkbox-label-text {
  color: var(--color-text-primary);
}

.checkbox-item label .checkbox-count {
  color: var(--color-text-muted);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}
</style>
