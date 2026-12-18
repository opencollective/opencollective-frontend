import '@testing-library/jest-dom';

const mockRouter: { query: Record<string, string> } = { query: {} };

jest.mock('next/router', () => ({
  __esModule: true,
  default: { push: jest.fn() },
  withRouter: (Component: any) => Component,
  useRouter: () => mockRouter,
}));

const mockAddPaymentMethod = jest.fn();
const mockQueryResult: { data: unknown } = { data: undefined };
const mockPickerOption: { current: unknown } = { current: null };

jest.mock('@apollo/client', () => ({
  __esModule: true,
  ...jest.requireActual('@apollo/client'),
  useQuery: () => ({ data: mockQueryResult.data, loading: false }),
  useMutation: () => [mockAddPaymentMethod, { loading: false }],
}));

jest.mock('./recurring-contributions/UpdatePaymentMethodPopUp', () => ({
  __esModule: true,
  useUpdatePaymentMethod: () => ({ updatePaymentMethod: jest.fn() }),
}));

jest.mock('./orders/PaymentMethodPicker', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    __esModule: true,
    default: function MockPaymentMethodPicker({ onChange }: { onChange: (option: unknown) => void }) {
      useEffect(() => {
        if (mockPickerOption.current) {
          onChange(mockPickerOption.current);
        }
      }, [onChange]);
      return null;
    },
  };
});
jest.mock('./PayWithPaypalButton', () => ({ __esModule: true, default: () => null }));

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { ThemeProvider } from 'styled-components';

import theme from '../lib/theme';

import EditOrderModal from './EditOrderModal';

const STORAGE_KEY = 'oc-edit-order-pending-stripe-setup';

const order = {
  id: 'order-1',
  status: 'ACTIVE',
  frequency: 'MONTHLY',
  totalAmount: { valueInCents: 1000, currency: 'USD' },
  toAccount: { slug: 'test-collective', name: 'Test Collective' },
  paymentMethod: { id: 'pm-1', name: 'Card', type: 'CREDIT_CARD' },
};

const returnQuery = {
  orderId: 'order-1',
  stripeAccount: 'acct_host',
  setup_intent: 'seti_123', // eslint-disable-line camelcase
  redirect_status: 'succeeded', // eslint-disable-line camelcase
  action: 'editPaymentMethod',
};

const renderModal = () =>
  render(
    <IntlProvider locale="en">
      <ThemeProvider theme={theme}>
        <EditOrderModal open setOpen={jest.fn()} order={order} accountSlug="test-user" action="editPaymentMethod" />
      </ThemeProvider>
    </IntlProvider>,
  );

describe('EditOrderModal - editPaymentMethod return from Stripe', () => {
  beforeEach(() => {
    mockAddPaymentMethod.mockReset();
    mockAddPaymentMethod.mockResolvedValue({
      data: { addStripePaymentMethodFromSetupIntent: { id: 'pm-new', name: 'Card', type: 'CREDIT_CARD' } },
    });
    mockRouter.query = { ...returnQuery };
    mockQueryResult.data = undefined;
    mockPickerOption.current = null;
    window.sessionStorage.clear();
  });

  it('does not finalize a payment method setup that was not started in this browser', async () => {
    renderModal();
    // Let effects settle
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(mockAddPaymentMethod).not.toHaveBeenCalled();
  });

  it('finalizes the payment method setup started in this browser', async () => {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ setupIntentId: 'seti_123', stripeAccount: 'acct_host', orderId: 'order-1' }),
    );
    renderModal();
    await waitFor(() => expect(mockAddPaymentMethod).toHaveBeenCalledTimes(1));
    expect(mockAddPaymentMethod).toHaveBeenCalledWith({
      variables: {
        setupIntent: { id: 'seti_123', stripeAccount: 'acct_host' },
        account: { slug: 'test-user' },
      },
    });
  });

  it('does not finalize a setup that differs from the one started in this browser', async () => {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ setupIntentId: 'seti_other', stripeAccount: 'acct_host', orderId: 'order-1' }),
    );
    renderModal();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(mockAddPaymentMethod).not.toHaveBeenCalled();
  });

  it('does not finalize a setup started on another Stripe account', async () => {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ setupIntentId: 'seti_123', stripeAccount: 'acct_other', orderId: 'order-1' }),
    );
    renderModal();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(mockAddPaymentMethod).not.toHaveBeenCalled();
  });

  it('does not finalize a setup started for another contribution', async () => {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ setupIntentId: 'seti_123', stripeAccount: 'acct_host', orderId: 'order-2' }),
    );
    renderModal();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(mockAddPaymentMethod).not.toHaveBeenCalled();
  });

  it('clears the stored setup once the return has been handled', async () => {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ setupIntentId: 'seti_123', stripeAccount: 'acct_host', orderId: 'order-1' }),
    );
    renderModal();
    await waitFor(() => expect(mockAddPaymentMethod).toHaveBeenCalledTimes(1));
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('clears the stored setup even when it does not match', async () => {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ setupIntentId: 'seti_other', stripeAccount: 'acct_host', orderId: 'order-1' }),
    );
    renderModal();
    await waitFor(() => expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull());
    expect(mockAddPaymentMethod).not.toHaveBeenCalled();
  });
});

describe('EditOrderModal - editPaymentMethod with a new Stripe payment method', () => {
  const setupNewStripePaymentMethod = (confirmSetup: jest.Mock) => {
    mockQueryResult.data = {
      order: {
        id: 'order-1',
        fromAccount: { id: 'user-1', slug: 'test-user' },
        toAccount: { id: 'collective-1', slug: 'test-collective', host: { id: 'host-1', slug: 'test-host' } },
      },
    };
    mockPickerOption.current = {
      id: 'stripe-payment-element',
      stripe: { confirmSetup },
      elements: { submit: jest.fn().mockResolvedValue({}) },
      setupIntent: { id: 'seti_123', stripeAccount: 'acct_host', client_secret: 'secret' }, // eslint-disable-line camelcase
    };
  };

  beforeEach(() => {
    mockAddPaymentMethod.mockReset();
    mockAddPaymentMethod.mockResolvedValue({
      data: { addStripePaymentMethodFromSetupIntent: { id: 'pm-new', name: 'Card', type: 'CREDIT_CARD' } },
    });
    mockRouter.query = {};
    window.sessionStorage.clear();
  });

  it('stores the setup started in this browser before confirming it with Stripe', async () => {
    let storedOnConfirm: unknown = null;
    const confirmSetup = jest.fn(() => {
      storedOnConfirm = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) || 'null');
      return new Promise(() => {}); // Stripe redirects away
    });
    setupNewStripePaymentMethod(confirmSetup);
    renderModal();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(confirmSetup).toHaveBeenCalledTimes(1));
    expect(storedOnConfirm).toEqual({ setupIntentId: 'seti_123', stripeAccount: 'acct_host', orderId: 'order-1' });
  });

  it('clears the stored setup when Stripe completes it without redirecting', async () => {
    const confirmSetup = jest.fn().mockResolvedValue({ setupIntent: { id: 'seti_123' } });
    setupNewStripePaymentMethod(confirmSetup);
    renderModal();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mockAddPaymentMethod).toHaveBeenCalledTimes(1));
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
