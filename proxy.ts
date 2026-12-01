import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import {
  fetchNestedAccountInfo,
  getNestedAccountRedirectPath,
  parseNestedAccountPath,
} from './lib/nested-account-redirect';

/**
 * Redirects `/:parentSlug/(events|projects)/:slug/...` when `:slug` is not actually a child of `:parentSlug`
 * (e.g. `/opensource/projects/stf/transactions` -> `/stf/transactions`).
 */
const handleNestedAccountRedirect = async (req: NextRequest) => {
  const nestedPath = parseNestedAccountPath(req.nextUrl.pathname);
  if (!nestedPath) {
    return null;
  }

  const account = await fetchNestedAccountInfo(nestedPath.slug);
  if (account === undefined) {
    return null; // API error: don't block the page
  }

  const redirectPath = getNestedAccountRedirectPath(nestedPath, account);
  if (!redirectPath) {
    return null;
  }

  const url = req.nextUrl.clone();
  url.pathname = redirectPath;
  return NextResponse.redirect(url);
};

// config file
// ts-unused-exports:disable-next-line
export async function proxy(req: NextRequest) {
  if (req.nextUrl.pathname === '/') {
    // Note: only need to check presence rootRedirectDashboard cookie, not its value
    const redirectToDashboard = req.cookies.get('rootRedirectDashboard');
    if (redirectToDashboard) {
      return NextResponse.redirect(new URL('/dashboard', req.url));
    }
    return NextResponse.next();
  }

  return (await handleNestedAccountRedirect(req)) || NextResponse.next();
}

// config file
// ts-unused-exports:disable-next-line
export const config = {
  matcher: [
    '/',
    '/:parentSlug/events/:slug/:path*',
    '/:parentSlug/projects/:slug/:path*',
    '/embed/:parentSlug/events/:slug/:path*',
    '/embed/:parentSlug/projects/:slug/:path*',
  ],
};
