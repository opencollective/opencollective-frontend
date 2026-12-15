import React from 'react';
import { CornerDownRight } from 'lucide-react';
import { defineMessage, type MessageDescriptor, useIntl } from 'react-intl';
import { z } from 'zod';

import type { FilterConfig } from '../../../../lib/filters/filter-types';
import { i18nAmountFilterLabel } from '../../../../lib/i18n/amount-filter';

import { Input } from '../../../ui/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../ui/Select';

import { AmountFilterValue } from './AmountFilterValue';
import type { AmountFilterValueType } from './schema';
import { amountFilterSchema, AmountFilterType } from './schema';

export function amountToVariables(
  value: z.infer<typeof amountFilterSchema>,
  _key?: string,
  meta?: { currency?: string },
) {
  // Only called for set values: unset filters are omitted from the variables
  const amount = value!;
  const currency = amount.currency || meta?.currency || undefined;
  return {
    amount: {
      gte: 'gte' in amount ? { valueInCents: amount.gte, currency } : undefined,
      lte: 'lte' in amount ? { valueInCents: amount.lte, currency } : undefined,
    },
  };
}

const formatNumber = (str: string) => stringToCents.parse(str);
const toStr = (number?: number | null) => (number ? number / 100 : undefined);
const stringToCents = z.coerce
  .number()
  .transform(num => Math.round(num * 100))
  // `catch` types its input as unknown, while `pipe` wants the number it receives from the transform
  .pipe(z.number().int().nullable().catch(null) as z.ZodType<number | null, number>);

const NumberInput = ({
  value,
  onChangeValue,
  ...props
}: Omit<React.ComponentProps<typeof Input>, 'value'> & {
  value?: number;
  onChangeValue: (value: number | null) => void;
}) => {
  return (
    <Input
      type="number"
      value={toStr(value)}
      onChange={e => onChangeValue(formatNumber(e.target.value))}
      step="0.01"
      {...props}
    />
  );
};

/** A value being edited: it can be incomplete (or hold `null` amounts) until the schema validates it on apply */
type AmountFilterDraft = {
  type?: AmountFilterType;
  gte?: number | null;
  lte?: number | null;
  currency?: string;
  year?: number;
};

export const renderOptions = (
  value: NonNullable<AmountFilterValueType>,
  onChange: (tmpValue: AmountFilterValueType) => void,
  meta?: { currency?: string },
) => {
  // `onChange` is typed with validated values, but drafts go through it too
  const setDraft = (draft: AmountFilterDraft) => onChange(draft as AmountFilterValueType);

  switch (value.type) {
    case AmountFilterType.IS_EQUAL_TO:
      return (
        <div className="flex items-center gap-2">
          <CornerDownRight size={16} className="ml-2 shrink-0 text-primary" />
          <NumberInput
            value={value.gte}
            onChangeValue={gte => setDraft({ ...value, gte, lte: gte, currency: meta?.currency })}
            autoFocus
          />
        </div>
      );
    case AmountFilterType.IS_GREATER_THAN:
      return (
        <div className="flex items-center gap-2">
          <CornerDownRight size={16} className="ml-2 shrink-0 text-primary" />
          <NumberInput
            value={value.gte}
            onChangeValue={gte => setDraft({ ...value, gte, currency: meta?.currency })}
            autoFocus
          />
        </div>
      );
    case AmountFilterType.IS_LESS_THAN:
      return (
        <div className="flex items-center gap-2">
          <CornerDownRight size={16} className="ml-2 shrink-0 text-primary" />
          <NumberInput
            value={value.lte}
            onChangeValue={lte => setDraft({ ...value, lte, currency: meta?.currency })}
            autoFocus
          />
        </div>
      );

    case AmountFilterType.IS_BETWEEN:
      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <CornerDownRight size={16} className="ml-2 shrink-0 text-primary" />
            <NumberInput
              value={value.gte}
              onChangeValue={gte => setDraft({ ...value, gte, currency: meta?.currency })}
              autoFocus
            />
          </div>
          <div className="flex items-center gap-2">
            <CornerDownRight size={16} className="ml-2 shrink-0 text-primary" />
            <NumberInput
              value={value.lte}
              onChangeValue={lte => setDraft({ ...value, lte, currency: meta?.currency })}
            />
          </div>
        </div>
      );
    default:
      return null;
  }
};

const AmountFilter = React.memo(
  ({
    value,
    onChange,
    meta,
  }: {
    value: AmountFilterValueType;
    onChange: (value: AmountFilterValueType) => void;
    meta?: { currency?: string };
  }) => {
    const intl = useIntl();
    // No amount yet: see `AmountFilterDraft`
    value =
      value ?? ({ type: AmountFilterType.IS_EQUAL_TO, currency: meta?.currency } as NonNullable<AmountFilterValueType>);

    return (
      <div className="flex flex-col gap-2 p-3">
        <Select
          defaultValue={value.type}
          onValueChange={(type: AmountFilterType) => onChange({ type } as AmountFilterValueType)}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent
            onCloseAutoFocus={e => {
              e.preventDefault();
            }}
          >
            {Object.values(AmountFilterType).map(type => (
              <SelectItem key={type} value={type}>
                {i18nAmountFilterLabel(intl, type)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {renderOptions(value, onChange, meta)}
      </div>
    );
  },
);

export const amountFilter: FilterConfig<z.infer<typeof amountFilterSchema>> = {
  schema: amountFilterSchema,
  toVariables: amountToVariables,
  filter: {
    labelMsg: defineMessage({ id: 'Fields.amount', defaultMessage: 'Amount' }),
    Component: AmountFilter,
    valueRenderer: ({ value, meta }) => <AmountFilterValue value={value} currency={meta?.currency} />,
  },
};

export const makeAmountFilter = (
  variableKey: string,
  labelMsg: MessageDescriptor,
): FilterConfig<z.infer<typeof amountFilterSchema>> => {
  return {
    ...amountFilter,
    toVariables: (value, key, meta) => ({ [variableKey]: amountToVariables(value, key, meta).amount }),
    filter: {
      ...amountFilter.filter,
      labelMsg,
    },
  };
};
