import path from 'path';

import type { Response } from 'express';
import type { NextApiRequest, NextApiResponse } from 'next';

// The custom server (`server/index.ts`) provides an Express response object, which has more methods

// next.js export
// ts-unused-exports:disable-next-line
export default function handler(req: NextApiRequest, apiResponse: NextApiResponse) {
  const res = apiResponse as NextApiResponse & Pick<Response, 'set' | 'sendFile'>;
  const color = req.query.color === 'blue' ? 'blue' : 'white';
  const verb = ['donate', 'contribute'].includes(String(req.query.verb)) ? String(req.query.verb) : 'contribute';
  const size = req.query.size === '@2x' ? req.query.size : '';
  res.set('Cache-Control', `public, max-age=86400`);
  res.sendFile(path.join(process.cwd(), `public/static/images/buttons/${verb}-button-${color}${size}.png`));
}
