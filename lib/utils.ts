import { type ClassValue, clsx } from 'clsx';
import loadScript from 'load-script';
import { isArray, isEmpty, isObject, omit, omitBy } from 'lodash-es';
import memoizeOne from 'memoize-one';
import type { ReactNode } from 'react';
import { twMerge } from 'tailwind-merge';

import * as whitelabel from './constants/whitelabel-providers';

/**
 * Helper to make it easier to conditionally add and deduplicate Tailwind CSS classes and deduplicate
 */

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function truncate<T extends string | null | undefined>(str: T, length: number) {
  if (!str || typeof str !== 'string' || str.length <= length) {
    return str;
  }
  const subString = str.substr(0, length - 1);
  return `${subString.substr(0, subString.lastIndexOf(' '))} …`;
}

export function truncateMiddle<T extends string | null | undefined>(str: T, length: number, divider = '…') {
  if (!str || typeof str !== 'string' || str.length <= length) {
    return str;
  }
  const splitLength = Math.floor(length / 2);
  return `${str.slice(0, splitLength - 1)}${divider}${str.slice(-splitLength)}`;
}

export const isValidUrl = (url: string) => {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

/**
 * Dummy origin used only to decide whether `url` stays same-site when resolved.
 * Must not depend on WEBSITE_URL (unset in some unit tests / SSR).
 */
const RELATIVE_URL_PARSE_BASE = 'https://opencollective.com';

/**
 * Validate a relative path.
 * > isValidRelativeUrl('a/b/c/d/e/f/g')
 * true
 * > isValidRelativeUrl('about.html')
 * true
 * > isValidRelativeUrl('//')
 * false
 * > isValidRelativeUrl('//xxx')
 * false
 * > isValidRelativeUrl('https://google.com')
 * false
 */
export const isValidRelativeUrl = (url: unknown) => {
  if (typeof url !== 'string') {
    return false;
  }

  const trimmedUrl = url.trim();
  if (!trimmedUrl) {
    return false;
  }

  // WHATWG parsers strip leading C0 controls / DEL, so a NUL-prefixed "//evil.com"
  // would otherwise look relative here and resolve off-site via `new URL(url, base)`.
  for (let i = 0; i < trimmedUrl.length; i++) {
    const code = trimmedUrl.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return false;
    }
  }

  // Some URL parsers treat backslash as a slash (/\evil.com -> //evil.com).
  if (trimmedUrl.includes('\\')) {
    return false;
  }

  try {
    // If we're able to construct a URL, it means it's an absolute URL.
    new URL(trimmedUrl);
    return false;
  } catch {
    // Prevent URLs like //example.com or / /example.com
    if (trimmedUrl.match(/^[\s\\/]{2,}.+/)) {
      return false;
    }
  }

  try {
    const parsed = new URL(trimmedUrl, RELATIVE_URL_PARSE_BASE);
    return parsed.origin === new URL(RELATIVE_URL_PARSE_BASE).origin;
  } catch {
    return false;
  }
};

export const isTrustedSigninRedirectionUrl = (url: string) => {
  if (!url) {
    return false;
  } else if (url.startsWith('http://') || url.startsWith('https://')) {
    const parsedUrl = new URL(url);
    return whitelabel.WHITELABEL_DOMAINS.includes(parsedUrl.origin);
  }
  return false;
};

export const isValidEmail = (email: unknown) => {
  if (typeof email !== 'string') {
    return false;
  }
  return email.match(
    /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
  );
};

/** `.local` is reserved for mDNS; addresses from it are not usable for invites */
export const isLocalEmail = (email?: string | null): boolean => Boolean(email?.trim().toLowerCase().endsWith('.local'));

export function parseToBoolean(value: unknown, defaultValue = false) {
  let lowerValue = value;
  // check whether it's string
  if (lowerValue && (typeof lowerValue === 'string' || lowerValue instanceof String)) {
    lowerValue = lowerValue.trim().toLowerCase();
  }
  if ((['on', 'enabled', '1', 'true', 'yes', 1] as unknown[]).includes(lowerValue)) {
    return true;
  }
  return defaultValue;
}

export function formatDate(
  date: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions & { locale?: Intl.LocalesArgument } = { month: 'long', year: 'numeric' },
) {
  const d = new Date(date as string); // `Date` accepts any value, giving an invalid date if it can't parse it
  const locale = typeof window !== 'undefined' ? window.navigator.language : options.locale || 'en-US';
  try {
    return d.toLocaleDateString(locale, options);
  } catch {
    try {
      return d.toLocaleDateString('en-US', options);
    } catch {
      return d.toString();
    }
  }
}

export const singular = (str: string | null | undefined) => {
  if (!str) {
    return '';
  }
  return str.replace(/ies$/, 'y').replace(/s$/, '');
};

export const capitalize = (str: string | null | undefined = undefined): string => {
  if (typeof str !== 'string') {
    return '';
  }
  str = str.trim();
  if (str.length === 0) {
    return '';
  }
  return `${str[0].toUpperCase()}${str.substr(1)}`;
};

const trim = (str: string, length: number) => {
  if (!str) {
    return '';
  }

  if (str.length <= length) {
    return str;
  }

  const res: string[] = [];
  let resLength = 0;
  const words = str.split(' ');
  let i = 0;
  while (resLength < length && i < words.length) {
    const w = words[i++];
    resLength += w.length + 1;
    res.push(w);
  }
  return `${res.join(' ')} …`;
};

