import type { NextApiRequest, NextApiResponse } from 'next';
import { pipeline } from 'node:stream';
import { promisify } from 'node:util';
import fetch, { type Response } from 'node-fetch';

const streamPipeline = promisify(pipeline);

// Files can be larger than the 4MB Next.js warns about for API responses
// next.js export
// ts-unused-exports:disable-next-line
export const config = { api: { responseLimit: false } };

/**
 * Returns our own hostname that the file URL points to, or `undefined` if the URL is not allowed:
 * only files from the environment's S3 bucket and transactions exports from its REST API.
 */
const getAllowedHostname = (parsedURL: URL, isProd: boolean): string | undefined => {
  if (parsedURL.protocol !== 'https:') {
    return undefined;
  }

  const env = isProd ? 'production' : 'staging';
  const s3Hostnames = [
    `opencollective-${env}.s3-us-west-1.amazonaws.com`,
    `opencollective-${env}.s3.us-west-1.amazonaws.com`,
  ];
  const s3Hostname = s3Hostnames.find(hostname => hostname === parsedURL.hostname);
  // Object keys look like `<kind>/<uuid>/<file name>` (older ones sit at the bucket root)
  if (s3Hostname && /^\/\w/.test(parsedURL.pathname)) {
    return s3Hostname;
  }

  const restApiHostname = `rest${isProd ? '' : '-staging'}.opencollective.com`;
  // Query parameters are in `parsedURL.search`, not in the path
  if (parsedURL.hostname === restApiHostname && /^\/v2\/[^/]+\/transactions\.csv$/.test(parsedURL.pathname)) {
    return restApiHostname;
  }

  return undefined;
};

/**
 * The Cloudflare worker sets `original-hostname` when it forwards a request to the frontend.
 * Otherwise, fall back on the `Host` header, without its port.
 */
const getRequestHostname = (req: NextApiRequest): string | undefined => {
  const originalHostname = req.headers['original-hostname'];
  if (typeof originalHostname === 'string' && originalHostname) {
    return originalHostname;
  }

  return req.headers.host?.replace(/:\d+$/, '');
};

/* Helper to enable downloading files that are on S3 since Chrome and Firefox does
   not allow cross-origin downloads when using the download attribute on an anchor tag,
   see https://developer.mozilla.org/en-US/docs/Web/HTML/Element/a#attr-download. */
// next.js export
// ts-unused-exports:disable-next-line
export default async function downloadFileHandler(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  const url = req.query.url as string | undefined; // A repeated parameter (array) was never handled
  if (!url) {
    return res.status(400).json({ error: 'Missing url parameter' });
  }

  const isProd = getRequestHostname(req) === 'opencollective.com';
  let parsedURL: URL;
  try {
    parsedURL = new URL(url);
  } catch {
    return res.status(400).json({ error: 'Invalid url parameter' });
  }

  const allowedHostname = getAllowedHostname(parsedURL, isProd);
  if (!allowedHostname) {
    return res.status(400).json({
      error:
        'Only files from Open Collective S3 buckets and specific REST API are allowed - to the correct environment',
    });
  }

  // Built from our own hostname rather than the raw parameter, so the request can only go to our services
  const fileUrl = `https://${allowedHostname}${parsedURL.pathname}${parsedURL.search}`;
  let response: Response;
  try {
    // Don't follow redirects: they could lead outside of the allowed hostnames
    response = await fetch(fileUrl, { redirect: 'error' });
  } catch {
    return res.status(502).json({ error: 'Could not download the file' });
  }

  if (!response.ok) {
    return res.status(response.status).json({ error: response.statusText });
  }

  const contentDisposition = response.headers.get('Content-Disposition');
  let fileName = fileUrl.split('/').pop();

  if (contentDisposition) {
    const match = contentDisposition.match(/filename="([^"]*)"/i);
    if (match && match[1]) {
      fileName = match[1];
    }
  }

  res.setHeader('Content-Type', response.headers.get('Content-Type')!);
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  await streamPipeline(response.body, res);
}
