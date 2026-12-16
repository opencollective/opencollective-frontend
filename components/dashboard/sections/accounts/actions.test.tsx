import React from 'react';
import { renderHook } from '@testing-library/react';
import { IntlProvider } from 'react-intl';

import { useAccountActions } from './actions';

// The modals pull in most of the app, and the actions only open them on click
jest.mock('./common', () => ({ AddFundsModalAccount: () => null, ExpenseFlowModal: () => null }));
jest.mock('./InternalTransferModal', () => ({ __esModule: true, default: () => null }));
jest.mock('next/router', () => ({ useRouter: () => ({ push: jest.fn(), query: {} }) }));
jest.mock('../../../ModalContext', () => ({ useModal: () => ({ showModal: jest.fn() }) }));
jest.mock('@/lib/hooks/useLoggedInUser', () => ({
  __esModule: true,
  default: () => ({ LoggedInUser: { isAccountantOnly: () => false } }),
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <IntlProvider locale="en" messages={{}}>
    {children}
  </IntlProvider>
);

const hasAddFunds = (account: Record<string, unknown>) => {
  const { result } = renderHook(() => useAccountActions(), { wrapper });
  // The actions that don't apply are already filtered out
  const actions = result.current(account as never);
  return Boolean(actions.primary?.some(action => action.key === 'add-funds'));
};

const permissions = (allowed: boolean) => ({ addFunds: { allowed } });

describe('useAccountActions: add funds', () => {
  it('is offered to a host with the permission', () => {
    expect(hasAddFunds({ id: 'h', type: 'ORGANIZATION', isHost: true, permissions: permissions(true) })).toBe(true);
  });

  it('is not offered to a host without the permission', () => {
    expect(hasAddFunds({ id: 'h', type: 'ORGANIZATION', isHost: true, permissions: permissions(false) })).toBe(false);
    expect(hasAddFunds({ id: 'h', type: 'ORGANIZATION', isHost: true })).toBe(false);
  });

  it('is not offered to an account that is not a host', () => {
    expect(hasAddFunds({ id: 'c', type: 'COLLECTIVE', isHost: false, permissions: permissions(true) })).toBe(false);
  });

  it('follows the parent for projects and events', () => {
    const project = (parentIsHost: boolean, allowed: boolean) => ({
      id: 'p',
      type: 'PROJECT',
      isHost: false,
      parent: { id: 'h', isHost: parentIsHost },
      permissions: permissions(allowed),
    });
    expect(hasAddFunds(project(true, true))).toBe(true);
    expect(hasAddFunds(project(true, false))).toBe(false);
    expect(hasAddFunds(project(false, true))).toBe(false);
  });
});
