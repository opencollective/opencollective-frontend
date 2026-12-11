import './env';

import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { CSP_NONCE_HEADER, getCSPHeader } from './server/content-security-policy';

// config file
// ts-unused-exports:disable-next-line
export function proxy(req: NextRequest) {
  // Note: only need to check presence rootRedirectDashboard cookie, not its value
  if (req.nextUrl.pathname === '/' && req.cookies.get('rootRedirectDashboard')) {
    return NextResponse.redirect(new URL('/dashboard', req.url));
  }

  // Never trust a nonce sent by the client
  const requestHeaders = new Headers(req.headers);
  requestHeaders.delete(CSP_NONCE_HEADER);

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const cspHeader = getCSPHeader(nonce);
  if (cspHeader) {
    requestHeaders.set(CSP_NONCE_HEADER, nonce);
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (cspHeader) {
    response.headers.set(cspHeader.key, cspHeader.value);
  }

  return response;
}

// config file
// ts-unused-exports:disable-next-line
export const config = {
  matcher: [
    // Every page and API route, but not the static assets: they don't run scripts. A missing file under
    // `/static/` renders the 404 page without a policy. `favicon` is for Vercel: our server answers it first.
    '/((?!_next/static/|_next/image|static/|favicon\\.).*)',
  ],
};
