import '@testing-library/jest-dom';

import React from 'react';
import { MockedProvider } from '@apollo/client/testing';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { withRequiredProviders } from '../test/providers';

import { DashboardContext } from './dashboard/DashboardContext';
import { AccountHoverCard, hostFiscalHostNoteQuery } from './AccountHoverCard';
import Avatar from './Avatar';

const account = {
  id: 'acc_1',
  slug: 'ana',
  name: 'Ana',
  type: 'INDIVIDUAL',
  hostBlocks: [{ reason: 'Fraud' }],
} as unknown as React.ComponentProps<typeof AccountHoverCard>['account'];

const avatar = (
  <span data-testid="trigger">
    <Avatar collective={account} radius={24} />
  </span>
);

const blockMock = {
  request: { query: hostFiscalHostNoteQuery, variables: { accountSlug: 'ana', hostSlug: 'host' } },
  result: {
    data: {
      account: {
        __typename: 'Individual',
        id: 'acc_1',
        hostBlocks: [
          {
            __typename: 'HostBlock',
            reason: 'Fraud',
            createdAt: '2026-01-01T00:00:00Z',
            createdBy: { __typename: 'Individual', id: 'u_1', name: 'Hana' },
            isSource: true,
          },
        ],
        fiscalHostNote: null,
      },
    },
  },
};

const renderInDashboard = (ui: React.ReactNode, { hostSlug = 'host' as string | null } = {}) =>
  render(
    withRequiredProviders(
      <MockedProvider mocks={[blockMock]}>
        <DashboardContext.Provider
          value={{ account: hostSlug ? { slug: hostSlug } : undefined } as React.ContextType<typeof DashboardContext>}
        >
          {ui}
        </DashboardContext.Provider>
      </MockedProvider>,
    ),
  );

const hoverAvatar = () => userEvent.hover(screen.getByTestId('trigger').firstElementChild!);

describe('flags on the avatar of a hover card', () => {
  it('has a tooltip on an avatar without a hover card', async () => {
    renderInDashboard(avatar);
    await hoverAvatar();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Fraud');
  });

  it('has no tooltip when the hover card shows the same information', async () => {
    renderInDashboard(<AccountHoverCard account={account} trigger={avatar} />);
    await hoverAvatar();
    // The hover card shows the block instead
    await waitFor(
      () => {
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
        expect(screen.getByText(/Fraud/)).toBeInTheDocument();
      },
      { timeout: 4000 },
    );
    // The icon stays
    expect(document.querySelector('[data-cy="avatar-blocked"]')).toBeInTheDocument();
  });

  it('keeps the tooltip outside of a fiscal host context, where the hover card does not show it', async () => {
    renderInDashboard(<AccountHoverCard account={account} trigger={avatar} />, { hostSlug: null });
    await hoverAvatar();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Fraud');
  });

  it('keeps the tooltip for vendors, which have no hover card', async () => {
    renderInDashboard(<AccountHoverCard account={{ ...account, type: 'VENDOR' } as typeof account} trigger={avatar} />);
    await hoverAvatar();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Fraud');
  });
});
