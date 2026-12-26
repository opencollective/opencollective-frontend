import React from 'react';
import { render } from '@testing-library/react';
import { Formik } from 'formik';

import { withRequiredProviders } from '../../test/providers';

import PayoutMethodForm from './PayoutMethodForm';

const renderForm = (payoutMethod: React.ComponentProps<typeof PayoutMethodForm>['payoutMethod']) =>
  render(
    withRequiredProviders(
      <Formik initialValues={{ data: { currency: 'USD' } }} onSubmit={jest.fn()}>
        <PayoutMethodForm payoutMethod={payoutMethod} />
      </Formik>,
    ),
  );

describe('PayoutMethodForm', () => {
  it('renders a payout method without data', () => {
    renderForm({ type: 'OTHER' } as React.ComponentProps<typeof PayoutMethodForm>['payoutMethod']);
    expect(document.querySelector('[data-cy="payout-other-info"]')).toBeInTheDocument();
  });
});
