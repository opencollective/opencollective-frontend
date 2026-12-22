import React, { useEffect } from 'react';
import { FormattedMessage } from 'react-intl';
import styled, { css } from 'styled-components';

import { DISABLE_ANIMATIONS } from '../../lib/animations';
import type { Currency } from '../../lib/graphql/types/v2/graphql';
import useKeyboardKey, { ENTER_KEY, J, K } from '../../lib/hooks/useKeyboardKey';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
import { PREVIEW_FEATURE_KEYS } from '../../lib/preview-features';
import { cn } from '../../lib/utils';

import ExpenseBudgetItem from '../budget/ExpenseBudgetItem';
import FlipMove from '../FlipMove';
import FormattedMoneyAmount from '../FormattedMoneyAmount';
import { Box, Flex } from '../Grid';
import StyledCard from '../StyledCard';
import { P } from '../Text';

import { SubmittedExpenseListItem } from './list/SubmittedExpenseListItem';
import ExpenseDrawer from './ExpenseDrawer';

const ExpenseContainer = styled.div<{ isFirst?: boolean }>`
  ${props =>
    !props.isFirst &&
    css`
      border-top: 1px solid ${props => props.theme.colors.black[200]};
    `}
`;

const FooterContainer = styled.div`
  padding: 16px 27px;
  border-top: 1px solid ${props => props.theme.colors.black[200]};
`;

const FooterLabel = styled.span`
  font-size: 15px;
  margin-right: 5px;
  text-transform: uppercase;
`;

type ExpenseAmountField = 'amountInAccountCurrency' | 'amountInCreatedByAccountCurrency';

type TotalAmount = {
  valueInCents?: number | null;
  currency?: Currency | null;
  exchangeRate?: { isApproximate?: boolean } | null;
};

/** The fields read by the list itself. The items need more, which the callers' queries select. */
type ListedExpense = {
  id: string;
  legacyId: number;
  status?: string;
  amount: number;
  host?: object | null;
  amountInAccountCurrency?: TotalAmount | null;
  amountInCreatedByAccountCurrency?: TotalAmount | null;
};

type ExpensesListProps = {
  collective?: { currency?: Currency } | null;
  host?: { currency?: Currency } | null;
  expenses?: ListedExpense[];
  isLoading?: boolean;
  nbPlaceholders?: number;
  isInverted?: boolean;
  view?: 'public' | 'admin' | 'submitter' | 'submitter-new';
  onDelete?: (expense: ListedExpense) => void;
  onProcess?: React.ComponentProps<typeof ExpenseBudgetItem>['onProcess'];
  expenseFieldForTotalAmount?: ExpenseAmountField;
  useDrawer?: boolean;
  setOpenExpenseLegacyId?: (legacyId: number | null, attachmentUrl?: string) => void;
  openExpenseLegacyId?: number | null;
  onDuplicateClick?: React.ComponentProps<typeof SubmittedExpenseListItem>['onDuplicateClick'];
  displaySummaryFooter?: boolean;
};

const ExpensesTotal = ({
  collective,
  host,
  expenses,
  expenseFieldForTotalAmount,
}: Pick<ExpensesListProps, 'collective' | 'host' | 'expenses' | 'expenseFieldForTotalAmount'>) => {
  const { total, currency, isApproximate } = React.useMemo(() => {
    let isApproximate = false;
    let total = 0;
    let currency: Currency | null | undefined = collective?.currency || host?.currency;
    for (const expense of expenses!) {
      total += expense[expenseFieldForTotalAmount!]?.valueInCents || expense.amount;
      currency = currency || expense[expenseFieldForTotalAmount!]?.currency;
      if (expense[expenseFieldForTotalAmount!]?.exchangeRate?.isApproximate) {
        isApproximate = true;
      }
    }

    return { total, currency, isApproximate };
  }, [expenses]);

  return (
    <React.Fragment>
      {isApproximate && `~ `}
      <FormattedMoneyAmount amount={total} currency={currency} precision={2} />
    </React.Fragment>
  );
};

