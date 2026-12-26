import '@testing-library/jest-dom';

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FormikContext, useFormikContext } from 'formik';
import { get } from 'lodash-es';

import { withRequiredProviders } from '../../../test/providers';

import { payoutMethod } from '../testing/expense-form-fixtures';

import { NewPayoutMethodOption, PayoutMethodFormContent, PayoutMethodRadioGroupItem } from './PayoutMethodSection';

// Stand-in for the real payout method form: shows the host it gets and binds one input to the field it edits
jest.mock('../../expenses/PayoutMethodForm', () => {
  const { FormField } = jest.requireActual('../../FormField');
  const MockPayoutMethodForm = ({ fieldsPrefix, host }: any) => {
    const { values, setFieldValue } = useFormikContext<Record<string, unknown>>();
    const name = `${fieldsPrefix}.data.accountHolderName`;
    return (
      <div>
        <span data-testid="payout-method-form-host">{host ? host.slug : 'NONE'}</span>
        <input
          data-testid="account-holder-name"
          value={(get(values, name) as string) || ''}
          onChange={e => setFieldValue(name, e.target.value)}
        />
        <FormField name={`${fieldsPrefix}.data.details.address.city`} label="City" />
      </div>
    );
  };
  return { __esModule: true, default: MockPayoutMethodForm, validatePayoutMethod: () => ({}) };
});
jest.mock('../PayoutMethodDetails', () => ({ PayoutMethodDetailsContainer: () => null }));
jest.mock('../../ModalContext', () => ({ useModal: () => ({ showConfirmationModal: jest.fn() }) }));
const mockLoggedInUser: { current: { isAdminOfCollective: () => boolean } | null } = {
  current: { isAdminOfCollective: () => true },
};
jest.mock('@/lib/hooks/useLoggedInUser', () => ({
  __esModule: true,
  default: () => ({ LoggedInUser: mockLoggedInUser.current }),
}));
const mockToast = jest.fn();
jest.mock('../../ui/useToast', () => ({
  ...jest.requireActual('../../ui/useToast'),
  useToast: () => ({ toast: mockToast }),
}));

const payee = { id: 'user-1', slug: 'jane', name: 'Jane', legalName: 'Jane', type: 'INDIVIDUAL' };

const buildPayoutMethod = (accountHolderName: string) => ({
  id: 'pm-1',
  type: 'BANK_ACCOUNT',
  name: 'Bank',
  isSaved: true,
  canBeEdited: true,
  canBeDeleted: true,
  data: { currency: 'EUR', accountHolderName, type: 'iban', details: { IBAN: 'X' } },
});

const buildActions = () => ({
  savePayoutMethod: jest.fn().mockResolvedValue('pm-2'),
  selectConnectedPayoutMethod: jest.fn(),
  removePayoutMethod: jest.fn(),
  updateLegalName: jest.fn(),
});

const Card = ({ subContent, children }: any) => (
  <div>
    {children}
    {subContent}
  </div>
);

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

const host = { id: 'host-1', slug: 'host-with-wise', name: 'Host', transferwise: { availableCurrencies: [] } };

const buildContentProps = (overrides: Record<string, unknown> = {}) =>
  ({
    setFieldTouched: jest.fn(),
    setFieldValue: jest.fn(),
    initialLoading: false,
    actions: buildActions(),
    isSubmitting: false,
    payeeSlug: 'jane',
    payoutMethodId: 'pm-1',
    expenseTypeOption: 'INVOICE',
    account: { id: 'col-1', slug: 'col', host },
    host,
    payee,
    payoutMethods: [buildPayoutMethod('Jane')],
    newPayoutMethodTypes: [],
    recentlySubmittedExpenses: null,
    isAdminOfPayee: true,
    isAdminOfPayeeHost: false,
    loggedInAccount: payee,
    expense: null,
    isPaypalConnectEnabled: false,
    ...overrides,
  }) as unknown as React.ComponentProps<typeof PayoutMethodFormContent>;

describe('PayoutMethodFormContent', () => {
  it('passes the expense host to the form that edits a payout method', () => {
    render(withRequiredProviders(<PayoutMethodFormContent {...buildContentProps()} />));
    fireEvent.click(screen.getByTitle('Edit payout method'));
    expect(screen.getByTestId('payout-method-form-host')).toHaveTextContent('host-with-wise');
  });

  describe('when the API rejected the payout method details on submission', () => {
    const payoutMethodSubmissionError = {
      payoutMethodId: 'pm-1',
      message: 'Wise: Validation error: Please enter a city.',
      fields: [{ path: 'address.city', message: 'Please enter a city.' }],
    };

    it('opens the payout method editor, explains the error and flags the rejected field', async () => {
      render(
        withRequiredProviders(<PayoutMethodFormContent {...buildContentProps({ payoutMethodSubmissionError })} />),
      );

      // The editor is open, without clicking "Edit"
      expect(screen.getByTestId('account-holder-name')).toBeInTheDocument();
      expect(screen.getByText(/could not be submitted because of the payout method details/)).toBeInTheDocument();
      expect(screen.getByText('Wise: Validation error: Please enter a city.')).toBeInTheDocument();

      await waitFor(() => expect(screen.getByText('Please enter a city.')).toBeInTheDocument());
      expect(document.activeElement).toBe(
        document.getElementById('input-editingPayoutMethod.data.details.address.city'),
      );
    });

    it('keeps the server error until the rejected field changes', async () => {
      render(
        withRequiredProviders(<PayoutMethodFormContent {...buildContentProps({ payoutMethodSubmissionError })} />),
      );
      await waitFor(() => expect(screen.getByText('Please enter a city.')).toBeInTheDocument());

      // Editing another field re-validates the form, which must not drop the server error
      fireEvent.change(screen.getByTestId('account-holder-name'), { target: { value: 'Jane Doe' } });
      await waitFor(() => expect(screen.getByTestId('account-holder-name')).toHaveValue('Jane Doe'));
      expect(screen.getByText('Please enter a city.')).toBeInTheDocument();

      fireEvent.change(document.getElementById('input-editingPayoutMethod.data.details.address.city')!, {
        target: { value: 'Paris' },
      });
      await waitFor(() => expect(screen.queryByText('Please enter a city.')).not.toBeInTheDocument());
    });

    it('clears the error once the payout method is saved', async () => {
      const setStatus = jest.fn();
      const actions = buildActions();
      render(
        withRequiredProviders(
          <PayoutMethodFormContent {...buildContentProps({ payoutMethodSubmissionError, setStatus, actions })} />,
        ),
      );
      fireEvent.click(screen.getByText('Save'));
      await waitFor(() => expect(actions.savePayoutMethod).toHaveBeenCalled());
      await waitFor(() => expect(setStatus).toHaveBeenCalledWith(undefined));
    });

    it('leaves the other payout methods alone', () => {
      render(
        withRequiredProviders(
          <PayoutMethodFormContent
            {...buildContentProps({
              payoutMethodSubmissionError: { ...payoutMethodSubmissionError, payoutMethodId: 'pm-2' },
            })}
          />,
        ),
      );
      expect(screen.queryByTestId('account-holder-name')).not.toBeInTheDocument();
      expect(screen.queryByText(/could not be submitted because of the payout method details/)).not.toBeInTheDocument();
    });
  });
});

