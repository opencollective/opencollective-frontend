import { isNil } from 'lodash-es';

import { FEATURES, isFeatureEnabled } from '../../../lib/allowed-features';
import INTERVALS, { getIntervalFromGQLV2Frequency } from '../../../lib/constants/intervals';
import type {
  CollectivePageCardContributorFieldsFragment,
  CollectivePageContributorFieldsFragment,
  CollectivePageHostFieldsFragment,
  CollectivePageQuery,
} from '../../../lib/graphql/types/v2/graphql';

/**
 * The collective page components still read the field names of the GraphQL v1 (`id` is the legacy id, amounts are
 * in cents, contributors are flat...). These helpers adapt the result of the `CollectivePage` query to them, so that
 * the page reads GraphQL v2 without changing every section at once.
 */

type PageAccount = NonNullable<CollectivePageQuery['account']>;
type Nodes<T> = { nodes?: Array<T | null> | null } | null | undefined;

/** The type of the contributors of GraphQL v1 for individuals */
const getContributorType = (type: string | undefined) => (type === 'INDIVIDUAL' ? 'USER' : type);

const getNodes = <T>(collection: Nodes<T>): T[] => (collection?.nodes ?? []).filter((node): node is T => !isNil(node));

/** Contributors without an account are private accounts the user cannot see */
const getContributors = (collection: Nodes<CollectivePageContributorFieldsFragment>) =>
  getNodes(collection)
    .filter(contributor => contributor.account)
    .map(({ account, totalAmountContributed, ...contributor }) => {
      const isIncognito = account!.isIncognito;
      return {
        ...contributor,
        name: account!.name || '',
        type: getContributorType(account!.type),
        image: account!.imageUrl,
        isIncognito,
        isGuest: 'isGuest' in account! ? Boolean(account.isGuest) : false,
        // Incognito contributors are never linked to their profile
        collectiveSlug: isIncognito ? null : account!.slug,
        collectiveId: isIncognito ? null : account!.legacyId,
        totalAmountDonated: totalAmountContributed.valueInCents ?? 0,
      };
    });

/** The contributors displayed on the contribute cards */
const getCardContributors = (collection: Nodes<CollectivePageCardContributorFieldsFragment>) =>
  getNodes(collection)
    .filter(contributor => contributor.account)
    .map(({ id, account }) => ({
      id,
      name: account!.name || '',
      type: getContributorType(account!.type),
      image: account!.imageUrl,
      isIncognito: account!.isIncognito,
      isGuest: 'isGuest' in account! ? Boolean(account.isGuest) : false,
      collectiveSlug: account!.isIncognito ? null : account!.slug,
    }));

type PageTier = NonNullable<Extract<PageAccount, { tiers?: unknown }>['tiers']>['nodes'] extends
  Array<infer T | null> | null | undefined
  ? T
  : never;

const getCardTier = (tier: PageTier) => {
  const interval = getIntervalFromGQLV2Frequency(tier.frequency);
  return {
    ...tier,
    id: tier.legacyId, // The order keys of the settings are legacy ids
    interval: interval === INTERVALS.oneTime ? null : interval,
    amount: tier.amount.valueInCents,
    minimumAmount: tier.minimumAmount.valueInCents,
    goal: tier.goal.valueInCents,
    contributors: getCardContributors(tier.contributors),
    stats: {
      availableQuantity: tier.availableQuantity,
      totalDonated: tier.stats?.totalAmountReceived.valueInCents,
      totalRecurringDonations: tier.stats?.recurringAmount.valueInCents,
      contributors: { all: tier.contributors.totalCount },
    },
  };
};

type CardAccount = {
  legacyId: number;
  contributors?: Nodes<CollectivePageCardContributorFieldsFragment>;
  totalFinancialContributors?: number;
};

/** Adapts an event, a project or a connected collective to the contribute cards */
const getCardAccount = <T extends CardAccount>(account: T) => ({
  ...account,
  id: account.legacyId, // The order keys of the settings are legacy ids
  contributors: getCardContributors(account.contributors),
  stats: { backers: { all: account.totalFinancialContributors ?? 0 } },
});

/**
 * The API gives `hasHosting` for organizations only, and a host can only be an organization.
 * The host of an account hosts it, unless it is its own parent or itself: then the answer is the one of the organization.
 */
