import React from 'react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GraphQLError } from 'graphql';

import { withRequiredProviders } from '../test/providers';

import {
  blockableAccountsQuery,
  blockAccountForHostMutation,
  HostBlockAccountModal,
  unblockAccountForHostMutation,
} from './HostBlockAccountModal';

const mockToast = jest.fn();
jest.mock('./ui/useToast', () => ({ useToast: () => ({ toast: mockToast }) }));

const variables = { host: { slug: 'host' }, account: { id: 'acc_1' } };
const people = [
  { __typename: 'Individual', id: 'acc_1', name: 'Ana', slug: 'ana' },
  { __typename: 'Organization', id: 'acc_2', name: 'Org X', slug: 'org-x' },
];
const affected = people.map(account => ({
  __typename: 'HostBlockableAccount',
  account,
  activePaypalSubscriptionsCount: 0,
  activeVirtualCardsCount: 0,
}));

type Counts = { paused?: number; failed?: number; frozen?: number; failedCards?: number };
// What the API returns once the accounts are blocked, with what it did to each
const blockResult = (accounts = affected, counts: Counts[] = []) =>
  ({
    data: {
      blockAccountForHost: {
        __typename: 'BlockAccountForHostResult',
        accounts: accounts.map(({ account }, index) => ({
          __typename: 'BlockedAccountOutcome',
          account,
          pausedPaypalSubscriptionsCount: counts[index]?.paused ?? 0,
          failedPaypalSubscriptionsCount: counts[index]?.failed ?? 0,
          frozenVirtualCardsCount: counts[index]?.frozen ?? 0,
          failedVirtualCardsCount: counts[index]?.failedCards ?? 0,
        })),
      },
    },
  }) as const;

const previewVariables = (v: { host: { slug: string }; account: { id: string } }) => ({
  hostSlug: v.host.slug,
  account: v.account,
});
const previewResult = (accounts: unknown[]) => ({
  data: { host: { __typename: 'Host', id: 'host_1', blockableAccounts: accounts } },
});

const renderModal = (
  isBlocked: boolean,
  mocks: MockedResponse[],
  type: 'INDIVIDUAL' | 'ORGANIZATION' = 'INDIVIDUAL',
  blockId?: string,
) => {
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
          blockId={blockId}
        />
      </MockedProvider>,
    ),
  );
  return setOpen;
};

