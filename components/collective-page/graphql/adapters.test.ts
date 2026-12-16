import type { CollectivePageQuery } from '../../../lib/graphql/types/v2/graphql';

import { getCollectivePageCollective } from './adapters';

const contributor = (id: string, account: Record<string, unknown>) => ({
  id,
  roles: ['BACKER'],
  isAdmin: false,
  isCore: false,
  isBacker: true,
  since: '2020-01-01',
  description: null,
  publicMessage: null,
  hasPublicProfile: true,
  totalAmountContributed: { valueInCents: 500 },
  account: { id: `acc-${id}`, legacyId: 7, slug: 'jane', name: 'Jane', type: 'INDIVIDUAL', imageUrl: 'x', ...account },
});

const baseAccount = {
  __typename: 'Collective',
  id: 'abc',
  legacyId: 42,
  slug: 'babel',
  name: 'Babel',
  type: 'COLLECTIVE',
  features: { id: 'f', CONTACT_FORM: 'AVAILABLE' },
  activeMemberships: { nodes: [] },
  admins: { totalCount: 2 },
  connectedTo: { nodes: [] },
  connectedCollectives: { nodes: [] },
  events: { nodes: [] },
  projects: { nodes: [] },
  stats: { id: 's', balance: { valueInCents: 100 }, yearlyBudget: { valueInCents: 1200 } },
  isApproved: true,
  totalFinancialContributors: 3,
  coreContributors: { nodes: [] },
  financialContributors: {
    nodes: [contributor('c1', {}), contributor('c2', { isIncognito: true, name: 'Incognito' })],
  },
  contributorsWithoutTier: { nodes: [] },
  tiers: { nodes: [] },
  host: {
    id: 'h',
    legacyId: 9,
    slug: 'host',
    name: 'Host',
    type: 'ORGANIZATION',
    isVerified: false,
    isFirstPartyHost: false,
    hostFeePercent: 10,
    settings: {},
    location: null,
    policies: { id: 'p' },
  },
} as unknown as NonNullable<CollectivePageQuery['account']>;

describe('getCollectivePageCollective', () => {
  it('uses legacy ids, cents and v1 contributor names', () => {
    const collective = getCollectivePageCollective(baseAccount);
    expect(collective.id).toBe(42);
    expect(collective.idV2).toBe('abc');
    expect(collective.host).toMatchObject({ id: 9, hasHosting: true });
    expect(collective.stats).toEqual({ balance: 100, yearlyBudget: 1200, backers: { all: 3 } });
    expect(collective.adminsCount).toBe(2);
    expect(collective.canContact).toBe(true);
    expect(collective.financialContributors[0]).toMatchObject({
      type: 'USER',
      collectiveSlug: 'jane',
      collectiveId: 7,
      totalAmountDonated: 500,
    });
  });

  it('never links incognito contributors to their profile', () => {
    const [, incognito] = getCollectivePageCollective(baseAccount).financialContributors;
    expect(incognito).toMatchObject({ isIncognito: true, collectiveSlug: null, collectiveId: null });
  });

  it('only keeps an image when the image service URL has a hash', () => {
    const withImage = { ...baseAccount, imageUrl: 'https://images.example.com/babel/a1b2c3d/logo/256.png' };
    const withoutImage = { ...baseAccount, imageUrl: 'https://images.example.com/babel/logo/256.png' };
    expect(getCollectivePageCollective(withImage as typeof baseAccount).image).toBeTruthy();
    expect(getCollectivePageCollective(withoutImage as typeof baseAccount).image).toBeNull();
  });

  it('leaves out the participants whose account the user cannot see', () => {
    const order = (id: number, fromAccount: unknown) => ({
      id: `o${id}`,
      legacyId: id,
      createdAt: '2020-01-01',
      fromAccount,
    });
    const event = {
      ...baseAccount,
      type: 'EVENT',
      orders: {
        nodes: [
          order(1, { id: 'a1', legacyId: 11, type: 'INDIVIDUAL', name: 'Visible', slug: 'visible' }),
          order(2, null),
        ],
      },
    } as unknown as typeof baseAccount;
    const { orders } = getCollectivePageCollective(event);
    expect(orders).toHaveLength(1);
    expect(orders![0]).toMatchObject({ id: 1, fromCollective: { id: 11, type: 'USER', slug: 'visible' } });
  });
});
