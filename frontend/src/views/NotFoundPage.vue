<template>
  <div class="not-found-page-container">
    <img :src="notFoundIllustration" alt="404 Not Found" />
    <p>
      The page you are looking for does not exist. <router-link :to="ROUTES.HOME.path">Go back to home</router-link>
    </p>
  </div>
</template>

<script>
// Images
import notFoundIllustration from "@/assets/404_page.svg";

// Constants
import { ROUTES } from "@/constants";

export default {
  name: "NotFoundPage",
  data() {
    return {
      notFoundIllustration,

      ROUTES,
    };
  },
  mounted() {
    document.title = "Page not found";
  },
};
</script>

<style scoped>
img {
  width: 70%;
  height: auto;
}

p {
  font-size: var(--font-size-small);
  color: var(--color-text-secondary);
  margin: var(--gap-2xl) 0;
  line-height: 1.6;
}

.not-found-page-container {
  max-width: var(--content-max-width);
  margin-left: auto;
  margin-right: auto;
  padding: 0 var(--gap-xl);
  text-align: center;
  margin-top: var(--gap-between-sections-medium);
}

@media screen and (max-width: 1500px) {
  img {
    width: 80%;
  }
}

@media screen and (max-width: 1100px) {
  img {
    width: 90%;
  }

  p {
    margin: var(--gap-xl) 0;
  }

  .not-found-page-container {
    padding: 0 var(--gap-lg);
  }
}

@media screen and (max-width: 768px) {
  img {
    width: 100%;
  }

  p {
    margin: var(--gap-lg) 0;
  }

  .not-found-page-container {
    padding: 0 var(--gap-md);
    margin-top: var(--gap-between-sections-small);
  }
}
</style>
