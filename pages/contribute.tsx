import React from 'react';
import { get } from 'lodash-es';
import memoizeOne from 'memoize-one';
import type { NextPageContext } from 'next';
import type { NextRouter } from 'next/router';
import { withRouter } from 'next/router';
import { FormattedMessage } from 'react-intl';

import { getCollectivePageMetadata, isHiddenAccount, sortConnectedCollectives, sortProjects } from '../lib/collective';
import { CONNECTED_COLLECTIVES_ORDER_KEY, PROJECTS_ORDER_KEY } from '../lib/constants/collectives';
import INTERVALS, { getIntervalFromGQLV2Frequency } from '../lib/constants/intervals';
import { TierTypes } from '../lib/constants/tiers-types';
import { EMPTY_ARRAY } from '../lib/constants/utils';
import { ERROR } from '../lib/errors';
import { sortEvents } from '../lib/events';
import { gql } from '../lib/graphql/helpers';
import type { ContributeCardContributorFieldsFragment, ContributePageQuery } from '../lib/graphql/types/v2/graphql';
import { ssrGraphQLQuery } from '../lib/graphql/with-ssr-query';
import type LoggedInUser from '../lib/LoggedInUser';
import { getCollectiveTicketsOrder, sortTickets, sortTiersForCollective } from '../lib/tier-utils';
import { addParentToURLIfMissing, getCollectivePageRoute } from '../lib/url-helpers';
import { getWebsiteUrl } from '../lib/utils';

import Body from '../components/Body';
import CollectiveNavbar from '../components/collective-navbar';
import { NAVBAR_CATEGORIES } from '../components/collective-navbar/constants';
import { accountNavbarFieldsFragment } from '../components/collective-navbar/fragments';
import CollectiveThemeProvider from '../components/CollectiveThemeProvider';
import { MAX_CONTRIBUTORS_PER_CONTRIBUTE_CARD } from '../components/contribute-cards/constants';
import ContributeCollective from '../components/contribute-cards/ContributeCollective';
import ContributeCustom from '../components/contribute-cards/ContributeCustom';
import ContributeEvent from '../components/contribute-cards/ContributeEvent';
import ContributeProject from '../components/contribute-cards/ContributeProject';
import ContributeTier from '../components/contribute-cards/ContributeTier';
import ErrorPage from '../components/ErrorPage';
import Header from '../components/Header';
import Link from '../components/Link';
import Loading from '../components/Loading';
import MessageBox from '../components/MessageBox';
import Footer from '../components/navigation/Footer';
import StyledButton from '../components/StyledButton';
import { withUser } from '../components/UserProvider';

import Custom404 from './404';

type ContributePageAccount = NonNullable<ContributePageQuery['account']>;
type AccountWithContributions = Extract<ContributePageAccount, { contributorsWithoutTier: unknown }>;
type ContributePageTier = NonNullable<NonNullable<NonNullable<AccountWithContributions['tiers']>['nodes']>[number]>;

/** The contributors of a card: the first ones, and how many there are */
type CardContributors = {
  totalCount?: number | null;
  nodes?: (ContributeCardContributorFieldsFragment | null)[] | null;
};

/** Adapts contributors to the props of the contribute cards, which still use the field names of the API v1 */
const getCardContributors = (contributors: CardContributors | null | undefined) =>
  (contributors?.nodes ?? [])
    .filter(contributor => contributor !== null)
    .map(({ id, account }) => ({
      id,
      name: account?.name,
      type: account?.type,
      image: account?.imageUrl,
      isIncognito: account?.isIncognito,
      isGuest: account && 'isGuest' in account ? account.isGuest : false,
      // Incognito contributors are never linked to their profile
      collectiveSlug: account?.isIncognito ? null : account?.slug,
    }));

/** Adapts a tier to the props of the contribute cards */
const getCardTier = (tier: ContributePageTier) => {
  const interval = getIntervalFromGQLV2Frequency(tier.frequency);
  return {
    ...tier,
    id: tier.legacyId, // The order keys in the settings are legacy ids
    interval: interval === INTERVALS.oneTime ? null : interval,
    amount: tier.amount.valueInCents,
    minimumAmount: tier.minimumAmount.valueInCents,
    goal: tier.goal.valueInCents,
    contributors: getCardContributors(tier.contributors),
    stats: {
      availableQuantity: tier.availableQuantity,
      totalDonated: tier.stats?.totalAmountReceived.valueInCents,
      totalRecurringDonations: tier.stats?.recurringAmount.valueInCents,
      contributors: { all: tier.contributors.totalCount },
    },
  };
};

