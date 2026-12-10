import React, { Fragment } from 'react';
import { Calendar } from '@styled-icons/feather/Calendar';
import { ShowChart } from '@styled-icons/material/ShowChart';
import { Expand } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import styled, { css } from 'styled-components';
import { border } from 'styled-system';

import { isIndividualAccount } from '../../lib/collective';
import { CollectiveType } from '../../lib/constants/collectives';
import { formatCurrency, getCurrencySymbol } from '../../lib/currency-utils';
import type {
  BudgetSectionAccountFieldsFragment,
  BudgetSectionForIndividualQuery,
  Currency,
} from '../../lib/graphql/types/v2/graphql';

import Container from '../Container';
import DefinedTerm, { Terms } from '../DefinedTerm';
import FormattedMoneyAmount from '../FormattedMoneyAmount';
import { Box } from '../Grid';
import StyledCard from '../StyledCard';
import { P, Span } from '../Text';

const StatTitle = styled(Container).attrs(props => ({
  color: props.color || 'black.700',
}))`
  font-size: 12px;
  line-height: 16px;
  font-weight: 500;
  text-transform: uppercase;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
`;

const StatAmount = ({
  amount,
  ...props
}: { amount?: number | null } & Omit<React.ComponentProps<typeof FormattedMoneyAmount>, 'amount'>) => (
  <P fontSize="16px" lineHeight="24px" color="black.700">
    {/* Pass null instead of 0 to make sure we display `--.--` */}
    <FormattedMoneyAmount amountClassName="font-bold" amount={amount || null} {...props} />
  </P>
);

const StatContainer = styled.div<{ $isMain?: boolean; borderTop?: unknown }>`
  flex: 1;
  padding: 16px 32px;

  svg {
    margin-right: 5px;
    vertical-align: bottom;
  }

  ${props =>
    props.$isMain &&
    css`
      background: #f7f8fa;
    `}

  border-color: #dcdee0;
  ${border}
`;

type AccountStats = NonNullable<BudgetSectionAccountFieldsFragment['stats']>;

type IndividualStats = NonNullable<NonNullable<BudgetSectionForIndividualQuery['account']>['stats']>;

type BudgetStatsProps = {
  collective: { type: string; isHost?: boolean | null; currency?: Currency };
  /** Which of the two shapes is given depends on whether the account is an individual (see `isIndividual`) */
  stats?: AccountStats | IndividualStats | null;
  horizontal?: boolean;
};

