import '@testing-library/jest-dom';

import React from 'react';
import { ApolloClient, ApolloLink, InMemoryCache, Observable } from '@apollo/client';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Currency } from '../../lib/graphql/types/v2/graphql';
import { withRequiredProviders } from '../../test/providers';

import PayExpenseButton, { getDisabledMessage } from './PayExpenseButton';

const mockToast = jest.fn();

jest.mock('../ui/useToast', () => ({ useToast: () => ({ toast: mockToast }) }));
jest.mock('./PayExpenseModal', () => ({ __esModule: true, default: () => <div>pay-modal</div> }));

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

describe('PayExpenseButton', () => {
  type Props = React.ComponentProps<typeof PayExpenseButton>;
  type SecurityChecks = Props['expense']['securityChecks'];

  const highCheck = { __typename: 'SecurityCheck', level: 'HIGH', message: 'Risky payee', scope: 'PAYEE', details: '' };
  const lowCheck = { ...highCheck, level: 'LOW' };
  const loadChecks = jest.fn();

  const renderButton = (securityChecks?: SecurityChecks) => {
    const client = new ApolloClient({
      cache: new InMemoryCache(),
      link: new ApolloLink(
        operation =>
          new Observable(observer => {
            Promise.resolve()
              .then(() => loadChecks(operation.variables))
              .then(
                checks => {
                  observer.next({
                    data: { expense: { __typename: 'Expense', id: 'expense-1', securityChecks: checks } },
                  });
                  observer.complete();
                },
                error => observer.error(error),
              );
          }),
      ),
    });

    render(
      withRequiredProviders(
        <PayExpenseButton
          expense={
            {
              ...baseExpense,
              id: 'expense-1',
              amountInAccountCurrency: amount(100),
              securityChecks,
            } as Props['expense']
          }
          collective={collective as unknown as Props['collective']}
          host={host as Props['host']}
          onSubmit={jest.fn()}
        />,
        { ApolloProvider: { client } },
      ),
    );
    return userEvent.click(screen.getByRole('button', { name: 'Go to Pay' }));
  };

  beforeEach(() => {
    loadChecks.mockReset();
    mockToast.mockReset();
  });

  describe('when the list selected the security checks', () => {
    it('asks for confirmation before opening the pay modal', async () => {
      await renderButton([highCheck] as SecurityChecks);
      expect(await screen.findByText('Risky payee')).toBeInTheDocument();
      expect(screen.queryByText('pay-modal')).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Yes, Continue to Payment' }));
      expect(await screen.findByText('pay-modal')).toBeInTheDocument();
      expect(loadChecks).not.toHaveBeenCalled();
    });

    it.each([
      ['null', null],
      ['without any high-level check', [lowCheck]],
    ])('opens the pay modal directly when they are %s', async (_, checks) => {
      await renderButton(checks as SecurityChecks);
      expect(await screen.findByText('pay-modal')).toBeInTheDocument();
      expect(loadChecks).not.toHaveBeenCalled();
    });
  });

  describe('when the list did not select the security checks', () => {
    it('loads them and asks for confirmation', async () => {
      loadChecks.mockResolvedValue([highCheck]);
      await renderButton();
      expect(await screen.findByText('Risky payee')).toBeInTheDocument();
      expect(screen.queryByText('pay-modal')).not.toBeInTheDocument();
      expect(loadChecks).toHaveBeenCalledWith({ expense: { id: 'expense-1' } });

      await userEvent.click(screen.getByRole('button', { name: 'Yes, Continue to Payment' }));
      expect(await screen.findByText('pay-modal')).toBeInTheDocument();
    });

    it('loads them and opens the pay modal if there is nothing to confirm', async () => {
      loadChecks.mockResolvedValue(null);
      await renderButton();
      expect(await screen.findByText('pay-modal')).toBeInTheDocument();
      expect(loadChecks).toHaveBeenCalledTimes(1);
    });

    it('does not open the pay modal if they fail to load', async () => {
      loadChecks.mockRejectedValue(new Error('Network error'));
      await renderButton();
      await waitFor(() => expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'error' })));
      expect(screen.queryByText('pay-modal')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to Pay' })).toBeEnabled();
    });
  });
});