/** Adapts an event, a project or a connected collective to the props of the contribute cards */
const getCardAccount = <
  T extends { legacyId: number; contributors?: CardContributors; totalFinancialContributors?: number },
>(
  account: T,
) => ({
  ...account,
  id: account.legacyId, // The order keys in the settings are legacy ids
  contributors: getCardContributors(account.contributors),
  stats: { backers: { all: account.totalFinancialContributors } },
});

/** Adapts the account to what the page and the contribute cards read */
const getPageCollective = (account: ContributePageAccount) => {
  const accountWithContributions = 'contributorsWithoutTier' in account ? account : null;
  return {
    ...account,
    host: 'host' in account ? account.host : null,
    parent: 'parent' in account ? account.parent : null,
    hasFinancialContributors: Boolean(accountWithContributions?.backers.totalCount),
    contributorsWithoutTier: getCardContributors(accountWithContributions?.contributorsWithoutTier),
    stats: { backers: { all: accountWithContributions?.totalFinancialContributors } },
    tiers: (accountWithContributions?.tiers?.nodes ?? []).filter(tier => tier !== null).map(getCardTier),
    events: (account.events?.nodes ?? []).filter(event => event !== null).map(getCardAccount),
    projects: (account.projects?.nodes ?? []).filter(project => project !== null).map(getCardAccount),
    connectedCollectives: (account.connectedCollectives?.nodes ?? [])
      .filter(member => member?.account)
      .map(member => ({ id: member!.legacyId, collective: getCardAccount(member!.account!) })),
  };
};

type ContributePageCollective = ReturnType<typeof getPageCollective>;

type WayToContribute = {
  ContributeCardComponent: React.ElementType;
  key: string;
  props: Record<string, unknown>;
};

type ContributePageProps = {
  slug?: string;
  verb: string;
  data?: ContributePageQuery;
  loading?: boolean;
  error?: React.ComponentProps<typeof ErrorPage>['error'];
  LoggedInUser?: LoggedInUser | null;
  router: NextRouter;
};

class ContributePage extends React.Component<ContributePageProps> {
  static getInitialProps({ query: { collectiveSlug, verb } }: NextPageContext) {
    return { slug: collectiveSlug, verb };
  }

  componentDidMount() {
    this.fixParentInURL();
  }

  componentDidUpdate(prevProps: ContributePageProps) {
    if (prevProps.data?.account !== this.props.data?.account) {
      this.fixParentInURL();
    }
  }

  fixParentInURL() {
    // There's no nested route for the events/projects lists (e.g. `/:parent/projects/:slug/events`)
    if (!['events', 'projects'].includes(this.props.verb)) {
      addParentToURLIfMissing(this.props.router, this.props.data?.account, `/${this.props.verb}`);
    }
  }

  getPageCollective = memoizeOne(getPageCollective);

  hasContributors = memoizeOne((collective: ContributePageCollective, verb: string) => {
    const hasFinancial = collective.hasFinancialContributors;
    const hasEventContributors = collective.events.some(event => event.contributors.length > 0);
    const hasProjectContributors = collective.projects.some(project => project.contributors.length > 0);
    const hasConnectedCollectiveContributors = collective.connectedCollectives.some(
      connectedCollective => connectedCollective.collective.contributors.length > 0,
    );

    switch (verb) {
      case 'events':
        return hasEventContributors;
      case 'projects':
        return hasProjectContributors;
      case 'connected-collectives':
        return hasConnectedCollectiveContributors;
      case 'tiers':
        return hasFinancial;
      default:
        return hasFinancial || hasEventContributors || hasProjectContributors;
    }
  });

  getPageMetadata(collective: ContributePageCollective) {
    const baseMetadata = getCollectivePageMetadata(collective);
    if (!collective) {
      return { ...baseMetadata, title: 'Contribute', description: 'All the ways to contribute', noRobots: false };
    } else {
      return {
        ...baseMetadata,
        title: `Contribute to ${collective.name}`,
        description: 'These are all the ways you can help make our community sustainable. ',
        canonicalURL: `${getWebsiteUrl()}/${collective.slug}/contribute`,
        noRobots: false,
      };
    }
  }

