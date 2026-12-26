import type { NextApiRequest, NextApiResponse } from 'next';

import { addInternalApiKeyToBody } from '../../../lib/internal-api-key';

// next.js export
// ts-unused-exports:disable-next-line
export default async function handle(req: NextApiRequest, res: NextApiResponse) {
  const apiUrl = `${process.env.API_URL}/users/signin`;

  const result = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: addInternalApiKeyToBody(req.body),
  });

  const json = await result.json();
  const statusCode = result.status;

  res.setHeader('Content-Type', 'application/json');
  res.status(statusCode).json(json);
}
