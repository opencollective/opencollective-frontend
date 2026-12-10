import type { Stripe } from '@stripe/stripe-js';

import { getEnvVar } from '../env-utils';
import { loadScriptAsync } from '../utils';

const stripeInstances: Record<string, Stripe> = {};

/** Stripe.js could not be downloaded, usually because a browser extension, firewall or network issue blocked it */
export class StripeLoadError extends Error {
  constructor(options?: ErrorOptions) {
    super('Failed to load Stripe.js', options);
    this.name = 'StripeLoadError';
  }
}

export const isStripeLoadError = (error: unknown): error is StripeLoadError =>
  (error as Error)?.name === 'StripeLoadError';

/**
 * Loads the Stripe.js script if needed. Throws a `StripeLoadError` if it fails; calling it again retries.
 */
export const loadStripeJs = async (): Promise<void> => {
  if (typeof window.Stripe === 'undefined') {
    try {
      await loadScriptAsync('https://js.stripe.com/dahlia/stripe.js');
    } catch (e) {
      throw new StripeLoadError({ cause: e });
    }
  }
};

const getStripe = async (token?: string | null, stripeAccount?: string | string[]): Promise<Stripe> => {
  // Next.js query params can be repeated (`string[]`); Stripe only accepts a single account id.
  const stripeAccountId = Array.isArray(stripeAccount) ? stripeAccount[0] : stripeAccount;
  const instanceId = stripeAccountId || 'default';
  if (!stripeInstances[instanceId]) {
    const stripeKey = token || getEnvVar('STRIPE_KEY');
    if (stripeKey) {
      await loadStripeJs();
      // `loadStripeJs` has resolved, so `window.Stripe` is defined
      stripeInstances[instanceId] = window.Stripe!(
        stripeKey,
        stripeAccountId ? { stripeAccount: stripeAccountId } : {},
      );
    } else {
      throw new Error("'STRIPE_KEY' is undefined.");
    }
  }
  return stripeInstances[instanceId]!;
};

/**
 * Convert a stripe token as returned by `createToken` into a PaymentMethod object.
 */
type StripeTokenCard = {
  last4?: string;
  full_name?: string;
  exp_month?: number;
  exp_year?: number;
  brand?: string;
  country?: string;
  funding?: string;
  address_zip?: string | null;
  fingerprint?: string;
};

export const stripeTokenToPaymentMethod = ({ id, card }: { id: string; card: StripeTokenCard }) => {
  return {
    name: card.last4,
    token: id,
    service: 'STRIPE',
    type: 'CREDITCARD',
    data: {
      fullName: card.full_name,
      expMonth: card.exp_month,
      expYear: card.exp_year,
      brand: card.brand,
      country: card.country,
      funding: card.funding,
      zip: card.address_zip,
      fingerprint: card.fingerprint,
    },
  };
};

export { getStripe };
