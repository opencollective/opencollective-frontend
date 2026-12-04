import React from 'react';
import { MockedProvider } from '@apollo/client/testing';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { withRequiredProviders } from '../test/providers';

import {
  blockAccountForHostMutation,
  HostBlockAccountModal,
  previewHostBlockQuery,
  unblockAccountForHostMutation,
} from './HostBlockAccountModal';

const variables = { host: { slug: 'host' }, account: { id: 'acc_1' } };
const affected = [
  { __typename: 'Individual', id: 'acc_1', name: 'Ana', slug: 'ana' },
  { __typename: 'Organization', id: 'acc_2', name: 'Org X', slug: 'org-x' },
];

const renderModal = (isBlocked, mocks, type: 'INDIVIDUAL' | 'ORGANIZATION' = 'INDIVIDUAL') => {
  const setOpen = jest.fn();
  render(
    withRequiredProviders(
      <MockedProvider mocks={mocks}>
        <HostBlockAccountModal
          open
          setOpen={setOpen}
          host={variables.host}
          account={{ id: 'acc_1', name: 'Ana', type }}
          isBlocked={isBlocked}
        />
      </MockedProvider>,
    ),
  );
  return setOpen;
};

describe('HostBlockAccountModal', () => {
  it('names the affected accounts and requires a reason before blocking', async () => {
    const result = jest.fn(() => ({ data: { blockAccountForHost: affected } }));
    const setOpen = renderModal(false, [
      { request: { query: previewHostBlockQuery, variables }, result: { data: { blockAccountForHost: affected } } },
      {
        request: {
          query: blockAccountForHostMutation,
          variables: { ...variables, reason: 'Fraud', relatedAccounts: [{ id: 'acc_2' }] },
        },
        result,
      },
    ]);

    expect(await screen.findByRole('checkbox', { name: /Org X \(@org-x\)/ })).toBeChecked();
    expect(screen.getByText('Also block related accounts:')).toBeInTheDocument();
    expect(screen.getByText('Organization administered by Ana')).toBeInTheDocument();
    // The picked account is not one of the options
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    const confirm = screen.getByRole('button', { name: 'Block' });
    expect(confirm).toBeDisabled();

    await userEvent.type(screen.getByRole('textbox'), 'Fraud');
    await userEvent.click(confirm);
    await waitFor(() => expect(setOpen).toHaveBeenCalledWith(false));
    expect(result).toHaveBeenCalled();
  });

  it('leaves unticked accounts out of the block', async () => {
    const result = jest.fn(() => ({ data: { blockAccountForHost: [affected[0]] } }));
    renderModal(false, [
      { request: { query: previewHostBlockQuery, variables }, result: { data: { blockAccountForHost: affected } } },
      {
        request: {
          query: blockAccountForHostMutation,
          variables: { ...variables, reason: 'Fraud', relatedAccounts: [] },
        },
        result,
      },
    ]);

    await userEvent.click(await screen.findByRole('checkbox', { name: /Org X \(@org-x\)/ }));
    await userEvent.type(screen.getByRole('textbox'), 'Fraud');
    await userEvent.click(screen.getByRole('button', { name: 'Block' }));
    await waitFor(() => expect(result).toHaveBeenCalled());
  });

  it('explains that the related accounts of an organization are its admins', async () => {
    renderModal(
      false,
      [{ request: { query: previewHostBlockQuery, variables }, result: { data: { blockAccountForHost: affected } } }],
      'ORGANIZATION',
    );
    expect(await screen.findByText('Admin of Ana')).toBeInTheDocument();
  });

  it('unblocks a blocked account', async () => {
    const result = jest.fn(() => ({ data: { unblockAccountForHost: true } }));
    const setOpen = renderModal(true, [{ request: { query: unblockAccountForHostMutation, variables }, result }]);

    await userEvent.click(screen.getByRole('button', { name: 'Unblock' }));
    await waitFor(() => expect(setOpen).toHaveBeenCalledWith(false));
    expect(result).toHaveBeenCalled();
  });
});
