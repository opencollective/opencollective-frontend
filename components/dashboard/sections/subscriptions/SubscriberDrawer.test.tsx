jest.mock('../../../../lib/address', () => ({ getAddressFormFields: () => ({ fields: [], optionalFields: [] }) }));

import '@testing-library/jest-dom';

import React from 'react';
import { render, screen } from '@testing-library/react';
import { print } from 'graphql';

import { withRequiredProviders } from '../../../../test/providers';

import { Sheet, SheetContent } from '@/components/ui/Sheet';

import { subscriberDrawerQuery } from './queries';
import SubscriberDrawer from './SubscriberDrawer';

const mockQuery = { current: {} as { data?: unknown; loading: boolean } };

jest.mock('@apollo/client', () => ({
  ...jest.requireActual('@apollo/client'),
  useQuery: () => ({ ...mockQuery.current, refetch: jest.fn() }),
  useMutation: () => [jest.fn(), { loading: false }],
}));
jest.mock('next/router', () => ({
  ...jest.requireActual('next/router'),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), query: {}, pathname: '/', asPath: '/' }),
}));

const buildSubscriber = (isActive: boolean) => ({
  __typename: 'Organization',
  id: 'sub-1',
  slug: 'acme',
  name: 'Acme',
  type: 'ORGANIZATION',
  isActive,
  isHost: false,
  imageUrl: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  members: { nodes: [] },
  childrenAccounts: { nodes: [] },
  stats: { balance: { valueInCents: 0, currency: 'USD' }, managedAmount: { valueInCents: 0, currency: 'USD' } },
  transactions: { nodes: [] },
  expenses: { nodes: [] },
});

const renderDrawer = (isActive: boolean) => {
  mockQuery.current = { loading: false, data: { account: buildSubscriber(isActive) } };
  return render(
    withRequiredProviders(
      <Sheet open>
        <SheetContent>
          <SubscriberDrawer id="sub-1" openPlanModal={jest.fn()} />
        </SheetContent>
      </Sheet>,
    ),
  );
};

describe('SubscriberDrawer', () => {
  it('asks for `isActive`, which decides the "Archived" badge', () => {
    expect(print(subscriberDrawerQuery)).toMatch(/\bisActive\b/);
  });

  it('marks archived accounts only', () => {
    const { unmount } = renderDrawer(false);
    expect(screen.getByText('Archived')).toBeInTheDocument();
    unmount();

    renderDrawer(true);
    expect(screen.queryByText('Archived')).not.toBeInTheDocument();
  });
});
