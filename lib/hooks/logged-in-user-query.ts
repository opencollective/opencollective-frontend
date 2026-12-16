import type { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import * as Sentry from '@sentry/browser';

import { CollectiveType } from '../constants/collectives';
import { gql } from '../graphql/helpers';
import type {
  LoggedInUserChildAccountFragment,
  LoggedInUserChildrenQuery,
  LoggedInUserChildrenQueryVariables,
  LoggedInUserMembershipFragment,
  LoggedInUserMembershipsQuery,
  LoggedInUserMembershipsQueryVariables,
  LoggedInUserQuery,
  LoggedInUserQueryVariables,
} from '../graphql/types/v2/graphql';

// The API returns at most 1,000 memberships and 100 children per request (the limits are in the queries below):
// the rest is loaded page by page.

const loggedInUserChildAccountFragment = gql`
  fragment LoggedInUserChildAccount on Account {
    id
    legacyId
    slug
    type
    name
    imageUrl
    isActive
    isArchived
    ... on AccountWithHost {
      host {
        id
        legacyId
      }
    }
  }
`;

const loggedInUserMembershipFragment = gql`
  fragment LoggedInUserMembership on MemberOf {
    id
    role
    account {
      id
      legacyId
      slug
      type
      name
      currency
      imageUrl
      settings
      isIncognito
      isPrivate
      isArchived
      # Deprecated, but some funds also have money management, and hasMoneyManagement is only on organizations
      isHost
      features {
        id
        PUBLIC_PROFILE
      }
      ... on Organization {
        hasHosting
        # Organizations do not implement AccountWithHost: a host organization returns itself here
        host {
          id
          legacyId
        }
      }
      ... on AccountWithParent {
        parent {
          id
          legacyId
        }
      }
      ... on AccountWithHost {
        host {
          id
          legacyId
        }
      }
      childrenAccounts(limit: 100) {
        nodes {
          ...LoggedInUserChildAccount
        }
      }
    }
  }
  ${loggedInUserChildAccountFragment}
`;

export const loggedInUserQuery = gql`
  query LoggedInUser {
    loggedInAccount {
      id
      legacyId
      slug
      type
      name
      legalName
      imageUrl
      settings
      currency
      isPrivate
      isSuspended
      features {
        id
        PUBLIC_PROFILE
      }
      email
      isLimited
      hasSeenLatestChangelogEntry
      hasTwoFactorAuth
      hasPassword
      requiresProfileCompletion
      isRoot
      memberOf(limit: 1000) {
        totalCount
        nodes {
          ...LoggedInUserMembership
        }
      }
    }
  }
  ${loggedInUserMembershipFragment}
`;

const loggedInUserMembershipsQuery = gql`
  query LoggedInUserMemberships($offset: Int!) {
    loggedInAccount {
      id
      memberOf(limit: 1000, offset: $offset) {
        nodes {
          ...LoggedInUserMembership
        }
      }
    }
  }
  ${loggedInUserMembershipFragment}
`;

const loggedInUserChildrenQuery = gql`
  query LoggedInUserChildren($id: String!, $offset: Int!) {
    account(id: $id) {
      id
      childrenAccounts(limit: 100, offset: $offset) {
        nodes {
          ...LoggedInUserChildAccount
        }
      }
    }
  }
  ${loggedInUserChildAccountFragment}
`;

type Client = ApolloClient<NormalizedCacheObject>;
type LoggedInAccount = NonNullable<LoggedInUserQuery['loggedInAccount']>;
type Membership = LoggedInUserMembershipFragment;
type ChildAccount = LoggedInUserChildAccountFragment;

const toChildCollective = (child: ChildAccount) => ({
  id: child.legacyId,
  slug: child.slug,
  type: toCollectiveType(child.type),
  name: child.name,
  imageUrl: child.imageUrl,
  isActive: child.isActive,
  isArchived: child.isArchived,
  host: 'host' in child && child.host ? { id: child.host.legacyId } : null,
});

// A collection the API returned as null is empty, and a null node is skipped
const compact = <T>(items: readonly (T | null | undefined)[] | null | undefined): T[] =>
  (items ?? []).filter((item): item is T => item !== null && item !== undefined);

// GraphQL v1 calls individuals `USER`, the other types have the same name
const toCollectiveType = (type: string) => (type === CollectiveType.INDIVIDUAL ? CollectiveType.USER : type);

const toMembership = (membership: Membership) => {
  const { account } = membership;
  const organization = account && 'hasHosting' in account ? account : null;
  return {
    id: membership.id,
    role: membership.role,
    collective: {
      id: account!.legacyId,
      slug: account!.slug,
      type: toCollectiveType(account!.type),
      name: account!.name,
      currency: account!.currency,
      imageUrl: account!.imageUrl,
      settings: account!.settings,
      isIncognito: account!.isIncognito,
      isPrivate: account!.isPrivate,
      isArchived: account!.isArchived,
      features: account!.features,
      isHost: account!.isHost,
      hasHosting: organization?.hasHosting ?? false,
      parentCollective: 'parent' in account! && account.parent ? { id: account.parent.legacyId } : null,
      host: 'host' in account! && account.host ? { id: account.host.legacyId } : null,
      children: compact(account!.childrenAccounts.nodes).map(toChildCollective),
    },
  };
};

/**
 * Converts the logged in account returned by the API to the data expected by the `LoggedInUser` class
 * (GraphQL v1 shape: numeric ids, `USER` type; plain data, safe to serialize).
 * `id` and `CollectiveId` are both the legacy id of the account: the id of the user is not exposed by GraphQL v2.
 */
export const toLoggedInUserData = (account: LoggedInAccount) => ({
  id: account.legacyId,
  CollectiveId: account.legacyId,
  email: account.email,
  isLimited: account.isLimited,
  hasSeenLatestChangelogEntry: account.hasSeenLatestChangelogEntry,
  hasTwoFactorAuth: account.hasTwoFactorAuth,
  hasPassword: account.hasPassword,
  requiresProfileCompletion: account.requiresProfileCompletion,
  isRoot: account.isRoot,
  collective: {
    id: account.legacyId,
    slug: account.slug,
    type: toCollectiveType(account.type),
    name: account.name,
    legalName: account.legalName,
    imageUrl: account.imageUrl,
    settings: account.settings,
    currency: account.currency,
    isPrivate: account.isPrivate,
    isSuspended: account.isSuspended,
    features: account.features,
  },
  memberOf: compact(account.memberOf.nodes)
    .filter(membership => membership.account)
    .map(toMembership),
});

const CHILDREN_PAGE_SIZE = 100; // Must match the `limit` of `childrenAccounts` above

// Pages are ordered by creation date only and can overlap when accounts are added meanwhile: keep each id once
const uniqueById = <T extends { id: string }>(items: T[]): T[] => [
  ...new Map(items.map(item => [item.id, item])).values(),
];

const loadRemainingMemberships = async (client: Client, account: LoggedInAccount): Promise<Membership[]> => {
  const totalCount = account.memberOf.totalCount ?? 0;
  const memberships = compact(account.memberOf.nodes);
  // The offset counts what the API returned, not what is kept after filtering and deduplication
  let offset = account.memberOf.nodes?.length ?? 0;
  while (offset < totalCount) {
    const { data } = await client.query<LoggedInUserMembershipsQuery, LoggedInUserMembershipsQueryVariables>({
      query: loggedInUserMembershipsQuery,
      variables: { offset },
      fetchPolicy: 'network-only',
    });
    const nodes = data.loggedInAccount?.memberOf.nodes || [];
    if (!nodes.length) {
      break; // Memberships were removed in the meantime
    }
    offset += nodes.length;
    memberships.push(...(nodes.filter(Boolean) as Membership[]));
  }
  return uniqueById(memberships);
};

/** Children come without a total count: a full page means there may be more, a shorter one is the last. */
const loadRemainingChildren = async (client: Client, membership: Membership): Promise<ChildAccount[]> => {
  const { id, childrenAccounts } = membership.account!;
  const children = compact(childrenAccounts.nodes);
  let offset = childrenAccounts.nodes?.length ?? 0;
  let lastPageSize = offset;
  while (lastPageSize >= CHILDREN_PAGE_SIZE) {
    let data: LoggedInUserChildrenQuery;
    try {
      ({ data } = await client.query<LoggedInUserChildrenQuery, LoggedInUserChildrenQueryVariables>({
        query: loggedInUserChildrenQuery,
        variables: { id, offset },
        fetchPolicy: 'network-only',
      }));
    } catch (e) {
      // The children already loaded are enough to sign in: only the memberships and the main query are required
      Sentry.captureException(e);
      break;
    }
    const nodes = data.account?.childrenAccounts.nodes || [];
    lastPageSize = nodes.length;
    offset += nodes.length;
    children.push(...(nodes.filter(Boolean) as ChildAccount[]));
  }
  return uniqueById(children);
};

/**
 * Loads the logged in account from the API with all its memberships (and the children of each of them), then
 * stores the complete result in the Apollo cache under the main query so that it can be read back with
 * `readLoggedInUserDataFromCache`. Returns `null` when there is no logged in user.
 */
export const fetchLoggedInUserData = async (client: Client) => {
  const { data } = await client.query<LoggedInUserQuery, LoggedInUserQueryVariables>({
    query: loggedInUserQuery,
    fetchPolicy: 'network-only',
  });
  const account = data.loggedInAccount;
  if (!account) {
    return null;
  }

  const memberOfNodes = await loadRemainingMemberships(client, account);
  const nodes = await Promise.all(
    memberOfNodes.map(async membership => {
      if (!membership.account || (membership.account.childrenAccounts.nodes?.length ?? 0) < CHILDREN_PAGE_SIZE) {
        return membership;
      }
      const children = await loadRemainingChildren(client, membership);
      return {
        ...membership,
        account: {
          ...membership.account,
          childrenAccounts: { ...membership.account.childrenAccounts, nodes: children },
        },
      };
    }),
  );

  const complete: LoggedInUserQuery = { loggedInAccount: { ...account, memberOf: { ...account.memberOf, nodes } } };
  client.writeQuery({ query: loggedInUserQuery, data: complete });
  return toLoggedInUserData(complete.loggedInAccount!);
};

/** Reads what `fetchLoggedInUserData` stored in the cache, `null` when nothing is stored or nobody is logged in. */
export const readLoggedInUserDataFromCache = (client: Client) => {
  const data = client.readQuery<LoggedInUserQuery, LoggedInUserQueryVariables>({ query: loggedInUserQuery });
  return data?.loggedInAccount ? toLoggedInUserData(data.loggedInAccount) : null;
};
