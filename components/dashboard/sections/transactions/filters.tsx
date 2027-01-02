import React from 'react';
import { omit, uniq } from 'lodash-es';
import { defineMessage } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentConfigs, FiltersToVariables } from '../../../../lib/filters/filter-types';
import { boolean, integer, isMulti, limitWithMax, offset } from '../../../../lib/filters/schemas';
import type {
  Currency,
  PaymentMethodType,
  TransactionsTableQueryVariables,
} from '../../../../lib/graphql/types/v2/graphql';
import { ExpenseType, TransactionKind, TransactionType } from '../../../../lib/graphql/types/v2/graphql';
import { i18nExpenseType } from '../../../../lib/i18n/expense';
import { i18nHasDebt } from '../../../../lib/i18n/has-debt';
import { i18nIsRefund } from '../../../../lib/i18n/is-refund';
import { i18nTransactionKind, i18nTransactionType } from '../../../../lib/i18n/transaction';
import { sortSelectOptions } from '../../../../lib/utils';

import { Input } from '../../../ui/Input';
import { amountFilter } from '../../filters/AmountFilter';
import ComboSelectFilter from '../../filters/ComboSelectFilter';
import { dateFilter } from '../../filters/DateFilter';
import { dateToVariables } from '../../filters/DateFilter/schema';
import { paymentMethodFilter } from '../../filters/PaymentMethodFilter';
import { searchFilter } from '../../filters/SearchFilter';
import { buildSortFilter } from '../../filters/SortFilter';
import { VirtualCardRenderer } from '../../filters/VirtualCardsFilter';

const sortFilter = buildSortFilter({
  fieldSchema: z.enum(['CREATED_AT', 'EFFECTIVE_DATE']),
  defaultValue: {
    field: 'CREATED_AT',
    direction: 'DESC',
  },
});
const clearedAtDateFilter = {
  ...dateFilter,
  toVariables: (value: z.infer<typeof dateFilter.schema>) => dateToVariables(value, 'cleared'),
  filter: {
    ...dateFilter.filter,
    labelMsg: defineMessage({ id: 'Gh3Obs', defaultMessage: 'Effective Date' }),
  },
};

export const schema = z.object({
  limit: limitWithMax(10_000).default(20), // The API accepts up to 10,000 transactions per page
  offset,
  date: dateFilter.schema,
  clearedAt: clearedAtDateFilter.schema,
  amount: amountFilter.schema,
  sort: sortFilter.schema,
  searchTerm: searchFilter.schema,
  kind: isMulti(z.nativeEnum(TransactionKind)).optional(),
  type: z.nativeEnum(TransactionType).optional(),
  paymentMethodId: isMulti(z.string()).optional(),
  payoutMethodId: z.string().optional(),
  paymentMethod: paymentMethodFilter.schema,
  virtualCard: isMulti(z.string()).optional(),
  expenseType: isMulti(z.nativeEnum(ExpenseType)).optional(),
  expenseId: integer.optional(),
  orderId: integer.optional(),
  merchantId: z.string().optional(),
  openTransactionId: z.coerce.string().optional(),
  group: isMulti(z.string().uuid()).optional(),
  isRefund: boolean.optional(),
  hasDebt: boolean.optional(),
  includeEditedReversedTransactions: boolean.optional(),
});

type FilterValues = z.infer<typeof schema>;

export type FilterMeta = {
  currency?: Currency;
  paymentMethodTypes?: PaymentMethodType[];
  kinds?: TransactionKind[];
  manualPaymentProviders?: Array<{ id: string; name: string }>;
};

// Only needed when values and key of filters are different
// to expected key and value of QueryVariables
export const toVariables: FiltersToVariables<FilterValues, TransactionsTableQueryVariables, FilterMeta> = {
  date: dateFilter.toVariables,
  clearedAt: clearedAtDateFilter.toVariables,
  amount: amountFilter.toVariables,
  virtualCard: (virtualCardIds, key) => ({ [key]: virtualCardIds!.map(id => ({ id })) }), // Only called with a value
  expenseId: id => ({ expense: { legacyId: id } }),
  orderId: id => ({ order: { legacyId: id } }),
  paymentMethod: paymentMethodFilter.toVariables,
  paymentMethodId: ids => ({ paymentMethod: ids!.map(id => ({ id })) }), // Only called with a value
  payoutMethodId: id => ({ payoutMethod: { id } }),
};

