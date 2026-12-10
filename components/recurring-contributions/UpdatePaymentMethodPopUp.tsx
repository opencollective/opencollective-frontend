import React, { Fragment, useEffect, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { CardElement } from '@stripe/react-stripe-js';
import type { Stripe, StripeElements } from '@stripe/stripe-js';
import { Lock } from '@styled-icons/boxicons-regular/Lock';
import { themeGet } from '@styled-system/theme-get';
import { first, get, merge, pick, uniqBy } from 'lodash-es';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import { PAYMENT_METHOD_SERVICE } from '../../lib/constants/payment-methods';
import { getErrorFromGraphqlException } from '../../lib/errors';
import { gql } from '../../lib/graphql/helpers';
import type {
  AddCreditCardRecurringContributionsMutation,
  AddCreditCardRecurringContributionsMutationVariables,
  ConfirmCreditCardRecurringContributionsMutation,
  ConfirmCreditCardRecurringContributionsMutationVariables,
  PaymentMethodResponseFragment,
  PaypalPaymentInput,
  UpdatePaymentMethodFragment,
  UpdatePaymentMethodMutation,
  UpdatePaymentMethodMutationVariables,
  UpdatePaymentMethodPopUpPaymentMethodQuery,
  UpdatePaymentMethodPopUpPaymentMethodQueryVariables,
} from '../../lib/graphql/types/v2/graphql';
import { getPaymentMethodName } from '../../lib/payment_method_label';
import { getPaymentMethodIcon, getPaymentMethodMetadata } from '../../lib/payment-method-utils';
import { getStripe, stripeTokenToPaymentMethod } from '../../lib/stripe';

import { Box, Flex } from '../Grid';
import I18nFormatters from '../I18nFormatters';
import LoadingPlaceholder from '../LoadingPlaceholder';
import { withStripeLoader } from '../StripeProvider';
import StyledButton from '../StyledButton';
import StyledHr from '../StyledHr';
import StyledRadioList from '../StyledRadioList';
import StyledRoundButton from '../StyledRoundButton';
import { P } from '../Text';
import { useToast } from '../ui/useToast';

import { managedOrderFieldsFragment, updatePaymentMethodFragment } from './graphql/queries';
import AddPaymentMethod from './AddPaymentMethod';
import type { RecurringContributionOrder } from './types';

const PaymentMethodBox = styled(Flex)`
  border-top: 1px solid ${themeGet('colors.black.300')};
`;

const messages = defineMessages({
  updatePaymentMethod: {
    id: 'subscription.menu.editPaymentMethod',
    defaultMessage: 'Update payment method',
  },
  addPaymentMethod: {
    id: 'subscription.menu.addPaymentMethod',
    defaultMessage: 'Add new payment method',
  },
});

const paymentMethodsQuery = gql`
  query UpdatePaymentMethodPopUpPaymentMethod($accountSlug: String!, $orderId: String!) {
    account(slug: $accountSlug) {
      id
      paymentMethods(type: [CREDITCARD, US_BANK_ACCOUNT, SEPA_DEBIT, BACS_DEBIT, GIFTCARD, PREPAID, COLLECTIVE]) {
        id
        ...UpdatePaymentMethod
      }
    }
    order(order: { id: $orderId }) {
      ...ManagedOrderFields
    }
  }
  ${managedOrderFieldsFragment}
  ${updatePaymentMethodFragment}
`;

const updatePaymentMethodMutation = gql`
  mutation UpdatePaymentMethod(
    $order: OrderReferenceInput!
    $paymentMethod: PaymentMethodReferenceInput
    $paypalSubscriptionId: String
  ) {
    updateOrder(order: $order, paymentMethod: $paymentMethod, paypalSubscriptionId: $paypalSubscriptionId) {
      ...ManagedOrderFields
    }
  }
  ${managedOrderFieldsFragment}
`;

const paymentMethodResponseFragment = gql`
  fragment PaymentMethodResponse on CreditCardWithStripeError {
    paymentMethod {
      id
    }
    stripeError {
      message
      response
    }
  }
`;

export const addCreditCardMutation = gql`
  mutation AddCreditCardRecurringContributions(
    $creditCardInfo: CreditCardCreateInput!
    $name: String!
    $account: AccountReferenceInput!
  ) {
    addCreditCard(creditCardInfo: $creditCardInfo, name: $name, account: $account) {
      ...PaymentMethodResponse
    }
  }
  ${paymentMethodResponseFragment}
`;

export const confirmCreditCardMutation = gql`
  mutation ConfirmCreditCardRecurringContributions($paymentMethod: PaymentMethodReferenceInput!) {
    confirmCreditCard(paymentMethod: $paymentMethod) {
      ...PaymentMethodResponse
    }
  }
  ${paymentMethodResponseFragment}
`;

/** A saved payment method, the PayPal subscription being set up, or the radio list event holding one in `value` */
type UpdatePaymentMethodPM = Partial<Omit<UpdatePaymentMethodFragment, 'service' | 'type'>> & {
  // Set from the string constants for PayPal
  service?: string | null;
  type?: string | null;
  paypalInfo?: PaypalPaymentInput;
  value?: Pick<UpdatePaymentMethodFragment, 'id'>;
};

type RecurringContribution = Pick<RecurringContributionOrder, 'id' | 'status' | 'amount' | 'paymentMethod'>;

const sortAndFilterPaymentMethods = (
  paymentMethods: UpdatePaymentMethodPM[] | null,
  contribution: RecurringContribution,
  addedPaymentMethod?: UpdatePaymentMethodPM | null,
  existingPaymentMethod?: UpdatePaymentMethodPM | null,
) => {
  if (!paymentMethods) {
    return null;
  }

  const minBalance = contribution.amount.valueInCents;
  const uniquePMs = uniqBy(paymentMethods, 'id');
  const getIsDisabled = (pm: UpdatePaymentMethodPM) => pm.balance!.valueInCents! < minBalance;

  // Make sure we always include the current payment method
  if (existingPaymentMethod && !uniquePMs.some(pm => pm.id === existingPaymentMethod.id)) {
    uniquePMs.unshift(existingPaymentMethod);
  }

  uniquePMs.sort((pm1, pm2) => {
    // Put disabled PMs at the end
    if (getIsDisabled(pm1) && !getIsDisabled(pm2)) {
      return 1;
    } else if (getIsDisabled(pm2) && !getIsDisabled(pm1)) {
      return -1;
    }

    // If we've just added a PM, put it at the top of the list
    if (addedPaymentMethod) {
      if (addedPaymentMethod.id === pm1.id) {
        return -1;
      } else if (addedPaymentMethod.id === pm2.id) {
        return 1;
      }
    }

    // Put the PM that matches this recurring contribution just after the newly added
    if (existingPaymentMethod) {
      if (existingPaymentMethod.id === pm1.id) {
        return -1;
      } else if (existingPaymentMethod.id === pm2.id) {
        return 1;
      }
    }

    return 0;
  });

  return uniquePMs.map(pm => ({
    key: `pm-${pm.id}`,
    // The label helper handles a `null` name
    title: getPaymentMethodName(pm as Parameters<typeof getPaymentMethodName>[0]),
    subtitle: getPaymentMethodMetadata(pm),
    icon: getPaymentMethodIcon(pm),
    paymentMethod: pm,
    disabled: getIsDisabled(pm),
    id: pm.id,
    CollectiveId: pm.account?.id,
  }));
};

export const useUpdatePaymentMethod = (contribution: RecurringContribution) => {
  const { toast } = useToast();
  const [submitUpdatePaymentMethod, { loading }] = useMutation<
    UpdatePaymentMethodMutation,
    UpdatePaymentMethodMutationVariables
  >(updatePaymentMethodMutation);

  return {
    isSubmitting: loading,
    updatePaymentMethod: async (paymentMethod: UpdatePaymentMethodPM) => {
      const hasUpdate =
        contribution.status === 'PAUSED' ||
        !contribution.paymentMethod ||
        paymentMethod.id !== contribution.paymentMethod.id;
      try {
        if (hasUpdate) {
          const variables: UpdatePaymentMethodMutationVariables = { order: { id: contribution.id } };
          if (paymentMethod.service === PAYMENT_METHOD_SERVICE.PAYPAL) {
            // PayPal payment methods are always built with it
            variables.paypalSubscriptionId = paymentMethod.paypalInfo!.subscriptionId;
          } else {
            variables.paymentMethod = { id: paymentMethod.value ? paymentMethod.value.id : paymentMethod.id };
          }
          await submitUpdatePaymentMethod({ variables });
        }
        toast({
          variant: 'success',
          message: (
            <FormattedMessage
              id="subscription.createSuccessUpdated"
              defaultMessage="Your recurring contribution has been <strong>updated</strong>."
              values={I18nFormatters}
            />
          ),
        });
        return true;
      } catch (error) {
        const errorMsg = getErrorFromGraphqlException(error).message;
        toast({ variant: 'error', message: errorMsg });
        return false;
      }
    },
  };
};

type PaymentMethodResponse = PaymentMethodResponseFragment;

type UpdatePaymentMethodPopUpProps = {
  contribution: RecurringContributionOrder;
  onCloseEdit: () => void;
  loadStripe: () => void;
  account: Pick<NonNullable<UpdatePaymentMethodPopUpPaymentMethodQuery['account']>, 'id'> & { slug: string };
};

const UpdatePaymentMethodPopUp = ({
  contribution,
  onCloseEdit,
  loadStripe,
  account,
}: UpdatePaymentMethodPopUpProps) => {
  const intl = useIntl();
  const { toast } = useToast();

  // state management
  const [showAddPaymentMethod, setShowAddPaymentMethod] = useState(false);
  // Either an option or, once the user picks one, the radio list event that holds it in `value`
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<
    (UpdatePaymentMethodPM & { key: string }) | null | undefined
  >(null);
  const [loadingSelectedPaymentMethod, setLoadingSelectedPaymentMethod] = useState(true);
  const [stripe, setStripe] = useState<Stripe | null>(null);
  const [stripeElements, setStripeElements] = useState<StripeElements | null>(null);
  const [newPaymentMethodInfo, setNewPaymentMethodInfo] = useState<{ value?: { complete?: boolean } } | null>(null);
  const [addedPaymentMethod, setAddedPaymentMethod] = useState<UpdatePaymentMethodPM | null>(null);
  const [addingPaymentMethod, setAddingPaymentMethod] = useState(false);
  const { isSubmitting, updatePaymentMethod } = useUpdatePaymentMethod(contribution);

  // GraphQL mutations and queries
  const { data, refetch } = useQuery<
    UpdatePaymentMethodPopUpPaymentMethodQuery,
    UpdatePaymentMethodPopUpPaymentMethodQueryVariables
  >(paymentMethodsQuery, {
    variables: { accountSlug: account.slug, orderId: contribution.id },

    fetchPolicy: 'network-only',
  });
  const [submitAddPaymentMethod] = useMutation<
    AddCreditCardRecurringContributionsMutation,
    AddCreditCardRecurringContributionsMutationVariables
  >(addCreditCardMutation);
  const [submitConfirmPaymentMethodMutation] = useMutation<
    ConfirmCreditCardRecurringContributionsMutation,
    ConfirmCreditCardRecurringContributionsMutationVariables
  >(confirmCreditCardMutation);

  const handleAddPaymentMethodResponse = async (response: PaymentMethodResponse) => {
    const { paymentMethod, stripeError } = response;
    if (stripeError) {
      return handleStripeError(paymentMethod, stripeError);
    } else {
      return handleSuccess(paymentMethod);
    }
  };

  const handleStripeError = async (
    paymentMethod: UpdatePaymentMethodPM,
    stripeError: NonNullable<PaymentMethodResponse['stripeError']>,
  ) => {
    const { message, response } = stripeError;

    if (!response) {
      toast({
        variant: 'error',
        message: message,
      });
      setAddingPaymentMethod(false);
      return false;
    }

    const stripe = await getStripe();
    const result = await stripe.confirmCardSetup(response.setupIntent.client_secret);
    if (result.error) {
      toast({
        variant: 'error',
        message: result.error.message,
      });
      setAddingPaymentMethod(false);
      return false;
    } else {
      try {
        const response = await submitConfirmPaymentMethodMutation({
          variables: { paymentMethod: { id: paymentMethod.id } },
        });
        // The mutation rejects on error, so `data` is set
        return handleSuccess(response.data!.confirmCreditCard.paymentMethod);
      } catch (error) {
        toast({
          variant: 'error',
          message: (error as Error).message,
        });
        setAddingPaymentMethod(false);
        return false;
      }
    }
  };

  const handleSuccess = (paymentMethod: UpdatePaymentMethodPM) => {
    setAddingPaymentMethod(false);
    refetch();
    setAddedPaymentMethod(paymentMethod);
    setShowAddPaymentMethod(false);
    setLoadingSelectedPaymentMethod(true);
  };

  // load stripe on mount
  useEffect(() => {
    loadStripe();
  }, []);

  // data handling
  // The list has no null entries
  const paymentMethods = get(data, 'account.paymentMethods', null) as UpdatePaymentMethodPM[] | null;
  const existingPaymentMethod = get(data, 'order.paymentMethod', null);
  const paymentOptions = React.useMemo(
    () => sortAndFilterPaymentMethods(paymentMethods, contribution, addedPaymentMethod, existingPaymentMethod),
    [paymentMethods, contribution, addedPaymentMethod, existingPaymentMethod],
  );

  useEffect(() => {
    if (!paymentOptions) {
      return;
    }
    if (selectedPaymentMethod === null && contribution.paymentMethod) {
      setSelectedPaymentMethod(first(paymentOptions.filter(option => option.id === contribution.paymentMethod!.id)));
    } else if (addedPaymentMethod) {
      setSelectedPaymentMethod(paymentOptions.find(option => option.id === addedPaymentMethod.id));
    }
    setLoadingSelectedPaymentMethod(false);
  }, [paymentOptions, addedPaymentMethod]);

  return (
    <Fragment>
      <Flex width={1} alignItems="center" justifyContent="center" minHeight={50} px={3}>
        <P my={2} fontSize="12px" textTransform="uppercase" color="black.700">
          {showAddPaymentMethod
            ? intl.formatMessage(messages.addPaymentMethod)
            : intl.formatMessage(messages.updatePaymentMethod)}
        </P>
        <Flex flexGrow={1} alignItems="center">
          <StyledHr width="100%" mx={2} />
        </Flex>
        {showAddPaymentMethod ? (
          <Lock size={20} />
        ) : (
          <StyledRoundButton
            size={24}
            onClick={() => setShowAddPaymentMethod(true)}
            data-cy="recurring-contribution-add-pm-button"
          >
            +
          </StyledRoundButton>
        )}
      </Flex>
      {showAddPaymentMethod ? (
        <Box px={1} pt={2} pb={3}>
          <AddPaymentMethod
            order={contribution}
            isSubmitting={isSubmitting}
            // The card form calls it with `{ name, type, value }`
            setNewPaymentMethodInfo={setNewPaymentMethodInfo as (info: unknown) => void}
            onStripeReady={({ stripe, stripeElements }) => {
              setStripe(stripe);
              setStripeElements(stripeElements);
            }}
            onPaypalSuccess={async paypalPaymentMethod => {
              const success = await updatePaymentMethod(paypalPaymentMethod);
              if (success) {
                onCloseEdit();
              }
            }}
          />
        </Box>
      ) : loadingSelectedPaymentMethod ? (
        <LoadingPlaceholder height={100} />
      ) : (
        <StyledRadioList
          id="PaymentMethod"
          name={`${contribution.id}-PaymentMethod`}
          keyGetter="key"
          options={paymentOptions!} // Loaded once an option is selected
          onChange={setSelectedPaymentMethod}
          value={selectedPaymentMethod?.key}
        >
          {({ radio, value: { title, subtitle, icon } }) => (
            <PaymentMethodBox minHeight={50} py={2} bg="white.full" data-cy="recurring-contribution-pm-box" px={3}>
              <Flex alignItems="center">
                <Box as="span" mr={3} flexWrap="wrap">
                  {radio}
                </Box>
                <Flex mr={2} css={{ flexBasis: '26px' }}>
                  {icon}
                </Flex>
                <Flex flexDirection="column" width="100%">
                  <P fontSize="12px" fontWeight={subtitle ? 600 : 400} color="black.900" overflowWrap="anywhere">
                    {title}
                  </P>
                  {subtitle && (
                    <P fontSize="12px" fontWeight={400} lineHeight="18px" color="black.500" overflowWrap="anywhere">
                      {subtitle}
                    </P>
                  )}
                </Flex>
              </Flex>
            </PaymentMethodBox>
          )}
        </StyledRadioList>
      )}
      <Flex flexGrow={1 / 4} width={1} alignItems="center" justifyContent="center">
        <Flex flexGrow={1} alignItems="center">
          <StyledHr width="100%" />
        </Flex>
      </Flex>
      <Flex flexGrow={1 / 4} width={1} alignItems="center" justifyContent="center" minHeight={50}>
        {showAddPaymentMethod ? (
          <Fragment>
            <StyledButton
              buttonSize="tiny"
              minWidth={75}
              onClick={() => {
                setNewPaymentMethodInfo(null);
                onCloseEdit();
              }}
            >
              <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
            </StyledButton>
            <StyledButton
              ml={2}
              minWidth={75}
              buttonSize="tiny"
              buttonStyle="secondary"
              disabled={newPaymentMethodInfo ? !newPaymentMethodInfo.value?.complete : true}
              type="submit"
              loading={addingPaymentMethod}
              data-cy="recurring-contribution-submit-pm-button"
              onClick={async () => {
                setAddingPaymentMethod(true);
                if (!stripe) {
                  toast({
                    variant: 'error',
                    message: (
                      <FormattedMessage
                        id="Stripe.Initialization.Error"
                        defaultMessage="There was a problem initializing the payment form. Please reload the page and try again."
                      />
                    ),
                  });
                  setAddingPaymentMethod(false);
                  return false;
                }
                // Both are set together by `onStripeReady`, and the card form is mounted
                const cardElement = stripeElements!.getElement(CardElement)!;
                const { token, error } = await stripe.createToken(cardElement);

                if (error) {
                  toast({ variant: 'error', message: error.message });
                  return false;
                }
                // There is a token without an error, and card element tokens have `card`
                const newStripePaymentMethod = stripeTokenToPaymentMethod(
                  token as Parameters<typeof stripeTokenToPaymentMethod>[0],
                );
                const newCreditCardInfo = merge(newStripePaymentMethod.data, pick(newStripePaymentMethod, ['token']));
                try {
                  const res = await submitAddPaymentMethod({
                    variables: {
                      creditCardInfo: newCreditCardInfo,
                      name: get(newStripePaymentMethod, 'name')!,
                      account: { id: account.id },
                    },
                  });
                  // The mutation rejects on error, so `data` is set
                  return handleAddPaymentMethodResponse(res.data!.addCreditCard);
                } catch (error) {
                  const errorMsg = getErrorFromGraphqlException(error).message;
                  toast({ variant: 'error', message: errorMsg });
                  setAddingPaymentMethod(false);
                  return false;
                }
              }}
            >
              <FormattedMessage id="save" defaultMessage="Save" />
            </StyledButton>
          </Fragment>
        ) : (
          <Fragment>
            <StyledButton buttonSize="tiny" minWidth={75} onClick={onCloseEdit}>
              <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
            </StyledButton>
            <StyledButton
              ml={2}
              minWidth={75}
              buttonSize="tiny"
              buttonStyle="secondary"
              loading={isSubmitting}
              data-cy="recurring-contribution-update-pm-button"
              onClick={async () => {
                const success = await updatePaymentMethod(selectedPaymentMethod!);
                if (success) {
                  onCloseEdit();
                }
              }}
            >
              <FormattedMessage id="actions.update" defaultMessage="Update" />
            </StyledButton>
          </Fragment>
        )}
      </Flex>
    </Fragment>
  );
};

export default withStripeLoader(UpdatePaymentMethodPopUp);
