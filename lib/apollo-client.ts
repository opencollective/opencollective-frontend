// This file is mostly adapted from:
// https://github.com/zeit/next.js/blob/3949c82bdfe268f841178979800aa8e71bbf412c/examples/with-apollo/lib/initApollo.js

import type { NormalizedCacheObject, OperationVariables, QueryOptions } from '@apollo/client';
import { ApolloClient, ApolloError, ApolloLink, HttpLink, InMemoryCache, useQuery } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { onError } from '@apollo/client/link/error';
import { mergeDeep } from '@apollo/client/utilities';
import { createUploadLink } from 'apollo-upload-client';
import type { GraphQLFormattedError } from 'graphql';
import { isUndefined, omitBy, pick } from 'lodash-es';
import type { GetServerSidePropsContext, GetServerSidePropsResult, Redirect } from 'next';

import TwoFactorAuthenticationApolloLink from './two-factor-authentication/TwoFactorAuthenticationApolloLink';
import type { TwoFactorAuthContextValue } from './two-factor-authentication/TwoFactorAuthenticationContext';
import type { OCError } from './errors';
import { getErrorFromGraphqlException, isNotFoundGraphQLException } from './errors';
import { fetchAbortableUntilResponse } from './fetch-abort-until-response';
import { addInternalApiKeyToBody } from './internal-api-key';
import { getFromLocalStorage, LOCAL_STORAGE_KEYS } from './local-storage';
import { parseToBoolean } from './utils';

let apolloClient: ApolloClient<NormalizedCacheObject>;
let customAgent: ((url: URL) => unknown) | undefined;

const INTERNAL_API_V1_URL = process.env.INTERNAL_API_V1_URL;
const INTERNAL_API_V2_URL = process.env.INTERNAL_API_V2_URL;
const INTERNAL_API_V1_OPERATION_NAMES = process.env.INTERNAL_API_V1_OPERATION_NAMES;
const INTERNAL_API_V2_OPERATION_NAMES = process.env.INTERNAL_API_V2_OPERATION_NAMES;

export const APOLLO_STATE_PROP_NAME = '__APOLLO_STATE__' as const;
// ts-unused-exports:disable-next-line
export const APOLLO_ERROR_PROP_NAME = '__APOLLO_ERROR__' as const;
export const APOLLO_VARIABLES_PROP_NAME = '__APOLLO_VARIABLES__' as const;
export const APOLLO_QUERY_DATA_PROP_NAME = '__APOLLO_QUERY_DATA__' as const;

const getBaseApiUrl = (apiVersion: 'v1' | 'v2', internal = false) => {
  if (process.browser) {
    return '/api';
  }

  if (internal) {
    if (apiVersion === 'v1' && INTERNAL_API_V1_URL) {
      return INTERNAL_API_V1_URL;
    } else if (apiVersion === 'v2' && INTERNAL_API_V2_URL) {
      return INTERNAL_API_V2_URL;
    }
  }

  return process.env.API_URL || 'https://api.opencollective.com';
};

/**
 * Returns the GraphQL api url for the appropriate api version and environment.
 * @param {string} version - api version. Defaults to v1.
 * @returns {string} GraphQL api url.
 */
const getGraphqlUrl = (apiVersion: 'v1' | 'v2', internal = false) => {
  // Server-side, the internal API key is sent in the request body (see `serverSideFetch`), never in the URL
  return `${getBaseApiUrl(apiVersion, internal)}/graphql/${apiVersion}`;
};

const getCustomAgent = () => {
  if (typeof window === 'undefined' && !customAgent) {
    const { FETCH_AGENT_KEEP_ALIVE, FETCH_AGENT_KEEP_ALIVE_MSECS } = process.env;
    const keepAlive = FETCH_AGENT_KEEP_ALIVE !== undefined ? parseToBoolean(FETCH_AGENT_KEEP_ALIVE) : true;
    const keepAliveMsecs = FETCH_AGENT_KEEP_ALIVE_MSECS ? Number(FETCH_AGENT_KEEP_ALIVE_MSECS) : 10000;
    const http = require('http'); // eslint-disable-line @typescript-eslint/no-require-imports
    const https = require('https'); // eslint-disable-line @typescript-eslint/no-require-imports
    const httpAgent = new http.Agent({ keepAlive, keepAliveMsecs });
    const httpsAgent = new https.Agent({ keepAlive, keepAliveMsecs });
    customAgent = (_parsedURL: URL) => (_parsedURL.protocol === 'http:' ? httpAgent : httpsAgent);
  }
  return customAgent;
};

