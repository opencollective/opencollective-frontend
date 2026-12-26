import React from 'react';
import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import type { StripePaymentElementChangeEvent } from '@stripe/stripe-js';
import { HelpCircle } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

import { PAYMENT_METHOD_SERVICE, PAYMENT_METHOD_TYPE } from '../../lib/constants/payment-methods';

import { Flex } from '../Grid';
import { getI18nLink } from '../I18nFormatters';
import StyledCheckbox from '../StyledCheckbox';
import StyledTooltip from '../StyledTooltip';
import { Span } from '../Text';

import type { ContributionFlowStepPayment } from './types';
import { STRIPE_PAYMENT_ELEMENT_KEY } from './utils';

type StepPaymentState = { stepPayment: ContributionFlowStepPayment | null };

type PayWithStripeFormProps = {
  defaultIsSaved?: boolean;
  hasSaveCheckBox?: boolean;
  bilingDetails?: { name?: string; email?: string };
  stripePaymentIntentId?: string;
  paymentIntentClientSecret: string | null;
  /** Gets either the new payment step, or an updater based on the current one */
  onChange: {
    (data: { stepPayment: ContributionFlowStepPayment }): void;
    (update: (state: StepPaymentState) => StepPaymentState): void;
  };
};

const STRIPE_REUSABLE_PAYMENT_METHODS_TYPES = [
  PAYMENT_METHOD_TYPE.US_BANK_ACCOUNT,
  PAYMENT_METHOD_TYPE.SEPA_DEBIT,
  PAYMENT_METHOD_TYPE.BACS_DEBIT,
  PAYMENT_METHOD_TYPE.BANCONTACT,
  'card', // PAYMENT_METHOD_TYPE.CREDITCARD,
];

function isReusableStripePaymentMethodType(type: string) {
  return STRIPE_REUSABLE_PAYMENT_METHODS_TYPES.map(pmType => pmType.toLowerCase()).includes(type);
}

export function PayWithStripeForm({
  defaultIsSaved,
  hasSaveCheckBox,
  bilingDetails,
  stripePaymentIntentId,
  paymentIntentClientSecret,
  onChange,
}: PayWithStripeFormProps) {
  const elements = useElements();
  const stripe = useStripe();
  const [selectedPaymentMethodType, setSelectedPaymentMethodType] = React.useState('card');
  const [isSavePaymentMethod, setIsSavePaymentMethod] = React.useState(defaultIsSaved);

  const onElementChange = React.useCallback(
    (event: StripePaymentElementChangeEvent) => {
      setSelectedPaymentMethodType(event.value.type);
      onChange({
        stepPayment: {
          key: STRIPE_PAYMENT_ELEMENT_KEY,
          paymentMethod: {
            stripePaymentIntentId,
            service: PAYMENT_METHOD_SERVICE.STRIPE,
            type: PAYMENT_METHOD_TYPE.PAYMENT_INTENT,
            isSavedForLater: isReusableStripePaymentMethodType(event.value.type) && isSavePaymentMethod,
          },
          isCompleted: event.complete,
          stripeData: {
            stripe,
            elements,
            paymentIntentClientSecret,
          },
        },
      });
    },
    [onChange],
  );

  const onSavePaymentMethodToggle = React.useCallback(
    ({ checked }: { checked: boolean }) => {
      setIsSavePaymentMethod(checked);
      onChange(({ stepPayment }) => ({
        stepPayment: {
          ...stepPayment,
          paymentMethod: {
            // The checkbox is only used once the payment element has set the payment step
            ...stepPayment!.paymentMethod,
            isSavedForLater: isReusableStripePaymentMethodType(selectedPaymentMethodType) && checked,
          },
        },
      }));
    },
    [selectedPaymentMethodType],
  );

  return (
    <React.Fragment>
      <PaymentElement
        options={{
          layout: 'tabs',
          paymentMethodOrder: ['card', 'apple_pay', 'google_pay'],
          defaultValues: {
            billingDetails: {
              name: bilingDetails?.name,
              email: bilingDetails?.email,
            },
          },
          terms: {
            bancontact: 'auto',
            card: 'auto',
            ideal: 'auto',
            sepaDebit: 'auto',
            sofort: 'auto',
            auBecsDebit: 'auto',
            usBankAccount: 'auto',
            applePay: 'auto',
            cashapp: 'auto',
            googlePay: 'auto',
            paypal: 'auto',
          },
        }}
        onChange={onElementChange}
      />

      {hasSaveCheckBox && isReusableStripePaymentMethodType(selectedPaymentMethodType) && (
        <Flex mt={3} alignItems="center" color="black.700">
          <StyledCheckbox
            checked={isSavePaymentMethod}
            name="save"
            onChange={onSavePaymentMethodToggle}
            label={<FormattedMessage id="paymentMethod.save" defaultMessage="Remember this payment method" />}
          />
          &nbsp;&nbsp;
          <StyledTooltip
            content={() => (
              <Span fontWeight="normal">
                <FormattedMessage
                  id="ContributeFAQ.Safe"
                  defaultMessage="Open Collective doesn't store sensitive payment data (e.g. Credit Card numbers), instead relying on our payment processor, Stripe, a secure solution that is widely adopted. If our systems are compromised, your payment information is not at risk, because we simply don't store it. <LearnMoreLink>Learn more</LearnMoreLink>."
                  values={{
                    LearnMoreLink: getI18nLink({
                      openInNewTab: true,
                      href: 'https://documentation.opencollective.com/advanced/security-for-accounts',
                    }),
                  }}
                />
              </Span>
            )}
          >
            <HelpCircle size="1.1em" />
          </StyledTooltip>
        </Flex>
      )}
    </React.Fragment>
  );
}
