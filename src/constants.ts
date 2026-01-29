/**
 * Default configuration and param mapping for The Guardian Content API.
 * @see https://open-platform.theguardian.com/documentation/
 */

export const DEFAULT_BASE_URL = 'https://content.guardianapis.com';

export const DEFAULT_TIMEOUT_MS = 10_000;

export const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export const DEFAULT_CACHE_MAX_SIZE = 100;

export const DEFAULT_RATE_LIMIT_MAX_CONCURRENT = 1;

export const DEFAULT_RATE_LIMIT_MIN_TIME_MS = 5000; // 12 req/min ≈ 1 per 5s

/** Maps camelCase option keys to Guardian API query param names. */
export const SEARCH_PARAM_MAP: Record<string, string> = {
  page: 'page',
  pageSize: 'page-size',
  fromDate: 'from-date',
  toDate: 'to-date',
  tag: 'tag',
  section: 'section',
  showFields: 'show-fields',
  orderBy: 'order-by',
  useDate: 'use-date',
  'show-tags': 'show-tags',
  'show-section': 'show-section',
  'show-blocks': 'show-blocks',
  'show-elements': 'show-elements',
  'show-references': 'show-references',
  'show-fields': 'show-fields',
  lang: 'lang',
  ids: 'ids',
};
