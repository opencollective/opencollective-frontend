import '@testing-library/jest-dom';

import React from 'react';
import { InMemoryCache } from '@apollo/client';
import { MockedProvider } from '@apollo/client/testing';
import { act, render, screen, waitFor } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { ThemeProvider } from 'styled-components';

import { getStripe } from '../../../lib/stripe';
import theme from '../../../lib/theme';

import { toast } from '../../ui/useToast';
import ContributionFlowSuccess, { orderSuccessQuery } from '../ContributionFlowSuccess';

jest.mock('../../../lib/analytics/plausible', () => ({ track: jest.fn() }));
jest.mock('../../../lib/stripe', () => ({ getStripe: jest.fn() }));
jest.mock('../../ui/useToast', () => ({ ...jest.requireActual('../../ui/useToast'), toast: jest.fn() }));

const PAGE_ACCOUNT = { id: 'page-account-id', slug: 'page-account' };

const buildOrder = ({
  toAccountId = PAGE_ACCOUNT.id,
  status = 'PAID',
  manual = false,
}: { toAccountId?: string; status?: string; manual?: boolean } = {}) => ({
  __typename: 'Order',
  id: 'order-id',
  legacyId: 42,
  status,
  frequency: 'ONETIME',
  data: {},
  platformTipEligible: false,
  paymentReference: 'REF-42',
  manualPaymentProvider: manual
    ? {
        __typename: 'ManualPaymentProvider',
        id: 'manual-provider-id',
        type: 'BANK_TRANSFER',
        name: 'Bank transfer',
        instructions: '<p>Send the money to the account below</p>',
        icon: null,
        accountDetails: null,
        referenceTemplate: null,
      }
    : null,
  amount: { __typename: 'Amount', value: 10, valueInCents: 1000, currency: 'USD' },
  paymentMethod: manual
    ? null
    : { __typename: 'PaymentMethod', id: 'pm-id', service: 'STRIPE', type: 'CREDITCARD', data: {} },
  platformTipAmount: { __typename: 'Amount', value: 0, valueInCents: 0, currency: 'USD' },
  tier: null,
  membership: null,
  fromAccount: {
    __typename: 'Individual',
    id: 'contributor-id',
    name: 'Contributor',
    type: 'INDIVIDUAL',
    slug: 'contributor',
    imageUrl: null,
    isIncognito: false,
    isGuest: false,
  },
  toAccount: {
    __typename: 'Collective',
    id: toAccountId,
    name: 'Receiving Collective',
    slug: 'receiving-collective',
    tags: [],
    type: 'COLLECTIVE',
    isHost: false,
    settings: {},
    socialLinks: [],
    stats: { __typename: 'AccountStats', id: 'stats-id', contributorsCount: 1 },
    host: { __typename: 'Host', id: 'host-id', slug: 'host', settings: {} },
  },
});

const renderSuccessPage = (order: ReturnType<typeof buildOrder>, query: Record<string, string> = {}) => {
  const mocks = [
    {
      request: { query: orderSuccessQuery, variables: { order: { id: 'order-id' } } },
      result: { data: { order } },
    },
  ];
  const cache = new InMemoryCache({
    possibleTypes: {
      AccountWithHost: ['Collective', 'Event', 'Fund', 'Project'],
      AccountWithParent: ['Event', 'Project'],
    },
  });
  const router = { query: { OrderId: 'order-id', ...query }, push: jest.fn() };
  return {
    router,
    ...render(
      <MockedProvider mocks={mocks} cache={cache}>
        <IntlProvider locale="en">
          <ThemeProvider theme={theme}>
            <ContributionFlowSuccess {...({ collective: PAGE_ACCOUNT, router } as Record<string, unknown>)} />
          </ThemeProvider>
        </IntlProvider>
      </MockedProvider>,
    ),
  };
};

describe('ContributionFlowSuccess', () => {
  it('only shows orders made to the page account', async () => {
    renderSuccessPage(buildOrder({ toAccountId: 'other-account-id', status: 'PENDING', manual: true }));
    expect(await screen.findByText("This contribution doesn't exist")).toBeInTheDocument();
    expect(screen.queryByText('Payment instructions')).not.toBeInTheDocument();
    expect(screen.queryByText(/Send the money/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Receiving Collective/)).not.toBeInTheDocument();
  });

  it('shows the payment instructions of a pending manual order made to the page account', async () => {
    renderSuccessPage(buildOrder({ status: 'PENDING', manual: true }));
    expect(await screen.findByText('Payment instructions')).toBeInTheDocument();
    expect(screen.getByText(/Send the money/)).toBeInTheDocument();
    expect(screen.queryByText("This contribution doesn't exist")).not.toBeInTheDocument();
  });

  it('shows the success view of a paid order made to the page account', async () => {
    renderSuccessPage(buildOrder());
    expect(await screen.findByText('Thank you! 🎉')).toBeInTheDocument();
    expect(screen.queryByText("This contribution doesn't exist")).not.toBeInTheDocument();
  });

  it('goes back to the payment step when the payment failed, with the reason in a toast', async () => {
    const paymentIntent = {
      status: 'requires_payment_method',
      last_payment_error: { message: 'Your card was declined.' }, // eslint-disable-line camelcase
    };
    (getStripe as jest.Mock).mockResolvedValue({ retrievePaymentIntent: async () => ({ paymentIntent }) });
    const { router } = renderSuccessPage(buildOrder(), { payment_intent_client_secret: 'secret' }); // eslint-disable-line camelcase

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    await act(async () => {}); // The page updates again after that
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith({ variant: 'error', message: 'Your card was declined.', duration: 30_000 });
    const url = new URL(router.push.mock.calls[0][0]);
    expect(url.pathname).toBe('/receiving-collective/donate/payment');
    expect(url.searchParams.get('error')).toBe('payment_failed');
  });
});
