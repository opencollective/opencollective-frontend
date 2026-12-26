import React from 'react';
import { useQuery } from '@apollo/client';

import { isHeavyAccount } from '../../../lib/collective';
import { gql } from '../../../lib/graphql/helpers';
import type { BudgetSectionQuery, BudgetSectionQueryVariables } from '../../../lib/graphql/types/v2/graphql';
import type LoggedInUser from '../../../lib/LoggedInUser';

import { Flex } from '../../Grid';
import LoadingPlaceholder from '../../LoadingPlaceholder';
import { PERIOD_FILTER_PRESETS } from '../../PeriodFilterPresetsSelect';
import { withUser } from '../../UserProvider';
import BudgetStats from '../BudgetStats';
import ContainerSectionContent from '../ContainerSectionContent';

import ContributionsBudget from './Budget/ContributionsBudget';
import ExpenseBudget from './Budget/ExpenseBudget';

export const budgetSectionQuery = gql`
  query BudgetSection($slug: String!, $heavyAccount: Boolean!) {
    account(slug: $slug) {
      id
      stats {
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
  }
`;

export const getBudgetSectionVariables = (collective: { slug: string }) => ({
  slug: collective.slug,
  heavyAccount: isHeavyAccount(collective.slug),
});

/**
 * The budget section. Shows the expenses, the latest transactions and some statistics
 * abut the global budget of the collective.
 */
const SectionFinancialOverview = ({
  collective,
  LoggedInUser,
}: {
  collective: { slug: string } & React.ComponentProps<typeof BudgetStats>['collective'] &
    React.ComponentProps<typeof ExpenseBudget>['collective'];
  LoggedInUser?: LoggedInUser | null;
}) => {
  const budgetQueryResult = useQuery<BudgetSectionQuery, BudgetSectionQueryVariables>(budgetSectionQuery, {
    variables: getBudgetSectionVariables(collective),
  });
  const { data, refetch } = budgetQueryResult;

  const isLoading = budgetQueryResult.loading;
  const defaultTimeInterval = PERIOD_FILTER_PRESETS.allTime.getInterval();

  // Refetch data when user logs in to refresh permissions
  React.useEffect(() => {
    if (LoggedInUser) {
      refetch();
    }
  }, [LoggedInUser]);

  return (
    <ContainerSectionContent pb={4}>
      {isLoading ? (
        <LoadingPlaceholder height={300} />
      ) : (
        <BudgetStats collective={collective} stats={data?.account?.stats} horizontal />
      )}
      <Flex flexDirection={['column', null, 'row']} alignItems="flex-start" gap={'48px'}>
        <ExpenseBudget
          collective={collective}
          defaultTimeInterval={defaultTimeInterval}
          mt={4}
          flexDirection="column"
          flexGrow={1}
          maxWidth={['100%', null, '50%']}
          width={['100%', null, 'auto']}
        />
        <ContributionsBudget
          collective={collective}
          defaultTimeInterval={defaultTimeInterval}
          mt={4}
          flexDirection="column"
          flexGrow={1}
          maxWidth={['initial', null, '50%']}
          width={['100%', null, 'auto']}
        />
      </Flex>
    </ContainerSectionContent>
  );
};

export default React.memo(withUser(SectionFinancialOverview));
