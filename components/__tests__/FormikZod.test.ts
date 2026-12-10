import { z } from 'zod';

import { generateInitialValuesFromSchema, getInputAttributesFromZodSchema } from '../FormikZod';

describe('FormikZod', () => {
  describe('getInputAttributesFromZodSchema', () => {
    const schema = z.object({
      name: z.string().min(100).max(100),
      optionalName: z.string().optional().nullable(),
      age: z.number().int().positive().min(18).max(99),
      deep: z
        .object({ nested: z.object({ field: z.string().max(500).optional().nullable() }) })
        .optional()
        .nullable(),
    });

    it('gets the attributes for a string field', () => {
      expect(getInputAttributesFromZodSchema(schema, 'name')).toEqual({
        name: 'name',
        maxLength: 100,
        minLength: 100,
        type: 'text',
        required: true,
      });
    });

    it('gets the attributes for an optional string field', () => {
      expect(getInputAttributesFromZodSchema(schema, 'optionalName')).toEqual({
        name: 'optionalName',
        type: 'text',
        required: false,
      });
    });

    it('gets the attributes for a number field', () => {
      expect(getInputAttributesFromZodSchema(schema, 'age')).toEqual({
        name: 'age',
        type: 'number',
        required: true,
        min: 18,
        max: 99,
      });
    });

    it('gets the attributes for a nested field', () => {
      expect(getInputAttributesFromZodSchema(schema, 'deep.nested.field')).toEqual({
        name: 'deep.nested.field',
        type: 'text',
        required: false,
        maxLength: 500,
      });
    });

    it('works with ZodEffects', () => {
      const schemaWithEffects = schema.superRefine(() => {}).superRefine(() => {});
      expect(getInputAttributesFromZodSchema(schemaWithEffects, 'name')).toEqual({
        name: 'name',
        maxLength: 100,
        minLength: 100,
        type: 'text',
        required: true,
      });
    });
    it('unwraps transforms and preprocessors', () => {
      const schemaWithPipes = z.object({
        trimmed: z
          .string()
          .min(3)
          .transform(v => v.trim()),
        optionalPreprocessed: z.preprocess(v => (v === '' ? undefined : v), z.string().max(5).optional()),
      });
      expect(getInputAttributesFromZodSchema(schemaWithPipes, 'trimmed')).toEqual({
        name: 'trimmed',
        type: 'text',
        required: true,
        minLength: 3,
      });
      expect(getInputAttributesFromZodSchema(schemaWithPipes, 'optionalPreprocessed')).toEqual({
        name: 'optionalPreprocessed',
        type: 'text',
        required: false,
        maxLength: 5,
      });
    });

    it('does not add the safe integer range of `int()` as min/max', () => {
      expect(getInputAttributesFromZodSchema(z.object({ count: z.number().int() }), 'count')).toEqual({
        name: 'count',
        type: 'number',
        required: true,
      });
    });

    it('gets the default value and the string option of a union', () => {
      const schemaWithDefaults = z.object({
        withDefault: z.string().default('hello'),
        maybeEmpty: z.union([z.string().min(2), z.literal('')]),
      });
      expect(getInputAttributesFromZodSchema(schemaWithDefaults, 'withDefault')).toMatchObject({
        required: false,
        defaultValue: 'hello',
        type: 'text',
      });
      expect(getInputAttributesFromZodSchema(schemaWithDefaults, 'maybeEmpty')).toMatchObject({
        required: true,
        type: 'text',
        minLength: 2,
      });
    });
  });

  describe('generateInitialValuesFromSchema', () => {
    it('generates empty values from the schema', () => {
      const schema = z.object({
        name: z.string(),
        tags: z.array(z.string()),
        age: z.number(),
        withDefault: z.string().default('x'),
        nested: z.object({ field: z.string().optional() }).refine(() => true),
        preprocessed: z.preprocess(v => v, z.string()),
      });
      expect(generateInitialValuesFromSchema(schema)).toEqual({
        name: '',
        tags: [],
        age: null,
        withDefault: 'x',
        nested: { field: '' },
        preprocessed: '',
      });
    });
  });
});
