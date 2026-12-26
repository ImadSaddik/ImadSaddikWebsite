<template>
  <section class="articles-hub-container">
    <div>
      <h1 class="articles-hub-title">{{ articleTitle }} hub</h1>
      <SearchBar
        v-model="searchQuery"
        :place-holder="searchPlaceholder"
        @update:model-value="scheduleDebouncedSearch"
        @perform-search="handleImmediateSearch"
      />
    </div>

    <div class="articles-hub-columns">
      <div class="articles-hub-filters-column">
        <div class="articles-hub-filters-sorting">
          <h2 class="collapsible-header" @click="toggleSortingExpanded">
            Sort
            <AppIcon
              :name="sortingExpanded ? 'chevron-up' : 'chevron-down'"
              :class="sortingExpanded ? 'fa-chevron-up' : 'fa-chevron-down'"
            />
          </h2>
          <div v-if="sortingExpanded" class="collapsible-content">
            <DropDownMenu v-model="sortOption" :placeholder="sortPlaceholder" :options="sortOptions" />
            <div v-if="sortOption" class="order-container">
              <p>Order:</p>
              <div class="order-options">
                <AppIcon
                  name="arrow-up"
                  class="fa-arrow-up order-option-icon"
                  :class="{ selected: sortOrder === SORT_ORDER.ASC }"
                  @click="setSortOrder(SORT_ORDER.ASC)"
                />
                <AppIcon
                  name="arrow-down"
                  class="fa-arrow-down order-option-icon"
                  :class="{ selected: sortOrder === SORT_ORDER.DESC }"
                  @click="setSortOrder(SORT_ORDER.DESC)"
                />
              </div>
            </div>
          </div>
        </div>

        <div class="articles-hub-filters-year">
          <h2 class="collapsible-header" @click="toggleYearExpanded">
            Year
            <AppIcon
              :name="yearExpanded ? 'chevron-up' : 'chevron-down'"
              :class="yearExpanded ? 'fa-chevron-up' : 'fa-chevron-down'"
            />
          </h2>
          <div v-if="yearExpanded" class="collapsible-content">
            <button
              v-if="selectedYears.length > 0"
              class="unselect-all-selected-checkboxes-button"
              @click="clearAllYears"
            >
              Clear all years
            </button>
            <CheckboxGroup v-model="selectedYears" group-id="year" :options="yearOptions" />
          </div>
        </div>

        <div class="articles-hub-filters-tags">
          <h2 class="collapsible-header" @click="toggleTagsExpanded">
            Tags
            <AppIcon
              :name="tagsExpanded ? 'chevron-up' : 'chevron-down'"
              :class="tagsExpanded ? 'fa-chevron-up' : 'fa-chevron-down'"
            />
          </h2>
          <div v-if="tagsExpanded" class="collapsible-content">
            <button
              v-if="selectedTags.length > 0"
              class="unselect-all-selected-checkboxes-button"
              @click="clearAllTags"
            >
              Clear all tags
            </button>
            <CheckboxGroup v-model="selectedTags" group-id="tags" :options="tagOptions" />
          </div>
        </div>
      </div>

      <div class="articles-hub-search-result">
        <div v-if="showSkeletons" class="cards-group" aria-busy="true">
          <BaseCardSkeleton v-for="n in skeletonCount" :key="`skeleton-${n}`" />
        </div>

        <div v-else-if="!isSearchResponseEmpty" class="cards-group">
          <BaseCard
            v-for="(card, idx) in cardData"
            :key="`${card.articleType}-${card.articleId}`"
            :image-src="card.imageSrc"
            :alt-text="card.altText"
            :title="card.title"
            :creation-date="card.creationDate"
            :article-type="card.articleType"
            :article-id="card.articleId"
            :view-count="card.viewCount"
            :read-count="card.readCount"
            :claps-count="card.clapsCount"
            :loading="getCardLoadingMode(idx)"
          />
        </div>

        <div v-else class="articles-hub-no-search-results">
          <p>No results found</p>
        </div>

        <button v-if="showLoadMoreButton" class="load-more-button primary-button" @click="loadMoreArticles">
          Load more
        </button>
      </div>
    </div>
  </section>
</template>

<script>
// Third-party libraries
import axios from "axios";

// Utils
import { getCardsDataFromDocumentHits } from "@/utils";

// Composables
import { readHubStateFromQuery, syncHubQueryWithRouter } from "@/composables/useHubQuerySync";

