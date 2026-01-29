/**
 * GuardianAPI - Production-ready wrapper for The Guardian Content API.
 * Supports caching (LRU), rate limiting (bottleneck), hooks, validation, and pagination.
 * @see https://open-platform.theguardian.com/documentation/
 */

import Bottleneck from 'bottleneck';
import { LRUCache } from 'lru-cache';
import type { LRUCache as LRUCacheType } from 'lru-cache';

import {
  DEFAULT_BASE_URL,
  DEFAULT_CACHE_MAX_SIZE,
  DEFAULT_CACHE_TTL_MS,
  DEFAULT_RATE_LIMIT_MIN_TIME_MS,
  DEFAULT_RATE_LIMIT_MAX_CONCURRENT,
  DEFAULT_TIMEOUT_MS,
} from './constants';
import { GuardianAuthError } from './errors';
import type {
  GuardianAPIConfig,
  GuardianContentResponse,
  GuardianEditionsResponse,
  GuardianPillarsResponse,
  GuardianSearchResponse,
  GuardianSectionsResponse,
  GuardianSingleTagResponse,
  GuardianTagsResponse,
  ContentOptions,
  EditionsOptions,
  PillarsOptions,
  SearchOptions,
  SectionsOptions,
  TagsOptions,
} from './types';
import { buildQueryString, request } from './utils/request';
import { validateNonEmptyString, validateSearchOptions } from './utils/validate';

/** Cache key = path + query string without api-key to avoid exposing key in cache. */
function cacheKey(baseUrl: string, path: string, params: Record<string, unknown>): string {
  const q = buildQueryString(params, '');
  const pathNorm = path.startsWith('/') ? path : `/${path}`;
  const sep = pathNorm.includes('?') ? '&' : '?';
  return `${baseUrl}${pathNorm}${sep}${q || ''}`;
}

export class GuardianAPI {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly cacheEnabled: boolean;
  private readonly cache: LRUCacheType<string, Record<string, unknown>>;
  private readonly limiter: Bottleneck | null;
  private readonly logger?: GuardianAPIConfig['logger'];
  private readonly onRequest?: GuardianAPIConfig['onRequest'];
  private readonly onResponse?: GuardianAPIConfig['onResponse'];

  /**
   * Create a Guardian API client.
   * @param config - API key (string) or config object { apiKey, baseUrl?, timeout?, cache?, cacheTtlMs?, cacheMaxSize?, rateLimit?, rateLimitMinTimeMs?, logger?, onRequest?, onResponse? }
   * @example
   * const api = new GuardianAPI('your-api-key');
   * const api = new GuardianAPI({ apiKey: process.env.GUARDIAN_API_KEY!, timeout: 15000, cache: true });
   */
  constructor(config: string | GuardianAPIConfig) {
    const opts: GuardianAPIConfig =
      typeof config === 'string' ? { apiKey: config } : config;

    if (typeof opts?.apiKey !== 'string' || !opts?.apiKey?.trim()) {
      throw new GuardianAuthError('GuardianAPI requires a non-empty string API key.');
    }
    this.apiKey = opts.apiKey.trim();
    this.baseUrl = opts.baseUrl ?? DEFAULT_BASE_URL;
    this.timeoutMs = opts.timeout ?? DEFAULT_TIMEOUT_MS;
    this.logger = opts.logger;
    this.onRequest = opts.onRequest;
    this.onResponse = opts.onResponse;

    this.cacheEnabled = opts.cache !== false;
    this.cache = new LRUCache<string, Record<string, unknown>>({
      max: opts.cacheMaxSize ?? DEFAULT_CACHE_MAX_SIZE,
      ttl: opts.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS,
    });

    if (opts.rateLimit !== false) {
      this.limiter = new Bottleneck({
        maxConcurrent: DEFAULT_RATE_LIMIT_MAX_CONCURRENT,
        minTime: opts.rateLimitMinTimeMs ?? DEFAULT_RATE_LIMIT_MIN_TIME_MS,
      });
    } else {
      this.limiter = null;
    }
  }

  /**
   * Internal request: cache lookup, rate limit, hooks, then request.
   */
  private async _request<T = unknown>(
    path: string,
    params: Record<string, unknown> = {}
  ): Promise<T> {
    const key = cacheKey(this.baseUrl, path, params);
    if (this.cacheEnabled) {
      const cached = this.cache.get(key);
      if (cached !== undefined) {
        this.logger?.debug?.('GuardianAPI cache hit', path);
        return cached as T;
      }
    }

    // Build the full URL for the request
    const pathNorm = path.startsWith('/') ? path : `/${path}`;
    const sep = path.includes('?') ? '&' : '?';
    const queryWithKey = buildQueryString(params, this.apiKey) || buildQueryString({}, this.apiKey);
    const url = `${this.baseUrl}${pathNorm}${sep}${queryWithKey}`;

    // Build a safe URL for the hook (masking the API key)
    // We assume the API key is passed via the 'api-key' query param
    const querySafe = buildQueryString(params, ''); // Empty string for apiKey excludes it
    const urlSafe = `${this.baseUrl}${pathNorm}${sep}${querySafe}`;

    // Invoke hook with the SAFE URL
    await this.onRequest?.(urlSafe, { method: 'GET', headers: { Accept: 'application/json' } });

    const doFetch = () =>
      request<T>(path, params, {
        baseUrl: this.baseUrl,
        apiKey: this.apiKey,
        timeoutMs: this.timeoutMs,
      });

    const result = this.limiter ? await this.limiter.schedule(doFetch) : await doFetch();
    this.onResponse?.(url, result);
    if (this.cacheEnabled) this.cache.set(key, result as Record<string, unknown>);
    return result;
  }

