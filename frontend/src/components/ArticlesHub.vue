<template>
  <section class="articles-hub-container">
    <div class="hub-header">
      <h1 class="articles-hub-title">{{ articleTitle }}</h1>
    </div>

    <div class="hub-toolbar">
      <SearchBar
        v-model="searchQuery"
        :place-holder="searchPlaceholder"
        @update:model-value="scheduleDebouncedSearch"
        @perform-search="handleImmediateSearch"
      />
      <button
        type="button"
        class="mobile-filters-toggle"
        :class="{ active: isFiltersOpen || activeFilterCount > 0 }"
        :aria-label="filtersToggleLabel"
        :aria-expanded="isFiltersOpen"
        :aria-controls="!isMobileViewport || isFiltersOpen ? 'hub-filters-panel' : undefined"
        @click="toggleMobileFilters"
      >
        <AppIcon name="filter" class="filters-toggle-icon" />
        <span class="filters-toggle-label">Filters</span>
        <span v-if="activeFilterCount > 0" class="filters-toggle-count">({{ activeFilterCount }})</span>
      </button>
    </div>

    <div class="articles-hub-columns">
      <Transition name="filters-backdrop">
        <div v-if="isFiltersOpen" class="hub-filters-backdrop" aria-hidden="true" @click="closeMobileFilters"></div>
      </Transition>

      <Transition name="filters-sheet">
        <aside
          v-if="!isMobileViewport || isFiltersOpen"
          id="hub-filters-panel"
          class="articles-hub-filters-column"
          :class="{ 'is-open': isFiltersOpen }"
          :role="isMobileViewport && isFiltersOpen ? 'dialog' : undefined"
          :aria-modal="isMobileViewport && isFiltersOpen ? 'true' : undefined"
          aria-label="Filters and sorting"
        >
          <div class="mobile-filters-header">
            <span class="mobile-filters-title">Filters</span>
            <button type="button" class="mobile-filters-close" aria-label="Close filters" @click="closeMobileFilters">
              <AppIcon name="xmark" />
            </button>
          </div>

          <div class="filters-panel-body">
            <div class="articles-hub-filters-sorting filter-section">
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
                  <span class="order-label">Order</span>
                  <div class="order-options">
                    <button
                      type="button"
                      class="order-option-button"
                      :class="{ selected: sortOrder === SORT_ORDER.ASC }"
                      aria-label="Sort ascending"
                      :aria-pressed="sortOrder === SORT_ORDER.ASC"
                      @click="setSortOrder(SORT_ORDER.ASC)"
                    >
                      <AppIcon
                        name="arrow-up"
                        class="fa-arrow-up order-option-icon"
                        :class="{ selected: sortOrder === SORT_ORDER.ASC }"
                      />
                    </button>
                    <button
                      type="button"
                      class="order-option-button"
                      :class="{ selected: sortOrder === SORT_ORDER.DESC }"
                      aria-label="Sort descending"
                      :aria-pressed="sortOrder === SORT_ORDER.DESC"
                      @click="setSortOrder(SORT_ORDER.DESC)"
                    >
                      <AppIcon
                        name="arrow-down"
                        class="fa-arrow-down order-option-icon"
                        :class="{ selected: sortOrder === SORT_ORDER.DESC }"
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="articles-hub-filters-type filter-section">
              <h2 class="collapsible-header" @click="toggleTypeExpanded">
                Type
                <AppIcon
                  :name="typeExpanded ? 'chevron-up' : 'chevron-down'"
                  :class="typeExpanded ? 'fa-chevron-up' : 'fa-chevron-down'"
                />
              </h2>
              <div v-if="typeExpanded" class="collapsible-content">
                <button
                  v-if="selectedTypes.length > 0"
                  type="button"
                  class="unselect-all-selected-checkboxes-button"
                  @click="clearAllTypes"
                >
                  Clear all types
                </button>
                <CheckboxGroup v-model="selectedTypes" group-id="type" :options="typeOptions" />
              </div>
            </div>

            <div class="articles-hub-filters-year filter-section">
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
                  type="button"
                  class="unselect-all-selected-checkboxes-button"
                  @click="clearAllYears"
                >
                  Clear all years
                </button>
                <div class="filter-options-scroll filter-options-scroll--year">
                  <CheckboxGroup v-model="selectedYears" group-id="year" :options="yearOptions" />
                </div>
              </div>
            </div>

            <div class="articles-hub-filters-tags filter-section">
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
                  type="button"
                  class="unselect-all-selected-checkboxes-button"
                  @click="clearAllTags"
                >
                  Clear all tags
                </button>
                <div class="filter-options-scroll filter-options-scroll--tags">
                  <CheckboxGroup v-model="selectedTags" group-id="tags" :options="tagOptions" />
                </div>
              </div>
            </div>
          </div>

          <div class="mobile-filters-footer">
            <Transition name="mobile-clear">
              <button
                v-if="hasActiveFilters"
                type="button"
                class="mobile-clear-button secondary-button"
                @click="clearAllFilters"
              >
                Clear all
              </button>
            </Transition>
            <button
              type="button"
              class="mobile-apply-button primary-button"
              :aria-busy="isLoading ? 'true' : undefined"
              @click="closeMobileFilters"
            >
              <AppIcon v-if="isLoading" name="circle-notch" spin class="mobile-apply-spinner" />
              <span>{{ mobileApplyButtonLabel }}</span>
            </button>
          </div>
        </aside>
      </Transition>

      <div class="articles-hub-search-result">
        <div class="results-meta-bar">
          <div class="results-meta-header">
            <p class="results-count" aria-live="polite">
              <AppIcon v-if="isLoading" name="circle-notch" spin class="results-count-spinner" />
              <span>{{ resultsCountLabel }}</span>
            </p>
            <button v-if="hasActiveFilters" type="button" class="clear-all-filters-button" @click="clearAllFilters">
              Clear all
            </button>
          </div>

          <div v-if="hasActiveFilters" class="active-filters-bar">
            <div v-for="group in activeFilterGroups" :key="group.key" class="active-filter-group">
              <span class="active-filter-group-label">{{ group.label }}</span>
              <div class="active-filter-group-tokens">
                <button
                  v-for="token in group.tokens"
                  :key="token.key"
                  type="button"
                  class="active-filter-token"
                  :aria-label="`Remove ${group.label.toLowerCase()} filter ${token.label}`"
                  @click="removeFilterToken(token)"
                >
                  <span class="active-filter-token-text">{{ token.label }}</span>
                  <AppIcon name="xmark" class="token-remove-icon" />
                </button>
              </div>
            </div>
          </div>
        </div>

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
            :show-article-type="showCardArticleType"
            :loading="getCardLoadingMode(idx)"
            :fetchpriority="idx === 0 ? 'high' : 'auto'"
            heading-tag="h2"
          />
        </div>

        <div v-else class="articles-hub-no-search-results">
          <p>No results found</p>
          <button
            v-if="hasActiveFilters"
            type="button"
            class="empty-reset-button secondary-button"
            @click="clearAllFilters"
          >
            Clear filters
          </button>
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
import {
  readHubStateFromQuery,
  syncHubQueryWithRouter,
  buildHubQueryFromState,
  normalizeQueryForComparison,
} from "@/composables/useHubQuerySync";
import { useBodyScrollLock } from "@/composables/useBodyScrollLock";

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
  ARTICLE_TYPE_OPTIONS,
} from "@/constants";

