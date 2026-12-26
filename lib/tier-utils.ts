import { get, isNil, min, orderBy, partition, uniq } from 'lodash-es';

import { CollectiveType } from './constants/collectives';
import INTERVALS from './constants/intervals';
import { AmountTypes, TierTypes } from './constants/tiers-types';
import { EMPTY_ARRAY } from './constants/utils';

export const TIERS_ORDER_KEY = 'collectivePage.tiersOrder';
export const TICKETS_ORDER_KEY = 'collectivePage.ticketsOrder';
export const DEFAULT_PRESETS = [500, 1000, 2000, 5000];
// ts-unused-exports:disable-next-line
export const DEFAULT_FUNDS_PRESETS = [100000, 200000, 500000, 1000000];
export const DEFAULT_MINIMUM_AMOUNT = 100;

/**
 * Generated from the following query, using rounded number to make sure we don't suggest odd amounts.
 *
 * ```sql
 * WITH uniq_currencies AS (
 *     SELECT DISTINCT "to"
 *     FROM "CurrencyExchangeRates"
 *     WHERE "from" = 'USD'
 * ) SELECT uc."to", (
 *     -- Keep only first digit from number (e.g. 4 -> 4, 89 -> 80, 1337 -> 1000)
 *     SELECT LEFT(rate::TEXT, 1)::integer * POW(10, LENGTH(CAST(ROUND(rate) AS TEXT)) - 1)
 *     FROM "CurrencyExchangeRates" e WHERE e.from = 'USD' AND e.to = uc.to ORDER BY e."createdAt" DESC LIMIT 1
 *   ) AS rate
 * FROM uniq_currencies uc
 * ORDER BY rate DESC
 * ```
 */
const CURRENCY_ADJUSTMENT_RATES: Record<string, number> = {
  STD: 20000,
  VND: 20000,
  LAK: 10000,
  IDR: 10000,
  SLL: 10000,
  UZS: 10000,
  GNF: 8000,
  PYG: 6000,
  KHR: 4000,
  MGA: 4000,
  UGX: 3000,
  COP: 3000,
  MNT: 3000,
  TZS: 2000,
  CDF: 2000,
  BIF: 2000,
  MWK: 1000,
  KRW: 1000,
  LBP: 1000,
  MMK: 1000,
  RWF: 1000,
  CLP: 800,
  XAF: 600,
  XOF: 600,
  CRC: 600,
  SOS: 500,
  KZT: 400,
  KMF: 400,
  AMD: 400,
  NGN: 400,
  AOA: 400,
  HUF: 300,
  LKR: 300,
  MRO: 300,
  GYD: 200,
  PKR: 200,
  YER: 200,
  DJF: 100,
  JPY: 100,
  RSD: 100,
  KES: 100,
  XPF: 100,
  NPR: 100,
  ALL: 100,
  HTG: 100,
  VUV: 100,
  ISK: 100,
  JMD: 100,
  LRD: 100,
  CVE: 100,
  DZD: 100,
  ARS: 100,
  BDT: 90,
  SEK: 90,
  MAD: 90,
  AFN: 80,
  KGS: 70,
  INR: 70,
  RUB: 60,
  MZN: 60,
  PHP: 50,
  GMD: 50,
  DOP: 50,
  MKD: 50,
  ETB: 50,
  UYU: 40,
  MUR: 40,
  NIO: 30,
  THB: 30,
  HNL: 20,
  TWD: 20,
  CZK: 20,
  UAH: 20,
  SRD: 20,
  LSL: 10,
  ZAR: 10,
  SZL: 10,
  MVR: 10,
  ZMW: 10,
  NAD: 10,
  EGP: 10,
  MDL: 10,
  TJS: 10,
  MXN: 10,
  SCR: 10,
  TRY: 10,
  BWP: 10,
  NOK: 9,
  MOP: 8,
  SBD: 8,
  HKD: 7,
  HRK: 7,
  GTQ: 7,
  TTD: 6,
  CNY: 6,
  BOB: 6,
  DKK: 6,
  RON: 4,
  BRL: 4,
  MYR: 4,
  PLN: 4,
  PEN: 3,
  PGK: 3,
  SAR: 3,
  BYN: 3,
  AED: 3,
  ILS: 3,
  QAR: 3,
  BBD: 2,
  TOP: 2,
  FJD: 2,
  GEL: 2,
  BZD: 2,
  XCD: 2,
  WST: 2,
};

