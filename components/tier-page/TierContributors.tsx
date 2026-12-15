import React from 'react';
import memoizeOne from 'memoize-one';
import { FormattedMessage } from 'react-intl';

import ContributorsFilter, {
  CONTRIBUTOR_FILTERS,
  filterContributors,
  getContributorsFilters,
} from '../ContributorsFilter';
import type { GridContributor } from '../ContributorsGrid';
import ContributorsGrid from '../ContributorsGrid';
import { Box } from '../Grid';
import { H2, P } from '../Text';

const CONTENT_WIDTH = 1440;

type TierContributor = GridContributor & {
  id: number | string;
  roles?: string[];
  isCore?: boolean;
  isBacker?: boolean;
  isAdmin?: boolean;
};

type ContributorFilter = (typeof CONTRIBUTOR_FILTERS)[keyof typeof CONTRIBUTOR_FILTERS];

type TierContributorsProps = {
  /** Contributors */
  contributors: TierContributor[];
  /** Some statistics about this tier */
  contributorsStats: {
    all: number;
    collectives: number;
    organizations: number;
    users: number;
  };
  /** Currency for contributions */
  currency?: string;
  // Collective id
  collectiveId?: number;
  // Collective slug, used to refresh its page after a public message is edited
  collectiveSlug?: string;
};

type TierContributorsState = {
  filter: ContributorFilter | null;
};

export default class TierContributors extends React.Component<TierContributorsProps, TierContributorsState> {
  constructor(props: TierContributorsProps) {
    super(props);
    this.state = { filter: null };
  }

  static MIN_CONTRIBUTORS_TO_SHOW_FILTERS = 2;

  setFilter = (filter: ContributorFilter) => {
    this.setState({ filter });
  };

  // Memoize filtering functions as they can get expensive if there are a lot of contributors
  getContributorsFilters = memoizeOne(getContributorsFilters);
  filterContributors = memoizeOne(filterContributors<TierContributor>);

  render() {
    const { contributors, contributorsStats, currency, collectiveId, collectiveSlug } = this.props;
    const { filter } = this.state;
    const hasFilters = contributors.length >= TierContributors.MIN_CONTRIBUTORS_TO_SHOW_FILTERS;
    const filters = hasFilters ? this.getContributorsFilters(contributors) : [];
    const filteredContributors = hasFilters
      ? this.filterContributors(contributors, filter ?? CONTRIBUTOR_FILTERS.ALL)
      : contributors;

    return (
      <Box>
        <Box m="0 auto" css={{ maxWidth: CONTENT_WIDTH }}>
          <H2 mb={3} px={3}>
            <FormattedMessage
              id="TierPage.ContributorsCountGoal"
              defaultMessage="{userCount, plural, =0 {} one {# individual } other {# individuals }} {both, plural, =0 {} other {and }}{orgCount, plural, =0 {} one {# organization} other {# organizations}} {totalCount, plural, one {has } other {have }} contributed to this goal"
              values={{
                orgCount: contributorsStats.organizations,
                userCount: contributorsStats.users,
                both:
                  (contributorsStats.organizations || contributorsStats.collectives) && contributorsStats.users ? 1 : 0,
                totalCount: contributorsStats.all,
              }}
            />
          </H2>
          <P color="black.600" mb={4} px={3}>
            <FormattedMessage
              id="TierPage.ContributorsDescription"
              defaultMessage="Join us in contributing to this tier!"
            />
          </P>
          {hasFilters && filters.length > 2 && (
            <ContributorsFilter selected={filter ?? undefined} onChange={this.setFilter} filters={filters} />
          )}
        </Box>
        <Box mb={4}>
          <ContributorsGrid
            contributors={filteredContributors}
            currency={currency}
            collectiveId={collectiveId}
            collectiveSlug={collectiveSlug}
            maxWidthWhenNotFull={CONTENT_WIDTH + 16} // Add 16 to compensate for the margin of the card
          />
        </Box>
      </Box>
    );
  }
}