const EAGER_HUB_CARDS_COUNT = 4;
const MOBILE_BREAKPOINT_QUERY = "(max-width: 1100px)";
const DEFAULT_SORT_FIELD = SORTABLE_FIELDS[0].value;
const DEFAULT_SORT_ORDER = SORT_ORDER.DESC;
const ARTICLE_TYPE_LABELS = Object.fromEntries(ARTICLE_TYPE_OPTIONS.map((option) => [option.value, option.label]));
const HUB_QUERY_DEFAULTS = {
  defaultSortField: DEFAULT_SORT_FIELD,
  defaultSortOrder: DEFAULT_SORT_ORDER,
  validSortFields: new Set(SORTABLE_FIELDS.map((field) => field.value)),
  validSortOrders: new Set(Object.values(SORT_ORDER)),
  validArticleTypes: new Set(ARTICLE_TYPE_OPTIONS.map((option) => option.value)),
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
      default: "Articles",
    },
    searchPlaceholder: {
      type: String,
      default: "Search articles",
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
      typeExpanded: true,
      yearExpanded: true,
      tagsExpanded: true,
      isFiltersOpen: false,
      isMobileViewport:
        typeof window !== "undefined" && typeof window.matchMedia === "function"
          ? window.matchMedia(MOBILE_BREAKPOINT_QUERY).matches
          : false,
      scrollLock: useBodyScrollLock(),

      searchQuery: "",

      sortOrder: DEFAULT_SORT_ORDER,
      sortOption: DEFAULT_SORT_FIELD,
      sortOptions: SORTABLE_FIELDS,

      selectedTypes: [],
      typeOptions: ARTICLE_TYPE_OPTIONS.map((option) => ({ ...option, count: 0 })),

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
      mediaQueryList: null,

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
    showCardArticleType() {
      return this.selectedTypes.length !== 1;
    },
    filtersToggleLabel() {
      return this.activeFilterCount > 0 ? `Filters (${this.activeFilterCount})` : "Filters";
    },
    activeFilterCount() {
      return this.selectedTypes.length + this.selectedYears.length + this.selectedTags.length;
    },
    activeFilterGroups() {
      const groups = [];
      const trimmedQuery = this.searchQuery.trim();
      if (trimmedQuery) {
        groups.push({
          key: "query",
          label: "Search",
          tokens: [{ key: `q:${trimmedQuery}`, type: "query", value: trimmedQuery, label: `"${trimmedQuery}"` }],
        });
      }
      if (this.selectedTypes.length > 0) {
        groups.push({
          key: "type",
          label: "Type",
          tokens: this.selectedTypes.map((type) => ({
            key: `type:${type}`,
            type: "type",
            value: type,
            label: ARTICLE_TYPE_LABELS[type] || type,
          })),
        });
      }
      if (this.selectedYears.length > 0) {
        groups.push({
          key: "year",
          label: "Year",
          tokens: this.selectedYears.map((year) => ({ key: `year:${year}`, type: "year", value: year, label: year })),
        });
      }
      if (this.selectedTags.length > 0) {
        groups.push({
          key: "tags",
          label: "Tags",
          tokens: this.selectedTags.map((tag) => ({ key: `tag:${tag}`, type: "tag", value: tag, label: tag })),
        });
      }
      return groups;
    },
    hasActiveFilters() {
      return this.activeFilterGroups.length > 0;
    },
    resultsCountLabel() {
      if (this.isLoading) {
        return "Loading articles";
      }
      if (this.isSearchResponseEmpty || this.totalDocumentsInIndex === 0) {
        return "0 articles";
      }
      const noun = this.totalDocumentsInIndex === 1 ? "article" : "articles";
      if (this.cardData.length < this.totalDocumentsInIndex) {
        return `Showing ${this.cardData.length} of ${this.totalDocumentsInIndex} ${noun}`;
      }
      return `${this.totalDocumentsInIndex} ${noun}`;
    },
    mobileApplyButtonLabel() {
      if (this.isLoading) {
        return "Updating";
      }
      const noun = this.totalDocumentsInIndex === 1 ? "result" : "results";
      return `Show ${this.totalDocumentsInIndex} ${noun}`;
    },
  },
  watch: {
    sortOption(newValue, oldValue) {
      if (this.isHydratingFromRoute || newValue === oldValue) {
        return;
      }
      this.handleImmediateSearch();
    },
    selectedTypes(newValue, oldValue) {
      if (this.isHydratingFromRoute || this.areArraysEqual(newValue, oldValue)) {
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
    "$route.query"(newQuery) {
      if (this.isHydratingFromRoute) {
        return;
      }
      const currentStateQuery = buildHubQueryFromState(this.getHubFilterState(), HUB_QUERY_DEFAULTS);
      if (normalizeQueryForComparison(newQuery) === normalizeQueryForComparison(currentStateQuery)) {
        return;
      }
      this.hydrateStateFromRoute();
      this.performSearchRequest();
    },
    isFiltersOpen(isOpen) {
      this.setBodyScrollLock(isOpen);
    },
  },
  async mounted() {
    window.addEventListener("keydown", this.handleKeydown);
    if (typeof window.matchMedia === "function") {
      this.mediaQueryList = window.matchMedia(MOBILE_BREAKPOINT_QUERY);
      this.mediaQueryList.addEventListener?.("change", this.handleViewportChange);
    }
    this.hydrateStateFromRoute();
    await this.getCardsData();
  },
  beforeUnmount() {
    window.removeEventListener("keydown", this.handleKeydown);
    this.mediaQueryList?.removeEventListener?.("change", this.handleViewportChange);
    this.setBodyScrollLock(false);
    this.clearDebounceTimer();
    this.abortActiveRequest();
  },
  methods: {
    toggleSortingExpanded() {
      this.sortingExpanded = !this.sortingExpanded;
    },
    toggleTypeExpanded() {
      this.typeExpanded = !this.typeExpanded;
    },
    toggleYearExpanded() {
      this.yearExpanded = !this.yearExpanded;
    },
    toggleTagsExpanded() {
      this.tagsExpanded = !this.tagsExpanded;
    },
    toggleMobileFilters() {
      this.isFiltersOpen = !this.isFiltersOpen;
    },
    closeMobileFilters() {
      this.isFiltersOpen = false;
    },
    handleKeydown(event) {
      if (event.key === "Escape" && this.isFiltersOpen) {
        this.closeMobileFilters();
      }
    },
    handleViewportChange(event) {
      this.isMobileViewport = event.matches;
      if (!event.matches && this.isFiltersOpen) {
        this.closeMobileFilters();
      }
    },
    setBodyScrollLock(locked) {
      this.scrollLock.setLocked(locked);
    },
    setSortOrder(order) {
      if (this.sortOrder === order) {
        return;
      }
      this.sortOrder = order;
      this.handleImmediateSearch();
    },
    clearAllTypes() {
      this.selectedTypes = [];
    },
    clearAllTags() {
      this.selectedTags = [];
    },
    clearAllYears() {
      this.selectedYears = [];
    },
    removeFilterToken(token) {
      if (token.type === "query") {
        this.searchQuery = "";
        this.handleImmediateSearch();
        return;
      }
      if (token.type === "type") {
        this.selectedTypes = this.selectedTypes.filter((type) => type !== token.value);
        return;
      }
      if (token.type === "year") {
        this.selectedYears = this.selectedYears.filter((year) => year !== token.value);
        return;
      }
      if (token.type === "tag") {
        this.selectedTags = this.selectedTags.filter((tag) => tag !== token.value);
      }
    },
    clearAllFilters() {
      const hadQuery = this.searchQuery.trim().length > 0;
      const hadFilters = this.selectedTypes.length > 0 || this.selectedYears.length > 0 || this.selectedTags.length > 0;
      if (!hadQuery && !hadFilters) {
        return;
      }

      this.isHydratingFromRoute = true;
      this.searchQuery = "";
      this.selectedTypes = [];
      this.selectedYears = [];
      this.selectedTags = [];
      this.$nextTick(() => {
        this.isHydratingFromRoute = false;
        this.handleImmediateSearch();
      });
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
        article_types: this.selectedTypes,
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
        const newCardData = getCardsDataFromDocumentHits({ hits });

        if (isLoadMore) {
          this.cardData.push(...newCardData);
        } else {
          this.cardData = newCardData;
        }

        this.totalDocumentsInIndex = searchResponse?.total_hits || 0;
        const facetDistribution = searchResponse?.facet_distribution || {};

        this.updateTypeOptionsFromFacetDistribution(facetDistribution.type || {});
        this.updateTagsFromFacetDistribution(facetDistribution.tags || {});
        this.updateYearsFromFacetDistribution(facetDistribution.year || {});
        this.isSearchResponseEmpty = this.cardData.length === 0;
      } catch (error) {
        if (this.isRequestCanceled(error)) {
          return;
        }

        if (!isLoadMore) {
          this.cardData = [];
          this.totalDocumentsInIndex = 0;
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
    getHubFilterState() {
      return {
        searchQuery: this.searchQuery,
        selectedTypes: this.selectedTypes,
        selectedYears: this.selectedYears,
        selectedTags: this.selectedTags,
        sortOption: this.sortOption,
        sortOrder: this.sortOrder,
      };
    },
    hydrateStateFromRoute() {
      const state = readHubStateFromQuery(this.$route?.query || {}, HUB_QUERY_DEFAULTS);
      this.isHydratingFromRoute = true;

      this.searchQuery = state.searchQuery;
      this.selectedTypes = state.selectedTypes;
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
        state: this.getHubFilterState(),
        defaults: HUB_QUERY_DEFAULTS,
      });
    },
    updateTypeOptionsFromFacetDistribution(typeFacet) {
      this.typeOptions = ARTICLE_TYPE_OPTIONS.map((option) => ({
        ...option,
        count: typeFacet[option.value] || 0,
      }));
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
.articles-hub-container {
  max-width: var(--content-max-width);
  margin: 0 auto;
  padding: var(--gap-xl);
}

.hub-header {
  margin-bottom: var(--gap-md);
}

.articles-hub-title {
  font-size: var(--font-size-big);
  font-weight: 700;
  letter-spacing: -0.025em;
  line-height: 1.1;
  margin: 0;
  color: var(--color-text-primary);
}

.hub-toolbar {
  display: flex;
  align-items: flex-start;
  gap: var(--gap-xs);
}

.mobile-filters-toggle,
.mobile-filters-header,
.mobile-filters-footer,
.hub-filters-backdrop {
  display: none;
}

.articles-hub-columns {
  display: grid;
  grid-template-columns: 252px minmax(0, 1fr);
  gap: var(--gap-xl);
  align-items: start;
  margin-top: var(--gap-lg);
}

.articles-hub-filters-column {
  position: sticky;
  top: var(--navbar-offset);
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  padding: var(--gap-md);
  box-sizing: border-box;
}

.filter-section + .filter-section {
  margin-top: var(--gap-lg);
}

.articles-hub-filters-column h2 {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-primary);
}

.collapsible-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  user-select: none;
  transition: color 0.2s ease;
}

.collapsible-header :deep(.app-icon) {
  color: var(--color-text-muted);
  font-size: 0.75rem;
  transition: color 0.2s ease;
}

@media (hover: hover) {
  .collapsible-header:hover,
  .collapsible-header:hover :deep(.app-icon) {
    color: var(--color-primary);
  }
}

.collapsible-content {
  margin-top: 0.75rem;
}

.order-container {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 0.75rem;
}

.order-label {
  font-size: var(--font-size-extra-small);
  color: var(--color-text-secondary);
}

.order-options {
  display: flex;
  gap: 0.25rem;
}

.order-option-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  padding: 0;
  background-color: var(--color-background);
  border: 1px solid var(--color-border-hover);
  color: var(--color-text-secondary);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.order-option-button.selected {
  background-color: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-background);
}

.order-option-icon {
  font-size: 0.75rem;
  color: inherit;
}

@media (hover: hover) {
  .order-option-button:not(.selected):hover {
    border-color: var(--color-primary);
    color: var(--color-primary);
  }
}

.unselect-all-selected-checkboxes-button {
  margin: 0 0 0.5rem 0;
  padding: 0;
  font-family: var(--font-family-sans);
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-primary);
  background: transparent;
  border: none;
  cursor: pointer;
  transition: color 0.15s ease;
}

