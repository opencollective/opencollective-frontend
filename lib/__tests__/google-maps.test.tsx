import React from 'react';
import { act, render, screen } from '@testing-library/react';

import { useGoogleMaps } from '../google-maps';
import { loadScriptAsync } from '../utils';

jest.mock('../utils', () => ({ loadScriptAsync: jest.fn() }));
jest.mock('../env-utils', () => ({
  getEnvVar: (name: string) => (name === 'GOOGLE_MAPS_API_KEY' ? 'key' : undefined),
}));

const mockLoadScriptAsync = loadScriptAsync as jest.Mock;
const windowWithGoogle = window as Window & { google?: unknown };

const GoogleMapsStatus = ({ name }: { name: string }) => {
  const { loading } = useGoogleMaps();
  return <div data-testid={name}>{loading ? 'loading' : 'ready'}</div>;
};

/** Simulates the Google Maps script calling the callback given in its URL */
const finishLoadingGoogleMaps = async () => {
  windowWithGoogle.google = { maps: { places: { AutocompleteService: jest.fn() } } };
  await act(async () => window._googleMapsInitializeCallback!());
};

describe('useGoogleMaps', () => {
  beforeEach(() => {
    mockLoadScriptAsync.mockReset();
    mockLoadScriptAsync.mockReturnValue(new Promise(() => {}));
    delete windowWithGoogle.google;
    delete window._googleMapsInitializeCallback;
  });

  it('adds the script once for all the components that need it, and renders them once loaded', async () => {
    render(
      <React.Fragment>
        <GoogleMapsStatus name="first" />
        <GoogleMapsStatus name="second" />
      </React.Fragment>,
    );

    expect(screen.getByTestId('first')).toHaveTextContent('loading');
    expect(screen.getByTestId('second')).toHaveTextContent('loading');
    expect(mockLoadScriptAsync).toHaveBeenCalledTimes(1);
    expect(mockLoadScriptAsync.mock.calls[0][0]).toMatch(
      /^https:\/\/maps\.googleapis\.com\/maps\/api\/js\?key=key&libraries=places&callback=_googleMapsInitializeCallback$/,
    );

    await finishLoadingGoogleMaps();
    expect(screen.getByTestId('first')).toHaveTextContent('ready');
    expect(screen.getByTestId('second')).toHaveTextContent('ready');
  });

  it('does not load the script again once Google Maps is available', () => {
    windowWithGoogle.google = { maps: { places: { AutocompleteService: jest.fn() } } };
    render(<GoogleMapsStatus name="status" />);
    expect(screen.getByTestId('status')).toHaveTextContent('ready');
    expect(mockLoadScriptAsync).not.toHaveBeenCalled();
  });

  it('stops loading when the script cannot be loaded, and retries on the next mount', async () => {
    mockLoadScriptAsync.mockRejectedValueOnce(new Error('Failed to load'));
    const { unmount } = render(<GoogleMapsStatus name="status" />);
    await act(async () => {});
    expect(screen.getByTestId('status')).toHaveTextContent('ready');
    unmount();

    render(<GoogleMapsStatus name="status" />);
    expect(mockLoadScriptAsync).toHaveBeenCalledTimes(2);
    await finishLoadingGoogleMaps();
    expect(screen.getByTestId('status')).toHaveTextContent('ready');
  });
});
