import type { Stripe, StripeElements } from '@stripe/stripe-js';

import type {
  ContributionFlowAccountQuery,
  ContributionFlowHostFieldsFragment,
  ContributionFlowPaymentMethodsQuery,
  Currency,
  PaymentMethodInput,
} from '../../lib/graphql/types/v2/graphql';

import type { PlatformTipOption } from './PlatformTipContainer';

type QueriedAccount = NonNullable<ContributionFlowAccountQuery['account']>;
/** `Event` has all the fields that the query only selects on some account types */
type QueriedEvent = Extract<QueriedAccount, { __typename?: 'Event' }>;

/** The account receiving the contribution */
export type ContributionFlowCollective = QueriedAccount &
  Partial<
    Pick<QueriedEvent, 'parent' | 'platformContributionAvailable' | 'endsAt' | 'contributors' | 'contributionPolicy'>
  > & {
    /** The schema allows a missing name, but accounts have one */
    name: string;
    /** The pages show `ContributionBlocker` instead of the flow when there is no host */
    host: ContributionFlowHost;
  };

export type ContributionFlowHost = ContributionFlowHostFieldsFragment;

export type ContributionFlowTier = NonNullable<ContributionFlowAccountQuery['tier']>;

type QueriedProfile = NonNullable<NonNullable<ContributionFlowAccountQuery['me']>['contributorProfiles'][number]>;

/** An account the user can contribute as. The API always gives the account. */
export type ContributorProfile = Omit<QueriedProfile, 'account'> & {
  account: NonNullable<QueriedProfile['account']>;
};

type IndividualProfile = Extract<ContributorProfile['account'], { __typename?: 'Individual' }>;
type HostedProfile = Extract<ContributorProfile['account'], { __typename?: 'Collective' }>;

export type ContributionFlowStepDetails = {
  quantity: number;
  interval: string;
  amount: number;
  /** `null` when the custom amount is cleared */
  platformTip: number | null;
  platformTipOption: PlatformTipOption;
  isNewPlatformTip: boolean;
  currency: Currency;
  customData?: Record<string, unknown>;
};

/** The profile used to contribute: an existing account, a new incognito profile or a guest */
export type ContributionFlowStepProfile = Partial<
  Pick<
    IndividualProfile,
    'slug' | 'type' | 'name' | 'legalName' | 'imageUrl' | 'isIncognito' | 'email' | 'isGuest' | 'location'
  >
> & {
  /** `incognito` for a profile that is not created yet */
  id?: string | number;
  host?: Partial<NonNullable<HostedProfile['host']>> | null;
  /** Result of the captcha form */
  captcha?: { token?: string; provider?: string };
  contributorRejectedCategories?: string[];
  /** Read by the flow, but not selected by any of its queries */
  categories?: string[];
  /** Read by the flow, but not selected by any of its queries */
  settings?: { VAT?: { number?: string } } | null;
};

export type ContributionFlowSavedPaymentMethod = NonNullable<
  NonNullable<NonNullable<ContributionFlowPaymentMethodsQuery['account']>['paymentMethods']>[number]
>;

/** A saved payment method, or the one being set up */
export type ContributionFlowPaymentMethod = Partial<Omit<ContributionFlowSavedPaymentMethod, 'service' | 'type'>> &
  Pick<
    PaymentMethodInput,
    'manualPaymentProvider' | 'isSavedForLater' | 'stripePaymentIntentId' | 'creditCardInfo' | 'paypalInfo'
  > & {
    // The values of the `PaymentMethodService` and `PaymentMethodType` enums, also set from the string constants
    service?: string | null;
    type?: string | null;
    /** State of the card form */
    stripeData?: { complete?: boolean };
  };

export type ContributionFlowStepPayment = {
  key?: string;
  isKeyOnly?: boolean;
  isCompleted?: boolean;
  stripeData?: { stripe?: Stripe | null; paymentIntentClientSecret?: string | null; elements?: StripeElements | null };
  chargeAttempt?: number;
  paymentMethod?: ContributionFlowPaymentMethod;
};

/** Tax information collected by the summary step */
export type ContributionFlowStepSummary = {
  isReady?: boolean;
  taxType?: string;
  percentage?: number;
  amount?: number;
  countryISO?: string | null;
  number?: string | null;
};

export type ContributionFlowStepsData = {
  stepDetails: ContributionFlowStepDetails;
  stepProfile: ContributionFlowStepProfile | null;
  stepPayment: ContributionFlowStepPayment | null;
  stepSummary: ContributionFlowStepSummary | null;
};

/** Callback used by the steps to update the flow state. Only the given steps are replaced. */
export type ContributionFlowOnChange = (
  data: Partial<ContributionFlowStepsData> | ((state: ContributionFlowStepsData) => Partial<ContributionFlowStepsData>),
) => void;
