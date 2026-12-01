/**
 * Events and projects are served under their parent's URL (`/:parentSlug/(events|projects)/:slug/...`).
 * Nothing in the routing enforces that `:parentSlug` is the actual parent, so `/opensource/projects/stf`
 * would render `stf` even though it has nothing to do with `opensource`. The helpers here detect these
 * URLs and compute where they should redirect.
 */

const NESTED_PATH_REGEX = /^(\/embed)?\/([^/]+)\/(events|projects)\/([^/]+)(\/.*)?$/;

// Paths that look nested but don't point to an existing account (e.g. `/:parentSlug/events/new`)
const RESERVED_SLUGS = new Set(['new', 'create']);

type NestedAccountPath = {
  prefix: string;
  parentSlug: string;
  collectiveType: 'events' | 'projects';
  slug: string;
  rest: string;
};

export const parseNestedAccountPath = (pathname: string): NestedAccountPath | null => {
  const match = pathname.match(NESTED_PATH_REGEX);
  if (!match) {
    return null;
  }

  const [, prefix = '', parentSlug, collectiveType, slug, rest = ''] = match;
  if (RESERVED_SLUGS.has(slug.toLowerCase())) {
    return null;
  }

  return { prefix, parentSlug, collectiveType: collectiveType as 'events' | 'projects', slug, rest };
};

type AccountInfo = { slug: string; type: string; parent?: { slug: string } | null };

/**
 * Returns the pathname the request should be redirected to, or null if the URL is fine
 * (or if we don't know enough to decide).
 */
export const getNestedAccountRedirectPath = (path: NestedAccountPath, account: AccountInfo | null): string | null => {
  if (!account) {
    return null; // Let the page render its own 404
  }

  if (account.type === 'EVENT' || account.type === 'PROJECT') {
    const parentSlug = account.parent?.slug;
    if (!parentSlug || parentSlug.toLowerCase() === path.parentSlug.toLowerCase()) {
      return null;
    }

    const collectiveType = account.type === 'EVENT' ? 'events' : 'projects';
    return `${path.prefix}/${parentSlug}/${collectiveType}/${path.slug}${path.rest}`;
  }

  // Not a nested account (e.g. `/opensource/projects/some-collective`): send to its top-level URL
  return `${path.prefix}/${account.slug}${path.rest}`;
};

const accountQuery = `
  query NestedAccountRedirect($slug: String!) {
    account(slug: $slug, throwIfMissing: false) {
      id
      slug
      type
      ... on AccountWithParent {
        parent {
          id
          slug
        }
      }
    }
  }
`;

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 1000;
const FETCH_TIMEOUT_MS = 3000;
const cache = new Map<string, { expiresAt: number; account: AccountInfo | null }>();

const getGraphqlV2Url = () => {
  const baseUrl = process.env.INTERNAL_API_V2_URL || process.env.API_URL || 'https://api.opencollective.com';
  const apiKey = process.env.API_KEY;
  return `${baseUrl}/graphql/v2${apiKey ? `?api_key=${apiKey}` : ''}`;
};

/**
 * Fetches the minimal account info needed to check the parent. Returns `undefined` when the
 * API can't be reached, so that callers can fail open.
 */
export const fetchNestedAccountInfo = async (slug: string): Promise<AccountInfo | null | undefined> => {
  const cacheKey = slug.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.account;
  }

  try {
    const response = await fetch(getGraphqlV2Url(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: accountQuery, variables: { slug } }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      return undefined;
    }

    const result = await response.json();
    if (result.errors?.length) {
      return undefined;
    }

    const account: AccountInfo | null = result.data?.account ?? null;
    if (cache.size >= CACHE_MAX_ENTRIES) {
      cache.delete(cache.keys().next().value);
    }
    cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, account });
    return account;
  } catch {
    return undefined;
  }
};
