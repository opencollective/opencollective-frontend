import React from 'react';
import { render } from '@testing-library/react';

import { Currency } from '../../lib/graphql/types/v2/graphql';
import { withRequiredProviders } from '../../test/providers';

import { getDisabledMessage } from './PayExpenseButton';

const host = { id: 'host-1' };
const collective = { stats: { balanceWithBlockedFunds: { valueInCents: 5000 } } };
const baseExpense = { type: 'INVOICE', payee: { id: 'payee-1' } };
const amount = (valueInCents: number) => ({ valueInCents, currency: Currency.USD });

const messageText = (message: ReturnType<typeof getDisabledMessage>) => {
  const { container } = render(withRequiredProviders(<React.Fragment>{message}</React.Fragment>));
  return container.textContent;
};

describe('getDisabledMessage', () => {
  it('allows paying when the balance covers the amount', () => {
    const expense = { ...baseExpense, amountInAccountCurrency: amount(5000) };
    expect(getDisabledMessage(expense, collective, host, null)).toBeFalsy();
  });

  it('shows an insufficient balance message when the amount is above the balance', () => {
    const expense = { ...baseExpense, amountInAccountCurrency: amount(5001) };
    expect(messageText(getDisabledMessage(expense, collective, host, null))).toBe('Insufficient balance');
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['an amount without value', { currency: Currency.USD }],
  ])('disables paying when the amount is %s', (_, amountInAccountCurrency) => {
    const expense = { ...baseExpense, amountInAccountCurrency } as Parameters<typeof getDisabledMessage>[0];
    const message = getDisabledMessage(expense, collective, host, null);
    expect(message).toBeTruthy();
    expect(messageText(message)).toBe('Insufficient balance');
  });

  it('still asks for a Fiscal Host first', () => {
    const expense = { ...baseExpense, amountInAccountCurrency: null };
    expect(messageText(getDisabledMessage(expense, collective, null, null))).toBe(
      'Expenses cannot be paid without a Fiscal Host',
    );
  });
});
