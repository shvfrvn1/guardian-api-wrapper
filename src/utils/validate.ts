/**
 * Input validation for Guardian API wrapper.
 * Throws GuardianValidationError on invalid input.
 */

import { GuardianValidationError } from '../errors';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates ISO date string (YYYY-MM-DD).
 * @throws GuardianValidationError
 */
export function validateDate(value: unknown, paramName: string): asserts value is string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new GuardianValidationError(`${paramName} must be a non-empty string`);
  }
  if (!ISO_DATE_REGEX.test(value)) {
    throw new GuardianValidationError(`${paramName} must be YYYY-MM-DD, got: ${value}`);
  }
}

/**
 * Validates positive integer (e.g. page, pageSize).
 * @throws GuardianValidationError
 */
export function validatePositiveInt(value: unknown, paramName: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new GuardianValidationError(
      `${paramName} must be a positive integer, got: ${typeof value === 'number' ? value : typeof value}`
    );
  }
}

/**
 * Validates pageSize within Guardian API limit (max 200).
 * @throws GuardianValidationError
 */
export function validatePageSize(value: unknown, paramName: string = 'pageSize'): asserts value is number {
  validatePositiveInt(value, paramName);
  if ((value as number) > 200) {
    throw new GuardianValidationError(`${paramName} must be at most 200, got: ${value}`);
  }
}

/**
 * Validates non-empty string (e.g. itemId, apiKey).
 * @throws GuardianValidationError
 */
export function validateNonEmptyString(value: unknown, paramName: string): asserts value is string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new GuardianValidationError(`${paramName} must be a non-empty string`);
  }
}

/**
 * Validates options object for date range (fromDate, toDate).
 * @throws GuardianValidationError
 */
export function validateDateRange(options: { fromDate?: string; toDate?: string }): void {
  if (options.fromDate) validateDate(options.fromDate, 'fromDate');
  if (options.toDate) validateDate(options.toDate, 'toDate');
  if (options.fromDate && options.toDate && options.fromDate > options.toDate) {
    throw new GuardianValidationError('fromDate must be before or equal to toDate');
  }
}

/**
 * Validates search/list options (page, pageSize, dates).
 * @throws GuardianValidationError
 */
export function validateSearchOptions(options: Record<string, unknown>): void {
  if (options.page != null) validatePositiveInt(options.page, 'page');
  if (options.pageSize != null) validatePageSize(options.pageSize, 'pageSize');
  validateDateRange(options as { fromDate?: string; toDate?: string });
}
