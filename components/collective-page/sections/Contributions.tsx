import React from 'react';
import { useQuery } from '@apollo/client';
import { uniqWith } from 'lodash-es';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import { CollectiveType } from '../../../lib/constants/collectives';
import CollectiveRoles from '../../../lib/constants/roles';
import { gql } from '../../../lib/graphql/helpers';
import type {
  ContributionsSectionQuery,
  ContributionsSectionQueryVariables,
  ContributionsSectionStaticQuery,
  ContributionsSectionStaticQueryVariables,
} from '../../../lib/graphql/types/v2/graphql';

import Container from '../../Container';
import { Box, Flex, Grid } from '../../Grid';
import LoadingPlaceholder from '../../LoadingPlaceholder';
import StyledButton from '../../StyledButton';
import StyledFilters from '../../StyledFilters';
import { fadeIn } from '../../StyledKeyframes';
import StyledMembershipCard from '../../StyledMembershipCard';
import { H3 } from '../../Text';
import { Dimensions } from '../_constants';
import ContainerSectionContent from '../ContainerSectionContent';
import SectionTitle from '../SectionTitle';

const PAGE_SIZE = 15;

const FILTERS = {
  ALL: 'ALL',
  HOSTED_COLLECTIVES: 'HOST',
  HOSTED_FUNDS: 'FUNDS',
  HOSTED_EVENTS: 'EVENT',
  CORE: 'CORE',
  FINANCIAL: 'FINANCIAL',
  EVENTS: 'EVENTS',
};

type ContributionsFilterArgs = {
  role: string[];
  accountType: string[] | null;
  orderBy: { field: string; direction: string };
};

type ContributionRoles = Array<{ role: string; type?: string }>;

type ContributionsFilterConfig = {
  id: string;
  args: ContributionsFilterArgs;
  isActive: (roles: ContributionRoles, account?: { type?: string }) => boolean;
};

const FILTER_PROPS: ContributionsFilterConfig[] = [
  {
    id: FILTERS.ALL,
    args: {
      role: [
        CollectiveRoles.HOST,
        CollectiveRoles.ADMIN,
        CollectiveRoles.CONTRIBUTOR,
        CollectiveRoles.BACKER,
        CollectiveRoles.MEMBER,
      ],
      accountType: null,
      orderBy: { field: 'MEMBER_COUNT', direction: 'DESC' },
    },
    isActive: () => true,
  },
  {
    id: FILTERS.HOSTED_COLLECTIVES,
    args: {
      role: [CollectiveRoles.HOST],
      accountType: [CollectiveType.COLLECTIVE],
      orderBy: { field: 'MEMBER_COUNT', direction: 'DESC' },
    },
    isActive: roles => roles?.some(r => r.role === CollectiveRoles.HOST && r.type === CollectiveType.COLLECTIVE),
  },
  {
    id: FILTERS.HOSTED_FUNDS,
    args: {
      role: [CollectiveRoles.HOST],
      accountType: [CollectiveType.FUND],
      orderBy: { field: 'MEMBER_COUNT', direction: 'DESC' },
    },
    isActive: roles => roles?.some(r => r.role === CollectiveRoles.HOST && r.type === CollectiveType.FUND),
  },
  {
    id: FILTERS.HOSTED_EVENTS,
    args: {
      role: [CollectiveRoles.HOST],
      accountType: [CollectiveType.EVENT],
      orderBy: { field: 'MEMBER_COUNT', direction: 'DESC' },
    },
    isActive: (roles, account) =>
      account?.type !== CollectiveType.COLLECTIVE &&
      roles?.some(r => r.role === CollectiveRoles.HOST && r.type === 'EVENT'),
  },
  {
    id: FILTERS.FINANCIAL,
    args: {
      role: [CollectiveRoles.BACKER],
      accountType: null,
      orderBy: { field: 'TOTAL_CONTRIBUTED', direction: 'DESC' },
    },
    isActive: roles => roles?.some(r => r.role === CollectiveRoles.BACKER),
  },
  {
    id: FILTERS.CORE,
    args: {
      role: [CollectiveRoles.ADMIN, CollectiveRoles.MEMBER],
      accountType: null,
      orderBy: { field: 'MEMBER_COUNT', direction: 'DESC' },
    },
    isActive: roles => roles?.some(r => r.role === CollectiveRoles.ADMIN || r.role === CollectiveRoles.MEMBER),
  },
  {
    id: FILTERS.EVENTS,
    args: {
      role: [CollectiveRoles.ATTENDEE],
      accountType: null,
      orderBy: { field: 'MEMBER_COUNT', direction: 'DESC' },
    },
    isActive: roles => roles?.some(r => r.role === CollectiveRoles.ATTENDEE),
  },
];

