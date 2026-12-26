import React from 'react';
import { CreditCard } from '@styled-icons/fa-solid/CreditCard';
import { find, get, isNil, isPlainObject, pick, sortBy, uniqBy } from 'lodash-es';
import type { IntlShape, MessageDescriptor } from 'react-intl';
import { defineMessages, FormattedMessage } from 'react-intl';

import { canContributeRecurring, getCollectivePageMetadata } from '../../lib/collective';
import { CollectiveType } from '../../lib/constants/collectives';
import INTERVALS from '../../lib/constants/intervals';
import {
  GQLV2_SUPPORTED_PAYMENT_METHOD_TYPES,
  PAYMENT_METHOD_SERVICE,
  PAYMENT_METHOD_TYPE,
} from '../../lib/constants/payment-methods';
import { TierTypes } from '../../lib/constants/tiers-types';
import { AccountType, PaymentMethodService, PaymentMethodType, TierType } from '../../lib/graphql/types/v2/graphql';
import { getPaymentMethodName } from '../../lib/payment_method_label';
import {
  getPaymentMethodIcon,
  getPaymentMethodMetadata,
  isPaymentMethodDisabled,
} from '../../lib/payment-method-utils';
import { getWebsiteUrl } from '../../lib/utils';
import { getStripePaymentMethodLabel } from '@/lib/stripe/payment-methods';

import CreditCardInactive from '../icons/CreditCardInactive';
import { getManualPaymentProviderIconComponent } from '../manual-payment-provider/ManualPaymentProviderIcon';

import type {
  ContributionFlowCollective,
  ContributionFlowHost,
  ContributionFlowPaymentMethod,
  ContributionFlowSavedPaymentMethod,
  ContributionFlowStepProfile,
  ContributionFlowTier,
  ContributorProfile,
} from './types';

export const NEW_CREDIT_CARD_KEY = 'newCreditCard';
export const STRIPE_PAYMENT_ELEMENT_KEY = 'stripe-payment-element';
const PAYPAL_MAX_AMOUNT = 999999999; // See MAX_VALUE_EXCEEDED https://developer.paypal.com/api/rest/reference/orders/v2/errors/#link-createorder

/*
 **Cannot use contributions for events and "Tickets" tiers, because we need the ticket holder's identity
 */
export const canUseIncognitoForContribution = (tier: Pick<ContributionFlowTier, 'type'> | null | undefined) => {
  return !tier || tier.type !== TierType.TICKET;
};