const BudgetStats = ({ collective, stats, horizontal = false }: BudgetStatsProps) => {
  const { locale } = useIntl();

  if (!stats) {
    return null;
  }

  // Callers query the individual fields only for individual accounts, and the others for the rest
  const accountStats = stats as AccountStats;
  const individualStats = stats as IndividualStats;
  const isFund = collective.type === CollectiveType.FUND;
  // Fund donors expect to see what they gave, so Funds show contributions before fees and count fees as disbursed
  const totalRaised = isFund ? accountStats.totalAmountRaised : accountStats.totalNetAmountRaised;
  const isIndividual = !collective.isHost && isIndividualAccount(collective);
  const borderTop = ['1px solid #dcdee0', 'none', horizontal ? null : '1px solid #dcdee0'];

  return (
    <StyledCard
      display="flex"
      flex={[null, null, '1 1 300px']}
      width="100%"
      flexDirection={['column', 'row', horizontal ? null : 'column']}
      mb={2}
    >
      {!isIndividual ? (
        <React.Fragment>
          <StatContainer data-cy="budgetSection-today-balance" $isMain>
            <StatTitle>
              <Container
                display="inline-block"
                fontSize="11px"
                mr="5px"
                fontWeight="500"
                width="12px"
                textAlign="center"
              >
                {getCurrencySymbol(collective.currency!)}
              </Container>
              {!([CollectiveType.PROJECT, CollectiveType.EVENT] as string[]).includes(collective.type) ? (
                <DefinedTerm
                  term={Terms.BALANCE}
                  textTransform="uppercase"
                  color="black.700"
                  extraTooltipContent={
                    accountStats.consolidatedBalance && (
                      <Fragment>
                        <Box mt={2}>
                          <FormattedMessage
                            id="budgetSection-balance-consolidated"
                            defaultMessage="Total consolidated including Projects and Events: {amount}"
                            values={{
                              amount: formatCurrency(
                                accountStats.consolidatedBalance.valueInCents || 0,
                                collective.currency,
                                {
                                  locale,
                                },
                              ),
                            }}
                          />
                        </Box>
                      </Fragment>
                    )
                  }
                />
              ) : (
                <Span textTransform="uppercase" color="black.700">
                  <FormattedMessage id="CollectivePage.SectionBudget.Balance" defaultMessage="Today’s balance" />
                </Span>
              )}
            </StatTitle>
            <StatAmount amount={accountStats.balance.valueInCents} currency={collective.currency} />
          </StatContainer>
          <StatContainer borderTop={borderTop}>
            <StatTitle>
              <ShowChart size="12px" />
              {collective.isHost ? (
                <DefinedTerm term={Terms.TOTAL_INCOME} textTransform="uppercase" color="black.700" />
              ) : isFund ? (
                <DefinedTerm term={Terms.FUND_TOTAL_RAISED} textTransform="uppercase" color="black.700" />
              ) : (
                <DefinedTerm
                  term={Terms.TOTAL_RAISED}
                  textTransform="uppercase"
                  color="black.700"
                  extraTooltipContent={
                    <Box mt={2}>
                      <FormattedMessage
                        id="budgetSection-raised-total"
                        defaultMessage="Total contributed before fees: {amount}"
                        values={{
                          amount: formatCurrency(
                            accountStats.totalAmountRaised.valueInCents || 0,
                            accountStats.totalAmountRaised.currency ?? undefined,
                            {
                              locale,
                            },
                          ),
                        }}
                      />
                    </Box>
                  }
                />
              )}
            </StatTitle>
            <StatAmount amount={totalRaised.valueInCents} currency={totalRaised.currency} />
          </StatContainer>
          <StatContainer borderTop={borderTop}>
            <StatTitle>
              <Expand size="12px" />
              {isFund ? (
                <DefinedTerm term={Terms.FUND_TOTAL_DISBURSED} textTransform="uppercase" color="black.700" />
              ) : (
                <FormattedMessage id="budgetSection-disbursed" defaultMessage="Total disbursed" />
              )}
            </StatTitle>
            <StatAmount
              amount={totalRaised.valueInCents! - accountStats.balance.valueInCents!}
              currency={collective.currency}
            />
          </StatContainer>
          {!isFund &&
            accountStats.totalAmountReceived &&
            accountStats.yearlyBudget &&
            accountStats.activeRecurringContributions && (
              <StatContainer data-cy="budgetSection-estimated-budget" borderTop={borderTop}>
                <StatTitle>
                  <Calendar size="12px" />
                  <DefinedTerm
                    term={Terms.ESTIMATED_BUDGET}
                    textTransform="uppercase"
                    color="black.700"
                    extraTooltipContent={
                      <Fragment>
                        <Box mt={2}>
                          <FormattedMessage
                            id="CollectivePage.SectionBudget.MonthlyRecurringAmount"
                            defaultMessage="Monthly recurring: {amount}"
                            values={{
                              amount: formatCurrency(
                                (accountStats.activeRecurringContributions?.monthly || 0) +
                                  (accountStats.activeRecurringContributions?.yearly || 0) / 12,
                                collective.currency,
                                { locale },
                              ),
                            }}
                          />
                        </Box>
                        <Box mt={2}>
                          <FormattedMessage
                            id="CollectivePage.SectionBudget.TotalAmountReceived"
                            defaultMessage="Total received in the last 12 months: {amount}"
                            values={{
                              amount: formatCurrency(
                                accountStats.totalAmountReceived.valueInCents || 0,
                                collective.currency,
                                {
                                  locale,
                                },
                              ),
                            }}
                          />
                        </Box>
                      </Fragment>
                    }
                  />
                </StatTitle>
                <StatAmount amount={accountStats.yearlyBudget.valueInCents} currency={collective.currency} />
              </StatContainer>
            )}
        </React.Fragment>
      ) : (
        <React.Fragment>
          <StatContainer data-cy="budgetSection-total-contributed">
            <StatTitle>
              ↑&nbsp;
              <FormattedMessage defaultMessage="Total contributed" id="RogA5E" />
            </StatTitle>
            <StatAmount
              amount={Math.abs(individualStats.totalAmountSpent.valueInCents!)}
              currency={individualStats.totalAmountSpent.currency}
            />
          </StatContainer>
          <StatContainer data-cy="budgetSection-total-paid-expenses" borderTop={borderTop}>
            <StatTitle>
              ↓&nbsp;
              <FormattedMessage defaultMessage="Total received with expenses" id="Nqhan+" />
            </StatTitle>
            <StatAmount
              amount={individualStats.totalPaidExpenses.valueInCents}
              currency={individualStats.totalPaidExpenses.currency}
            />
          </StatContainer>
        </React.Fragment>
      )}
    </StyledCard>
  );
};

export default React.memo(BudgetStats);
