import React from 'react';
import type { IntlShape } from 'react-intl';
import { FormattedDate, FormattedMessage, useIntl } from 'react-intl';

import roles from '../lib/constants/roles';
import { formatCurrency } from '../lib/currency-utils';
import { Currency } from '../lib/graphql/types/v2/graphql';
import formatMemberRole from '../lib/i18n/member-role';
import injectIntl from '@/lib/injectIntl';

import Container from './Container';
import { Box } from './Grid';
import StyledCollectiveCard from './StyledCollectiveCard';
import { P, Span } from './Text';

type StyledMembershipCardProps = Omit<React.ComponentProps<typeof StyledCollectiveCard>, 'collective'> & {
  membership: {
    account: React.ComponentProps<typeof StyledCollectiveCard>['collective'] & {
      stats: { contributorsCount?: number | null };
    };
    since?: string | Date | number;
    role?: string | null;
    totalDonations?: { valueInCents?: number | null; currency?: Currency | null } | null;
  };
  intl: IntlShape;
};

/**
 * A card to show a user's membership.
 */
const StyledMembershipCard = ({ membership, intl, ...props }: StyledMembershipCardProps) => {
  const { locale } = useIntl();
  const { account, since, role } = membership;
  return (
    <StyledCollectiveCard collective={account} {...props}>
      <Container p={3}>
        <Box data-cy="caption" mb={2}>
          {role && (
            <P fontSize="12px" lineHeight="18px" mb={3} data-cy="contribution-date-since">
              <FormattedMessage
                id="Membership.ContributorSince"
                defaultMessage="{contributorType} since"
                values={{
                  contributorType:
                    role === roles.HOST
                      ? intl.formatMessage({ defaultMessage: 'Hosted', id: 'yVPYIH' })
                      : formatMemberRole(intl, role),
                }}
              />{' '}
              <Span display="block" fontSize="16px" fontWeight="bold">
                <FormattedDate value={since} month="long" year="numeric" />
              </Span>
            </P>
          )}
          {role === roles.BACKER && membership.totalDonations?.valueInCents ? (
            <P mt={3} data-cy="amount-contributed">
              <Span fontSize="12px" lineHeight="18px">
                <FormattedMessage id="membership.totalDonations.title" defaultMessage="Amount contributed" />{' '}
              </Span>
              <Span display="block" fontSize="16px" fontWeight="bold">
                {
                  /** Ideally we should breakdown amounts donated per currency, but for now
                      the API only returns the total amount in collective's currency. */
                  formatCurrency(
                    membership.totalDonations.valueInCents,
                    membership.totalDonations.currency || Currency.USD,
                    {
                      precision: 0,
                      locale,
                    },
                  )
                }
              </Span>
            </P>
          ) : (
            <P mt={3} fontSize="12px" lineHeight="18px">
              {account.stats?.contributorsCount > 0 && (
                <FormattedMessage
                  id="StyledMembershipCard.backers.all"
                  defaultMessage="{count, plural, one {{prettyCount} contributor} other {{prettyCount} contributors}}"
                  values={{
                    count: account.stats.contributorsCount,
                    prettyCount: (
                      <Span fontWeight="bold" fontSize="16px">
                        {account.stats.contributorsCount}
                      </Span>
                    ),
                  }}
                />
              )}
            </P>
          )}
        </Box>
      </Container>
    </StyledCollectiveCard>
  );
};

export default injectIntl(StyledMembershipCard);
