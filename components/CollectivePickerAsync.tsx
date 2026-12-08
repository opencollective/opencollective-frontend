import React from 'react';
import type { DocumentNode } from '@apollo/client';
import { useLazyQuery } from '@apollo/client';
import { debounce } from 'lodash-es';
import type { IntlShape } from 'react-intl';
import { defineMessages, useIntl } from 'react-intl';

import { CollectiveType } from '../lib/constants/collectives';
import { API_V1_CONTEXT, gqlV1 } from '../lib/graphql/helpers';
import formatCollectiveType from '../lib/i18n/collective-type';

import CollectivePicker from './CollectivePicker';

const collectivePickerSearchQuery = gqlV1 /* GraphQL */ `
  query CollectivePickerSearch(
    $term: String!
    $types: [TypeOfCollective]
    $limit: Int
    $hostCollectiveIds: [Int]
    $parentCollectiveIds: [Int]
    $skipGuests: Boolean
    $includeArchived: Boolean
    $includeVendorsForHostId: Int
    $includeAllVendors: Boolean
    $vendorVisibleToAccountIds: [Int]
  ) {
    search(
      term: $term
      types: $types
      limit: $limit
      hostCollectiveIds: $hostCollectiveIds
      parentCollectiveIds: $parentCollectiveIds
      skipGuests: $skipGuests
      includeArchived: $includeArchived
      includeVendorsForHostId: $includeVendorsForHostId
      includeAllVendors: $includeAllVendors
      vendorVisibleToAccountIds: $vendorVisibleToAccountIds
    ) {
      id
      collectives {
        id
        type
        slug
        name
        currency
        location {
          id
          address
          country
        }
        imageUrl(height: 64)
        hostFeePercent
        isActive
        isArchived
        isHost
        ... on Vendor {
          hasPayoutMethod
          visibleToAccounts {
            id
            slug
            name
          }
        }
        ... on User {
          isTwoFactorAuthEnabled
        }
        ... on Organization {
          isTrustedHost
        }
      }
    }
  }
`;

/** Throttle search function to limit invocations while typing */
type SearchVariables = { term: string } & Record<string, unknown>;

const defaultGetSearchResults = (data: { search?: { collectives?: PickerCollectives } } | undefined) =>
  data?.search?.collectives;

const makeThrottledSearch = () =>
  debounce(
    (searchFunc: (args: { variables: SearchVariables }) => unknown, variables: SearchVariables) =>
      searchFunc({ variables }),
    750,
  );

type SameCollectiveCandidate = { id?: string | number; slug?: string } | null | undefined;

const isSameCollective = (a: SameCollectiveCandidate, b: SameCollectiveCandidate) => {
  if (a?.id && b?.id && a.id === b.id) {
    return true;
  }
  if (a?.slug && b?.slug && a.slug === b.slug) {
    return true;
  }
  return false;
};

const Messages = defineMessages({
  searchForType: {
    id: 'SearchFor',
    defaultMessage: 'Search for {entity}',
  },
  // eslint-disable-next-line camelcase
  searchForType_2: {
    id: 'SearchFor2',
    defaultMessage: 'Search for {entity1} or {entity2}',
  },
  // eslint-disable-next-line camelcase
  searchForType_3: {
    id: 'SearchFor3',
    defaultMessage: 'Search for {entity1}, {entity2} or {entity3}',
  },
  search: {
    id: 'Search',
    defaultMessage: 'Search',
  },
  searchForUsers: {
    defaultMessage: 'Search for Users by name or email',
    id: 'xLF0/9',
  },
});

/**
 * If a single type is selected, will return a label like: `Search for users`
 * Otherwise it just returns `Search`
 */
