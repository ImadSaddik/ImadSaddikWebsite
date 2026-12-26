const YEAR_PATTERN = /^\d{4}$/;

/**
 * Splits a URL query value (string or string[]) into a deduplicated array of non-empty items.
 *
 * @param {string | string[] | undefined | null} rawValue
 * @returns {string[]}
 */
export function parseQueryList(rawValue) {
  if (!rawValue) {
    return [];
  }
  const values = Array.isArray(rawValue) ? rawValue : [rawValue];
  const items = values
    .flatMap((entry) => String(entry).split(","))
    .map((entry) => entry.trim())
    .filter(Boolean);
  return [...new Set(items)];
}

/**
 * Produces a canonical string for comparing two route query objects independent of key order.
 *
 * @param {Record<string, unknown>} query
 * @returns {string}
 */
export function normalizeQueryForComparison(query = {}) {
  const entries = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .sort(([firstKey], [secondKey]) => firstKey.localeCompare(secondKey));
  return JSON.stringify(entries);
}

/**
 * Reads and validates hub filter, search, and sort state from a route query object.
 * Honors the legacy `selectedTag` parameter when `tags` is absent.
 *
 * @param {Record<string, unknown>} query
 * @param {Object} config
 * @param {string} config.defaultSortField
 * @param {string} config.defaultSortOrder
 * @param {Set<string>} config.validSortFields
 * @param {Set<string>} config.validSortOrders
 * @param {Set<string>} [config.validArticleTypes]
 * @returns {{ searchQuery: string, selectedTypes: string[], selectedYears: string[], selectedTags: string[], sortOption: string, sortOrder: string }}
 */
export function readHubStateFromQuery(
  query = {},
  { defaultSortField, defaultSortOrder, validSortFields, validSortOrders, validArticleTypes }
) {
  const searchQuery = typeof query.q === "string" ? query.q : "";
  const rawTypes = parseQueryList(query.type);
  const selectedTypes = validArticleTypes ? rawTypes.filter((type) => validArticleTypes.has(type)) : rawTypes;
  const selectedYears = parseQueryList(query.year).filter((year) => YEAR_PATTERN.test(year));

  const tagsFromQuery = parseQueryList(query.tags);
  const legacyTags = parseQueryList(query.selectedTag);
  const selectedTags = tagsFromQuery.length > 0 ? tagsFromQuery : legacyTags;

  const sortParam = typeof query.sort === "string" ? query.sort : "";
  const sortOption = validSortFields.has(sortParam) ? sortParam : defaultSortField;

  const orderParam = typeof query.order === "string" ? query.order : "";
  const sortOrder = validSortOrders.has(orderParam) ? orderParam : defaultSortOrder;

  return {
    searchQuery,
    selectedTypes,
    selectedYears,
    selectedTags,
    sortOption,
    sortOrder,
  };
}

/**
 * Builds a minimal route query object from hub state, omitting default values.
 *
 * @param {Object} state
 * @param {string} state.searchQuery
 * @param {string[]} [state.selectedTypes]
 * @param {string[]} state.selectedYears
 * @param {string[]} state.selectedTags
 * @param {string} state.sortOption
 * @param {string} state.sortOrder
 * @param {Object} defaults
 * @param {string} defaults.defaultSortField
 * @param {string} defaults.defaultSortOrder
 * @returns {Record<string, string>}
 */
export function buildHubQueryFromState(state, { defaultSortField, defaultSortOrder }) {
  const query = {};
  const trimmedSearch = state.searchQuery.trim();
  if (trimmedSearch) {
    query.q = trimmedSearch;
  }
  if (Array.isArray(state.selectedTypes) && state.selectedTypes.length > 0) {
    query.type = state.selectedTypes.join(",");
  }
  if (state.selectedYears.length > 0) {
    query.year = state.selectedYears.join(",");
  }
  if (state.selectedTags.length > 0) {
    query.tags = state.selectedTags.join(",");
  }
  if (state.sortOption && state.sortOption !== defaultSortField) {
    query.sort = state.sortOption;
  }
  if (state.sortOrder && state.sortOrder !== defaultSortOrder) {
    query.order = state.sortOrder;
  }
  return query;
}

/**
 * Replaces the current route query with the serialized hub state when it differs from the URL.
 *
 * @param {Object} params
 * @param {{ replace?: Function } | undefined} params.router
 * @param {{ query?: Record<string, unknown> } | undefined} params.route
 * @param {Object} params.state
 * @param {{ defaultSortField: string, defaultSortOrder: string }} params.defaults
 */
export function syncHubQueryWithRouter({ router, route, state, defaults }) {
  if (!router?.replace) {
    return;
  }
  const nextQuery = buildHubQueryFromState(state, defaults);
  const currentQuery = route?.query || {};
  if (normalizeQueryForComparison(currentQuery) === normalizeQueryForComparison(nextQuery)) {
    return;
  }
  router.replace({ query: nextQuery });
}
