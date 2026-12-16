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
const searchedProject = makeAccount('project-250', 'Project 250', 'PROJECT');

const renderDialog = async () => {
  const operations: Operation[] = [];
  const client = new ApolloClient({
    cache: new InMemoryCache({ possibleTypes: { Account: ['Collective', 'Project'] } }),
    defaultOptions: { watchQuery: { fetchPolicy: 'no-cache' }, query: { fetchPolicy: 'no-cache' } },
    link: new ApolloLink(operation => {
      operations.push(operation);
      return new Observable(observer => {
        // The server returns the first projects, or only the ones matching the search term
        const nodes = operation.variables.searchTerm ? [searchedProject] : [currentProject];
        observer.next({ data: { account: { ...parent, childrenAccounts: { totalCount: nodes.length, nodes } } } });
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
  return { user, operations };
};

describe('editing the paying account of an expense', () => {
  it('searches the accounts on the server and keeps the current account displayed and the parent selectable', async () => {
    const { user, operations } = await renderDialog();
    const picker = await screen.findByRole('combobox');

    await waitFor(() => expect(operations.length).toBeGreaterThan(0));
    expect(operations[0].variables).toMatchObject({ accountSlug: 'parent', isActive: true, limit: 100 });
    expect(operations[0].variables.searchTerm).toBeUndefined();

    // The current account is displayed even though it is not in the results of the search
    expect(screen.getByText('Current Project')).toBeInTheDocument();

    await user.type(picker, 'Project 250');
    await waitFor(() => expect(operations.some(op => op.variables.searchTerm === 'Project 250')).toBe(true));
    expect(await screen.findByText('Project 250')).toBeInTheDocument();

    // Back to the first results: the parent account is offered as well
    await user.clear(picker);
    expect(await screen.findByText('Parent Collective')).toBeInTheDocument();
  });
});
