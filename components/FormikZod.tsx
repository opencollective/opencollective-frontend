import React from 'react';
import type { FormikConfig, FormikErrors, FormikValues } from 'formik';
import { Formik, useFormik } from 'formik';
import { defaultsDeep, get, isNil, mapValues, max, merge, set, xor } from 'lodash-es';
import type { IntlShape } from 'react-intl';
import { useIntl } from 'react-intl';
import { z } from 'zod';

import { RICH_ERROR_MESSAGES } from '../lib/form-utils';

/**
 * Attributes that can be set on an input element, inferred from a Zod schema.
 */
export type InputAttributesFromZodSchema = {
  name?: string;
  required?: boolean;
  defaultValue?: string | number | readonly string[];
  type?: 'text' | 'number';
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
};

/**
 * A Zod schema that can be used in a Formik form. It can be a plain Zod object or a Zod object with refinements/transforms.
 */
type SupportedZodSchema<Values = any> = z.ZodType<Values, any>;

/**
 * Some global configuration for the FormikZod component.
 */
type FormikZodConfig = {
  /** Whether to show "(required)" on all `StyledInputFormikField` labels. */
  useRequiredLabel?: boolean;
  requiredIndicator?: 'label' | '*';
  /** Whether hints should appear above or below the input. Defaults to below. */
  hintPosition?: 'above' | 'below';
};

const NUMERIC_ORIGINS = ['number', 'int'];

/**
 * @returns a Zod error map that uses the provided `intl` object to internationalize the error messages.
 * Messages set explicitly on a schema take precedence over this error map.
 */
export const getCustomZodErrorMap =
  (intl: IntlShape) =>
  (issue: z.core.$ZodRawIssue): string => {
    let message: string | undefined;
    if (issue.code === 'too_big') {
      message = NUMERIC_ORIGINS.includes(issue.origin)
        ? intl.formatMessage(RICH_ERROR_MESSAGES.max, { max: issue.maximum as number })
        : intl.formatMessage(RICH_ERROR_MESSAGES.maxLength, { count: issue.maximum as number });
    } else if (issue.code === 'too_small') {
      const isNumber = NUMERIC_ORIGINS.includes(issue.origin);
      if (issue.exact) {
        message = isNumber
          ? intl.formatMessage(RICH_ERROR_MESSAGES.minExact, { min: issue.minimum as number })
          : intl.formatMessage(RICH_ERROR_MESSAGES.minLengthExact, { count: issue.minimum as number });
      } else {
        message = isNumber
          ? intl.formatMessage(RICH_ERROR_MESSAGES.min, { min: issue.minimum as number })
          : intl.formatMessage(RICH_ERROR_MESSAGES.minLength, { count: issue.minimum as number });
      }
    } else if (issue.code === 'invalid_format') {
      if (issue.format === 'email') {
        message = intl.formatMessage(RICH_ERROR_MESSAGES.invalidEmail);
      } else if (issue.format === 'url') {
        message = intl.formatMessage(RICH_ERROR_MESSAGES.invalidUrl);
      } else {
        message = intl.formatMessage(RICH_ERROR_MESSAGES.format);
      }
    } else if (issue.code === 'invalid_value') {
      if (issue.input === undefined || issue.input === null) {
        // Zod 4 reports a missing enum or literal as `invalid_value`, Zod 3 as `invalid_type`
        message = intl.formatMessage(RICH_ERROR_MESSAGES.requiredValue);
      } else if (issue.inst instanceof z.ZodEnum) {
        message = intl.formatMessage(RICH_ERROR_MESSAGES.enum, { options: issue.values.join(', ') });
      } else if (issue.values.length === 1 && issue.values[0] === true) {
        message = intl.formatMessage(RICH_ERROR_MESSAGES.requiredValue);
      }
    } else if (issue.code === 'invalid_type') {
      if (issue.input === undefined || issue.input === null) {
        message = intl.formatMessage(RICH_ERROR_MESSAGES.requiredValue);
      }
    } else if (
      issue.code === 'invalid_union' &&
      issue.discriminator &&
      issue.options &&
      xor(issue.options as boolean[], [true, false]).length === 0
    ) {
      message = intl.formatMessage(RICH_ERROR_MESSAGES.requiredValue);
    }

    return message || intl.formatMessage(RICH_ERROR_MESSAGES.invalidValue);
  };

/** Plain unions only: discriminated unions are deliberately not introspected. */
const isPlainUnion = (schema: z.ZodType): schema is z.ZodUnion => {
  return schema instanceof z.ZodUnion && !('discriminator' in schema.def);
};

/** Pipes created by `.transform()` / `z.preprocess()`: returns the non-transform side, as a Zod 3 `ZodEffects` would. */
const unwrapTransformPipe = (schema: z.ZodType): z.ZodType | null => {
  if (schema instanceof z.ZodPipe) {
    if (schema.def.in instanceof z.ZodTransform) {
      return schema.def.out as z.ZodType;
    } else if (schema.def.out instanceof z.ZodTransform) {
      return schema.def.in as z.ZodType;
    }
  }
  return null;
};

