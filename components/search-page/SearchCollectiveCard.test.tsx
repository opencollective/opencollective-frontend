import '@testing-library/jest-dom';

import React from 'react';
import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { ThemeProvider } from 'styled-components';

import theme from '../../lib/theme';

import { TooltipProvider } from '../ui/Tooltip';

import SearchCollectiveCard from './SearchCollectiveCard';

const baseCollective = {
  id: 'abc',
  slug: 'test-collective',
  name: 'Test Collective',
  type: 'COLLECTIVE',
  isHost: false,
  currency: 'USD',
  description: 'A collective',
  tags: [],
  stats: {
    id: 'stats-1',
    contributorsCount: 12,
    totalAmountReceived: { currency: 'USD', valueInCents: 50000 },
    totalAmountSpent: { currency: 'USD', valueInCents: 0 },
  },
};

const renderCard = (collective: React.ComponentProps<typeof SearchCollectiveCard>['collective']) =>
  render(
    <IntlProvider locale="en" messages={{}}>
      <ThemeProvider theme={theme}>
        <TooltipProvider>
          <SearchCollectiveCard collective={collective} />
        </TooltipProvider>
      </ThemeProvider>
    </IntlProvider>,
  );

describe('SearchCollectiveCard', () => {
  it('shows the number of financial contributors', () => {
    renderCard(baseCollective);
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText(/Financial Contributors/)).toBeInTheDocument();
  });

  it('uses the singular form for one contributor', () => {
    renderCard({ ...baseCollective, stats: { ...baseCollective.stats, contributorsCount: 1 } });
    expect(screen.getByText(/Financial Contributor$/)).toBeInTheDocument();
  });

  it('hides the contributors line when there are none', () => {
    renderCard({ ...baseCollective, stats: { ...baseCollective.stats, contributorsCount: 0 } });
    expect(screen.queryByText(/Financial Contributor/)).not.toBeInTheDocument();
  });

  it('shows the host details for a host', () => {
    renderCard({
      ...baseCollective,
      isHost: true,
      host: {
        id: 'h1',
        hostFeePercent: 8,
        platformContributionAvailable: false,
        totalHostedCollectives: 5,
      },
    });
    expect(screen.getByText('8%')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.queryByText(/Financial Contributor/)).not.toBeInTheDocument();
  });
});