export const generatePaymentMethodOptions = (
  intl: IntlShape,
  paymentMethods: ContributionFlowSavedPaymentMethod[],
  stepProfile: Pick<ContributionFlowStepProfile, 'host' | 'id' | 'type'>,
  stepDetails: StepDetailsAmounts & { interval?: string },
  stepSummary: StepSummaryAmounts | null | undefined,
  collective: {
    host: Pick<ContributionFlowHost, 'id' | 'legacyId' | 'supportedPaymentMethods' | 'manualPaymentProviders'>;
  },
  disabledPaymentMethodTypes: string[] | undefined,
  paymentIntent?: {
    payment_method_types: string[];
    stripeAccount?: string;
  } | null,
) => {
  const supportedPaymentMethods = get(collective, 'host.supportedPaymentMethods', []) as string[];
  const hostHasManual = supportedPaymentMethods.includes(GQLV2_SUPPORTED_PAYMENT_METHOD_TYPES.BANK_TRANSFER); // TODO: Replace by "Manual" type
  const hostHasPaypal = supportedPaymentMethods.includes(GQLV2_SUPPORTED_PAYMENT_METHOD_TYPES.PAYPAL);
  const hostHasStripe = supportedPaymentMethods.includes(GQLV2_SUPPORTED_PAYMENT_METHOD_TYPES.CREDIT_CARD);
  const totalAmount = getTotalAmount(stepDetails, stepSummary);

  type PaymentMethodOption = {
    id?: string | null;
    key: string;
    title: React.ReactNode;
    subtitle?: React.ReactNode;
    icon?: React.ReactNode;
    disabled?: boolean;
    paymentMethod?: ContributionFlowPaymentMethod;
  };

  // Options built from saved payment methods always have one, unlike the "new payment method" entries added below
  type SavedPaymentMethodOption = PaymentMethodOption & Required<Pick<PaymentMethodOption, 'paymentMethod'>>;

  const paymentMethodsOptions: SavedPaymentMethodOption[] = paymentMethods.map(pm => ({
    id: pm.id,
    key: `pm-${pm.id}`,
    title: getPaymentMethodName(pm as never),
    subtitle: getPaymentMethodMetadata(pm as never, totalAmount),
    icon: getPaymentMethodIcon(pm as never, pm.account),
    disabled: isPaymentMethodDisabled(pm as never, totalAmount),
    paymentMethod: pm,
  }));

  let savedPMs: SavedPaymentMethodOption[] = uniqBy(paymentMethodsOptions, 'id');

  savedPMs = savedPMs.filter(
    ({ paymentMethod }) =>
      paymentMethod.type !== PAYMENT_METHOD_TYPE.COLLECTIVE ||
      collective.host.id === stepProfile.host?.id ||
      collective.host.id === stepProfile.id,
  );

  if (paymentIntent) {
    const allowedStripeTypes = [...paymentIntent.payment_method_types];
    if (allowedStripeTypes.includes('card')) {
      allowedStripeTypes.push('creditcard'); // we store this type as creditcard
    }

    savedPMs = savedPMs.filter(({ paymentMethod }) => {
      if (paymentMethod.service !== PaymentMethodService.STRIPE) {
        return true;
      }

      return (
        // Saved payment methods always have a type
        allowedStripeTypes.includes(paymentMethod.type!.toLowerCase()) &&
        (!paymentMethod.data?.stripeAccount || paymentMethod.data?.stripeAccount === paymentIntent.stripeAccount)
      );
    });
  } else {
    savedPMs = savedPMs.filter(({ paymentMethod }) => {
      if (paymentMethod.service !== PaymentMethodService.STRIPE) {
        return true;
      }

      return paymentMethod.type === PaymentMethodType.CREDITCARD && !paymentMethod.data?.stripeAccount;
    });
  }

  // prepaid budget: limited to a specific host
  const matchesHostCollectiveIdPrepaid = (prepaid: Pick<ContributionFlowPaymentMethod, 'data' | 'limitedToHosts'>) => {
    const hostCollectiveLegacyId = get(collective, 'host.legacyId');
    const prepaidLimitedToHostCollectiveIds = get(prepaid, 'limitedToHosts');
    if (prepaidLimitedToHostCollectiveIds?.length) {
      return find(prepaidLimitedToHostCollectiveIds, { legacyId: hostCollectiveLegacyId });
    } else {
      return prepaid.data?.HostCollectiveId && prepaid.data.HostCollectiveId === hostCollectiveLegacyId;
    }
  };

  // gift card: can be limited to a specific host, see limitedToHosts
  const matchesHostCollectiveId = (giftcard: ContributionFlowPaymentMethod) => {
    const hostCollectiveId = get(collective, 'host.id');
    const giftcardLimitedToHostCollectiveIds = get(giftcard, 'limitedToHosts');
    return find(giftcardLimitedToHostCollectiveIds, { id: hostCollectiveId });
  };

  savedPMs = savedPMs.filter(({ paymentMethod }) => {
    const sourcePaymentMethod = paymentMethod.sourcePaymentMethod || paymentMethod;
    const sourceType = sourcePaymentMethod.type;

    const isGiftCard = paymentMethod.type === PAYMENT_METHOD_TYPE.GIFTCARD;
    const isSourcePrepaid = sourceType === PAYMENT_METHOD_TYPE.PREPAID;
    const isSourceCreditCard = sourceType === PAYMENT_METHOD_TYPE.CREDITCARD;

    if (disabledPaymentMethodTypes?.includes(paymentMethod.type!)) {
      return false;
    } else if (isGiftCard && paymentMethod.limitedToHosts) {
      return matchesHostCollectiveId(paymentMethod);
    } else if (isSourcePrepaid) {
      return matchesHostCollectiveIdPrepaid(sourcePaymentMethod);
    } else if (!hostHasStripe && isSourceCreditCard) {
      return false;
    } else {
      return true;
    }
  });

  // Put disabled PMs at the end
  const uniquePMs: PaymentMethodOption[] = sortBy(savedPMs, ['disabled', 'paymentMethod.providerType', 'id']);

  const balanceOnlyCollectiveTypes = [
    CollectiveType.COLLECTIVE,
    CollectiveType.EVENT,
    CollectiveType.PROJECT,
    CollectiveType.FUND,
  ];

  // adding payment methods
  if (
    !balanceOnlyCollectiveTypes.includes(stepProfile.type as Parameters<typeof balanceOnlyCollectiveTypes.includes>[0])
  ) {
    if (paymentIntent) {
      let availableMethodLabels = paymentIntent.payment_method_types.map(method =>
        getStripePaymentMethodLabel(intl, method),
      );

      if (availableMethodLabels.length > 3) {
        availableMethodLabels = [...availableMethodLabels.slice(0, 3), 'etc'];
      }

      const title = (
        <FormattedMessage
          defaultMessage="New payment method: {methods}"
          id="jwtunf"
          values={{ methods: availableMethodLabels.join(', ') }}
        />
      );

      uniquePMs.unshift({
        key: STRIPE_PAYMENT_ELEMENT_KEY,
        title: title,
        icon: <CreditCard color="#c9ced4" size={'1.5em'} />,
        paymentMethod: {
          service: PAYMENT_METHOD_SERVICE.STRIPE,
          type: (PAYMENT_METHOD_TYPE as Record<string, string>).STRIPE_ELEMENTS,
        },
      });
    }

    const paymentIntentIncludesCard = paymentIntent && paymentIntent.payment_method_types.includes('card');

    if (hostHasStripe && !paymentIntentIncludesCard) {
      // New credit card
      uniquePMs.push({
        key: NEW_CREDIT_CARD_KEY,
        title: <FormattedMessage id="contribute.newcreditcard" defaultMessage="New credit/debit card" />,
        icon: <CreditCardInactive />,
      });
    }

    // Paypal
    if (hostHasPaypal && !disabledPaymentMethodTypes?.includes(PAYMENT_METHOD_TYPE.PAYMENT)) {
      const isDisabled = totalAmount > PAYPAL_MAX_AMOUNT;
      uniquePMs.push({
        key: 'paypal',
        title: 'PayPal',
        disabled: isDisabled,
        subtitle: isDisabled ? 'Maximum amount exceeded' : null,
        paymentMethod: {
          service: PAYMENT_METHOD_SERVICE.PAYPAL,
          type: PAYMENT_METHOD_TYPE.PAYMENT,
        },
        icon: getPaymentMethodIcon({ service: PAYMENT_METHOD_SERVICE.PAYPAL, type: PAYMENT_METHOD_TYPE.PAYMENT }),
      });
    }

    // Manual payment providers
    const manualPaymentProviders = get(collective, 'host.manualPaymentProviders', []) as NonNullable<
      ContributionFlowHost['manualPaymentProviders']
    >;
    if (
      hostHasManual &&
      Array.isArray(manualPaymentProviders) &&
      manualPaymentProviders.length > 0 &&
      stepDetails['interval'] === INTERVALS.oneTime &&
      !disabledPaymentMethodTypes?.includes(PAYMENT_METHOD_TYPE.MANUAL)
    ) {
      manualPaymentProviders.forEach(provider => {
        // The flow query does not select `type`, so bank transfers without a custom icon get the fallback one
        const Icon = getManualPaymentProviderIconComponent(
          provider as typeof provider & Pick<Parameters<typeof getManualPaymentProviderIconComponent>[0], 'type'>,
        )!; // Never null, as there is a default fallback icon
        uniquePMs.push({
          key: `custom-${provider.id}`,
          title: provider.name,
          paymentMethod: {
            service: PAYMENT_METHOD_SERVICE.OPENCOLLECTIVE,
            type: PAYMENT_METHOD_TYPE.MANUAL,
            manualPaymentProvider: { id: provider.id },
          },
          icon: <Icon className="h-5 w-5" />,
          subtitle: (
            <FormattedMessage
              id="NewContributionFlow.customPaymentInstructions"
              defaultMessage="Instructions to complete payment will be given on the next page."
            />
          ),
        });
      });
    }
  }

  return uniquePMs;
};

