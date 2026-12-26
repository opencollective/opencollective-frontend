import { collectiveNavbarFieldsFragment } from '../../../components/collective-page/graphql/fragments';

import { gqlV1 } from '../helpers';

export const loggedInUserQuery = gqlV1 /* GraphQL */ `
  query LoggedInUser {
    LoggedInUser {
      id
      email
      isLimited
      CollectiveId
      hasSeenLatestChangelogEntry
      hasTwoFactorAuth
      hasPassword
      requiresProfileCompletion
      isRoot
      collective {
        id
        name
        legalName
        type
        slug
        imageUrl
        settings
        currency
        isPrivate
        isSuspended
        features {
          id
          PUBLIC_PROFILE
        }
      }
      memberOf {
        id
        role
        collective {
          id
          slug
          type
          isIncognito
          isPrivate
          features {
            id
            PUBLIC_PROFILE
          }
          name
          currency
          isHost
          hasHosting
          endsAt
          imageUrl
          isArchived
          parentCollective {
            id
          }
          host {
            id
          }
          settings
          children {
            id
            slug
            type
            name
            isActive
            isArchived
            imageUrl
            host {
              id
            }
          }
        }
      }
    }
  }
`;

export const editCollectivePageFieldsFragment = gqlV1 /* GraphQL */ `
  fragment EditCollectivePageFields on CollectiveInterface {
    id
    type
    slug
    isActive
    isPrivate
    startsAt
    endsAt
    hasHosting
    host {
      id
      slug
      name
      legalName
      currency
      settings
      hostCollective {
        id
        slug
        name
      }
      location {
        id
        country
      }
    }
    name
    imageUrl
    location {
      id
      country
    }
    currency
    settings
    isArchived
    isDeletable
    isHost
    contributionPolicy
    stats {
      id
      yearlyBudget
      balance
    }
    tiers {
      id
      slug
      name
    }
    members(roles: ["ADMIN", "MEMBER", "HOST"]) {
      id
      role
    }
    connectedAccounts {
      id
      service
    }
    parentCollective {
      id
      slug
      name
      settings
    }
    features {
      id
      ...NavbarFieldsV1
      VIRTUAL_CARDS
      PAYPAL_PAYOUTS
      TRANSFERWISE
    }
  }
  ${collectiveNavbarFieldsFragment}
`;

export const editCollectivePageQuery = gqlV1 /* GraphQL */ `
  query EditCollectivePage($slug: String) {
    Collective(slug: $slug) {
      id
      ...EditCollectivePageFields
    }
  }

  ${editCollectivePageFieldsFragment}
`;

export const changelogTriggerLoggedInUserQuery = gqlV1 /* GraphQL */ `
  query ChangelogTriggerLoggedInUser {
    LoggedInUser {
      id
      hasSeenLatestChangelogEntry
    }
  }
`;

export const collectiveSettingsQuery = gqlV1 /* GraphQL */ `
  query CollectiveSettings($slug: String) {
    Collective(slug: $slug) {
      id
      settings
    }
  }
`;
