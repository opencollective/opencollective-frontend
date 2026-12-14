import { gqlV1 } from '../helpers';

import { editCollectivePageFieldsFragment } from './queries';

export const editTagsMutation = gqlV1 /* GraphQL */ `
  mutation EditTags($collective: CollectiveInputType!) {
    editCollective(collective: $collective) {
      id
      tags
    }
  }
`;

export const editCollectivePolicyMutation = gqlV1 /* GraphQL */ `
  mutation EditCollectivePolicy($collective: CollectiveInputType!) {
    editCollective(collective: $collective) {
      id
      type
      isActive
      settings
    }
  }
`;

// GraphQL for editing Collective contact info
export const editCollectiveContactMutation = gqlV1 /* GraphQL */ `
  mutation EditCollectiveContact($collective: CollectiveInputType!) {
    editCollective(collective: $collective) {
      id
      socialLinks {
        type
        url
      }
    }
  }
`;

export const editCollectivePageMutation = gqlV1 /* GraphQL */ `
  mutation EditCollective($collective: CollectiveInputType!) {
    editCollective(collective: $collective) {
      id
      ...EditCollectivePageFields
    }
  }

  ${editCollectivePageFieldsFragment}
`;
