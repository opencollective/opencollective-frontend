// @deprecated: Use `useGetExpenseActions` instead

import React from 'react';
import { Paypal as PaypalIcon } from '@styled-icons/fa-brands/Paypal';
import { University as OtherIcon } from '@styled-icons/fa-solid/University';
import { get, includes, isNil } from 'lodash-es';
import { FormattedMessage } from 'react-intl';

import { PayoutMethodType } from '../../lib/constants/payout-method';
import { getAmountInCents } from '../../lib/currency-utils';
import type { Amount } from '../../lib/graphql/types/v2/graphql';
import useKeyboardKey, { P } from '../../lib/hooks/useKeyboardKey';
import expenseTypes from '@/lib/constants/expenseTypes';

import TransferwiseIcon from '../icons/TransferwiseIcon';
import StyledTooltip from '../StyledTooltip';
import { Span } from '../Text';
import type { ButtonProps } from '../ui/Button';
import { Button } from '../ui/Button';

import PayExpenseModal from './PayExpenseModal';
import SecurityChecksModal, { expenseRequiresSecurityConfirmation } from './SecurityChecksModal';

type DisabledMessageExpense = {
  type?: string | null;
  amountInAccountCurrency?: Amount | number | null;
  requiredLegalDocuments?: ReadonlyArray<string | null> | null;
  payee: { id?: string; host?: { id: string } | null };
};

export const getDisabledMessage = (
  expense: DisabledMessageExpense,
  collective: object | null | undefined,
  host: { id: string } | null | undefined,
  payoutMethod: { type?: string | null } | null | undefined,
) => {
  // Collective / Balance can be v1 or v2 there ...
  // `getAmountInCents` returns null for a missing amount, as it does for undefined
  const expenseAmountInAccountCurrency = getAmountInCents(expense.amountInAccountCurrency ?? null);
  const balance = get(
    collective,
    'stats.balanceWithBlockedFunds.valueInCents',
    get(collective, 'stats.balanceWithBlockedFunds', 0),
  );
  if (!host) {
    return (
      <FormattedMessage id="expense.pay.error.noHost" defaultMessage="Expenses cannot be paid without a Fiscal Host" />
    );
  } else if (isNil(expenseAmountInAccountCurrency)) {
    // Fail closed: without the amount the balance can't be verified, so it is reported as insufficient
    return <FormattedMessage id="expense.pay.error.insufficientBalance" defaultMessage="Insufficient balance" />;
  } else if (
    !([expenseTypes.SETTLEMENT, expenseTypes.PLATFORM_BILLING] as Array<string | null | undefined>).includes(
      expense.type,
    ) &&
    balance < expenseAmountInAccountCurrency
  ) {
    return <FormattedMessage id="expense.pay.error.insufficientBalance" defaultMessage="Insufficient balance" />;
  } else if (includes(expense.requiredLegalDocuments, 'US_TAX_FORM')) {
    return (
      <FormattedMessage
        id="TaxForm.DisabledPayment"
        defaultMessage="Unable to pay because tax form has not been submitted."
      />
    );
  } else if (!payoutMethod) {
    return null;
  } else if (payoutMethod.type === PayoutMethodType.BANK_ACCOUNT) {
    return null;
  } else if (payoutMethod.type === PayoutMethodType.ACCOUNT_BALANCE) {
    if (!expense.payee.host) {
      return (
        <FormattedMessage
          id="expense.pay.error.payee.noHost"
          defaultMessage="Unable to pay because payee Collective does not have a Fiscal Host."
        />
      );
    }
    if (expense.payee.host.id !== host.id) {
      return (
        <FormattedMessage
          id="expense.pay.error.payee.sameHost"
          defaultMessage="Payer and payee must have the same Fiscal Host to pay this way."
        />
      );
    }
  }
};

const PayoutMethodTypeIcon = ({
  type,
  host,
  ...props
}: { type?: string | null; host?: { transferwise?: unknown } | null } & Omit<
  React.ComponentProps<typeof PaypalIcon>,
  'type'
>) => {
  if (type === PayoutMethodType.PAYPAL) {
    return <PaypalIcon {...props} />;
  } else if (type === PayoutMethodType.BANK_ACCOUNT && host?.transferwise) {
    return <TransferwiseIcon {...props} />;
  } else {
    return <OtherIcon {...props} />;
  }
};

type PayExpenseModalProps = React.ComponentProps<typeof PayExpenseModal>;

type PayExpenseButtonProps = Omit<ButtonProps, 'onSubmit'> & {
  expense: PayExpenseModalProps['expense'] &
    DisabledMessageExpense &
    React.ComponentProps<typeof SecurityChecksModal>['expense'];
  collective: PayExpenseModalProps['collective'];
  host: PayExpenseModalProps['host'] & { id: string };
  onSubmit: (action: string, paymentParams: Record<string, unknown>) => Promise<boolean | undefined | void>;
  error?: PayExpenseModalProps['error'];
  canPayWithAutomaticPayment?: boolean;
  enableKeyboardShortcuts?: boolean;
};

const PayExpenseButton = ({
  expense,
  collective,
  host,
  disabled,
  onSubmit,
  error,
  canPayWithAutomaticPayment,
  ...props
}: PayExpenseButtonProps) => {
  const [hasModal, showModal] = React.useState(false);
  const [hasSecurityModal, showSecurityModal] = React.useState(false);
  const disabledMessage = getDisabledMessage(expense, collective, host, expense.payoutMethod);
  const isDisabled = Boolean(disabled || disabledMessage);
  const requiresSecurityCheck = expenseRequiresSecurityConfirmation(expense);

  const handleClick = () => (requiresSecurityCheck ? showSecurityModal(true) : showModal(true));

  useKeyboardKey({
    keyMatch: P,
    callback: e => {
      if (props.enableKeyboardShortcuts) {
        e.preventDefault();
        handleClick();
      }
    },
  });

  const button = (
    <Button variant="outlineSuccess" data-cy="pay-button" {...props} disabled={isDisabled} onClick={handleClick}>
      <PayoutMethodTypeIcon type={expense.payoutMethod?.type} host={host} size={12} />
      <Span ml="6px">
        <FormattedMessage id="actions.goToPay" defaultMessage="Go to Pay" />
      </Span>
    </Button>
  );

  if (disabledMessage) {
    return <StyledTooltip content={disabledMessage}>{button}</StyledTooltip>;
  } else if (hasModal) {
    return (
      <React.Fragment>
        {button}
        <PayExpenseModal
          expense={expense}
          collective={collective}
          host={host}
          onClose={() => showModal(false)}
          error={error}
          canPayWithAutomaticPayment={canPayWithAutomaticPayment}
          onSubmit={async (values: { action: string } & Record<string, unknown>) => {
            const { action, ...data } = values;
            const success = await onSubmit(action, data);
            if (success) {
              showModal(false);
            }
          }}
        />
      </React.Fragment>
    );
  } else if (hasSecurityModal) {
    return (
      <React.Fragment>
        {button}
        <SecurityChecksModal
          expense={expense}
          onConfirm={() => {
            showModal(true);
            showSecurityModal(false);
          }}
          onClose={() => showSecurityModal(false)}
        />
      </React.Fragment>
    );
  } else {
    return button;
  }
};

export default PayExpenseButton;
