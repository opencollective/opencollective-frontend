import { fetchAbortableUntilResponse } from '../fetch-abort-until-response';

/** A fake `fetch` that resolves when `respond` is called and rejects like the real one when its signal aborts. */
const createFakeFetch = () => {
  const calls: { input: RequestInfo | URL; init?: RequestInit }[] = [];
  let respond: (response: Response) => void;
  const fakeFetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ input, init });
    return new Promise((resolve, reject) => {
      respond = resolve;
      const signal = init?.signal;
      if (signal?.aborted) {
        reject(signal.reason);
      }
      signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
  };

  return { fakeFetch: fakeFetch as typeof fetch, calls, respond: (response: Response) => respond(response) };
};

const fakeResponse = { ok: true } as Response;

describe('fetchAbortableUntilResponse', () => {
  it('calls fetch without changes when there is no signal', async () => {
    const { fakeFetch, calls, respond } = createFakeFetch();
    const init = { method: 'POST' };
    const promise = fetchAbortableUntilResponse(fakeFetch)('/api/graphql/v2', init);
    respond(fakeResponse);

    await expect(promise).resolves.toBe(fakeResponse);
    expect(calls[0].init).toBe(init);
  });

  it('cancels the request when the signal aborts before the response', async () => {
    const { fakeFetch, calls } = createFakeFetch();
    const controller = new AbortController();
    const promise = fetchAbortableUntilResponse(fakeFetch)('/api/graphql/v2', { signal: controller.signal });
    controller.abort();

    await expect(promise).rejects.toThrow();
    expect(calls[0].init?.signal?.aborted).toBe(true);
  });

  it('does not abort the request once the response has arrived', async () => {
    // apollo-upload-client aborts its controller in the observable cleanup, right after completing
    const { fakeFetch, calls, respond } = createFakeFetch();
    const controller = new AbortController();
    const promise = fetchAbortableUntilResponse(fakeFetch)('/api/graphql/v2', { signal: controller.signal });
    respond(fakeResponse);

    await expect(promise).resolves.toBe(fakeResponse);
    controller.abort();
    expect(calls[0].init?.signal?.aborted).toBe(false);
  });

  it('passes an already aborted signal through, so fetch rejects as usual', async () => {
    const { fakeFetch, calls } = createFakeFetch();
    const controller = new AbortController();
    controller.abort();

    const promise = fetchAbortableUntilResponse(fakeFetch)('/api/graphql/v2', { signal: controller.signal });

    await expect(promise).rejects.toThrow();
    expect(calls[0].init?.signal).toBe(controller.signal);
  });
});
