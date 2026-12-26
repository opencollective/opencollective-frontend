import { gqlV1 } from '../helpers';

import { editCollectivePageFieldsFragment } from './queries';

export const editCollectivePageMutation = gqlV1 /* GraphQL */ `
  mutation EditCollective($collective: CollectiveInputType!) {
    editCollective(collective: $collective) {
      id
      ...EditCollectivePageFields
    }
  }

  ${editCollectivePageFieldsFragment}
`;
