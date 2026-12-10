import React from 'react';
import { getApplicableTaxes } from '@opencollective/taxes';
import { truncate } from 'lodash-es';
import { TriangleAlert } from 'lucide-react';
import type { MessageValue } from 'react-intl';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import { ContributionTypes } from '../../lib/constants/contribution-types';
import INTERVALS from '../../lib/constants/intervals';
import { TierTypes } from '../../lib/constants/tiers-types';
import { formatCurrency, getPrecisionFromAmount, graphqlAmountValueInCents } from '../../lib/currency-utils';
import { isPastEvent } from '../../lib/events';
import type { Currency } from '../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
import { isTierExpired } from '../../lib/tier-utils';
import { getCollectivePageRoute } from '../../lib/url-helpers';
import { capitalize } from '../../lib/utils';

import CollapsableText from '../CollapsableText';
import FormattedMoneyAmount from '../FormattedMoneyAmount';
import { Box, Flex } from '../Grid';
import Link from '../Link';
import StyledLink from '../StyledLink';
import StyledProgressBar from '../StyledProgressBar';
import { P, Span } from '../Text';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/Tooltip';

import type { CardContributors, ContributeCardOverrides } from './Contribute';
import Contribute from './Contribute';

const messages = defineMessages<{
  fallbackDescription: {
    tierName: MessageValue;
    minAmount: MessageValue;
    minAmountWithCurrency: MessageValue;
    interval: MessageValue;
  };
}>({
  fallbackDescription: {
    id: 'TierCard.DefaultDescription',
    defaultMessage:
      '{tierName, select, backer {Become a backer} sponsor {Become a sponsor} other {Join us}}{minAmount, select, 0 {} other { for {minAmountWithCurrency} {interval, select, month {per month} year {per year} other {}}}} and support us',
  },
});

/** Amounts are numbers (in cents) with GraphQL v1 and objects with v2 */
type TierAmount = Parameters<typeof graphqlAmountValueInCents>[0];

type CardTier = {
  id: number | string;
  legacyId?: number;
  slug: string;
  name: string;
  type: string;
  description?: string;
  button?: string;
  currency?: string;
  interval?: Interval;
  amount?: TierAmount;
  amountType?: string;
  minimumAmount?: TierAmount;
  goal?: TierAmount;
  endsAt?: string;
  maxQuantity?: number;
  availableQuantity?: number;
  useStandalonePage?: boolean;
  contributors?: CardContributors;
  stats?: {
    availableQuantity?: number;
    totalDonated?: number;
    totalRecurringDonations?: number;
    contributors?: { all?: number };
  };
};

type Interval = (typeof INTERVALS)[keyof typeof INTERVALS];

type CardCollective = NonNullable<Parameters<typeof getCollectivePageRoute>[0]> & {
  currency?: string;
  isActive?: boolean | null;
  endsAt?: string;
  host?: unknown;
};

const getContributionTypeFromTier = (tier: CardTier, isPassed: boolean) => {
  if (isPassed) {
    return ContributionTypes.TIER_PASSED;
  } else if ((graphqlAmountValueInCents(tier.goal ?? null) ?? 0) > 0) {
    return ContributionTypes.FINANCIAL_GOAL;
  } else if (tier.type === TierTypes.PRODUCT) {
    return ContributionTypes.PRODUCT;
  } else if (tier.type === TierTypes.TICKET) {
    return ContributionTypes.TICKET;
  } else if (tier.type === TierTypes.MEMBERSHIP) {
    return ContributionTypes.MEMBERSHIP;
  } else if (tier.interval) {
    if (tier.interval === INTERVALS.flexible) {
      return ContributionTypes.FINANCIAL_CUSTOM;
    } else {
      return ContributionTypes.FINANCIAL_RECURRING;
    }
  } else {
    return ContributionTypes.FINANCIAL_ONE_TIME;
  }
};

