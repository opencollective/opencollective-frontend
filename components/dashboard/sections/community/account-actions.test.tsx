import React from 'react';
import { renderHook } from '@testing-library/react';

import { withRequiredProviders } from '../../../../test/providers';

import { useAccountActions } from './account-actions';

// The modal imports an ESM only address library that Jest can't load
jest.mock('./RequestContributorInfoModal', () => ({ RequestContributorInfoModal: () => null }));

const getKeys = (account: Parameters<ReturnType<typeof useAccountActions>>[0]) => {
  const { result } = renderHook(() => useAccountActions({ hostSlug: 'host' }), {
    wrapper: ({ children }) => withRequiredProviders(<React.Fragment>{children}</React.Fragment>),
  });
  return result.current(account, { url: 'http://localhost/account' }).map(a => `${a.key}:${a.label}`);
};

const individual = { id: 'acc_1', slug: 'ana', name: 'Ana', type: 'INDIVIDUAL' };

describe('useAccountActions', () => {
  it('offers all the actions on an individual', () => {
    expect(getKeys(individual)).toEqual([
      'fiscal-host-note:Flag account',
      'host-block:Block',
      'request-contributor-info:Request information',
      'view-profile:View Profile',
      'copy-url:Copy URL',
    ]);
  });

  it('offers to unblock the account that was picked', () => {
    expect(getKeys({ ...individual, hostBlocks: [{ id: 'block_1', isSource: true }] })).toContain('host-block:Unblock');
  });

  it('offers to block the person behind an incognito profile', () => {
    expect(getKeys({ ...individual, isIncognito: true })).toContain('host-block:Block');
  });

  it('offers no block action on accounts blocked through another, or vendors', () => {
    for (const account of [
      { ...individual, hostBlocks: [{ id: 'block_2', isSource: false }] },
      { ...individual, type: 'VENDOR' },
    ]) {
      expect(getKeys(account).join()).not.toContain('host-block');
    }
  });

  it('has no profile link for private accounts', () => {
    expect(getKeys({ ...individual, isPrivate: true }).join()).not.toContain('view-profile');
  });
});
