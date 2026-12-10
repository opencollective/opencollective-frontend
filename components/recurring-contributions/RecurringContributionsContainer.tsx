import React, { useEffect } from 'react';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import { ORDER_STATUS } from '../../lib/constants/order-status';
import { ContributionFrequency } from '../../lib/graphql/types/v2/graphql';
import type LoggedInUserType from '../../lib/LoggedInUser';

import Container from '../Container';
import { Box, Flex, Grid } from '../Grid';
import Image from '../Image';
import LoadingPlaceholder from '../LoadingPlaceholder';
import { fadeIn } from '../StyledKeyframes';
import { StyledSelectFilter } from '../StyledSelectFilter';
import { P } from '../Text';
import { withUser } from '../UserProvider';

import RecurringContributionsCard from './RecurringContributionsCard';
import type { ListedRecurringContribution } from './types';

const FILTERS = {
  ACTIVE: 'ACTIVE',
  MONTHLY: 'MONTHLY',
  YEARLY: 'YEARLY',
  CANCELLED: 'CANCELLED',
} as const;

const I18nFilters = defineMessages({
  [FILTERS.ACTIVE]: {
    id: 'Subscriptions.Active',
    defaultMessage: 'Active',
  },
  [FILTERS.MONTHLY]: {
    id: 'Frequency.Monthly',
    defaultMessage: 'Monthly',
  },
  [FILTERS.YEARLY]: {
    id: 'Frequency.Yearly',
    defaultMessage: 'Yearly',
  },
  [FILTERS.CANCELLED]: {
    id: 'Subscriptions.Cancelled',
    defaultMessage: 'Canceled',
  },
});

const CollectiveCardContainer = styled.div`
  animation: ${fadeIn} 0.2s;
`;

type Filter = keyof typeof FILTERS;

type Contribution = ListedRecurringContribution & {
  toAccount: React.ComponentProps<typeof RecurringContributionsCard>['collective'];
};

const filterContributions = (contributions: Contribution[], filterName: Filter) => {
  const isActive = ({ status }: Contribution) =>
    status === ORDER_STATUS.ACTIVE ||
    status === ORDER_STATUS.ERROR ||
    status === ORDER_STATUS.PROCESSING ||
    status === ORDER_STATUS.NEW;
  const isInactive = ({ status }: Contribution) =>
    status === ORDER_STATUS.CANCELLED || status === ORDER_STATUS.REJECTED;
  switch (filterName) {
    case FILTERS.ACTIVE:
      return contributions.filter(isActive);
    case FILTERS.MONTHLY:
      return contributions.filter(contrib => isActive(contrib) && contrib.frequency === ContributionFrequency.MONTHLY);
    case FILTERS.YEARLY:
      return contributions.filter(contrib => isActive(contrib) && contrib.frequency === ContributionFrequency.YEARLY);
    case FILTERS.CANCELLED:
      return contributions.filter(isInactive);
    default:
      return [];
  }
};

const RecurringContributionsContainer = ({
  recurringContributions,
  account,
  LoggedInUser,
  isLoading,
  displayFilters,
  filter: outsideFilter,
  ...props
}: {
  recurringContributions?: { nodes?: Contribution[] } | null;
  account: React.ComponentProps<typeof RecurringContributionsCard>['account'];
  LoggedInUser?: LoggedInUserType | null;
  isLoading?: boolean;
  displayFilters?: boolean;
  filter?: Filter;
}) => {
  const isAdminOrRoot = Boolean(LoggedInUser?.isAdminOfCollective(account) || LoggedInUser?.isRoot);
  const intl = useIntl();
  const [editingContributionId, setEditingContributionId] = React.useState<string | null>();
  const [filter, setFilter] = React.useState<Filter>(outsideFilter ?? FILTERS.ACTIVE);
  const displayedRecurringContributions = React.useMemo(() => {
    const filteredContributions = filterContributions(recurringContributions?.nodes || [], filter);
    return isAdminOrRoot
      ? filteredContributions
      : filteredContributions.filter(contrib => contrib.status !== ORDER_STATUS.ERROR);
  }, [recurringContributions, filter, isAdminOrRoot]);

  useEffect(() => {
    if (outsideFilter) {
      setFilter(outsideFilter);
    }
  }, [outsideFilter]);

  // Reset edit when changing filters and contribution is not in the list anymore
  React.useEffect(() => {
    if (!displayedRecurringContributions.some(c => c.id === editingContributionId)) {
      setEditingContributionId(null);
    }
  }, [displayedRecurringContributions]);

  const filterOptions = React.useMemo(
    () => [
      { value: FILTERS.ACTIVE, label: intl.formatMessage(I18nFilters[FILTERS.ACTIVE]) },
      { value: FILTERS.MONTHLY, label: intl.formatMessage(I18nFilters[FILTERS.MONTHLY]) },
      { value: FILTERS.YEARLY, label: intl.formatMessage(I18nFilters[FILTERS.YEARLY]) },
      { value: FILTERS.CANCELLED, label: intl.formatMessage(I18nFilters[FILTERS.CANCELLED]) },
    ],
    [intl],
  );

  if (isLoading) {
    return <LoadingPlaceholder height="400px" mt={3} />;
  }

  return (
    <Container {...props}>
      {displayFilters && (
        <Box mb={3}>
          <StyledSelectFilter
            inputId="recurring-contribution-interval"
            // A selected option cannot be cleared
            onChange={option => setFilter(option!.value)}
            value={{ value: filter, label: intl.formatMessage(I18nFilters[filter]) }}
            options={filterOptions}
            maxWidth="180px"
            disabled={isLoading}
            data-cy="recurring-contributions-interval"
          />
        </Box>
      )}
      {displayedRecurringContributions.length ? (
        <Grid gridGap={24} gridTemplateColumns="repeat(auto-fill, minmax(275px, 1fr))" my={2}>
          {displayedRecurringContributions.map(contribution => (
            <CollectiveCardContainer key={contribution.id}>
              <RecurringContributionsCard
                collective={contribution.toAccount}
                status={contribution.status!}
                contribution={contribution}
                position="relative"
                account={account}
                isAdmin={isAdminOrRoot}
                isEditing={contribution.id === editingContributionId}
                canEdit={isAdminOrRoot && !editingContributionId}
                onEdit={() => setEditingContributionId(contribution.id)}
                onCloseEdit={() => setEditingContributionId(null)}
                showPaymentMethod={isAdminOrRoot}
                data-cy="recurring-contribution-card"
              />
            </CollectiveCardContainer>
          ))}
        </Grid>
      ) : (
        <Flex flexDirection="column" alignItems="center" py={4}>
          <Image
            src="/static/images/collective-page/EmptyCollectivesSectionImage.svg"
            alt=""
            width={309}
            height={200}
          />
          <P color="black.600" fontSize="16px" mt={5}>
            <FormattedMessage
              id="RecurringContributions.none"
              defaultMessage="No recurring contributions to see here! 👀"
            />
          </P>
        </Flex>
      )}
    </Container>
  );
};

export default withUser(RecurringContributionsContainer);
