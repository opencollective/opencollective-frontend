import React from 'react';
import { render } from '@testing-library/react';

import { withRequiredProviders } from '../../test/providers';

import ExpenseSummary from './ExpenseSummary';

jest.mock('../../lib/hooks/useLoggedInUser', () => ({
  __esModule: true,
  default: () => ({ LoggedInUser: null }),
}));

// Shape returned by the `draft` JSON field of the expense page query for an invited draft
const draftExpense = {
  id: 'expense-id',
  legacyId: 42,
  type: 'INVOICE',
  status: 'DRAFT',
  currency: 'USD',
  amount: 1000,
  description: 'Duplicated invoice',
  createdAt: '2026-11-01T00:00:00.000Z',
  items: [],
  taxes: [],
  tags: [],
  attachedFiles: [],
  permissions: {},
  account: { id: 'collective-id', slug: 'collective', name: 'Collective', type: 'COLLECTIVE' },
  createdByAccount: { id: 'creator-id', slug: 'creator', name: 'Creator', type: 'INDIVIDUAL' },
  draft: {
    items: [
      { id: 'item-1', description: 'Undated item', incurredAt: null, amount: 1000, currency: 'USD', url: null },
      { id: 'item-2', description: 'Dated item', incurredAt: '2026-11-15', amount: 500, currency: 'USD', url: null },
    ],
  },
};

const renderSummary = (
  expense: Record<string, unknown> & { account?: unknown },
  {
    host = null,
    showProcessButtons = false,
  }: { host?: React.ComponentProps<typeof ExpenseSummary>['host']; showProcessButtons?: boolean } = {},
) =>
  render(
    withRequiredProviders(
      <ExpenseSummary
        expense={expense as unknown as React.ComponentProps<typeof ExpenseSummary>['expense']}
        collective={expense.account as React.ComponentProps<typeof ExpenseSummary>['collective']}
        host={host}
        isLoading={false}
        isLoadingLoggedInUser={false}
        canEditTags={false}
        showProcessButtons={showProcessButtons}
        onDelete={jest.fn()}
        drawerActionsContainer={null}
        openFileViewer={jest.fn()}
        enableKeyboardShortcuts={false}
        openedItemId={null}
      />,
    ),
  );

describe('ExpenseSummary', () => {
  it('does not show a 1970 date for draft items without incurredAt', () => {
    const { container } = renderSummary(draftExpense);

    const items = container.querySelectorAll('[data-cy="expense-summary-item"]');
    expect(items).toHaveLength(2);
    expect(items[0]).not.toHaveTextContent('1970');
    expect(items[0]).not.toHaveTextContent('Date:');
    expect(items[1]).toHaveTextContent('Date: November 15, 2026');
  });
});

describe('ExpenseSummary guards', () => {
  const exchangeRate = { value: 2, source: 'USER', fromCurrency: 'EUR', toCurrency: 'USD', date: null };
  const withItem = (item?: Record<string, unknown>) => ({
    ...draftExpense,
    status: 'PENDING',
    items: [{ id: 'item-1', ...item }],
  });

  it('shows the converted amount of an item with an exchange rate', () => {
    const { container } = renderSummary(
      withItem({ amount: 500, amountV2: { valueInCents: 500, currency: 'EUR', exchangeRate } }),
    );
    expect(container.querySelector('[data-cy="expense-summary-item-amount"]')).toHaveTextContent('$10.00');
  });

  it('does not display NaN for an item with an exchange rate but no amount', () => {
    const { container } = renderSummary(
      withItem({ amount: 500, amountV2: { valueInCents: null, currency: 'EUR', exchangeRate } }),
    );
    const amount = container.querySelector('[data-cy="expense-summary-item-amount"]');
    expect(amount).not.toHaveTextContent('NaN');
    expect(amount).not.toHaveTextContent('$0.00');
  });

  it('does not render the process buttons without a host', () => {
    const expense = { ...withItem({ amount: 500 }), permissions: { approve: { allowed: true }, canReject: true } };
    const withoutHost = renderSummary(expense, { showProcessButtons: true });
    expect(withoutHost.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
    withoutHost.unmount();
    const host = { id: 'host-id', slug: 'host', name: 'Host', type: 'ORGANIZATION' };
    const withHost = renderSummary(expense, {
      host: host as unknown as React.ComponentProps<typeof ExpenseSummary>['host'],
      showProcessButtons: true,
    });
    expect(withHost.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
  });
});
