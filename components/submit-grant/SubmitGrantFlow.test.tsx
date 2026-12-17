import '@testing-library/jest-dom';

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';

import { withRequiredProviders } from '../../test/providers';

jest.mock('../../lib/address', () => ({ getAddressFormFields: () => ({ fields: [], optionalFields: [] }) }));

jest.mock('next/router', () => ({
  ...jest.requireActual('next/router'),
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), query: {}, asPath: '/' }),
}));

jest.mock('@/lib/hooks/useLoggedInUser', () => ({
  __esModule: true,
  default: () => ({ LoggedInUser: null, refetchLoggedInUser: jest.fn() }),
}));

import {
  collective,
  existingExpense,
  individual,
  loggedInAccount,
} from '../submit-expense/testing/expense-form-fixtures';
import type { ExpenseFormWorld } from '../submit-expense/testing/expense-form-test-utils';
import {
  answerFormQuery,
  createMockApolloClient,
  mutationResult,
  settle,
  silenceApolloMissingFieldErrors,
} from '../submit-expense/testing/expense-form-test-utils';

import SubmitGrantFlow from './SubmitGrantFlow';

silenceApolloMissingFieldErrors();

beforeAll(() => {
  global.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  } as unknown as typeof IntersectionObserver;
});

const grantAccount = (slug: string, name: string) =>
  collective({ slug, name, id: `${slug}-id`, supportedExpenseTypes: ['GRANT'] });

const ACCOUNT_A = grantAccount('collective-a', 'Collective A');
const ACCOUNT_B = grantAccount('collective-b', 'Collective B');

const draftGrant = (account: Record<string, unknown>) =>
  existingExpense({
    type: 'GRANT',
    status: 'DRAFT',
    description: 'Draft grant',
    account,
    draft: { recipientNote: null },
  });

const renderFlow = (opts: { world: ExpenseFormWorld; expenseId?: number; draftKey?: string }) => {
  const mock = createMockApolloClient({
    ExpenseFormSchema: answerFormQuery(opts.world),
    CreateExpenseFromDashboard: () => mutationResult(1),
    InviteExpenseFromDashboard: () => mutationResult(2),
    EditExpenseFromDashboard: () => mutationResult(3),
  });

  render(
    withRequiredProviders(
      <SubmitGrantFlow
        account={{ id: ACCOUNT_A.id, slug: ACCOUNT_A.slug, name: ACCOUNT_A.name }}
        expenseId={opts.expenseId}
        draftKey={opts.draftKey}
        handleOnClose={jest.fn()}
      />,
      { ApolloProvider: { client: mock.client } },
    ),
  );

  return mock;
};

const world = (expense?: Record<string, unknown>): ExpenseFormWorld => ({
  loggedInAccount: loggedInAccount({ slug: 'jane' }),
  accounts: {
    [ACCOUNT_A.slug]: ACCOUNT_A,
    [ACCOUNT_B.slug]: ACCOUNT_B,
    jane: individual({ slug: 'jane' }),
  },
  expense: expense ?? null,
});

describe('SubmitGrantFlow', () => {
  it('only continues a draft that belongs to the page account', async () => {
    const mock = renderFlow({ world: world(draftGrant(ACCOUNT_B)), expenseId: 555, draftKey: 'key' });

    expect(await screen.findByText('Oops! Page not found')).toBeInTheDocument();
    await settle();
    expect(screen.getByText('Oops! Page not found')).toBeInTheDocument();
    expect(screen.queryByText('Grant Provider')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Proceed' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit Grant Request' })).not.toBeInTheDocument();
    expect(screen.queryByText('Grant request to Collective A')).not.toBeInTheDocument();
    expect(mock.operationsNamed('EditExpenseFromDashboard')).toHaveLength(0);
  });

  it('continues a draft of the page account', async () => {
    renderFlow({ world: world(draftGrant(ACCOUNT_A)), expenseId: 555, draftKey: 'key' });

    await waitFor(() => expect(screen.getByRole('button', { name: 'Proceed' })).toBeEnabled());
    await settle();
    expect(screen.getByText('Grant Provider')).toBeInTheDocument();
    expect(screen.getByText('Grant request to Collective A')).toBeInTheDocument();
    expect(screen.queryByText('Oops! Page not found')).not.toBeInTheDocument();
  });

  it('starts a new grant request when no draft is given', async () => {
    const mock = renderFlow({ world: world() });

    await waitFor(() => expect(screen.getByRole('button', { name: 'Proceed' })).toBeEnabled());
    await settle();
    expect(screen.getByText('Grant Provider')).toBeInTheDocument();
    expect(screen.getByText('Grant request to Collective A')).toBeInTheDocument();
    expect(screen.queryByText('Oops! Page not found')).not.toBeInTheDocument();
    expect(mock.operationsNamed('ExpenseFormSchema').every(o => !o.variables.hasExpenseId)).toBe(true);
  });
});
