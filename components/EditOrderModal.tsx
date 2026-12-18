import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import type { SetupIntentResult } from '@stripe/stripe-js';
import { useFormik } from 'formik';
import { get, pick, startCase } from 'lodash-es';
import { useRouter } from 'next/router';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import { PAYMENT_METHOD_SERVICE } from '../lib/constants/payment-methods';
import { formatCurrency } from '../lib/currency-utils';
import { getIntervalFromContributionFrequency } from '../lib/date-utils';
import { getErrorFromGraphqlException, i18nGraphqlException } from '../lib/errors';
import { gql } from '../lib/graphql/helpers';
import type {
  AccountReferenceInput,
  EditPaymentMethodModalQuery,
  PaymentMethod,
  SetupIntentInput,
} from '../lib/graphql/types/v2/graphql';
import { DEFAULT_MINIMUM_AMOUNT } from '../lib/tier-utils';

import { NewPlatformTipSelector } from './contribution-flow/NewPlatformTipContainer';
import { PendingTierChangeNotice } from './contributions/PendingTierChangeNotice';
import AddFundsModal from './dashboard/sections/collectives/AddFundsModal';
import type { PaymentMethodOption } from './orders/PaymentMethodPicker';
import PaymentMethodPicker from './orders/PaymentMethodPicker';
import { getSubscriptionStartDate } from './recurring-contributions/AddPaymentMethod';
import { cancelRecurringContributionMutation } from './recurring-contributions/graphql/queries';
import {
  ContributionInterval,
  getPlatformTipOptionFromAmount,
  tiersQuery,
  useContributeOptions,
  useUpdateOrder,
  useUpdatePlatformTip,
} from './recurring-contributions/UpdateOrderPopUp';
import { useUpdatePaymentMethod } from './recurring-contributions/UpdatePaymentMethodPopUp';
import { Button } from './ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/Dialog';
import { toast, useToast } from './ui/useToast';
import DateTime from './DateTime';
import FormattedMoneyAmount from './FormattedMoneyAmount';
import { Box, Flex } from './Grid';
import I18nFormatters from './I18nFormatters';
import InputAmount from './InputAmount';
import Loading from './Loading';
import LoadingPlaceholder from './LoadingPlaceholder';
import type { BaseModalProps } from './ModalContext';
import PayWithPaypalButton from './PayWithPaypalButton';
import StyledRadioList from './StyledRadioList';
import StyledSelect from './StyledSelect';
import StyledTextarea from './StyledTextarea';
import { P, Span } from './Text';

const i18nReasons = defineMessages({
  NO_LONGER_WANT_TO_SUPPORT: {
    id: 'subscription.cancel.reason1',
    defaultMessage: 'No longer want to back the collective',
  },
  UPDATING_ORDER: { id: 'subscription.cancel.reason2', defaultMessage: 'Changing payment method or amount' },
  OTHER: { id: 'subscription.cancel.other', defaultMessage: 'Other' },
});

export type EditOrderActions = 'cancel' | 'editAmount' | 'editPlatformTip' | 'editPaymentMethod' | 'editAddedFunds';

/**
 * Stores the Stripe setup started from this browser, so that the return from a Stripe redirect
 * only finalizes a payment method setup that was started here.
 */
const PENDING_STRIPE_SETUP_STORAGE_KEY = 'oc-edit-order-pending-stripe-setup';

type PendingStripeSetup = { setupIntentId: string; stripeAccount: string; orderId: string };

const savePendingStripeSetup = (pendingSetup: PendingStripeSetup) => {
  try {
    window.sessionStorage.setItem(PENDING_STRIPE_SETUP_STORAGE_KEY, JSON.stringify(pendingSetup));
  } catch {
    // Storage may be unavailable (e.g. disabled by the browser)
  }
};

const clearPendingStripeSetup = () => {
  try {
    window.sessionStorage.removeItem(PENDING_STRIPE_SETUP_STORAGE_KEY);
  } catch {
    // Storage may be unavailable (e.g. disabled by the browser)
  }
};

