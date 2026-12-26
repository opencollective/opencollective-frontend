import { get } from 'lodash-es';

import type { Policies } from './graphql/types/v2/graphql';

type PoliciesUnion = Exclude<keyof Policies, '__typename' | 'id'>;

/**
 * Retrieves a policy from the collective or its parent.
 */
export const getPolicy = <Policy extends PoliciesUnion = PoliciesUnion>(
  collective: { policies?: unknown; parent?: unknown; parentCollective?: unknown } | null | undefined,
  policy: PoliciesUnion,
): Policies[Policy] => {
  const parent = collective && (collective.parent || collective.parentCollective);
  const policyPath = `policies.${policy}`;
  const parentPolicy = get(parent, policyPath);
  const ownPolicy = get(collective, policyPath);
  return ownPolicy || parentPolicy;
};

type With2FAPolicy = { policies?: Pick<Policies, 'REQUIRE_2FA_FOR_ADMINS'> | null };

/**
 * Returns true if the account requires 2FA for admins. Parent must be preloaded.
 */
export const require2FAForAdmins = (
  collective:
    (With2FAPolicy & { parent?: With2FAPolicy | null; parentCollective?: With2FAPolicy | null }) | null | undefined,
): boolean => {
  return Boolean(getPolicy<'REQUIRE_2FA_FOR_ADMINS'>(collective, 'REQUIRE_2FA_FOR_ADMINS'));
};
