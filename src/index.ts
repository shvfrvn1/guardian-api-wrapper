/**
 * guardian-api-wrapper - Production-ready Guardian Content API client.
 * @see https://open-platform.theguardian.com/documentation/
 */

export { GuardianAPI, BASE_URL } from './GuardianAPI';
export { GuardianAPI as default } from './GuardianAPI';
export type { GuardianAPIConfig, GuardianSearchResponse, GuardianContentResponse } from './GuardianAPI';
export {
  GuardianError,
  GuardianAuthError,
  GuardianRateLimitError,
  GuardianTimeoutError,
  GuardianAPIError,
  GuardianValidationError,
} from './errors';
export type {
  SearchOptions,
  ContentOptions,
  TagsOptions,
  SectionsOptions,
  EditionsOptions,
  PillarsOptions,
  GuardianAPIResponse,
  ResponseContent,
  ResponseTag,
  ResponseSection,
  ResponseEdition,
  ResponsePillar,
  Logger,
  OnRequestHook,
  OnResponseHook,
} from './types';
export { DEFAULT_BASE_URL } from './constants';
