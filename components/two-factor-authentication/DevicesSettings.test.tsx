import React from 'react';
import { MockedProvider } from '@apollo/client/testing';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';

import { createWebAuthnRegistrationOptionsMutation, DevicesSettings } from './DevicesSettings';

const mockStartRegistration = jest.fn();
jest.mock('@simplewebauthn/browser', () => ({
  startRegistration: (...args: unknown[]) => mockStartRegistration(...args),
}));

describe('DevicesSettings', () => {
  it('does not start a second registration while one is pending', async () => {
    const user = userEvent.setup();
    mockStartRegistration.mockReturnValue(new Promise(() => {})); // Browser prompt stays open
    const getOptions = jest.fn(() => ({ data: { createWebAuthnRegistrationOptions: { challenge: 'challenge' } } }));
    const optionsMock = {
      request: { query: createWebAuthnRegistrationOptionsMutation, variables: { account: { id: 'test-user' } } },
      result: getOptions,
    };
    const mocks = [optionsMock, optionsMock]; // Would allow a second call

    render(
      <IntlProvider locale="en">
        <MockedProvider mocks={mocks}>
          <DevicesSettings
            userTwoFactorAuthenticationMethods={[]}
            individual={{ id: 'test-user' }}
            onRecoveryCodes={jest.fn()}
          />
        </MockedProvider>
      </IntlProvider>,
    );

    const button = screen.getByRole('button', { name: /add device/i });
    await user.click(button);
    await waitFor(() => expect(mockStartRegistration).toHaveBeenCalledTimes(1));
    await user.click(button);
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(getOptions).toHaveBeenCalledTimes(1);
    expect(mockStartRegistration).toHaveBeenCalledTimes(1);
  });
});
