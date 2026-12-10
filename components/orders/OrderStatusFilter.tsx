import React from 'react';
import { useIntl } from 'react-intl';

import { ORDER_STATUS } from '../../lib/constants/order-status';
import { i18nOrderStatus } from '../../lib/i18n/order';
import { sortSelectOptions } from '../../lib/utils';

import { StyledSelectFilter } from '../StyledSelectFilter';

type OrderStatusFilterProps = {
  onChange: (value: string) => void;
  value?: string;
  inputId?: string;
};

const OrderStatusFilter = ({ onChange, value, ...props }: OrderStatusFilterProps) => {
  const intl = useIntl();
  const getOption = (value: string) => ({ label: i18nOrderStatus(intl, value), value });
  const options = [getOption('ALL'), ...Object.values(ORDER_STATUS).map(getOption)];

  return (
    <StyledSelectFilter
      inputId="order-status-filter"
      isSearchable={false}
      // A selected option cannot be cleared
      onChange={option => onChange(option!.value)}
      value={getOption(value || 'ALL')}
      options={options.sort(sortSelectOptions)}
      {...props}
    />
  );
};

export default OrderStatusFilter;
