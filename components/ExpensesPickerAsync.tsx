import React from 'react';
import { useLazyQuery } from '@apollo/client';
import { debounce } from 'lodash-es';
import { FormattedDate } from 'react-intl';

import { gql } from '../lib/graphql/helpers';
import type {
  ExpensesPickerSearchQuery,
  ExpensesPickerSearchQueryVariables,
  ExpenseStatusFilter,
} from '../lib/graphql/types/v2/graphql';

import Avatar from './Avatar';
import { Flex } from './Grid';
import StyledSelect from './StyledSelect';
import StyledTag from './StyledTag';
import { Span } from './Text';

const expensesSearchQuery = gql`
  query ExpensesPickerSearch($account: AccountReferenceInput, $searchTerm: String, $status: [ExpenseStatusFilter]) {
    expenses(account: $account, limit: 100, searchTerm: $searchTerm, status: $status) {
      nodes {
        id
        legacyId
        description
        createdAt
        account {
          id
          name
          slug
          isIncognito
          imageUrl(height: 48)
        }
      }
    }
  }
`;

type PickerExpense = NonNullable<NonNullable<ExpensesPickerSearchQuery['expenses']['nodes']>[number]>;

const getOptionsFromExpenses = (expenses?: ReadonlyArray<PickerExpense | null> | null) => {
  if (!expenses?.length) {
    return [];
  } else {
    return expenses
      .filter((expense): expense is PickerExpense => Boolean(expense))
      .map(expense => ({
        value: expense,
        label: `#${expense.legacyId} - ${expense.description}`,
      }));
  }
};

/** Throttle search function to limit invocations while typing */
const throttledSearch = debounce((searchFunc, variables) => {
  return searchFunc({ variables });
}, 750);

const getAccountInput = (account?: { id?: string | number; legacyId?: number; slug?: string } | null) => {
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

const formatOptionLabel = (option: { value: PickerExpense }) => {
  return (
    <Flex alignItems="center">
      {/* The query does not select `fromAccount`, so no account is passed (kept as is) */}
      <Avatar collective={(option.value as { fromAccount?: undefined }).fromAccount} size={24} />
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
 * Fetches expenses based on user search input.
 */
const ExpensesPickerAsync = ({
  inputId,
  noCache = false,
  account = undefined,
  status = undefined,
  ...props
}: {
  inputId?: string;
  noCache?: boolean;
  account?: Parameters<typeof getAccountInput>[0];
  status?: ExpenseStatusFilter[];
} & Record<string, unknown>) => {
  const fetchPolicy: 'network-only' | undefined = noCache ? 'network-only' : undefined;
  const variables = { account: getAccountInput(account), status };
  const queryParameters = { fetchPolicy, variables };
  const [searchExpenses, { loading, data }] = useLazyQuery<
    ExpensesPickerSearchQuery,
    ExpensesPickerSearchQueryVariables
  >(expensesSearchQuery, queryParameters);
  const [searchTerm, setSearchTerm] = React.useState('');
  const options = React.useMemo(() => getOptionsFromExpenses(data?.expenses?.nodes), [data?.expenses?.nodes]);

  // If preload is true, trigger a first query on mount or when one of the query param changes
  React.useEffect(() => {
    if (account) {
      throttledSearch(searchExpenses, { searchTerm });
    }
  }, [account, searchTerm]);

  return (
    <StyledSelect
      inputId={inputId}
      isLoading={loading}
      useSearchIcon={true}
      options={options}
      filterOption={() => true /** Filtering is done by the API */}
      onInputChange={newTerm => setSearchTerm(newTerm.trim())}
      formatOptionLabel={formatOptionLabel}
      {...props}
    />
  );
};

export default ExpensesPickerAsync;
