import React from 'react';
import { useQuery } from '@apollo/client';
import { omit } from 'lodash-es';
import { useRouter } from 'next/router';
import { FormattedMessage } from 'react-intl';

import useLoggedInUser from '../../../../lib/hooks/useLoggedInUser';
import useQueryFilter from '../../../../lib/hooks/useQueryFilter';
import type { AccountExpensesQuery, AccountExpensesQueryVariables, Currency } from '@/lib/graphql/types/v2/graphql';
import { ExpenseType } from '@/lib/graphql/types/v2/graphql';

import ExpensesList from '../../../expenses/ExpensesList';
import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import { SubmitExpenseFlow } from '../../../submit-expense/SubmitExpenseFlow';
import { Button } from '../../../ui/Button';
import DashboardHeader from '../../DashboardHeader';
import { EmptyResults } from '../../EmptyResults';
import { Filterbar } from '../../filters/Filterbar';
import { Pagination } from '../../filters/Pagination';
import type { DashboardSectionProps } from '../../types';

import type { FilterMeta } from './filters';
import { filters, schema, toVariables } from './filters';
import { accountExpensesQuery } from './queries';

const ROUTE_PARAMS = ['slug', 'section', 'subpath'];

const SubmittedExpenses = ({ accountSlug }: DashboardSectionProps) => {
  const router = useRouter();
  const [isExpenseFlowOpen, setIsExpenseFlowOpen] = React.useState(false);
  const [duplicateExpenseId, setDuplicateExpenseId] = React.useState<number | null>(null);
  const { LoggedInUser } = useLoggedInUser();

  const omitExpenseTypes = [ExpenseType.GRANT];

  const filterMeta: FilterMeta = {
    currency: (LoggedInUser?.collective?.currency || 'USD') as Currency,
    omitExpenseTypes,
  };

  const queryFilter = useQueryFilter<typeof schema, AccountExpensesQueryVariables, FilterMeta>({
    schema,
    toVariables,
    filters,
    meta: filterMeta,
  });
  const createdByAccount = accountSlug === LoggedInUser?.collective.slug ? { slug: accountSlug } : null;
  const fromAccount = !createdByAccount ? { slug: accountSlug } : null;

  // The filters schema has defaults for `limit` and `offset`
  const variables = {
    collectiveSlug: accountSlug,
    createdByAccount,
    fromAccount,
    fetchHostForExpenses: true,
    hasAmountInCreatedByAccountCurrency: true, // To generate the `amountInCreatedByAccountCurrency` field below
    fetchGrantHistory: false,
    ...queryFilter.variables,
  } as AccountExpensesQueryVariables;

  const {
    data,
    loading,
    error,
    refetch: refetchExpenses,
  } = useQuery<AccountExpensesQuery, AccountExpensesQueryVariables>(accountExpensesQuery, {
    variables,
    // Revalidate on mount so newly submitted expenses appear without a manual refresh
    fetchPolicy: 'cache-and-network',
  });

  const pageRoute = `/dashboard/${accountSlug}/submitted-expenses`;

  return (
    <React.Fragment>
      <div className="flex flex-col gap-4">
        <DashboardHeader
          title={<FormattedMessage defaultMessage="Submitted Expenses" id="NpGb+x" />}
          description={
            <FormattedMessage defaultMessage="Expenses that you have submitted to other accounts." id="aKfm6V" />
          }
          actions={
            <Button
              onClick={() => {
                setDuplicateExpenseId(null);
                setIsExpenseFlowOpen(true);
              }}
              size="sm"
              className="gap-1"
            >
              <FormattedMessage defaultMessage="New expense" id="pNn/g+" />
            </Button>
          }
        />
        <Filterbar {...queryFilter} meta={filterMeta} />

        {!loading && error ? (
          <MessageBoxGraphqlError error={error} />
        ) : !loading && !data!.expenses?.nodes!.length ? (
          <EmptyResults
            entityType="EXPENSES"
            onResetFilters={() => queryFilter.resetFilters({})}
            hasFilters={queryFilter.hasFilters}
          />
        ) : (
          <React.Fragment>
            <ExpensesList
              isLoading={loading && !data}
              // Collection nodes are database rows, never `null`
              expenses={data?.expenses?.nodes as React.ComponentProps<typeof ExpensesList>['expenses']}
              nbPlaceholders={queryFilter.values.limit}
              isInverted
              view={'submitter-new'}
              useDrawer
              openExpenseLegacyId={Number(router.query.openExpenseId)}
              expenseFieldForTotalAmount="amountInCreatedByAccountCurrency"
              onDuplicateClick={expenseId => {
                setDuplicateExpenseId(expenseId);
                setIsExpenseFlowOpen(true);
              }}
              setOpenExpenseLegacyId={legacyId => {
                router.push(
                  {
                    pathname: pageRoute,
                    query: { ...omit(router.query, ROUTE_PARAMS), openExpenseId: legacyId },
                  },
                  undefined,
                  { shallow: true },
                );
              }}
            />
            <Pagination queryFilter={queryFilter} total={data?.expenses?.totalCount} />
          </React.Fragment>
        )}
      </div>
      {isExpenseFlowOpen && (
        <SubmitExpenseFlow
          onClose={submittedExpense => {
            setDuplicateExpenseId(null);
            setIsExpenseFlowOpen(false);
            if (submittedExpense) {
              refetchExpenses();
            }
          }}
          // `null` when no expense is being duplicated, which the flow treats like a missing id
          expenseId={duplicateExpenseId as number | undefined}
          duplicateExpense={!!duplicateExpenseId}
          payeeSlug={accountSlug}
        />
      )}
    </React.Fragment>
  );
};

export default SubmittedExpenses;
