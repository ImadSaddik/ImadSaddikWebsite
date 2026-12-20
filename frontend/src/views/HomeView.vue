<template>
  <div class="home-view-container">
    <div class="main-content">
      <HeroSection :featured-article="featuredArticle" />

      <CardGroup title="Blogs" :cards-data="displayedBlogsCardData" button-text="View all blogs" path="blogs" />
      <CardGroup title="Courses" :cards-data="coursesCardData" button-text="View all courses" path="courses" />
      <CardGroup title="Universe" :cards-data="universeImagesCardData" button-text="View all images" path="astronomy" />

      <AboutMeSection />
    </div>
  </div>
</template>

<script>
// Third-party libraries
import axios from "axios";

// Utils
import { getCardsDataFromDocumentHits, trackVisitorData } from "@/utils";

// Constants
import { PAGE_KEYS, ARTICLE_TYPES } from "@/constants";

// Components
import HeroSection from "@/components/HeroSection.vue";
import AboutMeSection from "@/components/AboutMeSection.vue";
import CardGroup from "@/components/CardGroup.vue";

export default {
  name: "HomeView",
  components: {
    HeroSection,
    AboutMeSection,
    CardGroup,
  },
  emits: ["page-visited", "show-toast"],
  data() {
    return {
      coursesCardData: [],
      blogsCardData: [],
      universeImagesCardData: [],
    };
  },
  computed: {
    featuredArticle() {
      return this.blogsCardData?.[0] || this.coursesCardData?.[0] || this.universeImagesCardData?.[0] || null;
    },
    displayedBlogsCardData() {
      if (this.blogsCardData?.length > 1) {
        return this.blogsCardData.slice(1, 4);
      }
      return this.blogsCardData || [];
    },
  },
  async mounted() {
    document.title = "Imad Saddik";
    this.$emit("page-visited", PAGE_KEYS.HOME);
    this.blogsCardData = await this.getLatestArticlesPerType(ARTICLE_TYPES.BLOG, 4);
    this.coursesCardData = await this.getLatestArticlesPerType(ARTICLE_TYPES.COURSE);
    this.universeImagesCardData = await this.getLatestArticlesPerType(ARTICLE_TYPES.ASTRONOMY);
    trackVisitorData(PAGE_KEYS.HOME);
  },
  methods: {
    async getLatestArticlesPerType(articleType, limit = 3) {
      try {
        const endpoint = "/api/articles/latest";
        const response = await axios.post(endpoint, { article_type: articleType, limit });

        const data = response.data;
        const hits = data?.hits || [];
        return getCardsDataFromDocumentHits({
          hits,
          articleType,
        });
      } catch (error) {
        if (error.response && error.response.status === 429) {
          this.$emit("show-toast", {
            message: "Patience, stargazer! Even the universe needs a second to update the latest discoveries.",
            type: "warning",
          });
        } else {
          this.$emit("show-toast", {
            message: `Failed to fetch the latest ${articleType} articles`,
            type: "error",
          });
        }
      }
    },
  },
};
</script>

<style scoped>
.home-view-container {
  width: 100%;
}

.main-content {
  display: flex;
  flex-direction: column;
  max-width: var(--content-max-width);
  margin: 0 auto;
  padding: var(--gap-xl);
}

@media screen and (max-width: 1100px) {
  .main-content {
    padding: var(--gap-lg);
  }
}

@media screen and (max-width: 768px) {
  .main-content {
    padding: var(--gap-md);
  }
}
</style>
