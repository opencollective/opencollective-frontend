import '@testing-library/jest-dom';

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';

import { FullscreenFlowLoadingPlaceholder } from './FullscreenFlowLoadingPlaceholder';

const renderPlaceholder = (handleOnClose?: () => void) =>
  render(
    <IntlProvider locale="en" messages={{}}>
      <FullscreenFlowLoadingPlaceholder handleOnClose={handleOnClose} />
    </IntlProvider>,
  );

describe('FullscreenFlowLoadingPlaceholder', () => {
  it('closes once when Escape is pressed', async () => {
    const handleOnClose = jest.fn();
    renderPlaceholder(handleOnClose);

    await userEvent.keyboard('{Escape}');

    expect(handleOnClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the close button is clicked', async () => {
    const handleOnClose = jest.fn();
    renderPlaceholder(handleOnClose);

    await userEvent.click(screen.getByText('Close'));

    expect(handleOnClose).toHaveBeenCalledTimes(1);
  });

  it('does not throw on Escape without a close handler', async () => {
    renderPlaceholder();

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByText('Close')).not.toBeInTheDocument();
  });
});
