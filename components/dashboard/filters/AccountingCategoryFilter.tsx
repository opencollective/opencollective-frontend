import React from 'react';
import { useQuery } from '@apollo/client';
import { defineMessage } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentProps, FilterConfig } from '../../../lib/filters/filter-types';
import { isMulti } from '../../../lib/filters/schemas';
import { gql } from '../../../lib/graphql/helpers';
import type {
  AccountingCategoriesQuery,
  AccountingCategoriesQueryVariables,
  AccountingCategoryKind,
} from '@/lib/graphql/types/v2/graphql';

import { accountingCategorySelectFieldsFragment, getCategoryLabel } from '../../AccountingCategorySelect';

import ComboSelectFilter from './ComboSelectFilter';

const accountingCategoriesQuery = gql`
  query AccountingCategories($hostSlug: String, $kind: [AccountingCategoryKind!]) {
    host(slug: $hostSlug) {
      id
      accountingCategories(kind: $kind) {
        nodes {
          ...AccountingCategorySelectFields
        }
      }
    }
  }
  ${accountingCategorySelectFieldsFragment}
`;

const schema = isMulti(z.string()).optional();

export const UNCATEGORIZED_VALUE = '__uncategorized__';

export const accountingCategoryFilter: FilterConfig<z.infer<typeof schema>> = {
  schema,
  filter: {
    labelMsg: defineMessage({ defaultMessage: 'Accounting Category', id: 'ckcrQ7' }),
    Component: AccountingCategoryFilter,
    hide: ({ meta }) => !meta?.hostSlug,
    valueRenderer({ value, intl }) {
      if (value === UNCATEGORIZED_VALUE) {
        // Value renderers always receive `intl`
        return intl!.formatMessage({ defaultMessage: 'Uncategorized', id: 'iO050q' });
      }

      return value;
    },
  },
};

function AccountingCategoryFilter({
  meta,
  intl,
  ...props
}: FilterComponentProps<
  z.infer<typeof schema>,
  { hostSlug?: string; includeUncategorized?: boolean; accountingCategoryKinds?: readonly AccountingCategoryKind[] }
>) {
  // The filter is hidden without `meta.hostSlug`
  const { hostSlug, includeUncategorized, accountingCategoryKinds } = meta!;
  const { data, loading } = useQuery<AccountingCategoriesQuery, AccountingCategoriesQueryVariables>(
    accountingCategoriesQuery,
    {
      // The variable type is mutable, Apollo only reads it
      variables: { hostSlug, kind: accountingCategoryKinds as AccountingCategoryKind[] | undefined },

      skip: !hostSlug,
    },
  );

  const options = React.useMemo(() => {
    // An unknown host is a query error, which leaves `data` undefined
    const categories = data?.host!.accountingCategories.nodes.map(
      (category): NonNullable<React.ComponentProps<typeof ComboSelectFilter>['options']>[number] => ({
        label: getCategoryLabel(intl, category, true),
        value: category.code,
        keywords: [category.name, category.friendlyName].filter(Boolean),
      }),
    );

    if (includeUncategorized) {
      categories?.unshift({
        label: intl.formatMessage({ defaultMessage: 'Uncategorized', id: 'iO050q' }),
        value: UNCATEGORIZED_VALUE,
      });
    }

    return categories;
  }, [data, intl, includeUncategorized]);

  return <ComboSelectFilter isMulti options={options} loading={loading} {...props} />;
}
