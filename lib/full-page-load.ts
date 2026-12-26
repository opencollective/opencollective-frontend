import { isAssetError } from 'next/dist/client/route-loader';
import Router from 'next/router';

import { IgnorableError } from './errors';

/**
 * Paths served by another application on the same domain (routed there by the
 * Cloudflare worker). Client-side navigation would render this app's own page
 * for them, so they always get a full page load.
 */
const FULL_PAGE_LOAD_PATHS = new Set<string>(['/phpfoundation', '/phpfoundation/contributors']);

export const requiresFullPageLoad = (url: string): boolean => {
  const { pathname } = new URL(url, 'https://opencollective.com');
  return FULL_PAGE_LOAD_PATHS.has(pathname.replace(/\/+$/, '').toLowerCase());
};

/** `routeChangeStart` handler: leaves the app for these paths and aborts the client-side navigation */
export const forceFullPageLoad = (url: string) => {
  // No page matches such a path
  if (url.startsWith('//')) {
    Router.events.emit('routeChangeError'); // Stops the NProgress indicator
    throw new IgnorableError(`Invalid path ${url}`);
  }
  if (requiresFullPageLoad(url)) {
    window.location.assign(url);
    Router.events.emit('routeChangeError'); // Stops the NProgress indicator if the user cancels the page unload
    throw new IgnorableError(`Full page load for ${url}`);
  }
};

const SAME_URL_RELOAD_KEY = 'oc-same-url-reload';
const SAME_URL_RELOAD_COOLDOWN_MS = 30_000;

/**
 * `routeChangeError` handler. When a client-side navigation fails to load the page code or data (usually
 * because a new version was deployed since the tab was opened), Next.js falls back to a full page load of
 * the target URL. If the target is the current URL, Next.js refuses to do it (to avoid refresh loops) and
 * throws "Invariant: attempted to hard navigate to the same URL", so clicking the link does nothing.
 * Reload the page instead, at most once per URL within a short window to avoid loops.
 */
export const reloadOnFailedSameUrlNavigation = (err: Error & { cancelled?: boolean }, url: string) => {
  if (!err || err.cancelled || !isAssetError(err) || !url || url !== Router.router?.asPath) {
    return;
  }

  try {
    const lastReload = JSON.parse(window.sessionStorage.getItem(SAME_URL_RELOAD_KEY) || 'null');
    if (lastReload?.url === url && Date.now() - lastReload.time < SAME_URL_RELOAD_COOLDOWN_MS) {
      return;
    }
    window.sessionStorage.setItem(SAME_URL_RELOAD_KEY, JSON.stringify({ url, time: Date.now() }));
  } catch {
    // Session storage can be unavailable (private browsing, blocked storage); reloading is still the best option
  }

  Router.reload();
};
