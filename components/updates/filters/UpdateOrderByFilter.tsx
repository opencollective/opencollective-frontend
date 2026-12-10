import React from 'react';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import Container from '../../Container';
import { StyledSelectFilter } from '../../StyledSelectFilter';

const FilterLabel = styled.label`
  font-weight: 500;
  font-size: 12px;
  line-height: 16px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #4e5052;
  margin-bottom: 10px;
`;

const labels = defineMessages({
  'most-recent': {
    id: 'Collectives.MostRecent',
    defaultMessage: 'Most recent',
  },
  oldest: {
    id: 'Collectives.Oldest',
    defaultMessage: 'Oldest',
  },
});

type UpdateOrderByFilterProps = {
  value?: string;
  onChange: (value: string) => void;
};

const UpdateOrderByFilter = ({ value, onChange, ...props }: UpdateOrderByFilterProps) => {
  const intl = useIntl();
  const getOption = (value: keyof typeof labels) => ({ label: intl.formatMessage(labels[value]), value });
  const options = [getOption('most-recent'), getOption('oldest')];

  return (
    <Container>
      <FilterLabel htmlFor="update-filter-sort-by">
        <FormattedMessage id="Update.SortBy" defaultMessage="Sort By" />
      </FilterLabel>
      <StyledSelectFilter
        inputId="update-filter-sort-by"
        value={labels[value as keyof typeof labels] ? getOption(value as keyof typeof labels) : options[0]}
        onChange={option => onChange(option!.value)}
        options={options}
        {...props}
      />
    </Container>
  );
};

export default React.memo(UpdateOrderByFilter);
