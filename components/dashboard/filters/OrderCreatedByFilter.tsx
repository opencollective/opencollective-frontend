import React from 'react';
import { useLazyQuery } from '@apollo/client';
import { defineMessage } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentProps, FilterConfig } from '@/lib/filters/filter-types';
import { isMulti } from '@/lib/filters/schemas';
import { gql } from '@/lib/graphql/helpers';
import type {
  CreatedByFilterSearchQuery,
  CreatedByFilterSearchQueryVariables,
  ExpectedFundsFilter,
  HostContext,
} from '@/lib/graphql/types/v2/graphql';

import { accountHoverCardFieldsFragment } from '../../AccountHoverCard';
import type { FilterValues as OrderFilterValues } from '../sections/contributions/filters';

import ComboSelectFilter from './ComboSelectFilter';
import { AccountRenderer } from './HostedAccountFilter';

const createdByFilterSearchQuery = gql`
  query CreatedByFilterSearch(
    $account: AccountReferenceInput!
    $searchTerm: String
    $expectedFundsFilter: ExpectedFundsFilter
    $hostContext: HostContext
    $status: [OrderStatus]
  ) {
    orders(
      account: $account
      filter: INCOMING
      expectedFundsFilter: $expectedFundsFilter
      hostContext: $hostContext
      status: $status
    ) {
      createdByUsers(searchTerm: $searchTerm, limit: 20) {
        nodes {
          id
          ...AccountHoverCardFields
        }
      }
    }
  }
  ${accountHoverCardFieldsFragment}
`;

export type OrderCreatedByFilterMeta = {
  accountSlug: string;
  expectedFundsFilter?: ExpectedFundsFilter;
};

const schema = isMulti(z.string()).optional();

type SearchResultNode = NonNullable<
  NonNullable<CreatedByFilterSearchQuery['orders']['createdByUsers']['nodes']>[number]
>;

const resultNodeToOption = (account: SearchResultNode) => ({
  label: <AccountRenderer account={account} inOptionsList />,
  keywords: [account.name],
  value: account.slug,
});

type RequiredFilterValueTypes = {
  hostContext?: HostContext;
  expectedFundsFilter?: ExpectedFundsFilter;
  status?: OrderFilterValues['status'];
};

function OrderCreatedByFilter({
  meta,
  values,
  ...props
}: FilterComponentProps<z.infer<typeof schema>, OrderCreatedByFilterMeta, RequiredFilterValueTypes>) {
  const [options, setOptions] = React.useState<ReturnType<typeof resultNodeToOption>[]>([]);
  const [search, { loading, data }] = useLazyQuery<CreatedByFilterSearchQuery, CreatedByFilterSearchQueryVariables>(
    createdByFilterSearchQuery,
    {
      fetchPolicy: 'cache-first',
      notifyOnNetworkStatusChange: true,
    },
  );

  // The pages using this filter set `meta`, and the filter bar always passes `values`
  const searchFunc = React.useCallback(
    (searchTerm: string) => {
      search({
        variables: {
          account: { slug: meta!.accountSlug },
          searchTerm: searchTerm || undefined,
          hostContext: values!.hostContext,
          expectedFundsFilter: values!.expectedFundsFilter,
          status: values!.status,
        },
      });
    },
    [meta!.accountSlug, search, values!.hostContext, values!.expectedFundsFilter, values!.status],
  );

  // Load initial options on mount
  React.useEffect(() => {
    search({
      variables: {
        account: { slug: meta!.accountSlug },
        searchTerm: undefined,
        hostContext: values!.hostContext,
        expectedFundsFilter: values!.expectedFundsFilter,
        status: values!.status,
      },
    });
  }, [meta!.accountSlug, search, values!.hostContext, values!.expectedFundsFilter, values!.status]);

  React.useEffect(() => {
    if (!loading && data?.orders?.createdByUsers?.nodes) {
      // The API returns no `null` list or nodes
      setOptions(data.orders.createdByUsers.nodes!.map(node => resultNodeToOption(node!)));
    }
  }, [loading, data]);

  return <ComboSelectFilter options={options} loading={loading} searchFunc={searchFunc} isMulti {...props} />;
}

export const orderCreatedByFilter: FilterConfig<z.infer<typeof schema>> = {
  schema: schema,
  filter: {
    labelMsg: defineMessage({ defaultMessage: 'Created by', id: 'Agreement.createdBy' }),
    Component: OrderCreatedByFilter,
    // Value renderers only get set values
    valueRenderer: ({ value, ...props }) => <AccountRenderer account={{ slug: value! }} {...props} />,
  },
  // Unset filters are omitted from the variables
  toVariables: (values, key) => ({ [key]: values!.map(slug => ({ slug })) }),
};
