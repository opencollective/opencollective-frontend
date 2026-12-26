import { gql } from '../../../lib/graphql/helpers';

export const updatePayeeAccountMutation = gql`
  mutation UpdatePayeeAccount($account: AccountUpdateInput!) {
    editAccount(account: $account) {
      id
      legalName
      isUSEntity
    }
  }
`;

export const createOrganizationFromExpenseFlowMutation = gql`
  mutation CreateOrganizationFromExpenseFlow($organization: OrganizationCreateInput!) {
    createOrganization(organization: $organization) {
      id
      slug
      name
      legalName
      type
    }
  }
`;
