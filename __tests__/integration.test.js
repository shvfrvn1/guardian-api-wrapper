/**
 * Optional integration tests against the real Guardian API.
 * Run only when GUARDIAN_API_KEY is set.
 */
const { GuardianAPI } = require('../dist/bundle.cjs');

const apiKey = process.env.GUARDIAN_API_KEY;
const describeIfKey = apiKey ? describe : describe.skip;

describeIfKey('GuardianAPI integration (real API)', () => {
  let api;

  beforeAll(() => {
    fetchMock.disableMocks();

    api = new GuardianAPI({
      apiKey,
      cache: false,
      rateLimit: false,
    });
  });

  it('search returns results', async () => {
    const data = await api.search('news', { pageSize: 2 });

    expect(data).toHaveProperty('response');
    expect(data.response.status).toBe('ok');
    expect(Array.isArray(data.response.results)).toBe(true);
    expect(data.response.results.length).toBeLessThanOrEqual(2);
  }, 15_000);

  it('getSections returns sections', async () => {
    const data = await api.getSections();

    expect(data).toHaveProperty('response');
    expect(data.response.status).toBe('ok');
    expect(Array.isArray(data.response.results)).toBe(true);
  }, 15_000);
});
