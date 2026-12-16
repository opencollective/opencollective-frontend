import type { ApolloClient, NormalizedCacheObject } from '@apollo/client';

import { CollectiveType } from '../../constants/collectives';
import MEMBER_ROLE from '../../constants/roles';
import LoggedInUser from '../../LoggedInUser';
import { fetchLoggedInUserData, toLoggedInUserData } from '../logged-in-user-query';

type Account = Parameters<typeof toLoggedInUserData>[0];

const makeMembership = (
  legacyId: number,
  slug: string,
  role: string,
  account: Record<string, unknown> = {},
  children: Array<Record<string, unknown>> = [],
) => ({
  id: `member-${legacyId}`,
  role,
  account: {
    id: `account-${legacyId}`,
    legacyId,
    slug,
    type: 'COLLECTIVE',
    name: slug,
    currency: 'USD',
    imageUrl: null,
    settings: {},
    isIncognito: false,
    isPrivate: false,
    isArchived: false,
    features: { id: `account-${legacyId}`, PUBLIC_PROFILE: 'ACTIVE' },
    childrenAccounts: { totalCount: children.length, nodes: children },
    ...account,
  },
});

const makeAccount = (memberOf: Array<ReturnType<typeof makeMembership>>, totalCount = memberOf.length) =>
  ({
    id: 'user-account',
    legacyId: 1000,
    slug: 'test-user',
    type: 'INDIVIDUAL',
    name: 'Test User',
    legalName: null,
    imageUrl: null,
    settings: { earlyAccess: {} },
    currency: 'USD',
    isPrivate: false,
    isSuspended: false,
    features: { id: 'user-account', PUBLIC_PROFILE: 'ACTIVE' },
    email: 'test@example.com',
    isLimited: false,
    hasSeenLatestChangelogEntry: true,
    hasTwoFactorAuth: false,
    hasPassword: true,
    requiresProfileCompletion: false,
    isRoot: false,
    memberOf: { totalCount, nodes: memberOf },
  }) as unknown as Account;

const parent = makeMembership(1, 'parent-collective', MEMBER_ROLE.ADMIN);
const event = makeMembership(
  2,
  'parent-event',
  MEMBER_ROLE.ADMIN,
  { type: 'EVENT', parent: { id: 'account-1', legacyId: 1 } },
  [],
);
const hostOrg = makeMembership(3, 'my-host', MEMBER_ROLE.ADMIN, {
  type: 'ORGANIZATION',
  hasMoneyManagement: true,
  hasHosting: true,
});
const hosted = makeMembership(4, 'hosted-collective', MEMBER_ROLE.ACCOUNTANT, {
  host: { id: 'account-3', legacyId: 3 },
});
const backed = makeMembership(5, 'backed-collective', MEMBER_ROLE.BACKER);

