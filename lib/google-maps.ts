import React from 'react';
import { get } from 'lodash-es';

import { getEnvVar } from './env-utils';
import { loadScriptAsync } from './utils';

declare global {
  interface Window {
    _googleMapsInitializeCallback?: () => void;
  }
}

const getGoogleMapsScriptUrl = (): string => {
  const apiKey = getEnvVar('GOOGLE_MAPS_API_KEY');
  return `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
};

const isGoogleMapsLoaded = (): boolean =>
  typeof window !== 'undefined' && Boolean(get(window, 'google.maps.places.AutocompleteService'));

const loadGoogleMapsAsync = () =>
  new Promise<void>((resolve, reject) => {
    const callbackName = '_googleMapsInitializeCallback';

    window[callbackName] = () => {
      resolve();
    };

    loadScriptAsync(`${getGoogleMapsScriptUrl()}&callback=${callbackName}`).catch(err => {
      reject(err);
    });
  });

// Shared by the callers while the script loads, so that it is only added once when several components need it
let googleMapsPromise: Promise<void> | null = null;

const loadGoogleMaps = async (): Promise<void> => {
  if (typeof window === 'undefined' || isGoogleMapsLoaded()) {
    return;
  }
  const googleMapsApiKey = getEnvVar('GOOGLE_MAPS_API_KEY');
  if (!googleMapsApiKey) {
    throw new Error("'GOOGLE_MAPS_API_KEY' is undefined.");
  }

  if (!googleMapsPromise) {
    // Once loaded, `isGoogleMapsLoaded` returns early. On failure, the next caller tries again.
    googleMapsPromise = loadGoogleMapsAsync().finally(() => {
      googleMapsPromise = null;
    });
  }

  return googleMapsPromise;
};

/**
 * Loads Google Maps (with the Places library) on the client. `loading` stays true until the script has loaded
 * or failed: render the components that read `window.google.maps` once it is false.
 */
const useGoogleMaps = (): { loading: boolean } => {
  // Never loaded on the server nor before hydration, so both render the loading state
  const [loading, setLoading] = React.useState(() => !isGoogleMapsLoaded());

  React.useEffect(() => {
    if (isGoogleMapsLoaded()) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    loadGoogleMaps()
      .catch(() => {
        // The components using Google Maps show a warning when it is not available (missing key, blocked domain)
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return { loading };
};

export { isGoogleMapsLoaded, useGoogleMaps };
