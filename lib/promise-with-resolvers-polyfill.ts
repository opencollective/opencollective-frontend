/**
 * pdf.js (through react-pdf) calls `Promise.withResolvers`, which is missing from Safari < 17.4 and Chrome < 119.
 * Import this module before using pdf.js in the main thread. The worker uses the pdf.js "legacy" build, which
 * ships its own polyfills (see `next.config.js`).
 */
if (typeof Promise.withResolvers !== 'function') {
  Object.defineProperty(Promise, 'withResolvers', {
    configurable: true,
    writable: true,
    value: function withResolvers<T>(): PromiseWithResolvers<T> {
      // Assigned synchronously by the `Promise` executor
      let resolve!: PromiseWithResolvers<T>['resolve'];
      let reject!: PromiseWithResolvers<T>['reject'];
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    },
  });
}

export {};
