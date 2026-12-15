import React from 'react';
import type { QueryResult } from '@apollo/client';
import { useQuery } from '@apollo/client';
import type { Stripe } from '@stripe/stripe-js';
import { render, screen } from '@testing-library/react';

import type { StripePaymentIntent } from '../../lib/stripe/usePaymentIntent';
import usePaymentIntent from '../../lib/stripe/usePaymentIntent';
import { withRequiredProviders } from '../../test/providers';

import { PayExpenseWithStripe } from './PayExpenseWithStripe';

jest.mock('@apollo/client', () => ({ ...jest.requireActual('@apollo/client'), useQuery: jest.fn() }));
jest.mock('../../lib/stripe/usePaymentIntent', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('@stripe/react-stripe-js', () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('../contribution-flow/PayWithStripe', () => ({
  PayWithStripeForm: () => <div>Stripe payment element</div>,
}));

const paymentIntent = {
  id: 'pi_1',
  client_secret: 'secret',
  payment_method_types: ['card'],
  stripeAccount: 'acct_1',
} as Partial<StripePaymentIntent> as StripePaymentIntent;
const stripe = { _stripeObjId: 'stripe-1' } as Partial<Stripe> as Stripe;

const mockPaymentIntent = (loadedStripe: Stripe | null) => {
  jest.mocked(usePaymentIntent).mockReturnValue([paymentIntent, loadedStripe, false, null]);
};

const mockPaymentMethods = (paymentMethods: unknown[]) => {
  jest.mocked(useQuery).mockReturnValue({
    loading: false,
    data: { account: { id: 'account-1', paymentMethods } },
  } as Partial<QueryResult> as QueryResult);
};

const renderPay = () =>
  render(
    withRequiredProviders(
      <PayExpenseWithStripe
        expense={
          { id: 'expense-1', legacyId: 1, type: 'INVOICE', account: { slug: 'collective' } } as React.ComponentProps<
            typeof PayExpenseWithStripe
          >['expense']
        }
        onSuccess={jest.fn()}
      />,
    ),
  );

const card = (overrides = {}) => ({
  id: 'pm-1',
  name: '4242',
  data: { brand: 'visa', last4: '4242', expMonth: 12, expYear: 2030 },
  service: 'STRIPE',
  type: 'CREDITCARD',
  ...overrides,
});

describe('PayExpenseWithStripe', () => {
  beforeEach(() => {
    mockPaymentMethods([]);
  });

  it('waits for Stripe.js before displaying the pay button', () => {
    mockPaymentIntent(null);
    renderPay();
    expect(screen.queryByRole('button', { name: 'Pay' })).not.toBeInTheDocument();
  });

  it('displays the pay button once Stripe.js and the payment intent are loaded', () => {
    mockPaymentIntent(stripe);
    renderPay();
    expect(screen.getByRole('button', { name: 'Pay' })).toBeInTheDocument();
  });

  it('only lists the saved payment methods that have an id and a type', () => {
    mockPaymentIntent(stripe);
    mockPaymentMethods([card(), card({ id: null }), card({ id: 'pm-3', type: null })]);
    renderPay();
    expect(screen.getAllByRole('radio')).toHaveLength(2); // The saved card and "New"
  });
});