describe('HostBlockAccountModal', () => {
  it('names the affected accounts and requires a reason before blocking', async () => {
    const result = jest.fn(() => blockResult());
    const setOpen = renderModal(false, [
      {
        request: { query: blockableAccountsQuery, variables: previewVariables(variables) },
        result: previewResult(affected),
      },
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

  it('cannot be dismissed while it is blocking, as its result has to be seen', async () => {
    const setOpen = renderModal(false, [
      {
        request: { query: blockableAccountsQuery, variables: previewVariables(variables) },
        result: previewResult(affected),
      },
      {
        request: {
          query: blockAccountForHostMutation,
          variables: { ...variables, reason: 'Fraud', relatedAccounts: [{ id: 'acc_2' }] },
        },
        result: blockResult(),
        delay: 200,
      },
    ]);
    await screen.findByRole('checkbox', { name: /Org X \(@org-x\)/ });
    await userEvent.type(screen.getByRole('textbox'), 'Fraud');
    await userEvent.click(screen.getByRole('button', { name: 'Block' }));

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(document.querySelector('[data-cy="confirm-host-block"]')).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(setOpen).not.toHaveBeenCalled();

    await waitFor(() => expect(setOpen).toHaveBeenCalledWith(false));
  });

  it('leaves unticked accounts out of the block', async () => {
    const result = jest.fn(() => blockResult([affected[0]]));
    renderModal(false, [
      {
        request: { query: blockableAccountsQuery, variables: previewVariables(variables) },
        result: previewResult(affected),
      },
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
    request: { query: blockableAccountsQuery, variables: previewVariables(variables) },
    result: previewResult(affected),
  };
  const blockMock = (extraVariables: Record<string, unknown>, result: jest.Mock) => ({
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
    const result = jest.fn(() => blockResult());
    renderModal(false, [previewMock, blockMock({ notificationMessage: 'You broke our terms' }, result)]);
    await screen.findByRole('checkbox', { name: /Org X/ });

    await userEvent.type(getReasonBox(), 'Fraud');
    await userEvent.click(getNotifyCheckbox());
    const confirm = screen.getByRole('button', { name: 'Block' });
    expect(confirm).toBeDisabled();

    await userEvent.type(getMessageBox()!, ' You broke our terms ');
    await userEvent.click(confirm);
    await waitFor(() => expect(result).toHaveBeenCalled());
  });

  it('does not send a message that was typed before unticking the notification', async () => {
    const result = jest.fn(() => blockResult());
    renderModal(false, [previewMock, blockMock({}, result)]);
    await screen.findByRole('checkbox', { name: /Org X/ });

    await userEvent.type(getReasonBox(), 'Fraud');
    await userEvent.click(getNotifyCheckbox());
    await userEvent.type(getMessageBox()!, 'Never mind');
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
      request: { query: blockableAccountsQuery, variables: previewVariables(variables) },
      result: previewResult([{ ...affected[0], activeVirtualCardsCount: ofAna }, affected[1]]),
    });
    const queryFreezeCheckbox = () => screen.queryByRole('checkbox', { name: 'Freeze their virtual cards' });

    const confirmBlock = async () => {
      await userEvent.type(getReasonBox(), 'Fraud');
      await userEvent.click(screen.getByRole('button', { name: 'Block' }));
    };

    it('offers to freeze them, ticked by default', async () => {
      const result = jest.fn(() => blockResult());
      renderModal(false, [previewWithCards(1), blockMock({ freezeVirtualCards: true }, result)]);
      await screen.findByRole('checkbox', { name: /Org X/ });

      expect(queryFreezeCheckbox()).toBeChecked();
      expect(screen.getByText(/Unblocking resumes them/)).toBeInTheDocument();
      await confirmBlock();
      await waitFor(() => expect(result).toHaveBeenCalled());
    });

    it('leaves them active when unticked', async () => {
      const result = jest.fn(() => blockResult());
      renderModal(false, [previewWithCards(1), blockMock({}, result)]);
      await screen.findByRole('checkbox', { name: /Org X/ });

      await userEvent.click(queryFreezeCheckbox()!);
      await confirmBlock();
      await waitFor(() => expect(result).toHaveBeenCalled());
    });

    it('is not offered when there are none', async () => {
      renderModal(false, [previewWithCards(0)]);
      await screen.findByRole('checkbox', { name: /Org X/ });
      expect(queryFreezeCheckbox()).not.toBeInTheDocument();
    });
  });

  describe('when something could not be paused', () => {
    const preview = {
      request: { query: blockableAccountsQuery, variables: previewVariables(variables) },
      result: previewResult([
        { ...affected[0], activePaypalSubscriptionsCount: 2, activeVirtualCardsCount: 1 },
        affected[1],
      ]),
    };
    // The API reports what it could not pause
    const stillActive = (paypal: number, cards: number) =>
      jest.fn(() => blockResult(affected, [{ failed: paypal, failedCards: cards }]));
    const confirmBlock = async () => {
      await screen.findByRole('checkbox', { name: /Org X/ });
      await userEvent.type(getReasonBox(), 'Fraud');
      await userEvent.click(screen.getByRole('button', { name: 'Block' }));
    };
    const bothOptions = { pausePaypalSubscriptions: true, freezeVirtualCards: true };

    it('says what is left, and stays open', async () => {
      const setOpen = renderModal(false, [preview, blockMock(bothOptions, stillActive(1, 1))]);
      await confirmBlock();

      expect(await screen.findByRole('heading', { name: 'Ana is blocked' })).toBeInTheDocument();
      expect(screen.getByText('Ana: 1 PayPal subscription could not be paused')).toBeInTheDocument();
      expect(screen.getByText('Ana: 1 virtual card could not be frozen')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Block' })).not.toBeInTheDocument();
      expect(setOpen).not.toHaveBeenCalled();

      await userEvent.click(screen.getByRole('button', { name: 'Got it' }));
      expect(setOpen).toHaveBeenCalledWith(false);
    });

    it('summarizes what was blocked, paused and frozen in a toast', async () => {
      const result = jest.fn(() => blockResult(affected, [{ paused: 2, frozen: 1 }, { paused: 1 }]));
      const setOpen = renderModal(false, [preview, blockMock(bothOptions, result)]);
      await confirmBlock();

      await waitFor(() => expect(setOpen).toHaveBeenCalledWith(false));
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success' }));
      render(withRequiredProviders(<div>{mockToast.mock.calls.at(-1)![0].message}</div>));
      expect(screen.getByText('2 accounts blocked')).toBeInTheDocument();
      expect(screen.getByText('Ana: 2 PayPal subscriptions paused, 1 virtual card frozen')).toBeInTheDocument();
      expect(screen.getByText('Org X: 1 PayPal subscription paused')).toBeInTheDocument();
    });

    it('closes when everything asked for was paused', async () => {
      const setOpen = renderModal(false, [preview, blockMock(bothOptions, stillActive(0, 0))]);
      await confirmBlock();
      await waitFor(() => expect(setOpen).toHaveBeenCalledWith(false));
    });

    it('does not report what the host chose to leave active', async () => {
      const setOpen = renderModal(false, [preview, blockMock({ freezeVirtualCards: true }, stillActive(0, 0))]);
      await screen.findByRole('checkbox', { name: /Org X/ });
      await userEvent.click(screen.getByRole('checkbox', { name: 'Pause their PayPal subscriptions' }));
      await confirmBlock();
      await waitFor(() => expect(setOpen).toHaveBeenCalledWith(false));
    });
  });

  describe('PayPal subscriptions', () => {
    // How many subscriptions each of the two accounts has
    const previewWith = (ofAna: number, ofOrg: number) => ({
      request: { query: blockableAccountsQuery, variables: previewVariables(variables) },
      result: previewResult([
        { ...affected[0], activePaypalSubscriptionsCount: ofAna },
        { ...affected[1], activePaypalSubscriptionsCount: ofOrg },
      ]),
    });
    const queryPauseCheckbox = () => screen.queryByRole('checkbox', { name: 'Pause their PayPal subscriptions' });

    const confirmBlock = async () => {
      await userEvent.type(getReasonBox(), 'Fraud');
      await userEvent.click(screen.getByRole('button', { name: 'Block' }));
    };

    it('offers to pause them, ticked by default', async () => {
      const result = jest.fn(() => blockResult());
      renderModal(false, [previewWith(2, 0), blockMock({ pausePaypalSubscriptions: true }, result)]);
      await screen.findByRole('checkbox', { name: /Org X/ });

      expect(queryPauseCheckbox()).toBeChecked();
      expect(screen.getByText(/PayPal will email them/)).toBeInTheDocument();
      await confirmBlock();
      await waitFor(() => expect(result).toHaveBeenCalled());
    });

    it('leaves them running when unticked', async () => {
      const result = jest.fn(() => blockResult());
      renderModal(false, [previewWith(2, 0), blockMock({}, result)]);
      await screen.findByRole('checkbox', { name: /Org X/ });

      await userEvent.click(queryPauseCheckbox()!);
      await confirmBlock();
      await waitFor(() => expect(result).toHaveBeenCalled());
    });

    it('is not offered when there are none', async () => {
      renderModal(false, [previewWith(0, 0)]);
      await screen.findByRole('checkbox', { name: /Org X/ });
      expect(queryPauseCheckbox()).not.toBeInTheDocument();
    });

    it('only counts the related accounts that are being blocked', async () => {
      const result = jest.fn(() => blockResult([affected[0]]));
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
    const result = jest.fn(() => blockResult([affected[0]]));
    render(
      withRequiredProviders(
        <MockedProvider
          mocks={[
            {
              request: { query: blockableAccountsQuery, variables: previewVariables(incognitoVariables) },
              result: previewResult(affected),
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
      [
        {
          request: { query: blockableAccountsQuery, variables: previewVariables(variables) },
          result: previewResult(affected),
        },
      ],
      'ORGANIZATION',
    );
    expect(await screen.findByText('Admin of Ana')).toBeInTheDocument();
  });

  it('says that what the block paused is resumed on unblock', () => {
    renderModal(true, []);
    expect(
      screen.getByText(/PayPal subscriptions and virtual cards paused by the block are resumed/),
    ).toBeInTheDocument();
  });

  const unblockMock = (paypal: number, cards: number) => ({
    request: { query: unblockAccountForHostMutation, variables },
    result: jest.fn(() => ({
      data: {
        unblockAccountForHost: {
          __typename: 'UnblockAccountForHostResult',
          notResumedPaypalSubscriptionsCount: paypal,
          notResumedVirtualCardsCount: cards,
        },
      },
    })),
  });

  it('unblocks a blocked account', async () => {
    const mock = unblockMock(0, 0);
    const setOpen = renderModal(true, [mock]);

    await userEvent.click(screen.getByRole('button', { name: 'Unblock' }));
    await waitFor(() => expect(setOpen).toHaveBeenCalledWith(false));
    expect(mock.result).toHaveBeenCalled();
  });

  it('unblocks the block that was seen, so that it is refused if it changed', async () => {
    const mock = {
      request: { query: unblockAccountForHostMutation, variables: { ...variables, block: 'block_1' } },
      result: unblockMock(0, 0).result,
    };
    const setOpen = renderModal(true, [mock], 'INDIVIDUAL', 'block_1');

    await userEvent.click(screen.getByRole('button', { name: 'Unblock' }));
    await waitFor(() => expect(setOpen).toHaveBeenCalledWith(false));
    expect(mock.result).toHaveBeenCalled();
  });

  it('shows the error when the block changed since it was loaded', async () => {
    const mock = {
      request: { query: unblockAccountForHostMutation, variables: { ...variables, block: 'block_1' } },
      result: { errors: [new GraphQLError('This block changed since it was loaded. Reload it and try again.')] },
    };
    const setOpen = renderModal(true, [mock], 'INDIVIDUAL', 'block_1');

    await userEvent.click(screen.getByRole('button', { name: 'Unblock' }));
    expect(await screen.findByText(/This block changed since it was loaded/)).toBeInTheDocument();
    expect(setOpen).not.toHaveBeenCalled();
  });

  it('retries what could not be resumed, until nothing is left', async () => {
    const withBlock = (mock: ReturnType<typeof unblockMock>) => ({
      ...mock,
      request: { ...mock.request, variables: { ...variables, block: 'block_1' } },
    });
    const firstRetry = withBlock(unblockMock(1, 0));
    const secondRetry = withBlock(unblockMock(0, 0));
    const setOpen = renderModal(true, [withBlock(unblockMock(2, 1)), firstRetry, secondRetry], 'INDIVIDUAL', 'block_1');

    await userEvent.click(screen.getByRole('button', { name: 'Unblock' }));
    await screen.findByText('2 PayPal subscriptions could not be resumed');

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('1 PayPal subscription could not be resumed')).toBeInTheDocument();
    expect(screen.queryByText(/virtual card could not be resumed/)).not.toBeInTheDocument();
    expect(setOpen).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(setOpen).toHaveBeenCalledWith(false));
    expect(secondRetry.result).toHaveBeenCalled();
  });

  it('says what could not be resumed, and stays open', async () => {
    const setOpen = renderModal(true, [unblockMock(2, 1)]);

    await userEvent.click(screen.getByRole('button', { name: 'Unblock' }));
    expect(await screen.findByRole('heading', { name: 'Ana is unblocked' })).toBeInTheDocument();
    expect(screen.getByText('2 PayPal subscriptions could not be resumed')).toBeInTheDocument();
    expect(screen.getByText('1 virtual card could not be resumed')).toBeInTheDocument();
    expect(setOpen).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(setOpen).toHaveBeenCalledWith(false);
  });
});
