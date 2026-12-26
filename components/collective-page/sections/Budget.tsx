import React from 'react';
import { useQuery } from '@apollo/client';
import { get, orderBy } from 'lodash-es';
import { FormattedMessage } from 'react-intl';
import styled, { css } from 'styled-components';

import { isHeavyAccount, isIndividualAccount } from '../../../lib/collective';
import { TransactionKind } from '../../../lib/constants/transactions';
import { EMPTY_ARRAY } from '../../../lib/constants/utils';
import { gql } from '../../../lib/graphql/helpers';
import type {
  BudgetSectionForIndividualQuery,
  BudgetSectionForIndividualQueryVariables,
  BudgetSectionWithHostQuery,
  BudgetSectionWithHostQueryVariables,
  BudgetSectionWithoutHostQuery,
  BudgetSectionWithoutHostQueryVariables,
  TransactionKind as GraphQLTransactionKind,
} from '../../../lib/graphql/types/v2/graphql';
import type LoggedInUser from '../../../lib/LoggedInUser';
import { getCollectivePageRoute } from '../../../lib/url-helpers';

import { accountingCategorySelectFieldsFragment } from '@/components/AccountingCategorySelect';

import { DebitItem } from '../../budget/DebitCreditList';
import ExpenseBudgetItem from '../../budget/ExpenseBudgetItem';
import Container from '../../Container';
import { expenseHostFieldsFragment, expensesListFieldsFragment } from '../../expenses/graphql/fragments';
import { Box, Flex } from '../../Grid';
import Image from '../../Image';
import Link from '../../Link';
import LoadingPlaceholder from '../../LoadingPlaceholder';
import StyledCard from '../../StyledCard';
import StyledFilters from '../../StyledFilters';
import { P } from '../../Text';
import { getDefaultKinds } from '../../transactions/filters/TransactionsKindFilter';
import { transactionsQueryCollectionFragment } from '../../transactions/graphql/fragments';
import TransactionItem from '../../transactions/TransactionItem';
import { withUser } from '../../UserProvider';
import BudgetStats from '../BudgetStats';
import ContainerSectionContent from '../ContainerSectionContent';

const budgetSectionAccountFieldsFragment = gql`
  fragment BudgetSectionAccountFields on Account {
    id
    isHost
    type
    ... on AccountWithHost {
      host {
        id
        slug
        name
        accountingCategories {
          nodes {
            ...AccountingCategorySelectFields
          }
        }
      }
    }
    ... on Organization {
      host {
        id
        slug
        name
        accountingCategories {
          nodes {
            ...AccountingCategorySelectFields
          }
        }
      }
    }

    stats {
      # Skip following on Heavy Accounts (low performance vs relevance ratio)
      id
      balance {
        valueInCents
        currency
      }
      consolidatedBalance: balance(includeChildren: true) @skip(if: $heavyAccount) {
        valueInCents
        currency
      }
      yearlyBudget @skip(if: $heavyAccount) {
        valueInCents
        currency
      }
      activeRecurringContributions @skip(if: $heavyAccount)
      totalAmountReceived(periodInMonths: 12) @skip(if: $heavyAccount) {
        valueInCents
        currency
      }
      totalAmountRaised: totalAmountReceived {
        valueInCents
        currency
      }
      totalNetAmountRaised: totalAmountReceived(net: true) {
        valueInCents
        currency
      }
    }
  }
  ${accountingCategorySelectFieldsFragment}
`;

const budgetSectionWithoutHostQuery = gql`
  query BudgetSectionWithoutHost($slug: String!, $limit: Int!, $kind: [TransactionKind], $heavyAccount: Boolean!) {
    transactions(
      account: { slug: $slug }
      limit: $limit
      kind: $kind
      includeIncognitoTransactions: true
      includeGiftCardTransactions: true
      includeChildrenTransactions: true
      includeEditedReversedTransactions: false
    ) {
      ...TransactionsQueryCollection
    }
    expenses(account: { slug: $slug }, limit: $limit, includeChildrenExpenses: true) {
      totalCount
      nodes {
        id
        ...ExpensesListFields
        host {
          id
          ...ExpenseHostFields
        }
      }
    }
    account(slug: $slug) {
      id
      ...BudgetSectionAccountFields
    }
  }
  ${transactionsQueryCollectionFragment}
  ${expensesListFieldsFragment}
  ${expenseHostFieldsFragment}
  ${budgetSectionAccountFieldsFragment}
`;

