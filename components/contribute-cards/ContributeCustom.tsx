import React from 'react';
import type { IntlShape } from 'react-intl';
import { defineMessages } from 'react-intl';

import { ContributionTypes } from '../../lib/constants/contribution-types';
import { getCollectivePageRoute } from '../../lib/url-helpers';
import injectIntl from '@/lib/injectIntl';

import type { ContributeCardOverrides } from './Contribute';
import Contribute from './Contribute';

const messages = defineMessages({
  title: {
    id: 'Donation',
    defaultMessage: 'Donation',
  },
  description: {
    id: 'CollectivePage.Contribute.Custom.Description',
    defaultMessage: 'Make a custom one-time or recurring contribution.',
  },
});

type ContributeCustomProps = ContributeCardOverrides & {
  /** Injected by `injectIntl` */
  intl: IntlShape;
  collective: NonNullable<Parameters<typeof getCollectivePageRoute>[0]>;
};

const ContributeCustom = ({ intl, collective, contributors, stats, ...props }: ContributeCustomProps) => {
  return (
    <Contribute
      route={`${getCollectivePageRoute(collective)}/donate`}
      type={ContributionTypes.FINANCIAL_CUSTOM}
      title={intl.formatMessage(messages.title)}
      contributors={contributors}
      stats={stats}
      {...props}
    >
      {intl.formatMessage(messages.description)}
    </Contribute>
  );
};

export default injectIntl(ContributeCustom);
