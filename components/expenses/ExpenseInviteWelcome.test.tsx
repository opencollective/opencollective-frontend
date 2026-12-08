import React from 'react';
import { MockedProvider } from '@apollo/client/testing';
import { render, screen, waitFor } from '@testing-library/react';
import { IntlProvider } from 'react-intl';

import LoggedInUser from '../../lib/LoggedInUser';
import { withRequiredProviders } from '../../test/providers';

import ExpenseInviteWelcome, { canSubmitDraftAsPayee, expenseInvitePayeeAccountQuery } from './ExpenseInviteWelcome';

const mockLoggedInUserContext: { LoggedInUser: LoggedInUser | null; loadingLoggedInUser: boolean } = {
  LoggedInUser: null,
  loadingLoggedInUser: false,
};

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
    data: { account: { __typename: 'Organization', id: 'org-id', slug: 'existing-org', name: 'Existing Org' } },
  },
};

const makeUser = (memberOf = []) =>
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
      'This expense must be submitted by Existing Org, and you are not an admin of it.',
    );
    expect(screen.queryByRole('button', { name: /continue submission/i })).not.toBeInTheDocument();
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
});

describe('canSubmitDraftAsPayee', () => {
  it('allows admins of the account, of its parent or of its fiscal host', () => {
    const account = { slug: 'project', parent: { slug: 'parent' }, host: { slug: 'host' } };
    expect(canSubmitDraftAsPayee(makeUser(), account)).toBe(false);
    expect(canSubmitDraftAsPayee(makeUser([{ role: 'MEMBER', collective: { slug: 'project' } }]), account)).toBe(false);
    expect(canSubmitDraftAsPayee(makeUser([{ role: 'ADMIN', collective: { slug: 'project' } }]), account)).toBe(true);
    expect(canSubmitDraftAsPayee(makeUser([{ role: 'ADMIN', collective: { slug: 'parent' } }]), account)).toBe(true);
    expect(canSubmitDraftAsPayee(makeUser([{ role: 'ADMIN', collective: { slug: 'host' } }]), account)).toBe(true);
    expect(canSubmitDraftAsPayee(makeUser(), { slug: 'some-user' })).toBe(true);
  });
});