const budgetSectionForIndividualQuery = gql`
  query BudgetSectionForIndividual($slug: String!, $limit: Int!, $kind: [TransactionKind]) {
    transactions(
      account: { slug: $slug }
      limit: $limit
      kind: $kind
      includeIncognitoTransactions: true
      includeGiftCardTransactions: true
      includeEditedReversedTransactions: false
    ) {
      ...TransactionsQueryCollection
    }
    expenses(createdByAccount: { slug: $slug }, limit: $limit) {
      totalCount
      nodes {
        id
        ...ExpensesListFields
        host {
          id
          ...ExpenseHostFields
        }
      }
    }
    account(slug: $slug) {
      id
      isHost
      type
      stats {
        id
        totalAmountSpent(net: true) {
          valueInCents
          currency
        }
        totalPaidExpenses {
          valueInCents
          currency
        }
      }
    }
  }
  ${transactionsQueryCollectionFragment}
  ${expensesListFieldsFragment}
  ${expenseHostFieldsFragment}
`;

const budgetSectionWithHostQuery = gql`
  query BudgetSectionWithHost(
    $slug: String!
    $host: AccountReferenceInput
    $limit: Int!
    $kind: [TransactionKind]
    $heavyAccount: Boolean!
  ) {
    transactions(
      account: { slug: $slug }
      host: $host
      limit: $limit
      kind: $kind
      includeIncognitoTransactions: true
      includeGiftCardTransactions: true
      includeChildrenTransactions: true
      includeEditedReversedTransactions: false
    ) {
      ...TransactionsQueryCollection
    }
    expenses(account: { slug: $slug }, limit: $limit, includeChildrenExpenses: true) {
      totalCount
      nodes {
        id
        ...ExpensesListFields
      }
    }
    account(slug: $slug) {
      id
      ...BudgetSectionAccountFields
      ... on AccountWithHost {
        host {
          id
          ...ExpenseHostFields
        }
      }
    }
  }
  ${transactionsQueryCollectionFragment}
  ${expensesListFieldsFragment}
  ${expenseHostFieldsFragment}
  ${budgetSectionAccountFieldsFragment}
`;

export const getBudgetSectionQuery = (hasHost: boolean, isIndividual: boolean) => {
  if (hasHost) {
    return budgetSectionWithHostQuery;
  } else if (isIndividual) {
    return budgetSectionForIndividualQuery;
  } else {
    return budgetSectionWithoutHostQuery;
  }
};

export const getBudgetSectionQueryVariables = (
  collectiveSlug: string,
  isIndividual: boolean,
  host: { slug?: string } | null | undefined,
  isHost: boolean | null | undefined,
):
  | BudgetSectionWithHostQueryVariables
  | BudgetSectionWithoutHostQueryVariables
  | BudgetSectionForIndividualQueryVariables => {
  if (isIndividual) {
    return {
      slug: collectiveSlug,
      limit: 3,
      // `TransactionKind` has the same values as the generated enum
      kind: getDefaultKinds().filter(kind => kind !== TransactionKind.EXPENSE) as GraphQLTransactionKind[],
    };
  } else {
    return {
      slug: collectiveSlug,
      host: host ? { slug: host.slug } : null,
      limit: 3,
      kind: getDefaultKinds({ isHost: Boolean(isHost) }) as GraphQLTransactionKind[],
      heavyAccount: isHeavyAccount(collectiveSlug),
    };
  }
};

const BudgetItemContainer = styled.div<{ $isFirst?: boolean }>`
  ${props =>
    !props.$isFirst &&
    css`
      border-top: 1px solid #e6e8eb;
    `}
`;

type BudgetFilter = 'all' | 'expenses' | 'transactions';

const FILTERS: BudgetFilter[] = ['all', 'expenses', 'transactions'];

type BudgetData = BudgetSectionWithHostQuery | BudgetSectionWithoutHostQuery | BudgetSectionForIndividualQuery;

type BudgetExpense = NonNullable<NonNullable<NonNullable<BudgetData['expenses']>['nodes']>[number]>;

