import React from 'react';
import type { FormikProps } from 'formik';

import { cn } from '../../../../lib/utils';

import StyledInputFormikField from '../../../StyledInputFormikField';
import { Checkbox } from '../../../ui/Checkbox';

import { HintText } from './HintText';

/**
 * Foreign tax identifying number (FTIN) input, with the "FTIN not legally required" checkbox
 * (W-8BEN line 6a/6b, W-8BEN-E line 9b/9c). One of the two must be filled.
 */
export const ForeignTaxIdentifyingNumberFields = <
  Values extends { taxpayerIdentificationNumberForeign?: string; ftinNotLegallyRequired?: boolean },
>({
  formik,
  label,
}: {
  formik: FormikProps<Values>;
  label: string;
}) => {
  const { values } = formik;
  return (
    <React.Fragment>
      <StyledInputFormikField
        name="taxpayerIdentificationNumberForeign"
        label={label}
        placeholder={values.ftinNotLegallyRequired ? 'Not legally required' : 'The one you use in your country'}
        required={!values.ftinNotLegallyRequired}
        // `undefined` (not `false`) when unchecked, to keep the field disabled while the form is submitting
        disabled={values.ftinNotLegallyRequired || undefined}
      />
      <StyledInputFormikField name="ftinNotLegallyRequired">
        {({ field }) => (
          <div className="flex flex-col gap-1">
            <label className="cursor-pointer text-sm leading-normal font-normal">
              <Checkbox
                className={cn('mr-2 align-text-top', { 'border-red-500': field.error })}
                name={field.name}
                checked={Boolean(field.value)}
                onCheckedChange={checked => {
                  // Update both fields at once: separate `setFieldValue` calls would each validate
                  // against stale values, leaving an FTIN error on the (now disabled) input.
                  const isChecked = checked === true;
                  formik.setValues({
                    ...values,
                    ftinNotLegallyRequired: isChecked,
                    ...(isChecked ? { taxpayerIdentificationNumberForeign: '' } : {}),
                  });
                }}
              />
              <div className="inline align-text-bottom">Check if FTIN not legally required</div>
            </label>
            <HintText>
              Only check this box if the jurisdiction of residence does not legally require a foreign tax identifying
              number (FTIN), including if it does not issue them.
            </HintText>
          </div>
        )}
      </StyledInputFormikField>
    </React.Fragment>
  );
};
