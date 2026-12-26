import React from 'react';
import { InMemoryCache } from '@apollo/client';
import { MockedProvider } from '@apollo/client/testing';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { GraphQLError } from 'graphql';
import { IntlProvider } from 'react-intl';

import LoggedInUser from '../../lib/LoggedInUser';
import { withRequiredProviders } from '../../test/providers';

import ExpenseInviteWelcome, { expenseInvitePayeeAccountQuery } from './ExpenseInviteWelcome';

const mockLoggedInUserContext: {
  LoggedInUser: LoggedInUser | null;
  loadingLoggedInUser: boolean;
  logout: jest.Mock;
} = {
  LoggedInUser: null,
  loadingLoggedInUser: false,
  logout: jest.fn(),
};

const mockRouterPush = jest.fn();
jest.mock('next/router', () => ({
  useRouter: () => ({ asPath: '/', push: mockRouterPush }),
}));

jest.mock('../../lib/hooks/useLoggedInUser', () => ({
  __esModule: true,
  default: () => mockLoggedInUserContext,
}));

const baseExpense = {
  id: 'expense-id',
  legacyId: 42,
  createdAt: new Date('2026-01-01'),
  createdByAccount: {
    id: 'account-id',
    legacyId: 1,
    slug: 'inviter',
    name: 'Inviter',
    type: 'INDIVIDUAL',
  },
  permissions: {
    canDeclineExpenseInvite: false,
  },
} as unknown as React.ComponentProps<typeof ExpenseInviteWelcome>['expense'];

const expenseForExistingOrg = {
  ...baseExpense,
  draft: { payee: { id: 123, slug: 'existing-org', name: 'Existing Org' } },
} as unknown as React.ComponentProps<typeof ExpenseInviteWelcome>['expense'];

const existingOrgMock = {
  request: { query: expenseInvitePayeeAccountQuery, variables: { slug: 'existing-org' } },
  result: {
    data: {
      account: {
        __typename: 'Organization',
        id: 'org-id',
        slug: 'existing-org',
        name: 'Existing Org',
        type: 'ORGANIZATION',
      },
    },
  },
};

// Interface fragments (`... on AccountWithHost`) only match with the app's possible types
const cache = () =>
  new InMemoryCache({
    possibleTypes: {
      Account: ['Collective', 'Host', 'Individual', 'Organization', 'Vendor'],
      AccountWithHost: ['Collective'],
    },
  });

const renderWithMocks = (expense: any, mocks: any) =>
  render(
    <MockedProvider mocks={mocks} cache={cache()}>
      <IntlProvider locale="en">
        <ExpenseInviteWelcome expense={expense} draftKey="draft-key" onContinueSubmissionClick={jest.fn()} />
      </IntlProvider>
    </MockedProvider>,
  );

const makeUser = (memberOf: unknown[] = []) =>
  new LoggedInUser({ id: 1, CollectiveId: 1, collective: { id: 1, slug: 'some-user' }, memberOf });

