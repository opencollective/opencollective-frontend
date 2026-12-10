import React from 'react';
import type { IntlShape, MessageDescriptor } from 'react-intl';
import { defineMessages, useIntl } from 'react-intl';

import { ORDER_STATUS } from '../lib/constants/order-status';
import { i18nOrderStatus } from '../lib/i18n/order';

import I18nFormatters from './I18nFormatters';
import StyledTag from './StyledTag';
import StyledTooltip from './StyledTooltip';

type TransactionStatusTagTransaction = {
  isRefund?: boolean | null;
  isOrderRejected?: boolean | null;
  isRefunded?: boolean | null;
  order?: { status?: string | null } | null;
};

const isPendingStatus = (status?: string | null): status is string =>
  ([ORDER_STATUS.PENDING] as Array<string | null | undefined>).includes(status);

const getTransactionStatusMsgType = (transaction: TransactionStatusTagTransaction) => {
  if (transaction.isRefund) {
    return 'success';
  }
  if (transaction.isOrderRejected && transaction.isRefunded) {
    return 'error';
  }
  if (transaction.isRefunded) {
    return 'grey';
  }
  if (transaction.order?.status === ORDER_STATUS.PENDING) {
    return 'warning';
  }

  return 'success';
};

const msg = defineMessages({
  completed: {
    id: 'Order.Status.Completed',
    defaultMessage: 'Completed',
  },
  refunded: {
    id: 'Order.Status.Refunded',
    defaultMessage: 'Refunded',
  },
  rejected: {
    id: 'expense.rejected',
    defaultMessage: 'Rejected',
  },
});

const formatStatus = (intl: IntlShape, transaction: TransactionStatusTagTransaction) => {
  if (transaction.isRefund) {
    return intl.formatMessage(msg.completed);
  } else if (transaction.isOrderRejected && transaction.isRefunded) {
    return intl.formatMessage(msg.rejected);
  } else if (transaction.isRefunded) {
    return intl.formatMessage(msg.refunded);
  } else if (isPendingStatus(transaction.order?.status)) {
    return i18nOrderStatus(intl, transaction.order.status);
  } else {
    return intl.formatMessage(msg.completed);
  }
};

const tooltipMessages: Record<string, MessageDescriptor> = defineMessages({
  [ORDER_STATUS.PENDING]: {
    id: 'Order.Status.Pending',
    defaultMessage: 'Please follow the payment instructions in the confirmation email to complete your transaction.',
  },
});

const TransactionStatusTag = ({
  transaction,
  ...props
}: { transaction: TransactionStatusTagTransaction } & Omit<React.ComponentProps<typeof StyledTag>, 'type'>) => {
  const intl = useIntl();

  const tag = (
    <StyledTag
      type={getTransactionStatusMsgType(transaction)}
      fontWeight="600"
      letterSpacing="0.8px"
      textTransform="uppercase"
      data-cy="expense-status-msg"
      {...props}
    >
      {formatStatus(intl, transaction)}
    </StyledTag>
  );

  const orderStatus = transaction.order?.status;
  if (isPendingStatus(orderStatus)) {
    return (
      <StyledTooltip content={() => intl.formatMessage(tooltipMessages[orderStatus], I18nFormatters)}>
        {tag}
      </StyledTooltip>
    );
  }
  return tag;
};

export default TransactionStatusTag;
