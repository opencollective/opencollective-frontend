import React from 'react';
import { MockedProvider } from '@apollo/client/testing';
import { render, screen, waitFor, within } from '@testing-library/react';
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
  {
    __typename: 'Individual',
    id: 'acc_1',
    name: 'Ana',
    slug: 'ana',
    activePaypalSubscriptionsCount: 0,
    activeVirtualCardsCount: 0,
  },
  {
    __typename: 'Organization',
    id: 'acc_2',
    name: 'Org X',
    slug: 'org-x',
    activePaypalSubscriptionsCount: 0,
    activeVirtualCardsCount: 0,
  },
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
    expect(within(screen.getByRole('list')).getAllByRole('checkbox')).toHaveLength(1);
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

  const previewMock = {
    request: { query: previewHostBlockQuery, variables },
    result: { data: { blockAccountForHost: affected } },
  };
  const blockMock = (extraVariables, result) => ({
    request: {
      query: blockAccountForHostMutation,
      variables: { ...variables, reason: 'Fraud', relatedAccounts: [{ id: 'acc_2' }], ...extraVariables },
    },
    result,
  });
  const getNotifyCheckbox = () => screen.getByRole('checkbox', { name: 'Notify Ana by email' });
  const getMessageBox = () => screen.queryByRole('textbox', { name: 'Message to include in the email' });
  const getReasonBox = () => screen.getByRole('textbox', { name: /Reason/ });

  it('only asks for a message when the account is to be notified', async () => {
    renderModal(false, [previewMock]);
    await screen.findByRole('checkbox', { name: /Org X/ });

    expect(getNotifyCheckbox()).not.toBeChecked();
    expect(getMessageBox()).not.toBeInTheDocument();
    await userEvent.click(getNotifyCheckbox());
    expect(getMessageBox()).toBeInTheDocument();
    expect(screen.getByText(/The reason above is not shared/)).toBeInTheDocument();
    expect(screen.getByText(/emailed again if you unblock them/)).toBeInTheDocument();
    await userEvent.click(getNotifyCheckbox());
    expect(getMessageBox()).not.toBeInTheDocument();
  });

  it('sends the message when the account is to be notified, and requires one', async () => {
    const result = jest.fn(() => ({ data: { blockAccountForHost: affected } }));
    renderModal(false, [previewMock, blockMock({ notificationMessage: 'You broke our terms' }, result)]);
    await screen.findByRole('checkbox', { name: /Org X/ });

    await userEvent.type(getReasonBox(), 'Fraud');
    await userEvent.click(getNotifyCheckbox());
    const confirm = screen.getByRole('button', { name: 'Block' });
    expect(confirm).toBeDisabled();

    await userEvent.type(getMessageBox(), ' You broke our terms ');
    await userEvent.click(confirm);
    await waitFor(() => expect(result).toHaveBeenCalled());
  });

  it('does not send a message that was typed before unticking the notification', async () => {
    const result = jest.fn(() => ({ data: { blockAccountForHost: affected } }));
    renderModal(false, [previewMock, blockMock({}, result)]);
    await screen.findByRole('checkbox', { name: /Org X/ });

    await userEvent.type(getReasonBox(), 'Fraud');
    await userEvent.click(getNotifyCheckbox());
    await userEvent.type(getMessageBox(), 'Never mind');
    await userEvent.click(getNotifyCheckbox());
    await userEvent.click(screen.getByRole('button', { name: 'Block' }));
    await waitFor(() => expect(result).toHaveBeenCalled());
  });

  it('says that the admins are notified when blocking an organization', async () => {
    renderModal(false, [previewMock], 'ORGANIZATION');
    expect(await screen.findByRole('checkbox', { name: 'Notify the admins of Ana by email' })).not.toBeChecked();
  });

  describe('virtual cards', () => {
    const previewWithCards = (ofAna: number) => ({
      request: { query: previewHostBlockQuery, variables },
      result: {
        data: { blockAccountForHost: [{ ...affected[0], activeVirtualCardsCount: ofAna }, affected[1]] },
      },
    });
    const queryFreezeCheckbox = () => screen.queryByRole('checkbox', { name: 'Freeze their virtual cards' });

    const confirmBlock = async () => {
      await userEvent.type(getReasonBox(), 'Fraud');
      await userEvent.click(screen.getByRole('button', { name: 'Block' }));
    };

    it('offers to freeze them, ticked by default', async () => {
      const result = jest.fn(() => ({ data: { blockAccountForHost: affected } }));
      renderModal(false, [previewWithCards(1), blockMock({ freezeVirtualCards: true }, result)]);
      await screen.findByRole('checkbox', { name: /Org X/ });

      expect(queryFreezeCheckbox()).toBeChecked();
      expect(screen.getByText(/Cards stay frozen if you unblock/)).toBeInTheDocument();
      await confirmBlock();
      await waitFor(() => expect(result).toHaveBeenCalled());
    });

    it('leaves them active when unticked', async () => {
      const result = jest.fn(() => ({ data: { blockAccountForHost: affected } }));
      renderModal(false, [previewWithCards(1), blockMock({}, result)]);
      await screen.findByRole('checkbox', { name: /Org X/ });

      await userEvent.click(queryFreezeCheckbox());
      await confirmBlock();
      await waitFor(() => expect(result).toHaveBeenCalled());
    });

    it('is not offered when there are none', async () => {
      renderModal(false, [previewWithCards(0)]);
      await screen.findByRole('checkbox', { name: /Org X/ });
      expect(queryFreezeCheckbox()).not.toBeInTheDocument();
    });
  });

  describe('PayPal subscriptions', () => {
    // How many subscriptions each of the two accounts has
    const previewWith = (ofAna: number, ofOrg: number) => ({
      request: { query: previewHostBlockQuery, variables },
      result: {
        data: {
          blockAccountForHost: [
            { ...affected[0], activePaypalSubscriptionsCount: ofAna },
            { ...affected[1], activePaypalSubscriptionsCount: ofOrg },
          ],
        },
      },
    });
    const queryPauseCheckbox = () => screen.queryByRole('checkbox', { name: 'Pause their PayPal subscriptions' });

    const confirmBlock = async () => {
      await userEvent.type(getReasonBox(), 'Fraud');
      await userEvent.click(screen.getByRole('button', { name: 'Block' }));
    };

    it('offers to pause them, ticked by default', async () => {
      const result = jest.fn(() => ({ data: { blockAccountForHost: affected } }));
      renderModal(false, [previewWith(2, 0), blockMock({ pausePaypalSubscriptions: true }, result)]);
      await screen.findByRole('checkbox', { name: /Org X/ });

      expect(queryPauseCheckbox()).toBeChecked();
      expect(screen.getByText(/PayPal will email them/)).toBeInTheDocument();
      await confirmBlock();
      await waitFor(() => expect(result).toHaveBeenCalled());
    });

    it('leaves them running when unticked', async () => {
      const result = jest.fn(() => ({ data: { blockAccountForHost: affected } }));
      renderModal(false, [previewWith(2, 0), blockMock({}, result)]);
      await screen.findByRole('checkbox', { name: /Org X/ });

      await userEvent.click(queryPauseCheckbox());
      await confirmBlock();
      await waitFor(() => expect(result).toHaveBeenCalled());
    });

    it('is not offered when there are none', async () => {
      renderModal(false, [previewWith(0, 0)]);
      await screen.findByRole('checkbox', { name: /Org X/ });
      expect(queryPauseCheckbox()).not.toBeInTheDocument();
    });

    it('only counts the related accounts that are being blocked', async () => {
      const result = jest.fn(() => ({ data: { blockAccountForHost: [affected[0]] } }));
      renderModal(false, [previewWith(0, 1), blockMock({ relatedAccounts: [] }, result)]);
      const related = await screen.findByRole('checkbox', { name: /Org X/ });
      expect(queryPauseCheckbox()).toBeInTheDocument();

      await userEvent.click(related);
      expect(queryPauseCheckbox()).not.toBeInTheDocument();
      await confirmBlock();
      await waitFor(() => expect(result).toHaveBeenCalled());
    });
  });

  it('names the person who gets blocked when picking an incognito profile', async () => {
    const incognitoVariables = { ...variables, account: { id: 'acc_incognito' } };
    const result = jest.fn(() => ({ data: { blockAccountForHost: [affected[0]] } }));
    render(
      withRequiredProviders(
        <MockedProvider
          mocks={[
            {
              request: { query: previewHostBlockQuery, variables: incognitoVariables },
              result: { data: { blockAccountForHost: affected } },
            },
            {
              request: {
                query: blockAccountForHostMutation,
                variables: { ...incognitoVariables, reason: 'Fraud', relatedAccounts: [{ id: 'acc_2' }] },
              },
              result,
            },
          ]}
        >
          <HostBlockAccountModal
            open
            setOpen={jest.fn()}
            host={variables.host}
            account={{ id: 'acc_incognito', name: 'Incognito', type: 'INDIVIDUAL', isIncognito: true }}
            isBlocked={false}
          />
        </MockedProvider>,
      ),
    );

    expect(await screen.findByText(/Ana \(@ana\), the person behind this incognito profile/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Block Ana' })).toBeInTheDocument();
    // The person is not listed as a related account of their own incognito profile
    expect(screen.getAllByRole('checkbox', { name: /@/ })).toHaveLength(1);
    expect(screen.getByRole('checkbox', { name: /Org X.*Organization administered by Ana/ })).toBeChecked();

    await userEvent.type(getReasonBox(), 'Fraud');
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

  it('says that paused PayPal subscriptions are resumed on unblock', () => {
    renderModal(true, []);
    expect(screen.getByText(/PayPal subscriptions paused by the block are resumed/)).toBeInTheDocument();
  });

  it('says that frozen cards are not resumed on unblock', () => {
    renderModal(true, []);
    expect(screen.getByText(/Frozen virtual cards stay frozen/)).toBeInTheDocument();
  });

  it('unblocks a blocked account', async () => {
    const result = jest.fn(() => ({ data: { unblockAccountForHost: true } }));
    const setOpen = renderModal(true, [{ request: { query: unblockAccountForHostMutation, variables }, result }]);

    await userEvent.click(screen.getByRole('button', { name: 'Unblock' }));
    await waitFor(() => expect(setOpen).toHaveBeenCalledWith(false));
    expect(result).toHaveBeenCalled();
  });
});
