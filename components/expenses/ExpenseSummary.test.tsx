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

const renderSummary = expense =>
  render(
    withRequiredProviders(
      <ExpenseSummary
        expense={expense}
        collective={expense.account}
        host={null}
        isLoading={false}
        isLoadingLoggedInUser={false}
        canEditTags={false}
        showProcessButtons={false}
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