// Components
import DropDownMenu from "@/components/DropDownMenu.vue";
import CheckboxGroup from "@/components/CheckboxGroup.vue";
import BaseCard from "@/components/BaseCard.vue";
import BaseCardSkeleton from "@/components/BaseCardSkeleton.vue";
import SearchBar from "@/components/SearchBar.vue";

// Constants
import {
  TIME_OUT_MILLISECONDS,
  SEARCH_DEBOUNCE_MILLISECONDS,
  SORT_ORDER,
  SORTABLE_FIELDS,
  DEFAULT_BATCH_SIZE,
} from "@/constants";

const EAGER_HUB_CARDS_COUNT = 4;
const DEFAULT_SORT_FIELD = SORTABLE_FIELDS[0].value;
const DEFAULT_SORT_ORDER = SORT_ORDER.DESC;
const HUB_QUERY_DEFAULTS = {
  defaultSortField: DEFAULT_SORT_FIELD,
  defaultSortOrder: DEFAULT_SORT_ORDER,
  validSortFields: new Set(SORTABLE_FIELDS.map((field) => field.value)),
  validSortOrders: new Set(Object.values(SORT_ORDER)),
};

export default {
  name: "ArticlesHub",
  components: {
    DropDownMenu,
    CheckboxGroup,
    BaseCard,
    BaseCardSkeleton,
    SearchBar,
  },
  props: {
    articleTitle: {
      type: String,
      required: true,
    },
    articleType: {
      type: String,
      required: true,
    },
    searchPlaceholder: {
      type: String,
      default: "What article are you curious about today?",
    },
    sortPlaceholder: {
      type: String,
      default: "Show me articles sorted by...",
    },
  },
  emits: ["show-toast"],
  data() {
    return {
      sortingExpanded: true,
      yearExpanded: true,
      tagsExpanded: true,

      searchQuery: "",

      sortOrder: DEFAULT_SORT_ORDER,
      sortOption: DEFAULT_SORT_FIELD,
      sortOptions: SORTABLE_FIELDS,

      selectedYears: [],
      yearOptions: [],

      selectedTags: [],
      tagOptions: [],

      cardData: [],
      isSearchResponseEmpty: false,
      isLoading: false,

      limit: DEFAULT_BATCH_SIZE,
      offset: 0,
      totalDocumentsInIndex: 0,

      isHydratingFromRoute: false,
      debounceTimerId: null,
      activeRequestController: null,

      SORT_ORDER,
      SORTABLE_FIELDS,
    };
  },
  computed: {
    showSkeletons() {
      return this.isLoading;
    },
    skeletonCount() {
      return this.cardData.length > 0 ? Math.min(this.cardData.length, EAGER_HUB_CARDS_COUNT) : EAGER_HUB_CARDS_COUNT;
    },
    showLoadMoreButton() {
      return (
        !this.isLoading &&
        !this.isSearchResponseEmpty &&
        this.cardData.length > 0 &&
        this.cardData.length < this.totalDocumentsInIndex
      );
    },
  },
  watch: {
    sortOption(newValue, oldValue) {
      if (this.isHydratingFromRoute || newValue === oldValue) {
        return;
      }
      this.handleImmediateSearch();
    },
    selectedYears(newValue, oldValue) {
      if (this.isHydratingFromRoute || this.areArraysEqual(newValue, oldValue)) {
        return;
      }
      this.handleImmediateSearch();
    },
    selectedTags(newValue, oldValue) {
      if (this.isHydratingFromRoute || this.areArraysEqual(newValue, oldValue)) {
        return;
      }
      this.handleImmediateSearch();
    },
  },
  async mounted() {
    this.hydrateStateFromRoute();
    await this.getCardsData();
  },
  beforeUnmount() {
    this.clearDebounceTimer();
    this.abortActiveRequest();
  },
  methods: {
    toggleSortingExpanded() {
      this.sortingExpanded = !this.sortingExpanded;
    },
    toggleYearExpanded() {
      this.yearExpanded = !this.yearExpanded;
    },
    toggleTagsExpanded() {
      this.tagsExpanded = !this.tagsExpanded;
    },
    setSortOrder(order) {
      if (this.sortOrder === order) {
        return;
      }
      this.sortOrder = order;
      this.handleImmediateSearch();
    },
    clearAllTags() {
      this.selectedTags = [];
    },
    clearAllYears() {
      this.selectedYears = [];
    },
    scheduleDebouncedSearch() {
      this.clearDebounceTimer();
      this.debounceTimerId = setTimeout(() => {
        this.debounceTimerId = null;
        this.syncUrlWithState();
        this.performSearchRequest();
      }, SEARCH_DEBOUNCE_MILLISECONDS);
    },
    handleImmediateSearch() {
      this.clearDebounceTimer();
      this.syncUrlWithState();
      return this.performSearchRequest();
    },
    async getCardsData() {
      await this.performSearchRequest();
    },
    async loadMoreArticles() {
      this.offset += this.limit;
      await this.performSearchRequest(true);
    },
    async performSearchRequest(isLoadMore = false) {
      if (!isLoadMore) {
        this.offset = 0;
      }

      this.abortActiveRequest();
      const controller = new AbortController();
      this.activeRequestController = controller;
      if (!isLoadMore) {
        this.isLoading = true;
      }

      const data = {
        query: this.searchQuery,
        article_types: [this.articleType],
        sort_by: {
          field: this.sortOption || DEFAULT_SORT_FIELD,
          order: this.sortOrder,
        },
        filters: {
          years: this.selectedYears,
          tags: this.selectedTags,
        },
        size: this.limit,
        offset: this.offset,
      };

      try {
        const response = await axios.post("/api/search", data, {
          timeout: TIME_OUT_MILLISECONDS,
          signal: controller.signal,
        });
        const searchResponse = response.data;
        const hits = searchResponse?.hits || [];
        const newCardData = getCardsDataFromDocumentHits({
          hits,
          articleType: this.articleType,
        });

        if (isLoadMore) {
          this.cardData.push(...newCardData);
        } else {
          this.cardData = newCardData;
        }

        this.totalDocumentsInIndex = searchResponse?.total_hits || 0;
        const facetDistribution = searchResponse?.facet_distribution || {};

        this.updateTagsFromFacetDistribution(facetDistribution.tags || {});
        this.updateYearsFromFacetDistribution(facetDistribution.year || {});
        this.isSearchResponseEmpty = this.cardData.length === 0;
      } catch (error) {
        if (this.isRequestCanceled(error)) {
          return;
        }

        if (!isLoadMore) {
          this.cardData = [];
        }

        if (error.response && error.response.status === 429) {
          this.$emit("show-toast", {
            message:
              "Sherlock, put down the magnifying glass! You're searching faster than I can think. Give me a moment.",
            type: "warning",
          });
        } else {
          this.$emit("show-toast", {
            message: "Failed to perform search",
            type: "error",
          });
        }

        this.isSearchResponseEmpty = this.cardData.length === 0;
      } finally {
        if (this.activeRequestController === controller) {
          this.activeRequestController = null;
          if (!isLoadMore) {
            this.isLoading = false;
          }
        }
      }
    },
    hydrateStateFromRoute() {
      const state = readHubStateFromQuery(this.$route?.query || {}, HUB_QUERY_DEFAULTS);
      this.isHydratingFromRoute = true;

      this.searchQuery = state.searchQuery;
      this.selectedYears = state.selectedYears;
      this.selectedTags = state.selectedTags;
      this.sortOption = state.sortOption;
      this.sortOrder = state.sortOrder;

      this.$nextTick(() => {
        this.isHydratingFromRoute = false;
      });
    },
    syncUrlWithState() {
      syncHubQueryWithRouter({
        router: this.$router,
        route: this.$route,
        state: {
          searchQuery: this.searchQuery,
          selectedYears: this.selectedYears,
          selectedTags: this.selectedTags,
          sortOption: this.sortOption,
          sortOrder: this.sortOrder,
        },
        defaults: HUB_QUERY_DEFAULTS,
      });
    },
    updateTagsFromFacetDistribution(tagsFacet) {
      const sortedTags = Object.entries(tagsFacet)
        .map(([tag, count]) => ({
          value: tag,
          label: tag,
          count: count,
        }))
        .sort((firstTag, secondTag) => secondTag.count - firstTag.count);

      this.tagOptions = sortedTags;
    },
    updateYearsFromFacetDistribution(yearsFacet) {
      const sortedYears = Object.entries(yearsFacet)
        .map(([year, count]) => ({
          value: year,
          label: year,
          count: count,
        }))
        .sort((firstYear, secondYear) => secondYear.count - firstYear.count);

      this.yearOptions = sortedYears;
    },
    clearDebounceTimer() {
      if (this.debounceTimerId !== null) {
        clearTimeout(this.debounceTimerId);
        this.debounceTimerId = null;
      }
    },
    abortActiveRequest() {
      if (this.activeRequestController) {
        this.activeRequestController.abort();
        this.activeRequestController = null;
      }
    },
    isRequestCanceled(error) {
      return (
        axios.isCancel?.(error) ||
        error?.code === "ERR_CANCELED" ||
        error?.name === "CanceledError" ||
        error?.name === "AbortError"
      );
    },
    areArraysEqual(first, second) {
      if (!Array.isArray(first) || !Array.isArray(second) || first.length !== second.length) {
        return false;
      }
      return first.every((value, index) => value === second[index]);
    },
    getCardLoadingMode(index) {
      return index < EAGER_HUB_CARDS_COUNT ? "eager" : "lazy";
    },
  },
};
</script>

