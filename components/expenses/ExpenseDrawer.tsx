import React from 'react';
import { useApolloClient, useQuery } from '@apollo/client';

import type { ExpensePageQuery, ExpensePageQueryVariables } from '../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
import { usePrevious } from '../../lib/hooks/usePrevious';
import { PREVIEW_FEATURE_KEYS } from '../../lib/preview-features';

import { getVariablesFromQuery } from '../../pages/expense';
import { DashboardContext } from '../dashboard/DashboardContext';
import { EmptyResults } from '../dashboard/EmptyResults';
import { Drawer } from '../Drawer';

import { expensePageQuery } from './graphql/queries';
import Expense from './Expense';

type ExpenseDrawerProps = {
  handleClose: () => void;
  openExpenseLegacyId?: number | null;
  initialExpenseValues?: any;
  /**
   * A set of rules that the expense must pass to be displayed in the drawer, used to address
   * Insecure Direct Object Reference (IDOR) vulnerabilities.
   */
  validate?: {
    accountSlug?: string;
    expenseType?: string;
  };
};

export default function ExpenseDrawer({
  openExpenseLegacyId,
  handleClose,
  initialExpenseValues,
  validate,
}: ExpenseDrawerProps) {
  const client = useApolloClient();
  const { LoggedInUser } = useLoggedInUser();
  const { account: dashboardAccount } = React.useContext(DashboardContext);
  const prevExpenseId = usePrevious(openExpenseLegacyId);
  const id = openExpenseLegacyId || prevExpenseId;

  const { data, loading, error, refetch, fetchMore } = useQuery<ExpensePageQuery, ExpensePageQueryVariables>(
    expensePageQuery,
    {
      variables: id
        ? {
            ...getVariablesFromQuery({ ExpenseId: id }),
            hostSlug: dashboardAccount?.slug,
            includeFiscalHostNote: Boolean(dashboardAccount?.slug),
          }
        : undefined,
      skip: !id,

      fetchPolicy: 'cache-and-network',
    },
  );
  const hasKeyboardShortcutsEnabled = LoggedInUser?.hasPreviewFeatureEnabled(PREVIEW_FEATURE_KEYS.KEYBOARD_SHORTCUTS);
  const passesValidations = React.useMemo(() => {
    if (!validate || (!data?.expense && !loading && !error)) {
      return true;
    } else {
      return (
        data?.expense &&
        (!validate.accountSlug || validate.accountSlug === data.expense.account.slug) &&
        (!validate.expenseType || validate.expenseType === data.expense.type)
      );
    }
  }, [validate, data, loading, error]);

  return (
    <Drawer
      showCloseButton
      open={Boolean(openExpenseLegacyId)}
      onClose={handleClose}
      showActionsContainer
      data-cy="expense-drawer"
      className="max-w-3xl"
    >
      {passesValidations ? (
        <Expense
          // `Expense` declares its own shape, which expects the nullable fields of the query to be set
          data={
            (initialExpenseValues
              ? { ...data, expense: { ...initialExpenseValues, ...data?.expense } }
              : data) as React.ComponentProps<typeof Expense>['data']
          }
          loading={loading || (!data && !error)}
          error={error}
          refetch={refetch}
          client={client}
          fetchMore={fetchMore}
          legacyExpenseId={id}
          isDrawer
          onClose={handleClose}
          enableKeyboardShortcuts={hasKeyboardShortcutsEnabled}
        />
      ) : (
        <div className="flex h-full items-center justify-center">
          <EmptyResults hasFilters={false} entityType="EXPENSES" />
        </div>
      )}
    </Drawer>
  );
}
