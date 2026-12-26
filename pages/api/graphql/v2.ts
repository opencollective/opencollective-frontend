import type { NextApiRequest, NextApiResponse } from 'next';

import { proxyGraphqlRequest } from '../../../lib/graphql/proxy';

// next.js export
// ts-unused-exports:disable-next-line
export default async function handle(req: NextApiRequest, res: NextApiResponse) {
  return proxyGraphqlRequest(req, res, 'v2');
}
