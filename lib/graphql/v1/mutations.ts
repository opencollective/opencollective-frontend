import { gqlV1 } from '../helpers';

export const editCollectivePageMutation = gqlV1 /* GraphQL */ `
  mutation EditCollective($collective: CollectiveInputType!) {
    editCollective(collective: $collective) {
      id
      slug
    }
  }
`;
