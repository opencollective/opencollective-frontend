import type { BrowserOptions } from '@sentry/browser';
import * as Sentry from '@sentry/nextjs';

import { THIRD_PARTY_SCRIPT_URL_PATTERNS } from './sentry-filters';

// Default scope
const scope = Sentry.getCurrentScope();
scope.setTag('nodejs', process.version);
scope.setTag('runtimeEngine', typeof window !== 'undefined' ? 'browser' : 'server');

const defaultConfig: BrowserOptions = {
  dsn: process.env.SENTRY_DSN,
  environment: process.env.OC_ENV,
  attachStacktrace: true,
  enabled: process.env.NODE_ENV !== 'test',
  ignoreErrors: [
    /\[Please ignore this error\]/, // See `IgnorableError`
    'Non-Error promise rejection captured with value: Object Not Found Matching Id', // See https://forum.sentry.io/t/unhandledrejection-non-error-promise-rejection-captured-with-value/14062/17
    'Non-Error promise rejection captured with value: null', // See https://forum.sentry.io/t/unhandledrejection-non-error-promise-rejection-captured-with-value/14062/17
    /instantSearchSDKJSBridgeClearHighlight/, // Bug on Edge for IOS, see https://stackoverflow.com/questions/69261499/what-is-instantsearchsdkjsbridgeclearhighlight
    /^No collective found with slug/, // We throw exceptions for these, but they're not really errors
    /Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this/, // Creates a lot of noise in Sentry but it does not seem to have a real impact
    // Same DOM mismatch errors, usually caused by Google Translate or extensions changing the DOM under React
    'Node.removeChild: The node to be removed is not a child of this node', // Firefox version of the above
    /Failed to execute 'insertBefore' on 'Node': The node before which the new node is to be inserted is not a child of this node/,
    'Node.insertBefore: Child to insert before is not a child of this node', // Firefox version of the above
    'Invalid call to runtime.sendMessage(). Tab not found.', // Safari web extension messaging, no stack trace
    /Refused to evaluate a string as JavaScript because 'unsafe-eval' is not an allowed source of script in the following Content Security Policy directive/,
    'ResizeObserver loop limit exceeded',
    'ResizeObserver loop completed with undelivered notifications.',
    'globalThis is not defined', // Happens on old browsers, see https://caniuse.com/?search=globalThis
    "Can't find variable: globalThis", // Happens on old browsers, see https://caniuse.com/?search=globalThis
    /^Invariant: attempted to hard navigate to the same URL/, // Next.js, after a deploy. Handled by `reloadOnFailedSameUrlNavigation`
  ],
  denyUrls: THIRD_PARTY_SCRIPT_URL_PATTERNS,
  tracesSampleRate: process.env.SENTRY_TRACES_SAMPLE_RATE ? parseFloat(process.env.SENTRY_TRACES_SAMPLE_RATE) : 0.01,
  // No `release` here on purpose: `withSentryConfig` resolves it at build time (SOURCE_VERSION on Heroku builds),
  // uses it for the source map upload and injects it in the client and server bundles. Setting it here, even to
  // `undefined`, overrides that value in the browser SDK. HEROKU_SLUG_COMMIT only exists at runtime, not during the build.
};

export default defaultConfig;
