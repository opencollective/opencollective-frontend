import type { HostContributionCategoryRulesQuery } from '@/lib/graphql/types/v2/graphql';

import type { Op } from '../rules';

export type PredicateInputProps = {
  value: string | number | string[] | null | undefined;
  onChange: (value: string | number | string[] | null | undefined) => void;
  operator: Op;
  host: HostContributionCategoryRulesQuery['host'];
  className?: string;
  error?: string;
};
