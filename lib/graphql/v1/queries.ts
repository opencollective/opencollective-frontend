import { collectiveNavbarFieldsFragment } from '../../../components/collective-page/graphql/fragments';

import { gqlV1 } from '../helpers';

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

export const collectiveSettingsQuery = gqlV1 /* GraphQL */ `
  query CollectiveSettings($slug: String) {
    Collective(slug: $slug) {
      id
      settings
    }
  }
`;
