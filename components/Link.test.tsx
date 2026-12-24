import React from 'react';
import { render, screen } from '@testing-library/react';

import Link from './Link';

describe('Link', () => {
  it('ignores the tabs and line breaks of the address, like browsers do', () => {
    render(<Link href={'/webpack\t/events?q=two words\r\n'}>Events</Link>);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/webpack/events?q=two words');
  });

  it('does the same when the address is an object', () => {
    render(<Link href={{ pathname: '/webpack\t/events\r\n', query: { q: 'two' } }}>Events</Link>);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/webpack/events?q=two');
  });
});
