<template>
  <section :class="toastClass">
    <AppIcon :name="toastIconName" :class="toastIcon" class="toast-icon" />
    <span class="toast-text">{{ message }}</span>
  </section>
</template>

<script>
export default {
  name: "ToastMessage",
  props: {
    message: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      required: true,
      validator: (value) => ["success", "error", "warning", "info"].includes(value),
    },
  },
  computed: {
    toastClass() {
      return `toast-message toast-${this.type}`;
    },
    toastIcon() {
      const iconMap = {
        success: "fa-solid fa-check-circle",
        error: "fa-solid fa-exclamation-circle",
        warning: "fa-solid fa-exclamation-triangle",
        info: "fa-solid fa-info-circle",
      };
      return iconMap[this.type];
    },
    toastIconName() {
      const iconMap = {
        success: "circle-check",
        error: "circle-exclamation",
        warning: "triangle-exclamation",
        info: "circle-info",
      };
      return iconMap[this.type];
    },
  },
};
</script>

<style scoped>
.toast-message {
  display: flex;
  align-items: center;
  padding: var(--gap-sm);
  gap: var(--gap-sm);
  font-size: var(--font-size-small);
  font-weight: 500;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
  width: max-content;
  min-width: 300px;
  max-width: 600px;
}

.toast-success {
  background-color: var(--color-toast-success-background);
  color: var(--color-toast-success-foreground);
}

.toast-error {
  background-color: var(--color-toast-error-background);
  color: var(--color-toast-error-foreground);
}

.toast-warning {
  background-color: var(--color-toast-warning-background);
  color: var(--color-toast-warning-foreground);
}

.toast-info {
  background-color: var(--color-toast-info-background);
  color: var(--color-toast-info-foreground);
}

.toast-icon {
  font-size: var(--font-size-small);
  flex-shrink: 0;
}

.toast-text {
  flex: 1;
  line-height: 1.6;
}

@media screen and (max-width: 1100px) {
  .toast-message {
    max-width: 480px;
  }
}

@media screen and (max-width: 576px) {
  .toast-message {
    width: 100%;
    max-width: none;
    min-width: 0;
  }
}
</style>
