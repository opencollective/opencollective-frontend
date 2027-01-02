import React from 'react';
import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';

import Captcha from './Captcha';

jest.mock('../lib/env-utils', () => ({
  getEnvVar: (name: string) => (name === 'CAPTCHA_ENABLED' ? 'true' : name === 'CAPTCHA_PROVIDER' ? 'HCAPTCHA' : 'key'),
}));
jest.mock('../lib/hooks/useRecaptcha', () => ({ __esModule: true, default: () => ({ verify: jest.fn() }) }));
jest.mock('@hcaptcha/react-hcaptcha', () => ({
  __esModule: true,
  default: ({ size }: { size: string }) => <div data-testid="widget">{size}</div>,
}));
jest.mock('react-turnstile', () => ({
  __esModule: true,
  default: ({ size }: { size: string }) => <div data-testid="widget">{size}</div>,
}));

const renderIn = (width: number, provider: string, padding = 0) => {
  jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(width);
  render(
    <IntlProvider locale="en">
      <div style={{ paddingLeft: padding, paddingRight: padding }}>
        <Captcha onVerify={jest.fn()} provider={provider} />
      </div>
    </IntlProvider>,
  );
};

describe('Captcha', () => {
  afterEach(() => jest.restoreAllMocks());

  describe.each(['HCAPTCHA', 'TURNSTILE'])('with %s', provider => {
    it('uses the normal widget when it fits', () => {
      renderIn(303, provider);
      expect(screen.getByTestId('widget')).toHaveTextContent('normal');
    });

    it('uses the compact widget when the normal one is too wide', () => {
      renderIn(292, provider);
      expect(screen.getByTestId('widget')).toHaveTextContent('compact');
    });

    it('takes the padding of the parent into account', () => {
      renderIn(320, provider, 24);
      expect(screen.getByTestId('widget')).toHaveTextContent('compact');
    });
  });

  it('keeps the checkbox of reCAPTCHA', () => {
    renderIn(200, 'RECAPTCHA');
    expect(screen.getByText("I'm not a Robot.")).toBeInTheDocument();
  });
});
