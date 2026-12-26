import React from 'react';
import { defineMessage } from 'react-intl';
import { z } from 'zod';

import type { FilterConfig } from '@/lib/filters/filter-types';
import { boolean, isMulti } from '@/lib/filters/schemas';
import { MissingInformationField } from '@/lib/graphql/types/v2/graphql';
import { formatMissingInformation } from '@/lib/i18n/missing-information';
import { sortSelectOptions } from '@/lib/utils';

import ComboSelectFilter from '../../filters/ComboSelectFilter';

const US_TAX_FORM_FIELDS = [
  MissingInformationField.US_TAX_FORM_CURRENT_YEAR,
  MissingInformationField.US_TAX_FORM_PREVIOUS_YEAR,
];

const MissingInformationSchema = isMulti(z.nativeEnum(MissingInformationField)).optional();

export const missingInformationFilter: FilterConfig<z.infer<typeof MissingInformationSchema>> = {
  schema: MissingInformationSchema,
  filter: {
    labelMsg: defineMessage({ defaultMessage: 'Missing information', id: 'MissingInformation' }),
    Component: ({ valueRenderer, intl, meta, ...props }) => (
      <ComboSelectFilter
        isMulti
        options={Object.values(MissingInformationField)
          // The US tax form options are only available to hosts with the Tax Forms feature
          .filter(value => !US_TAX_FORM_FIELDS.includes(value) || meta?.supportsTaxForm)
          .map(value => ({ label: valueRenderer!({ intl, value }), value }))
          .sort(sortSelectOptions)}
        {...props}
      />
    ),
    // All renderers pass `intl` and a selected value
    valueRenderer: ({ intl, value }) => {
      return formatMissingInformation(intl!, value!);
    },
  },
};

const BlockedSchema = boolean.optional();

/** Whether the fiscal host blocked the account */
export const blockedFilter: FilterConfig<z.infer<typeof BlockedSchema>> = {
  schema: BlockedSchema,
  filter: {
    labelMsg: defineMessage({ defaultMessage: 'Blocked', id: 'HostBlock.Badge' }),
    Component: ({ valueRenderer, intl, ...props }) => (
      <ComboSelectFilter
        options={[true, false].map(value => ({ label: valueRenderer!({ intl, value }), value }))}
        {...props}
      />
    ),
    valueRenderer: ({ intl, value }) =>
      value
        ? intl!.formatMessage({ defaultMessage: 'Yes', id: 'a5msuh' })
        : intl!.formatMessage({ defaultMessage: 'No', id: 'oUWADl' }),
  },
};
