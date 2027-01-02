/**
 * @jest-environment node
 */
import { unstable_doesMiddlewareMatch as doesMiddlewareMatch } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';

import type * as ProxyModuleExports from '../../proxy';

// `test/setup.ts` already loaded the environment
jest.mock('../../env', () => ({}));

type ProxyModule = typeof ProxyModuleExports;

const OVERRIDDEN_REQUEST_HEADER_PREFIX = 'x-middleware-request-';

/** Loads `proxy.ts` as if the server ran in `ocEnv`, as the policy is computed when the module loads */
const loadProxy = (ocEnv: string): ProxyModule => {
  const originalEnv = process.env.OC_ENV;
  process.env.OC_ENV = ocEnv;
  try {
    let proxyModule: ProxyModule;
    jest.isolateModules(() => {
      proxyModule = jest.requireActual('../../proxy');
    });
    return proxyModule;
  } finally {
    process.env.OC_ENV = originalEnv;
  }
};

const getForwardedNonce = (response: Response) => response.headers.get(`${OVERRIDDEN_REQUEST_HEADER_PREFIX}x-nonce`);

describe('proxy', () => {
  describe('Content Security Policy', () => {
    it('sets an enforced policy with a new nonce, and passes the nonce on to the page', () => {
      const { proxy } = loadProxy('production');
      const response = proxy(new NextRequest('https://opencollective.com/opencollective'));

      const policy = response.headers.get('Content-Security-Policy');
      const nonce = getForwardedNonce(response);
      expect(nonce).toMatch(/^[A-Za-z0-9+/]+=*$/);
      expect(policy).toContain(`script-src 'self' 'nonce-${nonce}'`);
      expect(policy).not.toContain('__OC_REQUEST_NONCE__');
      expect(response.headers.get('Content-Security-Policy-Report-Only')).toBeNull();
    });

    it('uses a different nonce for each request', () => {
      const { proxy } = loadProxy('production');
      const first = getForwardedNonce(proxy(new NextRequest('https://opencollective.com/')));
      const second = getForwardedNonce(proxy(new NextRequest('https://opencollective.com/')));
      expect(first).not.toEqual(second);
    });

    it('replaces a nonce sent by the client', () => {
      const { proxy } = loadProxy('production');
      const request = new NextRequest('https://opencollective.com/', { headers: { 'x-nonce': 'attacker-nonce' } });
      const response = proxy(request);

      expect(getForwardedNonce(response)).not.toEqual('attacker-nonce');
      expect(response.headers.get('Content-Security-Policy')).not.toContain('attacker-nonce');
    });

    it.each(['development', 'e2e', 'third-party-preview'])('only reports violations in %s', ocEnv => {
      const { proxy } = loadProxy(ocEnv);
      const response = proxy(new NextRequest('http://localhost:3000/'));

      const nonce = getForwardedNonce(response);
      expect(nonce).toBeTruthy();
      expect(response.headers.get('Content-Security-Policy')).toBeNull();
      expect(response.headers.get('Content-Security-Policy-Report-Only')).toContain(`'nonce-${nonce}'`);
    });

    it.each(['test', 'ci'])('sets no policy in %s, and drops a nonce sent by the client', ocEnv => {
      const { proxy } = loadProxy(ocEnv);
      const request = new NextRequest('http://localhost:3000/', { headers: { 'x-nonce': 'attacker-nonce' } });
      const response = proxy(request);

      expect(response.headers.get('Content-Security-Policy')).toBeNull();
      expect(response.headers.get('Content-Security-Policy-Report-Only')).toBeNull();
      expect(response.headers.get('x-middleware-override-headers')).not.toContain('x-nonce');
    });
  });

  describe('root redirect', () => {
    it('redirects / to the dashboard when the rootRedirectDashboard cookie is set', () => {
      const { proxy } = loadProxy('production');
      const request = new NextRequest('https://opencollective.com/', {
        headers: { cookie: 'rootRedirectDashboard=1' },
      });
      const response = proxy(request);

      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toBe('https://opencollective.com/dashboard');
    });

    it('does not redirect other pages', () => {
      const { proxy } = loadProxy('production');
      const request = new NextRequest('https://opencollective.com/opencollective', {
        headers: { cookie: 'rootRedirectDashboard=1' },
      });
      const response = proxy(request);

      expect(response.headers.get('location')).toBeNull();
      expect(response.headers.get('Content-Security-Policy')).toBeTruthy();
    });
  });

  describe('matcher', () => {
    const { config } = loadProxy('production');
    const matches = (url: string) => doesMiddlewareMatch({ config, url });

    it.each([
      '/',
      '/opencollective',
      '/opencollective/donate',
      '/dashboard/opencollective/expenses',
      '/api/robots',
      '/robots.txt',
      '/static-page-lookalike',
      '/staticPage',
      // Public files: a missing one renders the full 404 page
      '/static/images/opencollective-icon.png',
      '/static/does-not-exist',
      '/favicon.ico',
    ])('runs on %s', url => {
      expect(matches(url)).toBe(true);
    });

    it.each(['/_next/static/chunks/main.js', '/_next/image?url=%2Fstatic%2Fimages%2Flogo.png&w=64&q=75'])(
      'skips the build asset %s',
      url => {
        expect(matches(url)).toBe(false);
      },
    );
  });
});