const TierTitle = ({
  collective,
  tier,
  showAdminUnsupportedWarning = false,
}: {
  collective: CardCollective;
  tier: CardTier;
  showAdminUnsupportedWarning?: boolean;
}) => {
  const name = capitalize(tier.name);
  return (
    <React.Fragment>
      {showAdminUnsupportedWarning ? (
        <Tooltip>
          <TooltipContent>
            <FormattedMessage
              defaultMessage="This tier type is disabled by your Fiscal Host. Edit it, or reach out to them for more information."
              id="FQvzlx"
            />
          </TooltipContent>
          <TooltipTrigger>
            <div className="text-black-900 flex items-center gap-1 text-red-500 underline decoration-dashed underline-offset-4">
              <TriangleAlert size={18} />
              <span>{name}</span>
            </div>
          </TooltipTrigger>
        </Tooltip>
      ) : !tier.useStandalonePage ? (
        name
      ) : (
        <Tooltip>
          <TooltipContent>
            <FormattedMessage id="ContributeTier.GoToPage" defaultMessage="Go to full details page" />
          </TooltipContent>
          <TooltipTrigger>
            <StyledLink
              as={Link}
              href={`${getCollectivePageRoute(collective)}/contribute/${tier.slug}-${tier.legacyId || tier.id}`}
              color="inherit"
              $hoverColor="inherit"
              $underlineOnHover
            >
              {name}
            </StyledLink>
          </TooltipTrigger>
        </Tooltip>
      )}
    </React.Fragment>
  );
};

const canContribute = (
  collective: CardCollective,
  LoggedInUser: ReturnType<typeof useLoggedInUser>['LoggedInUser'],
) => {
  // Callers pass accounts from various queries, only the fields used for permissions matter here
  type PermissionsAccount = Parameters<NonNullable<typeof LoggedInUser>['isAdminOfCollectiveOrHost']>[0];

  if (!collective.isActive) {
    return false;
  } else if (collective.type === 'EVENT') {
    return (
      !isPastEvent(collective) || Boolean(LoggedInUser?.isAdminOfCollectiveOrHost(collective as PermissionsAccount))
    );
  } else {
    return true;
  }
};

type ContributeTierProps = ContributeCardOverrides & {
  collective: CardCollective;
  tier: CardTier;
  supportedTierTypes?: string[];
  isAdmin?: boolean;
};