type StepDetailsAmounts = { quantity?: number; amount?: number; platformTip?: number | null };
type StepSummaryAmounts = { amount?: number };

export const getTotalAmount = (
  stepDetails: StepDetailsAmounts | null | undefined,
  stepSummary: StepSummaryAmounts | null | undefined = null,
) => {
  const quantity = get(stepDetails, 'quantity', 1);
  const amount = get(stepDetails, 'amount', 0);
  const taxAmount = get(stepSummary, 'amount', 0);
  const platformFeeAmount = get(stepDetails, 'platformTip', 0);
  return quantity * amount + (platformFeeAmount ?? 0) + taxAmount;
};

export const getGQLV2AmountInput = (
  valueInCents: number | null | undefined,
  defaultValue: number | null | undefined,
) => {
  if (valueInCents) {
    return { valueInCents };
  } else if (typeof defaultValue === 'number') {
    return { valueInCents: defaultValue };
  } else {
    return defaultValue;
  }
};

type MetadataAccount = Pick<ContributionFlowCollective, 'slug' | 'type' | 'isActive' | 'parent'> & {
  name?: string | null;
};

type MetadataTier = Pick<ContributionFlowTier, 'id' | 'slug'>;

const getCanonicalURL = (collective: MetadataAccount, tier: MetadataTier | null | undefined) => {
  if (!tier) {
    return `${getWebsiteUrl()}/${collective.slug}/donate`;
  } else if (collective.type === CollectiveType.EVENT) {
    const parentSlug = get(collective.parent, 'slug', collective.slug);
    return `${getWebsiteUrl()}/${parentSlug}/events/${collective.slug}/order/${tier.id}`;
  } else {
    return `${getWebsiteUrl()}/${collective.slug}/contribute/${tier.slug}-${tier.id}/checkout`;
  }
};

