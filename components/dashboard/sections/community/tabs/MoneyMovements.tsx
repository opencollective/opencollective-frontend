import React from 'react';
import { useQuery } from '@apollo/client';
import { FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import type { FiltersToVariables } from '@/lib/filters/filter-types';
import { limit, offset } from '@/lib/filters/schemas';
import { gql } from '@/lib/graphql/helpers';
import type {
  AccountDetailMoneyMovementsMetadataQuery,
  AccountDetailMoneyMovementsMetadataQueryVariables,
  CommunityAccountDetailQuery,
  TransactionsTableQuery,
  TransactionsTableQueryVariables,
} from '@/lib/graphql/types/v2/graphql';
import { TransactionKind, TransactionType } from '@/lib/graphql/types/v2/graphql';
import useQueryFilter from '@/lib/hooks/useQueryFilter';
import { getDashboardRoute } from '@/lib/url-helpers';

import Link from '@/components/Link';
import MessageBoxGraphqlError from '@/components/MessageBoxGraphqlError';
import { Alert, AlertDescription } from '@/components/ui/Alert';

import { DashboardContext } from '../../../DashboardContext';
import { EmptyResults } from '../../../EmptyResults';
import { accountingCategoryFilter } from '../../../filters/AccountingCategoryFilter';
import { amountFilter } from '../../../filters/AmountFilter';
import { dateFilter } from '../../../filters/DateFilter';
import { Filterbar } from '../../../filters/Filterbar';
import { searchFilter } from '../../../filters/SearchFilter';
import { buildSortFilter } from '../../../filters/SortFilter';
import { useTransactionActions } from '../../transactions/actions';
import {
  type FilterMeta,
  filters as commonFilters,
  schema as commonSchema,
  toVariables as commonToVariables,
} from '../../transactions/filters';
import { transactionsTableQuery } from '../../transactions/queries';
import type { TransactionsTableProps } from '../../transactions/TransactionsTable';
import TransactionsTable from '../../transactions/TransactionsTable';
import type { TransactionsTableQueryNode } from '../../transactions/types';
import { type MoneyMovementsView } from '../common';

const schema = z.object({
  limit: limit.default(15),
  offset,
  date: dateFilter.schema,
  amount: amountFilter.schema,
  sort: buildSortFilter({
    fieldSchema: z.enum(['CREATED_AT', 'EFFECTIVE_DATE']),
    defaultValue: {
      field: 'CREATED_AT',
      direction: 'DESC',
    },
  }).schema,
  searchTerm: searchFilter.schema,
  type: z.nativeEnum(TransactionType).optional(),
  kind: commonSchema.shape.kind,
  openTransactionId: z.coerce.string().optional(),
  accountingCategory: accountingCategoryFilter.schema,
  group: commonSchema.shape.group,
  isRefund: commonSchema.shape.isRefund,
  merchantId: commonSchema.shape.merchantId,
  expenseType: commonSchema.shape.expenseType,
});

type FilterValues = z.infer<typeof schema>;

const toVariables: Partial<FiltersToVariables<FilterValues, TransactionsTableQueryVariables>> = {
  date: commonToVariables.date,
  amount: commonToVariables.amount,
};

const filters = {
  searchTerm: commonFilters.searchTerm,
  date: commonFilters.date,
  sort: commonFilters.sort,
  amount: commonFilters.amount,
  type: commonFilters.type,
  kind: commonFilters.kind,
  accountingCategory: accountingCategoryFilter.filter,
  group: commonFilters.group,
  isRefund: commonFilters.isRefund,
  merchantId: commonFilters.merchantId,
  expenseType: commonFilters.expenseType,
};

type MoneyMovementsProps = {
  account: CommunityAccountDetailQuery['account'];
  hostSlug: string;
  initialView?: MoneyMovementsView;
  handleTransactionTableRowClick: TransactionsTableProps['onClickRow'];
};

/**
 * Per-tab metadata for Money Movements: the pending payment-request count and
 * one total per view preset. The preset totals are scoped exactly like the
 * table query (`account` = both sides of the account's money movements), so the
 * badges match the rows rather than the `FromCollectiveId`-keyed community
 * summary used by the community Transactions tab.
 */
const accountDetailMoneyMovementsMetadataQuery = gql`
  query AccountDetailMoneyMovementsMetadata($accountId: String!, $hostSlug: String!) {
    account(id: $accountId) {
      id
      # Payment requests *against* the hosted account: it is the one paying.
      pendingExpenses: expenses(
        status: [PENDING, APPROVED, ON_HOLD, INCOMPLETE, ERROR]
        direction: RECEIVED
        host: { slug: $hostSlug }
      ) {
        totalCount
      }
    }
    ALL: transactions(
      account: [{ id: $accountId }]
      host: { slug: $hostSlug }
      includeIncognitoTransactions: true
      includeChildrenTransactions: false
      includeDebts: true
    ) {
      totalCount
    }
    CONTRIBUTIONS: transactions(
      account: [{ id: $accountId }]
      host: { slug: $hostSlug }
      includeIncognitoTransactions: true
      includeChildrenTransactions: false
      includeDebts: true
      kind: [ADDED_FUNDS, CONTRIBUTION]
    ) {
      totalCount
    }
    PAYOUTS: transactions(
      account: [{ id: $accountId }]
      host: { slug: $hostSlug }
      includeIncognitoTransactions: true
      includeChildrenTransactions: false
      includeDebts: true
      kind: [EXPENSE]
    ) {
      totalCount
    }
  }
`;

export function MoneyMovements({
  account,
  hostSlug,
  initialView,
  handleTransactionTableRowClick,
}: MoneyMovementsProps) {
  const intl = useIntl();
  const { account: dashboardAccount } = React.useContext(DashboardContext);
  const { data: metadata } = useQuery<
    AccountDetailMoneyMovementsMetadataQuery,
    Partial<AccountDetailMoneyMovementsMetadataQueryVariables>
  >(accountDetailMoneyMovementsMetadataQuery, {
    variables: { accountId: account?.id, hostSlug },
    skip: !account?.id || !hostSlug,
    fetchPolicy: 'cache-and-network',
  });
  const pendingExpenseCount = metadata?.account?.pendingExpenses?.totalCount || 0;

  const redirectRelatedTransactionsTo = getDashboardRoute(
    dashboardAccount,
    dashboardAccount.hasHosting ? 'host-transactions' : 'transactions',
  );

  const views = React.useMemo(
    () => [
      {
        id: 'ALL' as MoneyMovementsView,
        label: intl.formatMessage({ defaultMessage: 'All', id: 'All' }),
        filter: {},
      },
      {
        id: 'CONTRIBUTIONS' as MoneyMovementsView,
        label: intl.formatMessage({ defaultMessage: 'Contributions', id: 'Contributions' }),
        filter: { kind: [TransactionKind.ADDED_FUNDS, TransactionKind.CONTRIBUTION] },
      },
      {
        id: 'PAYOUTS' as MoneyMovementsView,
        label: intl.formatMessage({ defaultMessage: 'Payouts', id: 'Payouts' }),
        filter: { kind: [TransactionKind.EXPENSE] },
      },
    ],
    [intl],
  );

  // Seeds the view picked from the overview cards ("received" -> Contributions,
  // "spent" -> Payouts). Re-applied whenever the tab is opened from a different link.
  const defaultFilterValues = React.useMemo(
    () => views.find(view => view.id === initialView)?.filter,
    [views, initialView],
  );

  const queryFilter = useQueryFilter<typeof schema, TransactionsTableQueryVariables, FilterMeta & { hostSlug: string }>(
    {
      schema,
      toVariables,
      filters,
      views,
      defaultFilterValues,
      skipRouter: true,
      meta: {
        hostSlug: hostSlug,
      },
    },
  );

  // The account is a hosted account: show every transaction it is involved in,
  // on either side, rather than only the ones it originates (fromAccount).
  const { data, error, loading, refetch } = useQuery<TransactionsTableQuery, Partial<TransactionsTableQueryVariables>>(
    transactionsTableQuery,
    {
      variables: {
        account: [{ id: account?.id }],
        hostAccount: { slug: hostSlug },
        includeIncognitoTransactions: true,
        includeChildrenTransactions: false,
        ...queryFilter.variables,
      },
      skip: !account || !hostSlug,
      notifyOnNetworkStatusChange: true,
    },
  );

  const transactions = data?.transactions;

  const defaultGetActions = useTransactionActions<TransactionsTableQueryNode>({
    resetFilters: queryFilter.resetFilters,
    redirectRelatedTransactionsTo,
  });

  const getActions = React.useCallback<typeof defaultGetActions>(
    (transaction, onCloseFocusRef, refetch) => {
      const { secondary } = defaultGetActions(transaction, onCloseFocusRef, refetch);
      return {
        secondary: secondary?.filter(a => a.key === 'view-transactions'),
      };
    },
    [defaultGetActions],
  );

  // One total per preset (the metadata query aliases match the view ids); a
  // loaded `0` displays, `undefined` keeps the badge in its loading state.
  const viewsWithCount = React.useMemo(
    () =>
      views.map(view => ({
        ...view,
        // View ids are the aliases of the metadata query, which always returns `totalCount`
        count: metadata?.[view.id as MoneyMovementsView]?.totalCount as number | undefined,
      })),
    [views, metadata],
  );

  return (
    <div className="flex flex-col gap-4">
      {pendingExpenseCount > 0 && (
        <Alert variant="info">
          <AlertDescription>
            <FormattedMessage
              id="AccountDetail.TransactionsTab.PendingExpensesAlert"
              defaultMessage="This account has <a>{count} pending payment requests</a>."
              values={{
                count: pendingExpenseCount,
                a: chunks => (
                  <Link
                    href={getDashboardRoute(
                      dashboardAccount,
                      `pay-disbursements?sort%5Bfield%5D=CREATED_AT&sort%5Bdirection%5D=DESC&account=${account!.slug}&status=PENDING&status=APPROVED&status=ON_HOLD&status=INCOMPLETE&status=ERROR`,
                    )}
                    className="text-blue-600 underline"
                  >
                    {chunks}
                  </Link>
                ),
              }}
            />
          </AlertDescription>
        </Alert>
      )}
      <Filterbar {...queryFilter} views={viewsWithCount} />
      {error ? (
        <MessageBoxGraphqlError error={error} />
      ) : !loading && !transactions?.nodes?.length ? (
        <EmptyResults
          hasFilters={queryFilter.hasFilters}
          entityType="TRANSACTIONS"
          onResetFilters={() => queryFilter.resetFilters({})}
        />
      ) : (
        <React.Fragment>
          <TransactionsTable
            // The table reads the `TransactionsTable` query selection
            transactions={transactions as React.ComponentProps<typeof TransactionsTable>['transactions']}
            loading={loading}
            nbPlaceholders={queryFilter.values.limit}
            queryFilter={queryFilter}
            refetchList={refetch}
            onClickRow={handleTransactionTableRowClick}
            getActions={getActions}
          />
        </React.Fragment>
      )}
    </div>
  );
}