const logRequest = (
  action = 'Fetched',
  start: bigint,
  options: RequestInit,
  result?: { headers: Pick<Headers, 'get'> },
) => {
  const end = process.hrtime.bigint();
  const executionTime = Math.round(Number(end - start) / 1000000);
  const apiExecutionTime = result?.headers.get('Execution-Time');
  const graphqlCache = result?.headers.get('GraphQL-Cache');
  const latencyTime = apiExecutionTime ? executionTime - Number(apiExecutionTime) : null;
  const body = JSON.parse(options.body as string); // GraphQL requests have a JSON body
  if (body.operationName || body.variables) {
    const pickList = [
      'CollectiveId',
      'collectiveSlug',
      'CollectiveSlug',
      'id',
      'legacyId',
      'legacyExpenseId',
      'slug',
      'term',
      'tierId',
    ];
    const operationName = body.operationName || 'anonymous GraphQL query';
    const variables = process.env.NODE_ENV === 'development' ? body.variables : pick(body.variables || {}, pickList);
    // eslint-disable-next-line no-console
    console.log(
      `-> ${action}`,
      operationName,
      variables,
      executionTime ? `in ${executionTime}ms` : '',
      latencyTime ? `latency=${latencyTime}ms` : '',
      graphqlCache ? `GraphQL Cache ${graphqlCache}` : '',
    );
  }
};

async function serverSideFetch(url: RequestInfo | URL, options: RequestInit = {}) {
  if (typeof window === 'undefined') {
    const nodeFetch = require('node-fetch'); // eslint-disable-line @typescript-eslint/no-require-imports

    (options as RequestInit & { agent?: unknown }).agent = getCustomAgent(); // `agent` is specific to `node-fetch`
    options.body = addInternalApiKeyToBody(options.body);

    // Add headers to help the API identify origin of requests
    options.headers = options.headers || {};
    const headers = options.headers as Record<string, string | undefined>; // Apollo passes a plain object
    headers['oc-env'] = process.env.OC_ENV;
    headers['oc-secret'] = process.env.OC_SECRET;
    headers['oc-application'] = process.env.OC_APPLICATION;
    headers['oc-version'] = process.env.HEROKU_SLUG_COMMIT?.slice(0, 7);
    headers['user-agent'] = 'opencollective-frontend/1.0 node-fetch/1.0';

    // Start benchmarking if the request is server side
    const start = process.hrtime.bigint();

    try {
      const result = await nodeFetch(url, options);

      // Complete benchmark measure and log
      if (parseToBoolean(process.env.GRAPHQL_BENCHMARK)) {
        logRequest('Fetched', start, options, result);
      }

      return result;
    } catch (error) {
      if (parseToBoolean(process.env.GRAPHQL_BENCHMARK)) {
        logRequest('Failed', start, options);
      }
      throw error;
    }
  }
}

type ClientOptions = {
  twoFactorAuthContext?: Partial<TwoFactorAuthContextValue> | null;
  accessToken?: string | null;
};

