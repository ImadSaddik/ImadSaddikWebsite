<template>
  <section ref="dropdownReference" class="dropdown">
    <button class="dropdown-toggle" :aria-expanded="isOpen" aria-haspopup="listbox" @click="toggleDropdown">
      <span class="dropdown-label" :class="{ 'is-placeholder': selectedOption.value === null }">{{
        selectedOption.label
      }}</span>
      <AppIcon
        v-if="clearable && modelValue"
        name="xmark"
        class="fa-times dropdown-clear"
        role="button"
        aria-label="Clear selection"
        @click.stop="clearSelection"
      />
      <AppIcon
        v-else
        :name="isOpen ? 'chevron-up' : 'chevron-down'"
        class="dropdown-arrow"
        :class="isOpen ? 'fa-chevron-up' : 'fa-chevron-down'"
      />
    </button>

    <ul v-if="isOpen" class="dropdown-menu" role="listbox" aria-label="Options">
      <li
        v-for="option in options"
        :key="option.value"
        role="option"
        tabindex="0"
        :class="{ 'is-selected': option.value === modelValue }"
        :aria-selected="option.value === modelValue"
        @click="selectOption(option)"
        @keydown.enter="selectOption(option)"
        @keydown.space.prevent="selectOption(option)"
      >
        {{ option.label }}
      </li>
    </ul>
  </section>
</template>

<script>
export default {
  name: "DropDownMenu",
  props: {
    options: {
      type: Array,
      default: () => [],
    },
    modelValue: {
      type: [String, Number],
      default: null,
    },
    placeholder: {
      type: String,
      default: "Select an option",
    },
    clearable: {
      type: Boolean,
      default: false,
    },
  },
  emits: ["update:modelValue"],
  data() {
    return {
      isOpen: false,
    };
  },
  computed: {
    selectedOption() {
      const defaultOption = { label: this.placeholder, value: null };
      if (this.modelValue === null || this.modelValue === "") {
        return defaultOption;
      }
      const selectedOption = this.options.find((option) => option.value === this.modelValue);
      return selectedOption || defaultOption;
    },
  },
  watch: {
    isOpen(value) {
      if (value) {
        document.addEventListener("click", this.handleClickOutside, true);
      } else {
        document.removeEventListener("click", this.handleClickOutside, true);
      }
    },
  },
  beforeUnmount() {
    document.removeEventListener("click", this.handleClickOutside, true);
  },
  methods: {
    toggleDropdown() {
      this.isOpen = !this.isOpen;
    },
    selectOption(option) {
      this.$emit("update:modelValue", option.value);
      this.isOpen = false;

      const reference = this.$refs.dropdownReference;
      const button = reference.querySelector("button");
      if (button) {
        button.focus();
      }
    },
    clearSelection() {
      this.$emit("update:modelValue", "");
    },
    handleClickOutside(event) {
      const reference = this.$refs.dropdownReference;
      if (reference && !reference.contains(event.target)) {
        this.isOpen = false;
      }
    },
  },
};
</script>

<style scoped>
.dropdown {
  position: relative;
  display: inline-block;
  width: 100%;
}

.dropdown-toggle {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--color-border-hover);
  background: var(--color-background);
  color: var(--color-text-primary);
  text-align: left;
  font-family: var(--font-family-sans);
  font-size: var(--font-size-extra-small);
  cursor: pointer;
  box-sizing: border-box;
  transition: border-color 0.2s ease;
}

@media (hover: hover) {
  .dropdown-toggle:hover {
    border-color: var(--color-primary);
  }
}

.dropdown-toggle:focus {
  border-color: var(--color-primary);
  outline: none;
}

.dropdown-arrow {
  color: var(--color-text-muted);
  font-size: 0.75rem;
  transition: color 0.2s ease;
}

.dropdown-toggle:focus .dropdown-arrow {
  color: var(--color-primary);
}

@media (hover: hover) {
  .dropdown-toggle:hover .dropdown-arrow {
    color: var(--color-primary);
  }
}

.dropdown-clear {
  color: var(--color-text-muted);
  font-size: 0.9rem;
  cursor: pointer;
  transition: color 0.2s ease;
}

@media (hover: hover) {
  .dropdown-clear:hover {
    color: var(--color-primary);
  }
}

.dropdown-menu {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  width: 100%;
  box-sizing: border-box;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border-hover);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
  list-style: none;
  padding: 0;
  margin: 0;
  z-index: 20;
  overflow-y: auto;
}

.dropdown-menu li {
  padding: 0.55rem 0.75rem;
  font-size: var(--font-size-extra-small);
  color: var(--color-text-secondary);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.dropdown-menu li:focus {
  background-color: var(--color-surface-hover);
  color: var(--color-text-primary);
  outline: none;
}

@media (hover: hover) {
  .dropdown-menu li:hover {
    background-color: var(--color-surface-hover);
    color: var(--color-text-primary);
  }
}

.dropdown-menu li.is-selected {
  background-color: var(--color-primary);
  color: var(--color-background);
  font-weight: 600;
}

.dropdown-label {
  font-size: var(--font-size-extra-small);
  color: var(--color-text-primary);
  margin-right: var(--gap-xs);
}

.dropdown-label.is-placeholder {
  color: var(--color-text-muted);
}
</style>
