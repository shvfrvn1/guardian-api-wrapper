/**
 * Unit tests for GuardianAPI. Uses jest-fetch-mock for HTTP.
 * Tests use cache: false, rateLimit: false for predictable fetch-only behavior.
 */
const {
  GuardianAPI,
  GuardianAuthError,
  GuardianValidationError,
  GuardianRateLimitError,
  GuardianAPIError,
} = require('../dist/bundle.cjs');

/** Create client with cache and rate limit disabled for direct fetch tests. */
function createTestClient(apiKey = 'key') {
  return new GuardianAPI({ apiKey, cache: false, rateLimit: false });
}

describe('GuardianAPI', () => {
  beforeEach(() => {
    fetchMock.resetMocks();
  });

  describe('constructor', () => {
    it('accepts a valid API key string', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ response: { status: 'ok', results: [], total: 0, currentPage: 1, pages: 0 } })
      );
      const api = new GuardianAPI('test-key');
      await api.search('test');
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/[?&]api-key=test-key/),
        expect.any(Object)
      );
    });

    it('accepts config object with baseUrl and timeout', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ response: { status: 'ok', results: [], total: 0, currentPage: 1, pages: 0 } })
      );
      const api = new GuardianAPI({
        apiKey: 'key',
        baseUrl: 'https://custom.example.com',
        timeout: 5000,
        cache: false,
        rateLimit: false,
      });
      await api.search('test');
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('https://custom.example.com/search'),
        expect.any(Object)
      );
    });

    it('trims whitespace from API key', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ response: { status: 'ok', results: [], total: 0, currentPage: 1, pages: 0 } })
      );
      const api = new GuardianAPI('  key  ');
      await api.search('test');
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/[?&]api-key=key/),
        expect.any(Object)
      );
    });

    it('throws GuardianAuthError if API key is not a string', () => {
      expect(() => new GuardianAPI(123)).toThrow(GuardianAuthError);
      expect(() => new GuardianAPI(null)).toThrow(GuardianAuthError);
      expect(() => new GuardianAPI(undefined)).toThrow(GuardianAuthError);
    });

    it('throws GuardianAuthError if API key is empty or whitespace', () => {
      expect(() => new GuardianAPI('')).toThrow(GuardianAuthError);
      expect(() => new GuardianAPI('   ')).toThrow(GuardianAuthError);
    });
  });

  describe('search', () => {
    it('calls /search with q and api-key', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({
          response: { status: 'ok', results: [], total: 0, currentPage: 1, pages: 0 },
        })
      );
      const api = createTestClient('my-key');
      await api.search('climate change');
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('content.guardianapis.com/search'),
        expect.any(Object)
      );
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/[?&]q=climate(%20|\+)change/),
        expect.any(Object)
      );
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/[?&]api-key=my-key/),
        expect.any(Object)
      );
    });

    it('passes options as query params (camelCase -> kebab-case)', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({
          response: { status: 'ok', results: [], total: 0, currentPage: 1, pages: 0 },
        })
      );
      const api = createTestClient();
      await api.search('test', { page: 2, pageSize: 10, fromDate: '2023-01-01', showFields: 'all' });
      const url = fetchMock.mock.calls[0][0];
      expect(url).toMatch(/[?&]page=2/);
      expect(url).toMatch(/[?&]page-size=10/);
      expect(url).toMatch(/[?&]from-date=2023-01-01/);
      expect(url).toMatch(/[?&]show-fields=all/);
    });

    it('returns parsed response on success', async () => {
      const body = {
        response: {
          status: 'ok',
          total: 1,
          currentPage: 1,
          pages: 1,
          results: [{ id: 'world/2023/oct/01/example', webTitle: 'Example' }],
        },
      };
      fetchMock.mockResponseOnce(JSON.stringify(body));
      const api = createTestClient();
      const data = await api.search('example');
      expect(data).toEqual(body);
    });

    it('throws GuardianAuthError on 401', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ message: 'Invalid API key' }),
        { status: 401 }
      );

      const api = createTestClient('bad-key');

      await expect(api.search('test')).rejects.toMatchObject({
        name: 'GuardianAuthError',
        message: expect.stringMatching(/Unauthorized|Invalid|API key/i),
      });
    });

    it('throws GuardianRateLimitError on 429', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ message: 'Rate limit exceeded' }),
        { status: 429 }
      );

      const api = createTestClient();

      await expect(api.search('test')).rejects.toMatchObject({
        name: 'GuardianRateLimitError',
        message: expect.stringMatching(/Rate limit/i),
      });
    });


    it('throws GuardianAPIError when response.response.status is error', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({
          response: { status: 'error', message: 'Query invalid' },
        }),
        { status: 200 }
      );

      const api = createTestClient();

      await expect(api.search('test')).rejects.toMatchObject({
        name: 'GuardianAPIError',
        message: expect.stringMatching(/Query invalid|Guardian API error/i),
      });
    });


    it('throws GuardianValidationError for invalid pageSize > 200', async () => {
      const api = createTestClient();
      await expect(api.search('test', { pageSize: 201 })).rejects.toThrow(GuardianValidationError);
      await expect(api.search('test', { pageSize: 201 })).rejects.toThrow(/pageSize|200/);
    });

    it('throws GuardianValidationError for invalid fromDate format', async () => {
      const api = createTestClient();
      await expect(api.search('test', { fromDate: 'not-a-date' })).rejects.toThrow(
        GuardianValidationError
      );
      await expect(api.search('test', { fromDate: 'not-a-date' })).rejects.toThrow(/YYYY-MM-DD/);
    });
  });

  describe('searchAll (async generator)', () => {
    it('yields one page when total pages is 1', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({
          response: { status: 'ok', results: [{ id: '1' }], total: 1, currentPage: 1, pages: 1 },
        })
      );
      const api = createTestClient();
      const pages = [];
      for await (const page of api.searchAll('test', { pageSize: 10 })) {
        pages.push(page);
      }
      expect(pages).toHaveLength(1);
      expect(pages[0].response.results).toHaveLength(1);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('yields multiple pages when total pages > 1', async () => {
      fetchMock
        .mockResponseOnce(
          JSON.stringify({
            response: {
              status: 'ok',
              results: [{ id: '1' }],
              total: 2,
              currentPage: 1,
              pages: 2,
            },
          })
        )
        .mockResponseOnce(
          JSON.stringify({
            response: {
              status: 'ok',
              results: [{ id: '2' }],
              total: 2,
              currentPage: 2,
              pages: 2,
            },
          })
        );
      const api = createTestClient();
      const pages = [];
      for await (const page of api.searchAll('test', { pageSize: 1 })) {
        pages.push(page);
      }
      expect(pages).toHaveLength(2);
      expect(pages[0].response.results[0].id).toBe('1');
      expect(pages[1].response.results[0].id).toBe('2');
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('getContent', () => {
    it('calls correct path with api-key', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({
          response: { status: 'ok', content: { id: 'world/2023/oct/01/example' } },
        })
      );
      const api = createTestClient();
      await api.getContent('world/2023/oct/01/example');
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/world/2023/oct/01/example'),
        expect.any(Object)
      );
    });

    it('accepts path with leading slash', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ response: { status: 'ok', content: {} } })
      );
      const api = createTestClient();
      await api.getContent('/world/2023/oct/01/example');
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/world/2023/oct/01/example'),
        expect.any(Object)
      );
    });

    it('passes options (e.g. showFields)', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ response: { status: 'ok', content: {} } })
      );
      const api = createTestClient();
      await api.getContent('world/2023/oct/01/example', { showFields: 'body,headline' });
      const url = fetchMock.mock.calls[0][0];
      expect(url).toMatch(/show-fields/);
    });

    it('throws GuardianValidationError if itemId is empty', async () => {
      const api = createTestClient();
      await expect(api.getContent('')).rejects.toThrow(GuardianValidationError);
      await expect(api.getContent('   ')).rejects.toThrow(GuardianValidationError);
    });
  });

  describe('getTags', () => {
    it('calls /tags with api-key', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ response: { status: 'ok', results: [] } })
      );
      const api = createTestClient();
      await api.getTags();
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/tags'),
        expect.any(Object)
      );
    });

    it('passes options', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ response: { status: 'ok', results: [] } })
      );
      const api = createTestClient();
      await api.getTags({ type: 'keyword', q: 'sport' });
      const url = fetchMock.mock.calls[0][0];
      expect(url).toMatch(/type=keyword/);
      expect(url).toMatch(/q=sport/);
    });
  });

  describe('getSingleTag', () => {
    it('calls /tags/{tagId} with api-key', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ response: { status: 'ok', content: { id: 'sport/rugbyunion' } } })
      );
      const api = createTestClient();
      await api.getSingleTag('sport/rugbyunion');
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/tags/sport/rugbyunion'),
        expect.any(Object)
      );
    });

    it('throws GuardianValidationError if tagId is empty', async () => {
      const api = createTestClient();
      await expect(api.getSingleTag('')).rejects.toThrow(GuardianValidationError);
    });
  });

  describe('getSections', () => {
    it('calls /sections with api-key', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ response: { status: 'ok', results: [] } })
      );
      const api = createTestClient();
      await api.getSections();
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/sections'),
        expect.any(Object)
      );
    });
  });

  describe('getEditions', () => {
    it('calls /editions with api-key', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ response: { status: 'ok', results: [] } })
      );
      const api = createTestClient();
      await api.getEditions();
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/editions'),
        expect.any(Object)
      );
    });
  });

  describe('getPillars', () => {
    it('calls /pillars with api-key', async () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ response: { status: 'ok', results: [] } })
      );
      const api = createTestClient();
      await api.getPillars();
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/pillars'),
        expect.any(Object)
      );
    });
  });

  describe('caching', () => {
    it('returns cached response on second identical request when cache enabled', async () => {
      const body = {
        response: { status: 'ok', results: [], total: 0, currentPage: 1, pages: 0 },
      };
      fetchMock.mockResponse(JSON.stringify(body));
      const api = new GuardianAPI({ apiKey: 'key', cache: true, rateLimit: false });
      await api.search('same-query');
      await api.search('same-query');
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('calls fetch twice when cache disabled', async () => {
      const body = {
        response: { status: 'ok', results: [], total: 0, currentPage: 1, pages: 0 },
      };
      fetchMock.mockResponse(JSON.stringify(body));
      const api = createTestClient();
      await api.search('same-query');
      await api.search('same-query');
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('error handling', () => {
    it('throws GuardianAPIError on network failure', async () => {
      fetchMock.mockRejectOnce(new Error('ENOTFOUND'));

      const api = createTestClient();

      await expect(api.search('test')).rejects.toMatchObject({
        name: 'GuardianAPIError',
        message: expect.stringMatching(/Network|ENOTFOUND/i),
      });
    });


    it('throws GuardianAPIError on invalid JSON response', async () => {
      fetchMock.mockResponseOnce('not json', { status: 200 });

      const api = createTestClient();

      await expect(api.search('test')).rejects.toMatchObject({
        name: 'GuardianAPIError',
        message: expect.stringMatching(/Invalid JSON/i),
      });
    });

  });
});
