import React from 'react';
import type { LazyQueryExecFunction } from '@apollo/client';
import { useLazyQuery } from '@apollo/client';
import { debounce } from 'lodash-es';
import { FormattedDate } from 'react-intl';

import { gql } from '../lib/graphql/helpers';
import type {
  AccountOrdersFilter,
  AccountReferenceInput,
  OrdersPickerSearchQuery,
  OrdersPickerSearchQueryVariables,
} from '../lib/graphql/types/v2/graphql';

import Avatar from './Avatar';
import { Flex } from './Grid';
import StyledSelect from './StyledSelect';
import StyledTag from './StyledTag';
import { Span } from './Text';

const ordersSearchQuery = gql`
  query OrdersPickerSearch(
    $account: AccountReferenceInput
    $includeIncognito: Boolean
    $filter: AccountOrdersFilter
    $searchTerm: String
  ) {
    orders(
      account: $account
      filter: $filter
      limit: 100
      includeIncognito: $includeIncognito
      searchTerm: $searchTerm
    ) {
      nodes {
        id
        legacyId
        description
        createdAt
        amount {
          valueInCents
          currency
        }
        fromAccount {
          id
          name
          slug
          isIncognito
          imageUrl(height: 48)
          ... on Individual {
            isGuest
          }
        }
        toAccount {
          id
          slug
          name
        }
        tier {
          id
          legacyId
          slug
          name
        }
      }
    }
  }
`;

type OrderNode = NonNullable<NonNullable<OrdersPickerSearchQuery['orders']['nodes']>[number]>;

const getOptionsFromOrders = (orders?: ReadonlyArray<OrderNode | null> | null) => {
  if (!orders?.length) {
    return [];
  } else {
    return orders
      .filter((order): order is OrderNode => Boolean(order))
      .map(order => ({
        value: order,
        label: `#${order.legacyId} - ${order.description}`,
      }));
  }
};

/** Throttle search function to limit invocations while typing */
const throttledSearch = debounce(
  (
    searchFunc: LazyQueryExecFunction<OrdersPickerSearchQuery, OrdersPickerSearchQueryVariables>,
    variables: OrdersPickerSearchQueryVariables,
  ) => {
    return searchFunc({ variables });
  },
  750,
);

type OrdersPickerAccount = { id?: string | number; legacyId?: number; slug?: string };

const getAccountInput = (account?: OrdersPickerAccount | null): AccountReferenceInput | null => {
  if (!account) {
    return null;
  } else if (typeof account.id === 'string') {
    return { id: account.id };
  } else if (typeof account.id === 'number') {
    return { legacyId: account.id };
  } else if (typeof account.legacyId === 'number') {
    return { legacyId: account.legacyId };
  } else {
    return { slug: account.slug };
  }
};

const formatOptionLabel = (data: unknown) => {
  // The options are built by `getOptionsFromOrders`
  const option = data as { value: OrderNode };
  return (
    <Flex alignItems="center">
      <Avatar collective={option.value.fromAccount} size={24} />
      <StyledTag ml={2} fontSize="11px">
        #{option.value.legacyId}
      </StyledTag>
      <Span fontSize="12px" ml={2}>
        <FormattedDate value={option.value.createdAt} /> - {option.value.description}
      </Span>
    </Flex>
  );
};

/**
 * A specialization of `CollectivePicker` that fetches the data based on user search.
 */
type OrdersPickerAsyncProps = Omit<React.ComponentProps<typeof StyledSelect>, 'options' | 'filterOption'> & {
  noCache?: boolean;
  account?: OrdersPickerAccount | null;
  /** Values of the `AccountOrdersFilter` enum, e.g. `"INCOMING"` */
  filter?: `${AccountOrdersFilter}`;
  includeIncognito?: boolean;
};

const OrdersPickerAsync = ({
  inputId,
  noCache = false,
  account = undefined,
  filter = undefined,
  includeIncognito = undefined,
  ...props
}: OrdersPickerAsyncProps) => {
  const fetchPolicy: 'network-only' | undefined = noCache ? 'network-only' : undefined;
  // The enum values are equal to their names, which is what the string literal type of `filter` holds
  const variables = {
    includeIncognito,
    filter: filter as AccountOrdersFilter | undefined,
    account: getAccountInput(account),
  };
  const queryParameters = { fetchPolicy, variables };
  const [searchOrders, { loading, data }] = useLazyQuery<OrdersPickerSearchQuery, OrdersPickerSearchQueryVariables>(
    ordersSearchQuery,
    queryParameters,
  );
  const [searchTerm, setSearchTerm] = React.useState('');
  const options = React.useMemo(() => getOptionsFromOrders(data?.orders?.nodes), [data?.orders?.nodes]);

  // If preload is true, trigger a first query on mount or when one of the query param changes
  React.useEffect(() => {
    if (account) {
      throttledSearch(searchOrders, { searchTerm });
    }
  }, [account, searchTerm]);

  return (
    <StyledSelect
      inputId={inputId}
      isLoading={loading}
      useSearchIcon={true}
      options={options}
      filterOption={() => true /** Filtering is done by the API */}
      onInputChange={(newTerm: string) => setSearchTerm(newTerm.trim())}
      formatOptionLabel={formatOptionLabel}
      {...props}
    />
  );
};

export default OrdersPickerAsync;