function createLink({ twoFactorAuthContext, accessToken = null }: ClientOptions) {
  const authLink = setContext((_, { headers }) => {
    const token = accessToken || getFromLocalStorage(LOCAL_STORAGE_KEYS.ACCESS_TOKEN);
    if (token) {
      return {
        headers: {
          authorization: `Bearer ${token}`,
          ...headers,
        },
      };
    }
    return {};
  });

  const IGNORED_GRAPHQL_ERROR_CODES = ['ContentNotReady'];

  const errorLink = onError(({ graphQLErrors, networkError }) => {
    if (graphQLErrors) {
      graphQLErrors.map(error => {
        const errorCode = error?.extensions?.code;
        if (typeof errorCode === 'string' && IGNORED_GRAPHQL_ERROR_CODES.includes(errorCode)) {
          return;
        }

        if (error) {
          const { message, locations, path } = error;
          // eslint-disable-next-line no-console
          console.error(`[GraphQL error]: Message: ${message}, Location: ${locations}, Path: ${path}`);
          return;
        }

        // eslint-disable-next-line no-console
        console.error('[GraphQL error]: Received null error');
      });
    }

    if (networkError) {
      // eslint-disable-next-line no-console
      console.error(`[Network error]: ${networkError}`);
    }
  });

  const sentryLink = setContext((_, { headers }) => {
    if (
      headers?.['x-sentry-force-sample'] ||
      (typeof window !== 'undefined' && window.location.search.includes('forceSentryTracing=1'))
    ) {
      return {
        headers: { ...headers, 'x-sentry-force-sample': '1' },
      };
    }
    return {};
  });

  // In the browser, `apollo-upload-client` aborts every request once it completes: see `fetchAbortableUntilResponse`
  const linkFetch = process.browser ? fetchAbortableUntilResponse() : serverSideFetch;

  // The values are `undefined` when the environment variables aren't set
  const httpHeaders = {
    'oc-application': process.env.OC_APPLICATION,
    'oc-version': process.env.HEROKU_SLUG_COMMIT?.slice(0, 7),
  } as Record<string, string>;

  const apiV1DefaultLink = createUploadLink({
    uri: getGraphqlUrl('v1'),
    fetch: linkFetch,
    headers: { ...httpHeaders, 'Apollo-Require-Preflight': 'true' },
    formDataAppendFile(formData, fieldName, file) {
      formData.append(fieldName, new Blob([file as File], { type: file.type }), (file as File).name);
    },
  });
  const apiV2DefaultLink = createUploadLink({
    uri: getGraphqlUrl('v2'),
    fetch: linkFetch,
    headers: { ...httpHeaders, 'Apollo-Require-Preflight': 'true' },
    formDataAppendFile(formData, fieldName, file) {
      formData.append(fieldName, new Blob([file as File], { type: file.type }), (file as File).name);
    },
  });

  // Setup internal links handling to be able to split traffic to different API servers
  const apiV1Link =
    INTERNAL_API_V1_URL && !process.browser
      ? ApolloLink.split(
          ({ operationName }) =>
            !INTERNAL_API_V1_OPERATION_NAMES || INTERNAL_API_V1_OPERATION_NAMES.split(',').includes(operationName),
          new HttpLink({ uri: getGraphqlUrl('v1', true), fetch: linkFetch, headers: httpHeaders }),
          apiV1DefaultLink,
        )
      : apiV1DefaultLink;

  const apiV2Link =
    INTERNAL_API_V2_URL && !process.browser
      ? ApolloLink.split(
          ({ operationName }) =>
            !INTERNAL_API_V2_OPERATION_NAMES || INTERNAL_API_V2_OPERATION_NAMES.split(',').includes(operationName),
          new HttpLink({ uri: getGraphqlUrl('v2', true), fetch: linkFetch, headers: httpHeaders }),
          apiV2DefaultLink,
        )
      : apiV2DefaultLink;

  /** Depending on the value of the context.apiVersion we choose to use the link for the api
   * v1 or the api v2.
   */
  const httpLink = ApolloLink.split(
    operation => operation.getContext().apiVersion === '1', // Routes the query to the proper client
    apiV1Link,
    apiV2Link,
  );

  // The prompt is only missing on the server, where no 2FA prompt can be opened
  const twoFactorAuthLink = new TwoFactorAuthenticationApolloLink(twoFactorAuthContext as TwoFactorAuthContextValue);

  return ApolloLink.from([sentryLink, errorLink, authLink, twoFactorAuthLink, httpLink]);
}

