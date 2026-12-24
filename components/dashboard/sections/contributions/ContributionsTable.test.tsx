import React from 'react';
import { render, screen } from '@testing-library/react';

import { withRequiredProviders } from '../../../../test/providers';

import ContributionsTable from './ContributionsTable';

const mockRouter: { query: Record<string, string> } = { query: {} };

jest.mock('next/router', () => ({
  ...jest.requireActual('next/router'),
  useRouter: () => mockRouter,
}));

jest.mock('../../../EditOrderModal', () => ({
  __esModule: true,
  default: ({ action }: { action: string }) => <div data-testid="edit-order-modal">{action}</div>,
}));
jest.mock('../../../contributions/ContributionDrawer', () => ({ ContributionDrawer: () => null }));
jest.mock('../../filters/Filterbar', () => ({ Filterbar: () => null }));
jest.mock('../../filters/Pagination', () => ({ Pagination: () => null }));
jest.mock('./actions', () => ({ useContributionActions: jest.fn() }));

describe('ContributionsTable', () => {
  const getOpenDialog = (query: Record<string, string>) => {
    mockRouter.query = query;
    const { unmount } = render(
      withRequiredProviders(
        <ContributionsTable
          accountSlug="webpack"
          queryFilter={{ hasFilters: false } as any}
          orders={{ nodes: [], totalCount: 0 }}
        />,
      ),
    );
    const action = screen.getByTestId('edit-order-modal').textContent;
    unmount();
    return action;
  };

  it('only opens the payment method dialog from the URL, when the user comes back from Stripe', () => {
    expect(getOpenDialog({ orderId: 'order-1', action: 'editPaymentMethod' })).toBe('editPaymentMethod');
    expect(getOpenDialog({ orderId: 'order-1', action: 'cancel' })).toBe('');
    expect(getOpenDialog({ orderId: 'order-1' })).toBe('');
  });
});
