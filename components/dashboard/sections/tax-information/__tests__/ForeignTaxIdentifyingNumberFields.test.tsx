import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { z } from 'zod';

import { withRequiredProviders } from '../../../../../test/providers';

import { FormikZod } from '../../../../FormikZod';
import { ForeignTaxIdentifyingNumberSchema } from '../common';
import { ForeignTaxIdentifyingNumberFields } from '../ForeignTaxIdentifyingNumberFields';

// Same shape as in the W-8BEN and W-8BEN-E schemas
const schema = z
  .object({
    taxpayerIdentificationNumberForeign: z.string().max(255).optional(),
    ftinNotLegallyRequired: z.boolean(),
  })
  .and(ForeignTaxIdentifyingNumberSchema);

const renderFields = (
  initialValues = { taxpayerIdentificationNumberForeign: '', ftinNotLegallyRequired: false },
  onSubmit: jest.Mock = jest.fn(),
) => {
  render(
    withRequiredProviders(
      <FormikZod schema={schema} initialValues={initialValues} onSubmit={onSubmit}>
        {formik => (
          <form onSubmit={formik.handleSubmit} noValidate>
            <ForeignTaxIdentifyingNumberFields formik={formik} label="Non-U.S. tax ID number" />
            <button type="submit">Submit</button>
          </form>
        )}
      </FormikZod>,
    ),
  );

  return {
    onSubmit,
    input: screen.getByRole('textbox') as HTMLInputElement,
    checkbox: screen.getByRole('checkbox', { name: 'Check if FTIN not legally required' }),
    submit: () => fireEvent.click(screen.getByRole('button', { name: 'Submit' })),
  };
};

describe('ForeignTaxIdentifyingNumberFields', () => {
  it('requires the FTIN by default', () => {
    const { input, checkbox } = renderFields();
    expect(input).toBeRequired();
    expect(input).toBeEnabled();
    expect(checkbox).toHaveAttribute('aria-checked', 'false');
  });

  it('shows an error when submitting without an FTIN', async () => {
    const { submit, onSubmit } = renderFields();
    submit();
    expect(
      await screen.findByText(
        'Enter your foreign tax identifying number, or check the box below if it is not required',
      ),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits with an FTIN', async () => {
    const { input, submit, onSubmit } = renderFields();
    fireEvent.change(input, { target: { value: 'FR123456' } });
    submit();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toEqual({
      taxpayerIdentificationNumberForeign: 'FR123456',
      ftinNotLegallyRequired: false,
    });
  });

  it('clears and disables the FTIN when it is not legally required', async () => {
    const { input, checkbox, submit, onSubmit } = renderFields();
    fireEvent.change(input, { target: { value: 'FR123456' } });
    fireEvent.click(checkbox);

    await waitFor(() => expect(input).toBeDisabled());
    expect(input).toHaveValue('');
    expect(input).not.toBeRequired();
    expect(checkbox).toHaveAttribute('aria-checked', 'true');

    submit();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toEqual({
      taxpayerIdentificationNumberForeign: '',
      ftinNotLegallyRequired: true,
    });
  });

  it('clears the FTIN error when the box gets checked after a failed submit', async () => {
    const { checkbox, submit, onSubmit } = renderFields();
    submit();
    const errorMessage = 'Enter your foreign tax identifying number, or check the box below if it is not required';
    expect(await screen.findByText(errorMessage)).toBeInTheDocument();

    fireEvent.click(checkbox);
    await waitFor(() => expect(screen.queryByText(errorMessage)).not.toBeInTheDocument());
    // Let any pending validation settle, then make sure the error did not come back
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(screen.queryByText(errorMessage)).not.toBeInTheDocument();

    submit();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  });

  it('disables the FTIN while the form is submitting', async () => {
    let resolveSubmit: () => void;
    const onSubmit = jest.fn(() => new Promise<void>(resolve => (resolveSubmit = resolve)));
    const { input, submit } = renderFields(undefined, onSubmit);
    fireEvent.change(input, { target: { value: 'FR123456' } });
    submit();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(input).toBeDisabled();
    resolveSubmit!();
    await waitFor(() => expect(input).toBeEnabled());
  });

  it('enables the FTIN again when the box is unchecked', async () => {
    const { input, checkbox } = renderFields({ taxpayerIdentificationNumberForeign: '', ftinNotLegallyRequired: true });
    expect(input).toBeDisabled();
    fireEvent.click(checkbox);
    await waitFor(() => expect(input).toBeEnabled());
    expect(input).toBeRequired();
  });
});
