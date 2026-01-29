# Contributing to guardian-api-wrapper

Thank you for considering contributing. This document explains how to extend and contribute to the package.

## Development setup

1. Clone the repository and install dependencies:
   ```bash
   git clone https://github.com/shvfrvn1/guardian-api-wrapper.git
   cd guardian-api-wrapper
   npm install
   ```

2. Build and test:
   ```bash
   npm run build
   npm test
   npm run lint
   ```

3. **API key:** Use an environment variable (e.g. `GUARDIAN_API_KEY`) for integration tests. Never commit API keys.

## Project structure

- **`src/`** — TypeScript source.
  - `index.ts` — Public exports.
  - `GuardianAPI.ts` — Main client (cache, rate limit, hooks, methods).
  - `types.ts` — Interfaces and response types.
  - `errors.ts` — Custom error classes.
  - `constants.ts` — Defaults and param mapping.
  - `utils/request.ts` — `buildQueryString`, `request()` with timeout.
  - `utils/validate.ts` — Input validation (dates, page, pageSize).
- **`dist/`** — Build output (tsc + rollup). Not committed.
- **`__tests__/`** — Jest tests (jest-fetch-mock; require `dist/bundle.cjs` after build).

## Extending the package

### Adding a new API method

1. Add the method in `src/GuardianAPI.ts` using `this._request<T>(path, params)`.
2. Add options/response types in `src/types.ts` if needed.
3. Export from `src/index.ts`.
4. Add unit tests in `__tests__/GuardianAPI.test.js` (mock fetch, use `createTestClient()` for cache/rateLimit off).

### Adding a new error type

1. Define the class in `src/errors.ts` extending `GuardianError`.
2. Export from `src/errors.ts` and `src/index.ts`.
3. Use in `src/utils/request.ts` or validators where appropriate.
4. Add tests that expect the new error type.

### Changing defaults (cache, rate limit, timeout)

Edit `src/constants.ts` and/or the constructor in `src/GuardianAPI.ts`. Document in README.

### Hooks and logging

- **onRequest / onResponse:** Receives URL and (for onResponse) parsed data. Do not log the full URL in production if it contains the API key; log path only.
- **logger:** Optional; use a winston-compatible interface (`.info`, `.warn`, `.error`, `.debug`). No `console.log` in library code.

## Code style

- TypeScript strict mode. No `any` unless justified.
- Async/await only; no raw `.then()` in new code.
- SOLID: single responsibility (request in utils, validation in validate, errors in errors).
- Security: never expose API key in logs or cache keys (cache key is built without key).

## Pull requests

1. Create a branch, make changes, run `npm run build && npm test && npm run lint`.
2. Open a PR with a short description and reference any issue.
3. Ensure tests cover new behavior (success and error cases).

## Integration tests

For tests that call the real Guardian API (optional):

- Use an API key from an environment variable (e.g. `GUARDIAN_API_KEY`).
- Skip in CI if the env var is not set.
- Do not commit the key or log it.

Example:

```javascript
if (process.env.GUARDIAN_API_KEY) {
  it('integration: search returns results', async () => {
    const api = new GuardianAPI(process.env.GUARDIAN_API_KEY);
    const data = await api.search('news', { pageSize: 2 });
    expect(data.response?.results?.length).toBeLessThanOrEqual(2);
  });
}
```

## Versioning

The project follows [semantic versioning](https://semver.org/). Bump version in `package.json` when releasing (e.g. 1.1.0 → 1.2.0 for new features).
