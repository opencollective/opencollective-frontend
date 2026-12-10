import React from 'react';
import { ApolloError, useApolloClient } from '@apollo/client';
import type { SetupIntent, Stripe } from '@stripe/stripe-js';

import { gql } from '../graphql/helpers';
import type { AccountReferenceInput, SetupIntent as GraphQLSetupIntent } from '../graphql/types/v2/graphql';

import { loadStripeJs } from './index';

const createSetupIntentMutation = gql`
  mutation CreateSetupIntent($host: AccountReferenceInput!, $account: AccountReferenceInput!) {
    createSetupIntent(host: $host, account: $account) {
      id
      setupIntentClientSecret
      stripeAccount
      stripeAccountPublishableSecret
    }
  }
`;

type UseSetupIntentOptions = {
  account: AccountReferenceInput;
  host: AccountReferenceInput;
  skip?: boolean;
};

export type StripeSetupIntent = SetupIntent & { stripeAccount: string };

export default function useSetupIntent({
  account,
  host,
  skip,
}: UseSetupIntentOptions): [StripeSetupIntent | null, Stripe | null, boolean, Error | null] {
  const apolloClient = useApolloClient();
  const [error, setError] = React.useState<Error | null>(null);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [stripe, setStripe] = React.useState<Stripe | null>(null);
  const [setupIntent, setSetupIntent] = React.useState<StripeSetupIntent | null>(null);

  React.useEffect(() => {
    let isActive = true; // False once `skip` changes, so a late load failure doesn't overwrite the newer request's state
    async function load() {
      try {
        await loadStripeJs();
      } catch (e) {
        if (isActive) {
          setError(e as Error);
          setLoading(false);
        }
        return;
      }

      const createSetupIntentResp = await apolloClient.mutate<{ createSetupIntent: GraphQLSetupIntent }>({
        mutation: createSetupIntentMutation,

        variables: {
          account,
          host,
        },
        errorPolicy: 'all',
      });

      // `undefined > 0` is false
      if ((createSetupIntentResp.errors?.length as number) > 0) {
        setError(new ApolloError({ graphQLErrors: createSetupIntentResp.errors }));
        setLoading(false);
        return;
      }

      const { setupIntentClientSecret, stripeAccountPublishableSecret, stripeAccount } =
        createSetupIntentResp.data?.createSetupIntent ?? ({} as Partial<GraphQLSetupIntent>);
      // `loadStripeJs` has resolved, so `window.Stripe` is defined. Stripe throws on a missing key or secret.
      const stripe = window.Stripe!(stripeAccountPublishableSecret!, stripeAccount ? { stripeAccount } : {});
      setStripe(stripe);

      try {
        const setupIntentResult = await stripe.retrieveSetupIntent(setupIntentClientSecret!);
        if (setupIntentResult.error) {
          setError(new Error('Setup Intent Retrieve error', { cause: setupIntentResult.error }));
        } else {
          (setupIntentResult.setupIntent as StripeSetupIntent).stripeAccount = stripeAccount!;
          setSetupIntent(setupIntentResult.setupIntent as StripeSetupIntent);
        }
      } catch (e) {
        setError(e as Error);
      } finally {
        setLoading(false);
      }
    }

    if (skip) {
      return;
    }

    setLoading(true);
    load();

    return () => {
      isActive = false;
      setLoading(false);
      setError(null);
      setSetupIntent(null);
      setStripe(null);
    };
  }, [skip]);

  return [setupIntent, stripe, loading, error];
}