const ExpensesList = ({
  collective = undefined,
  host = undefined,
  expenses,
  isLoading = false,
  nbPlaceholders = 10,
  isInverted = false,
  view = 'public',
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onDelete = undefined,
  onProcess = undefined,
  expenseFieldForTotalAmount = 'amountInAccountCurrency',
  useDrawer = false,
  setOpenExpenseLegacyId = undefined,
  openExpenseLegacyId = undefined,
  onDuplicateClick = undefined,
  displaySummaryFooter = true,
}: ExpensesListProps) => {
  const { LoggedInUser } = useLoggedInUser();
  // Initial values for expense in drawer
  const expenseInDrawer = React.useMemo(() => {
    if (openExpenseLegacyId) {
      const expense = expenses?.find(e => e.legacyId === openExpenseLegacyId);
      return expense || null;
    }
  }, [openExpenseLegacyId, expenses]);
  const hasKeyboardShortcutsEnabled = LoggedInUser?.hasPreviewFeatureEnabled(PREVIEW_FEATURE_KEYS.KEYBOARD_SHORTCUTS);

  const [selectedExpenseIndex, setSelectedExpenseIndex] = React.useState<number>();
  const navigateIndex = (dif: number) => (event: KeyboardEvent) => {
    if (hasKeyboardShortcutsEnabled && !openExpenseLegacyId) {
      event.preventDefault();
      let nextIndex = (selectedExpenseIndex ?? -1) + dif;
      if (nextIndex < 0) {
        nextIndex = 0;
      }
      if (nextIndex >= expenses!.length) {
        nextIndex = expenses!.length - 1;
      }
      setSelectedExpenseIndex(nextIndex);
    }
  };

  useKeyboardKey({
    keyMatch: J,
    callback: navigateIndex(1),
  });
  useKeyboardKey({
    keyMatch: K,
    callback: navigateIndex(-1),
  });
  useKeyboardKey({
    keyMatch: ENTER_KEY,
    callback: () => {
      if (selectedExpenseIndex !== undefined && hasKeyboardShortcutsEnabled) {
        setOpenExpenseLegacyId!(expenses![selectedExpenseIndex!].legacyId);
      }
    },
  });
  useEffect(() => {
    const selectedExpense = expenses?.[selectedExpenseIndex!];
    if (selectedExpense) {
      const expenseElement = document.getElementById(`expense-${selectedExpense?.legacyId}`);
      (expenseElement as HTMLElement & { scrollIntoViewIfNeeded?: () => void })?.scrollIntoViewIfNeeded?.();
    }
  }, [selectedExpenseIndex, expenses]);

  if (!expenses?.length && !isLoading) {
    return null;
  }

  return (
    <StyledCard>
      {useDrawer && (
        <ExpenseDrawer
          openExpenseLegacyId={openExpenseLegacyId}
          handleClose={() => setOpenExpenseLegacyId!(null)}
          initialExpenseValues={expenseInDrawer}
        />
      )}

      {isLoading ? (
        [...new Array(nbPlaceholders)].map((_, idx) => (
          // eslint-disable-next-line react/no-array-index-key
          <ExpenseContainer key={idx} isFirst={!idx}>
            <ExpenseBudgetItem isLoading />
          </ExpenseContainer>
        ))
      ) : (
        <FlipMove enterAnimation="fade" leaveAnimation="fade" disableAllAnimations={DISABLE_ANIMATIONS}>
          {expenses!.map((expense, idx) => (
            <div
              key={expense.id}
              id={`expense-${expense.legacyId}`}
              className={cn(idx && 'border-t border-gray-300')}
              data-cy={`expense-${expense.status}`}
            >
              {view === 'submitter-new' ? (
                <SubmittedExpenseListItem
                  // The `submitter-new` view's query selects the fields of the page fragment
                  expense={expense as React.ComponentProps<typeof SubmittedExpenseListItem>['expense']}
                  onDuplicateClick={onDuplicateClick}
                  onClick={() => {
                    setOpenExpenseLegacyId!(expense.legacyId);
                  }}
                />
              ) : (
                <ExpenseBudgetItem
                  isInverted={isInverted}
                  // The callers' queries select the fields the item needs, beyond what the list reads
                  expense={expense as React.ComponentProps<typeof ExpenseBudgetItem>['expense']}
                  host={(host || expense.host) as React.ComponentProps<typeof ExpenseBudgetItem>['host']}
                  showProcessActions
                  view={view}
                  onProcess={onProcess}
                  selected={!openExpenseLegacyId && selectedExpenseIndex === idx}
                  expandExpense={(e, attachmentUrl) => {
                    e.preventDefault();
                    setOpenExpenseLegacyId!(expense.legacyId, attachmentUrl);
                  }}
                  useDrawer={useDrawer}
                />
              )}
            </div>
          ))}
        </FlipMove>
      )}
      {!isLoading && displaySummaryFooter && (
        <FooterContainer>
          <Flex flexDirection={['row', 'column']} mt={[3, 0]} flexWrap="wrap" alignItems={['center', 'flex-end']}>
            <Flex
              my={2}
              mr={[3, 0]}
              minWidth={100}
              justifyContent="flex-end"
              data-cy="transaction-amount"
              flexDirection="column"
            >
              <Box alignSelf="flex-end">
                <FooterLabel color="black.500">
                  <FormattedMessage id="expense.page.total" defaultMessage="Page Total" />:
                </FooterLabel>
                <FooterLabel color="black.500">
                  <ExpensesTotal
                    expenses={expenses}
                    collective={collective}
                    host={host}
                    expenseFieldForTotalAmount={expenseFieldForTotalAmount}
                  />
                </FooterLabel>
              </Box>
              <P fontSize="12px" color="black.600">
                <FormattedMessage id="expense.page.description" defaultMessage="Payment processor fees may apply." />
              </P>
            </Flex>
          </Flex>
        </FooterContainer>
      )}
    </StyledCard>
  );
};

export default ExpensesList;
