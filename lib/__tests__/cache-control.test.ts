import type { IncomingMessage, ServerResponse } from 'http';

import { getPageCacheControl, NO_STORE_CACHE_CONTROL, setPageCacheControl } from '../cache-control';

jest.mock('../i18n/supported-languages', () => ['en', 'fr']);

const SESSION_COOKIES = { accessTokenPayload: 'payload', accessTokenSignature: 'signature' };

const makeRequest = ({
  cookies = {},
  url = '/test-collective',
}: { cookies?: Record<string, string>; url?: string } = {}) =>
  ({
    url,
    headers: { host: 'localhost:3000', 'accept-language': 'en' },
    cookies,
  }) as unknown as IncomingMessage & { cookies: Record<string, string> };

const makeResponse = (initialHeaders: Record<string, string> = {}) => {
  const headers: Record<string, string> = { ...initialHeaders };
  return {
    headers,
    getHeader: (key: string) => headers[key],
    setHeader: (key: string, value: string) => {
      headers[key] = value;
    },
  } as unknown as Pick<ServerResponse, 'getHeader' | 'setHeader'> & { headers: Record<string, string> };
};

const options = { publicCacheControl: 'public, s-maxage=300', nonEnglishCacheControl: 'no-store, no-cache, max-age=0' };

describe('lib/cache-control', () => {
  describe('getPageCacheControl', () => {
    it('returns the public header for anonymous requests', () => {
      expect(getPageCacheControl(makeRequest(), options)).toBe('public, s-maxage=300');
    });

    it('returns a private, non-storable header for requests with session cookies', () => {
      const cacheControl = getPageCacheControl(makeRequest({ cookies: SESSION_COOKIES }), options);
      expect(cacheControl).toBe(NO_STORE_CACHE_CONTROL);
      expect(cacheControl).not.toContain('public');
      expect(cacheControl).not.toContain('s-maxage');
    });

    it('returns a private header for requests with session cookies in another language', () => {
      const req = makeRequest({ cookies: SESSION_COOKIES, url: '/test-collective?language=fr' });
      expect(getPageCacheControl(req, options)).toBe(NO_STORE_CACHE_CONTROL);
    });

    it('returns the non-English header for anonymous requests in another language', () => {
      const req = makeRequest({ url: '/test-collective?language=fr' });
      expect(getPageCacheControl(req, options)).toBe('no-store, no-cache, max-age=0');
      expect(getPageCacheControl(req, { publicCacheControl: 'public, s-maxage=300' })).toBeNull();
    });

    it('ignores incomplete session cookies, as pages are then rendered without a session', () => {
      const req = makeRequest({ cookies: { accessTokenPayload: 'payload' } });
      expect(getPageCacheControl(req, options)).toBe('public, s-maxage=300');
    });
  });

  describe('setPageCacheControl', () => {
    it('sets the public header and varies on cookies for anonymous requests', () => {
      const res = makeResponse();
      setPageCacheControl(makeRequest(), res, options);
      expect(res.headers['Cache-Control']).toBe('public, s-maxage=300');
      expect(res.headers['Vary']).toBe('Cookie');
    });

    it('sets a private header for requests with session cookies', () => {
      const res = makeResponse();
      setPageCacheControl(makeRequest({ cookies: SESSION_COOKIES }), res, options);
      expect(res.headers['Cache-Control']).toBe(NO_STORE_CACHE_CONTROL);
      expect(res.headers['Cache-Control']).not.toContain('public');
      expect(res.headers['Cache-Control']).not.toContain('s-maxage');
    });

    it('keeps the existing Vary values', () => {
      const res = makeResponse({ Vary: 'Host' });
      setPageCacheControl(makeRequest(), res, options);
      expect(res.headers['Vary']).toBe('Host, Cookie');

      setPageCacheControl(makeRequest(), res, options);
      expect(res.headers['Vary']).toBe('Host, Cookie');
    });

    it('does not set any header when there is no value for the request', () => {
      const res = makeResponse();
      setPageCacheControl(makeRequest({ url: '/test-collective?language=fr' }), res, {
        publicCacheControl: 'public, s-maxage=300',
      });
      expect(res.headers).toEqual({});
    });
  });
});