const getPlaceholder = (
  intl: IntlShape,
  types: string[],
  { useBeneficiaryForVendor }: { useBeneficiaryForVendor?: boolean } = {},
) => {
  const nbTypes = types ? types.length : 0;
  if (nbTypes === 0 || nbTypes > 3) {
    return intl.formatMessage(Messages.search);
  } else if (nbTypes === 1) {
    if (types[0] === CollectiveType.USER) {
      return intl.formatMessage(Messages.searchForUsers);
    } else {
      // Rich-text message descriptors do not type their values; see the `as never` idiom in `lib/errors`
      return intl.formatMessage(Messages.searchForType, {
        entity: formatCollectiveType(intl, types[0], 100, { useBeneficiaryForVendor }),
      } as never);
    }
  } else {
    // Format by passing a map of entities like { entity1: 'Collectives' }
    return intl.formatMessage(
      // `nbTypes` is 2 or 3 here: the other cases are handled above
      Messages[`searchForType_${nbTypes}` as 'searchForType_2' | 'searchForType_3'],
      types.reduce<Record<string, string>>((i18nParams, type, index) => {
        i18nParams[`entity${index + 1}`] = formatCollectiveType(intl, type, 100, { useBeneficiaryForVendor });
        return i18nParams;
      }, {}) as never,
    );
  }
};

type PickerCollectives = React.ComponentProps<typeof CollectivePicker>['collectives'];

type CollectivePickerAsyncProps = Omit<React.ComponentProps<typeof CollectivePicker>, 'collectives'> & {
  limit?: number;
  /** A single ID works too: GraphQL coerces it to a list */
  hostCollectiveIds?: number | number[];
  parentCollectiveIds?: number[];
  /** Search with an empty term on mount, to display results before the user types */
  preload?: boolean;
  filterResults?: (collectives: PickerCollectives) => PickerCollectives;
  searchQuery?: DocumentNode;
  /** Apollo context of the search, to query another API version than v1 */
  searchContext?: Record<string, unknown>;
  /** Variables of the search query for a term. Must be stable between renders. Default: the v1 search variables */
  getSearchVariables?: (term: string) => Record<string, unknown>;
  /** Where the results are in the response of the search query. Default: `data.search.collectives` */
  getSearchResults?: (data: unknown) => PickerCollectives | undefined;
  /** Options displayed when the search term is empty */
  emptyCustomOptions?: React.ComponentProps<typeof CollectivePicker>['customOptions'];
  noCache?: boolean;
  skipGuests?: boolean;
  includeArchived?: boolean;
  includeVendorsForHostId?: number;
  /** Collectives displayed before the API results, filtered by the search term */
  defaultCollectives?: PickerCollectives;
  includeAllVendors?: boolean;
};

/**
 * A specialization of `CollectivePicker` that fetches the data based on user search.
 */
