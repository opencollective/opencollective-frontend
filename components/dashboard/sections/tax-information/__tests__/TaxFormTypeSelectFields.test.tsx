import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { withRequiredProviders } from '../../../../../test/providers';

import { SubmitterType, TaxFormType } from '../common';
import { TaxFormTypeSelectFields } from '../TaxFormTypeSelectFields';

const renderFields = (props: Partial<React.ComponentProps<typeof TaxFormTypeSelectFields>> = {}) => {
  const onChange = jest.fn();
  render(
    withRequiredProviders(
      <TaxFormTypeSelectFields
        values={{ formType: null, isUSPersonOrEntity: null, submitterType: null }}
        onChange={onChange}
        {...props}
      />,
    ),
  );
  return { onChange };
};

describe('TaxFormTypeSelectFields', () => {
  it('only asks about the submitter type once the US person question is answered', () => {
    renderFields();
    expect(screen.queryByText('An individual person')).not.toBeInTheDocument();
  });

  it.each([
    [true, SubmitterType.Individual, TaxFormType.W9],
    [true, SubmitterType.Business, TaxFormType.W9],
    [false, SubmitterType.Individual, TaxFormType.W8_BEN],
    [false, SubmitterType.Business, TaxFormType.W8_BEN_E],
  ])('picks the right form (US person: %s, submitter: %s → %s)', (isUSPersonOrEntity, submitterType, formType) => {
    const { onChange } = renderFields({ values: { formType: null, isUSPersonOrEntity, submitterType: null } });
    fireEvent.click(
      screen.getByRole('button', {
        name: submitterType === SubmitterType.Individual ? 'An individual person' : 'A business or entity',
      }),
    );
    expect(onChange).toHaveBeenCalledWith({ isUSPersonOrEntity, submitterType, formType });
  });

  it('picks the W-9 as soon as the submitter is a US person', () => {
    const { onChange } = renderFields();
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    expect(onChange).toHaveBeenCalledWith({ isUSPersonOrEntity: true, submitterType: null, formType: TaxFormType.W9 });
  });

  it('waits for the submitter type before picking a form for non-US persons', () => {
    const { onChange } = renderFields();
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(onChange).toHaveBeenCalledWith({ isUSPersonOrEntity: false, submitterType: null, formType: null });
  });

  it('switches form when the US person answer changes', () => {
    const { onChange } = renderFields({
      values: { formType: TaxFormType.W9, isUSPersonOrEntity: true, submitterType: SubmitterType.Business },
    });
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(onChange).toHaveBeenCalledWith({
      isUSPersonOrEntity: false,
      submitterType: SubmitterType.Business,
      formType: TaxFormType.W8_BEN_E,
    });
  });

  it('locks the US person answer when it is already on file', () => {
    renderFields({ usPersonLocked: true, values: { isUSPersonOrEntity: false } });
    expect(screen.getByRole('button', { name: 'Yes' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'No' })).toBeDisabled();
    expect(screen.getByText(/Your US person or entity status is already on file/)).toBeInTheDocument();
  });
});
