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

type GoogleMapsStatus = {
  /** True until the script has loaded or failed */
  loading: boolean;
  /** Whether `window.google.maps` (with the Places library) can be used */
  isAvailable: boolean;
};

const getStatus = (): GoogleMapsStatus => {
  const isAvailable = isGoogleMapsLoaded();
  return { loading: !isAvailable, isAvailable };
};

/**
 * Loads Google Maps (with the Places library) on the client. Render the components that read `window.google.maps`
 * once `loading` is false, if `isAvailable` (it is not when the key is missing or the domain is blocked).
 */
const useGoogleMaps = (): GoogleMapsStatus => {
  // Never loaded on the server nor before hydration, so both render the loading state
  const [status, setStatus] = React.useState(getStatus);

  React.useEffect(() => {
    if (isGoogleMapsLoaded()) {
      setStatus(getStatus());
      return;
    }

    let isMounted = true;
    loadGoogleMaps()
      .catch(() => {
        // `isAvailable` stays false: the components using Google Maps show a warning
      })
      .finally(() => {
        if (isMounted) {
          setStatus({ loading: false, isAvailable: isGoogleMapsLoaded() });
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return status;
};

export { useGoogleMaps };