@media (hover: hover) {
  .unselect-all-selected-checkboxes-button:hover {
    color: var(--color-primary-hover);
    text-decoration: underline;
  }
}

.filter-options-scroll {
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: 0.35rem;
  scrollbar-width: thin;
  scrollbar-color: var(--color-border-hover) transparent;
}

.filter-options-scroll--year {
  max-height: 180px;
}

.filter-options-scroll--tags {
  max-height: 280px;
}

.articles-hub-search-result {
  min-width: 0;
}

.results-meta-bar {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  margin-bottom: var(--gap-md);
  min-height: 1.75rem;
}

.results-meta-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gap-sm);
}

.results-count {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0;
  font-size: var(--font-size-extra-small);
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

.results-count-spinner {
  font-size: 0.8125rem;
}

.active-filters-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 0.6rem var(--gap-md);
}

.active-filter-group {
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  min-width: 0;
  max-width: 100%;
}

.active-filter-group-label {
  font-size: 0.6875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
  line-height: 1.65rem;
  flex-shrink: 0;
}

.active-filter-group-tokens {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
}

.active-filter-token {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  max-width: 100%;
  min-height: 1.65rem;
  padding: 0.2rem 0.5rem;
  box-sizing: border-box;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border-hover);
  color: var(--color-text-primary);
  font-family: var(--font-family-sans);
  font-size: 0.75rem;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease;
}