const getHostHasHosting = (
  account: PageAccount,
  host: CollectivePageHostFieldsFragment,
  parent: { slug: string; hasHosting?: boolean } | null,
) => {
  if (host.slug === account.slug) {
    return 'hasHosting' in account ? account.hasHosting : false;
  } else if (parent && host.slug === parent.slug) {
    return Boolean(parent.hasHosting);
  } else {
    return true;
  }
};

const getPageHost = (
  account: PageAccount,
  host: CollectivePageHostFieldsFragment | null | undefined,
  parent: { slug: string; hasHosting?: boolean } | null,
) => {
  if (!host) {
    return null;
  }
  return { ...host, id: host.legacyId, hasHosting: getHostHasHosting(account, host, parent) };
};

/** The image service only puts a hash in the URL of the images that were uploaded, the API does not expose the raw one */
const IMAGE_SERVICE_HASH_REGEX = /\/[0-9a-f]{7}\/(avatar|logo)[./]/;

/** Adapts the account of the page query to what the components of the page read */
export const getCollectivePageCollective = (account: PageAccount) => {
  const withHost = 'host' in account ? account : null;
  const withContributions = 'financialContributors' in account ? account : null;
  const parentAccount = 'parent' in account ? (account.parent ?? null) : null;
  const parent = parentAccount
    ? {
        ...parentAccount,
        id: parentAccount.legacyId,
        coreContributors: 'coreContributors' in parentAccount ? getContributors(parentAccount.coreContributors) : [],
      }
    : null;
  const host = getPageHost(account, withHost?.host, parentAccount);
  const isEvent = account.type === 'EVENT';

  return {
    ...account,
    id: account.legacyId,
    idV2: account.id,
    image: IMAGE_SERVICE_HASH_REGEX.test(account.imageUrl ?? '') ? account.imageUrl : null,
    hasHosting: 'hasHosting' in account ? account.hasHosting : undefined,
    hasMoneyManagement: 'hasMoneyManagement' in account ? account.hasMoneyManagement : undefined,
    // Only the accounts that can have a host have `isApproved`: the other ones, that have a host, are their own host
    isApproved: 'isApproved' in account ? account.isApproved : Boolean(host),
    isGuest: 'isGuest' in account ? Boolean(account.isGuest) : false,
    company: 'company' in account ? account.company : undefined,
    canContact: isFeatureEnabled(account, FEATURES.CONTACT_FORM),
    hostFeePercent: host && host.slug === account.slug ? host.hostFeePercent : undefined,
    // Same as the API v1: only the first membership is fetched, the sections only check that there is one
    memberOf: getNodes(account.activeMemberships),
    adminsCount: account.admins.totalCount ?? 0,
    connectedTo: getNodes(account.connectedTo).map(({ account: connected }) => ({
      collective: { ...connected!, id: connected!.legacyId },
    })),
    stats: {
      balance: account.stats?.balance.valueInCents ?? 0,
      yearlyBudget: account.stats?.yearlyBudget.valueInCents ?? 0,
      backers: { all: withContributions?.totalFinancialContributors ?? 0 },
    },
    host,
    parent,
    parentCollective: parent,
    coreContributors: getContributors(withContributions?.coreContributors),
    financialContributors: getContributors(withContributions?.financialContributors),
    contributorsWithoutTier: getCardContributors(withContributions?.contributorsWithoutTier),
    tiers: getNodes(withContributions?.tiers).map(getCardTier),
    events: getNodes(account.events).map(getCardAccount),
    projects: getNodes(account.projects).map(getCardAccount),
    connectedCollectives: getNodes(account.connectedCollectives)
      .filter(member => member.account)
      .map(member => ({ id: member.legacyId, collective: getCardAccount(member.account!) })),
    orders:
      isEvent && 'orders' in account
        ? getNodes(account.orders)
            .filter(order => order.fromAccount)
            .map(getParticipantOrder)
        : undefined,
  };
};

type PageEventOrder = NonNullable<
  NonNullable<Extract<PageAccount, { orders?: unknown; timezone?: unknown }>['orders']>['nodes']
>[number];

/** Adapts an order of the participants of an event: the orders of an account the user cannot see are left out */
const getParticipantOrder = (order: NonNullable<PageEventOrder>) => {
  const { fromAccount, legacyId, ...rest } = order;
  return {
    ...rest,
    id: legacyId,
    fromCollective: {
      ...fromAccount!,
      id: fromAccount!.legacyId,
      type: getContributorType(fromAccount!.type),
      company: fromAccount && 'company' in fromAccount ? fromAccount.company : undefined,
      email: fromAccount && 'email' in fromAccount ? fromAccount.email : undefined,
    },
  };
};
