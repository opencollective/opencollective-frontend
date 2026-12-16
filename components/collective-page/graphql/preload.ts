import type { ApolloClient } from '@apollo/client';

import { isIndividualAccount } from '../../../lib/collective';
import { getFilteredSectionsForCollective, getSectionsNames } from '../../../lib/collective-sections';
import { CollectiveType } from '../../../lib/constants/collectives';

import {
  getTotalCollectiveContributionsQueryVariables,
  totalCollectiveContributionsQuery,
} from '../hero/HeroTotalCollectiveContributionsWithData';
import { getBudgetSectionQuery, getBudgetSectionQueryVariables } from '../sections/Budget';
import { budgetSectionContributionsQuery } from '../sections/Budget/ContributionsBudget';
import { budgetSectionExpenseQuery } from '../sections/Budget/ExpenseBudget';
import { conversationsSectionQuery, getConversationsSectionQueryVariables } from '../sections/Conversations';
import { budgetSectionQuery, getBudgetSectionVariables } from '../sections/FinancialOverview';
import { getTransactionsSectionQueryVariables, transactionsSectionQuery } from '../sections/Transactions';
import { getUpdatesSectionQueryVariables, updatesSectionQuery } from '../sections/Updates';

type PreloadCollective = {
  slug: string;
  type?: string;
  isHost?: boolean;
  host?: { slug?: string } | null;
};

export const preloadCollectivePageGraphqlQueries = async (
  client: Pick<ApolloClient<unknown>, 'query'>,
  collective?: PreloadCollective,
): Promise<void> => {
  if (collective) {
    const { slug } = collective;
    const sections = getFilteredSectionsForCollective(collective, undefined, undefined);
    const sectionsNames = getSectionsNames(sections);
    const queries = [];
    const isIndividual = isIndividualAccount(collective) && !collective.isHost;
    if (sectionsNames.includes('budget')) {
      const budgetCategory = sections.find(el => el.name === 'BUDGET');
      const budget =
        budgetCategory && 'sections' in budgetCategory
          ? budgetCategory.sections.find(el => el.name === 'budget')
          : undefined;
      if (budget && 'version' in budget && budget.version === 2) {
        queries.push(
          client.query({
            query: budgetSectionQuery,
            variables: getBudgetSectionVariables(collective),
          }),
        );
        queries.push(
          client.query({
            query: budgetSectionExpenseQuery,
            variables: { slug, from: null, to: null },
          }),
        );
        queries.push(
          client.query({
            query: budgetSectionContributionsQuery,
            variables: { slug, from: null, to: null },
          }),
        );
      } else {
        queries.push(
          client.query({
            query: getBudgetSectionQuery(Boolean(collective.host), isIndividual),
            variables: getBudgetSectionQueryVariables(slug, isIndividual, collective.host, collective.isHost),
          }),
        );
      }
    }

    if (sectionsNames.includes('transactions')) {
      queries.push(
        client.query({
          query: transactionsSectionQuery,
          variables: getTransactionsSectionQueryVariables(slug, collective.isHost),
        }),
      );
    }
    if (sectionsNames.includes('updates')) {
      queries.push(
        client.query({
          query: updatesSectionQuery,
          variables: getUpdatesSectionQueryVariables(slug),
        }),
      );
    }
    if (sectionsNames.includes('conversations')) {
      queries.push(
        client.query({
          query: conversationsSectionQuery,
          variables: getConversationsSectionQueryVariables(slug),
        }),
      );
    }
    // Same condition as in `Hero`, the only place that displays this total
    const isUserOrOrganization = isIndividualAccount(collective) || collective.type === CollectiveType.ORGANIZATION;
    if (isUserOrOrganization && !collective.isHost) {
      queries.push(
        client.query({
          query: totalCollectiveContributionsQuery,
          variables: getTotalCollectiveContributionsQueryVariables(slug),
        }),
      );
    }
    await Promise.all(queries);
  }
};
