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
    // Everything but the build assets and the image optimizer, which answer missing files with plain text.
    // `/static/` stays in: a missing file there renders the full 404 page, which needs the policy.
    '/((?!_next/static/|_next/image).*)',
  ],
};
