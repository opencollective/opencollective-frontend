import '@testing-library/jest-dom';

import React from 'react';
import { MockedProvider } from '@apollo/client/testing';
import { render, screen } from '@testing-library/react';

import { withRequiredProviders } from '../../test/providers';

import { hostBlockedAccountWarningQuery } from '../HostBlockedAccountWarning';

import { ConfirmContributionForm } from './ConfirmContributionForm';

const order = {
  id: 'order_1',
  amount: { valueInCents: 5000, currency: 'USD' },
  totalAmount: { valueInCents: 5000, currency: 'USD' },
  fromAccount: { id: 'acc_1', slug: 'org-x', name: 'Org X', type: 'ORGANIZATION' },
  toAccount: {
    id: 'acc_2',
    slug: 'collective',
    name: 'Collective',
    type: 'COLLECTIVE',
    host: { id: 'acc_3', slug: 'host', settings: {}, features: {} },
  },
} as unknown as React.ComponentProps<typeof ConfirmContributionForm>['order'];

describe('ConfirmContributionForm', () => {
  it('warns when the contributor has been blocked since', async () => {
    const warning = {
      request: { query: hostBlockedAccountWarningQuery, variables: { slug: 'org-x', hostSlug: 'host' } },
      result: {
        data: {
          account: { __typename: 'Organization', id: 'acc_1', name: 'Org X', hostBlocks: [{ reason: 'Fraud' }] },
        },
      },
    };

    render(
      withRequiredProviders(
        <MockedProvider mocks={[warning]}>
          <ConfirmContributionForm order={order} onSubmit={jest.fn()} onSuccess={jest.fn()} onFailure={jest.fn()} />
        </MockedProvider>,
      ),
    );

    expect(await screen.findByText(/Org X is blocked by your fiscal host/)).toBeInTheDocument();
  });
});
