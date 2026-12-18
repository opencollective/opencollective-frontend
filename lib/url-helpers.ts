import { find, isEmpty, isNil, isUndefined, mapValues, omit, pickBy } from 'lodash-es';
import type { NextRouter } from 'next/router';
import type { ParsedUrlQueryInput } from 'querystring';

import type { TaxFormType } from '../components/dashboard/sections/tax-information/common';

import { CollectiveType } from './constants/collectives';
import { TransactionTypes } from './constants/transactions';
import type { Comment, Conversation, Expense, HostApplication, Order, Update } from './graphql/types/v2/graphql';
import { isHiddenAccount } from './collective';
import type LoggedInUser from './LoggedInUser';
import { getWebsiteUrl, isValidRelativeUrl } from './utils';

export const PDF_SERVICE_URL = process.env.PDF_SERVICE_URL;

// ---- Utils ----

/**
 * Transform an object into a query string. Strips undefined values.
 *
 * ## Example
 *
 *    > objectToQueryString({a: 42, b: "hello", c: undefined})
 *    "?a=42&b=hello"
 *
 * @deprecated Use `new URLSearchParams(options).toString()` instead
 */
const objectToQueryString = (options: Record<string, unknown> | undefined) => {
  const definedOptions = pickBy(options, value => value !== undefined);
  if (isEmpty(definedOptions)) {
    return '';
  }

  const encodeValue = (value: unknown) => {
    if (Array.isArray(value)) {
      return value.map(encodeURIComponent).join(',');
    }
    // `encodeURIComponent` converts any value to a string
    return encodeURIComponent(value as string);
  };

  return `?${Object.entries(definedOptions)
    .map(([key, value]) => `${key}=${encodeValue(value)}`)
    .join('&')}`;
};

// ---- Routes to other Open Collective services ----

export const collectiveInvoiceURL = (
  collectiveSlug: string,
  hostSlug: string,
  startDate: string,
  endDate: string,
  format = 'pdf',
) => {
  return `${PDF_SERVICE_URL}/receipts/period/${collectiveSlug}/${hostSlug}/${startDate}/${endDate}/receipt.${format}`;
};

export const transactionInvoiceURL = (transactionUUID: string) => {
  return `${PDF_SERVICE_URL}/receipts/transaction/${transactionUUID}/receipt.pdf`;
};

export const hostContributionInvoiceUrl = (hostSlug: string, transactionUuid: string) => {
  return `${PDF_SERVICE_URL}/invoices/${encodeURIComponent(hostSlug)}/transaction/${encodeURIComponent(transactionUuid)}/invoice.pdf`;
};

export const expenseInvoiceUrl = (expenseId: string | number) => {
  return `${PDF_SERVICE_URL}/expenses/${expenseId}/invoice.pdf`;
};

// ---- Routes to external services ----

/**
 * @param opts {object} With the following attributes:
 *  - text: Tweet text
 *  - url: A URL to share in the tweet
 *  - via: A Twitter username to associate with the Tweet, such as your site’s Twitter account (default: opencollect)
 */
export const tweetURL = (opts: Record<string, unknown>) => {
  return `https://x.com/intent/tweet${objectToQueryString({ via: 'opencollect', ...opts })}`;
};

/**
 * @param opts {object} With the following attributes:
 *  - text: Toot text
 */
export const mastodonShareURL = (opts: Record<string, unknown>) => {
  return `https://toot.kytta.dev/${objectToQueryString({ ...opts })}`;
};

/**
 * Generate a URL from a twitter handle
 */
export const twitterProfileUrl = (twitterHandle: string) => {
  return `https://x.com/${twitterHandle}`;
};

/**
 * @param opts {object} With the following attributes:
 *  - text: The message to share
 */
export const blueskyShareURL = (opts: Record<string, unknown>) => {
  return `https://bsky.app/intent/compose${objectToQueryString(opts)}`;
};

/**
 * @param opts {object} With the following attributes:
 *  - url: The URL of the page that you wish to share.
 *  - title: The title value that you wish you use.
 *  - summary: The description that you wish you use.
 *  - source: The source of the content (e.g., your website or application name)
 *  - mini: A required argument whose value must always be true (default: true)
 */
export const linkedInShareURL = (opts: Record<string, unknown>) => {
  return `https://www.linkedin.com/shareArticle${objectToQueryString({ mini: 'true', ...opts })}`;
};

/**
 * @param opts {object} With the following attributes:
 *  - text: The text to share
 */
export const threadsShareURL = (opts: Record<string, unknown>) => {
  return `https://threads.net/intent/post${objectToQueryString(opts)}`;
};