/** Returns the pending Stripe setup (if any) and removes it from the storage */
const popPendingStripeSetup = (): PendingStripeSetup | null => {
  try {
    const value = window.sessionStorage.getItem(PENDING_STRIPE_SETUP_STORAGE_KEY);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  } finally {
    clearPendingStripeSetup();
  }
};

type EditOrderModalProps = BaseModalProps & {
  order: any;
  accountSlug: string;
  action: EditOrderActions;
  onSuccess?: () => void;
};

const CancelModal = (props: Omit<EditOrderModalProps, 'action'>) => {
  const intl = useIntl();

  const [submitCancellation] = useMutation(cancelRecurringContributionMutation);

  const onSubmit = async (values: { order: { id: string }; reason: string; reasonCode: string }) => {
    try {
      await submitCancellation({
        variables: values,
      });
      props.setOpen(false);
      toast({
        message: (
          <FormattedMessage
            id="subscription.createSuccessCancel"
            defaultMessage="Your recurring contribution has been <strong>cancelled</strong>."
            values={I18nFormatters}
          />
        ),
      });
      props.onSuccess?.();
    } catch (error) {
      const errorMsg = getErrorFromGraphqlException(error).message;
      toast({ variant: 'error', message: errorMsg });
    }
  };
  const formik = useFormik({
    onSubmit,
    initialValues: { order: { id: props.order.id }, reason: '', reasonCode: 'NO_LONGER_WANT_TO_SUPPORT' },
  });

  return (
    <Dialog open={props.open} onOpenChange={props.setOpen}>
      <DialogContent
        className="max-w-[420px]"
        data-cy="cancel-order-modal"
        onCloseAutoFocus={e => {
          if (props.onCloseFocusRef?.current) {
            e.preventDefault();
            props.onCloseFocusRef.current.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            <FormattedMessage id="subscription.menu.cancelContribution" defaultMessage="Cancel contribution" />
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={formik.handleSubmit as () => void}>
          <P fontSize="15px" mb="10px" lineHeight="20px">
            <FormattedMessage
              id="subscription.cancel.question"
              defaultMessage="Why are you cancelling your subscription today? 🥺"
            />
          </P>
          <StyledRadioList
            id="reasonCode"
            name="reasonCode"
            defaultValue="NO_LONGER_WANT_TO_SUPPORT"
            options={['NO_LONGER_WANT_TO_SUPPORT', 'UPDATING_ORDER', 'OTHER']}
            onChange={({ value, name }) => formik.setFieldValue(name, value)}
            value={formik.values.reasonCode}
            data-cy="cancel-reason"
          >
            {({ value, radio }) => (
              <Box data-cy={value} my={1} fontSize="13px" fontWeight={400}>
                <Span mx={2}>{radio}</Span>
                <Span>{intl.formatMessage(i18nReasons[value as keyof typeof i18nReasons])}</Span>
              </Box>
            )}
          </StyledRadioList>
          {formik.values.reasonCode === 'OTHER' && (
            <StyledTextarea
              name="reason"
              fontSize="12px"
              placeholder={intl.formatMessage({ defaultMessage: 'Provide more details (optional)', id: '41Cgcs' })}
              height={70}
              width="100%"
              resize="none"
              onChange={formik.handleChange}
              value={formik.values.reason}
              mt={2}
              data-cy="cancellation-text-area"
            />
          )}

          <div className="mt-4 flex justify-center">
            <Button
              className="w-full"
              type="submit"
              loading={formik.isSubmitting}
              data-cy="recurring-contribution-cancel-yes"
            >
              <FormattedMessage id="submit" defaultMessage="Submit" />
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const EditAmountModal = (props: Omit<EditOrderModalProps, 'action'>) => {
  const OTHER_LABEL = 'Other';
  // GraphQL mutations and queries
  const queryVariables = { slug: props.order.toAccount.slug };
  const { data, loading: tiersLoading } = useQuery(tiersQuery, { variables: queryVariables });

  // state management
  const { locale } = useIntl();
  const handleSuccess = () => {
    props.setOpen(false);
    props.onSuccess?.();
  };
  const { isSubmittingOrder, updateOrder } = useUpdateOrder({ contribution: props.order, onSuccess: handleSuccess });
  const tiers = get(data, 'account.tiers.nodes', null);
  const disableCustomContributions = get(data, 'account.settings.disableCustomContributions', false);
  const contributeOptionsState = useContributeOptions(props.order, tiers, tiersLoading, disableCustomContributions);
  const hasTierOptions = tiers?.some((tier: { interval?: string | null }) => tier.interval !== null);
  const {
    amountOptions,
    inputAmountValue,
    contributeOptions,
    selectedContributeOption,
    selectedAmountOption,
    setInputAmountValue,
    setSelectedContributeOption,
  } = contributeOptionsState;
  const selectedTier = selectedContributeOption?.isCustom ? null : selectedContributeOption;
  const isPaypal = props.order.paymentMethod.service === PAYMENT_METHOD_SERVICE.PAYPAL;
  const newAmount = selectedAmountOption?.label === OTHER_LABEL ? inputAmountValue : selectedAmountOption?.value;
  const newTotalAmount = newAmount + (props.order.platformTipAmount?.valueInCents || 0);

  // When we change the amount option (One of the presets or Other)
  const setSelectedAmountOption = ({
    label,
    value,
  }: NonNullable<typeof contributeOptionsState.selectedAmountOption>) => {
    // Always set "Other" input value to the last one selected
    // "Other" itself doesn't have a pre-defined value
    if (label !== OTHER_LABEL) {
      setInputAmountValue(value);
    }
    contributeOptionsState.setSelectedAmountOption({ label, value });
  };

  return (
    <Dialog open={props.open} onOpenChange={props.setOpen}>
      <DialogContent
        className="max-w-[420px]"
        onCloseAutoFocus={e => {
          if (props.onCloseFocusRef?.current) {
            e.preventDefault();
            props.onCloseFocusRef.current.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            <FormattedMessage defaultMessage="Update contribution amount" id="HpWk9J" />
          </DialogTitle>
          <DialogDescription>
            {hasTierOptions ? (
              <FormattedMessage defaultMessage="Change the tier and recurring contribution amount." id="UNylJ0" />
            ) : (
              <FormattedMessage defaultMessage="Change the recurring contribution amount." id="HLCT2z" />
            )}
          </DialogDescription>
        </DialogHeader>
        <PendingTierChangeNotice
          pendingTierChange={props.order.pendingTierChange}
          nextChargeDate={props.order.nextChargeDate}
        />
        {tiersLoading || contributeOptionsState.loading ? (
          <LoadingPlaceholder height={100} />
        ) : (
          <StyledRadioList
            id="ContributionTier"
            name={`${props.order.id}-ContributionTier`}
            keyGetter="key"
            options={contributeOptions}
            onChange={({ value }) => setSelectedContributeOption(value)}
            value={selectedContributeOption?.key}
          >
            {({
              radio,
              checked,
              value: { id, title, subtitle, amount, flexible, currency, interval, minimumAmount },
            }) => (
              <Flex my={2} bg="white.full" data-cy="recurring-contribution-tier-box">
                <Box as="span" mr={3} flexWrap="wrap">
                  {radio}
                </Box>
                <Flex flexDirection="column">
                  <P fontWeight={subtitle ? 600 : 400} color="black.900">
                    {startCase(title)}
                  </P>
                  {checked && flexible ? (
                    <React.Fragment>
                      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events */}
                      <div onClick={e => e.preventDefault()}>
                        <StyledSelect
                          inputId={`tier-amount-select-${props.order.id}`}
                          data-cy="tier-amount-select"
                          onChange={option => setSelectedAmountOption(option!)}
                          value={selectedAmountOption}
                          options={amountOptions!}
                          my={2}
                          minWidth={150}
                          isSearchable={false}
                        />
                      </div>
                      <ContributionInterval contribution={props.order} tier={{ id, interval }} />
                      {selectedAmountOption?.label === OTHER_LABEL && (
                        <Flex flexDirection="column">
                          <P fontSize="12px" fontWeight="600" my={2}>
                            <FormattedMessage id="RecurringContributions.customAmount" defaultMessage="Custom amount" />
                          </P>
                          <Box>
                            <InputAmount
                              type="number"
                              data-cy="recurring-contribution-custom-amount-input"
                              currency={currency}
                              value={inputAmountValue}
                              onChange={setInputAmountValue}
                              min={DEFAULT_MINIMUM_AMOUNT}
                            />
                          </Box>
                          <P fontSize="12px" fontWeight="600" my={2}>
                            <FormattedMessage
                              defaultMessage="Min. amount: {minAmount}"
                              id="RecurringContributions.minAmount"
                              values={{
                                minAmount: formatCurrency(minimumAmount, currency, { locale }),
                              }}
                            />
                          </P>
                        </Flex>
                      )}
                    </React.Fragment>
                  ) : (
                    <React.Fragment>
                      {flexible && (
                        <P fontSize="12px" fontWeight={400} lineHeight="18px" color="black.500">
                          <FormattedMessage id="ContributeTier.StartsAt" defaultMessage="Starts at" />
                        </P>
                      )}
                      <P fontWeight={400} color="black.900">
                        <FormattedMoneyAmount amount={amount} interval={interval.toLowerCase()} currency={currency} />
                      </P>
                    </React.Fragment>
                  )}
                </Flex>
              </Flex>
            )}
          </StyledRadioList>
        )}
        {selectedTier &&
          selectedTier.id !== props.order.tier?.id &&
          selectedTier.id !== props.order.pendingTierChange?.tier?.id && (
            <p className="mt-2 text-xs text-muted-foreground" data-cy="tier-change-timing">
              {props.order.nextChargeDate ? (
                <FormattedMessage
                  defaultMessage="Moving to a tier that costs more than your last payment? It applies after your next payment at the new amount, on {date}. Until then, you keep your current tier."
                  id="EditOrder.TierUpgradeTiming"
                  values={{ date: <DateTime value={props.order.nextChargeDate} dateStyle="long" /> }}
                />
              ) : (
                <FormattedMessage
                  defaultMessage="Moving to a tier that costs more than your last payment? It applies after your next payment at the new amount. Until then, you keep your current tier."
                  id="EditOrder.TierUpgradeTimingNoDate"
                />
              )}
            </p>
          )}
        <div className="mt-4 flex flex-wrap justify-between">
          {isPaypal && selectedAmountOption ? (
            <PayWithPaypalButton
              isSubmitting={isSubmittingOrder}
              totalAmount={newTotalAmount}
              currency={props.order.amount.currency}
              interval={
                selectedContributeOption?.interval || getIntervalFromContributionFrequency(props.order.frequency)
              }
              order={props.order}
              host={props.order.toAccount.host}
              collective={props.order.toAccount}
              tier={selectedTier}
              style={{ height: 47, size: 'responsive' }}
              subscriptionStartDate={getSubscriptionStartDate(props.order)}
              onError={(e: { message: string }) => toast({ variant: 'error', title: e.message })}
              onSuccess={({ subscriptionId }: { subscriptionId?: string }) =>
                updateOrder(selectedTier, selectedAmountOption, inputAmountValue, subscriptionId)
              }
            />
          ) : (
            <Button
              variant="outline"
              loading={isSubmittingOrder}
              data-cy="recurring-contribution-update-order-button"
              onClick={() => updateOrder(selectedTier, selectedAmountOption!, inputAmountValue)}
              className="w-full"
            >
              <FormattedMessage id="actions.update" defaultMessage="Update" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

const EditPlatformTipModal = (props: Omit<EditOrderModalProps, 'action'>) => {
  const handleSuccess = () => {
    props.setOpen(false);
    props.onSuccess?.();
  };
  const { toast } = useToast();
  const orderAmount = props.order.amount.valueInCents;
  const orderCurrency = props.order.amount.currency;
  const storedTipAmount = props.order.platformTipAmount?.valueInCents || 0;
  const [tipAmount, setTipAmount] = React.useState(storedTipAmount);
  const [selectedTipOption, setSelectedTipOption] = React.useState(() =>
    getPlatformTipOptionFromAmount(storedTipAmount, orderAmount, orderCurrency),
  );
  // If the contribution amount changes under the modal (e.g. after editing the amount and
  // refetching), reset to the freshly-fetched tip so the selected percentage can't stay stale —
  // otherwise the still-highlighted preset becomes a no-op click that keeps the old tip.
  const prevOrderAmountRef = React.useRef(orderAmount);
  React.useEffect(() => {
    if (prevOrderAmountRef.current !== orderAmount) {
      prevOrderAmountRef.current = orderAmount;
      setTipAmount(storedTipAmount);
      setSelectedTipOption(getPlatformTipOptionFromAmount(storedTipAmount, orderAmount, orderCurrency));
    }
  }, [orderAmount, storedTipAmount, orderCurrency]);
  const { isSubmittingPlatformTip, updatePlatformTip } = useUpdatePlatformTip({
    contribution: props.order,
    onSuccess: handleSuccess,
  });
  const isPaypal = props.order.paymentMethod.service === PAYMENT_METHOD_SERVICE.PAYPAL;
  const totalAmount = props.order.totalAmount.valueInCents - storedTipAmount + tipAmount;

  return (
    <Dialog open={props.open} onOpenChange={props.setOpen}>
      <DialogContent
        className="max-w-[420px]"
        onCloseAutoFocus={e => {
          if (props.onCloseFocusRef?.current) {
            e.preventDefault();
            props.onCloseFocusRef.current.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            <FormattedMessage defaultMessage="Update platform tip amount" id="rU2A5H" />
          </DialogTitle>
          <DialogDescription>
            <FormattedMessage defaultMessage="Change the platform tip for this recurring contribution." id="dxvB7P" />
          </DialogDescription>
        </DialogHeader>
        <Box mt={3}>
          <NewPlatformTipSelector
            amount={props.order.amount.valueInCents}
            collectiveName={props.order.toAccount.name}
            currency={props.order.platformTipAmount?.currency || props.order.amount.currency}
            showHeader={false}
            showOptOutNudge={false}
            disableAmountSync
            selectedOption={selectedTipOption}
            value={tipAmount}
            onChange={(selectedOption, value) => {
              setSelectedTipOption(selectedOption);
              setTipAmount(Number.isFinite(value) ? value : 0);
            }}
          />
        </Box>
        <div className="mt-4 flex flex-wrap justify-between">
          {isPaypal ? (
            <PayWithPaypalButton
              isSubmitting={isSubmittingPlatformTip}
              totalAmount={totalAmount}
              currency={props.order.amount.currency}
              interval={getIntervalFromContributionFrequency(props.order.frequency)}
              order={props.order}
              host={props.order.toAccount.host}
              collective={props.order.toAccount}
              tier={props.order.tier}
              style={{ height: 47, size: 'responsive' }}
              subscriptionStartDate={getSubscriptionStartDate(props.order)}
              onError={(e: { message: string }) => toast({ variant: 'error', title: e.message })}
              onSuccess={({ subscriptionId }: { subscriptionId?: string }) =>
                updatePlatformTip(tipAmount, subscriptionId)
              }
            />
          ) : (
            <Button
              variant="outline"
              loading={isSubmittingPlatformTip}
              data-cy="recurring-contribution-update-platform-tip-button"
              onClick={() => updatePlatformTip(tipAmount)}
              className="w-full"
            >
              <FormattedMessage id="actions.update" defaultMessage="Update" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

function EditPaymentMethodModal(props: EditOrderModalProps) {
  const router = useRouter();
  const { toast } = useToast();
  const intl = useIntl();
  const [isSubmitting, setSubmitting] = React.useState(false);
  const [option, setOption] = React.useState<PaymentMethodOption>({
    id: props.order?.paymentMethod?.id,
    name: props.order?.paymentMethod?.name,
    type: props.order?.paymentMethod?.type,
  });

  const query = useQuery<EditPaymentMethodModalQuery>(
    gql`
      query EditPaymentMethodModal($order: OrderReferenceInput!) {
        order(order: $order) {
          id
          totalAmount {
            currency
            valueInCents
          }
          fromAccount {
            id
            slug
          }
          toAccount {
            id
            slug
            ... on AccountWithHost {
              host {
                id
                slug
                paypalClientId
                supportedPaymentMethods
              }
            }
            ... on Organization {
              host {
                id
                slug
                paypalClientId
                supportedPaymentMethods
              }
            }
          }
        }
      }
    `,
    {
      variables: {
        order: {
          id: props.order.id,
        },
      },
      skip: !props.order.id,
    },
  );

  const order = query.data?.order;

  const [addStripePaymentMethodFromSetupIntent, { loading }] = useMutation<
    { addStripePaymentMethodFromSetupIntent: PaymentMethod },
    { account?: AccountReferenceInput; setupIntent?: SetupIntentInput }
  >(
    gql`
      mutation AddStripePaymentMethodFromSetupIntent(
        $setupIntent: SetupIntentInput!
        $account: AccountReferenceInput!
      ) {
        addStripePaymentMethodFromSetupIntent(setupIntent: $setupIntent, account: $account) {
          id
          type
          name
        }
      }
    `,
    {
      variables: {
        account: {
          slug: order?.fromAccount?.slug,
        },
      },
    },
  );

  const { updatePaymentMethod } = useUpdatePaymentMethod(props.order);

  const handleClose = React.useCallback(() => {
    props.setOpen(false);
  }, [props.setOpen]);

  const handleSuccess = React.useCallback(() => {
    props.setOpen(false);
    props.onSuccess?.();
  }, [props.setOpen, props.onSuccess]);

  const onSaveClick = React.useCallback(async () => {
    let paymentMethodId;

    setSubmitting(true);
    try {
      if (option.id === 'stripe-payment-element' && 'stripe' in option) {
        // The Stripe payment element sets all of these once it is ready
        const res = await option.elements!.submit();
        if (res.error) {
          toast({ variant: 'error', message: res.error.message });
          handleClose();
          return;
        }

        const returnUrl = new URL(`${window.location.origin}/dashboard/${props.accountSlug}/outgoing-contributions`);
        returnUrl.searchParams.set('orderId', props.order.id);
        returnUrl.searchParams.set('stripeAccount', option.setupIntent!.stripeAccount);
        returnUrl.searchParams.set('action', 'editPaymentMethod');

        savePendingStripeSetup({
          setupIntentId: option.setupIntent!.id,
          stripeAccount: option.setupIntent!.stripeAccount,
          orderId: props.order.id,
        });

        let setupResponse: SetupIntentResult;
        try {
          setupResponse = await option.stripe!.confirmSetup({
            clientSecret: option.setupIntent!.client_secret!,
            elements: option.elements!,
            redirect: 'if_required',
            confirmParams: {
              expand: ['payment_method'],
              // eslint-disable-next-line camelcase
              return_url: returnUrl.href,
            },
          });
        } finally {
          // The setup completed (or failed) without a redirect: a successful one is finalized below
          clearPendingStripeSetup();
        }

        if (setupResponse.error) {
          toast({ variant: 'error', message: setupResponse.error.message });
          handleClose();
          return;
        }

        try {
          const paymentMethodResponse = await addStripePaymentMethodFromSetupIntent({
            variables: {
              setupIntent: {
                id: option.setupIntent!.id,
                stripeAccount: option.setupIntent!.stripeAccount,
              },
            },
          });
          paymentMethodId = paymentMethodResponse.data!.addStripePaymentMethodFromSetupIntent.id;
        } catch (e) {
          toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
          return;
        }
      } else {
        paymentMethodId = option.id;
      }

      const success = await updatePaymentMethod({ id: paymentMethodId });
      if (success) {
        handleSuccess();
      }
    } finally {
      setSubmitting(false);
    }
  }, [option, handleClose, handleSuccess, intl]);

  const onPaypalSubscription = React.useCallback(
    async (paypalSubscriptionId: string | undefined) => {
      setSubmitting(true);
      try {
        const success = await updatePaymentMethod({
          service: PAYMENT_METHOD_SERVICE.PAYPAL,
          paypalInfo: { subscriptionId: paypalSubscriptionId },
        });
        if (success) {
          handleSuccess();
        }
      } finally {
        setSubmitting(false);
      }
    },
    [handleSuccess],
  );

  React.useEffect(() => {
    async function onPaymentMethodSetup() {
      try {
        const response = await addStripePaymentMethodFromSetupIntent({
          variables: {
            setupIntent: {
              id: router.query.setup_intent as string,
              stripeAccount: router.query.stripeAccount as string,
            },
            account: {
              slug: props.accountSlug,
            },
          },
        });
        setOption({
          id: response.data!.addStripePaymentMethodFromSetupIntent.id!,
          name: response.data!.addStripePaymentMethodFromSetupIntent.name,
          type: response.data!.addStripePaymentMethodFromSetupIntent.type,
        });
      } catch (e) {
        toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
        return;
      }
    }

    if (
      router.query.orderId &&
      router.query.stripeAccount &&
      router.query.setup_intent &&
      router.query.redirect_status === 'succeeded'
    ) {
      // Only finalize a payment method setup started in this browser
      const pendingSetup = popPendingStripeSetup();
      if (
        pendingSetup?.setupIntentId === router.query.setup_intent &&
        pendingSetup?.stripeAccount === router.query.stripeAccount &&
        pendingSetup?.orderId === router.query.orderId
      ) {
        onPaymentMethodSetup();
      }
    }
  }, [router.query.orderId, router.query.stripeAccount, router.query.setup_intent, router.query.redirect_status]);

  return (
    <Dialog open={props.open} onOpenChange={props.setOpen}>
      <DialogContent
        className="w-full max-w-[480px]"
        onCloseAutoFocus={e => {
          if (props.onCloseFocusRef?.current) {
            e.preventDefault();
            props.onCloseFocusRef.current.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {props.order.status === 'PAUSED' ? (
              <FormattedMessage defaultMessage="Resume contribution" id="51nF6S" />
            ) : (
              <FormattedMessage id="subscription.menu.editPaymentMethod" defaultMessage="Update payment method" />
            )}
          </DialogTitle>
          <DialogDescription>
            {props.order.status === 'PAUSED' ? (
              <FormattedMessage
                defaultMessage="To resume your {amountAndInterval} contribution to {collective}, pick an existing payment method or add a new one."
                id="sEJpMg"
                values={{
                  amountAndInterval: (
                    <Span fontWeight="bold">
                      <FormattedMoneyAmount
                        amount={props.order.totalAmount.valueInCents}
                        currency={props.order.totalAmount.currency}
                        interval={getIntervalFromContributionFrequency(props.order.frequency)}
                      />
                    </Span>
                  ),
                  collective: <Span fontWeight="bold">{props.order.toAccount.name}</Span>,
                }}
              />
            ) : (
              <FormattedMessage
                defaultMessage="Pick an existing payment method or add a new one for your {amountAndInterval} contribution to {collective}."
                id="JYTV+i"
                values={{
                  amountAndInterval: (
                    <Span fontWeight="bold">
                      <FormattedMoneyAmount
                        amount={props.order.totalAmount.valueInCents}
                        currency={props.order.totalAmount.currency}
                        interval={getIntervalFromContributionFrequency(props.order.frequency)}
                      />
                    </Span>
                  ),
                  collective: <Span fontWeight="bold">{props.order.toAccount.slug}</Span>,
                }}
              />
            )}
          </DialogDescription>
        </DialogHeader>
        {!order ? (
          <Loading />
        ) : (
          <PaymentMethodPicker
            className="mt-3"
            value={option}
            onChange={setOption}
            order={order}
            // The picker reads `host?.slug`, so a missing host is tolerated at runtime
            host={(order.toAccount && 'host' in order.toAccount ? order.toAccount.host : null)!}
            account={order.fromAccount!}
          />
        )}
        <div className="mt-4 flex flex-wrap justify-between">
          {option.id === 'pay-with-paypal' ? (
            <PayWithPaypalButton
              order={props.order}
              totalAmount={props.order.totalAmount.valueInCents}
              currency={props.order.totalAmount.currency}
              interval={getIntervalFromContributionFrequency(props.order.frequency)}
              host={props.order.toAccount.host}
              collective={props.order.toAccount}
              tier={props.order.tier}
              style={{ height: 45, size: 'small' }}
              subscriptionStartDate={getSubscriptionStartDate(props.order)}
              isSubmitting={isSubmitting}
              onError={(e: { message: string }) => toast({ variant: 'error', title: e.message })}
              onSuccess={({ subscriptionId }: { subscriptionId?: string }) => {
                onPaypalSubscription(subscriptionId);
              }}
            />
          ) : (
            <Button
              size="sm"
              variant="outline"
              type="submit"
              data-cy="recurring-contribution-submit-pm-button"
              onClick={onSaveClick}
              loading={isSubmitting}
              disabled={loading || query.loading}
              className="min-w-[60px]"
            >
              <FormattedMessage id="save" defaultMessage="Save" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const EditAddedFundsModal = (props: Omit<EditOrderModalProps, 'action'>) => {
  const handleClose = () => {
    props.setOpen(false);
  };

  const handleSuccess = () => {
    props.setOpen(false);
    props.onSuccess?.();
  };

  // AddFundsModal still uses the old onClose pattern, so we bridge it here
  // The modal visibility is controlled by the parent via `open` prop
  if (!props.open) {
    return null;
  }

  return (
    <AddFundsModal
      onClose={handleClose}
      onSuccess={handleSuccess}
      collective={props.order.toAccount}
      editOrderId={props.order.id}
      initialValues={{
        ...pick(props.order, ['fromAccount', 'hostFeePercent', 'description', 'memo']),
        amount: props.order.amount.valueInCents,
        processedAt: props.order.processedAt?.slice(0, 10),
        paymentProcessorFee: props.order.paymentProcessorFee?.valueInCents,
        tax: props.order.tax && pick(props.order.tax, ['rate', 'idNumber', 'type']),
        tier: props.order.tier && pick(props.order.tier, ['id', 'legacyId', 'name', 'slug']),
        accountingCategory:
          props.order.accountingCategory && pick(props.order.accountingCategory, ['id', 'name', 'code', 'type']),
        balanceAccountingCategory: props.order.balanceAccountingCategory && {
          value: props.order.balanceAccountingCategory.id,
          label: `${props.order.balanceAccountingCategory.code} - ${props.order.balanceAccountingCategory.name}`,
        },
      }}
    />
  );
};

const EditOrderModal = (props: EditOrderModalProps) => {
  if (props.action === 'cancel') {
    return <CancelModal {...props} />;
  } else if (props.action === 'editAmount') {
    return <EditAmountModal {...props} />;
  } else if (props.action === 'editPlatformTip') {
    return <EditPlatformTipModal {...props} />;
  } else if (props.action === 'editPaymentMethod') {
    return <EditPaymentMethodModal {...props} />;
  } else if (props.action === 'editAddedFunds') {
    return <EditAddedFundsModal {...props} />;
  }
  return null;
};

export default EditOrderModal;