type BudgetTransaction = NonNullable<NonNullable<NonNullable<BudgetData['transactions']>['nodes']>[number]>;

const geFilterLabel = (filter: BudgetFilter, isIndividual: boolean) => {
  switch (filter) {
    case 'all':
      return <FormattedMessage id="SectionTransactions.All" defaultMessage="All" />;
    case 'expenses':
      return <FormattedMessage id="Expenses" defaultMessage="Expenses" />;
    case 'transactions':
      return isIndividual ? (
        <FormattedMessage id="Contributions" defaultMessage="Contributions" />
      ) : (
        <FormattedMessage id="menu.transactions" defaultMessage="Transactions" />
      );
    default:
      return null;
  }
};

const getBudgetItems = (
  transactions: BudgetTransaction[],
  expenses: BudgetExpense[],
  filter: BudgetFilter,
): Array<BudgetTransaction | BudgetExpense> => {
  if (filter === 'expenses') {
    return expenses;
  } else if (filter === 'transactions') {
    return transactions;
  } else {
    const expenseIds = expenses.map(expense => expense.id);
    const transactionsWithoutMatchingExpense = transactions.filter(
      transaction => !(expenseIds as Array<string | undefined>).includes(transaction.expense?.id),
    );
    return orderBy([...transactionsWithoutMatchingExpense, ...expenses], 'createdAt', 'desc').slice(0, 3);
  }
};

const ViewAllLink = ({
  collective,
  filter,
  hasExpenses,
  hasTransactions,
  isIndividual,
}: {
  collective: Parameters<typeof getCollectivePageRoute>[0];
  filter: BudgetFilter;
  hasExpenses: boolean;
  hasTransactions: boolean;
  isIndividual: boolean;
}) => {
  const isFilterAll = filter === 'all';
  if (filter === 'expenses' || (isFilterAll && hasExpenses && !hasTransactions)) {
    return (
      <Link
        href={`${getCollectivePageRoute(collective)}/${isIndividual ? 'submitted-expenses' : 'expenses'}`}
        data-cy="view-all-expenses-link"
      >
        <span>
          <FormattedMessage id="CollectivePage.SectionBudget.ViewAllExpenses" defaultMessage="View all expenses" />
          &nbsp; &rarr;
        </span>
      </Link>
    );
  } else if (isFilterAll && isIndividual) {
    return (
      <Link href={`${getCollectivePageRoute(collective)}/transactions`} data-cy="view-all-transactions-link">
        <FormattedMessage id="transactions.viewAll" defaultMessage="View All Transactions" />
        &nbsp; &rarr;
      </Link>
    );
  } else if (filter === 'transactions' || (isFilterAll && hasTransactions && !hasExpenses)) {
    return isIndividual ? (
      <Link
        href={`${getCollectivePageRoute(collective)}/transactions?kind=ADDED_FUNDS&kind=CONTRIBUTION&kind=PLATFORM_TIP`}
        data-cy="view-all-transactions-link"
      >
        <FormattedMessage
          id="CollectivePage.SectionBudget.ViewAllContributions"
          defaultMessage="View all contributions"
        />
        &nbsp; &rarr;
      </Link>
    ) : (
      <Link href={`${getCollectivePageRoute(collective)}/transactions`} data-cy="view-all-transactions-link">
        <FormattedMessage id="CollectivePage.SectionBudget.ViewAll" defaultMessage="View all transactions" /> &rarr;
      </Link>
    );
  } else {
    return null;
  }
};

/**
 * The budget section. Shows the expenses, the latest transactions and some statistics
 * abut the global budget of the collective.
 */
