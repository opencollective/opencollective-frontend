import React from 'react';
import { compact, size } from 'lodash-es';
import { FormattedDate, FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import formatMemberRole from '../../lib/i18n/member-role';

import { ContributorAvatar } from '../Avatar';
import FormattedMoneyAmount from '../FormattedMoneyAmount';
import { Box, Flex } from '../Grid';
import LinkContributor from '../LinkContributor';
import { P } from '../Text';

const ContributorsList = styled(Flex)`
  flex-wrap: wrap;
  margin-bottom: 16px;
  flex-direction: row;

  @media (max-width: 64em) {
    // Only show 5 contributors on mobile/tablet
    & > *:nth-child(1n + 6) {
      display: none;
    }
  }

  @media (max-width: 88em) {
    // Only show 10 contributors on desktop
    & > *:nth-child(1n + 11) {
      display: none;
    }
  }
`;

const ContributorItem = styled.div`
  display: flex;
  margin: 0 24px 16px 0;
  width: 200px;
`;

const AvatarWithRank = styled.div`
  width: 63px;
  min-width: 63px;
  height: 32px;
  margin-right: 8px;
  background: white;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-left: 14px;
  font-size: 10px;
  border-radius: 32px;
`;

const ContributorName = styled.div`
  font-size: 12px;
  line-height: 18px;
  font-weight: 700;
  color: ${props => props.theme.colors.black[800]};
  letter-spacing: -0.4px;
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
  max-width: 100%;
`;

/**
 * Returns the flex-basis as a string in `px` based on the percentage of
 * contributors that belongs in this column.
 */
const getFlexBasisForCol = (nbContributors: number, totalContributors: number) => {
  const baseSpaceBetween = 0.1;
  const maxPercentage = 0.75;
  const percentageNbContributors = nbContributors / totalContributors;
  const width = Math.min(percentageNbContributors - baseSpaceBetween, maxPercentage);

  // If one of the two blocks has less contributors but still two columns, we
  // force the size two make sure both columns are displayed
  if (percentageNbContributors <= 0.45 && nbContributors > 5) {
    return '40%';
  }

  return `${Math.trunc(width * 100)}%`;
};

/**
 * Shows a list of contributors with the section title. Auto-size based on number
 * of contributors.
 */
/** Contributor, from either the API V1 or V2 */
export type TopContributor = {
  id: string | number;
  name: string;
  image?: string | null;
  collectiveSlug?: string | null;
  type?: string | null;
  isIncognito?: boolean | null;
  isGuest?: boolean | null;
  hasPublicProfile?: boolean | null;
  isBacker?: boolean | null;
  isAdmin?: boolean | null;
  isCore?: boolean | null;
  roles?: Array<string | null> | null;
  since?: string | number | Date;
  totalAmountDonated?: number | null;
};

const ContributorsBlock = ({
  title,
  contributors,
  totalNbContributors,
  currency,
  showTitle,
}: {
  title: React.ReactNode;
  contributors: TopContributor[];
  totalNbContributors: number;
  currency?: string | null;
  showTitle: boolean;
}) => {
  const intl = useIntl();
  const isFillingFullscreen = contributors.length === totalNbContributors && contributors.length === 20;
  return (
    <Box flex="50% 1 3" style={{ flexBasis: getFlexBasisForCol(contributors.length, totalNbContributors) }}>
      {showTitle && (
        <P fontSize="20px" lineHeight="28px" fontWeight="500" color="black.700" mb="20px">
          {title}
        </P>
      )}
      <ContributorsList justifyContent={isFillingFullscreen ? [null, null, null, null, 'space-between'] : 'flex-start'}>
        {contributors.map((contributor, idx) => (
          <ContributorItem key={contributor.id}>
            <AvatarWithRank>
              <span>{idx + 1}</span>
              <LinkContributor contributor={contributor}>
                <ContributorAvatar
                  // The avatar only reads the fields of `TopContributor`, that can be missing for some contributors
                  contributor={contributor as React.ComponentProps<typeof ContributorAvatar>['contributor']}
                  radius={32}
                />
              </LinkContributor>
            </AvatarWithRank>
            <Box flex="1 1" maxWidth="calc(100% - 63px)">
              <LinkContributor contributor={contributor}>
                <ContributorName>
                  {contributor.isIncognito ? (
                    <FormattedMessage id="profile.incognito" defaultMessage="Incognito" />
                  ) : (
                    contributor.name
                  )}
                </ContributorName>
              </LinkContributor>
              <P color="black.700" fontSize="10px" lineHeight="14px">
                {contributor.totalAmountDonated ? (
                  <FormattedMessage
                    id="TotalDonatedSince"
                    defaultMessage="{totalDonated} since {date}"
                    values={{
                      date: <FormattedDate key="date" value={contributor.since} month="short" year="numeric" />,
                      totalDonated: (
                        <FormattedMoneyAmount
                          key="total-donated"
                          amount={contributor.totalAmountDonated}
                          currency={currency}
                          precision={0}
                          formatWithSeparators
                        />
                      ),
                    }}
                  />
                ) : contributor.isAdmin ? (
                  formatMemberRole(intl, 'ADMIN')
                ) : contributor.isCore ? (
                  formatMemberRole(intl, 'MEMBER')
                ) : (
                  // Contributors that donated nothing and are not part of the team have a role
                  formatMemberRole(intl, contributor.roles![0]!)
                )}
              </P>
            </Box>
          </ContributorItem>
        ))}
      </ContributorsList>
    </Box>
  );
};

/**
 * Shows two columns as leaderboards for organizations and individuals
 * financial contributions.
 */
const TopContributors = ({
  organizations,
  individuals,
  currency,
}: {
  organizations: Array<TopContributor | null>;
  individuals: Array<TopContributor | null>;
  currency?: string | null;
}) => {
  // Nodes of the collections are never null
  const orgs = compact(organizations);
  const individualContributors = compact(individuals);
  const nbOrgs = size(orgs);
  const nbIndividuals = size(individualContributors);
  const totalNbContributors = nbOrgs + nbIndividuals;
  const hasBothTypes = Boolean(nbOrgs && nbIndividuals);

  // Nothing to render if there's no one to show
  if (!totalNbContributors) {
    return null;
  }

  // Build the individual blocks in variables so we can sort them later
  const BlockIndividuals = nbIndividuals > 0 && (
    <ContributorsBlock
      currency={currency}
      contributors={individualContributors}
      totalNbContributors={totalNbContributors}
      title={<FormattedMessage id="TopContributors.Individuals" defaultMessage="Individuals" />}
      showTitle={hasBothTypes}
    />
  );

  const BlockOrgs = nbOrgs > 0 && (
    <ContributorsBlock
      currency={currency}
      contributors={orgs}
      totalNbContributors={totalNbContributors}
      title={<FormattedMessage id="TopContributors.Organizations" defaultMessage="Organizations" />}
      showTitle={hasBothTypes}
    />
  );

  // Put the blocks with the most contributors first. If equals, default is to show orgs first.
  const Blocks = nbIndividuals > nbOrgs ? [BlockIndividuals, BlockOrgs] : [BlockOrgs, BlockIndividuals];

  return (
    <Flex flexWrap="wrap" justify-content="space-between">
      {Blocks[0]}
      {Blocks[1]}
    </Flex>
  );
};

export default TopContributors;