<style scoped>
p {
  font-size: var(--font-size-small);
}

.articles-hub-container {
  max-width: var(--content-max-width);
  margin-left: auto;
  margin-right: auto;
  padding: var(--gap-xl);
  margin-top: var(--gap-2xl);
}

.articles-hub-title {
  font-size: var(--font-size-big);
  margin-top: 0;
  margin-bottom: var(--gap-md);
}

.articles-hub-columns {
  display: flex;
  flex-direction: row;
  gap: var(--gap-xl);
  margin-top: var(--gap-2xl);
}

.articles-hub-filters-column {
  flex: 1;
}

.articles-hub-filters-column h2 {
  margin: 0;
  font-size: var(--font-size-medium);
}

.articles-hub-filters-year {
  margin-top: var(--gap-lg);
}

.articles-hub-filters-tags {
  margin-top: var(--gap-lg);
}

.collapsible-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  user-select: none;
  transition: color 0.2s ease;
}

@media (hover: hover) {
  .collapsible-header:hover {
    color: var(--color-primary);
  }
}

.collapsible-header :deep(.app-icon) {
  color: var(--color-text-primary);
  transition: color 0.2s ease;
}

@media (hover: hover) {
  .collapsible-header:hover :deep(.app-icon) {
    color: var(--color-primary);
  }
}

