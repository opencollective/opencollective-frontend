/**
 * Wraps `fetch` so that the caller's abort signal cancels the request only until the response arrives.
 *
 * `apollo-upload-client` creates an `AbortController` for every GraphQL request and aborts it in the
 * observable's cleanup, which also runs right after a successful `observer.complete()`. Every successful
 * request was therefore aborted after the fact, and in Chromium 156+ that abort surfaces as an unhandled
 * `AbortError: signal is aborted without reason` (OC-FRONTEND-KY1, OC-FRONTEND-KTF). Apollo's own
 * `HttpLink` avoids this by dropping its controller once the request has settled; this wrapper does the
 * same from the outside: `fetch` gets its own signal, which follows the caller's signal only while the
 * request is pending.
 *
 * An abort before the response (e.g. a component unmounting during navigation) still cancels the request.
 */
export const fetchAbortableUntilResponse = (
  // The global `fetch` is looked up on every call, so instrumentation added later (Sentry) still applies
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
): typeof fetch => {
  return (input, init) => {
    const signal = init?.signal;
    if (!signal || signal.aborted || typeof AbortController === 'undefined') {
      return fetchFn(input, init);
    }

    const controller = new AbortController();
    const abort = () => controller.abort(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    const release = () => signal.removeEventListener('abort', abort);

    return fetchFn(input, { ...init, signal: controller.signal }).then(
      response => {
        release();
        return response;
      },
      error => {
        release();
        throw error;
      },
    );
  };
};
