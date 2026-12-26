import createDebug from 'debug';
import type { NextFunction, Request, Response } from 'express';

const debug = createDebug('duplicateHandler');

function duplicateHandler({ skip, timeout }: { skip?: (req: Request) => unknown; timeout?: number | string } = {}) {
  timeout = Number(timeout) || 30;

  type Registered = { req: Request; res: Response; next: NextFunction };
  const requests = new Map<string, { registeredAt: number; origin: Registered; duplicates?: Registered[] }>();

  // Garbage collection (not necessary under normal operation)
  const gc = () => {
    const ids = Array.from(requests.keys());
    if (ids.length > 0) {
      debug(`${ids.length} current registered requests`);
    }
    for (const id of ids) {
      const request = requests.get(id)!; // The ids come from the map keys
      if (request.registeredAt < new Date().getTime() - timeout * 1000) {
        requests.delete(id);
      }
    }
  };

  setInterval(gc, 1000);

  return function handleDuplicate(req: Request, res: Response, next: NextFunction) {
    if (skip && skip(req)) {
      next();
      return;
    }

    const id = req.url;
    if (requests.has(id)) {
      debug(`Duplicate request detected '${id}'`);
      const registered = requests.get(id)!; // Checked with `has` above
      const origin = registered.origin;

      // Prepare for duplicates
      // We're lazily doing it only when the first duplicate arrives
      if (!registered.duplicates) {
        registered.duplicates = [];

        // The response is patched dynamically by method name, which TypeScript can't follow: use `Reflect`
        const originResMethods: Record<string, unknown> = {};
        for (const method of ['setHeader', 'end']) {
          // Copy original methods
          originResMethods[method] = Reflect.get(origin.res, method);

          Reflect.set(origin.res, method, (...args: unknown[]) => {
            // Apply on the origin method
            Reflect.apply(originResMethods[method] as () => unknown, origin.res, args);

            // Apply on duplicates method
            const request = requests.get(id);
            if (request) {
              for (const duplicate of request.duplicates!) {
                // Copy properties because we don't listen when they're set
                if (method === 'send') {
                  duplicate.res.statusCode = origin.res.statusCode;
                  duplicate.res.statusMessage = origin.res.statusMessage;
                }

                Reflect.apply(Reflect.get(duplicate.res, method), duplicate.res, args);
              }
            }
          });
        }
      }

      // Make sure to copy headers from origin response
      for (const [key, value] of Object.entries(origin.res.getHeaders())) {
        res.setHeader(key, value!);
      }

      // Registering duplicate
      registered.duplicates.push({ req, res, next });

      // That's all, wait on origin response to complete
      return;
    }

    // Registering origin request
    requests.set(id, {
      registeredAt: new Date().getTime(),
      origin: { req, res, next },
    });

    // Release origin request
    req.on('close', () => requests.delete(id));
    res.on('end', () => requests.delete(id));
    res.on('finish', () => requests.delete(id));

    return next();
  };
}

export default duplicateHandler;
