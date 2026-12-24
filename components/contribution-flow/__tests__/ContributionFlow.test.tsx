import React from 'react';
import { render } from '@testing-library/react';

import { webpackCollective } from '../../../test/mocks/collectives';
import { withRequiredProviders } from '../../../test/providers';

import ContributionFlow from '..';

jest.mock('../../../lib/address', () => ({})); // Depends on an ES module that Jest does not transform

describe('ContributionFlow', () => {
  it('shows a generic message when the URL says that the payment failed', () => {
    const props = {
      collective: webpackCollective,
      host: webpackCollective.host,
      contributorProfiles: [],
      error: 'payment_failed',
      router: { query: {}, asPath: '/', replace: jest.fn() },
    } as unknown as React.ComponentProps<typeof ContributionFlow>;
    const { container } = render(withRequiredProviders(<ContributionFlow {...props} />));

    expect(container.querySelector('[data-cy="contribution-flow-error"]')).toHaveTextContent('Payment failed');
  });
});
