import type { ApolloCache } from '@apollo/client';
import { get, mapValues, orderBy, partition, trim, truncate } from 'lodash-es';
import slugify from 'slugify';

import { Sections } from '../components/collective-page/_constants';

import {
  CollectiveCategory,
  CollectiveTagsCategories,
  CollectiveType,
  OPENSOURCE_COLLECTIVE_ID,
} from './constants/collectives';
import { ProvidersWithRecurringPaymentSupport } from './constants/payment-methods';
import MEMBER_ROLE from './constants/roles';
import { FEATURES, getFeatureStatus } from './allowed-features';
import { isSectionForAdminsOnly } from './collective-sections';
import type LoggedInUser from './LoggedInUser';
import { getCollectivePageRoute } from './url-helpers';

/**
 * For a given host and/or a list of tags, returns the main tag for the category of the
 * collective. If none matches, defaults to `CollectiveCategory.COLLECTIVE`
 */
export const getCollectiveMainTag = (
  hostCollectiveId: number | null = null,
  tags: string[] | null = [],
  type?: string | null,
  settings: { fund?: unknown } | null = null,
) => {
  // All collectives from "Open Source Collective 501c3" are set to "Open source" category
  if (hostCollectiveId === OPENSOURCE_COLLECTIVE_ID) {
    return CollectiveCategory.OPEN_SOURCE;
  }

  // Try to guess the main category from tags
  if (tags) {
    const tagWithCategory = tags.find(tag => CollectiveTagsCategories[tag]);
    if (tagWithCategory) {
      const category = CollectiveTagsCategories[tagWithCategory];
      // `CollectiveTagsCategories` is the inverted `CollectiveCategory`, so its values are the latter's keys
      return CollectiveCategory[category as keyof typeof CollectiveCategory];
    }
  }

  // Try to get from the type
  if (type === CollectiveType.EVENT) {
    return CollectiveCategory.EVENT;
  } else if (type === CollectiveType.ORGANIZATION) {
    return CollectiveCategory.ORGANIZATION;
  } else if (type === CollectiveType.USER) {
    return CollectiveCategory.USER;
  } else if (type === CollectiveType.PROJECT) {
    return CollectiveCategory.PROJECT;
  } else if (type === CollectiveType.FUND) {
    return CollectiveCategory.FUND;
  }

  // Funds MVP, to refactor
  if (settings && settings.fund) {
    return CollectiveCategory.FUND;
  }

  // Default to 'Collective'
  return CollectiveCategory.COLLECTIVE;
};

/**
 * Whether the submit expense / request grant calls to action should be offered to `user`.
 *
 * Logged-out visitors are always let through: we can't know yet whether they are members,
 * so the submission pages ask them to sign in first and run this check again once they are.
 * The API enforces `disablePublicExpenseSubmission` on submission regardless.
 */
export const expenseSubmissionAllowed = (
  collective:
    { slug?: string | null; type?: string | null; settings?: Record<string, unknown> | null } | null | undefined,
  user:
    | (Pick<LoggedInUser, 'isRoot' | 'isAdminOfCollectiveOrHost'> & {
        memberOf?: Array<{ collective: { slug?: string } }>;
      })
    | null
    | undefined,
): boolean => {
  if (!collective?.settings?.disablePublicExpenseSubmission) {
    return true;
  }
  if (!user) {
    return true;
  }
  // The account queried by the calling pages has the fields that the permission check reads
  if (user.isRoot || user.isAdminOfCollectiveOrHost(collective as Parameters<LoggedInUser['isAdminOfCollective']>[0])) {
    return true;
  }
  return Boolean(user.memberOf?.some(member => member.collective.slug === collective.slug));
};

export const getCollectiveTypeForUrl = (
  collective: { type?: string | null } | null | undefined,
): string | undefined => {
  if (!collective) {
    return;
  }

  if (collective.type === 'EVENT') {
    return 'events';
  }
  if (collective.type === 'PROJECT') {
    return 'projects';
  }
};

export const hostIsTaxDeductibleInTheUs = (host: { settings?: unknown } | null | undefined): boolean => {
  const isTaxDeductible: unknown = get(host, 'settings.taxDeductibleDonations');
  return isTaxDeductible as boolean; // A boolean setting, only used as a condition when missing
};

