import { gqlV1 } from '../../../lib/graphql/helpers';

import { collectiveNavbarFieldsFragment } from '../../collective-page/graphql/fragments';

export const tierPageQuery = gqlV1 /* GraphQL */ `
  query TierPage($tierId: Int!) {
    Tier(id: $tierId) {
      id
      idV2
      name
      slug
      description
      longDescription
      videoUrl
      goal
      type
      currency
      interval
      endsAt
      button

      stats {
        id
        totalDonated
        totalRecurringDonations
        contributors {
          id
          all
          collectives
          organizations
          users
        }
      }

      collective {
        id
        slug
        type
        name
        backgroundImage
        imageUrl
        isHost
        settings
        currency
        host {
          id
        }
        features {
          id
          ...NavbarFieldsV1
        }
        parentCollective {
          id
          slug
          twitterHandle
        }
      }

      contributors {
        id
        name
        roles
        isAdmin
        isCore
        isBacker
        description
        publicMessage
        collectiveSlug
        totalAmountDonated
        type
        isIncognito
        collectiveId
      }
    }
  }
  ${collectiveNavbarFieldsFragment}
`;
