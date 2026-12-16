import { gql } from '../../../lib/graphql/helpers';

import { accountNavbarFieldsFragment } from '../../collective-navbar/fragments';

export const tierPageQuery = gql`
  query TierPage($tierId: Int!) {
    tier(tier: { legacyId: $tierId }, throwIfMissing: false) {
      id
      legacyId
      name
      slug
      description
      longDescription
      videoUrl
      type
      currency
      frequency
      endsAt
      button
      goal {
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

      account {
        id
        legacyId
        slug
        type
        name
        description
        twitterHandle
        backgroundImageUrl
        imageUrl
        isHost
        settings
        currency
        isArchived
        features {
          id
          ...NavbarFields
        }
        ... on AccountWithHost {
          host {
            id
            slug
          }
        }
        ... on Organization {
          host {
            id
            slug
          }
        }
        ... on AccountWithParent {
          parent {
            id
            slug
            name
            twitterHandle
            backgroundImageUrl
            imageUrl
          }
        }
      }

      contributors(limit: 1000) {
        totalCount
        nodes {
          id
          roles
          isAdmin
          isCore
          isBacker
          description
          publicMessage
          totalAmountContributed {
            valueInCents
          }
          account {
            id
            legacyId
            name
            slug
            type
            isIncognito
          }
        }
      }
      individualContributors: contributors(limit: 1, accountType: INDIVIDUAL) {
        totalCount
      }
      organizationContributors: contributors(limit: 1, accountType: ORGANIZATION) {
        totalCount
      }
    }
  }
  ${accountNavbarFieldsFragment}
`;
