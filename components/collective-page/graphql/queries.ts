import { gql } from '../../../lib/graphql/helpers';

import { MAX_CONTRIBUTORS_PER_CONTRIBUTE_CARD } from '../../contribute-cards/constants';

import { collectiveNavbarFieldsFragment } from './fragments';

const collectivePageContributorFieldsFragment = gql /* GraphQL */ `
  fragment CollectivePageContributorFields on Contributor {
    id
    roles
    isAdmin
    isCore
    isBacker
    since
    description
    publicMessage
    hasPublicProfile
    totalAmountContributed {
      valueInCents
    }
    account {
      id
      legacyId
      slug
      name
      type
      imageUrl
      isIncognito
      ... on Individual {
        isGuest
      }
    }
  }
`;

const collectivePageCardContributorFieldsFragment = gql /* GraphQL */ `
  fragment CollectivePageCardContributorFields on Contributor {
    id
    account {
      id
      slug
      name
      type
      imageUrl(height: 64)
      isIncognito
      ... on Individual {
        isGuest
      }
    }
  }
`;

const collectivePageHostFieldsFragment = gql /* GraphQL */ `
  fragment CollectivePageHostFields on Host {
    id
    legacyId
    name
    slug
    type
    isVerified
    isFirstPartyHost
    hostFeePercent
    location {
      id
      country
    }
    settings
    policies {
      id
      COLLECTIVE_MINIMUM_ADMINS {
        freeze
        numberOfAdmins
      }
    }
  }
`;

export const collectivePageQuery = gql /* GraphQL */ `
  query CollectivePage($slug: String!, $nbContributorsPerContributeCard: Int!) {
    account(slug: $slug, throwIfMissing: false) {
      id
      legacyId
      slug
      name
      description
      longDescription
      backgroundImageUrl
      twitterHandle
      repositoryUrl
      website
      socialLinks {
        type
        url
      }
      location {
        id
        name
        address
        country
        lat
        long
      }
      tags
      type
      currency
      createdAt
      settings
      isActive
      isVerified
      isArchived
      isFrozen
      isSuspended
      isHost
      isIncognito
      imageUrl(height: 256)
      features {
        id
        ...NavbarFieldsV1
      }
      activeMemberships: memberOf(limit: 1, isApproved: true, isArchived: false, isFrozen: false) {
        nodes {
          id
        }
      }
      stats {
        id
        balance {
          valueInCents
        }
        yearlyBudget {
          valueInCents
        }
      }
      connectedTo: memberOf(role: [CONNECTED_ACCOUNT], limit: 1) {
        nodes {
          id
          account {
            id
            legacyId
            name
            type
            slug
          }
        }
      }
      admins: members(role: [ADMIN], includeInherited: false, limit: 1) {
        totalCount
      }
      connectedCollectives: members(role: [CONNECTED_ACCOUNT], includeInherited: false) {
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
                  ...CollectivePageCardContributorFields
                }
              }
            }
          }
        }
      }
      events: childrenAccounts(accountType: [EVENT], limit: 100, orderBy: { field: STARTS_AT, direction: DESC }) {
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
                ...CollectivePageCardContributorFields
              }
            }
          }
        }
      }
      projects: childrenAccounts(accountType: [PROJECT], limit: 100) {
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
                ...CollectivePageCardContributorFields
              }
            }
          }
        }
      }
      ... on AccountWithParent {
        parent {
          id
          legacyId
          name
          slug
          imageUrl
          backgroundImageUrl
          twitterHandle
          type
          ... on Organization {
            hasHosting
          }
          ... on AccountWithContributions {
            coreContributors: contributors(roles: [ADMIN, MEMBER], limit: 1000) {
              nodes {
                id
                ...CollectivePageContributorFields
              }
            }
          }
        }
      }
      ... on AccountWithHost {
        isApproved
        host {
          ...CollectivePageHostFields
        }
      }
      ... on AccountWithContributions {
        platformContributionAvailable
        totalFinancialContributors
        coreContributors: contributors(roles: [ADMIN, MEMBER], limit: 1000) {
          nodes {
            id
            ...CollectivePageContributorFields
          }
        }
        financialContributors: contributors(roles: [BACKER], limit: 150) {
          nodes {
            id
            ...CollectivePageContributorFields
          }
        }
        contributorsWithoutTier: contributors(limit: $nbContributorsPerContributeCard, roles: [BACKER], tier: null) {
          nodes {
            id
            ...CollectivePageCardContributorFields
          }
        }
        tiers(limit: 1000) {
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
                ...CollectivePageCardContributorFields
              }
            }
          }
        }
      }
      ... on Organization {
        hasHosting
        hasMoneyManagement
        host {
          ...CollectivePageHostFields
        }
      }
      ... on Individual {
        company
        isGuest
      }
      ... on Event {
        timezone
        startsAt
        endsAt
        privateInstructions
        orders(filter: INCOMING, status: [PAID], limit: 1000) {
          nodes {
            id
            legacyId
            description
            createdAt
            quantity
            status
            fromAccount {
              id
              legacyId
              type
              name
              imageUrl
              isIncognito
              slug
              twitterHandle
              description
              ... on Individual {
                company
                email
              }
            }
            tier {
              id
              name
              type
            }
          }
        }
      }
    }
  }

  ${collectivePageContributorFieldsFragment}
  ${collectivePageCardContributorFieldsFragment}
  ${collectivePageHostFieldsFragment}
  ${collectiveNavbarFieldsFragment}
`;

export const getCollectivePageQueryVariables = (
  slug: string,
): { slug: string; nbContributorsPerContributeCard: number } => {
  return {
    slug: slug,
    nbContributorsPerContributeCard: MAX_CONTRIBUTORS_PER_CONTRIBUTE_CARD,
  };
};
