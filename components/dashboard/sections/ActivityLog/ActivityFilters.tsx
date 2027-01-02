import React from 'react';
import type { ParsedUrlQueryInput } from 'querystring';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import { encodeDateInterval } from '../../../../lib/date-utils';
import type { AccountActivityLogQuery } from '../../../../lib/graphql/types/v2/graphql';

import Container from '../../../Container';
import PeriodFilter from '../../../filters/PeriodFilter';
import { Box, Flex } from '../../../Grid';

import ActivityAccountFilter from './ActivityAccountFilter';
import ActivityTypeFilter from './ActivityTypeFilter';

const FilterContainer = styled(Box)`
  margin-bottom: 24px;
`;

const FilterLabel = styled.label`
  font-weight: 600;
  font-size: 9px;
  line-height: 14px;
  letter-spacing: 0.6px;
  text-transform: uppercase;
  color: ${props => props.theme.colors.black[500]};
`;

type ActivityFiltersProps = {
  filters: Record<string, string>;
  onChange: (queryParams: ParsedUrlQueryInput) => void;
  account: AccountActivityLogQuery['account'] | undefined;
};

const ActivityFilters = ({ filters, onChange, account }: ActivityFiltersProps) => {
  const getFilterProps = <T,>(name: string, valueModifier?: (value: T) => string) => {
    return {
      inputId: `activity-filter-${name}`,
      value: filters?.[name],
      onChange: (value: T) => {
        // Filters without a modifier emit strings
        const preparedValue = valueModifier ? valueModifier(value) : (value as string);
        onChange({ ...filters, [name]: value === 'ALL' ? null : preparedValue });
      },
    };
  };

  return (
    <Container>
      <Flex flexWrap="wrap">
        <FilterContainer width={[1, 1 / 3, 1 / 3]}>
          <FilterLabel htmlFor="activity-filter-period">
            <FormattedMessage id="Period" defaultMessage="Period" />
          </FilterLabel>
          <PeriodFilter
            {...getFilterProps('period', encodeDateInterval)}
            // The filter also accepts the encoded string kept in the URL
            value={filters?.period as React.ComponentProps<typeof PeriodFilter>['value']}
          />
        </FilterContainer>
        <FilterContainer width={[1, 1 / 3, 1 / 3]} pl={[0, '19px']}>
          <FilterLabel htmlFor="activity-filter-type">
            <FormattedMessage defaultMessage="Activity" id="ZmlNQ3" />
          </FilterLabel>
          <ActivityTypeFilter account={account} {...getFilterProps<string | undefined>('type')} />
        </FilterContainer>
        {(account?.isHost ||
          (account && 'childrenAccounts' in account && Number(account.childrenAccounts?.totalCount) > 0)) && (
          <FilterContainer width={[1, 1 / 3, 1 / 3]} pl={[0, '19px']}>
            <FilterLabel htmlFor="activity-filter-account">
              <FormattedMessage defaultMessage="Account" id="TwyMau" />
            </FilterLabel>
            <ActivityAccountFilter account={account} {...getFilterProps<string | undefined>('account')} />
          </FilterContainer>
        )}
      </Flex>
    </Container>
  );
};

export default React.memo(ActivityFilters);