.collapsible-content {
  margin-top: var(--gap-sm);
}

.articles-hub-search-result {
  flex: 4;
}

.articles-hub-no-search-results {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
}

.articles-hub-no-search-results {
  font-size: var(--font-size-small);
  color: var(--color-text-secondary);
}

.cards-group {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--gap-md);
  width: 100%;
}

.load-more-button {
  padding: var(--gap-sm) var(--gap-xs);
  font-size: var(--font-size-small);
  font-weight: 600;
  width: 200px;
  margin-top: var(--gap-xl);
}

.order-container {
  display: flex;
  align-items: center;
  gap: var(--gap-sm);
}

.order-options {
  display: flex;
  gap: var(--gap-xs);
}

.order-options .order-option-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: var(--gap-xs);
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    color 0.2s ease;
}

@media (hover: hover) {
  .order-options .order-option-icon:hover {
    background-color: var(--color-primary-hover);
    color: var(--color-background);
  }
}

.order-options .order-option-icon.selected {
  background-color: var(--color-primary);
  color: var(--color-background);
}

.unselect-all-selected-checkboxes-button {
  margin: 0 0 var(--gap-md) 0;
  padding: var(--gap-xs) var(--gap-md);
  font-size: var(--font-size-extra-small);
  color: var(--color-text-primary);
  background-color: transparent;
  border: 4px solid var(--color-disabled);
  cursor: pointer;
  box-sizing: border-box;
  transition: all 0.2s ease;
}

@media (hover: hover) {
  .unselect-all-selected-checkboxes-button:hover {
    color: black;
    border-color: var(--color-primary);
    background-color: var(--color-primary);
  }
}

@media screen and (max-width: 1100px) {
  .articles-hub-container {
    padding: var(--gap-lg);
    margin-top: var(--gap-md);
  }

  .articles-hub-title {
    font-size: var(--font-size-big-medium);
    margin-bottom: var(--gap-md);
  }

  .articles-hub-search-result {
    flex: 2;
  }

  .cards-group {
    grid-template-columns: repeat(1, 1fr);
  }
}

@media screen and (max-width: 768px) {
  .articles-hub-container {
    padding: var(--gap-md);
    margin-top: var(--gap-sm);
  }

  .articles-hub-columns {
    flex-direction: column;
    gap: var(--gap-lg);
    margin-top: var(--gap-lg);
  }

  .articles-hub-filters-column h2 {
    font-size: var(--font-size-big-small);
  }
}
</style>
