import { gql } from '../../lib/graphql/helpers';

const settingsHostFieldsFragment = gql`
  fragment AccountSettingsHostFields on Host {
    id
    legacyId
    slug
    type
    name
    legalName
    currency
    settings
    location {
      id
      country
    }
  }
`;

/** The account of the dashboard settings sections: only what they read */
export const accountSettingsQuery = gql`
  query DashboardAccountSettings($slug: String!) {
    account(slug: $slug) {
      id
      legacyId
      slug
      type
      name
      currency
      isActive
      isArchived
      isHost
      isPrivate
      hasPublicProfile
      settings
      location {
        id
        country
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
      features {
        id
        RECEIVE_FINANCIAL_CONTRIBUTIONS
        COLLECTIVE_GOALS
        PUBLIC_PROFILE
      }
      connectedAccounts {
        id
        service
      }
      permissions {
        id
        delete {
          allowed
        }
      }
      admins: members(role: [ADMIN], includeInherited: false, limit: 0) {
        totalCount
      }
      ... on AccountWithContributions {
        contributionPolicy
        tiers(limit: 1000, onlyValid: false) {
          nodes {
            id
            slug
            name
          }
        }
      }
      ... on AccountWithHost {
        host {
          ...AccountSettingsHostFields
        }
      }
      ... on AccountWithParent {
        parent {
          id
          slug
          type
          name
          settings
          location {
            id
            country
          }
        }
      }
      ... on Organization {
        hasHosting
        hasMoneyManagement
        host {
          ...AccountSettingsHostFields
        }
      }
      ... on Event {
        startsAt
        endsAt
      }
    }
  }

  ${settingsHostFieldsFragment}
`;
