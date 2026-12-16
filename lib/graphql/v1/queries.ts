import { gqlV1 } from '../helpers';

export const loggedInUserQuery = gqlV1 /* GraphQL */ `
  query LoggedInUser {
    LoggedInUser {
      id
      email
      isLimited
      CollectiveId
      hasSeenLatestChangelogEntry
      hasTwoFactorAuth
      hasPassword
      requiresProfileCompletion
      isRoot
      collective {
        id
        name
        legalName
        type
        slug
        imageUrl
        settings
        currency
        isPrivate
        isSuspended
        features {
          id
          PUBLIC_PROFILE
        }
      }
      memberOf {
        id
        role
        collective {
          id
          slug
          type
          isIncognito
          isPrivate
          features {
            id
            PUBLIC_PROFILE
          }
          name
          currency
          isHost
          hasHosting
          endsAt
          imageUrl
          isArchived
          parentCollective {
            id
          }
          host {
            id
          }
          settings
          children {
            id
            slug
            type
            name
            isActive
            isArchived
            imageUrl
            host {
              id
            }
          }
        }
      }
    }
  }
`;

export const changelogTriggerLoggedInUserQuery = gqlV1 /* GraphQL */ `
  query ChangelogTriggerLoggedInUser {
    LoggedInUser {
      id
      hasSeenLatestChangelogEntry
    }
  }
`;