// The filters config is used to populate the Filters component.
export const filters: FilterComponentConfigs<FilterValues, FilterMeta> = {
  searchTerm: searchFilter.filter,
  date: dateFilter.filter,
  clearedAt: clearedAtDateFilter.filter,
  sort: sortFilter.filter,
  amount: amountFilter.filter,
  type: {
    labelMsg: defineMessage({ id: 'Type', defaultMessage: 'Type' }),
    Component: ({ intl, ...props }) => (
      <ComboSelectFilter
        options={Object.values(TransactionType).map(value => ({ label: i18nTransactionType(intl, value), value }))}
        {...props}
      />
    ),
    valueRenderer: ({ value, intl }) => i18nTransactionType(intl!, value!), // Rendered with `intl` and a value
  },
  kind: {
    labelMsg: defineMessage({ id: 'Transaction.Kind', defaultMessage: 'Kind' }),
    Component: ({ meta, intl, ...props }) => {
      // Also list the selected kinds that are not returned by the API (e.g. from the default filter values),
      // so that the options match the number of selected kinds and they can be unselected.
      const kinds = uniq([...Object.values(meta?.kinds || TransactionKind), ...(props.value || [])]);
      return (
        <ComboSelectFilter
          isMulti
          options={kinds
            .map(value => {
              const label = i18nTransactionKind(intl, value);
              return {
                label,
                value,
                keywords: [label],
              };
            })
            .sort(sortSelectOptions)}
          {...props}
        />
      );
    },
    valueRenderer: ({ value, intl }) => i18nTransactionKind(intl!, value!), // Rendered with `intl` and a value
  },
  paymentMethod: paymentMethodFilter.filter,
  virtualCard: {
    labelMsg: defineMessage({ id: 'PayoutMethod.Type.VirtualCard', defaultMessage: 'Virtual Card' }),
    valueRenderer: ({ value }) => <VirtualCardRenderer id={value!} />,
  },
  isRefund: {
    labelMsg: defineMessage({ defaultMessage: 'Is Refund', id: 'o+jEZR' }),
    Component: ({ intl, ...props }) => {
      const options = React.useMemo(() => {
        return [true, false].map(value => ({
          label: i18nIsRefund(intl, value),
          value,
        }));
      }, [intl]);
      return <ComboSelectFilter options={options} {...props} />;
    },
  },
  hasDebt: {
    labelMsg: defineMessage({ defaultMessage: 'Has Debt', id: 'ihvDCr' }),
    Component: ({ intl, ...props }) => {
      const options = React.useMemo(() => {
        return [true, false].map(value => ({
          label: i18nHasDebt(intl, value),
          value,
        }));
      }, [intl]);
      return <ComboSelectFilter options={options} {...props} />;
    },
  },
  includeEditedReversedTransactions: {
    labelMsg: defineMessage({ defaultMessage: 'Edited Reversals', id: 'transactions.editedReversals' }),
    Component: ({ intl, ...props }) => {
      const options = React.useMemo(
        () => [
          { value: true, label: intl.formatMessage({ defaultMessage: 'Include', id: 'include' }) },
          { value: false, label: intl.formatMessage({ defaultMessage: 'Exclude', id: 'exclude' }) },
        ],
        [intl],
      );
      return <ComboSelectFilter options={options} {...props} />;
    },
  },
  expenseType: {
    labelMsg: defineMessage({ defaultMessage: 'Expense type', id: '9cwufA' }),

    Component: ({ valueRenderer, intl, ...props }) => (
      <ComboSelectFilter
        isMulti
        options={Object.values(omit(ExpenseType, ExpenseType.FUNDING_REQUEST))
          // The filter dropdown always provides the renderer
          .map(value => ({ label: valueRenderer!({ value, intl }), value }))
          .sort(sortSelectOptions)}
        {...props}
      />
    ),
    valueRenderer: ({ value, intl }) => i18nExpenseType(intl!, value!), // Rendered with `intl` and a value
  },
  orderId: {
    labelMsg: defineMessage({ defaultMessage: 'Contribution ID', id: 'cVkF3C' }),
    Component: ({ value, onChange }) => {
      return (
        <div className="p-2">
          <Input
            autoFocus
            placeholder="1234"
            value={value}
            onChange={e => onChange(e.target.value.length ? Number(e.target.value) : undefined)}
          />
        </div>
      );
    },
  },
  expenseId: {
    labelMsg: defineMessage({ defaultMessage: 'Expense ID', id: 'aJWAKv' }),
    Component: ({ value, onChange }) => {
      return (
        <div className="p-2">
          <Input
            type="number"
            autoFocus
            placeholder="1234"
            value={value}
            onChange={e => onChange(e.target.value.length ? Number(e.target.value) : undefined)}
          />
        </div>
      );
    },
  },
  merchantId: {
    labelMsg: defineMessage({ defaultMessage: 'Merchant ID', id: 'EvIfQD' }),
    Component: ({ value, intl, onChange }) => {
      return (
        <div className="p-2">
          <Input
            autoFocus
            placeholder={intl.formatMessage({ defaultMessage: 'Merchant ID', id: 'EvIfQD' })}
            value={value}
            onChange={e => onChange(e.target.value)}
          />
        </div>
      );
    },
  },
  group: {
    labelMsg: defineMessage({ defaultMessage: 'Group ID', id: 'nBKj/i' }),
    valueRenderer: ({ value }) => value!.substring(0, 8),
    Component: props => <ComboSelectFilter isMulti creatable {...props} valueRenderer={undefined} />, // undefined valueRenderer to show full group ID in select filter
  },
  payoutMethodId: {
    labelMsg: defineMessage({ defaultMessage: 'Payout Method', id: 'PayoutMethod' }),
    valueRenderer: ({ value }) => value!.split('-')[0],
  },
  paymentMethodId: {
    labelMsg: defineMessage({ defaultMessage: 'Payment Method', id: 'paymentmethod.label' }),
    valueRenderer: ({ value }) => value!.split('-')[0],
  },
};