  getWaysToContribute = memoizeOne((collective: ContributePageCollective, verb: string): WayToContribute[] => {
    if (!collective) {
      return [];
    }

    const waysToContribute: WayToContribute[] = [];
    const canContribute = collective.isActive && collective.host;
    const hasContributors = this.hasContributors(collective, verb);
    const showAll = verb === 'contribute';

    // Financial contributions
    if ((showAll || verb === 'tiers') && canContribute) {
      // Tiers + custom contribution
      const sortedTiers = sortTiersForCollective(collective, collective.tiers);
      sortedTiers.forEach(tier => {
        if (tier === 'custom') {
          waysToContribute.push({
            ContributeCardComponent: ContributeCustom,
            key: 'contribute-tier-custom',
            props: {
              hideContributors: !hasContributors,
              collective: collective,
              contributors: collective.contributorsWithoutTier,
              stats: collective.stats.backers,
            },
          });
        } else {
          waysToContribute.push({
            ContributeCardComponent: ContributeTier,
            key: `tier-${tier.id}`,
            props: {
              collective: collective,
              tier: tier,
              hideContributors: !hasContributors,
              'data-cy': 'contribute-tier',
            },
          });
        }
      });

      // Tickets
      const tickets = collective.tiers.filter(t => t.type === TierTypes.TICKET);
      if (tickets.length > 0) {
        const ticketOrderKeys = getCollectiveTicketsOrder(collective);
        const sortedTickets = sortTickets(tickets, ticketOrderKeys);
        sortedTickets.forEach(ticket => {
          waysToContribute.push({
            ContributeCardComponent: ContributeTier,
            key: `ticket-${ticket.id}`,
            props: {
              collective: collective,
              tier: ticket,
              hideContributors: !hasContributors,
              'data-cy': 'contribute-ticket',
            },
          });
        });
      }
    }

    // Projects
    if (showAll || verb === 'projects') {
      const projects = collective.projects;
      if (projects.length > 0) {
        // The keys are only read, `EMPTY_ARRAY` is never mutated
        const projectOrderKeys = get(collective.settings, PROJECTS_ORDER_KEY, EMPTY_ARRAY as never) as number[];
        const sortedProjects = sortProjects(projects, projectOrderKeys);
        sortedProjects.forEach(project => {
          waysToContribute.push({
            ContributeCardComponent: ContributeProject,
            key: `project-${project.id}`,
            props: {
              collective: collective,
              project: project,
              disableCTA: !project.isActive,
              hideContributors: !hasContributors,
            },
          });
        });
      }
    }

    // Events
    if (showAll || verb === 'events') {
      sortEvents(collective.events).forEach(event => {
        waysToContribute.push({
          ContributeCardComponent: ContributeEvent,
          key: `event-${event.id}`,
          props: {
            collective: collective,
            event: event,
            hideContributors: !hasContributors,
          },
        });
      });
    }

    // Connected collectives
    if (showAll || verb === 'connected-collectives') {
      const connectedCollectives = collective.connectedCollectives;
      if (connectedCollectives.length > 0) {
        const connectedCollectivesOrderKeys = get(
          collective.settings,
          CONNECTED_COLLECTIVES_ORDER_KEY,
          EMPTY_ARRAY as never,
        ) as number[];
        const sortedConnectedCollectives = sortConnectedCollectives(
          connectedCollectives,
          connectedCollectivesOrderKeys,
        );
        sortedConnectedCollectives.forEach(connectedCollectiveMember => {
          waysToContribute.push({
            ContributeCardComponent: ContributeCollective,
            key: `connected-collective-${connectedCollectiveMember.id}`,
            props: {
              collective: connectedCollectiveMember.collective,
            },
          });
        });
      }
    }

    return waysToContribute;
  });

  getTitle(verb: string, collectiveName: string | undefined) {
    switch (verb) {
      case 'events':
        return {
          title: (
            <FormattedMessage
              id="CollectiveEvents"
              defaultMessage="{collectiveName}'s events"
              values={{ collectiveName }}
            />
          ),
        };
      case 'projects':
        return {
          title: (
            <FormattedMessage
              id="CollectiveProjects"
              defaultMessage="{collectiveName}'s projects"
              values={{ collectiveName }}
            />
          ),
        };
      case 'connected-collectives':
        return {
          title: (
            <FormattedMessage
              id="CollectiveConnectedCollectives"
              defaultMessage="{collectiveName}'s connected collectives"
              values={{ collectiveName }}
            />
          ),
        };
      default:
        return {
          title: <FormattedMessage id="CP.Contribute.Title" defaultMessage="Become a contributor" />,
          subtitle: (
            <FormattedMessage
              id="ContributePage.Description"
              defaultMessage="These are all the ways you can help make our community sustainable."
            />
          ),
        };
    }
  }

