/**
 * Custom error hierarchy for Guardian API wrapper.
 * Enables callers to handle auth, rate limit, and validation errors specifically.
 */

export class GuardianError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly cause?: Error;

  constructor(
    message: string,
    options?: { cause?: Error; status?: number; code?: string }
  ) {
    super(message);
    this.name = 'GuardianError';
    Object.setPrototypeOf(this, GuardianError.prototype);
    if (options?.cause) this.cause = options.cause;
    if (options?.status != null) this.status = options.status;
    if (options?.code) this.code = options.code;
  }
}

/** Thrown when API key is invalid, missing, or API returns 401. */
export class GuardianAuthError extends GuardianError {
  constructor(message: string = 'Invalid or missing API key', cause?: Error) {
    super(message, { 
      cause,
      status: 401, 
      code: 'AUTH_ERROR' 
    });
    this.name = 'GuardianAuthError';
    Object.setPrototypeOf(this, GuardianAuthError.prototype);
  }
}

/** Thrown when API returns 429 or rate limiter rejects. */
export class GuardianRateLimitError extends GuardianError {
  readonly retryAfter?: number;

  constructor(
    message: string = 'Rate limit exceeded',
    options?: { cause?: Error; retryAfter?: number }
  ) {
    super(message, {
      cause: options?.cause,
      status: 429,
      code: 'RATE_LIMIT'
    });
    this.name = 'GuardianRateLimitError';
    Object.setPrototypeOf(this, GuardianRateLimitError.prototype);
    if (options?.retryAfter != null) this.retryAfter = options.retryAfter;
  }
}

/** Thrown when request times out (AbortController). */
export class GuardianTimeoutError extends GuardianError {
  constructor(message: string = 'Request timed out', cause?: Error) {
    super(message, { cause, code: 'TIMEOUT' });
    this.name = 'GuardianTimeoutError';
    Object.setPrototypeOf(this, GuardianTimeoutError.prototype);
  }
}

/** Thrown when API returns response.status === 'error' or non-2xx. */
export class GuardianAPIError extends GuardianError {
  constructor(
    message: string,
    options?: { cause?: Error; status?: number; code?: string }
  ) {
    super(message, options);
    this.name = 'GuardianAPIError';
    Object.setPrototypeOf(this, GuardianAPIError.prototype);
  }
}

/** Thrown when input validation fails (e.g. invalid date, page). */
export class GuardianValidationError extends GuardianError {
  constructor(message: string, options?: { cause?: Error; code?: string }) {
    super(message, { ...options, code: options?.code ?? 'VALIDATION_ERROR' });
    this.name = 'GuardianValidationError';
    Object.setPrototypeOf(this, GuardianValidationError.prototype);
  }
}
