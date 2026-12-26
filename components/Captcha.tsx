import React from 'react';
import HCaptcha from '@hcaptcha/react-hcaptcha';
import * as Sentry from '@sentry/browser';
import { toUpper } from 'lodash-es';
import { FormattedMessage } from 'react-intl';
import Turnstile from 'react-turnstile';

import { getEnvVar } from '../lib/env-utils';
import useRecaptcha from '../lib/hooks/useRecaptcha';
import { getTurnstileErrorCode, isVisitorSideTurnstileError } from '../lib/turnstile-errors';
import { parseToBoolean } from '../lib/utils';

import { useToast } from './ui/useToast';
import { Box } from './Grid';
import StyledCheckbox from './StyledCheckbox';

const PROVIDERS: Record<string, string> = {
  HCAPTCHA: 'HCAPTCHA',
  RECAPTCHA: 'RECAPTCHA',
  TURNSTILE: 'TURNSTILE',
};

declare global {
  interface Window {
    turnstile?: {
      reset?: () => void;
    };
  }
}

type CaptchaResult = { token?: string; provider?: string };

type CaptchaProps = {
  onVerify: (result: CaptchaResult | null) => void;
  provider?: string;
};

const CAPTCHA_PROVIDER = PROVIDERS[toUpper(getEnvVar('CAPTCHA_PROVIDER'))] || PROVIDERS.HCAPTCHA;

export const isCaptchaEnabled = () => {
  return parseToBoolean(getEnvVar('CAPTCHA_ENABLED'));
};

const ReCaptcha = ({
  onVerify,
  onError,
  ...props
}: {
  onVerify: (result: CaptchaResult) => void;
  onError?: (error: unknown) => void;
} & Omit<React.ComponentProps<typeof StyledCheckbox>, 'onChange' | 'checked' | 'label'>) => {
  const { verify } = useRecaptcha();
  const [loading, setLoading] = React.useState(false);
  const [verified, setVerified] = React.useState(false);
  const { toast } = useToast();
  const handleClick = async () => {
    setLoading(true);
    try {
      const token = await verify();
      if (token) {
        onVerify({ token, provider: PROVIDERS.RECAPTCHA });
        setVerified(true);
      }
    } catch (e) {
      toast({ variant: 'error', message: (e as Error).message });
      onError?.(e);
    }
    setLoading(false);
  };
  return (
    <StyledCheckbox
      checked={verified}
      onChange={handleClick}
      isLoading={loading}
      size={18}
      label={
        verified ? (
          <FormattedMessage id="Captcha.Button.Verified" defaultMessage="Verified Human." />
        ) : (
          <FormattedMessage id="Captcha.Button.Verify" defaultMessage="I'm not a Robot." />
        )
      }
      {...props}
      disabled={verified}
    />
  );
};

export const resetCaptcha = () => {
  if (typeof window !== 'undefined') {
    window.grecaptcha?.reset?.(); // grecaptcha is compatible with both HCaptcha and ReCaptcha
    window.turnstile?.reset?.();
  }
};

/** Width of the normal hCaptcha widget, in pixels. Turnstile's is slightly smaller. */
const NORMAL_WIDGET_WIDTH = 303;

/**
 * hCaptcha and Turnstile widgets have a fixed width: picks the one that fits in the parent of the returned ref.
 * It's only measured once, because changing the size of a widget resets it.
 */
const useWidgetSize = () => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState<'normal' | 'compact' | null>(null);

  React.useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    if (parent) {
      const { paddingLeft, paddingRight } = window.getComputedStyle(parent);
      const width = parent.clientWidth - (parseFloat(paddingLeft) || 0) - (parseFloat(paddingRight) || 0);
      setSize(width > 0 && width < NORMAL_WIDGET_WIDTH ? 'compact' : 'normal');
    }
  }, []);

  return { ref, size };
};

/**
 * @type {React.ForwardRefExoticComponent<{ onVerify: (result) => void;}>}
 */
const Captcha = React.forwardRef<HCaptcha, CaptchaProps>(
  ({ onVerify, provider = CAPTCHA_PROVIDER, ...props }, captchaRef) => {
    const HCAPTCHA_SITEKEY = getEnvVar('HCAPTCHA_SITEKEY');
    const RECAPTCHA_SITE_KEY = getEnvVar('RECAPTCHA_SITE_KEY');
    const TURNSTILE_SITE_KEY = getEnvVar('TURNSTILE_SITEKEY');
    const handleVerify = (obj: CaptchaResult) => {
      onVerify({ ...obj, provider });
    };
    const { ref: containerRef, size } = useWidgetSize();
    const reportedTurnstileErrorCodes = React.useRef(new Set<string>());
    const handleError = (err: unknown) => {
      Sentry.captureException(err);
    };
    const handleTurnstileError = (err: unknown) => {
      // Failed challenges, clock problems and timeouts come from the visitor, and Turnstile retries them
      // on its own every few seconds: reporting them floods Sentry (see OC-FRONTEND-KZH, OC-FRONTEND-JBF).
      // A script blocked by an ad blocker or a firewall is the visitor's setup too (see OC-FRONTEND-JBV).
      const code = getTurnstileErrorCode(err);
      if (isVisitorSideTurnstileError(err)) {
        Sentry.addBreadcrumb({ category: 'captcha', level: 'warning', message: `Turnstile error ${code ?? err}` });
        return;
      }

      if (!code) {
        handleError(err); // e.g. `turnstile.render` threw
      } else if (!reportedTurnstileErrorCodes.current.has(code)) {
        // Turnstile passes a bare code: wrap it so the event is readable, and report each code once per widget
        reportedTurnstileErrorCodes.current.add(code);
        Sentry.captureException(new Error(`Turnstile error ${code}`), {
          tags: { 'turnstile.error_code': code },
          fingerprint: ['turnstile-error', code],
        });
      }
    };

    React.useEffect(() => {
      onVerify(null);
    }, []);

    if (!isCaptchaEnabled()) {
      return null;
    }

    let captcha = null;

    if (provider === PROVIDERS.HCAPTCHA && HCAPTCHA_SITEKEY) {
      captcha = size && (
        <HCaptcha
          ref={captchaRef}
          sitekey={HCAPTCHA_SITEKEY}
          size={size}
          onVerify={token => handleVerify({ provider, token })}
          onError={handleError}
        />
      );
    } else if (provider === PROVIDERS.RECAPTCHA && RECAPTCHA_SITE_KEY) {
      captcha = <ReCaptcha onVerify={handleVerify} onError={handleError} {...props} />;
    } else if (provider === PROVIDERS.TURNSTILE) {
      captcha = size && (
        <Turnstile
          sitekey={TURNSTILE_SITE_KEY!} // Required when the Turnstile provider is used
          onVerify={token => handleVerify({ provider, token })}
          onError={handleTurnstileError}
          appearance="execute"
          refreshExpired="auto"
          theme="light"
          size={size}
          {...props}
        />
      );
    }

    return (
      <Box ref={containerRef} data-cy="captcha">
        {captcha}
      </Box>
    );
  },
);

Captcha.displayName = 'Captcha';

export default Captcha;
