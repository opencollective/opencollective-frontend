import { gql } from '../../../lib/graphql/helpers';

/**
 * Fields fetched for all possible collective page features
 */
export const collectiveNavbarFieldsFragment = gql /* GraphQL */ `
  fragment NavbarFieldsV1 on CollectiveFeatures {
    id
    ABOUT
    CONNECTED_ACCOUNTS
    RECEIVE_FINANCIAL_CONTRIBUTIONS
    RECURRING_CONTRIBUTIONS
    EVENTS
    PROJECTS
    USE_EXPENSES
    RECEIVE_EXPENSES
    RECEIVE_GRANTS
    COLLECTIVE_GOALS
    TOP_FINANCIAL_CONTRIBUTORS
    CONVERSATIONS
    UPDATES
    TEAM
    CONTACT_FORM
    RECEIVE_HOST_APPLICATIONS
    HOST_DASHBOARD
    TRANSACTIONS
    PUBLIC_PROFILE
  }
`;