export const firstSentence = (str: string | null | undefined, length: number) => {
  if (!str) {
    return '';
  }

  str = str.replace(/&amp;/g, '&');

  if (str.length <= length) {
    return str;
  }
  const tokens = str.match(/\.|\?|!/);
  if (tokens) {
    str = str.substr(0, tokens.index! + 1); // Without the `g` flag, matches have an `index`
  }
  str = trim(str, length);
  return str;
};

export const loadScriptAsync = (url: string, opts: Parameters<typeof loadScript>[1] = {}) =>
  new Promise((resolve, reject) => {
    loadScript(url, opts, (err, script) => {
      if (err) {
        reject(err);
      } else {
        resolve(script);
      }
    });
  });

// https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_Expressions#Using_special_characters
// From section about escapting user input
export const escapeInput = (string: string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getWebsiteUrl = () => {
  if (typeof window !== 'undefined' && window.location) {
    return `${window.location.protocol}//${window.location.host}`;
  } else {
    return process.env.WEBSITE_URL;
  }
};

// https://medium.com/@akhilanand.ak01/function-composition-in-javascript-exploring-the-power-of-compose-4114da8b9875
// Wraps HOCs of all kinds: like `injectIntl`, the composed components aren't type-checked
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const compose = (...functions: Array<(input: any) => any>) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (input: any): any => {
    return functions.reduceRight((acc, fn) => {
      return fn(acc);
    }, input);
  };
};

/** This function will return true if reportValidity is not supported by the browser, or if it succeed */
export const reportValidityHTML5 = (domNodeOrEvent: unknown) => {
  // Anything can be passed: `reportValidity` is only called after checking that it is a function
  const node = domNodeOrEvent as Partial<Pick<HTMLFormElement, 'reportValidity'>> | null | undefined;
  return !node || typeof node.reportValidity !== 'function' || node.reportValidity();
};

/**
 * Repeat `func` for `nbTimes`, calling it every `interval` ms.
 * Passes one parameter: the number of iterations left.
 */
export const repeatWithInterval = (nbTimes: number, interval: number, func: (nbTimesLeft: number) => void) => {
  func(nbTimes);
  if (nbTimes - 1 > 0) {
    setTimeout(() => repeatWithInterval(nbTimes - 1, interval, func), interval);
  }
};

/**
 * Similar to `Promise.allSettled` (which doesn't have a great browser support yet)
 */
export const allSettled = <T>(promises: Array<T | PromiseLike<T>>) => {
  return Promise.all(
    promises.map(promise => {
      return Promise.resolve(promise).then(
        (val): PromiseSettledResult<T> => ({ status: 'fulfilled', value: val }),
        (err): PromiseSettledResult<T> => ({ status: 'rejected', reason: err }),
      );
    }),
  );
};

// The input and output are untyped: callers pass any object (GraphQL results, form values) and use the result as the same shape
/* eslint-disable @typescript-eslint/no-explicit-any */
export const omitDeep = (obj: any, keys: string | string[]): any =>
  Object.keys(omit(obj, keys)).reduce(
    (acc, next) => ({
      ...acc,
      [next]: isObject(obj[next]) && !isArray(obj[next]) ? omitDeep(obj[next], keys) : obj[next],
    }),
    {},
  );
export const omitDeepBy = (obj: any, predicate: (value: any, key: string) => boolean): any =>
  Object.keys(omitBy(obj, predicate)).reduce(
    (acc, next) => ({
      ...acc,
      [next]: isObject(obj[next]) && !isArray(obj[next]) ? omitDeepBy(obj[next], predicate) : obj[next],
    }),
    {},
  );
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Return all object keys paths */
export function objectKeys(obj: object, filter = Boolean, parentPath = ''): string[] {
  const keys: string[] = [];
  Object.entries(obj).forEach(([childKey, child]) => {
    const childPath = `${parentPath}${isEmpty(parentPath) ? '' : '.'}${childKey}`;
    if (typeof child === 'object') {
      keys.push(...objectKeys(child, filter, childPath /* parentPath */));
    } else {
      keys.push(childPath);
    }
  });

  return keys;
}

/**
 * Sort options as: All, then by alphabetical order, then "No payment method" or "Other" at the end
 */
type SortableSelectOption = { value: unknown; label: ReactNode };

export const sortSelectOptions = (option1: SortableSelectOption, option2: SortableSelectOption) => {
  if (option1.value === 'ALL') {
    return -1;
  }
  if (option2.value === 'ALL') {
    return 1;
  }
  if (option1.value === null) {
    return 1;
  }
  if (option2.value === null) {
    return -1;
  }
  if (option1.value === 'OTHER') {
    return 1;
  }
  if (option2.value === 'OTHER') {
    return -1;
  }
  // The options sorted with this helper have translated strings as labels
  return (option1.label as string).localeCompare(option2.label as string);
};

/**
 * @returns An array memoizer (one-time, using memoize-one) that, given array of values, returns the same array if all the values are the same.
 * @example
 *  const memoizer = getArrayValuesMemoizer();
 *  memoizer([1, 2, 3]); // [1, 2, 3]
 *  memoizer([1, 2, 3]); // [1, 2, 3] (memoized)
 *  memoizer([1, 2, 4]); // [1, 2, 4]
 */
export function getArrayValuesMemoizer<T>(): (array: T[]) => T[] {
  const memoizer = memoizeOne((...values) => values);
  return (array: T[]) => memoizer(...array);
}
