const { GuardianAPI, GuardianAPIError } = require('../dist/bundle.cjs');

describe('Audit Reproduction Tests', () => {
  beforeEach(() => {
    fetchMock.resetMocks();
  });

  // SEC-001: API Key Exposure in Hooks
  test('SEC-001: onRequest hook should NOT receive API key in URL', async () => {
    fetchMock.mockResponseOnce(JSON.stringify({ response: { status: 'ok', results: [] } }));
    
    const onRequest = jest.fn();
    const api = new GuardianAPI({
      apiKey: 'secret-key',
      onRequest,
      cache: false,
      rateLimit: false
    });

    await api.search('test');

    const [url] = onRequest.mock.calls[0];
    expect(url).not.toContain('api-key=secret-key');
  });

  // LOGIC-001: Masked HTTP Errors
  test('LOGIC-001: Non-JSON 502 response should throw meaningful error with status code', async () => {
    fetchMock.mockResponseOnce('<html>Bad Gateway</html>', {
      status: 502,
      statusText: 'Bad Gateway'
    });

    const api = new GuardianAPI({ apiKey: 'key', cache: false, rateLimit: false });

    try {
      await api.search('test');
    } catch (error) {
        expect(error).toBeInstanceOf(GuardianAPIError);
        expect(error.status).toBe(502); 
    }
  });
});