const ContributeTier = ({
  collective,
  tier,
  isPreview = false,
  supportedTierTypes = undefined,
  isAdmin = false,
  ...props
}: ContributeTierProps) => {
  const intl = useIntl();
  const { LoggedInUser } = useLoggedInUser();
  const { stats } = tier;
  const currency = (tier.currency || collective.currency) as Currency;
  const isFlexibleAmount = tier.amountType === 'FLEXIBLE';
  const isFlexibleInterval = tier.interval === INTERVALS.flexible;
  const minAmount = isFlexibleAmount ? tier.minimumAmount : tier.amount;
  const amountRaised = stats?.[tier.interval && !isFlexibleInterval ? 'totalRecurringDonations' : 'totalDonated'] || 0;
  const tierIsExpired = isTierExpired(tier);
  const tierType = getContributionTypeFromTier(tier, tierIsExpired);
  const hasNoneLeft = stats?.availableQuantity === 0;
  const canContributeToCollective = canContribute(collective, LoggedInUser);
  const isDisabled = !canContributeToCollective || tierIsExpired || hasNoneLeft;
  const tierLegacyId = tier.legacyId || tier.id;
  // The taxes library has its own account and tier types, which the queried data satisfies at runtime
  type TaxesParams = Parameters<typeof getApplicableTaxes>;
  const taxes = getApplicableTaxes(
    collective as TaxesParams[0],
    collective.host as TaxesParams[1],
    tier.type as TaxesParams[2],
  );

  // Only used where the tier has a goal or a minimum amount
  const goalInCents = graphqlAmountValueInCents(tier.goal ?? null) ?? 0;
  const minAmountInCents = graphqlAmountValueInCents(minAmount ?? null) ?? 0;

  let description = tier.description;
  if (!tier.description) {
    description = intl.formatMessage(messages.fallbackDescription, {
      // An object with GraphQL v2, which the message handles like any non-zero number
      minAmount: (minAmount as number) || 0,
      tierName: tier.name,
      minAmountWithCurrency: minAmount && formatCurrency(minAmount, currency, { locale: intl.locale }),
      interval: tier.interval ?? '',
    });
  }

  return (
    <Contribute
      route={`${getCollectivePageRoute(collective)}/contribute/${tier.slug}-${tierLegacyId}/checkout`}
      title={
        <TierTitle
          collective={collective}
          tier={tier}
          showAdminUnsupportedWarning={Boolean(isAdmin && !supportedTierTypes?.includes(tier.type))}
        />
      }
      type={tierType}
      buttonText={tier.button}
      contributors={tier.contributors}
      stats={stats?.contributors}
      data-cy="contribute-card-tier"
      isPreview={isPreview}
      disableCTA={!isPreview && isDisabled}
      tier={tier}
      collective={collective}
      {...props}
    >
      <Flex flexDirection="column" justifyContent="space-between" height="100%">
        <Box>
          {(tier.maxQuantity ?? 0) > 0 && (
            <P fontSize="0.7rem" color="#e69900" textTransform="uppercase" fontWeight="500" letterSpacing="1px" mb={2}>
              <FormattedMessage
                id="tier.limited"
                values={{
                  maxQuantity: tier.maxQuantity,
                  availableQuantity: (stats?.availableQuantity ?? tier.availableQuantity) || 0,
                }}
                defaultMessage="LIMITED: {availableQuantity} LEFT OUT OF {maxQuantity}"
              />
            </P>
          )}
          <P mb={2} lineHeight="22px">
            {tier.useStandalonePage ? (
              <React.Fragment>
                {truncate(description, { length: 150 })}{' '}
                <StyledLink
                  as={Link}
                  {...({ whiteSpace: 'nowrap' } as Record<string, unknown>)}
                  href={
                    isPreview ? '#' : `${getCollectivePageRoute(collective)}/contribute/${tier.slug}-${tierLegacyId}`
                  }
                >
                  <FormattedMessage id="ContributeCard.ReadMore" defaultMessage="Read more" />
                </StyledLink>
              </React.Fragment>
            ) : (
              <CollapsableText text={description} maxLength={150} />
            )}
          </P>
          {tierType === ContributionTypes.FINANCIAL_GOAL && (
            <Box mb={1} mt={3}>
              <P fontSize="12px" color="black.600" fontWeight="400">
                <FormattedMessage
                  id="Tier.AmountRaised"
                  defaultMessage="{amount} of {goalWithInterval} raised"
                  values={{
                    amount: (
                      <FormattedMoneyAmount
                        amountClassName="font-bold text-foreground"
                        amount={amountRaised}
                        currency={currency}
                        precision={getPrecisionFromAmount(amountRaised)}
                      />
                    ),
                    goalWithInterval: (
                      <FormattedMoneyAmount
                        amountClassName="font-bold text-foreground"
                        amount={goalInCents}
                        currency={currency}
                        interval={tier.interval !== INTERVALS.flexible ? tier.interval : undefined}
                        precision={getPrecisionFromAmount(goalInCents)}
                      />
                    ),
                  }}
                />
                {` (${Math.round((amountRaised / goalInCents) * 100)}%)`}
              </P>
              <Box mt={1}>
                <StyledProgressBar percentage={amountRaised / goalInCents} />
              </Box>
            </Box>
          )}
        </Box>
        {!isDisabled && minAmountInCents > 0 && (
          <div className="mt-3 text-neutral-700">
            {isFlexibleAmount && (
              <Span display="block" fontSize="10px" textTransform="uppercase">
                <FormattedMessage id="ContributeTier.StartsAt" defaultMessage="Starts at" />
              </Span>
            )}

            <div className="flex min-h-[36px] flex-col">
              <Span data-cy="amount">
                <FormattedMoneyAmount
                  amount={minAmountInCents}
                  interval={tier.interval && tier.interval !== INTERVALS.flexible ? tier.interval : undefined}
                  currency={currency}
                  amountClassName="text-2xl font-bold text-foreground"
                  precision={getPrecisionFromAmount(minAmountInCents)}
                />
                {taxes.length > 0 && ' *'}
              </Span>
              {taxes.length > 0 && (
                <Span fontSize="10px" lineHeight="12px">
                  *{' '}
                  {taxes.length > 1 ? (
                    <FormattedMessage id="ContributeTier.Taxes" defaultMessage="Taxes may apply" />
                  ) : (
                    <FormattedMessage
                      defaultMessage="{taxName} may apply"
                      id="N9TNT7"
                      values={{ taxName: taxes[0].type }}
                    />
                  )}
                </Span>
              )}
            </div>
          </div>
        )}
      </Flex>
    </Contribute>
  );
};

export default ContributeTier;
