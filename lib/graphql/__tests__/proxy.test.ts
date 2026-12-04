import * as Sentry from '@sentry/nextjs';
import type { NextApiRequest, NextApiResponse } from 'next';

import { proxyGraphqlRequest } from '../proxy';

jest.mock('@sentry/nextjs', () => ({ captureMessage: jest.fn() }));

const makeReq = () =>
  ({
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer token', cookie: 'not-forwarded' },
    body: { query: '{ me { id } }' },
  }) as unknown as NextApiRequest;

const makeRes = () => {
  const res = {
    setHeader: jest.fn(),
    status: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
};

const mockFetchResponse = (status: number, body: string, contentType: string) => {
  const fetchMock = jest.fn().mockResolvedValue({
    status,
    text: jest.fn().mockResolvedValue(body),
    headers: new Headers({ 'content-type': contentType }),
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
};

describe('lib/graphql/proxy', () => {
  beforeEach(() => {
    process.env.API_URL = 'http://api.test';
    process.env.API_KEY = 'test-api-key';
    jest.mocked(Sentry.captureMessage).mockClear();
  });

  afterEach(() => {
    delete (global as { fetch?: typeof fetch }).fetch;
  });

  it('forwards the request and returns the JSON response', async () => {
    const fetchMock = mockFetchResponse(200, '{"data":{"me":{"id":"1"}}}', 'application/json');
    const res = makeRes();
    await proxyGraphqlRequest(makeReq(), res as unknown as NextApiResponse, 'v2');

    expect(fetchMock).toHaveBeenCalledWith('http://api.test/graphql/v2', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer token' },
      body: '{"query":"{ me { id } }","api_key":"test-api-key"}',
    });
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ data: { me: { id: '1' } } });
  });

  it('keeps the API key out of the URL and sends it in the body', async () => {
    const fetchMock = mockFetchResponse(200, '{"data":null}', 'application/json');
    await proxyGraphqlRequest(makeReq(), makeRes() as unknown as NextApiResponse, 'v1');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/graphql/v1');
    expect(url).not.toContain('test-api-key');
    expect(JSON.parse(init.body)).toEqual({ query: '{ me { id } }', ['api_key']: 'test-api-key' });
  });

  it('serializes bodies that cannot carry the key (batched array) as before', async () => {
    const fetchMock = mockFetchResponse(200, '[]', 'application/json');
    const req = { ...makeReq(), body: [{ query: '{ a }' }] } as unknown as NextApiRequest;
    await proxyGraphqlRequest(req, makeRes() as unknown as NextApiResponse, 'v2');

    expect(fetchMock.mock.calls[0][1].body).toBe('[{"query":"{ a }"}]');
  });

  it('returns a JSON GraphQL error with the upstream status when the API answers with an HTML error page', async () => {
    mockFetchResponse(403, '<!DOCTYPE html><html>Blocked</html>', 'text/html');
    const res = makeRes();
    await proxyGraphqlRequest(makeReq(), res as unknown as NextApiResponse, 'v1');

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/json');
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      errors: [
        {
          message: 'The API returned an unexpected response (HTTP 403)',
          extensions: { code: 'UPSTREAM_INVALID_RESPONSE', status: 403 },
        },
      ],
    });
    expect(Sentry.captureMessage).not.toHaveBeenCalled();
  });

  it('returns a 502 and reports to Sentry when a successful response is not JSON', async () => {
    mockFetchResponse(200, '<!DOCTYPE html><html></html>', 'text/html');
    const res = makeRes();
    await proxyGraphqlRequest(makeReq(), res as unknown as NextApiResponse, 'v2');

    expect(res.status).toHaveBeenCalledWith(502);
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1);
  });
});
