import '@testing-library/jest-dom';

import React from 'react';
import { render, screen } from '@testing-library/react';

import { AccountType } from '../../../lib/graphql/types/v2/graphql';
import { withRequiredProviders } from '../../../test/providers';

import ContributionSummary from '../ContributionSummary';
import StepPayment from '../StepPayment';
import type { ContributionFlowStepDetails, ContributionFlowStepProfile } from '../types';

// Keep the payment methods list in its loading state: these tests only look at what is rendered above it
jest.mock('@apollo/client', () => {
  const actual = jest.requireActual('@apollo/client');
  return { ...actual, useQuery: jest.fn(() => ({ loading: true, data: undefined, error: undefined })) };
});

jest.mock('../../../lib/analytics/plausible', () => ({ track: jest.fn() }));

const collective = {
  id: 'collective-id',
  legacyId: 1,
  slug: 'test-collective',
  name: 'Test Collective',
  type: 'COLLECTIVE',
  currency: 'USD',
  host: { id: 'host-id', slug: 'test-host', supportedPaymentMethods: [] },
};

const stepDetails = {
  amount: 20e2,
  quantity: 1,
  interval: null,
  platformTip: 0,
  currency: 'USD',
} as unknown as ContributionFlowStepDetails;

const organizationProfile: ContributionFlowStepProfile = {
  id: 'org-id',
  slug: 'acme-org',
  name: 'Acme Organization',
  type: AccountType.ORGANIZATION,
};

const guestProfile: ContributionFlowStepProfile = {
  name: 'Guest Person',
  email: 'guest@example.com',
  isGuest: true,
};

const renderSummary = (stepProfile: ContributionFlowStepProfile) =>
  render(
    withRequiredProviders(
      <ContributionSummary
        collective={collective}
        stepDetails={stepDetails}
        stepSummary={null}
        stepPayment={null}
        stepProfile={stepProfile}
        currency="USD"
      />,
    ),
  );

const renderPaymentStep = (stepProfile: ContributionFlowStepProfile) =>
  render(
    withRequiredProviders(
      <StepPayment
        collective={collective as unknown as React.ComponentProps<typeof StepPayment>['collective']}
        stepDetails={stepDetails}
        stepProfile={stepProfile}
        stepPayment={null}
        stepSummary={null}
        onChange={jest.fn()}
        onNewCardFormReady={jest.fn()}
      />,
    ),
  );

describe('Contributing profile in the contribution flow', () => {
  describe('ContributionSummary', () => {
    it('shows the contributing organization', () => {
      renderSummary(organizationProfile);
      expect(screen.getByText('Contributing as')).toBeInTheDocument();
      expect(screen.getByText('Acme Organization')).toBeInTheDocument();
    });

    it('shows nothing more for guests', () => {
      renderSummary(guestProfile);
      expect(screen.queryByText('Contributing as')).not.toBeInTheDocument();
      expect(screen.queryByText('Guest Person')).not.toBeInTheDocument();
    });
  });

  describe('StepPayment', () => {
    it('shows the contributing organization above the payment methods', () => {
      const { container } = renderPaymentStep(organizationProfile);
      const line = container.querySelector('[data-cy="contributing-as"]');
      expect(line).toBeInTheDocument();
      expect(line).toHaveTextContent('Contributing as');
      expect(line).toHaveTextContent('Acme Organization');
      // The payment methods list (here still loading) comes after the line
      expect(line!.nextElementSibling).not.toBeNull();
    });

    it('shows nothing more for guests', () => {
      renderPaymentStep(guestProfile);
      expect(screen.queryByText('Contributing as')).not.toBeInTheDocument();
      expect(screen.queryByText('Guest Person')).not.toBeInTheDocument();
    });
  });
});
