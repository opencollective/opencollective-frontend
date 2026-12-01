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