/**
 * @returns A function that can be used as a Formik `validate` function for a Zod schema. The function will
 * check the values against the Zod schema and return an object of internationalized error messages.
 */
function getErrorsObjectFromZodSchema<Values>(
  intl: IntlShape,
  zodSchema: z.ZodType<Values, any>,
  values: Values,
): FormikErrors<Values> {
  const errors = {};
  const result = zodSchema.safeParse(values, { error: getCustomZodErrorMap(intl) });
  if (!result.success) {
    // Paths of the issues nested in a union are relative to the union, `basePath` makes them absolute
    const checkIssues = (issues: z.core.$ZodIssue[], basePath: PropertyKey[] = []) => {
      for (const issue of issues) {
        const path = [...basePath, ...issue.path];
        if (issue.code === 'invalid_union') {
          issue.errors.forEach(unionIssues => checkIssues(unionIssues, path));
        }
        if (!get(errors, path)) {
          set(errors, path.map(String).join('.'), issue.message);
        }
      }
    };

    checkIssues(result.error.issues);
  }

  return errors;
}

export const getAllFieldsFromZodSchema = (schema: z.ZodType): string[] => {
  if (schema instanceof z.ZodObject) {
    return Object.keys(schema.shape);
  } else if (schema instanceof z.ZodIntersection) {
    return [
      ...getAllFieldsFromZodSchema(schema.def.left as z.ZodType),
      ...getAllFieldsFromZodSchema(schema.def.right as z.ZodType),
    ];
  } else if (isPlainUnion(schema)) {
    return (schema.options as z.ZodType[]).flatMap(option => getAllFieldsFromZodSchema(option));
  } else {
    return [];
  }
};

const isOptionalFieldType = (field: z.ZodType): field is z.ZodOptional | z.ZodNullable => {
  return field instanceof z.ZodOptional || field instanceof z.ZodNullable;
};

const getTypeFromOptionalField = (field: z.ZodType): z.ZodType => {
  if (isOptionalFieldType(field)) {
    return getTypeFromOptionalField(field.unwrap() as z.ZodType);
  } else {
    return field;
  }
};

const getStringOptionFromUnion = (field: z.ZodUnion): z.ZodString | undefined => {
  for (const option of field.options) {
    const type = getTypeFromOptionalField(option as z.ZodType);
    if (type instanceof z.ZodString) {
      return type;
    }
  }
};

/**
 * Retrieves the given nested field from a Zod schema.
 */
const getNestedFieldFromSchema = (schema: z.ZodType, fullPath: string[]): z.ZodType | null => {
  if (schema instanceof z.ZodObject) {
    const [path, ...subPath] = fullPath;
    const field = schema.shape[path] as z.ZodType | undefined;
    if (!field) {
      return null;
    } else if (subPath.length === 0) {
      return field;
    } else if (isOptionalFieldType(field)) {
      const mainField = getTypeFromOptionalField(field);
      return getNestedFieldFromSchema(mainField, subPath);
    } else {
      return getNestedFieldFromSchema(field, subPath);
    }
  } else if (unwrapTransformPipe(schema)) {
    return getNestedFieldFromSchema(unwrapTransformPipe(schema)!, fullPath);
  } else if (schema instanceof z.ZodIntersection) {
    const field = getNestedFieldFromSchema(schema.def.left as z.ZodType, fullPath);
    if (field) {
      return field;
    } else {
      return getNestedFieldFromSchema(schema.def.right as z.ZodType, fullPath);
    }
  }

  return null;
};

export const generateInitialValuesFromSchema = (schema: z.ZodType): any => {
  if (!schema) {
    return null;
  } else if (isOptionalFieldType(schema)) {
    const field = getTypeFromOptionalField(schema);
    return generateInitialValuesFromSchema(field);
  } else if (schema instanceof z.ZodObject) {
    return mapValues(schema.shape, generateInitialValuesFromSchema);
  } else if (isPlainUnion(schema)) {
    for (const option of schema.options) {
      const value = generateInitialValuesFromSchema(option as z.ZodType);
      if (value !== null) {
        return value;
      }
    }

    return null;
  } else if (unwrapTransformPipe(schema)) {
    return generateInitialValuesFromSchema(unwrapTransformPipe(schema)!);
  } else if (schema instanceof z.ZodIntersection) {
    return merge(
      generateInitialValuesFromSchema(schema.def.left as z.ZodType),
      generateInitialValuesFromSchema(schema.def.right as z.ZodType),
    );
  } else if (schema instanceof z.ZodArray) {
    return [];
  } else if (schema instanceof z.ZodString) {
    return '';
  } else if (schema instanceof z.ZodDefault) {
    return schema.def.defaultValue;
  } else {
    return null;
  }
};

/**
 * @param name a dot-separated path to the field in the schema.
 * @returns the attributes that should be set on an input element.
 */
