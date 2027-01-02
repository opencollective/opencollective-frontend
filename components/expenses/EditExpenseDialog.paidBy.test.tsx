import React from 'react';
import type { Operation } from '@apollo/client';
import { ApolloClient, ApolloLink, ApolloProvider, InMemoryCache, Observable } from '@apollo/client';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { ThemeProvider } from 'styled-components';

import theme from '../../lib/theme';

import { ModalProvider } from '../ModalContext';
import { TooltipProvider } from '../ui/Tooltip';

import type { ExpensePageExpense } from './types/ExpensePage';
import EditExpenseDialog from './EditExpenseDialog';

jest.mock('../../lib/hooks/useLoggedInUser', () => ({
  __esModule: true,
  default: () => ({ LoggedInUser: { collective: { slug: 'admin' }, hasPreviewFeatureEnabled: () => false } }),
}));

const makeAccount = (id: string, name: string, type: string) => ({
  __typename: type === 'COLLECTIVE' ? 'Collective' : 'Project',
  id,
  slug: id,
  name,
  type,
  isActive: true,
  isArchived: false,
  imageUrl: null,
});

const parent = makeAccount('parent', 'Parent Collective', 'COLLECTIVE');
const currentProject = makeAccount('current-project', 'Current Project', 'PROJECT');
const loadedProject = makeAccount('project-loaded', 'Loaded Project Alpha', 'PROJECT');
const farProject = makeAccount('project-250', 'Distant Initiative', 'PROJECT');

const renderDialog = async ({ totalCount }: { totalCount: number }) => {
  const operations: Operation[] = [];
  const client = new ApolloClient({
    cache: new InMemoryCache({ possibleTypes: { Account: ['Collective', 'Project'] } }),
    defaultOptions: { watchQuery: { fetchPolicy: 'no-cache' }, query: { fetchPolicy: 'no-cache' } },
    link: new ApolloLink(operation => {
      operations.push(operation);
      return new Observable(observer => {
        // The server returns the first projects, or the ones matching the whole word searched (and the loaded one too)
        const nodes = operation.variables.searchTerm
          ? [loadedProject, farProject].filter(a => a.name.toLowerCase().includes(operation.variables.searchTerm))
          : [currentProject, loadedProject];
        const count = operation.variables.searchTerm ? nodes.length : totalCount;
        observer.next({ data: { account: { ...parent, childrenAccounts: { totalCount: count, nodes } } } });
        observer.complete();
      });
    }),
  });
  const expense = {
    id: 'expense-1',
    legacyId: 1,
    account: { ...currentProject, parent: { slug: parent.slug } },
    payee: { id: 'payee', slug: 'payee' },
  };
  const user = userEvent.setup();
  render(
    <ApolloProvider client={client}>
      <IntlProvider locale="en">
        <ThemeProvider theme={theme}>
          <TooltipProvider>
            <ModalProvider>
              <EditExpenseDialog
                expense={expense as unknown as ExpensePageExpense}
                field="paidBy"
                title="Edit paid by"
                trigger={<button>Edit paid by</button>}
                showTriggerTooltip={false}
              />
            </ModalProvider>
          </TooltipProvider>
        </ThemeProvider>
      </IntlProvider>
    </ApolloProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Edit paid by' }));
  const picker = await screen.findByRole('combobox');
  await waitFor(() => expect(operations.length).toBeGreaterThan(0));
  return { user, operations, picker };
};

const searchOperations = (operations: Operation[]) => operations.filter(op => op.variables.searchTerm);

describe('editing the paying account of an expense', () => {
  it('loads the first active accounts, displays the current one and offers the parent', async () => {
    const { user, operations, picker } = await renderDialog({ totalCount: 2 });
    expect(operations[0].variables).toMatchObject({ accountSlug: 'parent', isActive: true, limit: 100 });
    expect(operations[0].variables.searchTerm).toBeUndefined();
    expect(screen.getByText('Current Project')).toBeInTheDocument();

    await user.click(picker);
    expect(await screen.findByText('Parent Collective')).toBeInTheDocument();
  });

  it('finds a loaded account with a partial word, without searching on the server', async () => {
    const { user, operations, picker } = await renderDialog({ totalCount: 2 });
    await user.type(picker, 'alph');
    expect(await screen.findByText('Loaded Project Alpha')).toBeInTheDocument();
    await new Promise(resolve => setTimeout(resolve, 600));
    expect(searchOperations(operations)).toHaveLength(0);
  });

  it('finds an account beyond the first 100 with a whole word, once', async () => {
    const { user, operations, picker } = await renderDialog({ totalCount: 250 });
    await user.type(picker, 'distant');
    expect(await screen.findByText('Distant Initiative')).toBeInTheDocument();
    expect(searchOperations(operations).length).toBeGreaterThan(0);
    expect(searchOperations(operations).at(-1)!.variables).toMatchObject({ searchTerm: 'distant', isActive: true });
  });

  it('does not list an account twice when the search also returns a loaded one', async () => {
    const { user, picker } = await renderDialog({ totalCount: 250 });
    await user.type(picker, 'loaded');
    await waitFor(() => expect(screen.getAllByText('Loaded Project Alpha')).toHaveLength(1));
    await new Promise(resolve => setTimeout(resolve, 600));
    expect(screen.getAllByText('Loaded Project Alpha')).toHaveLength(1);
  });
});
