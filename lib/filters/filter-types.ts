import type React from 'react';
import type { IntlShape, MessageDescriptor } from 'react-intl';
import type { z } from 'zod';

export type FilterConfig<FilterValue> = {
  schema: z.ZodType<FilterValue, any, any>;
  filter?: FilterComponentConfig<FilterValue>;
  toVariables?: FilterToVariables<FilterValue>;
};

type FilterToVariables<FilterValue, K = string, M = any, QV = any, FilterValues = Record<string, any>> = (
  value: FilterValue,
  key: K,
  meta: M,
  values?: FilterValues,
) => Partial<QV> | undefined;

export type FiltersToVariables<FilterValues, QueryVariables, FilterMeta = any> = {
  [K in keyof FilterValues]: FilterToVariables<FilterValues[K], K, FilterMeta, QueryVariables, FilterValues>;
};

export type FilterComponentProps<FilterValue, Meta = Record<string, any>, FilterValues = Record<string, any>> = {
  value: FilterValue;
  onChange: (val: FilterValue) => void;
  intl: IntlShape;
  meta?: Meta;
  labelMsg?: MessageDescriptor;
  highlighted?: boolean;
  locked?: boolean;
  // Filter components call it without `meta`, so their props don't depend on the meta type the renderer accepts
  valueRenderer?: (props: ValueRendererProps<FilterValue>) => React.ReactNode;
  values?: FilterValues;
};

type ValueRendererProps<FilterValue> = {
  value: IfArrayThenElement<FilterValue>;
  intl?: IntlShape;
};

type ValueRenderer<FilterValue, Meta> = (props: ValueRendererProps<FilterValue> & { meta?: Meta }) => React.ReactNode;

type IfArrayThenElement<T> = T extends Array<infer U> ? U : T;

type DropdownFilter<FilterValue, Meta> = {
  Component?: (props: FilterComponentProps<FilterValue, Meta>) => React.ReactNode;
  StandaloneComponent?: never;
  valueRenderer?: ValueRenderer<FilterValue, Meta>;
};

export type SetFilter<FV> = <K extends keyof FV>(filter: K, value: FV[K], resetPagination?: boolean) => void;
export type SetFilters<FV> = (filters: Partial<FV>, newPath?: string) => void;
export type resetFilters<FV> = (filters: Partial<FV>, newPath?: string) => void;

type StandaloneFilter<FilterValue, Meta = any> = {
  static: true;
  Component?: never;
  StandaloneComponent: (props: FilterComponentProps<FilterValue, Meta>) => React.ReactNode;
  valueRenderer?: ValueRenderer<FilterValue, Meta>;
};

type FilterComponentConfig<FilterValue, Meta = any> = {
  labelMsg?: MessageDescriptor;
  static?: boolean;
  hide?: ({ meta }: { meta: Meta }) => boolean;
  getDisallowEmpty?: ({ meta }: { meta: Meta }) => boolean;
} & (DropdownFilter<FilterValue, Meta> | StandaloneFilter<FilterValue, Meta>);

export type FilterComponentConfigs<FilterValues = Record<string, any>, Meta = any> = Partial<{
  [K in keyof FilterValues]: FilterComponentConfig<FilterValues[K], Meta>;
}>;

export type View<FV> = {
  label: string;
  filter: Partial<FV>;
  id: string;
  count?: number;
};

export type Views<FV> = readonly View<FV>[];
