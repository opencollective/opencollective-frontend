import React from 'react';
import { useFormikContext } from 'formik';
import { isPlainObject } from 'lodash-es';

import { captureMessage } from '../server/sentry';

import { ERROR_CLASS_NAME } from './StyledInputFormikField';

/**
 * Returns the paths of the fields that have an error, e.g. `['location.country', 'items.0.amount']`.
 */
const getErrorPaths = (errors: unknown, prefix = ''): string[] => {
  if (Array.isArray(errors) || isPlainObject(errors)) {
    return Object.entries(errors as Record<string, unknown>).flatMap(([key, value]) =>
      getErrorPaths(value, prefix ? `${prefix}.${key}` : key),
    );
  } else {
    return errors ? [prefix] : [];
  }
};

/**
 * A component that will focus the first formik error field each time the form is submitted.
 * Only works with inputs wrapped with `StyledInputFormikField`.
 */
export const FocusFirstFormikError = ({ children }: { children: React.ReactNode }) => {
  const formik = useFormikContext();
  React.useEffect(() => {
    if (formik.isValid) {
      return;
    }

    const errorField = document.querySelector(`.${ERROR_CLASS_NAME}`);
    if (!errorField) {
      captureMessage('FocusFirstFormikError: No error field found', {
        // Only the paths of the errors: the form values can hold private data
        extra: { errorPaths: getErrorPaths(formik.errors), submitCount: formik.submitCount },
      });

      return;
    }

    // Try to focus any input
    const focusable = errorField.querySelector('input');
    if (focusable) {
      focusable.focus();
    } else {
      // If nothing is found, scroll to the top of the field
      errorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formik.submitCount]);

  return children;
};