const SectionBudget = ({
  collective,
  LoggedInUser,
}: {
  collective: React.ComponentProps<typeof BudgetStats>['collective'] &
    Parameters<typeof getCollectivePageRoute>[0] & { slug: string; host?: { slug?: string } | null };
  LoggedInUser?: LoggedInUser | null;
}) => {
  const [filter, setFilter] = React.useState<BudgetFilter>('all');
  const isIndividual = isIndividualAccount(collective) && !collective.isHost;
  const budgetQueryResult = useQuery<
    BudgetData,
    | BudgetSectionWithHostQueryVariables
    | BudgetSectionWithoutHostQueryVariables
    | BudgetSectionForIndividualQueryVariables
  >(getBudgetSectionQuery(Boolean(collective.host), isIndividual), {
    variables: getBudgetSectionQueryVariables(collective.slug, isIndividual, collective.host, collective.isHost),
    // Revalidate on mount so newly submitted expenses appear without a manual refresh
    fetchPolicy: 'cache-and-network',
  });
  const { data, refetch } = budgetQueryResult;
  const account = data?.account;

  // The queries return no null nodes
  const transactions = (get(data, 'transactions.nodes') || EMPTY_ARRAY) as BudgetTransaction[];
  const expenses = (get(data, 'expenses.nodes') || EMPTY_ARRAY) as BudgetExpense[];
  const budgetItemsParams = [transactions, expenses, filter];
  const allItems = React.useMemo(() => getBudgetItems(transactions, expenses, filter), budgetItemsParams);
  const isLoading = !allItems.length && budgetQueryResult.loading;
  const hasExpenses = Boolean(expenses.length);
  const hasTransactions = Boolean(transactions.length);

  // Refetch data when user logs in to refresh permissions
  React.useEffect(() => {
    if (LoggedInUser) {
      refetch();
    }
  }, [LoggedInUser]);

  return (
    <ContainerSectionContent pb={4}>
      {(hasExpenses || hasTransactions) && (
        <Flex
          mb={3}
          flexWrap="wrap"
          justifyContent="space-between"
          alignItems="center"
          maxWidth={['100%', null, 'min(748px, 55vw)']}
        >
          <StyledFilters
            filters={FILTERS}
            getLabel={filter => geFilterLabel(filter, isIndividual)}
            selected={filter}
            onChange={setFilter}
          />
          <ViewAllLink
            collective={collective}
            filter={filter}
            hasExpenses={hasExpenses}
            hasTransactions={hasTransactions}
            isIndividual={isIndividual}
          />
        </Flex>
      )}
      <Flex flexDirection={['column-reverse', null, 'row']} justifyContent="space-between" alignItems="flex-start">
        <Container flex="10" mb={3} width="100%" maxWidth={800}>
          <StyledCard>
            {isLoading ? (
              <LoadingPlaceholder height={300} />
            ) : !allItems.length ? (
              <div className="flex flex-col items-center justify-center px-1 py-[94px] text-center">
                <Image src="/static/images/empty-jars.png" alt="Empty jars" width={125} height={125} />
                <P fontWeight="500" fontSize="20px" lineHeight="28px">
                  <FormattedMessage id="Budget.Empty" defaultMessage="There are no transactions yet." />
                </P>
                <P mt={2} fontSize="16px" lineHeight="24px" color="black.600">
                  <FormattedMessage
                    id="Budget.EmptyComeBackLater"
                    defaultMessage="Come back to this section once there is at least one transaction!"
                  />
                </P>
              </div>
            ) : (
              allItems.map((item, idx) => {
                return (
                  <BudgetItemContainer
                    key={`${item.__typename}-${item.id || idx}`}
                    $isFirst={!idx}
                    data-cy="single-budget-item"
                  >
                    {item.__typename === 'Expense' ? (
                      <DebitItem>
                        <ExpenseBudgetItem
                          // The queries select the fields that the item displays
                          expense={item as React.ComponentProps<typeof ExpenseBudgetItem>['expense']}
                          host={
                            (('host' in item && item.host) ||
                              (account && 'host' in account ? account.host : undefined) ||
                              undefined) as React.ComponentProps<typeof ExpenseBudgetItem>['host']
                          }
                          showAmountSign
                        />
                      </DebitItem>
                    ) : (
                      // Items that are not expenses are transactions, but the optional __typename does not narrow the union
                      <TransactionItem transaction={item as BudgetTransaction} collective={collective} />
                    )}
                  </BudgetItemContainer>
                );
              })
            )}
          </StyledCard>
        </Container>

        <Box width="32px" flex="1" />

        {isLoading ? (
          <LoadingPlaceholder height={300} />
        ) : (
          <BudgetStats collective={collective} stats={data?.account?.stats} />
        )}
      </Flex>
    </ContainerSectionContent>
  );
};

export default React.memo(withUser(SectionBudget));
