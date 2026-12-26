import type { NextApiRequest, NextApiResponse } from 'next';

// maps frontend /id/:id to /api/permalink/:id
// next.js export
// ts-unused-exports:disable-next-line
export default async function handle(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;
  res.redirect(`/api/permalink/${id}`);
}
