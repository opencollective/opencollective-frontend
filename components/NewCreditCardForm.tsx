import React from 'react';
import { CardElement, ElementsConsumer } from '@stripe/react-stripe-js';
import type { StripeCardElementChangeEvent } from '@stripe/stripe-js';
import type { Stripe, StripeElements } from '@stripe/stripe-js';
import { isUndefined } from 'lodash-es';
import { HelpCircle } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import { styled, useTheme } from 'styled-components';

import { PAYMENT_METHOD_SERVICE, PAYMENT_METHOD_TYPE } from '../lib/constants/payment-methods';

import { Flex } from './Grid';
import { getI18nLink } from './I18nFormatters';
import StyledCheckbox from './StyledCheckbox';
import StyledTooltip from './StyledTooltip';
import { Span } from './Text';

const StyledCardElement = styled(CardElement)`
  min-width: 200px;
  max-width: 450px;
  max-height: 55px;
  margin: 0px;
  border-width: 1px;
  border-style: solid;
  border-color: ${props => props.theme.colors.black[300]};
  border-image: initial;
  padding: 0.65rem;
  border-radius: 3px;
`;

/** Stripe renders the input in an iframe: colors must be passed explicitly */
const ThemedCardElement = ({
  hidePostalCode,
  ...props
}: { hidePostalCode?: boolean } & Omit<React.ComponentProps<typeof CardElement>, 'options'>) => {
  const theme = useTheme();
  return (
    <StyledCardElement
      options={{ hidePostalCode, style: { base: { fontSize: '14px', color: theme.colors.black[800] } } }}
      {...props}
    />
  );
};

type CreditCardValue = {
  isSavedForLater?: boolean;
  service?: string;
  type?: string;
  stripeData?: StripeCardElementChangeEvent;
};

type NewCreditCardFormProps = {
  error?: string;
  hasSaveCheckBox?: boolean;
  hidePostalCode?: boolean;
  /** Called with either the Stripe change event (legacy) or the card value */
  onChange: (value: unknown) => void;
  onReady?: (result: { stripe: Stripe; stripeElements: StripeElements }) => void;
  stripe?: Stripe | null;
  stripeElements?: StripeElements | null;
  useLegacyCallback?: boolean;
  defaultIsSaved?: boolean;
  /** Not consumed by this component, accepted for consumers that still pass it (see PLAN.md) */
  name?: string;
  /** Not consumed by this component, accepted for consumers that still pass it (see PLAN.md) */
  profileType?: string;
  /** Not consumed by this component, accepted for consumers that still pass it (see PLAN.md) */
  isCompact?: boolean;
};

type NewCreditCardFormState = {
  value: CreditCardValue | null;
  showAllErrors: boolean;
};

class NewCreditCardFormWithoutStripe extends React.Component<NewCreditCardFormProps, NewCreditCardFormState> {
  static defaultProps = {
    hasSaveCheckBox: true,
    hidePostalCode: false,
    defaultIsSaved: true,
  };

  state: NewCreditCardFormState = { value: null, showAllErrors: false };

  // Stripe and its elements are provided together by `ElementsConsumer`, so `stripeElements` is set whenever `stripe` is
  componentDidMount() {
    if (this.props.onReady && this.props.stripe) {
      this.props.onReady({ stripe: this.props.stripe, stripeElements: this.props.stripeElements! });
    }
  }

  componentDidUpdate(oldProps: NewCreditCardFormProps) {
    if (this.props.onReady && !oldProps.stripe && this.props.stripe) {
      this.props.onReady({ stripe: this.props.stripe, stripeElements: this.props.stripeElements! });
    }
  }

  onCheckboxChange = (e: { checked: boolean }) => {
    if (this.props.useLegacyCallback) {
      this.props.onChange(e);
    } else {
      this.setState(
        ({ value }) => ({ value: { ...value, isSavedForLater: e.checked } }),
        () => this.props.onChange(this.state.value),
      );
    }
  };

  onCardChange = (e: StripeCardElementChangeEvent) => {
    const { useLegacyCallback, onChange, defaultIsSaved } = this.props;
    this.setState({ showAllErrors: false });
    if (useLegacyCallback) {
      onChange({ name, type: 'StripeCreditCard', value: e });
    } else {
      this.setState(
        ({ value }) => ({
          value: {
            ...value,
            service: PAYMENT_METHOD_SERVICE.STRIPE,
            type: PAYMENT_METHOD_TYPE.CREDITCARD,
            isSavedForLater: isUndefined(value?.isSavedForLater) || value?.isSavedForLater ? defaultIsSaved : false,
            stripeData: e,
          },
        }),
        () => onChange(this.state.value),
      );
    }
  };

  getError() {
    if (this.props.error) {
      return this.props.error;
    } else if (this.state.showAllErrors && this.state.value?.stripeData) {
      const { stripeData } = this.state.value;
      if (!stripeData.complete) {
        if (!this.props.hidePostalCode && !stripeData.value?.postalCode) {
          return (
            <FormattedMessage
              id="NewCreditCardForm.PostalCode"
              defaultMessage="Credit card ZIP code and CVC are required"
            />
          );
        }
      }
    }
  }

  render() {
    const { hasSaveCheckBox, hidePostalCode, defaultIsSaved } = this.props;
    const error = this.getError();
    return (
      <Flex flexDirection="column">
        <ThemedCardElement
          hidePostalCode={hidePostalCode}
          onReady={input => input.focus()}
          onChange={this.onCardChange}
          onBlur={() => this.setState({ showAllErrors: true })}
        />
        {error && (
          <Span display="block" color="red.500" pt={2} fontSize="10px">
            {error}
          </Span>
        )}
        {hasSaveCheckBox && (
          <Flex mt={3} alignItems="center" color="black.700">
            <StyledCheckbox
              defaultChecked={defaultIsSaved}
              name="save"
              onChange={this.onCheckboxChange}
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
      </Flex>
    );
  }
}

const NewCreditCardForm = ({
  useLegacyCallback = true,
  ...props
}: Omit<NewCreditCardFormProps, 'stripe' | 'stripeElements'>) => (
  <ElementsConsumer>
    {({ stripe, elements }) => (
      <NewCreditCardFormWithoutStripe
        stripe={stripe}
        stripeElements={elements}
        useLegacyCallback={useLegacyCallback}
        {...props}
      />
    )}
  </ElementsConsumer>
);

export default NewCreditCardForm;
