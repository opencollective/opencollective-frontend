import type { NextApiRequest, NextApiResponse } from 'next';
import { pipeline } from 'node:stream';
import { promisify } from 'node:util';
import fetch from 'node-fetch';

const streamPipeline = promisify(pipeline);

// Files can be larger than the 4MB Next.js warns about for API responses
// next.js export
// ts-unused-exports:disable-next-line
export const config = { api: { responseLimit: false } };

const isValidS3ImageUrl = (parsedURL: URL, isProd: boolean): boolean => {
  const expectedS3Hostnames = [
    `opencollective-${isProd ? 'production' : 'staging'}.s3-us-west-1.amazonaws.com`,
    `opencollective-${isProd ? 'production' : 'staging'}.s3.us-west-1.amazonaws.com`,
  ];

  return expectedS3Hostnames.includes(parsedURL.hostname) && /\/\w+/.test(parsedURL.pathname);
};

const isValidRESTApiUrl = (parsedURL: URL, isProd: boolean): boolean => {
  const expectedRestApiHostname = `rest${isProd ? '' : '-staging'}.opencollective.com`;
  return parsedURL.hostname === expectedRestApiHostname && /\/v2\/[^/]+\/transactions\.csv/.test(parsedURL.pathname);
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

  if (
    parsedURL.protocol !== 'https:' ||
    !(isValidS3ImageUrl(parsedURL, isProd) || isValidRESTApiUrl(parsedURL, isProd))
  ) {
    return res.status(400).json({
      error:
        'Only files from Open Collective S3 buckets and specific REST API are allowed - to the correct environment',
    });
  }

  const response = await fetch(url);
  if (!response.ok) {
    return res.status(response.status).json({ error: response.statusText });
  }

  const contentDisposition = response.headers.get('Content-Disposition');
  let fileName = url.split('/').pop();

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
