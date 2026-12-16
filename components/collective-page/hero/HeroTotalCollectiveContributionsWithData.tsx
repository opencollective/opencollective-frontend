import React from 'react';
import { useQuery } from '@apollo/client';
import { FormattedMessage } from 'react-intl';

import { gql } from '../../../lib/graphql/helpers';
import type {
  HeroTotalCollectiveContributionsQuery,
  HeroTotalCollectiveContributionsQueryVariables,
} from '../../../lib/graphql/types/v2/graphql';

import FormattedMoneyAmount from '../../FormattedMoneyAmount';
import { Box } from '../../Grid';
import { P } from '../../Text';

export const totalCollectiveContributionsQuery = gql /* GraphQL */ `
  query HeroTotalCollectiveContributions($slug: String!) {
    account(slug: $slug, throwIfMissing: false) {
      id
      currency
      stats {
        id
        totalAmountSpent(net: true) {
          valueInCents
        }
      }
    }
  }
`;

export const getTotalCollectiveContributionsQueryVariables = (slug: string): { slug: string } => {
  return { slug };
};

/**
 * This component fetches its own data because we don't want to query these fields
 * for regular collective.
 */
const HeroTotalCollectiveContributionsWithData = ({ collective }: { collective: { slug: string } }) => {
  const { data, loading, error } = useQuery<
    HeroTotalCollectiveContributionsQuery,
    HeroTotalCollectiveContributionsQueryVariables
  >(totalCollectiveContributionsQuery, {
    variables: getTotalCollectiveContributionsQueryVariables(collective.slug),
  });

  const spentInCents = data?.account?.stats?.totalAmountSpent?.valueInCents;
  if (error || loading || !spentInCents) {
    return null;
  }
  // `totalAmountSpent` is negative in GraphQL v2
  const totalAmountSpent = Math.abs(spentInCents);

  return (
    <Box my={2} data-cy="hero-total-amount-contributed">
      <P fontSize="10px" textTransform="uppercase">
        <FormattedMessage id="membership.totalDonations" defaultMessage="Total amount contributed" />
      </P>
      <FormattedMoneyAmount
        amount={totalAmountSpent}
        currency={data.account!.currency}
        amountClassName="font-bold text-xl"
      />
    </Box>
  );
};

export default HeroTotalCollectiveContributionsWithData;
