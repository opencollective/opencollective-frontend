import React from 'react';
import { useRouter } from 'next/router';
import { useIntl } from 'react-intl';

import { IgnorableError } from '../errors';

type useNavigationWarningOpts = {
  enabled?: boolean;
  confirmationMessage?: any;
};

export function useNavigationWarning(opts: useNavigationWarningOpts) {
  const router = useRouter();
  const intl = useIntl();
  const message = React.useMemo(
    () =>
      opts.confirmationMessage ||
      intl.formatMessage({
        id: 'WarningUnsavedChanges',
        defaultMessage: 'You have unsaved changes. Are you sure you want to leave this page?',
      }),
    [intl, opts.confirmationMessage],
  );

  const confirmNavigation = React.useCallback(() => {
    if (!opts.enabled) {
      return true;
    }
    return confirm(message);
  }, [opts.enabled, message]);

  React.useEffect(() => {
    function warnOnUnload(e: BeforeUnloadEvent) {
      if (opts.enabled) {
        e.preventDefault();
        e.returnValue = message;
      }
      return true;
    }

    function warnOnRouteChangeStart(url: string, { shallow }: { shallow: boolean }) {
      if (opts.enabled && !shallow && !url.startsWith('/signin')) {
        if (!confirm(message)) {
          router.events.emit('routeChangeError'); // For NProgress to stop the loading indicator
          // Next.js has no API to cancel a navigation: throwing is the only way. Use an `IgnorableError` so the
          // resulting unhandled rejection is not reported to Sentry.
          throw new IgnorableError('Abort page navigation');
        }
      }
    }

    window.addEventListener('beforeunload', warnOnUnload);
    router.events.on('routeChangeStart', warnOnRouteChangeStart);
    return () => {
      window.removeEventListener('beforeunload', warnOnUnload);
      router.events.off('routeChangeStart', warnOnRouteChangeStart);
    };
  }, [router, opts.enabled, message]);

  return [confirmNavigation];
}