describe('toLoggedInUserData', () => {
  const user = new LoggedInUser(toLoggedInUserData(makeAccount([parent, event, hostOrg, hosted, backed])));

  it('exposes the account as the user collective with the GraphQL v1 type and numeric ids', () => {
    expect(user.CollectiveId).toBe(1000);
    expect(user.id).toBe(1000);
    expect(user.collective).toMatchObject({ id: 1000, slug: 'test-user', type: CollectiveType.USER });
    expect(user.isRoot).toBe(false);
    expect(user.email).toBe('test@example.com');
  });

  it('keeps one membership per entry returned by the API, with its role', () => {
    expect(user.memberOf.map(m => [m.collective.slug, m.role])).toEqual([
      ['parent-collective', 'ADMIN'],
      ['parent-event', 'ADMIN'],
      ['my-host', 'ADMIN'],
      ['hosted-collective', 'ACCOUNTANT'],
      ['backed-collective', 'BACKER'],
    ]);
  });

  it('checks roles by slug', () => {
    expect(user.hasRole(MEMBER_ROLE.ADMIN, { slug: 'parent-collective' })).toBe(true);
    expect(user.hasRole(MEMBER_ROLE.ADMIN, { slug: 'backed-collective' })).toBe(false);
    expect(user.canSeeDashboard({ slug: 'hosted-collective' })).toBe(true);
    expect(user.canSeeDashboard({ slug: 'backed-collective' })).toBe(false);
    expect(user.isAccountantOnly({ id: 4, slug: 'hosted-collective', type: 'COLLECTIVE' } as never)).toBe(true);
    expect(user.isAdminOfCollective({ id: 1, slug: 'parent-collective', type: 'COLLECTIVE' } as never)).toBe(true);
    expect(user.isAdminOfCollective({ id: 1000, slug: 'test-user', type: 'USER' } as never)).toBe(true);
  });

  it('gives the parent of an event or a project to the collective of the membership', () => {
    const membership = user.memberOf.find(m => m.collective.slug === 'parent-event')!;
    expect(membership.collective).toMatchObject({ type: 'EVENT', parentCollective: { id: 1 } });
  });

  it('flags hosts and hosted accounts', () => {
    const hostMembership = user.memberOf.find(m => m.collective.slug === 'my-host')!;
    expect(hostMembership.collective).toMatchObject({ isHost: true, hasHosting: true });
    const hostedMembership = user.memberOf.find(m => m.collective.slug === 'hosted-collective')!;
    expect(hostedMembership.collective).toMatchObject({ isHost: false, hasHosting: false, host: { id: 3 } });
    expect(user.hostsUserIsAdminOf().map(c => c.slug)).toEqual(['my-host']);
    expect(user.isHostAdmin({ slug: 'hosted-collective', host: { slug: 'my-host' } })).toBe(true);
  });

  it('maps child accounts', () => {
    const child = {
      id: 'account-9',
      legacyId: 9,
      slug: 'child-event',
      type: 'EVENT',
      name: 'Child',
      imageUrl: null,
      isActive: true,
      isArchived: false,
    };
    const withChild = new LoggedInUser(toLoggedInUserData(makeAccount([makeMembership(1, 'a', 'ADMIN', {}, [child])])));
    expect(withChild.memberOf[0].collective.children).toEqual([
      expect.objectContaining({ id: 9, slug: 'child-event', type: 'EVENT', host: null }),
    ]);
  });
});

describe('fetchLoggedInUserData', () => {
  const makeClient = (pages: Record<string, unknown>) => {
    const query = jest.fn(async ({ query: doc, variables }) => {
      const name = doc.definitions.find((d: { kind: string }) => d.kind === 'OperationDefinition').name.value;
      return { data: pages[`${name}:${variables?.offset ?? 0}:${variables?.id ?? ''}`] };
    });
    const writeQuery = jest.fn();
    return { client: { query, writeQuery } as unknown as ApolloClient<NormalizedCacheObject>, query, writeQuery };
  };

  it('returns null when nobody is logged in', async () => {
    const { client } = makeClient({ 'LoggedInUser:0:': { loggedInAccount: null } });
    await expect(fetchLoggedInUserData(client)).resolves.toBeNull();
  });

  it('loads every membership and every child account when the API paginates them', async () => {
    const child = (n: number) => ({
      id: `child-${n}`,
      legacyId: 100 + n,
      slug: `child-${n}`,
      type: 'EVENT',
      name: `Child ${n}`,
      imageUrl: null,
      isActive: true,
      isArchived: false,
    });
    const firstPage = [makeMembership(1, 'first', 'ADMIN'), makeMembership(2, 'second', 'ADMIN')];
    firstPage[1].account.childrenAccounts = { totalCount: 3, nodes: [child(1), child(2)] } as never;
    const { client, query, writeQuery } = makeClient({
      'LoggedInUser:0:': { loggedInAccount: makeAccount(firstPage, 3) },
      'LoggedInUserMemberships:2:': {
        loggedInAccount: { id: 'user-account', memberOf: { nodes: [makeMembership(3, 'third', 'ACCOUNTANT')] } },
      },
      'LoggedInUserChildren:2:account-2': {
        account: { id: 'account-2', childrenAccounts: { nodes: [child(3)] } },
      },
    });

    const data = await fetchLoggedInUserData(client);

    expect(data!.memberOf.map(m => m.collective.slug)).toEqual(['first', 'second', 'third']);
    expect(data!.memberOf[1].collective.children.map(c => c.slug)).toEqual(['child-1', 'child-2', 'child-3']);
    expect(query).toHaveBeenCalledTimes(3);
    // The cache gets the complete result, so reading it back does not lose anything
    expect(writeQuery.mock.calls[0][0].data.loggedInAccount.memberOf.nodes).toHaveLength(3);
  });
});
