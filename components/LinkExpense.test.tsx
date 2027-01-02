import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import LinkExpense from './LinkExpense';

describe('LinkExpense', () => {
  const collective = { slug: 'babel', type: 'COLLECTIVE' };

  it('links to the expense by its legacy id', () => {
    render(
      <LinkExpense collective={collective} expense={{ legacyId: 42 }}>
        Expense
      </LinkExpense>,
    );
    expect(screen.getByRole('link', { name: 'Expense' })).toHaveAttribute('href', '/babel/expenses/42');
  });

  it('calls onClick with the legacy id instead of following the link', async () => {
    const onClick = jest.fn();
    render(
      <LinkExpense collective={collective} expense={{ legacyId: 42 }} onClick={onClick}>
        Expense
      </LinkExpense>,
    );
    await userEvent.click(screen.getByRole('link', { name: 'Expense' }));
    expect(onClick).toHaveBeenCalledWith(42);
  });
});