const getAvailableFilters = (roles: ContributionRoles) => {
  let filters = FILTER_PROPS.filter(f => f.isActive(roles));
  // Drop the "All" filter if it's the only one available with another filter
  if (roles.length === 1 && filters.length === 2 && filters.some(f => f.id === FILTERS.ALL)) {
    filters = filters.filter(f => f.id !== FILTERS.ALL);
  }
  return filters.map(f => f.id);
};

const I18nFilters = defineMessages({
  [FILTERS.ALL]: {
    id: 'SectionContributions.All',
    defaultMessage: 'All Contributions',
  },
  [FILTERS.HOSTED_COLLECTIVES]: {
    id: 'HostedCollectives',
    defaultMessage: 'Hosted Collectives',
  },
  [FILTERS.HOSTED_FUNDS]: {
    id: 'HostedFunds',
    defaultMessage: 'Hosted Funds',
  },
  [FILTERS.HOSTED_EVENTS]: {
    id: 'HostedEvents',
    defaultMessage: 'Hosted Events',
  },
  [FILTERS.FINANCIAL]: {
    id: 'Member.Role.BACKER',
    defaultMessage: 'Financial Contributor',
  },
  [FILTERS.CORE]: {
    id: 'Member.Role.MEMBER',
    defaultMessage: 'Core Contributor',
  },
  [FILTERS.EVENTS]: {
    id: 'Events',
    defaultMessage: 'Events',
  },
});

const GRID_TEMPLATE_COLUMNS = 'repeat(auto-fill, minmax(220px, 1fr))';

/** A container for membership cards to ensure we have a smooth transition */
const MembershipCardContainer = styled.div`
  animation: ${fadeIn} 0.2s;
`;

const contributionsSectionStaticQuery = gql`
  query ContributionsSectionStatic($slug: String!) {
    account(slug: $slug) {
      id
      settings
      type
      isHost
      # limit: 1 as current best practice to avoid the API fetching entries it doesn't need
      hostedAccounts: memberOf(
        role: [HOST]
        accountType: [COLLECTIVE, FUND]
        isApproved: true
        isArchived: false
        limit: 1
      ) {
        totalCount
      }
      connectedAccounts: members(role: [CONNECTED_ACCOUNT]) {
        totalCount
        nodes {
          id
          role
          tier {
            id
            name
            description
          }
          publicMessage
          description
          account {
            id
            name
            slug
            type
            isIncognito
            isAdmin
            isHost
            imageUrl
          }
        }
      }
    }
  }
`;

const contributionsSectionQuery = gql`
  query ContributionsSection(
    $slug: String!
    $limit: Int!
    $offset: Int
    $role: [MemberRole]
    $accountType: [AccountType]
    $orderBy: OrderByInput
    $skipTotalDonations: Boolean!
  ) {
    account(slug: $slug) {
      id
      settings
      type
      isHost
      memberOf(
        limit: $limit
        offset: $offset
        role: $role
        accountType: $accountType
        orderByRoles: true
        isApproved: true
        isArchived: false
        isFrozen: false
        orderBy: $orderBy
      ) {
        offset
        limit
        totalCount
        roles {
          role
          type
        }
        nodes {
          id
          role
          tier {
            id
            name
            description
          }
          since
          totalDonations @skip(if: $skipTotalDonations) {
            currency
            valueInCents
          }
          publicMessage
          description
          account {
            id
            name
            slug
            type
            isIncognito
            isAdmin
            isHost
            imageUrl(height: 128)
            backgroundImageUrl(height: 200)
            ... on Event {
              parent {
                id
                backgroundImageUrl(height: 200)
              }
            }
            ... on Project {
              parent {
                id
                backgroundImageUrl(height: 200)
              }
            }
          }
        }
      }
    }
  }
`;