const PAGE_META_MSGS: Record<'collectiveTitle' | 'eventTitle', MessageDescriptor> = defineMessages({
  collectiveTitle: {
    id: 'CreateOrder.Title',
    defaultMessage: 'Contribute to {collective}',
  },
  eventTitle: {
    id: 'CreateOrder.TitleForEvent',
    defaultMessage: 'Order tickets for {event}',
  },
});

export const getContributionFlowMetadata = (
  intl: IntlShape,
  account: MetadataAccount | null | undefined,
  tier: MetadataTier | null | undefined,
) => {
  const baseMetadata = getCollectivePageMetadata(account);
  if (!account) {
    return { ...baseMetadata, title: 'Contribute' };
  }

  return {
    ...baseMetadata,
    canonicalURL: getCanonicalURL(account, tier),
    noRobots: !account.isActive,
    title:
      account.type === CollectiveType.EVENT
        ? intl.formatMessage(PAGE_META_MSGS.eventTitle, { event: account.name })
        : intl.formatMessage(PAGE_META_MSGS.collectiveTitle, { collective: account.name }),
  };
};

export const isSupportedInterval = (
  collective: Parameters<typeof canContributeRecurring>[0],
  tier: { interval?: string | null } | null | undefined,
  user: Parameters<typeof canContributeRecurring>[1] | null | undefined,
  interval: string | null | undefined,
) => {
  // Interval must be set
  if (!interval) {
    return false;
  }

  // Enforce for fixed interval tiers
  const isFixedInterval = tier?.interval && tier.interval !== INTERVALS.flexible;
  if (isFixedInterval && tier!.interval !== interval) {
    return false;
  }

  // If not fixed, one time is always supported
  if (interval === INTERVALS.oneTime) {
    return true;
  }

  // Enforce for recurring
  return canContributeRecurring(collective, user);
};

const getTotalYearlyAmount = (stepDetails: StepDetailsAmounts & { interval?: string | null }) => {
  const totalAmount = getTotalAmount(stepDetails);
  return totalAmount && stepDetails?.interval === INTERVALS.month ? totalAmount * 12 : totalAmount;
};

