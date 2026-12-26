import React from 'react';
import type { MutationFunction } from '@apollo/client';
import { graphql } from '@apollo/client/react/hoc';
import { getApplicableTaxes } from '@opencollective/taxes';
import { CardElement } from '@stripe/react-stripe-js';
import { get, intersection, isEmpty, isEqual, isNil, omitBy, pick } from 'lodash-es';
import memoizeOne from 'memoize-one';
import type { NextRouter } from 'next/router';
import { withRouter } from 'next/router';
import type { IntlShape, MessageValue } from 'react-intl';
import { defineMessages, FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import { AnalyticsEvent } from '../../lib/analytics/events';
import { track } from '../../lib/analytics/plausible';
import { AnalyticsProperty } from '../../lib/analytics/properties';
import { getCollectiveTypeForUrl } from '../../lib/collective';
import { CollectiveType } from '../../lib/constants/collectives';
import { getGQLV2FrequencyFromInterval } from '../../lib/constants/intervals';
import { MODERATION_CATEGORIES_ALIASES } from '../../lib/constants/moderation-categories';
import { PAYMENT_METHOD_SERVICE, PAYMENT_METHOD_TYPE } from '../../lib/constants/payment-methods';
import { AmountTypes, TierTypes } from '../../lib/constants/tiers-types';
import { formatCurrency, roundCentsAmount } from '../../lib/currency-utils';
import { formatErrorMessage, getErrorFromGraphqlException } from '../../lib/errors';
import { isPastEvent } from '../../lib/events';
import { Experiment, isExperimentEnabled } from '../../lib/experiments/experiments';
import { gql } from '../../lib/graphql/helpers';
import type {
  ConfirmOrderMutation,
  ConfirmOrderMutationVariables,
  ContributionFrequency,
  CreateIncognitoProfileMutation,
  CreateIncognitoProfileMutationVariables,
  CreateOrderMutation,
  CreateOrderMutationVariables,
  Currency,
  GuestInfoInput,
  LocationInput,
  OrderResponseFragment,
  OrderTaxInput,
  PaymentMethodInput,
} from '../../lib/graphql/types/v2/graphql';
import { AccountType } from '../../lib/graphql/types/v2/graphql';
import { setGuestToken } from '../../lib/guest-accounts';
import type LoggedInUser from '../../lib/LoggedInUser';
import { getStripe, stripeTokenToPaymentMethod } from '../../lib/stripe';
import { confirmPayment } from '../../lib/stripe/confirm-payment';
import { isPaymentIntentAwaitingMicrodepositVerification } from '../../lib/stripe/microdeposits';
import { getDefaultInterval, getDefaultTierAmount, getTierMinAmount, isFixedContribution } from '../../lib/tier-utils';
import { followOrderRedirectUrl, getCollectivePageRoute } from '../../lib/url-helpers';
import { reportValidityHTML5 } from '../../lib/utils';
import injectIntl from '@/lib/injectIntl';

import { isValidExternalRedirect } from '../../pages/external-redirect';
import { isCaptchaEnabled } from '../Captcha';
import Container from '../Container';
import ContributeFAQ from '../faqs/ContributeFAQ';
import { Box, Grid } from '../Grid';
import Loading from '../Loading';
import MessageBox from '../MessageBox';
import Steps from '../Steps';
import { P } from '../Text';
import { withUser } from '../UserProvider';

import { orderResponseFragment } from './graphql/fragments';
import CollectiveTitleContainer from './CollectiveTitleContainer';
import { DEFAULT_PLATFORM_TIP_PERCENTAGE, INCOGNITO_PROFILE_ALIAS, PERSONAL_PROFILE_ALIAS, STEPS } from './constants';
import ContributionFlowButtons from './ContributionFlowButtons';
import ContributionFlowHeader from './ContributionFlowHeader';
import ContributionFlowStepContainer from './ContributionFlowStepContainer';
import ContributionFlowStepsProgress from './ContributionFlowStepsProgress';
import ContributionFlowSuccess from './ContributionFlowSuccess';
import ContributionSummary from './ContributionSummary';
import { PlatformTipOption } from './PlatformTipContainer';
import {
  ContributionFlowUrlQueryHelper,
  EmbedContributionFlowUrlQueryHelper,
  stepsDataToUrlParamsData,
} from './query-parameters';
import SafeTransactionMessage from './SafeTransactionMessage';
import SignInToContributeAsAnOrganization from './SignInToContributeAsAnOrganization';
import { validateGuestProfile } from './StepProfileGuestForm';
import type {
  ContributionFlowCollective,
  ContributionFlowHost,
  ContributionFlowOnChange,
  ContributionFlowPaymentMethod,
  ContributionFlowStepDetails,
  ContributionFlowStepPayment,
  ContributionFlowStepProfile,
  ContributionFlowStepsData,
  ContributionFlowStepSummary,
  ContributionFlowTier,
  ContributorProfile,
} from './types';
import {
  getGQLV2AmountInput,
  getGuestInfoFromStepProfile,
  getTotalAmount,
  isSupportedInterval,
  NEW_CREDIT_CARD_KEY,
  STRIPE_PAYMENT_ELEMENT_KEY,
} from './utils';

const StepsProgressBox = styled(Box)`
  min-height: 120px;
  max-width: 450px;

  @media screen and (max-width: 640px) {
    width: 100%;
    max-width: 100%;
  }
`;

const STEP_LABELS = defineMessages({
  profile: {
    id: 'menu.profile',
    defaultMessage: 'Profile',
  },
  details: {
    id: 'Details',
    defaultMessage: 'Details',
  },
  payment: {
    id: 'contribute.step.payment',
    defaultMessage: 'Payment info',
  },
  summary: {
    id: 'Summary',
    defaultMessage: 'Summary',
  },
});

const OTHER_MESSAGES = defineMessages({
  tipAmountContributionWarning: {
    id: 'Warning.TipAmountContributionWarning',
    defaultMessage:
      'You are about to make a contribution of {contributionAmount} to {accountName} that includes a {tipAmount} tip to the Open Collective platform. The tip amount looks unusually high.{newLine}{newLine}Are you sure you want to do this?',
  },
  pastEventWarning: {
    id: 'Warning.PastEvent',
    defaultMessage: `You're contributing to a past event.`,
  },
});

const WARNING_MESSAGES = defineMessages<{
  tipAmountContributionWarning: {
    contributionAmount: MessageValue;
    accountName: MessageValue;
    tipAmount: MessageValue;
    newLine: MessageValue;
  };
}>({
  tipAmountContributionWarning: OTHER_MESSAGES.tipAmountContributionWarning,
});

import type { Stripe, StripeElements } from '@stripe/stripe-js';

type OrderResponse = OrderResponseFragment;

type ContributionFlowProps = {
  collective: ContributionFlowCollective;
  contributorProfiles: ContributorProfile[];
  host: ContributionFlowHost;
  tier?: ContributionFlowTier;
  intl: IntlShape;
  createOrder: MutationFunction<CreateOrderMutation, CreateOrderMutationVariables>;
  confirmOrder: MutationFunction<ConfirmOrderMutation, ConfirmOrderMutationVariables>;
  loadingLoggedInUser?: boolean;
  isEmbed?: boolean;
  error?: string;
  refetchLoggedInUser: () => Promise<unknown>;
  LoggedInUser?: LoggedInUser;
  createIncognitoProfile: MutationFunction<CreateIncognitoProfileMutation, CreateIncognitoProfileMutationVariables>;
  router: NextRouter;
  onStepChange?: (step: string) => void;
  onSuccess?: (order: unknown) => void;
  /** Injected by the graphql HOCs */
  data?: unknown;
  mutate?: unknown;
  result?: unknown;
};

type ContributionFlowState = {
  error: unknown;
  stripe: Stripe | null;
  stripeElements: StripeElements | null;
  isSubmitted: boolean;
  isSubmitting: boolean;
  isInitializing: boolean;
  isNavigating: boolean;
  showSignIn: boolean;
  createdOrder: OrderResponse['order'] | null;
  forceSummaryStep: boolean;
  stepProfile: ContributionFlowStepProfile | null;
  stepPayment: ContributionFlowStepPayment | null;
  stepSummary: ContributionFlowStepSummary | null;
  step: string | undefined;
  stepDetails: ContributionFlowStepDetails;
};

type ContributionFlowUrlParams = {
  amount?: number;
  quantity?: number;
  paymentMethod?: string;
  interval?: string;
  contributeAs?: string;
  email?: string;
  name?: string;
  legalName?: string;
  tags?: string[];
  redirect?: string;
  shouldRedirectParent?: boolean;
  hideSteps?: boolean;
  hideHeader?: boolean;
  hideFAQ?: boolean;
  disabledPaymentMethodTypes?: string[];
  hideCreditCardPostalCode?: boolean;
};

class ContributionFlow extends React.Component<ContributionFlowProps, ContributionFlowState> {
  constructor(props: ContributionFlowProps) {
    super(props);
    this.mainContainerRef = React.createRef();
    this.formRef = React.createRef();

    const { collective, tier, LoggedInUser } = props;
    const queryParams = this.getQueryParams();
    const currency = tier?.amount?.currency || collective.currency;
    const amount = queryParams.amount || getDefaultTierAmount(tier, collective, currency);
    const quantity = queryParams.quantity || 1;
    this.state = {
      error: null,
      stripe: null,
      stripeElements: null,
      isSubmitted: false,
      isSubmitting: false,
      isInitializing: true,
      isNavigating: false,
      showSignIn: false,
      createdOrder: null,
      forceSummaryStep: this.getCurrentStepName() !== STEPS.DETAILS, // If not starting the flow with the details step, we force the summary step to make sure contributors have an easy way to review their contribution
      // Steps data
      stepProfile: this.getDefaultStepProfile(),
      stepPayment: {
        key: queryParams.paymentMethod,
        isKeyOnly: true, // For the step payment to recognize if it needs to load the payment method
      },
      stepSummary: null,
      step: undefined,
      stepDetails: {
        quantity,
        interval: isSupportedInterval(collective, tier, LoggedInUser, queryParams.interval)
          ? (queryParams.interval as string) // Only supported when set
          : getDefaultInterval(props.tier),
        amount,
        platformTip: this.canHavePlatformTips()
          ? roundCentsAmount(amount * quantity * DEFAULT_PLATFORM_TIP_PERCENTAGE, currency)
          : 0,
        platformTipOption: PlatformTipOption.FIFTEEN_PERCENT,
        isNewPlatformTip: isExperimentEnabled(Experiment.NEW_PLATFORM_TIP_FLOW, LoggedInUser, { collective }),
        currency,
      },
    };
  }

  async componentDidMount() {
    if (!this.props.loadingLoggedInUser && this.state.isInitializing) {
      await this.updateRouteFromState();
      this.setState({ isInitializing: false });
    }

    const step = this.getCurrentStepName();
    if (step !== 'success' && step !== 'details') {
      track(AnalyticsEvent.CONTRIBUTION_STARTED, {
        props: {
          [AnalyticsProperty.CONTRIBUTION_STEP]: this.getCurrentStepName() as string,
          [AnalyticsProperty.CONTRIBUTION_PLATFORM_TIP_VARIANT]: this.state.stepDetails.isNewPlatformTip
            ? 'new'
            : 'old',
          [AnalyticsProperty.CONTRIBUTION_PLATFORM_TIP_ENABLED]: this.canHavePlatformTips(),
          [AnalyticsProperty.CONTRIBUTION_HOST_SLUG]: this.props.collective?.host?.slug,
        },
      });

      if (step !== 'details') {
        // started the contribution flow at advanced step with details picked.
        track(AnalyticsEvent.CONTRIBUTION_DETAILS_STEP_COMPLETED, {
          props: {
            [AnalyticsProperty.CONTRIBUTION_PLATFORM_TIP_VARIANT]: this.state.stepDetails.isNewPlatformTip
              ? 'new'
              : 'old',
            [AnalyticsProperty.CONTRIBUTION_PLATFORM_TIP_ENABLED]: this.canHavePlatformTips(),
            [AnalyticsProperty.CONTRIBUTION_HOST_SLUG]: this.props.collective?.host?.slug,
          },
        });
      }
    }
  }

  async componentDidUpdate(oldProps: ContributionFlowProps) {
    if (oldProps.LoggedInUser && !this.props.LoggedInUser) {
      // User has logged out, reset the state
      this.setState({ stepProfile: null, stepSummary: null, stepPayment: null });
      this.pushStepRoute(STEPS.PROFILE);
    } else if (
      (!oldProps.LoggedInUser && this.props.LoggedInUser) ||
      (oldProps.contributorProfiles.length === 0 && this.props.contributorProfiles.length > 0)
    ) {
      // User has logged in, reload the step profile
      this.setState({ stepProfile: this.getDefaultStepProfile() });

      // reset the state if it was a guest
      if (this.state.stepProfile!.isGuest) {
        const previousEmail = this.state.stepProfile!.email;
        const newStepProfile = this.getDefaultStepProfile();
        const hasChangedEmail = previousEmail && previousEmail !== newStepProfile.email;
        this.setState({ stepProfile: newStepProfile, stepSummary: null, stepPayment: null });
        if (hasChangedEmail && ![STEPS.DETAILS, STEPS.PROFILE].includes(this.state.step!)) {
          this.pushStepRoute(STEPS.PROFILE); // Force user to re-fill profile
        }
      }
    } else if (oldProps.loadingLoggedInUser && !this.props.loadingLoggedInUser) {
      // Login failed, reset the state to make sure we fallback on guest mode
      this.setState({ stepProfile: this.getDefaultStepProfile() });
    } else if (!this.props.loadingLoggedInUser && this.state.isInitializing) {
      await this.updateRouteFromState();
      this.setState({ isInitializing: false });
    }
  }

  mainContainerRef = React.createRef<HTMLDivElement>();
  formRef = React.createRef<HTMLFormElement>();

  updateRouteFromState = async () => {
    if (this.state.isNavigating) {
      return;
    }

    const currentStepName = this.getCurrentStepName();
    if (currentStepName !== STEPS.SUCCESS) {
      const { stepDetails, stepProfile, stepPayment } = this.state;
      const currentUrlState = this.getQueryParams();
      const expectedUrlState = stepsDataToUrlParamsData(
        this.props.LoggedInUser,
        currentUrlState,
        stepDetails,
        stepProfile,
        stepPayment,
        this.props.isEmbed,
      );
      if (!isEqual(currentUrlState, omitBy(expectedUrlState, isNil))) {
        const route = this.getRoute(currentStepName);
        const queryHelper = this.getQueryHelper();
        this.setState({ isNavigating: true }, async () => {
          await this.props.router.replace(
            { pathname: route, query: omitBy(queryHelper.encode(expectedUrlState), isNil) },
            undefined,
            { scroll: false, shallow: true },
          );
          this.setState({ isNavigating: false });
        });
      }
    }
  };

  _getQueryParams = memoizeOne(
    (query: Record<string, unknown>): ContributionFlowUrlParams =>
      this.getQueryHelper().decode(query) as ContributionFlowUrlParams,
  );

  getQueryParams = () => {
    return this._getQueryParams(this.props.router.query);
  };

  // ---- Order submission & error handling ----

  submitOrder = async () => {
    const { collective, host, tier } = this.props;
    const { stepDetails, stepSummary } = this.state;
    // The profile step is completed before the contribution can be submitted
    const stepProfile = this.state.stepProfile!;
    this.setState({ error: null, isSubmitting: true });

    let fromAccount, guestInfo;
    if (stepProfile.isGuest) {
      guestInfo = getGuestInfoFromStepProfile(stepProfile);
    } else {
      fromAccount = typeof stepProfile.id === 'string' ? { id: stepProfile.id } : { legacyId: stepProfile.id };
    }

    const platformTipBaseAmount = stepDetails.amount * stepDetails.quantity;
    const platformTip = stepDetails.platformTip ?? 0;
    const props = {
      [AnalyticsProperty.CONTRIBUTION_HAS_PLATFORM_TIP]: stepDetails.amount && platformTip > 0,
      [AnalyticsProperty.CONTRIBUTION_PLATFORM_TIP_PERCENTAGE]:
        platformTipBaseAmount && platformTip > 0 ? platformTip / platformTipBaseAmount : 0,
      [AnalyticsProperty.CONTRIBUTION_PLATFORM_TIP_VARIANT]: stepDetails.isNewPlatformTip ? 'new' : 'old',
      [AnalyticsProperty.CONTRIBUTION_PLATFORM_TIP_ENABLED]: this.canHavePlatformTips(),
      [AnalyticsProperty.CONTRIBUTION_HOST_SLUG]: this.props.collective?.host?.slug,
    };

    track(AnalyticsEvent.CONTRIBUTION_SUBMITTED, {
      props,
    });

    try {
      const totalAmount = getTotalAmount(stepDetails, stepSummary);
      const skipTaxes =
        !totalAmount ||
        isEmpty(
          this.getApplicableTaxes(
            collective as Parameters<typeof getApplicableTaxes>[0],
            host as Parameters<typeof getApplicableTaxes>[1],
            tier?.type as Parameters<typeof getApplicableTaxes>[2],
          ),
        );
      const response = await this.props.createOrder({
        variables: {
          order: {
            quantity: stepDetails.quantity,
            amount: { valueInCents: stepDetails.amount },
            // `TierFrequency` has the same values, plus `FLEXIBLE` which is not expected from the interval
            frequency: getGQLV2FrequencyFromInterval(
              stepDetails.interval as Parameters<typeof getGQLV2FrequencyFromInterval>[0],
            ) as string as ContributionFrequency,
            // The guest profile has an email once the profile step is completed
            guestInfo: guestInfo as GuestInfoInput | undefined,
            fromAccount,
            fromAccountInfo: {
              // The location form only gives `CountryISO` codes as `country`
              location: pick(stepProfile.location as LocationInput, ['name', 'address', 'country', 'structured']),
              legalName: stepProfile.legalName,
              name: stepProfile.name,
            },
            toAccount: pick(this.props.collective, ['id']),
            customData: stepDetails.customData,
            // `service` and `type` hold values of the API enums
            paymentMethod: (await this.getPaymentMethod()) as PaymentMethodInput | null,
            platformTipAmount: getGQLV2AmountInput(stepDetails.platformTip, undefined),
            tier: this.props.tier && { legacyId: this.props.tier.legacyId },
            context: {
              isEmbed: this.props.isEmbed || false,
              isNewPlatformTipFlow: stepDetails.isNewPlatformTip,
              platformTipOffered: this.canHavePlatformTips(),
            },
            tags: this.getQueryParams().tags,
            taxes: skipTaxes
              ? null
              : [
                  {
                    // `stepSummary` is set by the summary step whenever taxes apply
                    type: stepSummary!.taxType as OrderTaxInput['type'],
                    amount: getGQLV2AmountInput(stepSummary!.amount, 0)!, // Never empty with a default value
                    country: stepSummary!.countryISO as OrderTaxInput['country'],
                    idNumber: stepSummary!.number,
                  },
                ],
          },
        },
      });

      // The mutation rejects on error, so `data` is set
      return this.handleOrderResponse(response.data!.createOrder, stepProfile.email as string);
    } catch (e) {
      this.handleError();
      this.showError(getErrorFromGraphqlException(e));
    }
  };

  handleOrderResponse = async ({ order, stripeError, guestToken }: OrderResponse, email: string): Promise<void> => {
    const { stepPayment } = this.state;

    if (guestToken && order) {
      setGuestToken(email, order.id, guestToken);
    }

    if (
      stepPayment?.paymentMethod?.service === PAYMENT_METHOD_SERVICE.STRIPE &&
      (stepPayment?.key === STRIPE_PAYMENT_ELEMENT_KEY ||
        stepPayment.paymentMethod.type === PAYMENT_METHOD_TYPE.US_BANK_ACCOUNT ||
        stepPayment.paymentMethod.type === PAYMENT_METHOD_TYPE.SEPA_DEBIT)
    ) {
      const { stripeData } = stepPayment;

      const baseRoute = this.props.collective.parent?.slug
        ? `${window.location.origin}/${this.props.collective.parent?.slug}/${getCollectiveTypeForUrl(
            this.props.collective,
          )}/${this.props.collective.slug}`
        : `${window.location.origin}/${this.props.collective.slug}`;

      const returnUrl = new URL(`${baseRoute}/donate/success`);
      returnUrl.searchParams.set('OrderId', order.id);
      // Existing behavior: a missing account is written as the string 'undefined'
      returnUrl.searchParams.set(
        'stripeAccount',
        String((stripeData?.stripe as { stripeAccount?: string })?.stripeAccount),
      );

      const queryParams = this.getQueryParams();
      if (queryParams.redirect) {
        returnUrl.searchParams.set('redirect', String(queryParams.redirect));
        if (queryParams.shouldRedirectParent) {
          returnUrl.searchParams.set('shouldRedirectParent', String(queryParams.shouldRedirectParent));
        }
      }

      try {
        // Both are set by the payment step along with the Stripe payment methods
        const paymentIntent = await confirmPayment(
          stripeData?.stripe as Stripe,
          stripeData?.paymentIntentClientSecret as string,
          {
            returnUrl: returnUrl.href,
            elements: stripeData?.elements as StripeElements,
            type: stepPayment.paymentMethod?.type as Parameters<typeof confirmPayment>[2]['type'],
            paymentMethodId: stepPayment.paymentMethod?.data?.stripePaymentMethodId,
          },
        );
        this.setState({ isSubmitted: true, isSubmitting: false });
        // Confirming a bank account without a redirect can leave the payment waiting for microdeposit
        // verification: pass the payment intent to the success page so it can show the instructions.
        const pendingPaymentIntent = isPaymentIntentAwaitingMicrodepositVerification(paymentIntent)
          ? {
              clientSecret: stripeData?.paymentIntentClientSecret,
              stripeAccount: (stripeData?.stripe as { stripeAccount?: string })?.stripeAccount,
            }
          : null;
        return this.handleSuccess(order, pendingPaymentIntent);
      } catch (e) {
        this.setState({
          isSubmitting: false,
          error: (e as Error).message,
          stepPayment: { ...this.state.stepPayment, chargeAttempt: (this.state.stepPayment?.chargeAttempt || 0) + 1 },
        });
      }
    } else if (stripeError) {
      return this.handleStripeError(order, stripeError, email, guestToken);
    } else {
      return this.handleSuccess(order);
    }
  };

  handleError = (message: string | null | undefined = undefined) => {
    track(AnalyticsEvent.CONTRIBUTION_ERROR);
    this.setState({ isSubmitting: false, error: message });
  };

  handleStripeError = async (
    order: OrderResponse['order'],
    stripeError: NonNullable<OrderResponse['stripeError']>,
    email: string,
    guestToken: OrderResponse['guestToken'],
  ): Promise<void> => {
    const { message, account, response } = stripeError;
    if (!response) {
      this.handleError(message);
    } else if (response.paymentIntent) {
      const stripe = await getStripe(undefined, account ?? undefined);
      const result = await stripe!.handleCardAction(response.paymentIntent.client_secret);
      if (result.error) {
        this.handleError(result.error.message);
      } else if (result.paymentIntent && result.paymentIntent.status === 'requires_confirmation') {
        this.setState({ isSubmitting: true, error: null });
        try {
          const response = await this.props.confirmOrder({ variables: { order: { id: order.id }, guestToken } });
          return this.handleOrderResponse(response.data!.confirmOrder, email);
        } catch (e) {
          this.handleError((e as Error).message);
        }
      }
    }
  };

  handleSuccess = async (
    order: OrderResponse['order'],
    pendingPaymentIntent: { clientSecret?: string | null; stripeAccount?: string } | null = null,
  ) => {
    this.setState({ isSubmitted: true, isSubmitting: false });
    this.props.refetchLoggedInUser(); // to update memberships
    const queryParams = this.getQueryParams();
    this.props.onSuccess?.(order);
    // While the bank account awaits verification, stay on the success page so the contributor sees the instructions.
    if (!pendingPaymentIntent && isValidExternalRedirect(queryParams.redirect)) {
      followOrderRedirectUrl(this.props.router, this.props.collective, order, queryParams.redirect, {
        shouldRedirectParent: Boolean(queryParams.shouldRedirectParent),
      });
    } else {
      const email = this.state.stepProfile?.email;
      return this.pushStepRoute('success', {
        replace: false,
        query: {
          OrderId: order.id,
          email,
          /* eslint-disable camelcase */
          payment_intent_client_secret: pendingPaymentIntent?.clientSecret,
          stripeAccount: pendingPaymentIntent?.stripeAccount,
          /* eslint-enable camelcase */
        },
      });
    }
  };

  showError = (error: unknown) => {
    this.setState({ error });
    this.scrollToTop();
  };

  // ---- Getters ----
  getDefaultStepProfile(): ContributionFlowStepProfile {
    const { contributorProfiles } = this.props;
    const profiles = contributorProfiles || [];
    const queryParams = this.getQueryParams();

    // If there's a default profile set in contributeAs, use it
    let contributorProfile: ContributorProfile | undefined;
    if (queryParams.contributeAs && queryParams.contributeAs !== PERSONAL_PROFILE_ALIAS) {
      if (queryParams.contributeAs === INCOGNITO_PROFILE_ALIAS) {
        contributorProfile = profiles.find(({ account: { isIncognito } }) => isIncognito);
      } else if (queryParams.contributeAs === 'me') {
        contributorProfile = profiles.find(({ account: { type } }) => type === AccountType.INDIVIDUAL);
      } else {
        contributorProfile = profiles.find(({ account: { slug } }) => slug === queryParams.contributeAs);
      }
    }

    if (contributorProfile) {
      return contributorProfile.account;
    } else if (profiles[0]?.account) {
      // Otherwise to the logged-in user personal profile, if any
      return profiles[0].account;
    }

    // Otherwise, it's a guest contribution
    return {
      isGuest: true,
      email: queryParams.email || '',
      name: queryParams.name || '',
      legalName: queryParams.legalName || '',
    };
  }

  getPaymentMethod = async () => {
    const { stepPayment, stripe, stripeElements } = this.state;

    if (!stepPayment?.paymentMethod) {
      return null;
    }

    const paymentMethod = pick(stepPayment.paymentMethod, [
      'service',
      'type',
      'manualPaymentProvider',
    ]) as ContributionFlowPaymentMethod;

    // Payment Method already registered
    if (stepPayment.paymentMethod.id) {
      paymentMethod.id = stepPayment.paymentMethod.id;

      // New Credit Card
    } else if (stepPayment.key === NEW_CREDIT_CARD_KEY) {
      // Set by the new card form, which is displayed when this payment method is selected
      const cardElement = stripeElements!.getElement(CardElement);
      const { token } = await stripe!.createToken(cardElement!);
      const pm = stripeTokenToPaymentMethod(token as Parameters<typeof stripeTokenToPaymentMethod>[0]);

      paymentMethod.name = pm.name;
      paymentMethod.isSavedForLater = stepPayment.paymentMethod.isSavedForLater;
      paymentMethod.creditCardInfo = { token: pm.token, ...pm.data };

      // PayPal
    } else if (stepPayment.paymentMethod.service === PAYMENT_METHOD_SERVICE.PAYPAL) {
      const paypalFields = ['token', 'data', 'orderId', 'subscriptionId'];
      paymentMethod.paypalInfo = pick(stepPayment.paymentMethod.paypalInfo, paypalFields);
      // Define the right type (doesn't matter that much today, but make it future proof)
      if (paymentMethod.paypalInfo!.subscriptionId) {
        paymentMethod.type = PAYMENT_METHOD_TYPE.SUBSCRIPTION;
      }
    }

    if (
      stepPayment.paymentMethod.type === PAYMENT_METHOD_TYPE.US_BANK_ACCOUNT ||
      stepPayment.paymentMethod.type === PAYMENT_METHOD_TYPE.SEPA_DEBIT ||
      stepPayment.paymentMethod.type === PAYMENT_METHOD_TYPE.BACS_DEBIT ||
      stepPayment.paymentMethod.type === PAYMENT_METHOD_TYPE.PAYMENT_INTENT
    ) {
      paymentMethod.stripePaymentIntentId = stepPayment.paymentMethod.stripePaymentIntentId;
      paymentMethod.isSavedForLater = stepPayment.paymentMethod.isSavedForLater;
    }

    return paymentMethod;
  };

  getEmailRedirectURL() {
    let currentPath = window.location.pathname;
    if (window.location.search) {
      currentPath = currentPath + window.location.search;
    } else {
      currentPath = `${currentPath}?`;
    }

    return encodeURIComponent(currentPath);
  }

  /** Validate step profile, create new incognito/org if necessary */
  validateStepProfile = async (action?: string) => {
    const { stepProfile, stepDetails, error } = this.state;

    if (error) {
      this.setState({ error: null });
    }

    if (!this.checkFormValidity()) {
      return false;
    }

    // Can only ignore validation if going back
    if (!stepProfile) {
      return action === 'prev';
    } else if (stepProfile.isGuest) {
      if (isCaptchaEnabled() && !stepProfile.captcha) {
        this.setState({
          error: this.props.intl.formatMessage({ defaultMessage: 'Captcha is required.', id: 'Rpq6pU' }),
        });
        window.scrollTo(0, 0);
        return false;
      }
      return validateGuestProfile(stepProfile, stepDetails, this.props.tier, this.props.collective);
    }

    // Check if we're creating a new profile
    if (stepProfile.id === 'incognito') {
      this.setState({ isSubmitting: true });

      try {
        const { data: result } = await this.props.createIncognitoProfile();
        const createdProfile = result!.createIncognitoProfile!;
        await this.props.refetchLoggedInUser();
        this.setState({ stepProfile: createdProfile, isSubmitting: false });
      } catch (error) {
        this.setState({ error: (error as Error).message, isSubmitting: false });
        window.scrollTo(0, 0);
        return false;
      }
    }

    // Check that the contributor is not blocked from contributing to the collective
    const containsRejectedCategories = this.getContributorRejectedCategories(stepProfile);
    if (!isEmpty(containsRejectedCategories)) {
      this.setState({
        stepProfile: { ...this.state.stepProfile, contributorRejectedCategories: containsRejectedCategories },
      });
    }

    return true;
  };

  getContributorRejectedCategories = (account: ContributionFlowStepProfile): string[] => {
    const rejectedCategories = get(this.props.collective, 'settings.moderation.rejectedCategories', []) as string[];
    const contributorCategories = get(account, 'categories', []) as string[];

    if (rejectedCategories.length === 0 || contributorCategories.length === 0) {
      return [];
    }

    // Example:
    // MODERATION_CATEGORIES_ALIASES = ['CASINO_GAMBLING': ['casino', 'gambling'], 'VPN_PROXY': ['vpn', 'proxy']]
    // - when contributorCategories = ['CASINO_GAMBLING'], returns ['CASINO_GAMBLING']
    // - when contributorCategories = ['vpn'] or ['proxy'], returns ['VPN_PROXY']
    const contributorRejectedCategories = Object.keys(MODERATION_CATEGORIES_ALIASES).filter(key => {
      return (
        contributorCategories.includes(key) ||
        intersection(
          MODERATION_CATEGORIES_ALIASES[key as keyof typeof MODERATION_CATEGORIES_ALIASES],
          contributorCategories,
        ).length !== 0
      );
    });

    return intersection(rejectedCategories, contributorRejectedCategories);
  };

  /** Steps component callback  */
  onStepChange = async (step: { name: string }) => {
    this.setState({ showSignIn: false });

    if (!this.state.error) {
      await this.pushStepRoute(step.name);
      this.props.onStepChange?.(step.name);
    }
  };

  /** Navigate to another step, ensuring all route params are preserved */
  pushStepRoute = async (
    stepName: string,
    { query: newQueryParams, replace = false }: { query?: Record<string, unknown>; replace?: boolean } = {},
  ) => {
    // Reset errors if any
    this.setState({ error: null, isNavigating: true });

    // Navigate to the new route
    const { router } = this.props;
    const queryParams = this.getQueryParams();
    const queryHelper = this.getQueryHelper();
    const encodedQueryParams = newQueryParams || queryHelper.encode(queryParams);
    const route = this.getRoute(stepName === 'details' ? '' : stepName);
    const navigateFn = replace ? router.replace : router.push;
    await navigateFn({ pathname: route, query: omitBy(encodedQueryParams, value => !value) }, undefined, {
      shallow: true,
    });
    this.setState({ isNavigating: false });
    this.scrollToTop();

    // Reinitialize form on success
    if (stepName === 'success') {
      this.setState({ isSubmitted: false, isSubmitting: false, stepPayment: null });
    }
  };

  getQueryHelper = () => {
    return this.props.isEmbed ? EmbedContributionFlowUrlQueryHelper : ContributionFlowUrlQueryHelper;
  };

  /** Get the route for the given step. Doesn't include query string. */
  getRoute = (step: string) => {
    const { collective, tier, isEmbed, router } = this.props;
    const verb = router.query.verb || 'donate';
    const stepRoute = !step || step === STEPS.DETAILS ? '' : `/${step}`;
    if (isEmbed) {
      if (tier) {
        return `/embed${getCollectivePageRoute(collective)}/contribute/${tier.slug}-${tier.legacyId}${stepRoute}`;
      } else {
        return `/embed${getCollectivePageRoute(collective)}/donate${stepRoute}`;
      }
    } else if (tier) {
      if (tier.type === 'TICKET' && collective.parent) {
        return `${getCollectivePageRoute(collective)}/order/${tier.legacyId}${stepRoute}`;
      } else {
        // Enforce "contribute" verb for ordering tiers
        return `${getCollectivePageRoute(collective)}/contribute/${tier.slug}-${tier.legacyId}/checkout${stepRoute}`;
      }
    } else if (verb === 'contribute' || verb === 'new-contribute') {
      // Never use `contribute` as verb if not using a tier (would introduce a route conflict)
      return `${getCollectivePageRoute(collective)}/donate${stepRoute}`;
    }

    return `${getCollectivePageRoute(collective)}/${verb}${stepRoute}`;
  };

  getRedirectUrlForSignIn = () => {
    if (typeof window === 'undefined') {
      return undefined;
    } else {
      return `${window.location.pathname}${window.location.search || ''}`;
    }
  };

  scrollToTop = () => {
    if (this.mainContainerRef.current) {
      this.mainContainerRef.current.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo(0, 0);
    }
  };

  // Memoized helpers
  isFixedContribution = memoizeOne(isFixedContribution);
  getTierMinAmount = memoizeOne(getTierMinAmount);
  getApplicableTaxes = memoizeOne(getApplicableTaxes);

  canHavePlatformTips() {
    const { tier, collective } = this.props;
    if (!collective.platformContributionAvailable) {
      return false;
    } else if (!tier) {
      return true;
    } else if (tier.type === TierTypes.TICKET) {
      return false;
    } else if (tier.amountType === AmountTypes.FIXED && !tier.amount?.valueInCents) {
      return false;
    }
    return true;
  }

  checkFormValidity = () => {
    return reportValidityHTML5(this.formRef.current);
  };

  getCurrentStepName = () => {
    return (this.props.router.query.step as string) || STEPS.DETAILS;
  };

  /** Returns the steps list */
  getSteps() {
    const { intl, collective, host, tier, LoggedInUser } = this.props;
    const { stepDetails, stepProfile, stepPayment, stepSummary } = this.state;
    const isFixedContribution = this.isFixedContribution(tier);
    const currency = tier?.amount.currency || collective.currency;
    const minAmount = this.getTierMinAmount(tier, currency);
    const noPaymentRequired = minAmount === 0 && (isFixedContribution || stepDetails?.amount === 0);
    const isStepProfileCompleted = Boolean(
      (stepProfile && LoggedInUser) ||
      (stepProfile?.isGuest && validateGuestProfile(stepProfile, stepDetails, tier, collective)),
    );

    const steps: Array<React.ComponentProps<typeof Steps>['steps'][number] & { label: string }> = [
      {
        name: 'details',
        label: intl.formatMessage(STEP_LABELS.details),
        isCompleted: Boolean(stepDetails),
        validate: () => {
          if (
            !this.checkFormValidity() ||
            !stepDetails ||
            stepDetails.amount < minAmount || // Min amount is per-item, so we don't need to multiply by quantity
            !stepDetails.quantity
          ) {
            return false;
          } else if (!isNil(tier?.availableQuantity) && stepDetails.quantity > tier.availableQuantity) {
            return false;
          } else if (
            stepDetails.amount &&
            stepDetails.platformTip &&
            stepDetails.platformTip / (stepDetails.amount * stepDetails.quantity) >= 0.5
          ) {
            return confirm(
              intl.formatMessage(WARNING_MESSAGES.tipAmountContributionWarning, {
                contributionAmount: formatCurrency(
                  getTotalAmount(stepDetails, stepSummary),
                  currency as Parameters<typeof formatCurrency>[1],
                  {
                    locale: intl.locale,
                  },
                ),
                tipAmount: formatCurrency(stepDetails.platformTip, currency as Parameters<typeof formatCurrency>[1], {
                  locale: intl.locale,
                }),
                accountName: collective.name,
                newLine: '\n',
              }),
            );
          } else {
            return true;
          }
        },
      },
      {
        name: 'profile',
        label: intl.formatMessage(STEP_LABELS.profile),
        isCompleted: isStepProfileCompleted,
        validate: this.validateStepProfile,
      },
    ];

    // Show the summary step only if the order has tax
    if (
      !noPaymentRequired &&
      (this.getApplicableTaxes(
        collective as Parameters<typeof getApplicableTaxes>[0],
        host as Parameters<typeof getApplicableTaxes>[1],
        tier?.type as Parameters<typeof getApplicableTaxes>[2],
      ).length ||
        this.state.forceSummaryStep)
    ) {
      steps.push({
        name: 'summary',
        label: intl.formatMessage(STEP_LABELS.summary),
        isCompleted: Boolean(get(stepSummary, 'isReady', false)),
        validate: async (action?: string) => action === 'prev' || Boolean(get(stepSummary, 'isReady', false)),
      });
    }

    // Hide step payment if using a free tier with fixed price
    if (!noPaymentRequired) {
      steps.push({
        name: 'payment',
        label: intl.formatMessage(STEP_LABELS.payment),
        isCompleted: !stepProfile?.contributorRejectedCategories && stepPayment?.isCompleted,
        validate: async (action?: string) => {
          if (action === 'prev') {
            return true;
          } else if (stepPayment?.isKeyOnly) {
            return false; // Need to redirect to the payment step to load the payment method
          } else if (stepPayment?.key === STRIPE_PAYMENT_ELEMENT_KEY) {
            return Boolean(stepPayment.isCompleted);
          } else {
            const isCompleted = Boolean(noPaymentRequired || stepPayment);
            if (
              !stepProfile!.captcha &&
              isCaptchaEnabled() &&
              !LoggedInUser &&
              stepPayment?.key === NEW_CREDIT_CARD_KEY
            ) {
              this.showError(intl.formatMessage({ defaultMessage: 'Captcha is required.', id: 'Rpq6pU' }));
              return false;
            } else if (isCompleted && stepPayment?.key === NEW_CREDIT_CARD_KEY) {
              return Boolean(stepPayment.paymentMethod?.stripeData?.complete);
            } else {
              return isCompleted;
            }
          }
        },
      });
    }

    return steps;
  }

  getPaypalButtonProps({ currency }: { currency: Currency }) {
    const { stepPayment, stepDetails, stepSummary } = this.state;
    if (stepPayment?.paymentMethod?.service === PAYMENT_METHOD_SERVICE.PAYPAL) {
      const { host, collective, tier } = this.props;
      return {
        host: host,
        collective,
        tier,
        currency: currency,
        style: { size: 'responsive', height: 47 },
        totalAmount: getTotalAmount(stepDetails, stepSummary),
        interval: stepDetails?.interval,
        onClick: () => this.setState({ isSubmitting: true }),
        onCancel: () => this.setState({ isSubmitting: false }),
        onError: (e: Error) => this.setState({ isSubmitting: false, error: e.message }),
        // New callback, used by `PayWithPaypalButton`
        onSuccess: (paypalInfo: NonNullable<ContributionFlowStepPayment['paymentMethod']>['paypalInfo']) => {
          this.setState(
            state => ({
              stepPayment: {
                ...state.stepPayment,
                paymentMethod: {
                  service: PAYMENT_METHOD_SERVICE.PAYPAL,
                  type: PAYMENT_METHOD_TYPE.PAYMENT,
                  paypalInfo,
                },
              },
            }),
            this.submitOrder,
          );
        },
      };
    }
  }

  render() {
    const { collective, host, tier, LoggedInUser, loadingLoggedInUser, isEmbed, error: backendError } = this.props;
    const { error, isSubmitted, isSubmitting, stepDetails, stepSummary, stepProfile, stepPayment } = this.state;
    const isLoading = isSubmitted || isSubmitting;
    const pastEvent = collective.type === CollectiveType.EVENT && isPastEvent(collective);
    const queryParams = this.getQueryParams();
    const currency = tier?.amount.currency || collective.currency;
    const currentStepName = this.getCurrentStepName();

    if (currentStepName === STEPS.SUCCESS) {
      return <ContributionFlowSuccess {...({ collective } as Record<string, unknown>)} />;
    }

    return (
      <Steps
        steps={this.getSteps()}
        currentStepName={currentStepName}
        onStepChange={this.onStepChange}
        onComplete={this.submitOrder}
        delayCompletionCheck={Boolean(loadingLoggedInUser && stepProfile)}
      >
        {({
          steps,
          currentStep,
          lastVisitedStep,
          goNext,
          goBack,
          goToStep,
          prevStep,
          nextStep,
          isValidating,
          isValidStep,
        }) => (
          <Container
            display="flex"
            flexDirection="column"
            alignItems="center"
            justifyContent="center"
            py={[3, 4, 5]}
            mb={4}
            data-cy="cf-content"
            ref={this.mainContainerRef}
          >
            {!this.getQueryParams().hideHeader && (
              <Box px={[2, 3]} mb={4}>
                <ContributionFlowHeader collective={collective} isEmbed={isEmbed} />
              </Box>
            )}
            {!queryParams.hideSteps && (
              <StepsProgressBox mb={3} width={[1.0, 0.8]}>
                <ContributionFlowStepsProgress
                  steps={steps}
                  currentStep={currentStep}
                  lastVisitedStep={lastVisitedStep}
                  goToStep={goToStep}
                  stepProfile={stepProfile}
                  stepDetails={stepDetails}
                  stepPayment={stepPayment}
                  stepSummary={stepSummary}
                  isSubmitted={this.state.isSubmitted}
                  loading={isValidating || isLoading}
                  currency={currency}
                  isFreeTier={this.getTierMinAmount(tier, currency) === 0}
                />
              </StepsProgressBox>
            )}
            {/* main container */}
            {(currentStep.name !== STEPS.DETAILS && loadingLoggedInUser) || !isValidStep ? (
              <Box py={[4, 5]}>
                <Loading />
              </Box>
            ) : currentStep.name === STEPS.PROFILE && !LoggedInUser && this.state.showSignIn ? (
              <SignInToContributeAsAnOrganization
                defaultEmail={stepProfile?.email}
                redirect={this.getRedirectUrlForSignIn()}
                onCancel={() => this.setState({ showSignIn: false })}
              />
            ) : (
              <Grid
                px={[2, 3]}
                gridTemplateColumns={[
                  'minmax(200px, 600px)',
                  null,
                  '0fr minmax(300px, 600px) 1fr',
                  '1fr minmax(300px, 600px) 1fr',
                ]}
              >
                <Box />
                <Box as="form" ref={this.formRef} onSubmit={e => e.preventDefault()} maxWidth="100%">
                  {(error || backendError) && (
                    <MessageBox type="error" withIcon mb={3} data-cy="contribution-flow-error">
                      {/* `backendError` only tells that the payment failed: the details are in a toast */}
                      {formatErrorMessage(this.props.intl, error) ||
                        this.props.intl.formatMessage({ defaultMessage: 'Payment failed', id: 'qV+TFm' })}
                    </MessageBox>
                  )}
                  {pastEvent && (
                    <MessageBox type="warning" withIcon mb={3} data-cy="contribution-flow-warning">
                      {this.props.intl.formatMessage(OTHER_MESSAGES.pastEventWarning)}
                    </MessageBox>
                  )}
                  <ContributionFlowStepContainer
                    collective={collective}
                    tier={tier}
                    mainState={this.state}
                    onChange={(changes: Parameters<ContributionFlowOnChange>[0]) => {
                      // The Stripe form can also give a state updater, which has no `stepPayment` and goes to `setState` as is.
                      // `setState` only replaces the given keys.
                      const data = changes as Pick<ContributionFlowState, keyof ContributionFlowStepsData>;
                      // Clear error when payment method changes
                      if (data.stepPayment && data.stepPayment.key !== this.state.stepPayment?.key) {
                        this.setState({ ...data, error: null }, this.updateRouteFromState);
                      } else {
                        this.setState(data, this.updateRouteFromState);
                      }
                    }}
                    step={currentStep}
                    showPlatformTip={this.canHavePlatformTips()}
                    onNewCardFormReady={({
                      stripe,
                      stripeElements,
                    }: Pick<ContributionFlowState, 'stripe' | 'stripeElements'>) =>
                      this.setState({ stripe, stripeElements })
                    }
                    taxes={this.getApplicableTaxes(
                      collective as Parameters<typeof getApplicableTaxes>[0],
                      host as Parameters<typeof getApplicableTaxes>[1],
                      tier?.type as Parameters<typeof getApplicableTaxes>[2],
                    )}
                    onSignInClick={() => this.setState({ showSignIn: true })}
                    isEmbed={isEmbed}
                    isSubmitting={isValidating || isLoading}
                    disabledPaymentMethodTypes={queryParams.disabledPaymentMethodTypes}
                    hideCreditCardPostalCode={queryParams.hideCreditCardPostalCode}
                    contributorProfiles={this.props.contributorProfiles}
                  />
                  <Box mt={40}>
                    <ContributionFlowButtons
                      goNext={goNext}
                      goBack={queryParams.hideSteps && currentStep.name === STEPS.PAYMENT ? null : goBack} // We don't want to show the back button when linking directly to the payment step with `hideSteps=true`
                      step={currentStep}
                      prevStep={prevStep}
                      nextStep={nextStep}
                      isValidating={isValidating || isLoading}
                      paypalButtonProps={!nextStep ? this.getPaypalButtonProps({ currency }) : null}
                      currency={currency}
                      tier={tier}
                      stepDetails={stepDetails}
                      stepSummary={stepSummary}
                      disabled={this.state.isInitializing || this.state.isNavigating}
                      showPlatformTip={this.canHavePlatformTips()}
                      hostSlug={this.props.collective?.host?.slug}
                    />
                  </Box>
                  {!isEmbed && (
                    <Box textAlign="center" mt={5}>
                      <CollectiveTitleContainer collective={collective} useLink>
                        <FormattedMessage
                          id="ContributionFlow.backToCollectivePage"
                          defaultMessage="Back to {accountName}'s Page"
                          values={{ accountName: collective.name }}
                        />
                      </CollectiveTitleContainer>
                    </Box>
                  )}
                </Box>
                {!queryParams.hideFAQ && (
                  <Box minWidth={[null, '300px']} mt={[4, null, 0]} ml={[0, 3, 4, 5]}>
                    <Box maxWidth={['100%', null, 300]} px={[1, null, 0]}>
                      <SafeTransactionMessage />
                      {currentStepName !== STEPS.SUMMARY && (
                        <Container fontSize="12px" mt={4}>
                          <P fontWeight="500" fontSize="inherit" mb={3}>
                            <FormattedMessage id="ContributionSummary" defaultMessage="Contribution Summary" />
                          </P>
                          <ContributionSummary
                            collective={collective}
                            stepDetails={stepDetails}
                            stepSummary={stepSummary}
                            stepPayment={stepPayment}
                            stepProfile={stepProfile}
                            currency={currency}
                            tier={tier}
                          />
                        </Container>
                      )}
                      <ContributeFAQ collective={collective} mt={4} titleProps={{ mb: 2 }} />
                    </Box>
                  </Box>
                )}
              </Grid>
            )}
          </Container>
        )}
      </Steps>
    );
  }
}

const addCreateIncognitoProfileMutation = graphql<
  Omit<ContributionFlowProps, 'router'>,
  CreateIncognitoProfileMutation,
  CreateIncognitoProfileMutationVariables,
  { createIncognitoProfile?: ContributionFlowProps['createIncognitoProfile'] }
>(
  gql`
    mutation CreateIncognitoProfile {
      createIncognitoProfile {
        id
        name
        slug
        type
        isIncognito
      }
    }
  `,
  {
    name: 'createIncognitoProfile',
  },
);

const addCreateOrderMutation = graphql<
  Omit<ContributionFlowProps, 'router'>,
  CreateOrderMutation,
  CreateOrderMutationVariables,
  { createOrder?: ContributionFlowProps['createOrder'] }
>(
  gql`
    mutation CreateOrder($order: OrderCreateInput!) {
      createOrder(order: $order) {
        ...OrderResponse
      }
    }
    ${orderResponseFragment}
  `,
  {
    name: 'createOrder',
  },
);

const addConfirmOrderMutation = graphql<
  Omit<ContributionFlowProps, 'router'>,
  ConfirmOrderMutation,
  ConfirmOrderMutationVariables,
  { confirmOrder?: ContributionFlowProps['confirmOrder'] }
>(
  gql`
    mutation ConfirmOrder($order: OrderReferenceInput!, $guestToken: String) {
      confirmOrder(order: $order, guestToken: $guestToken) {
        ...OrderResponse
      }
    }
    ${orderResponseFragment}
  `,
  {
    name: 'confirmOrder',
  },
);

export default injectIntl(
  withUser(
    addConfirmOrderMutation(addCreateOrderMutation(addCreateIncognitoProfileMutation(withRouter(ContributionFlow)))),
  ),
);