describe('PayoutMethodRadioGroupItem', () => {
  const renderItem = (payoutMethod: any, actions: any) =>
    withRequiredProviders(
      <PayoutMethodRadioGroupItem
        {...({
          payoutMethod,
          payee,
          payeeSlug: 'jane',
          isChecked: true,
          isEditable: true,
          actions,
          Component: Card,
        } as unknown as React.ComponentProps<typeof PayoutMethodRadioGroupItem>)}
      />,
    );

  it('discards the edits on Cancel', () => {
    render(renderItem(buildPayoutMethod('Alice'), buildActions()));
    fireEvent.click(screen.getByTitle('Edit payout method'));
    fireEvent.change(screen.getByTestId('account-holder-name'), { target: { value: 'Mallory' } });
    fireEvent.click(screen.getByText('Cancel'));
    fireEvent.click(screen.getByTitle('Edit payout method'));
    expect(screen.getByTestId('account-holder-name')).toHaveValue('Alice');
  });

  it('starts editing from the latest payout method data', async () => {
    const actions = buildActions();
    const { rerender } = render(renderItem(buildPayoutMethod('Alice'), actions));
    rerender(renderItem(buildPayoutMethod('Bob'), actions));
    fireEvent.click(screen.getByTitle('Edit payout method'));
    expect(screen.getByTestId('account-holder-name')).toHaveValue('Bob');
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(actions.savePayoutMethod).toHaveBeenCalled());
    expect(actions.savePayoutMethod.mock.calls[0][0].data.accountHolderName).toBe('Bob');
  });
});

describe('PayoutMethodFormContent when logged out', () => {
  const hostedPayee = {
    id: 'collective-1',
    slug: 'a-collective',
    name: 'A Collective',
    legalName: 'A Collective',
    type: 'COLLECTIVE',
    host: { id: 'host-1', slug: 'host-with-wise' },
  };
  // A payout method without currency triggers the "Missing currency" warning
  const methodWithoutCurrency = { ...buildPayoutMethod('A Collective'), data: { accountHolderName: 'A Collective' } };

  afterEach(() => {
    mockLoggedInUser.current = { isAdminOfCollective: () => true };
  });

  it('shows the payout method warnings to an admin of the payee host', () => {
    render(
      withRequiredProviders(
        <PayoutMethodFormContent
          {...buildContentProps({
            payee: hostedPayee,
            payeeSlug: 'a-collective',
            payoutMethods: [methodWithoutCurrency],
          })}
        />,
      ),
    );
    expect(screen.getByText('Missing currency')).toBeInTheDocument();
  });

  it('does not crash, and hides the warnings, when there is no logged in user', () => {
    mockLoggedInUser.current = null;
    render(
      withRequiredProviders(
        <PayoutMethodFormContent
          {...buildContentProps({
            payee: hostedPayee,
            payeeSlug: 'a-collective',
            payoutMethods: [methodWithoutCurrency],
          })}
        />,
      ),
    );
    expect(screen.getByRole('radio', { name: /Bank/ })).toBeInTheDocument();
    expect(screen.queryByText('Missing currency')).not.toBeInTheDocument();
  });
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const renderNewPayoutMethodOption = (form: any) =>
  withRequiredProviders(
    <FormikContext.Provider value={form}>
      <NewPayoutMethodOption {...NewPayoutMethodOption.getFormProps(form)} />
    </FormikContext.Provider>,
  );

describe('NewPayoutMethodOption', () => {
  beforeEach(() => mockToast.mockClear());

  it('flags the discrepancy reason without erroring when it is the only validation error', async () => {
    const setFieldTouched = jest.fn();
    const validateForm = jest.fn().mockResolvedValue({ payoutMethodNameDiscrepancyReason: 'Required' });
    const baseForm = buildForm({ isHostAdmin: true });
    const form = {
      ...baseForm,
      options: { ...baseForm.options, payee, loggedInAccount: payee, host: null },
      validateForm,
      setFieldTouched,
      actions: buildActions(),
    };
    render(renderNewPayoutMethodOption(form));
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(setFieldTouched).toHaveBeenCalledWith('payoutMethodNameDiscrepancyReason'));
    expect(mockToast).not.toHaveBeenCalled();
  });
});
