import { addInternalApiKeyToBody } from '../internal-api-key';

describe('lib/internal-api-key', () => {
  const originalApiKey = process.env.API_KEY;

  beforeEach(() => {
    process.env.API_KEY = 'test-api-key';
  });

  afterAll(() => {
    process.env.API_KEY = originalApiKey;
  });

  it('adds the key to a JSON string body', () => {
    const body = JSON.stringify({ operationName: 'Test', query: 'query Test { me { id } }', variables: { a: 1 } });
    expect(JSON.parse(addInternalApiKeyToBody(body) as string)).toEqual({
      operationName: 'Test',
      query: 'query Test { me { id } }',
      variables: { a: 1 },
      ['api_key']: 'test-api-key',
    });
  });

  it('serializes a plain object body with the key', () => {
    expect(JSON.parse(addInternalApiKeyToBody({ user: { email: 'x' } }) as string)).toEqual({
      user: { email: 'x' },
      ['api_key']: 'test-api-key',
    });
  });

  it('serializes a plain object body without the key when there is no API key', () => {
    delete process.env.API_KEY;
    expect(addInternalApiKeyToBody({ a: 1 })).toBe('{"a":1}');
    expect(addInternalApiKeyToBody('{"a":1}')).toBe('{"a":1}');
  });

  it('leaves other bodies unchanged', () => {
    expect(addInternalApiKeyToBody(undefined)).toBeUndefined();
    expect(addInternalApiKeyToBody('not json')).toBe('not json');
    expect(addInternalApiKeyToBody('[{"query":"{ a }"}]')).toBe('[{"query":"{ a }"}]');
    const formData = new FormData();
    expect(addInternalApiKeyToBody(formData)).toBe(formData);
  });
});
