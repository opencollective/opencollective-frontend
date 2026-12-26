import '@testing-library/jest-dom';

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { withRequiredProviders } from '../../../test/providers';

import HostVirtualCardRequests from './HostVirtualCardRequests';

const setFilter = jest.fn();

jest.mock('@apollo/client', () => {
  const actual = jest.requireActual('@apollo/client');
  return {
    ...actual,
    useQuery: () => ({
      loading: false,
      error: undefined,
      data: {
        pending: { totalCount: 1 },
        approved: { totalCount: 0 },
        rejected: { totalCount: 0 },
        virtualCardRequests: { totalCount: 1, nodes: [{ id: 'vcr-1', legacyId: 5 }] },
      },
    }),
  };
});

jest.mock('../../../lib/hooks/useQueryFilter', () => ({
  __esModule: true,
  default: () => ({
    variables: { limit: 10, offset: 0 },
    values: { virtualCardRequest: 5 },
    setFilter,
    resetFilters: jest.fn(),
    hasFilters: false,
  }),
}));

jest.mock('../filters/Filterbar', () => ({ Filterbar: () => null }));
jest.mock('../filters/Pagination', () => ({ Pagination: () => null }));
jest.mock('../../virtual-cards/StripeVirtualCardComplianceStatement', () => ({
  StripeVirtualCardComplianceStatement: () => null,
}));
jest.mock('../../virtual-card-requests/VirtualCardRequestsTable', () => ({
  VirtualCardRequestsTable: ({ onSelectedVirtualCardRequest }: any) => (
    <button onClick={() => onSelectedVirtualCardRequest({ legacyId: 5 })}>Select request</button>
  ),
}));
jest.mock('../../virtual-card-requests/VirtualCardRequestDrawer', () => ({
  VirtualCardRequestDrawer: ({ onClose, open }: any) => (open ? <button onClick={onClose}>Close drawer</button> : null),
}));

describe('HostVirtualCardRequests', () => {
  beforeEach(() => {
    setFilter.mockClear();
  });

  it('opens the drawer by putting the legacy id of the request in the filter', () => {
    render(withRequiredProviders(<HostVirtualCardRequests accountSlug="host" />));

    fireEvent.click(screen.getByText('Select request'));

    expect(setFilter).toHaveBeenCalledWith('virtualCardRequest', 5, false);
  });

  it('clears the filter when the drawer closes, instead of leaving `virtualCardRequest=0` in the URL', () => {
    render(withRequiredProviders(<HostVirtualCardRequests accountSlug="host" />));

    fireEvent.click(screen.getByText('Close drawer'));

    // `null` goes through `z.coerce.number()` as 0, and ends up in the URL
    expect(setFilter).toHaveBeenCalledWith('virtualCardRequest', undefined, false);
  });
});
