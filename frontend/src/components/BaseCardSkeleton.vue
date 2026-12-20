<template>
  <div class="card-skeleton" aria-hidden="true">
    <div class="skeleton-image skeleton-shimmer"></div>
    <div class="skeleton-body">
      <div class="skeleton-line skeleton-title-primary skeleton-shimmer"></div>
      <div class="skeleton-line skeleton-title-secondary skeleton-shimmer"></div>
      <div class="skeleton-subtitle">
        <div class="skeleton-line skeleton-meta-date skeleton-shimmer"></div>
        <div class="skeleton-line skeleton-meta-stats skeleton-shimmer"></div>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: "BaseCardSkeleton",
};
</script>

<style scoped>
.card-skeleton {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
}

.skeleton-image {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-bottom: 1px solid var(--color-border);
}

.skeleton-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 1.25rem;
  min-height: 6.5rem;
  box-sizing: border-box;
}

.skeleton-line {
  height: 1rem;
}

.skeleton-title-primary {
  width: 90%;
  height: 1.125rem;
  margin-bottom: 0.55rem;
}

.skeleton-title-secondary {
  width: 70%;
  height: 1.125rem;
}

.skeleton-subtitle {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: auto;
  padding-top: var(--gap-sm);
}

.skeleton-meta-date {
  width: 6.5rem;
  height: 0.875rem;
}

.skeleton-meta-stats {
  width: 4.5rem;
  height: 0.875rem;
}

.skeleton-shimmer {
  background: linear-gradient(
    90deg,
    var(--color-surface-hover) 25%,
    rgba(159, 176, 199, 0.08) 50%,
    var(--color-surface-hover) 75%
  );
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.6s ease-in-out infinite;
}

@keyframes skeleton-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .skeleton-shimmer {
    animation: none;
    background: var(--color-surface-hover);
  }
}
</style>
