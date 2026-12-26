import '@testing-library/jest-dom';

import React from 'react';
import { render, screen } from '@testing-library/react';

import { withRequiredProviders } from '../../../test/providers';

import HeroEventDetails from './HeroEventDetails';

const baseEvent = {
  id: 1,
  name: 'Test event',
  slug: 'test-event',
  startsAt: '2026-12-10T18:00:00.000Z',
  endsAt: '2026-12-10T20:00:00.000Z',
};

describe('HeroEventDetails', () => {
  it.each([['America/San_Francisco'], [null]])('renders the event dates with an invalid timezone (%s)', timezone => {
    render(withRequiredProviders(<HeroEventDetails collective={{ ...baseEvent, timezone }} />));
    expect(screen.getByText(/December 10, 2026/)).toBeInTheDocument();
  });

  it('renders the event dates in the event timezone', () => {
    render(withRequiredProviders(<HeroEventDetails collective={{ ...baseEvent, timezone: 'Asia/Tokyo' }} />));
    // 18:00 UTC is December 11 in Tokyo
    expect(screen.getByText(/December 11, 2026/)).toBeInTheDocument();
    expect(screen.getByText(/UTC\+09:00/)).toBeInTheDocument();
  });
});
