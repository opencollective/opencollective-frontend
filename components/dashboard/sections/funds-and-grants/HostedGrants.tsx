import React from 'react';
import { gql, useQuery } from '@apollo/client';
import { compact, omit } from 'lodash-es';
import { useRouter } from 'next/router';
import { defineMessage, FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentConfigs, FiltersToVariables, Views } from '../../../../lib/filters/filter-types';
import type {
  AccountHoverCardFieldsFragment,
  AccountingCategoryKind,
  Expense,
  HostDashboardExpensesQuery,
  HostDashboardExpensesQueryVariables,
  HostedGrantsMetadataQuery,
  HostedGrantsMetadataQueryVariables,
} from '../../../../lib/graphql/types/v2/graphql';
import { ExpenseStatusFilter, ExpenseType } from '../../../../lib/graphql/types/v2/graphql';
import useQueryFilter from '../../../../lib/hooks/useQueryFilter';
import { FEATURES, requiresUpgrade } from '@/lib/allowed-features';

import { accountHoverCardFieldsFragment } from '@/components/AccountHoverCard';
import ExpenseDrawer from '@/components/expenses/ExpenseDrawer';
import { UpgradePlanCTA } from '@/components/platform-subscriptions/UpgradePlanCTA';
import { DataTable } from '@/components/table/DataTable';

import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import { DashboardContext } from '../../DashboardContext';
import DashboardHeader from '../../DashboardHeader';
import { EmptyResults } from '../../EmptyResults';
import { expenseTypeFilter } from '../../filters/ExpenseTypeFilter';
import { Filterbar } from '../../filters/Filterbar';
import { hostedAccountFilter } from '../../filters/HostedAccountFilter';
import { Pagination } from '../../filters/Pagination';
import { buildSortFilter } from '../../filters/SortFilter';
import type { DashboardSectionProps } from '../../types';
import type { FilterMeta as CommonFilterMeta } from '../expenses/filters';
import {
  ExpenseAccountingCategoryKinds,
  filters as commonFilters,
  schema as commonSchema,
  toVariables as commonToVariables,
} from '../expenses/filters';
import { hostDashboardExpensesQuery } from '../expenses/queries';

import type { GrantsTableMeta } from './common';
import { grantColumns } from './common';

const sortByFilter = buildSortFilter({
  fieldSchema: z.enum(['CREATED_AT']),
  defaultValue: {
    field: 'CREATED_AT',
    direction: 'ASC',
  },
});

const filterSchema = commonSchema.extend({
  account: z.string().optional(),
  sort: sortByFilter.schema,
  type: expenseTypeFilter.schema.default([ExpenseType.GRANT]),
});

type FilterValues = z.infer<typeof filterSchema>;

type FilterMeta = CommonFilterMeta & {
  hostSlug: string;
  hostedAccounts?: Array<AccountHoverCardFieldsFragment>;
  includeUncategorized?: boolean;
  accountingCategoryKinds: readonly AccountingCategoryKind[];
};

const toVariables: FiltersToVariables<FilterValues, HostDashboardExpensesQueryVariables, FilterMeta> = {
  ...commonToVariables,
  limit: (value, key) => ({ [key]: value * 2 }), // Times two for the lazy pagination
  account: hostedAccountFilter.toVariables,
};

const filters: FilterComponentConfigs<FilterValues, FilterMeta> = {
  ...omit(commonFilters, ['type', 'chargeHasReceipts']),
  account: hostedAccountFilter.filter,
  fromAccounts: {
    ...commonFilters.fromAccounts,
    labelMsg: defineMessage({ defaultMessage: 'Beneficiary', id: 'VfJsl4' }),
  },
};

const ROUTE_PARAMS = ['slug', 'section'];