/** The values of the filters' arguments are the ones of the generated enums */
const getFilterArgs = (id: string) =>
  // The filter ids come from the `FILTERS` constants
  FILTER_PROPS.find(f => f.id === id)!.args as Pick<
    ContributionsSectionQueryVariables,
    'role' | 'accountType' | 'orderBy'
  >;

const SectionContributions = ({
  collective,
}: {
  collective: { slug: string; isHost?: boolean | null; type: string };
}) => {
  const intl = useIntl();
  const [isLoadingMore, setLoadingMore] = React.useState(false);
  const [filter, setFilter] = React.useState(
    collective.isHost
      ? FILTERS.HOSTED_COLLECTIVES
      : collective.type === CollectiveType.VENDOR
        ? FILTERS.FINANCIAL
        : FILTERS.ALL,
  );
  const { data, loading, fetchMore, previousData } = useQuery<
    ContributionsSectionQuery,
    ContributionsSectionQueryVariables
  >(contributionsSectionQuery, {
    variables: {
      slug: collective.slug,
      limit: PAGE_SIZE,
      offset: 0,
      skipTotalDonations: [FILTERS.HOSTED_COLLECTIVES, FILTERS.HOSTED_EVENTS, FILTERS.HOSTED_FUNDS].includes(filter),
      ...getFilterArgs(filter),
    },

    notifyOnNetworkStatusChange: true,
  });
  const { data: staticData } = useQuery<ContributionsSectionStaticQuery, ContributionsSectionStaticQueryVariables>(
    contributionsSectionStaticQuery,
    {
      variables: { slug: collective.slug },
    },
  );
  const availableFilters = React.useMemo(() => {
    if (!data && !previousData) {
      return [];
    }
    // The API never returns null roles
    return getAvailableFilters(((data || previousData)?.account?.memberOf?.roles || []) as ContributionRoles);
  }, [data, previousData]);

  const handleLoadMore = async () => {
    setLoadingMore(true);
    // The "load more" button is only displayed when the first page is loaded
    const offset = memberOf!.nodes!.length;
    await fetchMore({
      variables: { offset, ...getFilterArgs(filter) },
      updateQuery: (prev, { fetchMoreResult }) => {
        if (!fetchMoreResult) {
          return prev;
        }
        // The accounts exist as the first page was loaded
        return Object.assign({}, prev, {
          account: {
            ...prev.account,
            memberOf: {
              ...fetchMoreResult.account!.memberOf,
              nodes: [...prev.account!.memberOf.nodes!, ...fetchMoreResult.account!.memberOf.nodes!],
            },
          },
        });
      },
    });
    setLoadingMore(false);
  };

  const handleFilterSelect = (id: string) => {
    setFilter(id);
    fetchMore({
      variables: { offset: 0, ...getFilterArgs(id) },
      updateQuery: (prev, { fetchMoreResult }) => {
        return fetchMoreResult ? fetchMoreResult : prev;
      },
    });
  };

  const { memberOf } = data?.account || {};
  const { hostedAccounts, connectedAccounts } = staticData?.account || {};
  // The title is part of the connected accounts block, so it reads the type from the same (static) query
  const isOrganization = staticData?.account?.type === CollectiveType.ORGANIZATION;
  const membersLeft = memberOf && memberOf.totalCount! - memberOf.nodes!.length;
  return (
    <Box pb={4}>
      <React.Fragment>
        <ContainerSectionContent>
          {hostedAccounts && (hostedAccounts.totalCount ?? 0) > 0 && (
            <H3 fontSize={['20px', '24px', '32px']} fontWeight="normal" color="black.700">
              <FormattedMessage
                id="organization.collective.memberOf.collective.host.title"
                values={{ n: hostedAccounts.totalCount }}
                defaultMessage="We are fiscally hosting {n, plural, one {this Collective} other {{n} Collectives}}"
              />
            </H3>
          )}
        </ContainerSectionContent>
        <Box mt={4} mx="auto" maxWidth={Dimensions.MAX_SECTION_WIDTH}>
          <StyledFilters
            filters={availableFilters}
            getLabel={key => intl.formatMessage(I18nFilters[key])}
            onChange={handleFilterSelect}
            selected={filter}
            justifyContent="left"
            minButtonWidth={175}
            px={Dimensions.PADDING_X}
            disabled={isLoadingMore}
          />
        </Box>
        <Container
          data-cy="Contributions"
          maxWidth={Dimensions.MAX_SECTION_WIDTH}
          px={Dimensions.PADDING_X}
          mt={4}
          mx="auto"
        >
          <Grid gridGap={24} gridTemplateColumns={GRID_TEMPLATE_COLUMNS}>
            {(!loading || (isLoadingMore && loading)) &&
              uniqWith(
                memberOf?.nodes,
                (member1, member2) => member1?.role === member2?.role && member1?.account?.id === member2?.account?.id,
              ).map(membership => (
                // Nodes of the collection are never null
                <MembershipCardContainer data-cy="collective-contribution" key={membership!.id}>
                  <StyledMembershipCard membership={membership} />
                </MembershipCardContainer>
              ))}
            {loading &&
              [...Array(membersLeft !== undefined && membersLeft < PAGE_SIZE ? membersLeft : PAGE_SIZE).keys()].map(
                id => <LoadingPlaceholder key={id} height={334} />,
              )}
          </Grid>
        </Container>
        {(memberOf?.nodes?.length ?? 0) < (memberOf?.totalCount ?? 0) && (
          <Flex mt={3} justifyContent="center">
            <StyledButton
              data-cy="load-more"
              textTransform="capitalize"
              minWidth={170}
              onClick={handleLoadMore}
              loading={loading}
            >
              <FormattedMessage id="loadMore" defaultMessage="load more" /> ↓
            </StyledButton>
          </Flex>
        )}
      </React.Fragment>

      {connectedAccounts && (connectedAccounts.totalCount ?? 0) > 0 && (
        <Box mt={5}>
          <ContainerSectionContent>
            <SectionTitle textAlign="left" mb={4} fontSize={['20px', '24px', '32px']} color="black.700">
              {isOrganization ? (
                <FormattedMessage
                  id="CP.Contributions.PartOfOrg"
                  defaultMessage="{n, plural, one {This Collective is} other {These Collectives are}} part of our Organization"
                  values={{ n: connectedAccounts.totalCount }}
                />
              ) : (
                <FormattedMessage
                  id="CP.Contributions.ConnectedCollective"
                  defaultMessage="{n, plural, one {This Collective is} other {These Collectives are}} connected to us"
                  values={{ n: connectedAccounts.totalCount }}
                />
              )}
            </SectionTitle>
          </ContainerSectionContent>
          <Container maxWidth={Dimensions.MAX_SECTION_WIDTH} pl={Dimensions.PADDING_X} m="0 auto">
            <Grid gridGap={24} gridTemplateColumns={GRID_TEMPLATE_COLUMNS}>
              {connectedAccounts.nodes!.map(membership => (
                <MembershipCardContainer key={membership!.id}>
                  <StyledMembershipCard membership={membership} />
                </MembershipCardContainer>
              ))}
            </Grid>
          </Container>
        </Box>
      )}
    </Box>
  );
};

export default SectionContributions;
