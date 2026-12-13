<template>
  <div class="table-container">
    <table class="custom-table" :style="tableStyle">
      <slot></slot>
    </table>
  </div>
</template>

<script>
export default {
  name: "DataTable",
  props: {
    textAlign: {
      type: String,
      default: "left",
      validator: (value) => ["left", "center", "right"].includes(value),
    },
  },
  computed: {
    tableStyle() {
      return {
        textAlign: this.textAlign,
      };
    },
  },
};
</script>

<style scoped>
.table-container {
  overflow-x: auto;
  margin: var(--gap-md) 0;
  border: 1px solid var(--color-table-outside-border);
}

.custom-table {
  width: 100%;
  min-width: 800px;
  border-collapse: collapse;
  font-size: var(--font-size-small);
  color: var(--color-text-secondary);
}

.custom-table :deep(th),
.custom-table :deep(td) {
  padding: var(--gap-sm) var(--gap-sm);
  border-bottom: 1px solid var(--color-table-inside-border);
}

.custom-table :deep(thead tr) {
  background-color: var(--color-table-header-background);
}

.custom-table :deep(th) {
  font-weight: bold;
  color: var(--color-text-primary);
}

.custom-table :deep(td strong) {
  font-weight: 700;
  color: var(--color-secondary);
}

.custom-table :deep(tbody tr:last-child td) {
  border-bottom: none;
}
</style>
