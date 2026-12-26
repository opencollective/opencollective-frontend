import React from 'react';
import { ApolloError, useApolloClient } from '@apollo/client';
import type { PaymentIntent, Stripe } from '@stripe/stripe-js';

import { gql } from '../graphql/helpers';
import type {
  AccountReferenceInput,
  ContributionFrequency,
  ExpenseReferenceInput,
  GuestInfoInput,
} from '../graphql/types/v2/graphql';

import { loadStripeJs } from './index';

const createStripePaymentIntentMutation = gql`
  mutation CreateStripePaymentIntent($stripePaymentIntent: StripePaymentIntentInput!, $guestInfo: GuestInfoInput) {
    stripePaymentIntent: createStripePaymentIntent(stripePaymentIntent: $stripePaymentIntent, guestInfo: $guestInfo) {
      id
      paymentIntentClientSecret
      stripeAccount
      stripeAccountPublishableSecret
    }
  }
`;

const createExpenseStripePaymentIntentMutation = gql`
  mutation CreateExpenseStripePaymentIntent($expense: ExpenseReferenceInput!) {
    stripePaymentIntent: createExpenseStripePaymentIntent(expense: $expense) {
      id
      paymentIntentClientSecret
      stripeAccount
      stripeAccountPublishableSecret
    }
  }
`;

type UsePaymentIntentOptions = {
  chargeAttempt?: number;
  amount?: { valueInCents: number; currency: string };
  fromAccount?: AccountReferenceInput;
  guestInfo?: GuestInfoInput;
  toAccount?: AccountReferenceInput;
  skip?: boolean;
  frequency?: ContributionFrequency;
  expense?: ExpenseReferenceInput;
};

export type StripePaymentIntent = PaymentIntent & { stripeAccount: string };

export default function usePaymentIntent({
  chargeAttempt,
  amount,
  fromAccount,
  guestInfo,
  toAccount,
  skip,
  frequency,
  expense,
}: UsePaymentIntentOptions): [StripePaymentIntent | null, Stripe | null, boolean, Error | null] {
  const apolloClient = useApolloClient();
  const [error, setError] = React.useState<Error | null>(null);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [stripe, setStripe] = React.useState<Stripe | null>(null);
  const [paymentIntent, setPaymentIntent] = React.useState<StripePaymentIntent | null>(null);

  const abort = React.useRef(new AbortController());

  React.useEffect(() => {
    async function load() {
      const abortController = (abort.current = new AbortController());
      try {
        await loadStripeJs();
        const createPaymentIntentResp = await apolloClient.mutate({
          mutation: expense ? createExpenseStripePaymentIntentMutation : createStripePaymentIntentMutation,
          context: { fetchOptions: { signal: abort.current.signal } },
          variables: expense
            ? {
                expense,
              }
            : {
                stripePaymentIntent: {
                  amount,
                  fromAccount,
                  toAccount,
                  frequency,
                },
                guestInfo,
              },
          errorPolicy: 'all',
        });

        // `undefined > 0` is false
        if (!abortController.signal.aborted && (createPaymentIntentResp.errors?.length as number) > 0) {
          setError(new ApolloError({ graphQLErrors: createPaymentIntentResp.errors }));
          setLoading(false);
          return;
        }

        const { paymentIntentClientSecret, stripeAccountPublishableSecret, stripeAccount } =
          createPaymentIntentResp.data?.stripePaymentIntent ?? {};

        // `loadStripeJs` has resolved, so `window.Stripe` is defined
        const stripe: Stripe & { stripeAccount?: string; stripeAccountPublishableSecret?: string } = window.Stripe!(
          stripeAccountPublishableSecret,
          stripeAccount ? { stripeAccount } : {},
        );
        stripe['stripeAccount'] = stripeAccount;
        stripe['stripeAccountPublishableSecret'] = stripeAccountPublishableSecret;

        const paymentIntentResult = await stripe.retrievePaymentIntent(paymentIntentClientSecret);
        if (abortController.signal.aborted) {
          return;
        }
        if (paymentIntentResult.error) {
          setError(new Error('Payment Intent Retrieve error', { cause: paymentIntentResult.error }));
        } else {
          (paymentIntentResult.paymentIntent as StripePaymentIntent).stripeAccount = stripeAccount;
          setPaymentIntent(paymentIntentResult.paymentIntent as StripePaymentIntent);
        }
        setStripe(stripe);
      } catch (e) {
        const error = e as Error & { networkError?: Error };
        if (!abortController.signal.aborted && error.networkError?.name !== 'AbortError') {
          setError(error);
        }
      } finally {
        if (!abortController.signal.aborted) {
          setLoading(false);
        }
      }
    }

    if (skip) {
      return;
    }

    // If this hook is called again during component rerender and we still have a in-flight payment intent, abort it.
    // Without the abort controller, we can get another payment intent created for a previous render that will be unused
    // and will make the form render again with the setStripe, setPaymentIntent state changes. This also prevents generating
    // too many incomplete payment intents on stripe
    if (!abort.current.signal.aborted) {
      abort.current.abort();
    }

    setLoading(true);
    load();

    return () => {
      setLoading(false);
      setError(null);
      setPaymentIntent(null);
      setStripe(null);
    };
  }, [skip, guestInfo?.captcha?.token, chargeAttempt, expense?.id, expense?.legacyId]);

  return [paymentIntent, stripe, loading, error];
}
