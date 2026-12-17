import '@testing-library/jest-dom';

import React from 'react';
import { render, screen } from '@testing-library/react';

import OrderPage from '../../pages/order';
import { withRequiredProviders } from '../providers';

const mockUseQuery = jest.fn();

jest.mock('../../lib/apollo-client', () => ({
  ...jest.requireActual('../../lib/apollo-client'),
  getSSRQueryHelpers: () => ({
    getServerSideProps: jest.fn(),
    useQuery: (...args: unknown[]) => mockUseQuery(...args),
    getVariablesFromPageProps: () => ({ legacyId: 42, collectiveSlug: 'test-collective' }),
  }),
}));

jest.mock('next/router', () => ({
  ...jest.requireActual('next/router'),
  useRouter: () => ({ asPath: '/test-collective/contributions/42', query: {}, replace: jest.fn() }),
}));

jest.mock('../../lib/hooks/useLoggedInUser', () => ({
  __esModule: true,
  default: () => ({ LoggedInUser: null }),
}));

jest.mock('../../components/Page', () => ({
  __esModule: true,
  default: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('../../components/collective-navbar', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/orders/ProcessOrderButtons', () => ({
  __esModule: true,
  default: () => null,
  hasProcessButtons: () => false,
}));
jest.mock('../../components/Tags', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/dashboard/sections/contributions/CreatePendingOrderModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('../../components/orders/OrderPaymentMethod', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/LinkCollective', () => ({
  __esModule: true,
  default: ({ collective, children }: { collective?: { name?: string }; children?: React.ReactNode }) => (
    <span>{children || collective?.name}</span>
  ),
}));

const account = {
  id: 'account-id',
  slug: 'test-collective',
  name: 'Test Collective',
  type: 'COLLECTIVE',
  isActive: false,
  hasPublicProfile: true,
};

const order = {
  id: 'order-id',
  legacyId: 42,
  description: 'Monthly contribution',
  status: 'PAID',
  memo: '<b>Hello</b>\nWorld',
  createdAt: '2026-01-01T00:00:00.000Z',
  processedAt: '2026-01-01T00:00:00.000Z',
  amount: { valueInCents: 1000, currency: 'USD' },
  totalAmount: { valueInCents: 1000, currency: 'USD' },
  fromAccount: { id: 'from-id', slug: 'contributor', name: 'Contributor' },
  toAccount: { id: 'account-id', slug: 'test-collective', name: 'Test Collective' },
  transactions: [],
  permissions: { canEdit: false, canSetTags: false },
};

describe('pages/order', () => {
  it('the contribution memo is shown as plain text', () => {
    mockUseQuery.mockReturnValue({
      data: { account, order },
      loading: false,
      error: undefined,
      variables: { legacyId: 42, collectiveSlug: 'test-collective' },
      refetch: jest.fn(),
    });

    const { container } = render(
      withRequiredProviders(<OrderPage {...({} as React.ComponentProps<typeof OrderPage>)} />),
    );

    const memo = screen.getByText(/<b>Hello<\/b>/);
    expect(memo.textContent).toBe('<b>Hello</b>\nWorld');
    expect(memo).toHaveClass('whitespace-pre-line');
    expect(container.querySelector('b')).toBeNull();
  });
});
