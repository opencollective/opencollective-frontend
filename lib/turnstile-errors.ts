/**
 * Cloudflare Turnstile calls its `error-callback` with a six-digit error code (a string), not an `Error`.
 * See https://developers.cloudflare.com/turnstile/troubleshooting/client-side-errors/error-codes/
 *
 * Most codes describe the visitor, not our integration: a failed challenge ("bot behavior detected"),
 * a wrong clock, a timeout. Turnstile retries the retryable ones on its own (`retry: 'auto'`, every 8s
 * by default), so a visitor who keeps failing the challenge fires the callback again and again.
 */

/** Codes caused by the visitor's browser, network or behavior. They are expected and say nothing about our code. */
const VISITOR_SIDE_TURNSTILE_ERROR_CODES = [
  '110600', // Challenge timed out
  '110620', // Interaction timed out
  '200100', // Clock or cache problem
  '200500', // Iframe load error
];

/** Code families (first three digits) for generic challenge failures, including "bot behavior detected". */
const VISITOR_SIDE_TURNSTILE_ERROR_FAMILIES = ['300', '600'];

/**
 * Returns the Turnstile error code if `error` is one (e.g. `'300010'`), or null for anything else, such as
 * the `Error` thrown when the Turnstile script fails to load.
 */
export const getTurnstileErrorCode = (error: unknown): string | null => {
  const value = typeof error === 'number' ? String(error) : typeof error === 'string' ? error.trim() : null;
  return value && /^\d{6}$/.test(value) ? value : null;
};

/**
 * Whether a Turnstile error is expected from visitors (failed challenge, clock problem, timeout...) and
 * should not be reported. Configuration errors (invalid sitekey, domain not authorized...) and unknown
 * codes return false: those point to a problem on our side.
 */
export const isVisitorSideTurnstileError = (error: unknown): boolean => {
  const code = getTurnstileErrorCode(error);
  if (!code) {
    return false;
  }

  const family = code.slice(0, 3);
  return VISITOR_SIDE_TURNSTILE_ERROR_CODES.includes(code) || VISITOR_SIDE_TURNSTILE_ERROR_FAMILIES.includes(family);
};
