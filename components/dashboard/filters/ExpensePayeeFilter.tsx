import React from 'react';
import { useLazyQuery } from '@apollo/client';
import { defineMessage } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentProps, FilterConfig } from '@/lib/filters/filter-types';
import { isMulti } from '@/lib/filters/schemas';
import { gql } from '@/lib/graphql/helpers';
import type {
  ExpensePayeeFilterSearchQuery,
  ExpensePayeeFilterSearchQueryVariables,
  HostContext,
} from '@/lib/graphql/types/v2/graphql';

import { accountHoverCardFieldsFragment } from '../../AccountHoverCard';
import { type FilterValues as ExpenseFilterValues } from '../sections/expenses/filters';

import ComboSelectFilter from './ComboSelectFilter';
import { expenseStatusFilter } from './ExpenseStatusFilter';
import type { ExpenseTypeFilterMeta } from './ExpenseTypeFilter';
import { expenseTypeFilter } from './ExpenseTypeFilter';
import { AccountRenderer } from './HostedAccountFilter';

const expensePayeeFilterSearchQuery = gql`
  query ExpensePayeeFilterSearch(
    $host: AccountReferenceInput
    $account: AccountReferenceInput
    $searchTerm: String
    $status: [ExpenseStatusFilter]
    $hostContext: HostContext
    $includeChildrenExpenses: Boolean
    $types: [ExpenseType]
  ) {
    expenses(
      host: $host
      account: $account
      status: $status
      hostContext: $hostContext
      includeChildrenExpenses: $includeChildrenExpenses
      types: $types
    ) {
      payees(searchTerm: $searchTerm, limit: 20) {
        nodes {
          id
          ...AccountHoverCardFields
        }
      }
    }
  }
  ${accountHoverCardFieldsFragment}
`;

// Includes the type filter meta: the payee suggestions follow the expense types the page lists (`omitExpenseTypes`)
export type ExpensePayeeFilterMeta = ExpenseTypeFilterMeta & {
  hostSlug?: string;
  accountSlug?: string;
};

const schema = isMulti(z.string()).optional();

type SearchResultNode = NonNullable<NonNullable<ExpensePayeeFilterSearchQuery['expenses']['payees']['nodes']>[number]>;

const resultNodeToOption = (account: SearchResultNode) => ({
  label: <AccountRenderer account={account} inOptionsList />,
  value: account.slug,
});

type RequiredFilterValueTypes = {
  hostContext?: HostContext;
  status?: ExpenseFilterValues['status'];
  type?: ExpenseFilterValues['type'];
};

function ExpensePayeeFilter({
  meta,
  values,
  ...props
}: FilterComponentProps<z.infer<typeof schema>, ExpensePayeeFilterMeta, RequiredFilterValueTypes>) {
  const [options, setOptions] = React.useState<ReturnType<typeof resultNodeToOption>[]>([]);
  const [search, { loading, data }] = useLazyQuery<
    ExpensePayeeFilterSearchQuery,
    ExpensePayeeFilterSearchQueryVariables
  >(expensePayeeFilterSearchQuery, {
    fetchPolicy: 'cache-first',
    notifyOnNetworkStatusChange: true,
  });

  // The pages using this filter set `meta`, and the filter bar always passes `values`
  const accountScope = React.useMemo(
    () =>
      meta!.accountSlug
        ? { account: { slug: meta!.accountSlug }, includeChildrenExpenses: true }
        : meta!.hostSlug
          ? { host: { slug: meta!.hostSlug } }
          : {},
    [meta!.accountSlug, meta!.hostSlug],
  );

  const searchFunc = React.useCallback(
    (searchTerm: string) => {
      search({
        variables: {
          ...accountScope,
          searchTerm: searchTerm || undefined,
          hostContext: values!.hostContext,
          ...expenseStatusFilter.toVariables(values!.status, 'status', meta),
          ...expenseTypeFilter.toVariables(values!.type, 'types', meta),
        },
      });
    },
    [accountScope, meta, search, values!.hostContext, values!.status, values!.type],
  );

  // Load initial options on mount
  React.useEffect(() => {
    searchFunc('');
  }, [searchFunc]);

  React.useEffect(() => {
    if (!loading && data?.expenses?.payees?.nodes) {
      // The API returns no `null` list or nodes
      setOptions(data.expenses.payees.nodes!.map(node => resultNodeToOption(node!)));
    }
  }, [loading, data]);

  return <ComboSelectFilter options={options} loading={loading} searchFunc={searchFunc} isMulti {...props} />;
}

export const expensePayeeFilter: FilterConfig<z.infer<typeof schema>> = {
  schema: schema,
  filter: {
    labelMsg: defineMessage({ defaultMessage: 'Payee', id: 'SecurityScope.Payee' }),
    Component: ExpensePayeeFilter,
    // Value renderers only get set values
    valueRenderer: ({ value, ...props }) => <AccountRenderer account={{ slug: value! }} {...props} />,
  },
  // Unset filters are omitted from the variables
  toVariables: (values, key) => ({ [key]: values!.map(slug => ({ slug })) }),
};