function createInMemoryCache() {
  const inMemoryCache = new InMemoryCache({
    // Documentation:
    // https://www.apollographql.com/docs/react/data/fragments/#using-fragments-with-unions-and-interfaces
    possibleTypes: {
      Transaction: ['Expense', 'Order', 'Debit', 'Credit'],
      CollectiveInterface: ['Collective', 'Event', 'Project', 'Fund', 'Organization', 'User', 'Vendor', 'Platform'],
      Account: [
        'Collective',
        'Host',
        'Individual',
        'Fund',
        'Project',
        'Bot',
        'Event',
        'Organization',
        'Vendor',
        'Platform',
      ],
      AccountWithHost: ['Collective', 'Event', 'Fund', 'Project', 'Platform'],
      AccountWithParent: ['Event', 'Project', 'Platform'],
      AccountWithContributions: ['Collective', 'Organization', 'Event', 'Fund', 'Project', 'Host'],
      AccountWithPlatformSubscription: ['Organization', 'Collective'],
      KYCProviderData: ['ManualKYCProviderData', 'PersonaKYCProviderData'],
    },
    // Documentation:
    // https://www.apollographql.com/docs/react/caching/cache-field-behavior/#merging-non-normalized-objects
    typePolicies: {
      Event: {
        fields: {
          tiers: {
            merge(existing, incoming) {
              return incoming;
            },
          },
        },
      },
      Host: {
        fields: {
          metrics: {
            merge: true,
          },
        },
      },
      // A result's score depends on the search: never normalize it by the result's ID
      SearchResultScore: {
        keyFields: false,
      },
      // Add this for search results pagination
      SearchResults: {
        fields: {
          accounts: {
            keyArgs: false, // Don't separate cache by any args, we handle it manually
            merge(existing, incoming, { args, variables }) {
              // If no existing data or offset is 0, replace with incoming
              if (!existing || args?.offset === 0) {
                return incoming;
              }

              // Check if the component explicitly requested infinite scroll behavior
              // This is set via a special variable: __infiniteScroll: true
              const isInfiniteScroll = (variables as { __infiniteScroll?: boolean })?.__infiniteScroll === true;

              if (isInfiniteScroll) {
                // A next page that failed (e.g. a search too broad for PostgreSQL) keeps the results already loaded
                if (!incoming) {
                  return existing;
                }
                // Infinite scroll mode: append new results to existing ones
                return {
                  ...incoming,
                  highlights: { ...existing.highlights, ...incoming.highlights },
                  scores: [...(existing.scores || []), ...(incoming.scores || [])],
                  collection: {
                    ...incoming.collection,
                    nodes: [...existing.collection.nodes, ...incoming.collection.nodes],
                  },
                };
              }

              // Regular pagination mode: replace results
              return incoming;
            },
          },
          expenses: {
            keyArgs: false,
            merge(existing, incoming, { args, variables }) {
              if (!existing || args?.offset === 0) {
                return incoming;
              }

              const isInfiniteScroll = (variables as { __infiniteScroll?: boolean })?.__infiniteScroll === true;

              if (isInfiniteScroll) {
                if (!incoming) {
                  return existing; // A next page that failed keeps the results already loaded
                }
                return {
                  ...incoming,
                  highlights: { ...existing.highlights, ...incoming.highlights },
                  scores: [...(existing.scores || []), ...(incoming.scores || [])],
                  collection: {
                    ...incoming.collection,
                    nodes: [...existing.collection.nodes, ...incoming.collection.nodes],
                  },
                };
              }

              return incoming;
            },
          },
          orders: {
            keyArgs: false,
            merge(existing, incoming, { args, variables }) {
              if (!existing || args?.offset === 0) {
                return incoming;
              }

              const isInfiniteScroll = (variables as { __infiniteScroll?: boolean })?.__infiniteScroll === true;

              if (isInfiniteScroll) {
                if (!incoming) {
                  return existing; // A next page that failed keeps the results already loaded
                }
                return {
                  ...incoming,
                  highlights: { ...existing.highlights, ...incoming.highlights },
                  scores: [...(existing.scores || []), ...(incoming.scores || [])],
                  collection: {
                    ...incoming.collection,
                    nodes: [...existing.collection.nodes, ...incoming.collection.nodes],
                  },
                };
              }

              return incoming;
            },
          },
          transactions: {
            keyArgs: false,
            merge(existing, incoming, { args, variables }) {
              if (!existing || args?.offset === 0) {
                return incoming;
              }

              const isInfiniteScroll = (variables as { __infiniteScroll?: boolean })?.__infiniteScroll === true;

              if (isInfiniteScroll) {
                if (!incoming) {
                  return existing; // A next page that failed keeps the results already loaded
                }
                return {
                  ...incoming,
                  highlights: { ...existing.highlights, ...incoming.highlights },
                  scores: [...(existing.scores || []), ...(incoming.scores || [])],
                  collection: {
                    ...incoming.collection,
                    nodes: [...existing.collection.nodes, ...incoming.collection.nodes],
                  },
                };
              }

              return incoming;
            },
          },
          updates: {
            keyArgs: false,
            merge(existing, incoming, { args, variables }) {
              if (!existing || args?.offset === 0) {
                return incoming;
              }

              const isInfiniteScroll = (variables as { __infiniteScroll?: boolean })?.__infiniteScroll === true;

              if (isInfiniteScroll) {
                if (!incoming) {
                  return existing; // A next page that failed keeps the results already loaded
                }
                return {
                  ...incoming,
                  highlights: { ...existing.highlights, ...incoming.highlights },
                  scores: [...(existing.scores || []), ...(incoming.scores || [])],
                  collection: {
                    ...incoming.collection,
                    nodes: [...existing.collection.nodes, ...incoming.collection.nodes],
                  },
                };
              }

              return incoming;
            },
          },
          comments: {
            keyArgs: false,
            merge(existing, incoming, { args, variables }) {
              if (!existing || args?.offset === 0) {
                return incoming;
              }

              const isInfiniteScroll = (variables as { __infiniteScroll?: boolean })?.__infiniteScroll === true;

              if (isInfiniteScroll) {
                if (!incoming) {
                  return existing; // A next page that failed keeps the results already loaded
                }
                return {
                  ...incoming,
                  highlights: { ...existing.highlights, ...incoming.highlights },
                  scores: [...(existing.scores || []), ...(incoming.scores || [])],
                  collection: {
                    ...incoming.collection,
                    nodes: [...existing.collection.nodes, ...incoming.collection.nodes],
                  },
                };
              }

              return incoming;
            },
          },
          hostApplications: {
            keyArgs: false,
            merge(existing, incoming, { args, variables }) {
              if (!existing || args?.offset === 0) {
                return incoming;
              }

              const isInfiniteScroll = (variables as { __infiniteScroll?: boolean })?.__infiniteScroll === true;

              if (isInfiniteScroll) {
                if (!incoming) {
                  return existing; // A next page that failed keeps the results already loaded
                }
                return {
                  ...incoming,
                  highlights: { ...existing.highlights, ...incoming.highlights },
                  scores: [...(existing.scores || []), ...(incoming.scores || [])],
                  collection: {
                    ...incoming.collection,
                    nodes: [...existing.collection.nodes, ...incoming.collection.nodes],
                  },
                };
              }

              return incoming;
            },
          },
        },
      },
      Tier: {
        keyFields: ['id'],
      },
    },
  });

  return inMemoryCache;
}