/**
 * Slug fields show `opencollective.com/` as a prefix, so users sometimes type it again or paste a full profile URL.
 * Removes that prefix to keep only the slug.
 */
export const stripPlatformUrlFromSlug = (value: string): string => {
  if (typeof value !== 'string') {
    return value;
  }

  return value.replace(/^\s*(https?:\/\/)?(www\.)?opencollective\.com\//i, '');
};

export const suggestSlug = (value: string): string => {
  const slugOptions = {
    replacement: '-',
    lower: true,
    strict: true,
  };

  const truncateSlugToAllowedLimit = truncate(slugify(value, slugOptions), {
    omission: '',
    length: 30,
  });

  return trim(truncateSlugToAllowedLimit, '-');
};

export const getTopContributors = <
  T extends { isBacker?: boolean | null; totalAmountDonated?: number | null; type?: string | null },
>(
  contributors: T[],
) => {
  const topOrgs: T[] = [];
  const topIndividuals: T[] = [];

  for (const contributor of contributors) {
    // We only care about financial contributors that donated $$$
    if (!contributor.isBacker || !contributor.totalAmountDonated) {
      continue;
    }

    // Put contributors in the array corresponding to their types
    if (contributor.type === CollectiveType.USER) {
      topIndividuals.push(contributor);
    } else if (
      (
        [CollectiveType.ORGANIZATION, CollectiveType.COLLECTIVE, CollectiveType.FUND, CollectiveType.VENDOR] as Array<
          string | null | undefined
        >
      ).includes(contributor.type)
    ) {
      topOrgs.push(contributor);
    }

    if (topIndividuals.length >= 10 && topOrgs.length >= 10) {
      break;
    }
  }

  // If one of the two categories is not filled, complete with more contributors from the other
  const nbColsPerCategory = 2;
  const nbFreeColsFromOrgs = nbColsPerCategory - Math.ceil(topOrgs.length / 5);
  const nbFreeColsFromIndividuals = nbColsPerCategory - Math.ceil(topOrgs.length / 5);
  let takeNbOrgs = 10;
  let takeNbIndividuals = 10;

  if (nbFreeColsFromOrgs > 0) {
    takeNbIndividuals += nbFreeColsFromOrgs * 5;
  } else if (nbFreeColsFromIndividuals > 0) {
    takeNbOrgs += nbFreeColsFromIndividuals * 5;
  }

  return [topOrgs.slice(0, takeNbOrgs), topIndividuals.slice(0, takeNbIndividuals)];
};

export const isEmptyCollectiveLocation = (
  account:
    | {
        location?: {
          name?: string | null;
          address?: unknown;
          country?: string | null;
          lat?: number | null;
          long?: number | null;
        } | null;
      }
    | null
    | undefined,
): boolean => {
  if (!account?.location) {
    return true;
  } else {
    const { name, address, country, lat, long } = account.location;
    return !(address || country || (lat && long)) && name !== 'Online';
  }
};

export const getContributeRoute = (
  collective: Parameters<typeof getCollectivePageRoute>[0] & {
    settings?: unknown;
    tiers?: Array<{ slug?: string | null; id?: number | string }> | null;
  },
): string | null => {
  let pathname = `${getCollectivePageRoute(collective)}/donate`;
  if (get(collective, 'settings.disableCustomContributions', false)) {
    // `disableCustomContributions` was just read from `collective`, so it is set
    if (collective!.tiers && collective!.tiers.length > 0) {
      const tier = collective!.tiers[0];
      pathname = `${getCollectivePageRoute(collective)}/contribute/${tier.slug}-${tier.id}/checkout`;
    } else {
      return null;
    }
  }
  return pathname;
};

/** Checks if recurring contributions are allowed for the user for a given collective **/
export const canContributeRecurring = (
  collective: {
    legacyId?: number;
    host?: { legacyId?: number; supportedPaymentMethods?: (string | null)[] | null } | null;
  },
  user:
    | {
        memberOf: Array<{
          role: string;
          collective?: { id?: number; host?: { id?: number } | null } | null;
        }>;
      }
    | null
    | undefined,
): boolean => {
  // If the host has a payment method that supports recurring payments (PayPal, Credit Card, etc.)
  const paymentProviderSupportRecurring = (pm: string | null) =>
    ProvidersWithRecurringPaymentSupport.includes(pm as string); // A `null` is never in the list
  // Only called for accounts that can receive contributions, which have a host with its payment methods loaded
  if (collective.host!.supportedPaymentMethods!.some(paymentProviderSupportRecurring)) {
    return true;
  }

  // Otherwise the only other option to contribute recurring is if the user is an admin of another collective under the same host
  const hostId = collective.host!.legacyId;
  const collectiveId = collective.legacyId;
  return Boolean(
    user?.memberOf.some(
      member =>
        member.collective?.host?.id === hostId && // Must be under the same host
        member.collective!.id !== collectiveId && // Must not be the same collective
        member.role === MEMBER_ROLE.ADMIN,
    ),
  );
};

/*
 * Displays the name string as "Legal name (Display name)" if legal name exists.
 * Example: Sudharaka (Suds)
 */
export const formatAccountName = (displayName: string, legalName: string | null | undefined): string => {
  if (!legalName) {
    return displayName;
  } else if (legalName === displayName || legalName.includes(displayName)) {
    return legalName;
  } else {
    return `${legalName} (${displayName})`;
  }
};

/**
 * Splits a name in 3 parts: firstName, middle name and lastName.
 * @warning By nature, this function cannot be 100% accurate and shouldn't be used for automated processes.
 */
export const splitName = (
  name: string | null | undefined,
): { firstName?: string; middleName: string; lastName?: string } => {
  const parts = (name ?? '').trim().split(/\s+/);
  const firstName = parts.shift();
  const lastName = parts.pop();
  const middleName = parts.join(' ');
  return { firstName, middleName, lastName };
};

export const mergeName = ({
  firstName = undefined,
  middleName = undefined,
  lastName = undefined,
}: {
  firstName?: string;
  middleName?: string;
  lastName?: string;
}): string => {
  return [firstName, middleName, lastName].filter(Boolean).join(' ');
};

/* Returns true if the account has Money Management activated */
export const hasAccountMoneyManagement = (
  account: { slug?: unknown; hasMoneyManagement?: boolean | null; isHost?: boolean | null } | null | undefined,
): boolean | undefined => {
  if (typeof account?.hasMoneyManagement === 'boolean') {
    return account.hasMoneyManagement;
  } else if (typeof account?.isHost === 'boolean') {
    return account.isHost;
  }
};

/**
 * Returns true if the account type can apply to a fiscal host (mirrors the `applyToHost` mutation check in the API).
 * Works with GQLV1 (Collectives) & GQLV2 (Accounts).
 */
export const canApplyToFiscalHost = (account: { type?: string | null } | null | undefined): boolean =>
  ([CollectiveType.COLLECTIVE, CollectiveType.FUND] as Array<string | null | undefined>).includes(account?.type);

/* Returns true if the account is an individual. Works with GQLV1 (Collectives) & GQLV2 (Accounts) */
export const isIndividualAccount = (account: { type?: string | null }): boolean =>
  (['USER', 'INDIVIDUAL'] as Array<string | null | undefined>).includes(account.type);

/* Returns true if the account is an organization.*/
export const isOrganizationAccount = (account: { type?: string | null }): boolean =>
  (['ORGANIZATION'] as Array<string | null | undefined>).includes(account.type);

export const loggedInUserCanAccessFinancialData = (
  user: LoggedInUser | null | undefined,
  collective: Parameters<LoggedInUser['isAdminOfCollectiveOrHost']>[0] & Parameters<typeof isSectionForAdminsOnly>[0],
): boolean | undefined => {
  if (!isSectionForAdminsOnly(collective, Sections.BUDGET)) {
    return true;
  } else if (!user) {
    return false;
  } else {
    return user.isRoot || user.isAdminOfCollectiveOrHost(collective);
  }
};

/** A small helper to get the integer legacy ID for a collective/account. Works with GQLV1 and GQLV2. */
export const getLegacyIdForCollective = (
  collective?: { id?: number | string | null; legacyId?: number | null } | null,
): number | null | undefined => {
  if (!collective) {
    return null;
  } else if (typeof collective.id === 'number') {
    return collective.id;
  } else if (typeof collective.legacyId === 'number') {
    return collective.legacyId;
  }
};

/**
 * A small helper that builds an AccountReferenceInput object from an account, regardless
 * if it's a GraphQLV1 or GraphQLV2 object.
 */
type AccountIdentifiers = { id?: number | string | null; legacyId?: number | null; slug?: string | null };

export const getAccountReferenceInput = (account: AccountIdentifiers | null | undefined) => {
  if (!account) {
    return null;
  } else if (typeof account.id === 'string') {
    return { id: account.id };
  } else if (account.legacyId || typeof account.id === 'number') {
    return { legacyId: account.legacyId || account.id };
  } else if (account.slug) {
    return { slug: account.slug };
  }
};

/**
 * A helper to check if two accounts are the same. Works with GQLV1 and GQLV2.
 */
export const isSameAccount = (
  account1: AccountIdentifiers | null | undefined = undefined,
  account2: AccountIdentifiers | null | undefined = undefined,
): boolean => {
  if (!account1 || !account2) {
    return false;
  }

  // Check on new IDs
  if (typeof account1.id === 'string' && typeof account2.id === 'string') {
    return account1.id === account2.id;
  }

  // Check on legacy ID
  const legacyId1 = getLegacyIdForCollective(account1);
  const legacyId2 = getLegacyIdForCollective(account2);
  if (legacyId1 && legacyId2) {
    return legacyId1 === legacyId2;
  }

  // Fallback on slug
  return account1.slug === account2.slug;
};

/** Whether the expense account is the host org or a direct child (project/event). */
export const isHostExpenseAccount = (
  host: AccountIdentifiers | null | undefined,
  account:
    | (AccountIdentifiers & { parent?: AccountIdentifiers | null; parentCollective?: AccountIdentifiers | null })
    | null
    | undefined,
): boolean => {
  return isSameAccount(host, account) || isSameAccount(host, account?.parent || account?.parentCollective);
};

/**
 * Checks whether the account should be indexed on search engines.
 * Relies on the `account.features` field as populated by `NavbarFieldsFragment`.
 */
export const shouldIndexAccountOnSearchEngines = (
  account:
    | {
        type?: string | null;
        isHost?: boolean | null;
        isActive?: boolean | null;
        features?: Record<string, string | null | undefined> | null;
      }
    | null
    | undefined,
): boolean => {
  if (!account) {
    // Account not loaded yet (e.g. when SSR failed to fetch it) or not found
    return false;
  } else if (isIndividualAccount(account) && !account.isHost) {
    // Never index user profiles
    return false;
  } else if ((['COLLECTIVE', 'FUND', 'EVENT', 'PROJECT'] as Array<string | null | undefined>).includes(account.type)) {
    // Only index active collectives
    return account.isActive as boolean; // Falsy when not loaded
  } else if (account.type === 'ORGANIZATION' || account.isHost) {
    // Only index organizations and hosts with some financial activity
    return getFeatureStatus(account, FEATURES.TRANSACTIONS) === 'ACTIVE';
  }

  return false;
};

/**
 * Returns the base metadata to pass to `Page` with things like title, description or image
 * properly set with the collective's info.
 */
type CollectiveMetadataImages = {
  slug?: string | null;
  backgroundImageUrl?: string | null;
  backgroundImage?: string | null;
  imageUrl?: string | null;
  image?: string | null;
  twitterHandle?: string | null;
};

export const getCollectivePageMetadata = (
  collective:
    | (Parameters<typeof shouldIndexAccountOnSearchEngines>[0] &
        CollectiveMetadataImages & {
          name?: string | null;
          description?: string | null;
          parentCollective?: CollectiveMetadataImages | null;
          parent?: CollectiveMetadataImages | null;
        })
    | null
    | undefined = undefined,
) => {
  const defaultImage = '/static/images/defaultBackgroundImage.png';
  if (collective) {
    const parent = collective.parentCollective || collective.parent;
    return {
      title: collective.name,
      description: collective.description,
      twitterHandle: collective.twitterHandle || get(collective.parentCollective, 'twitterHandle'),
      noRobots: !shouldIndexAccountOnSearchEngines(collective) || hasSomePrivateQueryParams(),
      image:
        collective.backgroundImageUrl ||
        collective.backgroundImage || // From GraphQL v1
        collective.imageUrl ||
        collective.image || // From GraphQL v1
        get(parent, 'backgroundImageUrl') ||
        get(parent, 'backgroundImage') || // From GraphQL v1
        get(parent, 'imageUrl') ||
        get(parent, 'image') || // From GraphQL v1
        defaultImage,
    };
  } else {
    return {
      title: 'Collective',
      image: defaultImage,
      loading: true,
    };
  }
};

const hasSomePrivateQueryParams = (): boolean => {
  if (typeof window === 'undefined') {
    return undefined!; // Falsy on the server
  }

  const privateQueryParams = ['legalName', 'email', 'draftKey'];
  const searchParams = new URLSearchParams(window.location.search);
  return privateQueryParams.some(field => searchParams.has(field));
};

export const isHeavyAccount = (accountSlug: string): boolean => {
  return ['opencollective', 'opensource', 'foundation', 'europe', 'ofico', 'ofitech'].includes(accountSlug);
};

/**
 * Returns true if the account is not meant to have a public profile.
 *
 * Prefers the `hasPublicProfile` field (resolved server-side from the `PUBLIC_PROFILE` feature
 * status, which already accounts for `isPrivate`, `isSuspended` and account type) when it was
 * fetched. Falls back to a type based behavior when `hasPublicProfile` is unavailable or not a
 * boolean: vendors default to hidden (no public profile) unless `PUBLIC_PROFILE` is active, while
 * other accounts default to visible unless explicitly private/suspended/disabled/unsupported.
 */
export const isHiddenAccount = (
  account:
    | {
        type?: string | null;
        hasPublicProfile?: boolean | null;
        features?: Record<string, string | null | undefined> | null;
        isPrivate?: boolean | null;
        isSuspended?: boolean | null;
      }
    | null
    | undefined,
): boolean => {
  if (!account) {
    return true;
  } else if (typeof account.hasPublicProfile === 'boolean') {
    return !account.hasPublicProfile;
  }

  // If `hasPublicProfile` was fetched fall-back to VENDOR default behavior.
  if (account.type === CollectiveType.VENDOR) {
    return account.features?.[FEATURES.PUBLIC_PROFILE] !== 'ACTIVE';
  }

  return (
    account.features?.[FEATURES.PUBLIC_PROFILE] === 'UNSUPPORTED' ||
    account.features?.[FEATURES.PUBLIC_PROFILE] === 'DISABLED' ||
    // Falsy when these fields aren't loaded
    (account.isPrivate as boolean) ||
    (account.isSuspended as boolean)
  );
};

// The items come from different queries: they are only read through `id`, and callers use the result as their own type
/* eslint-disable @typescript-eslint/no-explicit-any */
export const sortProjects = (projects: any[], orderKeys: (string | number)[]): any[] => {
  const [sortedProjects, unsortedProjects] = partition(projects, project => orderKeys.includes(project.id));
  return [
    ...orderBy(sortedProjects, project => orderKeys.findIndex(key => key === project.id)),
    ...orderBy(unsortedProjects, ['deactivatedAt', 'createdAt', 'id'], ['desc', 'desc', 'desc']),
  ];
};

export const sortConnectedCollectives = (connectedCollectives: any[], orderKeys: (string | number)[]): any[] => {
  const [sortedConnectedCollectives, unsortedConnectedCollectives] = partition(connectedCollectives, collective =>
    orderKeys.includes(collective.id),
  );
  return [
    ...orderBy(sortedConnectedCollectives, collective => orderKeys.findIndex(key => key === collective.id)),
    ...orderBy(unsortedConnectedCollectives, ['deactivatedAt', 'name', 'id'], ['desc', 'asc', 'asc']),
  ];
};
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Update the collective in the GraphQLV1 cache.
 * @param {ApolloCache} store - The cache to update.
 * @param {number} collectiveId - The ID of the collective to update.
 * @param {Record<string, unknown>} newValues - The new values to update.
 */
export const updateCollectiveInGraphQLV1Cache = async (
  store: Pick<ApolloCache<unknown>, 'modify' | 'identify'>,
  collectiveId: number,
  newValues: Record<string, unknown>,
  optimistic = true,
) => {
  store.modify({
    broadcast: true,
    optimistic: optimistic,
    id: store.identify({ __typename: 'Collective', id: collectiveId }),
    fields: mapValues(newValues, value => () => value), // Apollo expects a getter
  });
};

/**
 *
 * @param {{ settings?: { useAlternativeHostFeeNaming?: boolean } }} account
 * @returns {boolean}
 */
export const checkUseAlternativeHostFeeNaming = (
  account: { settings?: Record<string, unknown> | null } | null | undefined,
): boolean => {
  return Boolean(account?.settings?.useAlternativeHostFeeNaming);
};
