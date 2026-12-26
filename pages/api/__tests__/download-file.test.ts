/**
 * Unit tests for the /api/download-file Next.js route, which streams Open Collective
 * S3 files and REST CSV exports so browsers can download them from our own origin.
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { PassThrough, Readable } from 'node:stream';
import fetch from 'node-fetch';

import handler from '../download-file';

jest.mock('node-fetch', () => jest.fn());

const fetchMock = fetch as unknown as jest.Mock;

type MockResponse = PassThrough & {
  statusCode: number;
  headers: Record<string, string>;
  body?: unknown;
  setHeader: jest.Mock;
  status: jest.Mock;
  json: jest.Mock;
};

const makeReq = (query: Record<string, string>, headers: Record<string, string> = { host: 'localhost:3000' }) =>
  ({ query, headers }) as unknown as NextApiRequest;

const makeRes = (): MockResponse => {
  const res = new PassThrough() as MockResponse;
  res.statusCode = 200;
  res.headers = {};
  res.setHeader = jest.fn((key: string, value: string) => {
    res.headers[key] = value;
  });
  res.status = jest.fn((code: number) => {
    res.statusCode = code;
    return res;
  });
  res.json = jest.fn(body => {
    res.body = body;
  });
  return res;
};

const readAll = async (stream: PassThrough): Promise<string> => {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
};

const mockUpstream = (content: string, headers: Record<string, string> = {}, status = 200) => {
  fetchMock.mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Not Found',
    headers: new Headers(headers),
    body: Readable.from([content]),
  });
};

const call = async (req: NextApiRequest) => {
  const res = makeRes();
  const output = readAll(res);
  await handler(req, res as unknown as NextApiResponse);
  if (!res.writableEnded) {
    res.end();
  }
  return { res, output: await output };
};

describe('/api/download-file', () => {
  beforeEach(() => {
    fetchMock.mockReset();
  });

  it('requires a url', async () => {
    const { res } = await call(makeReq({}));
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.body).toEqual({ error: 'Missing url parameter' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects an invalid url', async () => {
    const { res } = await call(makeReq({ url: 'not a url' }));
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.body).toEqual({ error: 'Invalid url parameter' });
  });

  it.each([
    ['another host', 'https://example.com/file.pdf'],
    ['plain http', 'http://opencollective-staging.s3.us-west-1.amazonaws.com/abc/file.pdf'],
    [
      'the production bucket from a non-production host',
      'https://opencollective-production.s3.us-west-1.amazonaws.com/abc/file.pdf',
    ],
    ['a REST path that is not a transactions export', 'https://rest-staging.opencollective.com/v2/babel/orders.csv'],
    ['a REST path with a prefix', 'https://rest-staging.opencollective.com/foo/v2/babel/transactions.csv'],
    ['a REST path with a suffix', 'https://rest-staging.opencollective.com/v2/babel/transactions.csvx'],
    ['a REST path with extra segments', 'https://rest-staging.opencollective.com/v2/babel/x/transactions.csv'],
    ['the S3 bucket root', 'https://opencollective-staging.s3.us-west-1.amazonaws.com/'],
    [
      'an S3 key that does not start with a word character',
      'https://opencollective-staging.s3.us-west-1.amazonaws.com//x/a.pdf',
    ],
  ])('rejects %s', async (_, url) => {
    const { res } = await call(makeReq({ url }));
    expect(res.status).toHaveBeenCalledWith(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('streams a staging S3 file as an attachment', async () => {
    const url = 'https://opencollective-staging.s3.us-west-1.amazonaws.com/abc/invoice.pdf';
    mockUpstream('file content', { 'Content-Type': 'application/pdf' });
    const { res, output } = await call(makeReq({ url }));
    expect(fetchMock).toHaveBeenCalledWith(url, { redirect: 'error' });
    expect(res.status).not.toHaveBeenCalled();
    expect(res.headers).toEqual({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="invoice.pdf"',
    });
    expect(output).toBe('file content');
  });

  it('uses the production bucket and REST API when the original hostname is opencollective.com', async () => {
    const headers = { host: 'frontend.opencollective.com', 'original-hostname': 'opencollective.com' };
    const s3Url = 'https://opencollective-production.s3-us-west-1.amazonaws.com/abc/file.png';
    mockUpstream('png', { 'Content-Type': 'image/png' });
    expect((await call(makeReq({ url: s3Url }, headers))).output).toBe('png');

    const restUrl = 'https://rest.opencollective.com/v2/babel/transactions.csv?kind=CONTRIBUTION';
    mockUpstream('a,b', { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="babel.csv"' });
    const { res, output } = await call(makeReq({ url: restUrl }, headers));
    expect(res.headers['Content-Disposition']).toBe('attachment; filename="babel.csv"');
    expect(output).toBe('a,b');

    const stagingUrl = 'https://opencollective-staging.s3.us-west-1.amazonaws.com/abc/file.png';
    expect((await call(makeReq({ url: stagingUrl }, headers))).res.status).toHaveBeenCalledWith(400);
  });

  it('uses the Host header without its port when there is no original hostname', async () => {
    const url = 'https://opencollective-production.s3.us-west-1.amazonaws.com/abc/file.png';
    mockUpstream('png', { 'Content-Type': 'image/png' });
    const { output } = await call(makeReq({ url }, { host: 'opencollective.com:443' }));
    expect(output).toBe('png');
  });

  it('only requests our own hostname, without credentials or port from the parameter', async () => {
    mockUpstream('a,b', { 'Content-Type': 'text/csv' });
    const url = 'https://user:pass@rest-staging.opencollective.com:8443/v2/babel/transactions.csv?limit=1#hash';
    await call(makeReq({ url }));
    expect(fetchMock).toHaveBeenCalledWith(
      'https://rest-staging.opencollective.com/v2/babel/transactions.csv?limit=1',
      {
        redirect: 'error',
      },
    );
  });

  it.each([
    [
      'a host settlement export',
      'https://rest-staging.opencollective.com/v2/opencollective/transactions.csv?dateFrom=2026-11-01T00%3A00%3A00.000Z&dateTo=2026-11-30T23%3A59%3A59.999Z&kind=PLATFORM_TIP_DEBT%2CHOST_FEE_SHARE_DEBT&fetchAll=1',
    ],
    [
      'an uploaded file',
      'https://opencollective-staging.s3.us-west-1.amazonaws.com/expense-item/0b4f0a3e-7f3c-4c1b-9a51-0f8c3e2d1a7b/Invoice%20March.pdf',
    ],
    ['a file at the bucket root', 'https://opencollective-staging.s3-us-west-1.amazonaws.com/d3a1f0e2b7c8.png'],
  ])('accepts %s', async (_, url) => {
    mockUpstream('content', { 'Content-Type': 'application/octet-stream' });
    const { output } = await call(makeReq({ url }));
    expect(fetchMock).toHaveBeenCalledWith(url, { redirect: 'error' });
    expect(output).toBe('content');
  });

  it('does not follow redirects', async () => {
    // node-fetch rejects when `redirect: 'error'` and the response is a redirect
    fetchMock.mockRejectedValue(new Error('uri requested responds with a redirect, redirect mode is set to error'));
    const url = 'https://opencollective-staging.s3.us-west-1.amazonaws.com/abc/file.pdf';
    const { res } = await call(makeReq({ url }));
    expect(fetchMock).toHaveBeenCalledWith(url, { redirect: 'error' });
    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.body).toEqual({ error: 'Could not download the file' });
  });

  it('forwards upstream errors', async () => {
    mockUpstream('', {}, 404);
    const url = 'https://opencollective-staging.s3.us-west-1.amazonaws.com/abc/missing.pdf';
    const { res } = await call(makeReq({ url }));
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.body).toEqual({ error: 'Not Found' });
  });
});