/** The tier fields read by the helpers below */
type TierFields = {
  id?: number | string;
  legacyId?: number;
  type?: string | null;
  interval?: string | null;
  amountType?: string | null;
  // Amounts are objects in GQLV2 and numbers (in cents) in GQLV1
  amount?: number | { valueInCents?: number | null } | null;
  minimumAmount?: number | { valueInCents?: number | null } | null;
  presets?: (number | null)[] | null;
  endsAt?: string | Date | null;
};

type AmountV2 = { valueInCents?: number | null } | null | undefined;

/**
 * Get the min authorized amount for order, in cents.
 * ⚠️ Only work with data from GQLV2.
 */
export const getTierMinAmount = (
  tier: TierFields | null | undefined,
  currency: string | undefined = undefined,
): number => {
  // An unknown (or missing) currency has no adjustment rate
  const rate = CURRENCY_ADJUSTMENT_RATES[currency as string] || 1;
  if (!tier) {
    // When making a donation, min amount is $1
    return DEFAULT_MINIMUM_AMOUNT * rate;
  } else if (tier.amountType === AmountTypes.FIXED) {
    return (tier.amount as AmountV2)?.valueInCents || 0;
  } else if ((tier.minimumAmount as AmountV2)!.valueInCents !== null) {
    // GQLV2 tiers are always queried with `minimumAmount.valueInCents`
    return (tier.minimumAmount as AmountV2)!.valueInCents!;
  } else if (tier.presets?.length && min(tier.presets) === 0) {
    return 0;
  } else {
    return DEFAULT_MINIMUM_AMOUNT * rate;
  }
};

const adaptPresetsForCurrency = (presets: number[], currency: string | undefined): number[] => {
  const rate = CURRENCY_ADJUSTMENT_RATES[currency as string];
  return !rate ? presets : presets.map(amount => Math.round(amount * rate));
};

/**
 * Get the presets for a given tier, or the default presets
 * ⚠️ Only work with data from GQLV2.
 */
export const getTierPresets = (
  tier: TierFields | null | undefined = undefined,
  collectiveType: string | null | undefined = undefined,
  currency: string | undefined = undefined,
): number[] => {
  if (tier?.presets && tier.presets.length > 0) {
    return tier.presets as number[]; // The generated type allows `null` items, which the API does not return
  } else if (collectiveType === CollectiveType.FUND) {
    return adaptPresetsForCurrency(DEFAULT_FUNDS_PRESETS, currency);
  } else if (!tier) {
    return adaptPresetsForCurrency(DEFAULT_PRESETS, currency);
  }

  const minAmount = getTierMinAmount(tier, currency);
  if (minAmount === 0) {
    return [0, 500, 1500, 5000];
  } else if (minAmount < 1000) {
    return [minAmount, 1000, 2500, 5000];
  } else {
    const roundAmount = (amount: number) => {
      const amountSize = amount.toString().length;
      const roundingFactor = Math.pow(10, amountSize - 1);
      return Math.round(Math.round(amount / roundingFactor) * roundingFactor);
    };
    return uniq([minAmount, roundAmount(minAmount * 2), roundAmount(minAmount * 3), roundAmount(minAmount * 5)]);
  }
};

/**
 * Returns the default selected amount from a tier.
 * ⚠️ Only work with data from GQLV2.
 */
