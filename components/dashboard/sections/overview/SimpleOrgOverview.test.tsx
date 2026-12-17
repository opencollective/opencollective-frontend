jest.mock('../../../../lib/address', () => ({ getAddressFormFields: () => ({ fields: [], optionalFields: [] }) }));

import '@testing-library/jest-dom';

import React from 'react';
import { render, screen } from '@testing-library/react';

import { withRequiredProviders } from '../../../../test/providers';

import { SimpleOrgOverview } from './SimpleOrgOverview';

const mockQuery = { current: {} as { data?: unknown; loading: boolean; error?: Error } };

jest.mock('@apollo/client', () => ({
  ...jest.requireActual('@apollo/client'),
  useQuery: () => mockQuery.current,
}));
jest.mock('next/router', () => ({
  ...jest.requireActual('next/router'),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), query: {}, pathname: '/', asPath: '/' }),
}));
jest.mock('../../DashboardHeader', () => ({ __esModule: true, default: () => null }));
jest.mock('../../filters/Filterbar', () => ({ Filterbar: () => null }));
jest.mock('./Timeline', () => ({ Timeline: () => null }));
jest.mock('./Welcome', () => ({ WelcomeOrganization: () => null }));
jest.mock('./ConvertedAccountMessage', () => ({ ConvertedAccountMessage: () => null }));
jest.mock('./Metric', () => ({ Metric: () => null }));
// Only the rows handed to the table matter here
jest.mock('@/components/table/DataTable', () => ({
  DataTable: ({ data }: { data: { legacyId: number }[] }) => (
    <div data-testid="rows">{data.map(row => row.legacyId).join(',')}</div>
  ),
}));

describe('SimpleOrgOverview', () => {
  it('shows the transactions of the account in the recent activity table', () => {
    mockQuery.current = {
      loading: false,
      data: {
        account: {
          received: null,
          spent: null,
          transactions: { nodes: [{ legacyId: 11 }, { legacyId: 12 }], totalCount: 2, limit: 10 },
        },
      },
    };
    render(withRequiredProviders(<SimpleOrgOverview accountSlug="org" />));
    expect(screen.getByTestId('rows')).toHaveTextContent('11,12');
  });
});
