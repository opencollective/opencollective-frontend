import React from 'react';

import { ExpenseType } from '@/lib/graphql/types/v2/graphql';

import type { ExpenseForm } from '../useExpenseForm';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function memoWithGetFormProps<P extends object, GetFormProps extends (form: ExpenseForm) => any>(
  Component: React.FunctionComponent<P>,
  getFormProps: GetFormProps,
): React.MemoExoticComponent<React.FunctionComponent<P>> & { getFormProps: GetFormProps } {
  const c = React.memo(Component) as React.MemoExoticComponent<React.FunctionComponent<P>> & {
    getFormProps: GetFormProps;
  };
  c.getFormProps = getFormProps;
  return c;
}

/**
 * A helper to check if at least one of the base expense types (INVOICE or RECEIPT) is supported
 */
export const supportsBaseExpenseTypes = (supportedExpenseTypes: ExpenseType[]) => {
  return (
    supportedExpenseTypes &&
    supportedExpenseTypes.some(type => type === ExpenseType.INVOICE || type === ExpenseType.RECEIPT)
  );
};
