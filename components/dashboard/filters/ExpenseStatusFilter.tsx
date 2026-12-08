import React from 'react';
import { isEmpty, omit, uniq } from 'lodash-es';
import { defineMessage } from 'react-intl';
import { z } from 'zod';

import { ExpenseMetaStatuses } from '../../../lib/expense';
import type { FilterComponentProps, FilterConfig } from '../../../lib/filters/filter-types';
import { isMulti } from '../../../lib/filters/schemas';
import { ExpenseStatusFilter as ExpenseStatusFilterEnum } from '../../../lib/graphql/types/v2/graphql';
import { i18nExpenseStatus } from '../../../lib/i18n/expense';
import { sortSelectOptions } from '../../../lib/utils';

import ComboSelectFilter from './ComboSelectFilter';

const expenseStatusFilterSchema = isMulti(z.nativeEnum(ExpenseStatusFilterEnum)).optional();

type ExpenseStatusFilterValue = z.infer<typeof expenseStatusFilterSchema>;

/**
 * The API can't combine `READY_TO_PAY` with other statuses. When the user picks `READY_TO_PAY`, the other statuses
 * are cleared, and picking another status clears `READY_TO_PAY`.
 */
export const getExclusiveExpenseStatusSelection = (
  previous: ExpenseStatusFilterValue,
  next: ExpenseStatusFilterValue,
): ExpenseStatusFilterValue => {
  if (!next || next.length <= 1 || !next.includes(ExpenseStatusFilterEnum.READY_TO_PAY)) {
    return next;
  }

  const added = next.filter(status => !previous?.includes(status));
  if (added.includes(ExpenseStatusFilterEnum.READY_TO_PAY)) {
    return [ExpenseStatusFilterEnum.READY_TO_PAY];
  }

  return next.filter(status => status !== ExpenseStatusFilterEnum.READY_TO_PAY);
};

export type ExpenseStatusFilterMeta = {
  hideExpensesMetaStatuses?: boolean;
};

function ExpenseStatusFilter({
  meta,
  valueRenderer,
  intl,
  value,
  onChange,
  ...props
}: FilterComponentProps<ExpenseStatusFilterValue, ExpenseStatusFilterMeta>) {
  return (
    <ComboSelectFilter
      isMulti
      options={Object.values(omit(ExpenseStatusFilterEnum, ExpenseStatusFilterEnum.UNVERIFIED))
        .filter(value => !meta?.hideExpensesMetaStatuses || !(ExpenseMetaStatuses as readonly string[]).includes(value))
        // The filter config always sets `valueRenderer`
        .map(value => ({ label: valueRenderer!({ intl, value }), value }))
        .sort(sortSelectOptions)}
      value={value}
      onChange={newValue => onChange(getExclusiveExpenseStatusSelection(value, newValue))}
      {...props}
    />
  );
}

export const expenseStatusFilter: FilterConfig<ExpenseStatusFilterValue> & {
  toVariables: (value: ExpenseStatusFilterValue) => Record<string, unknown> | undefined;
} = {
  schema: expenseStatusFilterSchema,
  filter: {
    static: true,
    labelMsg: defineMessage({ id: 'expense.status', defaultMessage: 'Status' }),
    Component: ExpenseStatusFilter,
    // Value renderers always receive `intl`, and only set values
    valueRenderer: ({ intl, value }) => i18nExpenseStatus(intl!, value!),
  },
  toVariables: rawValue => {
    // Values coming from older URLs may still combine READY_TO_PAY with other statuses
    const value = getExclusiveExpenseStatusSelection([], rawValue);
    return isEmpty(value)
      ? undefined
      : value!.includes(ExpenseStatusFilterEnum.PENDING)
        ? {
            status: uniq([...value!, ExpenseStatusFilterEnum.UNVERIFIED]), // include "Unverified" as "PENDING"
          }
        : { status: value };
  },
};
