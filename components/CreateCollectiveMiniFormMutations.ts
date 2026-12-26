import { gql } from '../lib/graphql/helpers';

export const createIndividualFromMiniFormMutation = gql /* GraphQL */ `
  mutation CreateIndividualFromMiniForm($individual: IndividualCreateInput!) {
    createIndividual(individual: $individual) {
      id
      legacyId
      name
      legalName
      slug
      type
      email
      imageUrl(height: 64)
      location {
        id
        address
        country
      }
    }
  }
`;

export const createOrganizationFromMiniFormMutation = gql /* GraphQL */ `
  mutation CreateOrganizationFromMiniForm($organization: OrganizationCreateInput!) {
    createOrganization(organization: $organization) {
      id
      legacyId
      name
      legalName
      slug
      type
      imageUrl(height: 64)
      location {
        id
        address
        country
      }
    }
  }
`;
