// This is a quick port of https://github.com/ded/express-limiter to async Redis

import type { NextFunction, Request, Response } from 'express';
import type { createClient } from 'redis';

type Middleware = (req: Request, res: Response, next: NextFunction) => unknown;

export type LimiterOptions = {
  /** Request property path(s) to identify the client (e.g. `ip`), or a function that sets them */
  lookup: string | string[] | ((req: Request, res: Response, opts: LimiterOptions, next: () => unknown) => unknown);
  total: number;
  expire: number;
  path?: string;
  method?: string;
  whitelist?: (req: Request) => boolean;
  onRateLimited?: Middleware;
  skipHeaders?: boolean;
};

function expressLimiter(redisClient: ReturnType<typeof createClient>) {
  return function (this: unknown, opts: LimiterOptions) {
    let middleware: Middleware = async function (req, res, next) {
      if (opts.whitelist && opts.whitelist(req)) {
        return next();
      }
      // A function lookup is wrapped below and always sets a string/array lookup before this middleware runs
      opts.lookup = (Array.isArray(opts.lookup) ? opts.lookup : [opts.lookup]) as string[];
      opts.onRateLimited =
        typeof opts.onRateLimited === 'function'
          ? opts.onRateLimited
          : function (req: Request, res: Response) {
              res.status(429).send('Rate limit exceeded');
            };
      const lookups = (opts.lookup as string[])
        .map(item => {
          return `${item}:${item.split('.').reduce((prev: unknown, cur) => {
            return (prev as Record<string, unknown>)[cur];
          }, req)}`;
        })
        .join(':');
      const path = opts.path || req.path;
      const method = (opts.method || req.method).toLowerCase();
      const key = `ratelimit:${path}:${method}:${lookups}`;
      let limit;
      try {
        limit = await redisClient.get(key);
      } catch {
        // Nothing
      }
      const now = Date.now();
      limit = limit
        ? JSON.parse(limit)
        : {
            total: opts.total,
            remaining: opts.total,
            reset: now + opts.expire,
          };

      if (now > limit.reset) {
        limit.reset = now + opts.expire;
        limit.remaining = opts.total;
      }

      // do not allow negative remaining
      limit.remaining = Math.max(Number(limit.remaining) - 1, -1);
      try {
        await redisClient.set(key, JSON.stringify(limit), { PX: opts.expire });
      } catch {
        // Nothing
      }
      if (!opts.skipHeaders) {
        res.set('X-RateLimit-Limit', limit.total);
        res.set('X-RateLimit-Reset', String(Math.ceil(limit.reset / 1000))); // UTC epoch seconds
        res.set('X-RateLimit-Remaining', String(Math.max(limit.remaining, 0)));
      }

      if (limit.remaining >= 0) {
        return next();
      }

      const after = (limit.reset - Date.now()) / 1000;

      if (!opts.skipHeaders) {
        res.set('Retry-After', String(after));
      }

      opts.onRateLimited!(req, res, next);
    };

    if (typeof opts.lookup === 'function') {
      const callableLookup = opts.lookup;
      middleware = function (middleware: Middleware, req: Request, res: Response, next: NextFunction) {
        return callableLookup(req, res, opts, () => {
          return middleware(req, res, next);
        });
      }.bind(this, middleware);
    }

    return middleware;
  };
}

export default expressLimiter;
