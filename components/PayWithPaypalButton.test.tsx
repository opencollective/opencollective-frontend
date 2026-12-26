import '@testing-library/jest-dom';

import React from 'react';
import { MockedProvider } from '@apollo/client/testing';
import { act, render } from '@testing-library/react';
import { IntlProvider } from 'react-intl';

import { getPaypal } from '../lib/paypal';

import PayWithPaypalButton from './PayWithPaypalButton';

jest.mock('../lib/paypal', () => ({ getPaypal: jest.fn() }));

const mockedGetPaypal = getPaypal as jest.MockedFunction<typeof getPaypal>;

const renderButton = () =>
  render(
    <MockedProvider>
      <IntlProvider locale="en" messages={{}}>
        <PayWithPaypalButton
          totalAmount={1000}
          currency="USD"
          onSuccess={jest.fn()}
          host={{ id: 'host', legacyId: 1, paypalClientId: 'client-id' }}
          collective={{ id: 'collective', name: 'Collective' }}
        />
      </IntlProvider>
    </MockedProvider>,
  );

const mockPaypalSdk = () => {
  const renderButtons = jest.fn();
  const Buttons = jest.fn(() => ({ render: renderButtons }));
  type PaypalSdk = Awaited<ReturnType<typeof getPaypal>>;
  let resolveSdk: (sdk: PaypalSdk) => void;
  mockedGetPaypal.mockReturnValue(new Promise<PaypalSdk>(resolve => (resolveSdk = resolve)));
  return { Buttons, renderButtons, resolveSdk: () => resolveSdk({ Buttons } as PaypalSdk) };
};

describe('PayWithPaypalButton', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('renders the PayPal buttons in its container once the SDK is loaded', async () => {
    const { renderButtons, resolveSdk } = mockPaypalSdk();
    const { container } = renderButton();

    await act(async () => resolveSdk());

    expect(renderButtons).toHaveBeenCalledWith(container.querySelector('[data-cy="paypal-target"]'));
  });

  it('does not render the PayPal buttons if unmounted while the SDK was loading', async () => {
    const { Buttons, resolveSdk } = mockPaypalSdk();
    const { unmount } = renderButton();

    unmount();
    await act(async () => resolveSdk());

    expect(Buttons).not.toHaveBeenCalled();
  });
});
