import '@testing-library/jest-dom';

import React from 'react';
import { render } from '@testing-library/react';

import { withRequiredProviders } from '../test/providers';

import LocationAddress from './LocationAddress';

const structured = { address1: '1 Main Street', address2: 'Suite 2', postalCode: '1000', city: 'Brussels' };

const renderAddress = (props: React.ComponentProps<typeof LocationAddress>) =>
  render(withRequiredProviders(<LocationAddress {...props} />)).container;

describe('LocationAddress', () => {
  it('displays the country on a new line after the formatted address', () => {
    const container = renderAddress({ location: { address: '1 Main Street', country: 'BE' } });
    expect(container.innerHTML).toBe('<span class="whitespace-pre-line">1 Main Street</span><br>Belgium');
  });

  it('falls back to the structured fields when there is no formatted address', () => {
    const container = renderAddress({ location: { structured, country: 'BE' } });
    expect(container.querySelector('span')?.textContent).toBe('1 Main Street\nSuite 2\n1000 Brussels');
    expect(container).toHaveTextContent('Belgium');
  });

  it('displays the structured fields on a single line', () => {
    const container = renderAddress({ location: { structured, country: 'BE' }, singleLine: true });
    expect(container.textContent).toBe('1 Main Street, Suite 2, 1000 Brussels, Belgium');
  });

  it('displays the structured fields when there is no country', () => {
    const container = renderAddress({ location: { structured } });
    expect(container).toHaveTextContent('1 Main Street');
  });

  it('does not prefix the country with a separator when there is no address', () => {
    const container = renderAddress({ location: { country: 'BE' }, singleLine: true });
    expect(container.textContent).toBe('Belgium');
  });

  it('displays a message when the location is empty', () => {
    const container = renderAddress({ location: { structured: {} }, showMessageIfEmpty: true });
    expect(container).toHaveTextContent('No address configured yet');
  });
});