export const getDefaultTierAmount = (
  tier: TierFields | null | undefined,
  collective: { type?: string | null },
  currency: string | undefined = undefined,
): number => {
  if (tier && !isNil((tier.amount as AmountV2)?.valueInCents)) {
    return (tier.amount as AmountV2)!.valueInCents!;
  } else if (getTierMinAmount(tier, currency) === 0) {
    // Free tiers are free per default, even when user can make a donation
    return 0;
  } else {
    const presets = getTierPresets(tier, collective.type, currency);
    return presets[Math.floor(presets.length / 2)];
  }
};

/** Returns true if the price and interval of the current contribution cannot be changed */
export const isFixedContribution = (tier: TierFields | null | undefined): boolean => {
  const forceInterval = Boolean(tier);
  const forceAmount = tier && tier.amountType === AmountTypes.FIXED;
  const isFlexible = tier && tier.amountType === AmountTypes.FLEXIBLE;
  // `forceAmount` is only evaluated when `tier` is set, so it is a boolean
  return !isFlexible && forceInterval && (forceAmount as boolean);
};

export const isTierExpired = (tier: TierFields | null | undefined): boolean => {
  // Without `endsAt` this returns a falsy non-boolean, callers only test the truthiness
  return (tier?.endsAt && new Date(tier.endsAt) < new Date()) as boolean;
};

const isLegacyTier = (tier: TierFields): boolean => Number.isInteger(tier?.id);

const sortTiers = <T extends TierFields>(
  baseTiers: T[],
  orderKeys: (string | number | undefined)[],
  hasCustomContribution: boolean,
): Array<T | 'custom'> => {
  const tiers: Array<T | 'custom'> = baseTiers.filter(tier => tier.type !== TierTypes.TICKET);
  if (hasCustomContribution) {
    tiers.push('custom');
  }

  const getTierKey = (tier: T | 'custom') =>
    tier === 'custom' ? 'custom' : isLegacyTier(tier) ? tier.id : tier.legacyId;
  const [sortedTiers, unsortedTiers] = partition(tiers, tier => orderKeys.includes(getTierKey(tier)));
  return [
    ...orderBy(sortedTiers, tier => orderKeys.findIndex(key => key === getTierKey(tier))),
    ...orderBy(unsortedTiers, tier => getTierKey(tier)), // Will sort by numerical ID, with custom contributions at the end
  ];
};

/**
 * Sort tickets by order keys, and then by endsAt descending.
 */
// The tickets come from different queries and callers use the result as their own type
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const sortTickets = (tickets: any[], orderKeys: (string | number)[]): any[] => {
  const [sortedTickets, unsortedTickets] = partition(tickets, ticket => orderKeys.includes(ticket.id));
  return [
    ...orderBy(sortedTickets, ticket => orderKeys.findIndex(key => key === ticket.id)),
    ...orderBy(unsortedTickets, ['endsAt', 'legacyId', 'id'], ['desc', 'desc', 'desc']),
  ];
};

export const getCollectiveTicketsOrder = (collective: { settings?: unknown }): string[] => {
  return get(collective.settings, TICKETS_ORDER_KEY, EMPTY_ARRAY as readonly string[]) as string[];
};

export const sortTiersForCollective = <T extends TierFields>(
  collective: { settings?: unknown },
  baseTiers: T[],
): Array<T | 'custom'> => {
  const orderKeys = get(collective.settings, TIERS_ORDER_KEY, EMPTY_ARRAY as readonly string[]) as string[];
  const hasCustomContribution = !get(collective, 'settings.disableCustomContributions', false);
  return sortTiers(baseTiers, orderKeys, hasCustomContribution);
};

export const getDefaultInterval = (tier: TierFields | null | undefined): string => {
  if (!tier?.interval) {
    return INTERVALS.oneTime;
  } else if (tier.interval === INTERVALS.flexible) {
    return INTERVALS.month;
  } else {
    return tier.interval;
  }
};
