import * as Sentry from '@sentry/nextjs';
import { pick } from 'lodash-es';
import type { NextApiRequest, NextApiResponse } from 'next';

import { addInternalApiKeyToBody } from '../internal-api-key';

const FORWARDED_HEADERS = [
  'accept',
  'content-type',
  'authorization',
  'user-agent',
  'accept-language',
  'x-two-factor-authentication',
];

const parseJson = (text: string): { ok: true; value: unknown } | { ok: false } => {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
};

/**
 * Forwards a GraphQL request to the API. Used by the `/api/graphql/*` Next.js routes, which only serve
 * requests that bypass the Cloudflare worker routing `/api` to the API (e.g. local dev, direct origin hostnames).
 *
 * When the API (or anything in front of it, like Cloudflare) answers with a non-JSON body (e.g. a 403 bot-protection
 * page or a 502/503 error page), we return a GraphQL-shaped JSON error with the upstream status instead of crashing.
 */
export const proxyGraphqlRequest = async (req: NextApiRequest, res: NextApiResponse, apiVersion: 'v1' | 'v2') => {
  // The internal API key goes in the JSON body, not the URL: URLs end up in logs and error reports.
  const graphqlUrl = `${process.env.API_URL}/graphql/${apiVersion}`;
  const body = addInternalApiKeyToBody(req.body);
  const result = await fetch(graphqlUrl, {
    method: req.method,
    // `pick` widens the header values to `string | string[] | undefined`; `fetch` accepts them as-is.
    headers: pick(req.headers, FORWARDED_HEADERS) as HeadersInit,
    // Bodies the helper leaves as-is are still serialized as before, without the key. For a batched (array) body this
    // is deliberate: the API does not accept batched requests (Apollo Server's `allowBatchedHttpRequests` is off) and
    // the frontend does not send them, so there is no request to exempt from rate limiting.
    body: typeof body === 'string' || body === undefined ? body : JSON.stringify(body),
  });

  const text = await result.text();
  const parsed = parseJson(text);
  res.setHeader('Content-Type', 'application/json');
  if (parsed.ok) {
    res.json(parsed.value);
    return;
  }

  const status = result.status >= 400 ? result.status : 502;
  if (result.status < 400) {
    // A successful response that isn't JSON is unexpected (e.g. a misconfigured API_URL): worth reporting.
    // Error statuses (403 from bot protection, 5xx during outages) are expected and not reported.
    Sentry.captureMessage(`GraphQL proxy: API returned a non-JSON response with status ${result.status}`, {
      level: 'warning',
      fingerprint: ['graphql-proxy-non-json-response'],
      extra: { apiVersion, contentType: result.headers.get('content-type') },
    });
  }

  res.status(status).json({
    errors: [
      {
        message: `The API returned an unexpected response (HTTP ${result.status})`,
        extensions: { code: 'UPSTREAM_INVALID_RESPONSE', status: result.status },
      },
    ],
  });
};