type InitClientOptions = ClientOptions & { initialState?: NormalizedCacheObject | null };

function createClient({ initialState = null, twoFactorAuthContext = null, accessToken = null }: InitClientOptions) {
  const cache = createInMemoryCache();
  if (initialState) {
    cache.restore(initialState);
  }

  const link = createLink({ twoFactorAuthContext, accessToken });

  return new ApolloClient({
    cache,
    link,
    devtools: { enabled: process.browser },
    ssrMode: !process.browser, // Disables forceFetch on the server (so queries are only run once)
    ssrForceFetchDelay: 100, // See https://www.apollographql.com/docs/react/performance/server-side-rendering/#store-rehydration
  });
}

export function initClient({
  initialState = null,
  twoFactorAuthContext = null,
  accessToken = null,
}: InitClientOptions = {}): ReturnType<typeof createClient> {
  // Make sure to create a new client for every server-side request so that data
  // isn't shared between connections (which would be bad)
  if (!process.browser) {
    return createClient({ initialState, accessToken });
  }

  // Reuse client on the client-side
  if (!apolloClient) {
    apolloClient = createClient({ initialState, twoFactorAuthContext });
  }

  // If the page has Next.js data fetching methods that use Apollo Client, the initial state
  // get hydrated here
  if (initialState) {
    // Get existing cache, loaded during client side data fetching
    const existingCache = apolloClient.extract();

    // Merge the existing cache into data passed from getStaticProps/getServerSideProps
    const data = mergeDeep(initialState, existingCache);

    // Restore the cache with the merged data
    apolloClient.cache.restore(data);
  }

  return apolloClient;
}

type SSRQueryHelperProps<TVariables, TQueryData> = {
  [APOLLO_STATE_PROP_NAME]: NormalizedCacheObject;
  [APOLLO_VARIABLES_PROP_NAME]: Partial<TVariables>;
  [APOLLO_ERROR_PROP_NAME]: string;
  [APOLLO_QUERY_DATA_PROP_NAME]: TQueryData;
};

type IgnorableError = (error: GraphQLFormattedError) => boolean;

/**
 * With `errorPolicy: 'all'`, whether a result with errors must be treated as a failure: always for a network error,
 * and for any GraphQL error that `isIgnorableError` does not accept (all of them without it).
 */
export const hasBlockingError = (
  error: Pick<ApolloError, 'networkError' | 'graphQLErrors'> | undefined | null,
  isIgnorableError?: IgnorableError,
): boolean =>
  Boolean(error) &&
  (Boolean(error!.networkError) ||
    error!.graphQLErrors.length === 0 ||
    error!.graphQLErrors.some(graphQLError => !isIgnorableError?.(graphQLError)));

