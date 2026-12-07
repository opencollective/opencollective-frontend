import { get, set } from 'lodash-es';
import type { IntlShape, MessageValue, NoMessageValues } from 'react-intl';
import { defineMessages } from 'react-intl';
import { isEmail, isURL } from 'validator';

import { createError, ERROR, formatErrorMessage } from './errors';

export const RICH_ERROR_MESSAGES = defineMessages<{
  readonly minLength: { readonly count: MessageValue };
  readonly minLengthExact: { readonly count: MessageValue };
  readonly maxLength: { readonly count: MessageValue };
  readonly min: { readonly min: MessageValue };
  readonly minExact: { readonly min: MessageValue };
  readonly max: { readonly max: MessageValue };
  readonly notInRange: { readonly max: MessageValue; readonly min: MessageValue };
  readonly format: NoMessageValues;
  readonly invalidEmail: NoMessageValues;
  readonly invalidUrl: NoMessageValues;
  readonly enum: { readonly options: MessageValue };
  readonly invalidValue: NoMessageValues;
  readonly requiredValue: NoMessageValues;
}>({
  minLength: {
    id: 'FormError.minLengthRich',
    defaultMessage: 'Please use more than {count} characters',
  },
  minLengthExact: {
    defaultMessage: 'Please use exactly {count} characters',
    id: 'xdxQE1',
  },
  maxLength: {
    id: 'FormError.maxLengthRich',
    defaultMessage: 'Please use fewer than {count} characters',
  },
  min: {
    defaultMessage: 'Value must be greater than or equal to {min}',
    id: 'L0zynD',
  },
  minExact: {
    defaultMessage: 'Value must be equal to {min}',
    id: 'SJWqLt',
  },
  max: {
    defaultMessage: 'Value must be less than or equal to {max}',
    id: 'mvK0Cn',
  },
  notInRange: {
    defaultMessage: 'Value must be between {min} and {max}',
    id: 'f5QMcL',
  },
  format: {
    id: 'FormError.pattern',
    defaultMessage: 'This value is not formatted properly',
  },
  invalidEmail: {
    id: 'FormError.InvalidEmail',
    defaultMessage: 'This email address is not valid',
  },
  invalidUrl: {
    id: 'FormError.InvalidUrl',
    defaultMessage: 'This URL is not valid, make sure it starts with its protocol (e.g., https://)',
  },
  enum: {
    id: 'FormError.enum',
    defaultMessage: 'Must be one of: {options}',
  },
  invalidValue: {
    id: 'FormError.InvalidValue',
    defaultMessage: 'Invalid value',
  },
  requiredValue: {
    id: 'Error.FieldRequired',
    defaultMessage: 'This field is required',
  },
});

const isEmpty = (value: unknown) => {
  if (!value) {
    return true;
  } else if (Array.isArray(value) && value.length === 0) {
    return true;
  } else if (typeof value === 'string' && !value.trim()) {
    return true;
  } else {
    return false;
  }
};

/**
 * Will return an object of errors for all fields defined in `requiredFields`
 * that are not in `data`.
 */
export const requireFields = (
  data: object,
  requiredFields: string[],
  { stopOnFirstError = false, allowNull = false } = {},
) => {
  const errors: Record<string, unknown> = {};

  for (const field of requiredFields) {
    const value = get(data, field);
    if (isEmpty(value) && (!allowNull || value !== null)) {
      set(errors, field, createError(ERROR.FORM_FIELD_REQUIRED));
      if (stopOnFirstError) {
        return errors;
      }
    }
  }

  return errors;
};

type FormErrors = Record<string, unknown>;

export const verifyFieldLength = <E extends object>(
  intl: IntlShape,
  errors: E,
  data: object,
  field: string,
  min: number,
  max: number,
): E => {
  // Ignore if there's already an error on the field
  if (!(errors as FormErrors)[field]) {
    const length = get(data, field)?.length || 0;
    if (length < min) {
      const message = intl.formatMessage(RICH_ERROR_MESSAGES.minLength, { count: min });
      set(errors, field, createError(ERROR.FORM_FIELD_MIN_LENGTH, { message, hasI18nMessage: true }));
    } else if (length > max) {
      const message = intl.formatMessage(RICH_ERROR_MESSAGES.maxLength, { count: max });
      set(errors, field, createError(ERROR.FORM_FIELD_MAX_LENGTH, { message, hasI18nMessage: true }));
    }
  }

  return errors;
};

export const verifyValueInRange = <E extends object>(
  intl: IntlShape,
  errors: E,
  data: object,
  field: string,
  min: number,
  max: number,
  multiplier = 1,
): E => {
  const value = get(data, field);

  // Ignore if there's already an error on the field
  if (!(errors as FormErrors)[field] && (value < min || value > max)) {
    const message = intl.formatMessage(RICH_ERROR_MESSAGES.notInRange, {
      min: min * multiplier,
      max: max * multiplier,
    });
    set(errors, field, createError(ERROR.FORM_FIELD_VALUE_NOT_IN_RANGE, { message, hasI18nMessage: true }));
  }

  return errors;
};

export const verifyChecked = <E extends object>(errors: E, data: object, field: string): E => {
  // Ignore if there's already an error on the field
  if (!(errors as FormErrors)[field] && !(data as Record<string, unknown>)[field]) {
    set(errors, field, createError(ERROR.FORM_FIELD_CHECK_REQUIRED));
  }

  return errors;
};

export const verifyEmailPattern = <E extends object>(errors: E, data: object, field: string): E => {
  const value = get(data, field);
  if (!(errors as FormErrors)[field] && value && !isEmail(value)) {
    set(errors, field, createError(ERROR.FORM_FIELD_PATTERN));
  }

  return errors;
};

export const verifyURLPattern = <E extends object>(errors: E, data: object, field: string): E => {
  const value = get(data, field);
  if (!(errors as FormErrors)[field] && value && !isURL(value)) {
    set(errors, field, createError(ERROR.FORM_FIELD_PATTERN));
  }

  return errors;
};

/**
 * A superset of `formatErrorMessage` that fallsback on `FORM_FIELD_INVALID_VALUE` for unknown errors.
 */
export const formatFormErrorMessage = (intl: IntlShape, error: unknown) => {
  return formatErrorMessage(intl, error, ERROR.FORM_FIELD_INVALID_VALUE);
};
