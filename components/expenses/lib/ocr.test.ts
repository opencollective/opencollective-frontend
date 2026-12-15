import type { FormikProps } from 'formik';

import type { Account, UploadFileResult } from '../../../lib/graphql/types/v2/graphql';

import type { ExpenseFormValues } from '../types/FormValues';

import { updateExpenseFormWithUploadResult } from './ocr';

const makeForm = (values: Record<string, unknown> = {}) => {
  const setValues = jest.fn();
  const form = {
    values: { type: 'INVOICE', currency: 'USD', items: [], attachedFiles: [], ...values } as Partial<ExpenseFormValues>,
    setValues,
  } as Partial<FormikProps<ExpenseFormValues>> as FormikProps<ExpenseFormValues>;
  return { form, setValues };
};

const makeResult = (expense: { description: string | null }) =>
  ({ file: { url: 'https://example.com/file.pdf' }, parsingResult: { expense } }) as UploadFileResult;

const collective = { slug: 'collective' } as Account;

describe('updateExpenseFormWithUploadResult', () => {
  it('sets the description parsed from a single document', () => {
    const { form, setValues } = makeForm();
    updateExpenseFormWithUploadResult(collective, form, [makeResult({ description: 'Parsed' })]);
    expect(setValues.mock.calls[0][0].description).toBe('Parsed');
  });

  it('keeps the current description when the parsed one is missing', () => {
    const { form, setValues } = makeForm({ description: undefined });
    updateExpenseFormWithUploadResult(collective, form, [makeResult({ description: null })]);
    expect(setValues.mock.calls[0][0].description).toBeUndefined();
  });

  it('does not override an existing description', () => {
    const { form, setValues } = makeForm({ description: 'Mine' });
    updateExpenseFormWithUploadResult(collective, form, [makeResult({ description: 'Parsed' })]);
    expect(setValues.mock.calls[0][0].description).toBe('Mine');
  });
});
