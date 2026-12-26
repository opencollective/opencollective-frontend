import '@testing-library/jest-dom';

import React from 'react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { render, screen, waitFor } from '@testing-library/react';

import { withRequiredProviders } from '../test/providers';

import { HostBlockedAccountWarning, hostBlockedAccountWarningQuery } from './HostBlockedAccountWarning';

const mock = (hostBlocks: { reason: string }[]) => {
  const result = jest.fn(() => ({
    data: { account: { __typename: 'Organization', id: 'acc_1', name: 'Org X', hostBlocks } },
  }));
  return { request: { query: hostBlockedAccountWarningQuery, variables: { slug: 'org-x', hostSlug: 'host' } }, result };
};

const renderWarning = (mocks: MockedResponse[], accountSlug?: string) =>
  render(
    withRequiredProviders(
      <MockedProvider mocks={mocks}>
        <HostBlockedAccountWarning hostSlug="host" accountSlug={accountSlug} />
      </MockedProvider>,
    ),
  );

describe('HostBlockedAccountWarning', () => {
  it('warns that the account is blocked, with the reason', async () => {
    renderWarning([mock([{ reason: 'Fraudulent invoices' }])], 'org-x');

    expect(await screen.findByText(/Org X is blocked by your fiscal host/)).toBeInTheDocument();
    expect(screen.getByText(/Fraudulent invoices/)).toBeInTheDocument();
    expect(screen.getByText(/You can still record this contribution/)).toBeInTheDocument();
  });

  it('shows nothing for accounts that are not blocked', async () => {
    const response = mock([]);
    const { container } = renderWarning([response], 'org-x');

    await waitFor(() => expect(response.result).toHaveBeenCalled());
    expect(container).not.toHaveTextContent('blocked');
  });

  it('shows nothing until an account is picked', () => {
    const { container } = renderWarning([]);
    expect(container).not.toHaveTextContent('blocked');
  });
});
