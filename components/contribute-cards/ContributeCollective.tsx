import React from 'react';
import { truncate } from 'lodash-es';

import { ContributionTypes } from '../../lib/constants/contribution-types';
import { getCollectivePageRoute } from '../../lib/url-helpers';

import type { CardContributors, ContributeCardOverrides } from './Contribute';
import Contribute from './Contribute';

type ContributeCollectiveProps = ContributeCardOverrides & {
  collective: NonNullable<Parameters<typeof getCollectivePageRoute>[0]> & {
    name: string;
    description?: string;
    backgroundImageUrl?: string;
    contributors?: CardContributors;
    stats: { backers?: { all?: number } };
  };
};

/**
 * A contribute card specialized to display a collective. Useful to display child collectives.
 */
const ContributeCollective = ({ collective, ...props }: ContributeCollectiveProps) => {
  const description = truncate(collective.description, { length: 100 });
  return (
    <Contribute
      route={getCollectivePageRoute(collective)}
      type={ContributionTypes.CHILD_COLLECTIVE}
      title={collective.name}
      contributors={collective.contributors}
      stats={collective.stats.backers}
      image={collective.backgroundImageUrl}
      {...props}
    >
      {description}
    </Contribute>
  );
};

export default ContributeCollective;
