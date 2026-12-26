import React from 'react';
import { FormattedMessage } from 'react-intl';

import { CollectiveType } from '../../lib/constants/collectives';
import { checkUseAlternativeHostFeeNaming } from '@/lib/collective';
import type { SearchPageQuery } from '@/lib/graphql/types/v2/graphql';
import injectIntl from '@/lib/injectIntl';

import Container from '../Container';
import Currency from '../Currency';
import DefinedTerm, { Terms } from '../DefinedTerm';
import { Box } from '../Grid';
import { Span } from '../Text';

import StyledCollectiveCard from './StyledCollectiveCard';

type SearchCollectiveCardProps = {
  /** An account node of the `SearchPage` query */
  collective: NonNullable<NonNullable<SearchPageQuery['accounts']['nodes']>[number]>;
} & Omit<React.ComponentProps<typeof StyledCollectiveCard>, 'collective'>;

/**
 * A card to show a collective on the search page.
 */
const SearchCollectiveCard = ({ collective, ...props }: SearchCollectiveCardProps) => {
  // `host` is only selected on some account types of the union
  const host = 'host' in collective ? collective.host : null;
  const contributorsCount = collective.stats?.contributorsCount;
  // The `SearchPage` query always selects `stats` with both amounts, and the non-host branch has always read them
  // unguarded. The `!` below only tells the compiler so, nothing is added at runtime.
  const stats = collective.stats!;
  return (
    <StyledCollectiveCard collective={collective} position="relative" {...props} data-cy="collective-card">
      <Container p={3}>
        <Box data-cy="caption" mb={2}>
          {collective.isHost && host ? (
            <React.Fragment>
              {(host.totalHostedCollectives ?? 0) > 0 && (
                <Box pb="6px">
                  <Span fontSize="14px" fontWeight={700} color="black.900">
                    {host.totalHostedCollectives}
                  </Span>
                  {` `}
                  <Span fontSize="12px" fontWeight={400} color="black.700">
                    <FormattedMessage
                      defaultMessage="{ count, plural, one {Collective} other {Collectives}} hosted"
                      id="X8Pa2K"
                      values={{ count: host.totalHostedCollectives }}
                    />
                  </Span>
                </Box>
              )}
              <Box pb="6px">
                <Span fontSize="14px" fontWeight={700} color="black.900">
                  {collective.currency}
                </Span>
                {` `}
                <Span fontSize="12px" fontWeight={400} color="black.700">
                  <FormattedMessage id="Currency" defaultMessage="Currency" />
                </Span>
              </Box>
              <div className="text-xs text-slate-700">
                <span>
                  <Span fontSize="14px" fontWeight={700} color="black.900">{`${host.hostFeePercent}%`}</Span>
                  {` `}
                  <Span fontSize="12px" fontWeight={400}>
                    <DefinedTerm
                      color="black.700"
                      borderColor="#969ba3"
                      fontSize="12px"
                      term={
                        checkUseAlternativeHostFeeNaming(collective)
                          ? Terms.ADMINISTRATIVE_CONTRIBUTION
                          : Terms.HOST_FEE
                      }
                    />
                  </Span>
                </span>
                {host.platformContributionAvailable && (
                  <React.Fragment>
                    {' + '}
                    <DefinedTerm color="black.700" borderColor="#969ba3" fontSize="12px" term={Terms.PLATFORM_TIPS} />
                  </React.Fragment>
                )}
              </div>
            </React.Fragment>
          ) : (
            <React.Fragment>
              <Container fontSize="12px" lineHeight="18px">
                {contributorsCount !== undefined && contributorsCount > 0 && (
                  <Box pb="6px">
                    <Span fontSize="14px" fontWeight={700} color="black.900">
                      {contributorsCount}
                    </Span>
                    {` `}
                    <Span fontSize="12px" fontWeight={400} color="black.700">
                      <FormattedMessage
                        defaultMessage="Financial {count, plural, one {Contributor} other {Contributors}}"
                        id="MspQpE"
                        values={{ count: contributorsCount }}
                      />
                    </Span>
                  </Box>
                )}
              </Container>

              {collective.type !== CollectiveType.ORGANIZATION && stats.totalAmountReceived!.valueInCents! > 0 && (
                <Box pb="6px">
                  <Span fontSize="14px" fontWeight={700} color="black.900">
                    <Currency
                      currency={stats.totalAmountReceived!.currency!}
                      formatWithSeparators
                      value={stats.totalAmountReceived!.valueInCents!}
                    />
                  </Span>
                  {` `}
                  <Span fontSize="12px" fontWeight={400} color="black.700">
                    <FormattedMessage defaultMessage="Money raised" id="ooRGC9" />
                  </Span>
                </Box>
              )}

              {collective.type === CollectiveType.ORGANIZATION &&
                Math.abs(stats.totalAmountSpent!.valueInCents!) > 0 && (
                  <Box pb="6px">
                    <Span fontSize="14px" fontWeight={700} color="black.900">
                      <Currency
                        currency={stats.totalAmountSpent!.currency!}
                        formatWithSeparators
                        value={Math.abs(stats.totalAmountSpent!.valueInCents!)}
                      />
                    </Span>
                    {` `}
                    <Span fontSize="12px" fontWeight={400} color="black.700">
                      <FormattedMessage id="AmountContributed" defaultMessage="Contributed" />
                    </Span>
                  </Box>
                )}
            </React.Fragment>
          )}
          {collective.description && (
            <div className="text-xs">
              <div className="mt-2 mb-1 flex items-center justify-between gap-2">
                <span className="font-medium text-slate-700 uppercase">
                  <FormattedMessage defaultMessage="About Us" id="ZjDH42" />
                </span>
                <hr className="flex-1" />
              </div>
              <span className="line-clamp-2 text-slate-800">{collective.description}</span>
            </div>
          )}
        </Box>
      </Container>
    </StyledCollectiveCard>
  );
};

export default injectIntl(SearchCollectiveCard);