.active-filter-token-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.token-remove-icon {
  font-size: 0.65rem;
  color: var(--color-text-muted);
  flex-shrink: 0;
}

@media (hover: hover) {
  .active-filter-token:hover {
    border-color: var(--color-primary);
    color: var(--color-primary);
  }

  .active-filter-token:hover .token-remove-icon {
    color: var(--color-primary);
  }
}

.clear-all-filters-button {
  padding: 0.2rem 0.35rem;
  background: transparent;
  border: none;
  color: var(--color-primary);
  font-family: var(--font-family-sans);
  font-size: 0.75rem;
  font-weight: 500;
  cursor: pointer;
  transition: color 0.15s ease;
}

@media (hover: hover) {
  .clear-all-filters-button:hover {
    color: var(--color-primary-hover);
    text-decoration: underline;
  }
}

.cards-group {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--gap-md);
  width: 100%;
}

.articles-hub-no-search-results {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: var(--gap-sm);
  padding: var(--gap-xl) var(--gap-md);
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  font-size: var(--font-size-small);
  color: var(--color-text-secondary);
  text-align: center;
}

.articles-hub-no-search-results p {
  margin: 0;
}

.empty-reset-button {
  padding: 0.55rem 1.1rem;
  font-size: var(--font-size-extra-small);
  font-weight: 600;
}

