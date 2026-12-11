import React from 'react';
import { render, screen } from '@testing-library/react';

import { withRequiredProviders } from '../../test/providers';

import ExpenseMoreActionsButton from './ExpenseMoreActionsButton';

const expense = {
  id: 'expense-1',
  legacyId: 1,
  type: 'INVOICE',
  status: 'PENDING',
  account: { slug: 'collective' },
  permissions: { canSeeInvoiceInfo: false },
} as React.ComponentProps<typeof ExpenseMoreActionsButton>['expense'];

describe('ExpenseMoreActionsButton', () => {
  it('keeps the "More actions" button mounted, and focused, when its parent re-renders', () => {
    const { rerender } = render(
      withRequiredProviders(<ExpenseMoreActionsButton expense={expense} onDelete={jest.fn()} />),
    );
    const button = screen.getByRole('button', { name: /More actions/ });
    button.focus();

    rerender(withRequiredProviders(<ExpenseMoreActionsButton expense={expense} onDelete={jest.fn()} />));

    expect(screen.getByRole('button', { name: /More actions/ })).toBe(button);
    expect(button).toHaveFocus();
  });
});