/**
 * @param address {string} the recipien email (default: '')
 * @param opts {object} With the following attributes:
 *  - cc
 *  - subject
 *  - body
 */
export const mailToURL = (address = '', opts?: Record<string, unknown>) => {
  return `mailto://${address}${objectToQueryString(opts)}`;
};

/**
 * `/dashboard/me/<section>/<subpath>?<query>` (or the `/workspace/me/...` alias) → the same URL on the signed-in
 * user's own dashboard.
 */
export const getDashboardMeRedirect = (asPath: string, userSlug: string): string => {
  const meRoute = /^\/(dashboard|workspace)\/me(?=[/?#]|$)/;
  if (!meRoute.test(asPath)) {
    return `/dashboard/${userSlug}`;
  }

  return asPath.replace(meRoute, `/dashboard/${userSlug}`);
};

export const getDashboardRoute = (
  account: { slug?: string | null } | null | undefined,
  section: string | null = null,
  { params }: { params?: URLSearchParams } = {},
) => {
  if (!account) {
    return '';
  }

  const route = `/dashboard/${account.slug}${section ? `/${section}` : ''}`;
  if (params) {
    return `${route}?${params.toString()}`;
  }
  return route;
};

export const getDashboardTransactionsRoute = (
  account: Parameters<typeof getDashboardRoute>[0],
  queryParams: { openTransactionId?: number } = {},
) => {
  const baseRoute = getDashboardRoute(account, 'transactions');
  const params = new URLSearchParams(mapValues(queryParams, value => value?.toString()));
  if (params.size > 0) {
    return `${baseRoute}?${params.toString()}`;
  } else {
    return baseRoute;
  }
};

export const getHostDashboardTransactionsRoute = (
  host: Parameters<typeof getDashboardRoute>[0],
  queryParams: { openTransactionId?: number; account?: string } = {},
) => {
  const baseRoute = getDashboardRoute(host, 'host-transactions');
  const params = new URLSearchParams(mapValues(queryParams, value => value?.toString()));
  if (params.size > 0) {
    return `${baseRoute}?${params.toString()}`;
  } else {
    return baseRoute;
  }
};

export const getOauthAppSettingsRoute = (
  account: Parameters<typeof getDashboardRoute>[0],
  app: { publicId: string },
) => {
  return getDashboardRoute(account, `for-developers/oauth/${app.publicId}`);
};

export const getPersonalTokenSettingsRoute = (
  account: Parameters<typeof getDashboardRoute>[0],
  token: { publicId: string },
) => {
  return getDashboardRoute(account, `for-developers/personal-tokens/${token.publicId}`);
};

export const getOffPlatformTransactionsRoute = (hostSlug: string, importId: string | null = null) => {
  const base = `/dashboard/${hostSlug}/off-platform-transactions`;
  if (importId) {
    const params = new URLSearchParams();
    params.set('importIds', importId);
    return `${base}?${params.toString()}`;
  } else {
    return base;
  }
};

export const getCSVTransactionsImportRoute = (hostSlug: string, importId: string | null = null) => {
  const base = `/dashboard/${hostSlug}/ledger-csv-imports`;
  if (importId) {
    return `${base}/${importId}`;
  } else {
    return base;
  }
};

export const getCollectivePageCanonicalURL = (account: Parameters<typeof getCollectivePageRoute>[0]) => {
  return getWebsiteUrl() + getCollectivePageRoute(account);
};

export const getCollectivePageRoute = (
  account:
    | {
        slug?: string | null;
        type?: string | null;
        parentCollective?: { slug?: string } | null;
        parent?: { slug?: string } | null;
        isPrivate?: boolean | null;
        isSuspended?: boolean | null;
        hasPublicProfile?: boolean | null;
        features?: Record<string, string | null | undefined> | null;
      }
    | null
    | undefined,
) => {
  if (!account || !account.slug || isHiddenAccount(account)) {
    return '';
  } else if (account.type === CollectiveType.EVENT) {
    const parent = account.parentCollective || account.parent;
    return `/${parent?.slug || 'collective'}/events/${account.slug}`;
  } else if (account.type === CollectiveType.PROJECT) {
    const parent = account.parentCollective || account.parent;
    return `/${parent?.slug || 'collective'}/projects/${account.slug}`;
  } else {
    return `/${account.slug}`;
  }
};

const TRUSTED_ROOT_DOMAINS = ['opencollective.com', 'oscollective.org'];
const TRUSTED_DOMAINS = [
  'octobox.io',
  'dotnetfoundation.org',
  'hopin.com',
  'funds.ecosyste.ms',
  // Trusted organizations
  'kiakotahi.org',
  'raft.foundation',
  'oceurope.org',
  'xwiki.com',
  'platform6.coop',
  'ferrous-systems.com',
  'e-nable.org',
  'womenwhocode.com',
  'codeforscience.org',
  'allforclimate.earth',
  'permaculture.org.uk',
  'schumacherinstitute.org.uk',
  'numfocus.org',
  'piratpartiet.se',
  'reparations.org',
  'fya.org.au',
  'huddlecraft.com',
  'muslimbenefits.org',
  'themuseumofhumanachievement.com',
  'gatherfor.org',
  'massvis.se',
  'coopcloud.tech',
  'pactcollective.xyz',
  'citizenspring.earth',
  'thesocialchangenest.org',
  'protozoa.nz',
  'oficonsortium.org',
  'giftcollective.nz',
  'metagov.org',
  'mangabaka.org',
  'donate.buggywuggy.org',
];

export const isTrustedRedirectURL = (url: URL) => {
  if (url.protocol !== 'https:') {
    return false;
  } else if (url.port && url.port !== '443') {
    return false;
  }

  const host = url.host.replace(/^www\./, '');
  if (TRUSTED_DOMAINS.includes(host)) {
    return true;
  }

  return TRUSTED_ROOT_DOMAINS.some(domain => {
    return host === domain || host.endsWith(`.${domain}`);
  });
};

const getFirstQueryValue = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

/**
 * Returns the parent slug and the account type (`events`/`projects`) that the URL nests the account under, if any.
 * Supports `/:parentCollectiveSlug/:collectiveType(events|projects)/:slug` and the legacy
 * `/:collectiveSlug/:verb(events|projects)/:eventSlug` routes.
 */
type RouterQuery = Record<string, string | string[] | undefined>;

type AccountWithParentSlug =
  | {
      slug?: string | null;
      type?: string | null;
      parentCollective?: { slug?: string } | null;
      parent?: { slug?: string } | null;
    }
  | null
  | undefined;

const getParentFromQuery = (query: RouterQuery): { parentSlug?: string; type?: string } => {
  if (query.parentCollectiveSlug) {
    return {
      parentSlug: getFirstQueryValue(query.parentCollectiveSlug),
      type: getFirstQueryValue(query.collectiveType),
    };
  } else if (query.eventSlug && query.collectiveSlug && ['events', 'projects'].includes(query.verb as string)) {
    // `includes` only matches a plain string
    return { parentSlug: getFirstQueryValue(query.collectiveSlug), type: query.verb as string };
  } else {
    return {};
  }
};

/**
 * Returns the slug of the account a contribution flow page is for. `eventSlug` is a route param of the
 * `/:collectiveSlug/:verb(events|projects)/:eventSlug/order/:tierId` route only: it is used when `asPath` is that route,
 * and ignored everywhere else (other routes, embeds, or without `asPath`).
 */
export const getContributionFlowAccountSlug = (query: RouterQuery, asPath?: string): string | undefined => {
  const eventSlug = getFirstQueryValue(query.eventSlug);
  if (eventSlug && asPath) {
    // Next matches routes case-insensitively
    const [, , type, pathEventSlug, action] = asPath.split(/[?#]/)[0].toLowerCase().split('/');
    if (['events', 'projects'].includes(type) && pathEventSlug === eventSlug.toLowerCase() && action === 'order') {
      return eventSlug;
    }
  }

  return getFirstQueryValue(query.collectiveSlug);
};

/**
 * Returns true if the URL nests the account under a parent (`/:parentCollectiveSlug/(events|projects)/:slug`)
 * that is not its actual parent, or if the account is not an event/project at all.
 */
export const isNestedUnderWrongParent = (query: RouterQuery, account: AccountWithParentSlug): boolean => {
  const { parentSlug: urlParentSlug, type: urlType } = getParentFromQuery(query);
  if (!urlParentSlug || !account) {
    return false;
  } else if (
    !([CollectiveType.EVENT, CollectiveType.PROJECT] as Array<string | null | undefined>).includes(account.type)
  ) {
    return true;
  }

  const parent = account.parentCollective || account.parent;
  const expectedType = account.type === CollectiveType.EVENT ? 'events' : 'projects';
  return Boolean(
    (parent?.slug && parent.slug.toLowerCase() !== urlParentSlug.toLowerCase()) ||
    (urlType && urlType !== expectedType),
  );
};

/**
 * Returns the query string of a URL (without the leading `?`, minus `parentCollectiveSlug` so that a
 * stray `?parentCollectiveSlug=` can't make a redirect loop) and its hash (with the leading `#`).
 */
const getSearchAndHashWithoutParent = (url = ''): { search: string; hash: string } => {
  const { searchParams, hash } = new URL(url, 'http://localhost');
  searchParams.delete('parentCollectiveSlug');
  return { search: searchParams.toString(), hash };
};

/** Route params that nest an account under its parent, never part of the redirect's query string */
const NESTED_ROUTE_PARAMS = ['parentCollectiveSlug', 'collectiveType', 'collectiveSlug', 'eventSlug'];

/**
 * Server-side counterpart of `addParentToURLIfMissing`: returns a (temporary) redirect to `${accountRoute}${subPath}`
 * when the URL nests the account under the wrong parent.
 *
 * @param query `context.query`, which mixes the route params (from the rewrite) with the actual query string. Note that
 * `context.resolvedUrl` can't be used instead: on client-side navigations, it also contains the route params.
 * @param routeParams the page's own route params, removed from the query string along with `NESTED_ROUTE_PARAMS`
 */
export const getWrongParentRedirect = (
  query: RouterQuery,
  account: Parameters<typeof getCollectivePageRoute>[0],
  subPath = '',
  routeParams: string[] = [],
): { destination: string; permanent: false } | null => {
  const accountRoute = getCollectivePageRoute(account);
  if (!accountRoute || !isNestedUnderWrongParent(query, account)) {
    return null;
  }

  const searchParams = new URLSearchParams();
  Object.entries(omit(query, [...NESTED_ROUTE_PARAMS, ...routeParams])).forEach(([key, value]) => {
    ([] as Array<string | undefined>)
      .concat(value as string | string[] | undefined)
      .forEach(v => !isNil(v) && searchParams.append(key, v));
  });

  const search = searchParams.toString();
  const pathname = `${accountRoute}${subPath}`;
  return { destination: search ? `${pathname}?${search}` : pathname, permanent: false };
};

export const addParentToURLIfMissing = (
  router: Pick<NextRouter, 'query' | 'asPath' | 'replace'>,
  account: Parameters<typeof getCollectivePageRoute>[0],
  url = '',
  queryParams: ParsedUrlQueryInput | undefined = undefined,
  options: { prefix?: string } = {},
) => {
  const accountRoute = getCollectivePageRoute(account);
  if (!accountRoute) {
    return;
  }

  const isWrongParent = isNestedUnderWrongParent(router.query, account);
  const isMissingParent =
    ([CollectiveType.EVENT, CollectiveType.PROJECT] as Array<string | null | undefined>).includes(account?.type) &&
    !getParentFromQuery(router.query).parentSlug;

  if (!isWrongParent && !isMissingParent) {
    return;
  }

  const cleanUrl = url.split(/[?#]/)[0];
  const prefix = options?.prefix || '';
  const pathname = `${prefix}${accountRoute}${cleanUrl}`;
  const { search, hash } = getSearchAndHashWithoutParent(router.asPath);
  const target = isUndefined(queryParams)
    ? `${pathname}${search ? `?${search}` : ''}${hash}`
    : { pathname, query: queryParams, hash };

  // Replace rather than push, so that "Back" doesn't return to the URL that triggers this again. A wrong parent needs
  // a full navigation so that the page's query (and data) match the corrected URL.
  router.replace(target, undefined, { shallow: !isWrongParent });
};

export const isRelativeHref = (href: string | null | undefined) => {
  if (!href) {
    return true;
  }

  // We force all relative URLs to start with `/`
  href = href.trim();
  return href.startsWith('/') && isValidRelativeUrl(href);
};

export const getProfileCompletionRoute = (currentPath: string | null | undefined) => {
  if (!currentPath || !isRelativeHref(currentPath) || currentPath === '/') {
    return '/signup/profile';
  }

  return `/signup/profile?next=${encodeURIComponent(currentPath)}`;
};

export async function followOrderRedirectUrl(
  router: Pick<NextRouter, 'push'>,
  collective: { slug: string },
  order: {
    id: string;
    legacyId: number;
    status?: string | null;
    transactions?: Array<{ id?: string; legacyId?: number; type?: string } | null> | null;
  },
  redirectUrl: unknown,
  { shouldRedirectParent = false } = {},
) {
  // `URL` converts its argument to a string and throws if it isn't a valid URL
  const url = new URL(redirectUrl as string);
  url.searchParams.set('orderId', String(order.legacyId));
  url.searchParams.set('orderIdV2', order.id);
  url.searchParams.set('status', String(order.status));
  const transaction = find(order.transactions, { type: TransactionTypes.CREDIT });
  if (transaction) {
    url.searchParams.set('transactionid', String(transaction.legacyId));
    url.searchParams.set('transactionIdV2', String(transaction.id));
  }

  const fallback = `/${collective.slug}/donate/success?OrderId=${order.id}`;
  if (isTrustedRedirectURL(url)) {
    if (shouldRedirectParent) {
      window.parent.location.href = url.href;
    } else {
      window.location.href = url.href;
    }
  } else {
    router.push({
      pathname: '/external-redirect',
      query: { url: url.href, fallback, shouldRedirectParent },
    });
  }

  return url;
}

export const getFileExtensionFromUrl = (url: string | null | undefined) => {
  if (!url) {
    return null;
  }

  try {
    const urlObject = new URL(url);
    const pathParts = urlObject.pathname.split('.');
    return pathParts[pathParts.length - 1].toLowerCase();
  } catch {
    return null;
  }
};

export const getTaxFormPDFServiceUrl = (type: TaxFormType, values: unknown, { isFinal = false } = {}): string => {
  const url = new URL(`${PDF_SERVICE_URL}/tax-forms/${type}.pdf`);
  const base64Values = Buffer.from(JSON.stringify(values)).toString('base64');
  url.searchParams.set('formType', type);
  url.searchParams.set('values', base64Values);
  url.searchParams.set('isFinal', isFinal.toString());
  return url.toString();
};

export const getExpensePageUrl = (expense: {
  account: Parameters<typeof getCollectivePageRoute>[0];
  legacyId: Expense['legacyId'];
}) => {
  return `${getCollectivePageRoute(expense.account)}/expenses/${expense.legacyId}`;
};

const getUpdatePageUrl = (update: Update) => {
  return `${getCollectivePageRoute(update.account)}/updates/${update.slug}`;
};

export const getUpdateUrl = (update: Update, loggedInUser: LoggedInUser | null) => {
  if (loggedInUser && loggedInUser.isAdminOfCollective(update.account)) {
    return `${getDashboardRoute(update.account, 'updates')}/${update.id}`;
  } else {
    return getUpdatePageUrl(update);
  }
};

const getOrderPageUrl = (order: Order) => {
  return `${getCollectivePageRoute(order.toAccount)}/contributions/${order.legacyId}`;
};

export const getOrderUrl = (order: Order, loggedInUser: LoggedInUser | null) => {
  if (loggedInUser) {
    if (loggedInUser.isAdminOfCollective(order.fromAccount)) {
      return `${getDashboardRoute(order.fromAccount, 'contributions')}?orderId=${order.id}`;
    } else if (loggedInUser.isAdminOfCollective(order.toAccount)) {
      return `${getDashboardRoute(order.toAccount, 'incoming-contributions')}?orderId=${order.id}`;
    }
  }

  return getOrderPageUrl(order);
};

const getConversationPageUrl = (conversation: Conversation) => {
  return `${getCollectivePageRoute(conversation.account)}/conversations/${conversation.slug}-${conversation.id}`;
};

export const getHostApplicationDashboardUrl = (application: HostApplication, loggedInUser: LoggedInUser) => {
  if (loggedInUser.isAdminOfCollective(application.host) || loggedInUser.isHostAdmin(application.account)) {
    return `${getDashboardRoute(application.host, 'host-applications')}?hostApplicationId=${application.id}`;
  } else {
    return `${getDashboardRoute(application.account, 'host')}`;
  }
};

export const getCommentUrl = (comment: Comment, loggedInUser: LoggedInUser) => {
  const commentAnchor = `#comment-${new Date(comment.createdAt).getTime()}`;
  if (comment.update) {
    return `${getUpdatePageUrl(comment.update)}${commentAnchor}`;
  } else if (comment.conversation) {
    return `${getConversationPageUrl(comment.conversation)}${commentAnchor}`;
  } else if (comment.expense) {
    return `${getExpensePageUrl(comment.expense)}${commentAnchor}`;
  } else if (comment.order) {
    return `${getOrderPageUrl(comment.order)}${commentAnchor}`;
  } else if (comment.hostApplication) {
    return getHostApplicationDashboardUrl(comment.hostApplication, loggedInUser);
  } else {
    return getCollectivePageRoute(comment.account);
  }
};

export function getPermalinkUrl(publicId: string): string {
  return `${getWebsiteUrl()}/permalink/${publicId}`;
}