const CollectivePickerAsync = ({
  inputId,
  types = undefined,
  limit = 20,
  hostCollectiveIds = undefined,
  parentCollectiveIds = undefined,
  preload = false,
  filterResults = undefined,
  searchQuery = collectivePickerSearchQuery,
  searchContext = API_V1_CONTEXT,
  getSearchVariables = undefined,
  getSearchResults = defaultGetSearchResults,
  invitable = false,
  emptyCustomOptions = [],
  noCache = false,
  isLoading = false,
  skipGuests = true,
  includeArchived = false,
  includeVendorsForHostId = undefined,
  defaultCollectives = undefined,
  includeAllVendors = false,
  vendorVisibleToAccountIds = undefined,
  useBeneficiaryForVendor = false,
  ...props
}: CollectivePickerAsyncProps) => {
  const fetchPolicy = noCache ? 'network-only' : undefined;
  const [searchCollectives, { loading, data }] = useLazyQuery(searchQuery, { context: searchContext, fetchPolicy });
  const [term, setTerm] = React.useState<string | null>(null);
  const [isSearchPending, setIsSearchPending] = React.useState(false);
  const [resolvedSearchTerm, setResolvedSearchTerm] = React.useState<string | null>(null);
  const lastSearchedTermRef = React.useRef<string | null>(null);
  const throttledSearchRef = React.useRef<ReturnType<typeof makeThrottledSearch> | null>(null);
  if (!throttledSearchRef.current) {
    throttledSearchRef.current = makeThrottledSearch();
  }
  const intl = useIntl();

  // Filter defaultCollectives by term if provided
  const filteredDefaultCollectives = React.useMemo(() => {
    if (!defaultCollectives) {
      return [];
    }

    if (!term) {
      return defaultCollectives;
    }

    const normalizedTerm = term.toLowerCase();
    return defaultCollectives.filter(
      (c: { name?: string; slug?: string }) =>
        c.name?.toLowerCase().includes(normalizedTerm) || c.slug?.toLowerCase().includes(normalizedTerm),
    );
  }, [defaultCollectives, term]);

  // Combine API results with defaultCollectives
  const collectives = React.useMemo(() => {
    const currentTerm = term || '';
    const apiResultsMatchTerm = resolvedSearchTerm === currentTerm;

    // If we have search results for the current term, use them
    const searchResults = getSearchResults(data);
    if ((term || preload) && apiResultsMatchTerm && searchResults) {
      const apiResults = [...searchResults];

      // When loading is complete, we only need unique collectives
      if (!loading && filteredDefaultCollectives.length > 0) {
        filteredDefaultCollectives.forEach((c: NonNullable<SameCollectiveCandidate>) => {
          if (!apiResults.some(r => isSameCollective(r, c))) {
            apiResults.push(c);
          }
        });
      }

      return apiResults;
    }

    // When no search or results yet, show default collectives
    return filteredDefaultCollectives;
  }, [term, preload, data, loading, filteredDefaultCollectives, resolvedSearchTerm, getSearchResults]);

  const filteredCollectives = filterResults ? filterResults(collectives) : collectives;
  const placeholder = getPlaceholder(intl, types, { useBeneficiaryForVendor });

  // If preload is true, trigger a first query on mount or when one of the query param changes
  React.useEffect(() => {
    // Always set during the first render
    const throttledSearch = throttledSearchRef.current!;
    const searchTerm = term || '';

    if (term || preload) {
      setIsSearchPending(true);
      throttledSearch(
        ({ term: searchedTerm, variables }) => {
          lastSearchedTermRef.current = searchedTerm;
          return Promise.resolve(searchCollectives({ variables })).finally(() => {
            if (lastSearchedTermRef.current === searchedTerm) {
              setIsSearchPending(false);
              setResolvedSearchTerm(searchedTerm);
            }
          });
        },
        {
          term: searchTerm,
          variables: getSearchVariables
            ? getSearchVariables(searchTerm)
            : {
                term: searchTerm,
                types,
                limit,
                hostCollectiveIds,
                parentCollectiveIds,
                skipGuests,
                includeArchived,
                includeVendorsForHostId,
                includeAllVendors,
                vendorVisibleToAccountIds,
              },
        },
      );
    } else {
      throttledSearch.cancel();
      lastSearchedTermRef.current = null;
      setIsSearchPending(false);
      setResolvedSearchTerm(null);
    }
  }, [
    types,
    limit,
    hostCollectiveIds,
    parentCollectiveIds,
    vendorVisibleToAccountIds,
    includeArchived,
    includeAllVendors,
    term,
    preload,
    searchCollectives,
    skipGuests,
    includeVendorsForHostId,
    getSearchVariables,
  ]);

  return (
    <CollectivePicker
      inputId={inputId}
      isLoading={Boolean(loading || isLoading || isSearchPending)}
      collectives={filteredCollectives}
      groupByType={!types || types.length > 1}
      filterOption={() => true /** Filtering is done by the API */}
      sortFunc={(collectives: NonNullable<PickerCollectives>) => collectives /** Already sorted by the API */}
      placeholder={placeholder}
      types={types}
      useSearchIcon={true}
      isSearchable
      // Only displays the invite option if no results were found:
      invitable={invitable}
      onInputChange={(newTerm: string) => {
        setTerm(newTerm.trim());
      }}
      customOptions={!term ? emptyCustomOptions : []}
      useBeneficiaryForVendor={useBeneficiaryForVendor}
      vendorVisibleToAccountIds={vendorVisibleToAccountIds}
      {...props}
    />
  );
};

export default CollectivePickerAsync;
