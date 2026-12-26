import React from 'react';
import { render, screen } from '@testing-library/react';
import { cloneDeep, set } from 'lodash-es';
import { IntlProvider } from 'react-intl';

import { GQLV2_PAYMENT_METHOD_LEGACY_TYPES } from '../../../lib/constants/payment-methods';
import type { AccountType, PaymentMethodLegacyType } from '../../../lib/graphql/types/v2/graphql';
import { CollectiveFeatureStatus, TierInterval } from '../../../lib/graphql/types/v2/graphql';
import { webpackCollective } from '../../../test/mocks/collectives';

import { getContributionBlocker } from '../ContributionBlocker';

const testAccountData = {
  ...webpackCollective,
  type: webpackCollective.type as AccountType,
  host: {
    ...webpackCollective.host,
    supportedPaymentMethods: webpackCollective.host.supportedPaymentMethods as PaymentMethodLegacyType[],
  },
  features: {
    id: 'features',
    RECEIVE_FINANCIAL_CONTRIBUTIONS: CollectiveFeatureStatus.ACTIVE,
  },
};

describe('getContributionBlocker', () => {
  it('returns null when everything is fine', () => {
    const loggedInUser = null;
    const account = testAccountData;
    const tier = null;
    const contributionBlocker = getContributionBlocker(loggedInUser, account, tier);
    expect(contributionBlocker).toBeNull();
  });

  it('returns a blocker if cannot receive contributions', () => {
    const loggedInUser = null;
    const account = set(cloneDeep(testAccountData), 'features.RECEIVE_FINANCIAL_CONTRIBUTIONS', 'DISABLED');
    const contributionBlocker = getContributionBlocker(loggedInUser, account);
    expect(contributionBlocker).not.toBeNull();
    expect(contributionBlocker!.reason).toBe('DISABLED');
  });

  it('returns a blocker if there is no host', () => {
    const loggedInUser = null;
    const account = set(cloneDeep(testAccountData), 'host', null);
    const tier = null;
    const contributionBlocker = getContributionBlocker(loggedInUser, account, tier);
    expect(contributionBlocker).not.toBeNull();
    expect(contributionBlocker!.reason).toBe('NO_HOST');
  });

  it('returns a blocker if no payment provider is available', () => {
    const loggedInUser = null;
    const account = set(cloneDeep(testAccountData), 'host.supportedPaymentMethods', []);
    const tier = null;
    const contributionBlocker = getContributionBlocker(loggedInUser, account, tier);
    expect(contributionBlocker).not.toBeNull();
    expect(contributionBlocker!.reason).toBe('NO_PAYMENT_PROVIDER');
  });

  it('returns a blocker if no payment provider is available for fixed recurring tier', () => {
    const loggedInUser = null;
    const testPaymentMethod = (paymentMethodType: any, shouldSupportRecurring: any) => {
      const account = set(cloneDeep(testAccountData), 'host.supportedPaymentMethods', [paymentMethodType]);
      const tier = { interval: TierInterval.month };
      const contributionBlocker = getContributionBlocker(loggedInUser, account, tier);

      if (shouldSupportRecurring) {
        expect(contributionBlocker).toBeNull();
      } else {
        expect(contributionBlocker).not.toBeNull();
        expect(contributionBlocker!.reason).toBe('NO_PAYMENT_PROVIDER');
      }
    };

    // TODO: Must be tested with loggedInUser testPaymentMethod(GQLV2_PAYMENT_METHOD_LEGACY_TYPES.ACCOUNT_BALANCE, false);
    testPaymentMethod(GQLV2_PAYMENT_METHOD_LEGACY_TYPES.BANK_TRANSFER, false);
    testPaymentMethod(GQLV2_PAYMENT_METHOD_LEGACY_TYPES.CRYPTO, false);

    testPaymentMethod(GQLV2_PAYMENT_METHOD_LEGACY_TYPES.CREDIT_CARD, true);
    testPaymentMethod(GQLV2_PAYMENT_METHOD_LEGACY_TYPES.PAYPAL, true);
  });

  describe('"Start accepting contributions" link for host admins without payment providers', () => {
    const hostAdmin = { isHostAdmin: () => true };
    const renderBlockerContent = (account: any) => {
      const blocker = getContributionBlocker(hostAdmin, set(cloneDeep(account), 'host.supportedPaymentMethods', []));
      expect(blocker!.reason).toBe('NO_PAYMENT_PROVIDER');
      render(React.createElement(IntlProvider, { locale: 'en' }, blocker!.content));
    };

    it.each(['COLLECTIVE', 'FUND'])('is shown for %s accounts', type => {
      renderBlockerContent({ ...testAccountData, type: type as AccountType });
      expect(screen.getByText('Start accepting contributions')).toBeInTheDocument();
    });

    it.each(['ORGANIZATION', 'INDIVIDUAL', 'EVENT', 'PROJECT'])('is hidden for %s accounts', type => {
      renderBlockerContent({ ...testAccountData, type: type as AccountType });
      expect(screen.queryByText('Start accepting contributions')).not.toBeInTheDocument();
    });
  });
});