  /**
   * Search for content.
   * @param query - Search term (optional)
   * @param options - Page, pageSize (max 200), fromDate, toDate, tag, section, showFields, etc.
   * @returns Promise with response containing response.results, response.total, response.pages
   * @example
   * const data = await api.search('climate change', { pageSize: 10, showFields: 'all' });
   */
  async search(
    query: string = '',
    options: SearchOptions = {}
  ): Promise<GuardianSearchResponse> {
    validateSearchOptions(options as Record<string, unknown>);
    const params = { ...options };
    if (query) params.q = query;
    return this._request<GuardianSearchResponse>('/search', params);
  }

  /**
   * Iterate over all pages of search results (async generator).
   * @param query - Search term (optional)
   * @param options - pageSize (max 200), fromDate, toDate, etc. (page is ignored; generator controls pages)
   * @yields Each page response
   * @example
   * for await (const page of api.searchAll('brexit', { pageSize: 50 })) {
   *   console.log(page.response?.results?.length);
   * }
   */
  async *searchAll(
    query: string = '',
    options: SearchOptions = {}
  ): AsyncGenerator<GuardianSearchResponse, void, undefined> {
    validateSearchOptions(options as Record<string, unknown>);
    const opts = { ...options };
    delete (opts as Record<string, unknown>).page;
    let page = 1;
    let totalPages = 1;
    do {
      const res = await this.search(query, { ...opts, page });
      yield res;
      totalPages = res.response?.pages ?? 1;
      page++;
    } while (page <= totalPages);
  }

  /**
   * Get a single content item by ID/path.
   * @param itemId - Content path (e.g. 'world/2023/oct/01/example' or '/world/2023/oct/01/example')
   * @param options - showFields, showTags, showSection, etc.
   * @returns Promise with response.content
   */
  async getContent(
    itemId: string,
    options: ContentOptions = {}
  ): Promise<GuardianContentResponse> {
    validateNonEmptyString(itemId, 'itemId');
    const path = itemId.startsWith('/') ? itemId : `/${itemId}`;
    return this._request<GuardianContentResponse>(path, options as Record<string, unknown>);
  }

  /**
   * Fetch tags.
   * @param options - type, q, page, pageSize
   */
  async getTags(options: TagsOptions = {}): Promise<GuardianTagsResponse> {
    return this._request<GuardianTagsResponse>('/tags', options as Record<string, unknown>);
  }

  /**
   * Fetch a single tag by ID.
   * @param tagId - Tag ID (e.g. 'sport/rugbyunion' or path segment)
   * @param options - Optional query params
   */
  async getSingleTag(
    tagId: string,
    options: Record<string, unknown> = {}
  ): Promise<GuardianSingleTagResponse> {
    validateNonEmptyString(tagId, 'tagId');
    const segment = tagId.replace(/^\//, '');
    const path = segment.startsWith('tags/') ? `/${segment}` : `/tags/${segment}`;
    return this._request<GuardianSingleTagResponse>(path, options);
  }

  /**
   * Fetch available sections.
   */
  async getSections(options: SectionsOptions = {}): Promise<GuardianSectionsResponse> {
    return this._request<GuardianSectionsResponse>('/sections', options as Record<string, unknown>);
  }

  /**
   * Fetch editions.
   */
  async getEditions(options: EditionsOptions = {}): Promise<GuardianEditionsResponse> {
    return this._request<GuardianEditionsResponse>('/editions', options as Record<string, unknown>);
  }

  /**
   * Fetch pillars (Guardian API pillars endpoint).
   */
  async getPillars(options: PillarsOptions = {}): Promise<GuardianPillarsResponse> {
    return this._request<GuardianPillarsResponse>('/pillars', options as Record<string, unknown>);
  }
}

export { DEFAULT_BASE_URL as BASE_URL } from './constants';
export type { GuardianAPIConfig, GuardianSearchResponse, GuardianContentResponse } from './types';
export {
  GuardianError,
  GuardianAuthError,
  GuardianRateLimitError,
  GuardianTimeoutError,
  GuardianAPIError,
  GuardianValidationError,
} from './errors';
