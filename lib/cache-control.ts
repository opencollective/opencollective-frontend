import type { IncomingMessage, ServerResponse } from 'http';

import { getRequestIntl } from './i18n/request';
import { getTokenFromCookie } from './auth';

/** For responses rendered for a logged-in user, which must not be stored by any cache */
export const NO_STORE_CACHE_CONTROL = 'no-store, no-cache, private, max-age=0';

type CacheControlOptions = {
  /** Header for anonymous requests in English, e.g. `public, s-maxage=300` */
  publicCacheControl: string;
  /** Header for anonymous requests in another language. Without it, no header is set for them. */
  nonEnglishCacheControl?: string;
};

type RequestWithCookies = IncomingMessage & { cookies?: Partial<Record<string, string>> };

/**
 * Returns the `Cache-Control` header of a server-rendered page (HTML or data JSON), or `null` to leave the default.
 * Pages are rendered with the session of the visitor, so only anonymous requests can be publicly cached.
 */
export function getPageCacheControl(req: RequestWithCookies, options: CacheControlOptions): string | null {
  if (getTokenFromCookie(req as Parameters<typeof getTokenFromCookie>[0])) {
    return NO_STORE_CACHE_CONTROL;
  } else if (getRequestIntl(req).locale !== 'en') {
    return options.nonEnglishCacheControl || null;
  } else {
    return options.publicCacheControl;
  }
}

/**
 * Sets the `Cache-Control` header from `getPageCacheControl`. As the header depends on the session and language
 * cookies, `Cookie` is added to the `Vary` header (keeping the values already set).
 */
export function setPageCacheControl(
  req: RequestWithCookies,
  res: Pick<ServerResponse, 'getHeader' | 'setHeader'>,
  options: CacheControlOptions,
): void {
  const cacheControl = getPageCacheControl(req, options);
  if (!cacheControl) {
    return;
  }

  res.setHeader('Cache-Control', cacheControl);

  const existingVary = res.getHeader('Vary');
  const varyValues = (Array.isArray(existingVary) ? existingVary.join(',') : String(existingVary ?? ''))
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
  if (!varyValues.some(value => value.toLowerCase() === 'cookie' || value === '*')) {
    res.setHeader('Vary', [...varyValues, 'Cookie'].join(', '));
  }
}
