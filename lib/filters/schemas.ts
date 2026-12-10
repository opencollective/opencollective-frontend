import { z } from 'zod';

// Handles parsing from single value into array
export function isMulti<T>(value: z.ZodType<T, any, any>) {
  const singleValueToArray = value.transform((val: T) => [val]);
  const enumArray = z.array(value);
  return z.union([singleValueToArray, enumArray]);
}

// Allow filter values to be null in order to enable running the toVariables function even if the filter value is not set
export function isNullable(value: z.ZodType<any, any>) {
  return z
    .union([
      z
        .string()
        .refine(str => str === 'null' || str === '')
        .transform(() => null)
        .pipe(z.null()),
      z.nullable(value),
    ])
    .default(null);
}

export const integer = z.coerce.number().min(0).int();
export const offset = integer.default(0);

/**
 * The API rejects collection queries above a maximum `limit` (1,000 for most of them). URLs can carry any value
 * (hand-edited, bots), so cap it instead of sending a query that is sure to fail.
 */
export const DEFAULT_MAX_LIMIT = 1000;
export const limitWithMax = (max: number) => integer.transform(value => Math.min(value, max));
export const limit = limitWithMax(DEFAULT_MAX_LIMIT).default(20);

export const boolean = z.union([
  z
    .string()
    .transform(val => JSON.parse(val))
    .pipe(z.boolean()),
  z.boolean(),
]);

export const SimpleDateString = z.string().regex(/^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/);
