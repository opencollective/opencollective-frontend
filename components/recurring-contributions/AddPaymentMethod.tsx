import React from 'react';
import type { Stripe, StripeElements } from '@stripe/stripe-js';
import dayjs from 'dayjs';
import { FormattedMessage } from 'react-intl';

import { PAYMENT_METHOD_SERVICE, PAYMENT_METHOD_TYPE } from '../../lib/constants/payment-methods';
import { getIntervalFromContributionFrequency } from '../../lib/date-utils';
import { PaymentMethodLegacyType } from '../../lib/graphql/types/v2/graphql';

import CreditCard from '../../components/icons/CreditCard';

import { Flex } from '../Grid';
import NewCreditCardForm from '../NewCreditCardForm';
import PayWithPaypalButton from '../PayWithPaypalButton';
import StyledButton from '../StyledButton';
import { useToast } from '../ui/useToast';

import type { RecurringContributionOrder } from './types';

/** Return the next charge date, or `undefined` if subscription is past due */
export const getSubscriptionStartDate = (order: { nextChargeDate?: string | null }) => {
  if (order.nextChargeDate && dayjs(order.nextChargeDate).isAfter(dayjs())) {
    return order.nextChargeDate;
  }
};

const STRIPE = 'stripe';

type AddPaymentMethodProps = {
  onStripeReady: (data: { stripe: Stripe; stripeElements: StripeElements }) => void;
  onPaypalSuccess: (paymentMethod: { service: string; type: string; paypalInfo: { subscriptionId?: string } }) => void;
  setNewPaymentMethodInfo: (info: unknown) => void;
  order: RecurringContributionOrder;
  isSubmitting?: boolean;
};

const AddPaymentMethod = ({
  onStripeReady,
  onPaypalSuccess,
  setNewPaymentMethodInfo,
  order,
  isSubmitting,
}: AddPaymentMethodProps) => {
  const host = order.toAccount.host;
  const hasStripe = host.supportedPaymentMethods.includes(PaymentMethodLegacyType.CREDIT_CARD);
  const hasPaypal = host.supportedPaymentMethods.includes(PaymentMethodLegacyType.PAYPAL);
  const defaultProvider = hasStripe && !hasPaypal ? STRIPE : null;
  const [selectedProvider, setSelectedProvider] = React.useState(defaultProvider);
  const { toast } = useToast();

  if (!selectedProvider) {
    return (
      <Flex flexDirection="column">
        {hasStripe && (
          <StyledButton
            buttonSize="small"
            data-cy="add-pm-select-provider-credit-card-btn"
            onClick={() => setSelectedProvider(STRIPE)}
            mb={2}
          >
            <CreditCard size={24} />
            &nbsp;
            <FormattedMessage id="CreditCard" defaultMessage="Credit Card" />
          </StyledButton>
        )}
        <PayWithPaypalButton
          order={order}
          totalAmount={order.totalAmount.valueInCents}
          currency={order.totalAmount.currency}
          interval={getIntervalFromContributionFrequency(order.frequency)}
          host={host}
          collective={order.toAccount}
          tier={order.tier}
          style={{ height: 45, size: 'small' }}
          subscriptionStartDate={getSubscriptionStartDate(order)}
          isSubmitting={isSubmitting}
          onError={(e: { message: string }) => toast({ variant: 'error', title: e.message })}
          onSuccess={({ subscriptionId }: { subscriptionId?: string }) => {
            onPaypalSuccess({
              service: PAYMENT_METHOD_SERVICE.PAYPAL,
              type: PAYMENT_METHOD_TYPE.SUBSCRIPTION,
              paypalInfo: { subscriptionId },
            });
          }}
        />
      </Flex>
    );
  } else if (selectedProvider === STRIPE) {
    return (
      <NewCreditCardForm
        name="newCreditCardInfo"
        profileType={'USER'}
        onChange={setNewPaymentMethodInfo}
        onReady={onStripeReady}
        hasSaveCheckBox={false}
        isCompact
      />
    );
  }
};

export default AddPaymentMethod;
