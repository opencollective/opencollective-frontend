import * as Sentry from '@sentry/nextjs';

import sentryLib from '../../server/sentry';

describe('server/sentry', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('captureException does not leak the fingerprint and context to the shared scope', () => {
    const error = Object.assign(new Error('Something went wrong'), { statusCode: 500 });
    sentryLib.captureException(error, { query: { slug: 'test' }, pathname: '/test' });

    const scopeData = Sentry.getCurrentScope().getScopeData();
    expect(scopeData.fingerprint).toEqual([]);
    expect(scopeData.extra).not.toHaveProperty('statusCode');
    expect(scopeData.extra).not.toHaveProperty('query');
    expect(scopeData.extra).not.toHaveProperty('pathname');
  });

  it('captureMessage does not leak the context to the shared scope', () => {
    sentryLib.captureMessage('Hello', undefined, { query: { slug: 'test' }, pathname: '/test' });

    const scopeData = Sentry.getCurrentScope().getScopeData();
    expect(scopeData.extra).not.toHaveProperty('query');
    expect(scopeData.extra).not.toHaveProperty('url');
  });
});
