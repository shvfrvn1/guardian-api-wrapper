/**
 * TypeScript types for The Guardian Content API responses and options.
 * @see https://open-platform.theguardian.com/documentation/
 */

/** Logger interface (e.g. winston-compatible: .info, .warn, .error). */
export interface Logger {
  info?(msg: string, ...args: unknown[]): void;
  warn?(msg: string, ...args: unknown[]): void;
  error?(msg: string, ...args: unknown[]): void;
  debug?(msg: string, ...args: unknown[]): void;
}

/** Hook called before each request. Receives URL; must not mutate. */
export type OnRequestHook = (url: string, options: RequestInit) => void | Promise<void>;

/** Hook called after each successful response. Receives URL and parsed body. */
export type OnResponseHook = (url: string, data: unknown) => void | Promise<void>;

/** Constructor config for GuardianAPI. */
export interface GuardianAPIConfig {
  /** API key from https://open-platform.theguardian.com/access/ (required). */
  apiKey: string;
  /** Base URL (default: https://content.guardianapis.com). */
  baseUrl?: string;
  /** Request timeout in ms (default: 10000). Uses AbortController. */
  timeout?: number;
  /** Enable response caching. Default true. */
  cache?: boolean;
  /** Cache TTL in ms (default: 5 * 60 * 1000). */
  cacheTtlMs?: number;
  /** Max cache entries (default: 100). */
  cacheMaxSize?: number;
  /** Enable rate limiting (default: true). */
  rateLimit?: boolean;
  /** Min time between requests in ms (default: 5000 for ~12 req/min). */
  rateLimitMinTimeMs?: number;
  /** Optional logger (no console.log; use this for logging). */
  logger?: Logger;
  /** Optional hook before each request. */
  onRequest?: OnRequestHook;
  /** Optional hook after each successful response. */
  onResponse?: OnResponseHook;
}

// --- Options (camelCase -> API kebab-case) ---

export interface SearchOptions {
  page?: number;
  pageSize?: number;
  fromDate?: string;
  toDate?: string;
  tag?: string | string[];
  section?: string | string[];
  showFields?: string | string[];
  orderBy?: string;
  useDate?: string;
  lang?: string;
  ids?: string | string[];
  [key: string]: string | number | string[] | undefined;
}

export interface ContentOptions {
  showFields?: string | string[];
  showTags?: boolean | string;
  showSection?: boolean | string;
  [key: string]: string | number | boolean | string[] | undefined;
}

export interface TagsOptions {
  q?: string;
  type?: string;
  page?: number;
  pageSize?: number;
  [key: string]: string | number | undefined;
}

export interface SectionsOptions {
  q?: string;
  [key: string]: string | number | undefined;
}

export type EditionsOptions = SectionsOptions;
export type PillarsOptions = SectionsOptions;

// --- API response shapes (refined from Guardian API) ---

export interface ResponseContent {
  id: string;
  type: string;
  sectionId?: string;
  sectionName?: string;
  webPublicationDate?: string;
  webTitle: string;
  webUrl?: string;
  apiUrl?: string;
  fields?: Record<string, string>;
  tags?: Array<{ id: string; type: string; webTitle: string; webUrl?: string }>;
  [key: string]: unknown;
}

export interface ResponseTag {
  id: string;
  type: string;
  webTitle: string;
  webUrl?: string;
  apiUrl?: string;
  [key: string]: unknown;
}

export interface ResponseSection {
  id: string;
  webTitle: string;
  webUrl?: string;
  apiUrl?: string;
  [key: string]: unknown;
}

export interface ResponseEdition {
  id: string;
  webTitle: string;
  [key: string]: unknown;
}

export interface ResponsePillar {
  id: string;
  webTitle: string;
  [key: string]: unknown;
}

/** Generic Guardian API response envelope. */
export interface GuardianAPIResponse<T = unknown> {
  response?: {
    status?: string;
    total?: number;
    pageSize?: number;
    currentPage?: number;
    pages?: number;
    results?: T[];
    content?: T;
    userTier?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export type GuardianSearchResponse = GuardianAPIResponse<ResponseContent>;
export type GuardianContentResponse = GuardianAPIResponse<ResponseContent>;
export type GuardianTagsResponse = GuardianAPIResponse<ResponseTag>;
export type GuardianSectionsResponse = GuardianAPIResponse<ResponseSection>;
export type GuardianEditionsResponse = GuardianAPIResponse<ResponseEdition>;
export type GuardianPillarsResponse = GuardianAPIResponse<ResponsePillar>;
export type GuardianSingleTagResponse = GuardianAPIResponse<ResponseTag>;