export function HostedGrants({ accountSlug: hostSlug }: DashboardSectionProps) {
  const router = useRouter();
  const intl = useIntl();
  const pageRoute = `/dashboard/${hostSlug}/hosted-grants`;
  const { account } = React.useContext(DashboardContext);
  const isUpgradeRequired = requiresUpgrade(account, FEATURES.FUNDS_GRANTS_MANAGEMENT);
  const { data: metaData } = useQuery<HostedGrantsMetadataQuery, HostedGrantsMetadataQueryVariables>(
    gql`
      query HostedGrantsMetadata($hostSlug: String!) {
        pending: expenses(host: { slug: $hostSlug }, status: [PENDING], type: GRANT) {
          totalCount
        }
        approved: expenses(host: { slug: $hostSlug }, status: [APPROVED], type: GRANT) {
          totalCount
        }
        paid: expenses(host: { slug: $hostSlug }, status: [PAID], type: GRANT) {
          totalCount
        }

        hostedAccounts: accounts(host: { slug: $hostSlug }, orderBy: { field: ACTIVITY, direction: DESC }) {
          nodes {
            id
            ...AccountHoverCardFields
          }
        }
      }

      ${accountHoverCardFieldsFragment}
    `,
    {
      // `withHoverCard` is not declared by the query
      variables: { hostSlug, withHoverCard: true } as HostedGrantsMetadataQueryVariables,

      skip: isUpgradeRequired,
    },
  );

  const views: Views<FilterValues> = [
    {
      label: intl.formatMessage({ defaultMessage: 'All', id: 'zQvVDJ' }),
      filter: {},
      id: 'all',
    },
    {
      label: intl.formatMessage({ defaultMessage: 'Awaiting approval', id: 'uPFUUe' }),
      filter: { status: [ExpenseStatusFilter.PENDING], sort: { field: 'CREATED_AT', direction: 'ASC' } },
      id: 'pending',
      // The API always returns `totalCount`, it is only `undefined` while loading
      count: metaData?.pending?.totalCount as number | undefined,
    },
    {
      label: intl.formatMessage({ defaultMessage: 'Approved', id: '6XFO/C' }),
      filter: {
        status: [ExpenseStatusFilter.APPROVED],
        sort: { field: 'CREATED_AT', direction: 'ASC' },
      },
      id: 'approved',
      count: metaData?.approved?.totalCount as number | undefined,
    },
    {
      label: intl.formatMessage({ defaultMessage: 'Disbursed', id: 'eErSK0' }),
      filter: { status: [ExpenseStatusFilter.PAID] },
      count: metaData?.paid?.totalCount as number | undefined,
      id: 'paid',
    },
  ];

  const meta: FilterMeta = {
    currency: account.currency,
    hostSlug: hostSlug,
    // Collection nodes are database rows, never `null`
    hostedAccounts: metaData?.hostedAccounts.nodes as AccountHoverCardFieldsFragment[],
    includeUncategorized: true,
    accountingCategoryKinds: ExpenseAccountingCategoryKinds,
  };

  const queryFilter = useQueryFilter({
    schema: filterSchema,
    toVariables,
    defaultFilterValues: views[1].filter,
    filters,
    meta,
    views,
  });

  const variables = {
    hostSlug,
    ...queryFilter.variables,
    fetchGrantHistory: true,
  };

  const expenses = useQuery<HostDashboardExpensesQuery, Partial<HostDashboardExpensesQueryVariables>>(
    hostDashboardExpensesQuery,
    {
      variables,

      skip: isUpgradeRequired,
    },
  );

  const { data, error, loading, refetch } = expenses;

  const onViewDetailsClick = React.useCallback(
    (grant: Expense | null) => {
      router.push(
        {
          pathname: pageRoute,
          query: { ...omit(router.query, ROUTE_PARAMS), openGrantId: grant?.legacyId },
        },
        undefined,
        { shallow: true },
      );
    },
    [pageRoute, router],
  );

  const onClickRow = React.useCallback(
    (row: { original: Expense }) => {
      onViewDetailsClick(row.original);
    },
    [onViewDetailsClick],
  );

  const onCloseDetails = React.useCallback(() => {
    onViewDetailsClick(null);
  }, [onViewDetailsClick]);

  const openGrantId = router.query.openGrantId ? Number(router.query.openGrantId) : null;
  const openGrant = React.useMemo(
    () => data?.expenses?.nodes?.find(e => e!.legacyId === openGrantId),
    [openGrantId, data?.expenses?.nodes],
  );

  return (
    <div className="flex flex-col gap-4">
      <DashboardHeader
        title={<FormattedMessage defaultMessage="Grants" id="Csh2rX" />}
        description={<FormattedMessage defaultMessage="Grant requests submitted to your hosted funds" id="TPbcKk" />}
      />
      {isUpgradeRequired ? (
        <UpgradePlanCTA featureKey={FEATURES.FUNDS_GRANTS_MANAGEMENT} />
      ) : (
        <React.Fragment>
          <Filterbar {...queryFilter} />

          {error && <MessageBoxGraphqlError error={error} mb={2} />}
          {!loading && !data!.expenses?.nodes!.length ? (
            <EmptyResults
              entityType="GRANTS"
              onResetFilters={() => queryFilter.resetFilters({})}
              hasFilters={queryFilter.hasFilters}
            />
          ) : (
            <React.Fragment>
              <DataTable
                data-cy="grants-table"
                innerClassName="text-muted-foreground"
                meta={
                  {
                    enableViewGrantsByBeneficiary: true,
                    onViewDetailsClick,
                    refetch,
                  } as GrantsTableMeta
                }
                columns={compact([
                  grantColumns.account,
                  grantColumns.beneficiary,
                  grantColumns.createdAt,
                  grantColumns.amount,
                  grantColumns.status,
                  grantColumns.actions,
                ])}
                // The columns are typed with the schema `Expense`, the query returns the fields they read
                data={(data?.expenses?.nodes || []) as Expense[]}
                loading={loading}
                mobileTableView
                compact
                onClickRow={onClickRow}
                getRowDataCy={row => `grant-${row.original.legacyId}`}
              />
              {/* `Pagination` handles an `undefined` total while loading */}
              <Pagination queryFilter={queryFilter} total={data?.expenses?.totalCount as number} />
            </React.Fragment>
          )}
          <ExpenseDrawer
            openExpenseLegacyId={openGrantId}
            handleClose={onCloseDetails}
            initialExpenseValues={openGrant}
          />
        </React.Fragment>
      )}
    </div>
  );
}