export const getInputAttributesFromZodSchema = (
  schema: SupportedZodSchema,
  name: string,
): InputAttributesFromZodSchema => {
  if (!schema) {
    return {};
  }

  const nestedField = getNestedFieldFromSchema(schema, name.split('.'));
  if (!nestedField) {
    return {};
  }

  let field: z.ZodType = nestedField;

  // Unwrap transforms (e.g. from z.preprocess or z.transform) to get the inner schema
  for (let inner = unwrapTransformPipe(field); inner; inner = unwrapTransformPipe(field)) {
    field = inner;
  }

  const attributes: InputAttributesFromZodSchema = { name, required: true, defaultValue: undefined };

  // Handle optional/required
  if (field.isOptional() || field.isNullable()) {
    attributes.required = false;
    field = getTypeFromOptionalField(field);
  } else if (isPlainUnion(field)) {
    // If any of the options is optional, the field is optional
    attributes.required = !(field.options as z.ZodType[]).some(option => option.isOptional() || option.isNullable());

    // It's common to have an union between a string and a literal(''), to allow empty strings while enforcing a minimum length.
    // In this case, we should use the string's attributes.
    const stringOption = getStringOptionFromUnion(field);
    if (stringOption) {
      field = stringOption;
    }
  }

  // Handle defaultValue
  if (field instanceof z.ZodDefault) {
    attributes.defaultValue = field.def.defaultValue as InputAttributesFromZodSchema['defaultValue'];
    field = field.def.innerType as z.ZodType; // Unwrap the default type to get the actual field type
  }

  // Handle type-specific attributes
  if (field instanceof z.ZodString) {
    attributes['type'] = 'text';
    if (!isNil(field.minLength)) {
      attributes['minLength'] = field.minLength;
    }
    if (!isNil(field.maxLength)) {
      attributes['maxLength'] = field.maxLength;
    }
  } else if (field instanceof z.ZodNumber) {
    attributes['type'] = 'number';
    // Read the explicit min/max checks (not `bag`, which also contains the implicit safe integer range of `.int()`)
    const checks = (field.def.checks || []).map(check => check._zod.def as { check: string; value?: unknown });
    const minChecks = checks.filter(check => check.check === 'greater_than').map(check => check.value as number);
    const minValue = max(minChecks); // Get the most restrictive minimum
    if (!isNil(minValue)) {
      attributes['min'] = minValue;
    }

    const maxChecks = checks.filter(check => check.check === 'less_than').map(check => check.value as number);
    const maxValue = max(maxChecks); // Same as before Zod 4: largest `max` check
    if (!isNil(maxValue)) {
      attributes['max'] = maxValue;
    }
  }

  return attributes;
};

export const FormikZodContext = React.createContext<{
  schema: SupportedZodSchema | null;
  config?: FormikZodConfig | null;
}>({
  schema: null,
  config: null,
});

/**
 * A wrapper around `useFormik` that plugs in Zod validation.
 *
 * @warning In [their docs](https://formik.org/docs/api/useFormik), Formik discourages using `useFormik` directly. This
 * component will not work out of the box with `StyledInputFormikField` and other components that rely on Formik context such as `Field` or `FastField`.
 * If you are trying to access Formik state via context, use `useFormikContext`. Only use this hook if you are NOT using <Formik> or withFormik.
 */
// ts-unused-exports:disable-next-line
export function useFormikZod<Values extends FormikValues = FormikValues>({
  schema,
  ...props
}: Omit<FormikConfig<Values>, 'initialStatus' | 'validate'> & {
  schema: SupportedZodSchema<Values>;
  config?: FormikZodConfig;
}) {
  const intl = useIntl();
  const validate = React.useCallback(
    (values: Values) => getErrorsObjectFromZodSchema<Values>(intl, schema, values),
    [intl, schema],
  );
  return useFormik<Values>({ ...props, validate });
}

/**
 * A wrapper around `Formik` that plugs in Zod validation.
 *
 * Combined with `StyledInputFormikField` this components provides a simple way to have automatic
 * form validation and HTML best practices (e.g. setting the `required` and HTML validation attributes).
 */
export function FormikZod<Values extends FormikValues = FormikValues>({
  schema,
  config,
  validate: _validate,
  ...props
}: Omit<React.ComponentProps<typeof Formik<Values>>, 'initialStatus' | 'render' | 'initialValues'> & {
  schema: SupportedZodSchema<Values>;
  /** Forms start with unset fields: initial values are not required to satisfy the schema yet. */
  initialValues: Partial<Values>;
  config?: FormikZodConfig;
}) {
  const intl = useIntl();
  const context = React.useMemo(() => ({ schema, config }), [schema, config]);
  const validate = React.useCallback(
    async (values: Values) => {
      const validationError = _validate ? await Promise.resolve(_validate(values)) : {};
      const errors = defaultsDeep(getErrorsObjectFromZodSchema<Values>(intl, schema, values), validationError);
      if (process.env.NODE_ENV !== 'production' && Object.keys(errors).length > 0) {
        // Log validation errors to help with debugging
        // eslint-disable-next-line no-console
        console.error('FormikZod validation values:', values);
        // eslint-disable-next-line no-console
        console.error('FormikZod validation errors:', errors);
      }
      return errors;
    },
    [intl, schema, _validate],
  );
  return (
    <FormikZodContext.Provider value={context}>
      <Formik<Values> {...props} initialValues={props.initialValues as Values} validate={validate} />
    </FormikZodContext.Provider>
  );
}
