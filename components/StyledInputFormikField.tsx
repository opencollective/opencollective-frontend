import React, { useContext } from 'react';
import type { FieldInputProps, FieldProps, FieldValidator } from 'formik';
import { FastField, Field, useFormikContext } from 'formik';
import { has, pickBy } from 'lodash-es';
import { useIntl } from 'react-intl';

import { isOCError } from '../lib/errors';
import { formatFormErrorMessage, RICH_ERROR_MESSAGES } from '../lib/form-utils';
import { cn } from '../lib/utils';

import type { ContainerProps } from './Container';
import Container from './Container';
import type { InputAttributesFromZodSchema } from './FormikZod';
import { FormikZodContext, getInputAttributesFromZodSchema } from './FormikZod';
import StyledInput from './StyledInput';
import type { StyledInputFieldProps } from './StyledInputField';
import StyledInputField from './StyledInputField';
import { P } from './Text';

export const ERROR_CLASS_NAME = 'formik-field-with-error';

/** The input attributes passed to `children` as `field` */
type StyledInputFormikFieldAttributes = Omit<InputAttributesFromZodSchema, 'type' | 'min' | 'max' | 'defaultValue'> &
  Partial<FieldInputProps<FieldProps['field']['value']>> & {
    /** The schema's default, typed like the field's value */
    defaultValue?: FieldProps['field']['value'];
    id: string;
    name: string;
    type?: string;
    disabled?: boolean;
    min?: number | string;
    max?: number | string;
    required?: boolean;
    autoFocus?: boolean;
    error?: boolean;
    placeholder?: string;
  };

/** `flex`, `width`, `display` and `flexGrow` go to the container */
type StyledInputFormikFieldProps = Omit<
  StyledInputFieldProps,
  'children' | 'name' | 'min' | 'max' | 'flex' | 'width' | 'display' | 'flexGrow'
> &
  Pick<ContainerProps, 'flex' | 'width' | 'display' | 'flexGrow'> & {
    name: string;
    children?:
      | ((props: {
          form: FieldProps['form'];
          meta: FieldProps['meta'];
          field: StyledInputFormikFieldAttributes;
        }) => React.ReactNode)
      | null;
    validate?: FieldValidator;
    /** Use Formik's `FastField` instead of `Field` */
    isFastField?: boolean;
    showError?: boolean;
    formatValue?: ((value: FieldProps['field']['value']) => unknown) | null;
    min?: number | string;
    max?: number | string;
  };

/**
 * A special wrapper around `StyledInputField` + Formik's `Field` component.
 * Accept all props from `StyledInputField`.
 */
const StyledInputFormikField = ({
  name,
  children = null,
  validate = undefined,
  isFastField = false,
  flex = undefined,
  width = undefined,
  display = undefined,
  flexGrow = undefined,
  placeholder = undefined,
  showError = true,
  formatValue = null,
  ...props
}: StyledInputFormikFieldProps) => {
  const intl = useIntl();
  const FieldComponent = isFastField ? FastField : Field;
  const htmlFor = props.htmlFor || `input-${name}`;
  const { schema, config } = useContext(FormikZodContext);
  const formik = useFormikContext();
  return (
    <FieldComponent name={name} validate={validate}>
      {({ field, form, meta }: FieldProps) => {
        const hasError = Boolean(meta.error && (meta.touched || form.submitCount));
        const fieldAttributes: StyledInputFormikFieldAttributes = {
          ...(formik.isSubmitting ? { disabled: true } : {}),
          ...(schema ? getInputAttributesFromZodSchema(schema, name) : null),
          ...pickBy(
            {
              ...field,
              type: props.inputType,
              disabled: props.disabled,
              min: props.min,
              max: props.max,
              required: props.required,
              autoFocus: props.autoFocus,
              error: hasError,
              placeholder,
            },
            value => value !== undefined,
          ),
          name: name || htmlFor,
          id: htmlFor,
        };

        if (
          !fieldAttributes.required &&
          meta.error &&
          meta.error === intl.formatMessage(RICH_ERROR_MESSAGES.requiredValue)
        ) {
          fieldAttributes.required = true;
        }

        if (has(fieldAttributes, 'value') && formatValue) {
          fieldAttributes.value = formatValue(fieldAttributes.value);
        }

        return (
          <Container
            flex={flex}
            width={width}
            display={display}
            flexGrow={flexGrow}
            className={cn({ [ERROR_CLASS_NAME]: hasError })}
          >
            <StyledInputField
              error={Boolean(meta.error)}
              {...(config || null)}
              {...props}
              htmlFor={htmlFor}
              name={fieldAttributes.name}
              required={fieldAttributes.required}
            >
              <React.Fragment>
                {children ? children({ form, meta, field: fieldAttributes }) : <StyledInput {...fieldAttributes} />}
                {hasError && showError && (
                  <P display="block" color="red.500" pt={2} fontSize="11px">
                    {isOCError(meta.error)
                      ? formatFormErrorMessage(intl, meta.error)
                      : typeof meta.error === 'string'
                        ? meta.error
                        : JSON.stringify(meta.error)}
                  </P>
                )}
              </React.Fragment>
            </StyledInputField>
          </Container>
        );
      }}
    </FieldComponent>
  );
};

export default StyledInputFormikField;
