import '../env.ts';

import { duplicateHandler, serviceLimiter } from '@hyperwatch/middlewares';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import next from 'next';
import { EventEmitter } from 'node:events';
import type { IncomingMessage } from 'node:http';
import http from 'node:http';
import type { Duplex } from 'node:stream';
import throng from 'throng';

import cloudflareIps from './cloudflare-ips.json' with { type: 'json' };
import hyperwatch from './hyperwatch.ts';
import logger from './logger.ts';
import loggerMiddleware from './logger-middleware.ts';
import rateLimiter from './rate-limiter.ts';
import routes from './routes.ts';
import { parseToBooleanDefaultFalse } from './utils.ts';

const app = express();
const server = http.createServer(app);

app.set('trust proxy', ['loopback', 'linklocal', 'uniquelocal'].concat(cloudflareIps));

const dev = process.env.NODE_ENV === 'development';
const port = process.env.PORT;
const hostname = process.env.HOSTNAME;
// Next.js 16 defaults to Turbopack; keep webpack for our custom next.config.js plugins.
// Next.js gets its own channel for WebSocket upgrades (e.g. hot reload), so it
// never closes the Hyperwatch stream (workaround for Next.js 16.3)
// Next only needs an event emitter here; its type expects the http.Server instance.
const nextUpgrades = new EventEmitter() as NonNullable<Parameters<typeof next>[0]['httpServer']>;
const forwardUpgradeToNext = (req: IncomingMessage, socket: Duplex, head: Buffer) =>
  nextUpgrades.emit('upgrade', req, socket, head);
const nextApp = next({ dev, hostname, port: port ? Number(port) : undefined, webpack: true, httpServer: nextUpgrades });
const nextRequestHandler = nextApp.getRequestHandler();

const workers = Number(process.env.WEB_CONCURRENCY) || 1;

// SERVICE_LEVEL kept for compatibility: under 100 the low priority stays limited, under 50 the normal one too
const desiredServiceLevel = Number(process.env.SERVICE_LEVEL) || 100;
const desiredServing = desiredServiceLevel >= 100 ? 'low' : desiredServiceLevel >= 50 ? 'normal' : 'high';

const limiter = serviceLimiter({
  message: 'Service Limited. Try again later. Please contact support@opencollective.com if it persists.',
  onLimited: (req, limited) =>
    logger.info(
      `Service limited for '${(req as express.Request).ip}' '${limited.identity}' (${limited.priority}, ${limited.category})`,
    ),
});

const start = (id: number) =>
  nextApp.prepare().then(async () => {
    logger.info(
      `Starting with NODE_ENV=${process.env.NODE_ENV} OC_ENV=${process.env.OC_ENV} API_URL=${process.env.API_URL}`,
    );

    // Not much documentation on this,
    // but we should ensure this goes to the default Next.js handler
    app.get('/__nextjs_original-stack-frame', (req, res) => nextRequestHandler(req, res));

    const hyperwatchMounted = await hyperwatch(app, { server, fallback: forwardUpgradeToNext });
    if (!hyperwatchMounted) {
      server.on('upgrade', forwardUpgradeToNext);
    }

    await rateLimiter(app);

    if (parseToBooleanDefaultFalse(process.env.SERVICE_LIMITER)) {
      app.use(limiter);
    }

    app.use(
      helmet({
        // Content security policy is generated from `_document` for compatibility with Vercel
        contentSecurityPolicy: false,
        crossOriginEmbedderPolicy: false, // This one turned off for loading Stripe js (at least)
        crossOriginOpenerPolicy: false,
        crossOriginResourcePolicy: false,
      }),
    );

    app.use(cookieParser());

    if (parseToBooleanDefaultFalse(process.env.DUPLICATE_HANDLER)) {
      app.use(
        duplicateHandler({
          // Requests with a cookie or an Authorization header are never shared
          skip: req => /^\/(_|static|dashboard|api|favicon\.ico)/.test(req.url),
        }),
      );
    }

    routes(app);

    app.all('/{*splat}', (req, res) => {
      return nextRequestHandler(req, res);
    });

    app.use(loggerMiddleware.errorLogger);

    server.listen(port, () => {
      logger.info(`Ready on http://localhost:${port}, Worker #${id}`);

      // High priority only at first, normal after 30 seconds, low after 3 minutes, as far as SERVICE_LEVEL allows
      const steps = {
        high: [],
        normal: [{ after: 30, serve: 'normal' }],
        low: [
          { after: 30, serve: 'normal' },
          { after: 180, serve: 'low' },
        ],
      };
      limiter.warmUp(steps[desiredServing]);
    });
  });

if (workers > 1) {
  throng({ worker: start, count: workers });
} else {
  start(1);
}