export type Context = GetServerSidePropsContext & {
  req: GetServerSidePropsContext['req'] & { apolloClient: ApolloClient<unknown> };
};

/**
 * A helper to easily plug Apollo on functional components that use `getServerSideProps` thats make sure that
 * the server-side query and the client-side query/variables are the same; to properly rehydrate the cache.
 */
export function getSSRQueryHelpers<
  TVariables extends OperationVariables,
  TProps = Record<string, unknown>,
  TQueryData = Record<string, unknown>,
>({
  query,
  getVariablesFromContext = undefined,
  getPropsFromContext = undefined,
  skipClientIfSSRThrows404 = false,
  getRedirectFromContext = undefined,
  isIgnorableError = undefined,
  ...queryOptions
}: QueryOptions<TVariables> & {
  getPropsFromContext?: (context: Context) => TProps;
  getVariablesFromContext?: (context: Context, props: Partial<TProps>) => TVariables;
  skipClientIfSSRThrows404?: boolean;
  /** Called with the query result: return a redirect to send instead of rendering the page */
  getRedirectFromContext?: (context: Context, queryResult: TQueryData) => Redirect | null;
  /** With `errorPolicy: 'all'`, the GraphQL errors that leave the result usable (the other ones fail the query) */
  isIgnorableError?: IgnorableError;
  preload?: (client: ApolloClient<unknown>, queryResult: TQueryData) => Promise<void>;
}) {
  type ServerSideProps = TProps & SSRQueryHelperProps<TVariables, TQueryData>;
  return {
    getServerSideProps: async (context: Context): Promise<GetServerSidePropsResult<ServerSideProps>> => {
      const props = (getPropsFromContext && getPropsFromContext(context)) || {};
      const variables = ((getVariablesFromContext && getVariablesFromContext(context, props)) || {}) as TVariables;
      const client = context.req.apolloClient;

      let error, result;
      try {
        result = await client.query<TQueryData, TVariables>({ query, variables, ...queryOptions }); // Not handling the result here, we just want to make sure the query result is in the cache
        // With `errorPolicy: 'all'` the query does not throw on GraphQL errors: fail on the ones that are not ignorable
        if (
          result.errors?.length &&
          hasBlockingError({ networkError: null, graphQLErrors: result.errors }, isIgnorableError)
        ) {
          const { errors } = result;
          result = undefined; // Same as a query that throws: no data
          throw new ApolloError({ graphQLErrors: errors });
        }
        if (queryOptions.preload) {
          await queryOptions.preload(client, result?.data);
        }
      } catch (e) {
        error = e;
      }

      const redirect = !error && result?.data && getRedirectFromContext?.(context, result.data);
      if (redirect) {
        return { redirect };
      }

      return {
        props: {
          ...omitBy<TProps>(props, isUndefined),
          [APOLLO_STATE_PROP_NAME]: client.cache.extract() as NormalizedCacheObject,
          [APOLLO_VARIABLES_PROP_NAME]: omitBy<TVariables>(variables, isUndefined) as Partial<TVariables>,
          [APOLLO_ERROR_PROP_NAME]: !error ? null : JSON.parse(JSON.stringify(error)),
          [APOLLO_QUERY_DATA_PROP_NAME]: result?.data || null,
        } as ServerSideProps,
      };
    },
    useQuery: (pageProps: ServerSideProps) => {
      const variables = pageProps[APOLLO_VARIABLES_PROP_NAME] as TVariables;
      let skip = false;
      if (skipClientIfSSRThrows404) {
        const ssrError = pageProps[APOLLO_ERROR_PROP_NAME];
        // Falsy without an SSR error
        skip = (ssrError && isNotFoundGraphQLException(ssrError)) as boolean;
      }

      return useQuery<TQueryData, TVariables>(query, { variables, skip, ...queryOptions });
    },
    getVariablesFromPageProps: (pageProps: ServerSideProps): Partial<TVariables> => {
      return pageProps[APOLLO_VARIABLES_PROP_NAME];
    },
    getSSRErrorFromPageProps: (pageProps: ServerSideProps): OCError => {
      // Falsy without an SSR error
      return (pageProps[APOLLO_ERROR_PROP_NAME] &&
        getErrorFromGraphqlException(pageProps[APOLLO_ERROR_PROP_NAME])) as OCError;
    },
  };
}
