import React from 'react';
import { useQuery } from '@apollo/client';
import { render, screen } from '@testing-library/react';

import { withRequiredProviders } from '../../test/providers';

import { VirtualCardRequestDrawer } from './VirtualCardRequestDrawer';

jest.mock('@apollo/client', () => ({
  ...jest.requireActual('@apollo/client'),
  useQuery: jest.fn(),
}));

jest.mock('../LinkCollective', () => ({
  __esModule: true,
  default: ({ collective }: { collective: { name: string } }) => <span>{collective.name}</span>,
}));

const virtualCardRequest = {
  id: 'request-1',
  purpose: 'Server subscription',
  notes: null,
  status: 'PENDING',
  currency: 'USD',
  spendingLimitAmount: { valueInCents: 5000, currency: 'USD' },
  spendingLimitInterval: 'MONTHLY',
  createdAt: '2026-01-01T00:00:00.000Z',
  account: { id: 'account-1', name: 'Webpack', slug: 'webpack', imageUrl: null },
  assignee: { id: 'user-1', name: 'Alice', slug: 'alice', imageUrl: null },
  host: { id: 'host-1', name: 'Open Source Collective', slug: 'opensource', imageUrl: null },
};

describe('VirtualCardRequestDrawer', () => {
  const renderDrawer = (hostSlug: string) => {
    (useQuery as jest.Mock).mockReturnValue({ loading: false, data: { virtualCardRequest } });
    return render(
      withRequiredProviders(
        <VirtualCardRequestDrawer open hostSlug={hostSlug} virtualCardRequestId={1} onClose={jest.fn()} />,
      ),
    );
  };

  it('shows the actions on the page of the host of the request', () => {
    renderDrawer('opensource');

    expect(screen.getByText('Server subscription')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
  });

  it('hides the actions on the page of another host', () => {
    renderDrawer('another-host');

    expect(screen.getByText('Server subscription')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });
});
