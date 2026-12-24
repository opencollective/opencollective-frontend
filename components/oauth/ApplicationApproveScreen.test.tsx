import '@testing-library/jest-dom';

jest.mock('next/router', () => {
  const router = { push: jest.fn(), query: {}, pathname: '/oauth/authorize', asPath: '/oauth/authorize' };
  return { __esModule: true, default: { router, push: router.push }, useRouter: () => router };
});

jest.mock('../../lib/hooks/useLoggedInUser', () => ({
  __esModule: true,
  default: () => ({
    LoggedInUser: { collective: { id: 'user-1', name: 'Test User', slug: 'test-user', type: 'INDIVIDUAL' } },
    loadingLoggedInUser: false,
    logout: jest.fn(),
  }),
}));

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { withRequiredProviders } from '../../test/providers';

import { ApplicationApproveScreen } from './ApplicationApproveScreen';

const mockRouter = jest.requireMock('next/router').useRouter();

const application = {
  id: 'app-1',
  name: 'Test App',
  clientId: 'client-id-1',
  redirectUri: 'https://example.com/callback',
  preAuthorize2FA: false,
  account: { id: 'account-1', name: 'Test App Account', slug: 'test-app-account', type: 'ORGANIZATION' },
  oAuthAuthorization: null,
} as unknown as React.ComponentProps<typeof ApplicationApproveScreen>['application'];

const renderScreen = (props: Partial<React.ComponentProps<typeof ApplicationApproveScreen>> = {}) =>
  render(withRequiredProviders(<ApplicationApproveScreen application={application} scope="email" {...props} />));

describe('ApplicationApproveScreen', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    mockRouter.push.mockReset();
    fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ redirect_uri: 'https://example.com/callback?code=abc' }), // eslint-disable-line camelcase
    });
    global.fetch = fetchMock;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('authorizes the application and redirects to the returned redirect URI', async () => {
    renderScreen();

    const authorizeButton = await screen.findByRole('button', { name: 'Authorize' });
    await waitFor(() => expect(authorizeButton).toBeEnabled());
    await userEvent.click(authorizeButton);

    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('https://example.com/callback?code=abc'));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toMatch(/^\/api\/oauth\/authorize\?/);
    const params = new URLSearchParams(url.split('?')[1]);
    expect(params.get('client_id')).toBe('client-id-1');
    expect(params.get('scope')).toBe('email');
    expect(params.get('allowed')).toBeNull();
    expect(params.get('prompt')).toBeNull();
    expect(options.method).toBe('POST');
  });

  it('tells the API when it approves without a click, and shows the screen if the API wants one', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'consent_required', error_description: 'Not authorized yet' }), // eslint-disable-line camelcase
    });
    renderScreen({ autoApprove: true });

    const authorizeButton = await screen.findByRole('button', { name: 'Authorize' });
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(screen.queryByText(/Not authorized yet/)).not.toBeInTheDocument();
    await userEvent.click(authorizeButton);

    const prompts = fetchMock.mock.calls.map(([url]) => new URLSearchParams(url.split('?')[1]).get('prompt'));
    expect(prompts).toEqual(['none', null]);
  });

  describe('when the page is displayed inside a frame', () => {
    beforeEach(() => {
      // jsdom does not allow redefining `window.top`, so make `window.self` differ from it instead
      const framedWindow = new Proxy(window, {
        get: (target, property) => {
          const value = Reflect.get(target, property);
          return typeof value === 'function' ? value.bind(target) : value;
        },
      });
      jest.spyOn(window, 'self', 'get').mockReturnValue(framedWindow);
    });

    it('does not offer to authorize the application', async () => {
      renderScreen();

      expect(await screen.findByText(/This page cannot be displayed inside a frame/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Authorize' })).not.toBeInTheDocument();
      for (const button of screen.queryAllByRole('button')) {
        await userEvent.click(button);
      }

      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockRouter.push).not.toHaveBeenCalled();
    });

    it('does not authorize automatically for an existing authorization', async () => {
      renderScreen({ autoApprove: true });

      expect(await screen.findByText(/This page cannot be displayed inside a frame/)).toBeInTheDocument();
      await new Promise(resolve => setTimeout(resolve, 50));
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockRouter.push).not.toHaveBeenCalled();
    });
  });
});
