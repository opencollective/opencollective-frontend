import type { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import * as Sentry from '@sentry/browser';
import { createIntl } from 'react-intl';

import { ALL_SECTIONS, ROOT_SECTIONS } from '../../../components/dashboard/constants';
import { getMenuItems } from '../../../components/dashboard/menu-items';

import { CollectiveType } from '../../constants/collectives';
import MEMBER_ROLE from '../../constants/roles';
import LoggedInUser from '../../LoggedInUser';
import { fetchLoggedInUserData, toLoggedInUserData } from '../logged-in-user-query';

jest.mock('@sentry/browser', () => ({ captureException: jest.fn() }));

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
    isHost: false,
    isIncognito: false,
    isPrivate: false,
    isArchived: false,
    features: { id: `account-${legacyId}`, PUBLIC_PROFILE: 'ACTIVE' },
    childrenAccounts: { nodes: children },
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
  isHost: true,
  hasHosting: true,
  host: { id: 'account-3', legacyId: 3 },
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
    expect(hostMembership.collective).toMatchObject({ isHost: true, hasHosting: true, host: { id: 3 } });
    const hostedMembership = user.memberOf.find(m => m.collective.slug === 'hosted-collective')!;
    expect(hostedMembership.collective).toMatchObject({ isHost: false, hasHosting: false, host: { id: 3 } });
    expect(user.hostsUserIsAdminOf().map(c => c.slug)).toEqual(['my-host']);
    expect(user.isHostAdmin({ slug: 'hosted-collective', host: { slug: 'my-host' } })).toBe(true);
  });

  it('flags a fund with money management as a host', () => {
    const fund = makeMembership(6, 'fund', MEMBER_ROLE.ADMIN, { type: 'FUND', isHost: true });
    const { memberOf } = toLoggedInUserData(makeAccount([fund]));
    expect(memberOf[0].collective).toMatchObject({ isHost: true, hasHosting: false });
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

describe('roles of the signed-in user', () => {
  const intl = createIntl({ locale: 'en', onError: () => {} });
  const hostId = { id: 'account-3', legacyId: 3 };
  const hostFields = { type: 'ORGANIZATION', isHost: true, hasHosting: true, host: hostId };
  const makeUser = (role: string) =>
    new LoggedInUser(toLoggedInUserData(makeAccount([makeMembership(3, 'my-host', role, hostFields)])));

  const getSections = (user: LoggedInUser, account: Record<string, unknown>) =>
    getMenuItems({ intl, LoggedInUser: user, account: { features: {}, ...account } as never })!.flatMap(item =>
      item.type === 'group' ? item.subMenu.map(subItem => subItem.section) : [item.section],
    );

  it('gives the accountant of a host the limited dashboard menu', () => {
    const host = { slug: 'my-host', type: 'ORGANIZATION', hasHosting: true, hasMoneyManagement: true };
    const adminOnly = [ALL_SECTIONS.HOSTED_COLLECTIVES, ALL_SECTIONS.VENDORS, ALL_SECTIONS.PEOPLE, ALL_SECTIONS.TEAM];
    const accountantSections = getSections(makeUser(MEMBER_ROLE.ACCOUNTANT), host);

    expect(getSections(makeUser(MEMBER_ROLE.ADMIN), host)).toEqual(expect.arrayContaining(adminOnly));
    expect(accountantSections).toEqual(expect.arrayContaining([ALL_SECTIONS.OVERVIEW, ALL_SECTIONS.ACCOUNTS]));
    expect(accountantSections.filter(section => (adminOnly as string[]).includes(section!))).toEqual([]);
  });

  it('gives the platform menu to root users only', () => {
    const root = { slug: 'root-actions', type: 'ROOT' };
    const rootUser = new LoggedInUser(toLoggedInUserData({ ...makeAccount([]), isRoot: true }));
    const user = new LoggedInUser(toLoggedInUserData(makeAccount([])));

    expect(getSections(rootUser, root)).toContain(ROOT_SECTIONS.BAN_ACCOUNTS);
    expect(getSections(user, root)).not.toContain(ROOT_SECTIONS.BAN_ACCOUNTS);
  });

  it('makes the admin of a host, not its accountant, the host admin of the accounts it hosts', () => {
    const hostedAccount = { id: 4, slug: 'hosted-collective', type: 'COLLECTIVE', host: { id: 3, slug: 'my-host' } };

    expect(makeUser(MEMBER_ROLE.ADMIN).isHostAdmin(hostedAccount as never)).toBe(true);
    expect(makeUser(MEMBER_ROLE.ACCOUNTANT).isHostAdmin(hostedAccount as never)).toBe(false);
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
  const children = (from: number, count: number) => Array.from({ length: count }, (_, i) => child(from + i));

  it('loads every membership, skipping the ones a later page repeats', async () => {
    const first = [makeMembership(1, 'first', 'ADMIN'), makeMembership(2, 'second', 'ADMIN')];
    const { client, query, writeQuery } = makeClient({
      'LoggedInUser:0:': { loggedInAccount: makeAccount(first, 3) },
      'LoggedInUserMemberships:2:': {
        // The second membership moved to the next page while the first page was being read
        loggedInAccount: {
          id: 'user-account',
          memberOf: { nodes: [makeMembership(2, 'second', 'ADMIN'), makeMembership(3, 'third', 'ACCOUNTANT')] },
        },
      },
    });

    const data = await fetchLoggedInUserData(client);

    expect(data!.memberOf.map(m => m.collective.slug)).toEqual(['first', 'second', 'third']);
    expect(query).toHaveBeenCalledTimes(2);
    expect(writeQuery.mock.calls[0][0].data.loggedInAccount.memberOf.nodes).toHaveLength(3);
  });

  it('loads further children after a full page and stops on a short one', async () => {
    const withChildren = makeMembership(1, 'first', 'ADMIN', {}, children(0, 100));
    const { client, query } = makeClient({
      'LoggedInUser:0:': { loggedInAccount: makeAccount([withChildren]) },
      'LoggedInUserChildren:100:account-1': {
        account: { id: 'account-1', childrenAccounts: { nodes: [...children(100, 98), child(0)] } },
      },
    });
    const data = await fetchLoggedInUserData(client);
    // The second page has 99 nodes, one of them repeated: it is the last one
    expect(query).toHaveBeenCalledTimes(2);
    expect(data!.memberOf[0].collective.children).toHaveLength(198);
  });

  it('stops after exactly 100 children when the next page is empty', async () => {
    const withChildren = makeMembership(1, 'first', 'ADMIN', {}, children(0, 100));
    const { client, query } = makeClient({
      'LoggedInUser:0:': { loggedInAccount: makeAccount([withChildren]) },
      'LoggedInUserChildren:100:account-1': { account: { id: 'account-1', childrenAccounts: { nodes: [] } } },
    });
    const data = await fetchLoggedInUserData(client);
    expect(query).toHaveBeenCalledTimes(2);
    expect(data!.memberOf[0].collective.children).toHaveLength(100);
  });

  it('keeps the children already loaded and reports the error when a further page of children fails', async () => {
    const withChildren = makeMembership(1, 'first', 'ADMIN', {}, children(0, 100));
    const { client, query } = makeClient({ 'LoggedInUser:0:': { loggedInAccount: makeAccount([withChildren]) } });
    const failure = new Error('Network error');
    query.mockImplementation(async ({ query: doc }) => {
      if (doc.definitions[0].name.value === 'LoggedInUserChildren') {
        throw failure;
      }
      return { data: { loggedInAccount: makeAccount([withChildren]) } };
    });
    const data = await fetchLoggedInUserData(client);
    expect(data!.memberOf[0].collective.children).toHaveLength(100);
    expect(Sentry.captureException).toHaveBeenCalledWith(failure);
  });

  it('fails when a further page of memberships fails', async () => {
    const { client, query } = makeClient({});
    query.mockImplementation(async ({ query: doc }) => {
      if (doc.definitions[0].name.value === 'LoggedInUserMemberships') {
        throw new Error('Network error');
      }
      return { data: { loggedInAccount: makeAccount([makeMembership(1, 'first', 'ADMIN')], 2) } };
    });
    await expect(fetchLoggedInUserData(client)).rejects.toThrow('Network error');
  });

  it('does not ask for more children when the first page is short', async () => {
    const { client, query } = makeClient({
      'LoggedInUser:0:': { loggedInAccount: makeAccount([makeMembership(1, 'first', 'ADMIN', {}, children(0, 99))]) },
    });
    await fetchLoggedInUserData(client);
    expect(query).toHaveBeenCalledTimes(1);
  });
});
