<template>
  <section class="about-me-container">
    <div class="about-me-copy">
      <h2 class="about-me-title">About me</h2>
      <p class="about-me-paragraph">
        I am Imad Saddik, a software engineer based in
        <a href="https://en.wikipedia.org/wiki/Morocco" target="_blank" rel="noopener noreferrer">Morocco</a>. I enjoy
        understanding how systems work from the bottom up, from Linux servers and local AI setups to web performance and
        search.
      </p>
      <p class="about-me-paragraph">
        I share what I learn through articles, courses, and my YouTube channel
        <a href="https://www.youtube.com/@3CodeCampers" target="_blank" rel="noopener noreferrer">3CodeCamp</a>. When
        the sky is clear, I head outside with my camera to track constellations and photograph the stars.
      </p>
    </div>

    <div class="about-me-action">
      <button class="about-me-button primary-button" @click="navigateToPath('about-me')">Read my full story</button>
    </div>
  </section>
</template>

<script>
export default {
  name: "AboutMeSection",
  methods: {
    navigateToPath(path) {
      this.$router.push({ path });
    },
  },
};
</script>

<style scoped>
.about-me-container {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: var(--gap-xl);
  margin-top: var(--gap-between-sections-big);
  width: 100%;
  box-sizing: border-box;
  padding: var(--gap-xl);
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
}

.about-me-copy {
  max-width: 68ch;
}

.about-me-title {
  font-size: var(--font-size-big-medium);
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--color-text-primary);
  margin: 0 0 var(--gap-sm);
}

.about-me-paragraph {
  font-size: var(--font-size-small);
  color: var(--color-text-secondary);
  margin: 0 0 var(--gap-sm);
  line-height: 1.65;
}

.about-me-paragraph:last-child {
  margin-bottom: 0;
}

.about-me-action {
  flex-shrink: 0;
}

.about-me-button {
  padding: 0.875rem 1.75rem;
  font-size: var(--font-size-small);
  font-weight: 600;
  white-space: nowrap;
}

@media screen and (max-width: 1500px) {
  .about-me-container {
    margin-top: var(--gap-between-sections-medium);
  }
}

@media screen and (max-width: 900px) {
  .about-me-container {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--gap-md);
    padding: var(--gap-lg);
    margin-top: var(--gap-between-sections-small);
  }
}

@media screen and (max-width: 576px) {
  .about-me-container {
    padding: var(--gap-md);
  }

  .about-me-title {
    font-size: var(--font-size-medium);
  }

  .about-me-action,
  .about-me-button {
    width: 100%;
  }
}
</style>
