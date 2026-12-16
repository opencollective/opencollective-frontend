import '@testing-library/jest-dom';

import React from 'react';
import { InMemoryCache } from '@apollo/client';
import { MockedProvider } from '@apollo/client/testing';
import { render, screen, waitFor } from '@testing-library/react';

import { withRequiredProviders } from '../../../test/providers';

import { listTierQuery } from '../tiers/EditTierModal';

import Tickets from './Tickets';

jest.mock('../../../lib/hooks/useLoggedInUser', () => () => ({}));

const createListTierQueryMock = (accountSlug: string, tiers = [], supportedTierTypes: string[] = []) => ({
  request: {
    query: listTierQuery,
    variables: { accountSlug, tiersOnlyValid: false },
  },
  result: {
    data: {
      account: {
        __typename: 'Event',
        id: `acc-${accountSlug}`,
        supportedTierTypes,
        tiers: {
          __typename: 'TierCollection',
          nodes: tiers,
        },
      },
    },
  },
});

// The mock account is an Event: the cache needs to know it is an `AccountWithContributions` to keep its fields
const createCache = () => new InMemoryCache({ possibleTypes: { AccountWithContributions: ['Event'] } });

describe('Tickets section', () => {
  it('shows explanatory message and hides Create Ticket when TICKET is not in supportedTierTypes', async () => {
    const collective = {
      id: 'acc-test-event',
      slug: 'test-event',
      legacyId: 1,
      type: 'EVENT',
      settings: {},
    } as unknown as React.ComponentProps<typeof Tickets>['collective'];

    const mocks = [createListTierQueryMock('test-event', [], ['TIER', 'DONATION', 'MEMBERSHIP'])];

    render(
      withRequiredProviders(
        <MockedProvider mocks={mocks} cache={createCache()}>
          <Tickets collective={collective} />
        </MockedProvider>,
      ),
    );

    await waitFor(() => {
      expect(screen.getByText(/Event tickets are disabled by your fiscal host/i)).toBeInTheDocument();
    });

    expect(screen.queryByText('Create Ticket')).not.toBeInTheDocument();
  });

  it('shows Create Ticket button when TICKET is in supportedTierTypes', async () => {
    const collective = {
      id: 'acc-test-event',
      slug: 'test-event',
      legacyId: 1,
      type: 'EVENT',
      settings: {},
    } as unknown as React.ComponentProps<typeof Tickets>['collective'];

    const mocks = [createListTierQueryMock('test-event', [], ['TIER', 'DONATION', 'MEMBERSHIP', 'TICKET'])];

    render(
      withRequiredProviders(
        <MockedProvider mocks={mocks} cache={createCache()}>
          <Tickets collective={collective} />
        </MockedProvider>,
      ),
    );

    await waitFor(() => {
      expect(screen.getByText('Create Ticket')).toBeInTheDocument();
    });
  });
});
