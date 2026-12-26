import React from 'react';
import { useQuery } from '@apollo/client';
import { useIntl } from 'react-intl';
import { z } from 'zod';

import type { FiltersToVariables, Views } from '@/lib/filters/filter-types';
import { gql } from '@/lib/graphql/helpers';
import type {
  AccountDetailExpectedFundsMetadataQuery,
  AccountDetailExpectedFundsMetadataQueryVariables,
  DashboardOrdersQuery,
  DashboardOrdersQueryVariables,
} from '@/lib/graphql/types/v2/graphql';
import { AccountOrdersFilter, ExpectedFundsFilter, OrderStatus } from '@/lib/graphql/types/v2/graphql';
import useQueryFilter from '@/lib/hooks/useQueryFilter';

import { expectedDateFilter } from '@/components/dashboard/filters/DateFilter';
import ContributionsTable from '@/components/dashboard/sections/contributions/ContributionsTable';
import type { FilterMeta } from '@/components/dashboard/sections/contributions/filters';
import {
  ContributionAccountingCategoryKinds,
  filters as baseFilters,
  schema as baseSchema,
  toVariables as baseToVariables,
} from '@/components/dashboard/sections/contributions/filters';
import { dashboardOrdersQuery } from '@/components/dashboard/sections/contributions/queries';

import type { AccountDetailData } from '../queries';

const schema = baseSchema.extend({
  expectedDate: expectedDateFilter.schema,
  expectedFundsFilter: z.literal(ExpectedFundsFilter.ONLY_PENDING).default(ExpectedFundsFilter.ONLY_PENDING),
});

type FilterValues = z.infer<typeof schema>;

const toVariables: FiltersToVariables<FilterValues, DashboardOrdersQueryVariables, FilterMeta> = {
  ...(baseToVariables as FiltersToVariables<FilterValues, DashboardOrdersQueryVariables, FilterMeta>),
  expectedDate: expectedDateFilter.toVariables,
};

const filters = {
  ...baseFilters,
  expectedDate: expectedDateFilter.filter,
};

// Field-identical copy of `expectedFundsMetadataQuery` from
// components/hosted-account-overview/HostedAccountExpectedFundsTab.tsx (operation renamed for codegen).
const expectedFundsMetadataQuery = gql`
  query AccountDetailExpectedFundsMetadata($slug: String!) {
    account(slug: $slug) {
      id
      PENDING: orders(
        filter: INCOMING
        expectedFundsFilter: ONLY_PENDING
        status: [PENDING]
        includeChildrenAccounts: true
      ) {
        totalCount
      }
      PAID: orders(
        filter: INCOMING
        expectedFundsFilter: ONLY_PENDING
        status: [PAID]
        includeIncognito: true
        includeChildrenAccounts: true
      ) {
        totalCount
      }
      EXPIRED: orders(
        filter: INCOMING
        expectedFundsFilter: ONLY_PENDING
        status: [EXPIRED]
        includeChildrenAccounts: true
      ) {
        totalCount
      }
      CANCELED: orders(
        filter: INCOMING
        expectedFundsFilter: ONLY_PENDING
        status: [CANCELLED]
        includeIncognito: true
        includeChildrenAccounts: true
      ) {
        totalCount
      }
    }
  }
`;

type ExpectedFundsProps = {
  account?: AccountDetailData | null;
  hostSlug: string;
};

export function ExpectedFunds({ account, hostSlug }: ExpectedFundsProps) {
  const intl = useIntl();

  const views: Views<FilterValues> = [
    { id: 'ALL', label: intl.formatMessage({ defaultMessage: 'All', id: 'zQvVDJ' }), filter: {} },
    {
      id: 'PENDING',
      label: intl.formatMessage({ defaultMessage: 'Pending', id: 'eKEL/g' }),
      filter: { status: [OrderStatus.PENDING] },
    },
    {
      id: 'PAID',
      label: intl.formatMessage({ defaultMessage: 'Paid', id: 'ExpectedFunds.Status.Paid' }),
      filter: { status: [OrderStatus.PAID] },
    },
    {
      id: 'EXPIRED',
      label: intl.formatMessage({ defaultMessage: 'Expired', id: 'ExpectedFunds.Status.Expired' }),
      filter: { status: [OrderStatus.EXPIRED] },
    },
    {
      id: 'CANCELED',
      label: intl.formatMessage({ defaultMessage: 'Cancelled', id: 'ExpectedFunds.Status.Cancelled' }),
      filter: { status: [OrderStatus.CANCELLED] },
    },
  ];

  const queryFilter = useQueryFilter({
    schema,
    toVariables,
    filters,
    views,
    meta: {
      currency: account?.currency,
      accountSlug: account?.slug,
      hostSlug,
      includeUncategorized: true,
      accountingCategoryKinds: ContributionAccountingCategoryKinds,
    } as FilterMeta,
  });

  const { data: metadata, refetch: refetchMetadata } = useQuery<
    AccountDetailExpectedFundsMetadataQuery,
    Partial<AccountDetailExpectedFundsMetadataQueryVariables>
  >(expectedFundsMetadataQuery, {
    variables: { slug: account?.slug },
    skip: !account?.slug,
    fetchPolicy: typeof window !== 'undefined' ? 'cache-and-network' : 'cache-first',
  });

  const { data, loading, error, refetch } = useQuery<DashboardOrdersQuery, Partial<DashboardOrdersQueryVariables>>(
    dashboardOrdersQuery,
    {
      variables: {
        slug: account?.slug,
        filter: AccountOrdersFilter.INCOMING,
        includeIncognito: true,
        includeChildrenAccounts: true,
        ...queryFilter.variables,
      },
      skip: !account?.slug,
      fetchPolicy: typeof window !== 'undefined' ? 'cache-and-network' : 'cache-first',
    },
  );

  const handleRefetch = React.useCallback(() => {
    refetch();
    refetchMetadata();
  }, [refetch, refetchMetadata]);

  // View ids are the aliases of the metadata query, which always returns `totalCount`.
  // There is no `ALL` alias, that view gets `undefined`.
  const viewsWithCount = views.map(view => ({
    ...view,
    count: metadata?.account?.[view.id as 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELED']?.totalCount as
      number | undefined,
  }));
  const currentViewCount = viewsWithCount.find(v => v.id === queryFilter.activeViewId)?.count;
  // Comparing an `undefined` count is `false`, which falls back to the page size
  const nbPlaceholders =
    (currentViewCount as number) < queryFilter.values.limit ? currentViewCount : queryFilter.values.limit;

  const orders = data?.account?.orders ?? { nodes: [], totalCount: 0 };

  return (
    <ContributionsTable
      accountSlug={account?.slug as string} // `undefined` while the account is loading
      hostSlug={hostSlug}
      queryFilter={queryFilter as any}
      views={viewsWithCount}
      // Collection nodes are database rows, and the API always returns `totalCount`
      orders={orders as React.ComponentProps<typeof ContributionsTable>['orders']}
      loading={loading}
      nbPlaceholders={nbPlaceholders}
      error={error}
      refetch={handleRefetch}
      onlyExpectedFunds
      columnVisibility={{
        legacyId: true,
        expectedAt: true,
        createdByAccount: true,
        paymentMethod: false,
        fromAccount: false,
        createdAt: false,
        lastChargedAt: false,
        accountingCategory: true,
      }}
    />
  );
}