  render() {
    const { LoggedInUser, data, loading, error, verb, slug } = this.props;

    if (!data?.account) {
      return <ErrorPage loading={loading} error={error || { type: ERROR.NOT_FOUND }} />;
    } else if (isHiddenAccount(data.account)) {
      return <Custom404 />;
    }

    const collective = this.getPageCollective(data.account);
    const collectiveName = collective?.name || slug;
    const waysToContribute = this.getWaysToContribute(collective, verb);
    const { title, subtitle } = this.getTitle(verb, collectiveName);
    return (
      <div>
        <Header LoggedInUser={LoggedInUser} {...this.getPageMetadata(collective)} collective={collective} />
        <Body>
          {loading ? (
            <Loading />
          ) : (
            <CollectiveThemeProvider collective={collective}>
              <div className="pb-3">
                <CollectiveNavbar collective={collective} selectedCategory={NAVBAR_CATEGORIES.CONTRIBUTE} />
                <div className="mx-auto my-8 max-w-[1260px] px-[15px] sm:px-[30px]">
                  <div className="mb-8">
                    {waysToContribute.length > 0 && (
                      <div className="mb-6">
                        <Link href={getCollectivePageRoute(collective)}>
                          <StyledButton buttonSize="small">
                            ←&nbsp;
                            <FormattedMessage
                              id="goBackToCollectivePage"
                              defaultMessage="Go back to {name}'s page"
                              values={{ name: collectiveName }}
                            />
                          </StyledButton>
                        </Link>
                      </div>
                    )}
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h2 className="mb-2 text-3xl font-semibold text-gray-900">{title}</h2>
                        {subtitle && <p className="text-lg text-gray-600">{subtitle}</p>}
                      </div>
                      <div className="flex gap-3">
                        {LoggedInUser?.isAdminOfCollective(collective) && verb === 'events' && (
                          <Link href={`/${collective.slug}/events/new`}>
                            <StyledButton buttonStyle="primary">
                              <FormattedMessage id="event.create.btn" defaultMessage="Create Event" />
                            </StyledButton>
                          </Link>
                        )}
                        {LoggedInUser?.isAdminOfCollective(collective) && verb === 'projects' && (
                          <Link href={`/${collective.slug}/projects/new`}>
                            <StyledButton buttonStyle="primary">
                              <FormattedMessage id="SectionProjects.CreateProject" defaultMessage="Create Project" />
                            </StyledButton>
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                  {waysToContribute.length > 0 ? (
                    <div className="grid grid-cols-1 justify-center gap-[30px] sm:grid-cols-[repeat(2,minmax(280px,350px))] sm:justify-between md:grid-cols-[repeat(3,minmax(240px,350px))] lg:grid-cols-[repeat(3,minmax(280px,350px))] xl:grid-cols-[repeat(4,280px)] [&>*]:w-full">
                      {waysToContribute.map(({ ContributeCardComponent, key, props }) => (
                        <ContributeCardComponent key={key} {...props} />
                      ))}
                    </div>
                  ) : (
                    <MessageBox type="info" withIcon>
                      <FormattedMessage
                        id="contribute.empty"
                        defaultMessage="There's nothing to display here at the moment."
                      />{' '}
                      <Link href={`/${slug}`}>
                        <FormattedMessage
                          id="goBackToCollectivePage"
                          defaultMessage="Go back to {name}'s page"
                          values={{ name: collectiveName }}
                        />
                      </Link>
                    </MessageBox>
                  )}
                </div>
              </div>
            </CollectiveThemeProvider>
          )}
        </Body>
        <Footer />
      </div>
    );
  }
}

const contributeCardContributorFieldsFragment = gql`
  fragment ContributeCardContributorFields on Contributor {
    id
    account {
      id
      name
      slug
      type
      imageUrl(height: 64)
      isIncognito
      ... on Individual {
        isGuest
      }
    }
  }
`;

const contributePageQuery = gql`
  query ContributePage(
    $slug: String!
    $nbContributorsPerContributeCard: Int!
    $includeTiers: Boolean!
    $includeEvents: Boolean!
    $includeProjects: Boolean!
    $includeConnectedCollectives: Boolean!
  ) {
    account(slug: $slug, throwIfMissing: false) {
      id
      legacyId
      slug
      name
      type
      currency
      settings
      isActive
      isHost
      backgroundImageUrl
      imageUrl
      location {
        id
        country
      }
      features {
        id
        ...NavbarFields
      }
      ... on AccountWithParent {
        parent {
          id
          name
          slug
          backgroundImageUrl
          imageUrl
        }
      }
      ... on AccountWithHost {
        host {
          id
          name
          slug
          type
          location {
            id
            country
          }
        }
      }
      ... on Organization {
        host {
          id
          name
          slug
          type
          location {
            id
            country
          }
        }
      }
      ... on AccountWithContributions {
        totalFinancialContributors
        backers: contributors(limit: 1, roles: [BACKER]) {
          totalCount
        }
        contributorsWithoutTier: contributors(limit: $nbContributorsPerContributeCard, roles: [BACKER], tier: null) {
          nodes {
            id
            ...ContributeCardContributorFields
          }
        }
        tiers(limit: 100) @include(if: $includeTiers) {
          nodes {
            id
            legacyId
            name
            slug
            description
            useStandalonePage
            frequency
            currency
            button
            amountType
            endsAt
            type
            maxQuantity
            availableQuantity
            goal {
              valueInCents
            }
            amount {
              valueInCents
            }
            minimumAmount {
              valueInCents
            }
            stats {
              id
              totalAmountReceived {
                valueInCents
              }
              recurringAmount {
                valueInCents
              }
            }
            contributors(limit: $nbContributorsPerContributeCard) {
              totalCount
              nodes {
                id
                ...ContributeCardContributorFields
              }
            }
          }
        }
      }
      events: childrenAccounts(accountType: [EVENT], limit: 100) @include(if: $includeEvents) {
        nodes {
          id
          legacyId
          slug
          name
          description
          backgroundImageUrl(height: 208)
          ... on Event {
            startsAt
            endsAt
            totalFinancialContributors
            contributors(limit: $nbContributorsPerContributeCard, roles: [BACKER, ATTENDEE]) {
              nodes {
                id
                ...ContributeCardContributorFields
              }
            }
          }
        }
      }
      projects: childrenAccounts(accountType: [PROJECT], limit: 100) @include(if: $includeProjects) {
        nodes {
          id
          legacyId
          slug
          name
          description
          isActive
          isArchived
          backgroundImageUrl(height: 208)
          ... on AccountWithContributions {
            totalFinancialContributors
            contributors(limit: $nbContributorsPerContributeCard, roles: [BACKER]) {
              nodes {
                id
                ...ContributeCardContributorFields
              }
            }
          }
        }
      }
      connectedCollectives: members(role: [CONNECTED_ACCOUNT], includeInherited: false)
        @include(if: $includeConnectedCollectives) {
        nodes {
          id
          legacyId
          account {
            id
            legacyId
            slug
            name
            type
            description
            backgroundImageUrl(height: 208)
            ... on AccountWithContributions {
              totalFinancialContributors
              contributors(limit: $nbContributorsPerContributeCard) {
                nodes {
                  id
                  ...ContributeCardContributorFields
                }
              }
            }
          }
        }
      }
    }
  }
  ${accountNavbarFieldsFragment}
  ${contributeCardContributorFieldsFragment}
`;

const addContributePageData = ssrGraphQLQuery({
  query: contributePageQuery,
  getVariablesFromProps: (props: Partial<Pick<ContributePageProps, 'slug' | 'verb'>>) => ({
    slug: props.slug,
    nbContributorsPerContributeCard: MAX_CONTRIBUTORS_PER_CONTRIBUTE_CARD,
    includeTiers: ['contribute', 'tiers'].includes(props.verb!),
    includeEvents: ['contribute', 'events'].includes(props.verb!),
    includeProjects: ['contribute', 'projects'].includes(props.verb!),
    includeConnectedCollectives: ['contribute', 'connected-collectives'].includes(props.verb!),
  }),
});

// next.js export
// ts-unused-exports:disable-next-line
export default withUser(addContributePageData(withRouter(ContributePage)));
