import { markAssetError } from 'next/dist/client/route-loader';
import Router from 'next/router';

import { IgnorableError } from './errors';
import { forceFullPageLoad, reloadOnFailedSameUrlNavigation, requiresFullPageLoad } from './full-page-load';

jest.mock('next/router', () => ({
  __esModule: true,
  default: { events: { emit: jest.fn() }, router: { asPath: '/webpack' }, reload: jest.fn() },
}));

describe('requiresFullPageLoad', () => {
  it('matches listed paths, ignoring query, hash, trailing slash and case', () => {
    expect(requiresFullPageLoad('/phpfoundation')).toBe(true);
    expect(requiresFullPageLoad('/phpfoundation/')).toBe(true);
    expect(requiresFullPageLoad('/phpfoundation?currency=EUR#finances')).toBe(true);
    expect(requiresFullPageLoad('/PHPFoundation')).toBe(true);
    expect(requiresFullPageLoad('/phpfoundation/contributors')).toBe(true);
    expect(requiresFullPageLoad('/phpfoundation/contributors/?tier=sponsors')).toBe(true);
    expect(requiresFullPageLoad('/PHPFoundation/Contributors')).toBe(true);
  });

  it('does not match other paths', () => {
    expect(requiresFullPageLoad('/phpfoundation/transactions')).toBe(false);
    expect(requiresFullPageLoad('/phpfoundation/contributors/sponsors')).toBe(false);
    expect(requiresFullPageLoad('/phpfoundationx')).toBe(false);
    expect(requiresFullPageLoad('/dashboard')).toBe(false);
  });
});

describe('forceFullPageLoad', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('stops the loading indicator and aborts the client-side navigation for listed paths', () => {
    expect(() => forceFullPageLoad('/phpfoundation/contributors')).toThrow(IgnorableError);
    expect(Router.events.emit).toHaveBeenCalledWith('routeChangeError');
  });

  it('refuses a path that starts with two slashes', () => {
    expect(() => forceFullPageLoad('//webpack')).toThrow(IgnorableError);
    expect(Router.events.emit).toHaveBeenCalledWith('routeChangeError');
  });

  it('lets other navigations through', () => {
    expect(() => forceFullPageLoad('/dashboard')).not.toThrow();
    expect(Router.events.emit).not.toHaveBeenCalled();
  });
});

describe('reloadOnFailedSameUrlNavigation', () => {
  const reload = Router.reload as jest.Mock;

  beforeEach(() => {
    reload.mockClear();
    window.sessionStorage.clear();
  });

  const assetError = () => markAssetError(new Error('Failed to load static props'));

  it('reloads the page when the navigation to the current URL failed to load its assets', () => {
    reloadOnFailedSameUrlNavigation(assetError(), '/webpack');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload twice in a row for the same URL', () => {
    reloadOnFailedSameUrlNavigation(assetError(), '/webpack');
    reloadOnFailedSameUrlNavigation(assetError(), '/webpack');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('ignores other URLs, other errors and events emitted without an error', () => {
    reloadOnFailedSameUrlNavigation(assetError(), '/babel');
    reloadOnFailedSameUrlNavigation(new Error('Something else'), '/webpack');
    reloadOnFailedSameUrlNavigation(Object.assign(assetError(), { cancelled: true }), '/webpack');
    reloadOnFailedSameUrlNavigation(undefined as unknown as Error, undefined as unknown as string);
    expect(reload).not.toHaveBeenCalled();
  });
});
