import fs from 'fs';
import path from 'path';

import type { Response } from 'express';
import { isEmpty, isPlainObject, mapValues, pickBy, template } from 'lodash-es';
import type { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';

// The custom server (`server/index.ts`) provides an Express response object, which has more methods

const WIDGET_ALLOWLIST = /^(events|banner)$/;
// The "collectives" widget, also served as `widget`, has been removed
// (https://github.com/opencollective/opencollective/issues/9122). Pages that still include its script get one
// that does nothing, instead of the banner's (the fallback below) or an error.
const REMOVED_WIDGETS = /^(widget|collectives)$/;
const REMOVED_WIDGET_SCRIPT = `/* This Open Collective widget has been removed. */
if (typeof console !== 'undefined' && console.info) {
  console.info('The Open Collective "collectives" widget has been removed: https://github.com/opencollective/opencollective/issues/9122');
}
`;
const SAFE_SELECTOR_REGEX = /^[a-zA-Z0-9#_.-]{1,50}$/;
const SAFE_PROPERTY_REGEX = /^[a-zA-Z-]{1,50}$/;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const isSafeKey = (key: string, regex: RegExp) => !DANGEROUS_KEYS.has(key) && regex.test(key);

const safeCssValue = z.union([
  z
    .string()
    .max(300)
    .regex(/^[a-zA-Z0-9#(),. %_+-]+$/),
  z.number().finite(),
]);

const styleSchema = z.record(z.string(), z.any()).transform(raw =>
  pickBy(
    mapValues(
      pickBy(raw, (props, selector) => isSafeKey(selector, SAFE_SELECTOR_REGEX) && isPlainObject(props)),
      props =>
        pickBy(props, (val, prop) => isSafeKey(prop, SAFE_PROPERTY_REGEX) && safeCssValue.safeParse(val).success),
    ),
    props => !isEmpty(props),
  ),
);

function sanitizeStyle(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '{}';
  }
  try {
    const parsed = JSON.parse(raw);
    const parsedResult = styleSchema.safeParse(parsed);
    if (!parsedResult.success) {
      return '{}';
    }
    return JSON.stringify(parsedResult.data);
  } catch {
    return '{}';
  }
}

// next.js export
// ts-unused-exports:disable-next-line
export default function handler(req: NextApiRequest, apiResponse: NextApiResponse) {
  const res = apiResponse as NextApiResponse & Pick<Response, 'set'>;
  if (typeof req.query?.widget === 'string' && REMOVED_WIDGETS.test(req.query.widget)) {
    res.set('Cache-Control', `public, max-age=86400`);
    res.setHeader('content-type', 'application/javascript');
    res.send(REMOVED_WIDGET_SCRIPT);
    return;
  }

  const content = fs.readFileSync(path.join(process.cwd(), 'server/templates/widget.js'), 'utf8');
  const compiled = template(content, { interpolate: /{{([\s\S]+?)}}/g });

  const widget =
    typeof req.query?.widget === 'string' && WIDGET_ALLOWLIST.test(req.query.widget) ? req.query.widget : 'banner';
  const style = sanitizeStyle(req.query?.style);

  res.set('Cache-Control', `public, max-age=86400`);
  res.setHeader('content-type', 'application/javascript');
  res.send(
    compiled({
      style,
      widget,
      host: process.env.WEBSITE_URL,
    }),
  );
}
