import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Flag } from 'lucide-react';

import { withRequiredProviders } from '../../../../test/providers';

import { AccountActionsMenu, sortAccountActions } from './AccountActionsMenu';

const makeActions = (...keys: string[]) => keys.map(key => ({ key, label: key, Icon: Flag, onClick: jest.fn() }));

/** Menu keys in order, with `|` where there is a divider */
const layout = (keys: string[]) =>
  sortAccountActions(makeActions(...keys))
    .map(action => (action.separatorBefore ? `| ${action.key}` : action.key))
    .join(' ');

describe('sortAccountActions', () => {
  it('orders the actions of a hosted account', () => {
    expect(
      layout([
        'unhost',
        'freeze',
        'contact',
        'add-expense',
        'add-funds',
        'view-transactions',
        'host-block',
        'fiscal-host-note',
        'copy-url',
        'view-profile',
      ]),
    ).toBe(
      'view-profile view-transactions copy-url | add-funds add-expense | contact | fiscal-host-note freeze host-block | unhost',
    );
  });

  it('orders the actions of a vendor, without dividers for empty groups', () => {
    expect(layout(['archive-vendor', 'fiscal-host-note', 'edit-vendor', 'copy-url'])).toBe(
      'copy-url | edit-vendor | fiscal-host-note | archive-vendor',
    );
  });
});

describe('AccountActionsMenu', () => {
  it('shows the main actions as buttons and the others behind the three dots', async () => {
    const actions = makeActions('copy-url', 'fiscal-host-note', 'request-contributor-info', 'host-block');
    render(
      withRequiredProviders(
        <AccountActionsMenu actions={actions} mainActionKeys={['request-contributor-info', 'fiscal-host-note']} />,
      ),
    );

    expect(screen.getAllByRole('button').map(button => button.textContent)).toEqual([
      'request-contributor-info',
      'fiscal-host-note',
      'More actions',
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['copy-url', 'host-block']);
  });

  it('has no menu when all actions are buttons', () => {
    render(
      withRequiredProviders(<AccountActionsMenu actions={makeActions('add-funds')} mainActionKeys={['add-funds']} />),
    );
    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull();
  });
});
