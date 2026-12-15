import React from 'react';
import { isEmpty, omit } from 'lodash-es';
import { defineMessage } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentProps, FilterConfig } from '../../../lib/filters/filter-types';
import { isMulti, isNullable } from '../../../lib/filters/schemas';
import { ExpenseType } from '../../../lib/graphql/types/v2/graphql';
import { i18nExpenseType } from '../../../lib/i18n/expense';
import { sortSelectOptions } from '../../../lib/utils';

import ComboSelectFilter from './ComboSelectFilter';

const expenseTypeFilterSchema = isNullable(isMulti(z.nativeEnum(ExpenseType)));

type ExpenseTypeFilterValue = z.infer<typeof expenseTypeFilterSchema>;

export type ExpenseTypeFilterMeta = {
  omitExpenseTypes?: ExpenseType[];
};

function ExpenseTypeFilter({
  meta,
  valueRenderer,
  intl,
  ...props
}: FilterComponentProps<ExpenseTypeFilterValue, ExpenseTypeFilterMeta>) {
  return (
    <ComboSelectFilter
      isMulti
      options={Object.values(omit(ExpenseType, [ExpenseType.FUNDING_REQUEST, ...(meta?.omitExpenseTypes ?? [])]))
        // The filter config always sets `valueRenderer`
        .map(value => ({ label: valueRenderer!({ value, intl }), value }))
        .sort(sortSelectOptions)}
      {...props}
    />
  );
}

export const expenseTypeFilter: FilterConfig<ExpenseTypeFilterValue> & {
  toVariables: (
    value: ExpenseTypeFilterValue | undefined, // `values.type` is optional in the filters that embed this one
    key: string,
    meta?: ExpenseTypeFilterMeta,
  ) => Record<string, unknown> | undefined;
} = {
  schema: expenseTypeFilterSchema,
  filter: {
    labelMsg: defineMessage({ id: 'expense.type', defaultMessage: 'Type' }),
    Component: ExpenseTypeFilter,
    // Value renderers always receive `intl`, and are only called for a set filter
    valueRenderer: ({ value, intl }) => i18nExpenseType(intl!, value!),
  },
  toVariables: (value, key, meta) => {
    // Note: Using the `types` GraphQL query variable to allow multi-selection
    return isEmpty(value)
      ? meta?.omitExpenseTypes
        ? { types: Object.values(ExpenseType).filter(v => !meta.omitExpenseTypes.includes(v)) }
        : undefined
      : { types: value };
  },
};
