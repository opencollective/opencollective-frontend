import { omit } from 'lodash-es';
import { v4 as uuid } from 'uuid';

import type { CurrencyExchangeRateSourceType } from '../../../lib/graphql/types/v2/graphql';
import type { Currency } from '../../../lib/graphql/types/v2/graphql';
import { ExpenseType } from '../../../lib/graphql/types/v2/graphql';

import type { ExpenseItemFormValues } from '../types/FormValues';

/** Item attributes, either as stored in the database (drafts) or as form values */
type ExpenseItemAttrs = {
  amountV2?: ExpenseItemFormValues['amountV2'];
  amount?: number;
  currency?: string;
  expenseCurrencyFxRate?: number;
  expenseCurrencyFxRateSource?: CurrencyExchangeRateSourceType;
  incurredAt?: Date | string | null;
} & Partial<Omit<ExpenseItemFormValues, 'amountV2' | 'incurredAt'>>;

/** The attributes used to compute an item amount */
type ExpenseItemAmountAttrs = Pick<
  ExpenseItemAttrs,
  'amountV2' | 'amount' | 'currency' | 'expenseCurrencyFxRate' | 'expenseCurrencyFxRateSource' | 'incurredAt'
>;

/**
 * When building expenses from drafts, amounts are returned in the database format.
 */
export const getExpenseItemAmountV2FromNewAttrs = (
  attrs: ExpenseItemAmountAttrs,
  expenseCurrency: string | undefined,
): ExpenseItemFormValues['amountV2'] | undefined => {
  if (attrs['amountV2']) {
    return attrs['amountV2'];
  } else if (attrs['amount']) {
    return {
      valueInCents: attrs['amount'],
      value: attrs['amount'] / 100,
      // The expense currency is a currency code
      currency: (attrs['currency'] || expenseCurrency) as Currency | undefined,
      exchangeRate:
        attrs['expenseCurrencyFxRate'] && attrs['expenseCurrencyFxRate'] !== 1
          ? {
              value: attrs['expenseCurrencyFxRate'],
              // Drafts store the source along with the rate
              source: attrs['expenseCurrencyFxRateSource']!,
              fromCurrency: attrs['currency'] as Currency,
              toCurrency: expenseCurrency as Currency,
              date: attrs['incurredAt'],
            }
          : null,
    };
  }
};

/**
 * Init a new expense item with default attributes
 */
export const newExpenseItem = (attrs: ExpenseItemAttrs = {}, expenseCurrency: string): ExpenseItemFormValues => ({
  id: uuid(), // we generate it here to properly key lists, but it won't be submitted to API
  incurredAt: null,
  description: '',
  url: '',
  __isNew: true,
  __isUploading: false,
  ...omit(attrs, ['amount', 'amountV2']),
  // Undefined when the attributes hold no amount: the form fills it in later (see the guard list)
  amountV2: getExpenseItemAmountV2FromNewAttrs(attrs, expenseCurrency)!,
});

/**
 * Returns true if the attachment require adding a file
 */
export const expenseItemsMustHaveFiles = (expenseType: string | null | undefined): boolean => {
  return expenseType === ExpenseType.RECEIPT || expenseType === ExpenseType.CHARGE;
};