describe('ExpenseInviteWelcome', () => {
  beforeEach(() => {
    mockLoggedInUserContext.LoggedInUser = null;
    mockLoggedInUserContext.loadingLoggedInUser = false;
  });

  it('shows the continue button even when the draft has no recipient note', () => {
    render(
      withRequiredProviders(
        <ExpenseInviteWelcome expense={baseExpense} draftKey="draft-key" onContinueSubmissionClick={jest.fn()} />,
      ),
    );

    expect(screen.getByRole('button', { name: /continue submission/i })).toBeInTheDocument();
  });

  it('shows the recipient note when the draft has one', () => {
    render(
      withRequiredProviders(
        <ExpenseInviteWelcome
          expense={{ ...baseExpense, draft: { recipientNote: 'Please fill in your payout details' } }}
          draftKey="draft-key"
          onContinueSubmissionClick={jest.fn()}
        />,
      ),
    );

    expect(screen.getByText('Please fill in your payout details')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continue submission/i })).toBeInTheDocument();
  });

  it('lets a logged out user continue when the draft is addressed to a new payee', () => {
    render(
      withRequiredProviders(
        <ExpenseInviteWelcome
          expense={{ ...baseExpense, draft: { payee: { name: 'New Person' } } }}
          draftKey="draft-key"
          onContinueSubmissionClick={jest.fn()}
        />,
      ),
    );

    expect(screen.getByRole('button', { name: /continue submission/i })).toBeInTheDocument();
  });

  it('asks a logged out user to sign in as an admin when the draft is addressed to an existing account', async () => {
    // Drafts created from a slug don't store the payee's name: it comes from the account query
    const expenseWithSlugOnly = { ...baseExpense, draft: { payee: { slug: 'existing-org' } } };
    render(
      <MockedProvider mocks={[existingOrgMock]}>
        <IntlProvider locale="en">
          <ExpenseInviteWelcome
            expense={expenseWithSlugOnly}
            draftKey="draft-key"
            onContinueSubmissionClick={jest.fn()}
          />
        </IntlProvider>
      </MockedProvider>,
    );

    expect(screen.queryByRole('button', { name: /continue submission/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/signin?next=%2F');
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'This expense must be submitted by Existing Org. Please sign in as an admin of Existing Org to continue.',
      ),
    );
  });

  it('blocks a logged in user who is not an admin of the existing payee account', async () => {
    mockLoggedInUserContext.LoggedInUser = makeUser();
    render(
      <MockedProvider mocks={[existingOrgMock]}>
        <IntlProvider locale="en">
          <ExpenseInviteWelcome
            expense={expenseForExistingOrg}
            draftKey="draft-key"
            onContinueSubmissionClick={jest.fn()}
          />
        </IntlProvider>
      </MockedProvider>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This expense must be submitted by Existing Org. You are not an admin of it: please sign in with an account that administers Existing Org',
    );
    expect(screen.queryByRole('button', { name: /continue submission/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in with a different account' })).toBeInTheDocument();
  });

  it('still goes to the sign in page when switching accounts and the logout request fails', async () => {
    mockLoggedInUserContext.LoggedInUser = makeUser();
    mockLoggedInUserContext.logout.mockRejectedValueOnce(new Error('Network error'));
    renderWithMocks(expenseForExistingOrg, [existingOrgMock]);

    fireEvent.click(await screen.findByRole('button', { name: 'Sign in with a different account' }));

    await waitFor(() =>
      expect(mockRouterPush).toHaveBeenCalledWith({
        pathname: '/signin',
        query: { next: '/' },
      }),
    );
    expect(mockLoggedInUserContext.logout).toHaveBeenCalledWith({ skipQueryRefetch: true });
  });

  it('lets an admin of the existing payee account continue', async () => {
    mockLoggedInUserContext.LoggedInUser = makeUser([{ role: 'ADMIN', collective: { slug: 'existing-org' } }]);
    render(
      <MockedProvider mocks={[existingOrgMock]}>
        <IntlProvider locale="en">
          <ExpenseInviteWelcome
            expense={expenseForExistingOrg}
            draftKey="draft-key"
            onContinueSubmissionClick={jest.fn()}
          />
        </IntlProvider>
      </MockedProvider>,
    );

    expect(await screen.findByRole('button', { name: /continue submission/i })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('lets an admin of the payee fiscal host continue', async () => {
    mockLoggedInUserContext.LoggedInUser = makeUser([{ role: 'ADMIN', collective: { slug: 'payee-host' } }]);
    const hostedMock = {
      request: { query: expenseInvitePayeeAccountQuery, variables: { slug: 'existing-org' } },
      result: {
        data: {
          account: {
            __typename: 'Collective',
            id: 'collective-id',
            slug: 'existing-org',
            name: 'Existing Org',
            type: 'COLLECTIVE',
            host: { __typename: 'Host', id: 'host-id', slug: 'payee-host' },
          },
        },
      },
    };
    renderWithMocks(expenseForExistingOrg, [hostedMock]);

    expect(await screen.findByRole('button', { name: /continue submission/i })).toBeInTheDocument();
  });

  it('asks to sign in as the payee itself when the draft is addressed to an existing individual', async () => {
    const individualMock = {
      request: { query: expenseInvitePayeeAccountQuery, variables: { slug: 'jane' } },
      result: {
        data: {
          account: { __typename: 'Individual', id: 'jane-id', slug: 'jane', name: 'Jane Doe', type: 'INDIVIDUAL' },
        },
      },
    };
    renderWithMocks({ ...baseExpense, draft: { payee: { slug: 'jane' } } }, [individualMock]);

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'This expense must be submitted by Jane Doe. Please sign in as Jane Doe to continue.',
      ),
    );
  });

  it('offers a retry instead of blocking when the payee lookup fails', async () => {
    mockLoggedInUserContext.LoggedInUser = makeUser([{ role: 'ADMIN', collective: { slug: 'existing-org' } }]);
    const failingMock = {
      request: { query: expenseInvitePayeeAccountQuery, variables: { slug: 'existing-org' } },
      error: new Error('Network error'),
    };
    renderWithMocks(expenseForExistingOrg, [failingMock, existingOrgMock]);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'We could not check whether you can submit this expense for Existing Org. Please try again.',
    );
    expect(screen.queryByRole('button', { name: /continue submission/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: /continue submission/i })).toBeInTheDocument();
  });

  it('blocks a logged in user who cannot see the private payee account', async () => {
    mockLoggedInUserContext.LoggedInUser = makeUser();
    const privateMock = {
      request: { query: expenseInvitePayeeAccountQuery, variables: { slug: 'existing-org' } },
      result: {
        errors: [new GraphQLError('This account is private.', { extensions: { code: 'Forbidden' } })],
      },
    };
    renderWithMocks(expenseForExistingOrg, [privateMock]);

    expect(await screen.findByRole('alert')).toHaveTextContent('You are not an admin of it');
  });
});
