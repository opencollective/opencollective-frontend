import '@testing-library/jest-dom';

import React from 'react';
import { render, screen } from '@testing-library/react';
import { FormikContext } from 'formik';

import { withRequiredProviders } from '../../../test/providers';

import { payoutMethod } from '../testing/expense-form-fixtures';

import { PayoutMethodFormContent } from './PayoutMethodSection';

jest.mock('@/lib/hooks/useLoggedInUser', () => ({
  __esModule: true,
  default: () => ({ LoggedInUser: { isAdminOfCollective: () => true } }),
}));

// The payee as the form query returns it for a vendor without a saved payout method
const vendor = { id: 'v1', slug: 'vendor', name: 'Vendor', type: 'VENDOR', hasPayoutMethod: false, payoutMethods: [] };

const savedPayoutMethod = payoutMethod({ id: 'pm-vendor', name: 'Vendor bank' });

// The payee as the form query returns it once the vendor's payout method is saved and the form query refetched
const vendorWithPayoutMethod = { ...vendor, hasPayoutMethod: true, payoutMethods: [savedPayoutMethod] };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildForm({ isHostAdmin, payee = vendor }: { isHostAdmin: boolean; payee?: any }) {
  const payoutMethods = payee.payoutMethods;
  return {
    initialLoading: false,
    isSubmitting: false,
    setFieldValue: jest.fn(),
    setFieldTouched: jest.fn(),
    actions: {},
    values: {
      payeeSlug: 'vendor',
      payoutMethodId: payoutMethods[0]?.id ?? null,
      expenseTypeOption: 'INVOICE',
      newPayoutMethod: { data: {} },
    },
    startOptions: {},
    options: {
      payee,
      payoutMethods,
      newPayoutMethodTypes: ['BANK_ACCOUNT', 'OTHER'],
      recentlySubmittedExpenses: { nodes: [] },
      isHostAdmin,
      isAdminOfPayee: false,
      account: { id: 'acc', slug: 'acc' },
      host: { id: 'host', slug: 'host', name: 'The Host' },
    },
    registerField: jest.fn(),
    unregisterField: jest.fn(),
    getFieldMeta: () => ({}),
    getFieldProps: () => ({}),
    getFieldHelpers: () => ({}),
    errors: {},
    touched: {},
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const renderForm = (form: any) =>
  withRequiredProviders(
    <FormikContext.Provider value={form}>
      <PayoutMethodFormContent {...PayoutMethodFormContent.getFormProps(form)} />
    </FormikContext.Provider>,
  );

function renderForVendor(params: { isHostAdmin: boolean }) {
  return render(renderForm(buildForm(params)));
}

const missingPayoutMethodWarning =
  "This vendor doesn't have a saved payout method. Add one below and save it before submitting.";

describe('PayoutMethodFormContent for a vendor without a saved payout method', () => {
  it('asks host admins to save the payout method before submitting', () => {
    renderForVendor({ isHostAdmin: true });
    expect(screen.getByText(missingPayoutMethodWarning)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /New payout method/ })).toBeInTheDocument();
  });

  it('hides the warning once the vendor has a saved payout method', () => {
    const { rerender } = renderForVendor({ isHostAdmin: true });
    expect(screen.getByText(missingPayoutMethodWarning)).toBeInTheDocument();

    rerender(renderForm(buildForm({ isHostAdmin: true, payee: vendorWithPayoutMethod })));
    expect(screen.getByRole('radio', { name: /Vendor bank/ })).toBeInTheDocument();
    expect(screen.queryByText(/doesn't have a saved payout method/)).not.toBeInTheDocument();
  });

  it('tells other submitters to contact the host', () => {
    renderForVendor({ isHostAdmin: false });
    expect(screen.getByText(/please contact The Host/)).toBeInTheDocument();
    expect(screen.queryByText(/doesn't have a saved payout method/)).not.toBeInTheDocument();
  });
});
