import React from 'react';
import { useIntl } from 'react-intl';

import { ORDER_STATUS } from '../../lib/constants/order-status';
import { i18nOrderStatus } from '../../lib/i18n/order';

import StyledTag from '../StyledTag';

const getTagType = (status: string) => {
  if (
    [
      ORDER_STATUS.ERROR,
      ORDER_STATUS.EXPIRED,
      ORDER_STATUS.CANCELLED,
      ORDER_STATUS.REJECTED,
      ORDER_STATUS.DISPUTED,
      ORDER_STATUS.IN_REVIEW,
    ].includes(status)
  ) {
    return 'error';
  } else if ([ORDER_STATUS.ACTIVE, ORDER_STATUS.PAID].includes(status)) {
    return 'success';
  } else if (status === ORDER_STATUS.PAUSED) {
    return 'warning';
  } else {
    return 'info';
  }
};

type OrderStatusTagProps = Omit<React.ComponentProps<typeof StyledTag>, 'type'> & {
  status?: string | null;
};

const OrderStatusTag = ({ status, ...props }: OrderStatusTagProps) => {
  const intl = useIntl();
  return (
    <StyledTag
      type={getTagType(status!)} // A missing status gets the default type
      fontWeight="600"
      letterSpacing="0.8px"
      textTransform="uppercase"
      data-cy="order-status-msg"
      fontSize="10px"
      {...props}
    >
      {i18nOrderStatus(intl, status)}
    </StyledTag>
  );
};

export default OrderStatusTag;
