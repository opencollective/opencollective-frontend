import '@testing-library/jest-dom';

import React from 'react';
import { MockedProvider } from '@apollo/client/testing';
import { render, screen } from '@testing-library/react';

import { withRequiredProviders } from '../../../test/providers';

import SectionContributions from './Contributions';

const useQueryMock = jest.fn() as jest.Mock;

jest.mock('@apollo/client', () => {
  const actual = jest.requireActual('@apollo/client');
  return {
    ...actual,
    useQuery: (...args: unknown[]) => useQueryMock(...args),
  };
});

const mockQueries = (accountType: string) => {
  useQueryMock.mockImplementation((query: { definitions: Array<{ name?: { value: string } }> }) => {
    const queryName = query.definitions[0].name?.value;
    if (queryName === 'ContributionsSectionStatic') {
      return {
        loading: false,
        data: {
          account: {
            id: 'account-id',
            settings: {},
            type: accountType,
            isHost: false,
            hostedAccounts: { totalCount: 0 },
            connectedAccounts: { totalCount: 2, nodes: [] },
          },
        },
      };
    }
    return { loading: false, data: undefined, previousData: undefined, fetchMore: jest.fn() };
  });
};

const renderSection = () =>
  render(
    withRequiredProviders(
      <MockedProvider>
        <SectionContributions collective={{ slug: 'test-account', type: 'ORGANIZATION', isHost: false }} />
      </MockedProvider>,
    ),
  );

describe('SectionContributions', () => {
  beforeEach(() => {
    useQueryMock.mockReset();
  });

  it('says the connected collectives are part of an Organization', () => {
    mockQueries('ORGANIZATION');
    renderSection();
    expect(screen.getByText(/part of our Organization/)).toBeInTheDocument();
    expect(screen.queryByText(/connected to us/)).not.toBeInTheDocument();
  });

  it('says the connected collectives are connected for other account types', () => {
    mockQueries('COLLECTIVE');
    renderSection();
    expect(screen.getByText(/connected to us/)).toBeInTheDocument();
    expect(screen.queryByText(/part of our Organization/)).not.toBeInTheDocument();
  });
});
