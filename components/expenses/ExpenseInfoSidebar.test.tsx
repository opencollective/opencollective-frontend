import React from 'react';
import { render } from '@testing-library/react';

import { withRequiredProviders } from '../../test/providers';

import ExpenseInfoSidebar from './ExpenseInfoSidebar';

type Props = React.ComponentProps<typeof ExpenseInfoSidebar>;

const renderSidebar = (collective: Props['collective']) =>
  render(withRequiredProviders(<ExpenseInfoSidebar collective={collective} />));

const getBalance = () => document.querySelector('[data-cy="collective-balance"]');

const collectiveWith = (stats: unknown) =>
  ({ id: 'collective-1', type: 'COLLECTIVE', expensePolicy: null, stats }) as Props['collective'];

describe('ExpenseInfoSidebar', () => {
  it('displays the balance of the collective', () => {
    renderSidebar(
      collectiveWith({
        balance: { valueInCents: 100000, currency: 'USD' },
        balanceWithBlockedFunds: { valueInCents: 100000, currency: 'USD' },
      }),
    );
    expect(getBalance()).toHaveTextContent('$1,000.00');
  });

  it('does not crash when the collective has no stats', () => {
    renderSidebar(collectiveWith(undefined));
    expect(getBalance()!.textContent).toBe('');
  });

  it('does not display a blocked amount when only the balance is loaded', () => {
    renderSidebar(collectiveWith({ balance: { valueInCents: 100000, currency: 'USD' } }));
    const balance = getBalance();
    expect(balance).toHaveTextContent('$1,000.00');
    expect(balance).not.toHaveTextContent('NaN');
  });
});