export const INCOGNITO_ID = 'incognito';

/** Same rule as the API and the profile Info page: legal names must have at least 5 characters, trimmed */
const LEGAL_NAME_MIN_LENGTH = 5;

/** HTML `pattern` for `LEGAL_NAME_MIN_LENGTH` characters once trimmed. Unlike `minLength`, it also applies to prefilled values */
export const LEGAL_NAME_PATTERN = `\\s*\\S.{${LEGAL_NAME_MIN_LENGTH - 2},}\\S\\s*`;

/** Counts characters (code points), like `LEGAL_NAME_PATTERN` (compiled with the `v` flag) and the API, not UTF-16 units */
export const isValidLegalName = (legalName: string | null | undefined): boolean =>
  Boolean(legalName) && Array.from(legalName!.trim()).length >= LEGAL_NAME_MIN_LENGTH;

export const getLegalNameMinLengthMessage = (intl: IntlShape): string =>
  intl.formatMessage(
    { defaultMessage: 'Your legal name must have at least {count} characters.', id: '/JLbij' },
    { count: LEGAL_NAME_MIN_LENGTH },
  );

/** A legal name was entered but is too short. Empty values are handled by `required`. */
export const isLegalNameTooShort = (legalName: string | null | undefined): boolean =>
  Boolean(legalName?.trim()) && !isValidLegalName(legalName);

/**
 * Same rule as the API (`locationHasAddress`): a non-blank formatted address, or at least one non-blank structured
 * value. The country alone is not an address.
 */
export const locationHasAddress = (
  location: { country?: string | null; address?: string | null; structured?: object | null } | null | undefined,
): boolean =>
  Boolean(location?.address?.trim()) ||
  (isPlainObject(location?.structured) &&
    Object.values(location!.structured as object).some(value => !isNil(value) && String(value).trim() !== ''));

/**
 * Get the required information for the current contribution based on Host policies and total contributed to host
 * @returns {{ legalName?: boolean, address?: boolean }}
 */
export const getRequiredInformation = (
  stepProfile: Pick<ContributionFlowStepProfile, 'id' | 'host'> | null | undefined,
  stepDetails: StepDetailsAmounts & { interval?: string | null },
  collective:
    | (Partial<Pick<ContributionFlowCollective, 'policies'>> & { host: Pick<ContributionFlowHost, 'id'> })
    | null
    | undefined,
  profiles: Array<
    { account: Pick<ContributionFlowStepProfile, 'id' | 'type'> } & Partial<
      Pick<ContributorProfile, 'totalContributedToHost'>
    >
  > = [],
  tier: Pick<ContributionFlowTier, 'requireAddress' | 'type'> | null | undefined,
) => {
  const isContributingFromSameHost =
    stepProfile?.host?.id === collective?.host.id || stepProfile?.id === collective?.host.id;
  if (isContributingFromSameHost) {
    return { address: false, legalName: false };
  }

  let totalAmount = getTotalYearlyAmount(stepDetails);
  const selectedProfile =
    stepProfile?.id === INCOGNITO_ID
      ? // If this is a new incognito profile, apply existing Individual account contribution value
        profiles.find(p => p.account.type === AccountType.INDIVIDUAL)
      : profiles.find(p => p.account.id === stepProfile?.id);

  if (selectedProfile) {
    totalAmount += selectedProfile.totalContributedToHost?.valueInCents || 0;
  }

  const thresholds = collective?.policies?.CONTRIBUTOR_INFO_THRESHOLDS;
  return {
    legalName:
      tier?.requireAddress ||
      tier?.type === TierTypes.TICKET ||
      (!isNil(thresholds?.legalName) && totalAmount >= thresholds!.legalName!),
    address: tier?.requireAddress || (!isNil(thresholds?.address) && totalAmount >= thresholds!.address!),
  };
};

export function getGuestInfoFromStepProfile<
  T extends { email?: unknown; name?: unknown; legalName?: unknown; location?: unknown; captcha?: unknown },
>(stepProfile: T) {
  return pick(stepProfile, ['email', 'name', 'legalName', 'location', 'captcha']);
}