.load-more-button {
  display: inline-block;
  padding: 0.7rem 1.5rem;
  font-size: var(--font-size-extra-small);
  font-weight: 600;
  min-width: 180px;
  margin-top: var(--gap-lg);
}

@media screen and (max-width: 1100px) {
  .articles-hub-container {
    padding: var(--gap-lg);
  }

  .articles-hub-title {
    font-size: var(--font-size-big-medium);
  }

  .hub-toolbar {
    position: sticky;
    top: 77px;
    z-index: 40;
    align-items: stretch;
    margin-left: calc(-1 * var(--gap-lg));
    margin-right: calc(-1 * var(--gap-lg));
    padding: 0.65rem var(--gap-lg);
    background-color: var(--color-background);
  }

  .mobile-filters-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    height: 2.75rem;
    padding: 0 0.85rem;
    box-sizing: border-box;
    background-color: var(--color-surface);
    border: 1px solid var(--color-border-hover);
    color: var(--color-text-primary);
    font-family: var(--font-family-sans);
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
    transition: border-color 0.2s ease;
  }

  .mobile-filters-toggle.active {
    border-color: var(--color-primary);
  }

  .filters-toggle-icon {
    font-size: 0.9rem;
    color: var(--color-text-primary);
  }

  .filters-toggle-count {
    color: var(--color-primary);
    font-variant-numeric: tabular-nums;
  }

  @media (hover: hover) {
    .mobile-filters-toggle:hover {
      border-color: var(--color-primary);
    }
  }

  .articles-hub-columns {
    grid-template-columns: 1fr;
    gap: 0;
    margin-top: var(--gap-md);
  }

  .hub-filters-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 115;
    background-color: var(--color-background-overlay);
  }

  .articles-hub-filters-column {
    display: flex;
    flex-direction: column;
    position: fixed;
    top: auto;
    left: 0;
    right: 0;
    bottom: 0;
    width: 100%;
    max-height: 82vh;
    max-height: 82dvh;
    z-index: 120;
    padding: 0;
    border: none;
    border-top: 1px solid var(--color-border-hover);
    box-shadow: 0 -16px 40px rgba(0, 0, 0, 0.6);
  }

  .filters-backdrop-enter-active,
  .filters-backdrop-leave-active {
    transition: opacity 0.22s ease;
  }

  .filters-backdrop-enter-from,
  .filters-backdrop-leave-to {
    opacity: 0;
  }

  .filters-sheet-enter-active {
    transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
  }

  .filters-sheet-leave-active {
    transition: transform 0.2s cubic-bezier(0.4, 0, 1, 1);
  }

  .filters-sheet-enter-from,
  .filters-sheet-leave-to {
    transform: translateY(100%);
  }

  .mobile-filters-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--gap-sm) var(--gap-md);
    border-bottom: 1px solid var(--color-border);
    flex-shrink: 0;
  }

  .mobile-filters-title {
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--color-text-primary);
  }

  .mobile-filters-close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.25rem;
    height: 2.25rem;
    padding: 0;
    background: transparent;
    border: 1px solid var(--color-border-hover);
    color: var(--color-text-primary);
    cursor: pointer;
    transition: border-color 0.2s ease;
  }

  @media (hover: hover) {
    .mobile-filters-close:hover {
      border-color: var(--color-primary);
      color: var(--color-primary);
    }
  }

  .filters-panel-body {
    flex: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    touch-action: pan-y;
    padding: var(--gap-md);
  }

  .filter-options-scroll {
    max-height: none;
    overflow-y: visible;
    overscroll-behavior: auto;
    padding-right: 0;
  }

  .mobile-filters-footer {
    display: flex;
    align-items: center;
    padding: var(--gap-sm) var(--gap-md);
    border-top: 1px solid var(--color-border);
    background-color: var(--color-surface);
    flex-shrink: 0;
  }

  .mobile-clear-button {
    margin-right: var(--gap-xs);
    padding: 0.65rem 1rem;
    font-size: var(--font-size-extra-small);
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    flex-shrink: 0;
    max-width: 140px;
  }

  .mobile-clear-enter-active {
    transition:
      max-width 0.24s cubic-bezier(0.22, 1, 0.36, 1),
      padding 0.24s cubic-bezier(0.22, 1, 0.36, 1),
      margin-right 0.24s cubic-bezier(0.22, 1, 0.36, 1),
      opacity 0.2s ease 0.04s,
      border-width 0.24s ease;
  }

  .mobile-clear-leave-active {
    transition:
      max-width 0.18s cubic-bezier(0.4, 0, 1, 1),
      padding 0.18s cubic-bezier(0.4, 0, 1, 1),
      margin-right 0.18s cubic-bezier(0.4, 0, 1, 1),
      opacity 0.12s ease,
      border-width 0.18s ease;
  }

  .mobile-clear-enter-from,
  .mobile-clear-leave-to {
    max-width: 0;
    padding-left: 0;
    padding-right: 0;
    margin-right: 0;
    opacity: 0;
    border-width: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .filters-backdrop-enter-active,
    .filters-backdrop-leave-active,
    .filters-sheet-enter-active,
    .filters-sheet-leave-active,
    .mobile-clear-enter-active,
    .mobile-clear-leave-active {
      transition: none;
    }
  }

  .mobile-apply-button {
    flex: 1;
    min-width: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.65rem 1rem;
    font-size: var(--font-size-extra-small);
    font-weight: 600;
    white-space: nowrap;
  }

  .mobile-apply-spinner {
    font-size: 0.875rem;
  }
}

@media screen and (max-width: 768px) {
  .articles-hub-container {
    padding: var(--gap-md);
  }

  .hub-header {
    margin-bottom: var(--gap-sm);
  }

  .hub-toolbar {
    top: 72px;
    margin-left: calc(-1 * var(--gap-md));
    margin-right: calc(-1 * var(--gap-md));
    padding: 0.6rem var(--gap-md);
  }

  .cards-group {
    grid-template-columns: 1fr;
  }
}

@media screen and (max-width: 420px) {
  .mobile-filters-toggle {
    min-width: 2.75rem;
    padding: 0 0.65rem;
  }

  .filters-toggle-label {
    display: none;
  }
}
</style>
