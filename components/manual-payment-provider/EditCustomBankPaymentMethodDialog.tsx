import React from 'react';
import { useMutation } from '@apollo/client';
import { Formik } from 'formik';
import { FormattedMessage, useIntl } from 'react-intl';

import { getAccountReferenceInput } from '@/lib/collective';
import type {
  Account,
  CreateManualPaymentProviderMutation,
  CreateManualPaymentProviderMutationVariables,
  EditCollectiveBankTransferHostQuery,
  EditCollectiveBankTransferHostQueryVariables,
  ManualPaymentProviderFieldsFragment,
  UpdateManualPaymentProviderMutation,
  UpdateManualPaymentProviderMutationVariables,
} from '@/lib/graphql/types/v2/graphql';
import { ManualPaymentProviderType } from '@/lib/graphql/types/v2/graphql';

import { InputGroup } from '@/components/ui/Input';

import {
  BalanceAccountingCategoryPicker,
  getBalanceAccountingCategoryOption,
} from '../accounting/BalanceAccountingCategoryPicker';
import {
  createManualPaymentProviderMutation,
  editCollectiveBankTransferHostQuery,
  updateManualPaymentProviderMutation,
} from '../edit-collective/sections/receive-money/gql';
import PayoutBankInformationForm from '../expenses/PayoutBankInformationForm';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Label } from '../ui/Label';
import { useToast } from '../ui/useToast';

import {
  DEFAULT_REFERENCE_TEMPLATE,
  EDIT_DIALOG_UNIFIED_VARIABLES_BANK,
  REFERENCE_TEMPLATE_MAX_LENGTH,
} from './constants';
import { CustomPaymentMethodTemplateEditor } from './CustomPaymentMethodTemplateEditor';
import {
  ManualPaymentDialogTemplateVariablesCollapsible,
  PaymentReferenceTemplatePreviewHint,
} from './ManualPaymentTemplateDialogHelpers';

type EditCustomBankPaymentMethodDialogProps = {
  open: boolean;
  onClose: () => void;
  account: Pick<Account, 'slug' | 'currency'>;
  host: EditCollectiveBankTransferHostQuery['host'];
  onSuccess?: () => void;
  manualPaymentProvider?: ManualPaymentProviderFieldsFragment;
};

const BANK_TRANSFER_DEFAULT_INSTRUCTIONS =
  '<div>To complete your contribution, please transfer the amount below using the provided bank details. Include the reference number exactly as shown to ensure your payment is matched correctly.<br><br>Your receipt will be issued automatically once the transfer is confirmed.<br><br><strong>Amount:</strong> {amount}<br><strong>Reference:</strong> {reference}<br><strong>Collective:</strong> {collective}<br><br>{account}</div>';

type FormValues = {
  name: string;
  instructions: string;
  icon: string;
  referenceTemplate: string;
  accountDetails: Record<string, unknown>;
  balanceAccountingCategory: { value: string; label: string } | null;
};

export const EditCustomBankPaymentMethodDialog = ({
  open,
  onClose,
  account,
  onSuccess,
  manualPaymentProvider,
}: EditCustomBankPaymentMethodDialogProps) => {
  const intl = useIntl();
  const { toast } = useToast();

  const [createProvider] = useMutation<
    CreateManualPaymentProviderMutation,
    CreateManualPaymentProviderMutationVariables
  >(createManualPaymentProviderMutation, {
    refetchQueries: [
      {
        query: editCollectiveBankTransferHostQuery,
        variables: { slug: account.slug } satisfies EditCollectiveBankTransferHostQueryVariables,
      },
    ],
    awaitRefetchQueries: true,
  });

  const [updateProvider] = useMutation<
    UpdateManualPaymentProviderMutation,
    UpdateManualPaymentProviderMutationVariables
  >(updateManualPaymentProviderMutation, {
    refetchQueries: [
      {
        query: editCollectiveBankTransferHostQuery,
        variables: { slug: account.slug } satisfies EditCollectiveBankTransferHostQueryVariables,
      },
    ],
    awaitRefetchQueries: true,
  });

  const initialValues: FormValues = {
    name: manualPaymentProvider?.name || '',
    instructions: manualPaymentProvider?.instructions || BANK_TRANSFER_DEFAULT_INSTRUCTIONS,
    icon: manualPaymentProvider?.icon || 'Landmark',
    referenceTemplate: manualPaymentProvider?.referenceTemplate?.trim()
      ? manualPaymentProvider.referenceTemplate
      : DEFAULT_REFERENCE_TEMPLATE,
    accountDetails: (manualPaymentProvider?.accountDetails as Record<string, unknown>) || {},
    balanceAccountingCategory: getBalanceAccountingCategoryOption(manualPaymentProvider?.balanceAccountingCategory),
  };

  const handleSubmit = async (values: FormValues, { setSubmitting }: { setSubmitting: (val: boolean) => void }) => {
    try {
      if (manualPaymentProvider) {
        // Update existing
        await updateProvider({
          variables: {
            manualPaymentProvider: { id: manualPaymentProvider.id },
            input: {
              name: values.name,
              instructions: values.instructions,
              icon: values.icon,
              accountDetails: values.accountDetails,
              balanceAccountingCategory: values.balanceAccountingCategory
                ? { id: values.balanceAccountingCategory.value }
                : null,
              referenceTemplate: values.referenceTemplate,
            },
          },
        });
      } else {
        // Create new
        await createProvider({
          variables: {
            host: getAccountReferenceInput(account)!,
            manualPaymentProvider: {
              type: ManualPaymentProviderType.BANK_TRANSFER,
              name: values.name,
              instructions: values.instructions,
              icon: values.icon,
              accountDetails: values.accountDetails,
              balanceAccountingCategory: values.balanceAccountingCategory
                ? { id: values.balanceAccountingCategory.value }
                : null,
              referenceTemplate: values.referenceTemplate,
            },
          },
        });
      }
      setSubmitting(false);
      toast({
        variant: 'success',
        message: <FormattedMessage defaultMessage="Bank transfer instructions have been updated" id="9BftpU" />,
      });
      onSuccess?.();
      onClose();
      window.scrollTo(0, 0);
    } catch (error: unknown) {
      toast({
        variant: 'error',
        message: (error instanceof Error ? error.message : null) || (
          <FormattedMessage defaultMessage="Failed to save bank transfer details" id="BankTransfer.Error" />
        ),
      });
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={open => !open && onClose()}>
      <DialogContent className="sm:max-w-xl" size="default">
        <DialogHeader>
          <DialogTitle>
            {manualPaymentProvider ? (
              <FormattedMessage id="paymentMethods.manual.edit" defaultMessage="Edit bank details" />
            ) : (
              <FormattedMessage defaultMessage="Add bank details" id="7aqY1c" />
            )}
          </DialogTitle>
        </DialogHeader>
        <Formik
          initialValues={initialValues}
          validate={values => {
            const errors: Partial<Record<keyof FormValues, string>> = {};
            if (!values.referenceTemplate || values.referenceTemplate.trim() === '') {
              errors.referenceTemplate = intl.formatMessage({
                defaultMessage: 'Payment reference template is required',
                id: 'CustomPaymentMethod.ReferenceTemplate.Required',
              });
            }
            return errors;
          }}
          onSubmit={handleSubmit}
        >
          {({ handleSubmit, setFieldTouched, errors, touched, isSubmitting, setFieldValue, dirty, values }) => (
            <form onSubmit={handleSubmit}>
              <div className="mb-2">
                <Label className="block text-sm font-bold" htmlFor="input-payment-processor-name">
                  <FormattedMessage defaultMessage="Bank Account Name" id="bTt+XL" />
                </Label>
                <p className="mt-1 mb-2 text-xs text-gray-600">
                  <FormattedMessage
                    defaultMessage="As displayed to the contributors in the payment method list"
                    id="QdKaSi"
                  />
                </p>
                <InputGroup
                  type="text"
                  id="input-payment-processor-name"
                  value={values.name}
                  className="w-full"
                  onChange={e => setFieldValue('name', e.target.value)}
                  onBlur={() => setFieldTouched('name', true)}
                  placeholder={intl.formatMessage(
                    { id: 'examples', defaultMessage: 'e.g., {examples}' },
                    { examples: 'Bank Transfer (US), Bank Transfer (EUR)' },
                  )}
                  required
                  error={Boolean(errors.name && touched.name)}
                />
                {errors.name && touched.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}
              </div>

              <div className="mt-6 border-t pt-6">
                <div className="mb-1 flex items-center justify-between">
                  <Label className="block text-sm font-bold">
                    <FormattedMessage defaultMessage="Bank Account Details" id="yyMC04" />
                  </Label>
                  {Object.keys(values.accountDetails).length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => setFieldValue('accountDetails', {})}
                      className="mb-2 h-auto py-1 text-xs"
                    >
                      <FormattedMessage defaultMessage="Reset" id="Reset" />
                    </Button>
                  )}
                </div>
                <p className="mb-4 text-xs text-gray-600">
                  <FormattedMessage
                    defaultMessage="Optional. Providing these details enables validation and allows you to use the <AccountVariable></AccountVariable> template variable in your instructions - a pre-formatted text with all the necessary bank details."
                    id="txRdqy"
                    values={{
                      AccountVariable: () => (
                        <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] text-slate-700">
                          {'{account}'}
                        </code>
                      ),
                    }}
                  />
                </p>
                <PayoutBankInformationForm
                  host={account}
                  ignoreBlockedCurrencies={true}
                  isNew={true}
                  optional={false}
                  onlyDataFields={true}
                  sectionHeaderClassName="text-sm font-medium"
                  labelClassName="text-xs"
                  errorClassName="text-xs"
                  fieldClassName="mt-4 flex-1"
                  getFieldName={fieldName => {
                    // Skip "data" prefix
                    if (fieldName === 'data') {
                      return 'accountDetails';
                    } else if (fieldName.startsWith('data.')) {
                      return `accountDetails.${fieldName.split('.').slice(1).join('.')}`;
                    } else {
                      return `__unknown_field_${fieldName}__`;
                    }
                  }}
                />
              </div>

              <div className="mt-6 border-t pt-6">
                <Label className="mb-2 block text-sm font-bold" htmlFor="bank-provider-balance-category">
                  <FormattedMessage defaultMessage="Balance / clearing account" id="7XkFoL" />
                </Label>
                <p className="mb-2 text-xs text-gray-600">
                  <FormattedMessage
                    defaultMessage="Payments received through this method will be attributed to the selected account from your chart of accounts."
                    id="T+Ilke"
                  />
                </p>
                <BalanceAccountingCategoryPicker
                  hostSlug={account.slug}
                  inputId="bank-provider-balance-category"
                  value={values.balanceAccountingCategory}
                  onChange={option => setFieldValue('balanceAccountingCategory', option)}
                />
              </div>

              <div className="mt-6 border-t pt-6">
                <ManualPaymentDialogTemplateVariablesCollapsible variables={EDIT_DIALOG_UNIFIED_VARIABLES_BANK} />
              </div>

              <div className="mt-6">
                <Label className="mb-2 block text-sm font-bold" htmlFor="input-bank-payment-reference-template">
                  <FormattedMessage
                    defaultMessage="Payment reference"
                    id="CustomPaymentMethod.ReferenceTemplate.Title"
                  />
                </Label>
                <p className="mb-2 text-xs text-gray-600">
                  <FormattedMessage
                    defaultMessage="What payers enter as the transfer reference. Shown as {reference} in instructions - use characters their bank or payment app supports."
                    id="CustomPaymentMethod.ReferenceTemplate.Description"
                    values={{
                      reference: (
                        <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] text-slate-700">
                          {'{reference}'}
                        </code>
                      ),
                    }}
                  />
                </p>
                <InputGroup
                  type="text"
                  id="input-bank-payment-reference-template"
                  value={values.referenceTemplate}
                  className="w-full font-mono text-xs"
                  onChange={e => setFieldValue('referenceTemplate', e.target.value)}
                  onBlur={() => setFieldTouched('referenceTemplate', true)}
                  placeholder={DEFAULT_REFERENCE_TEMPLATE}
                  error={Boolean(errors.referenceTemplate && touched.referenceTemplate)}
                  data-cy="bank-transfer-reference-template"
                  maxLength={REFERENCE_TEMPLATE_MAX_LENGTH}
                />
                <PaymentReferenceTemplatePreviewHint
                  referenceTemplate={values.referenceTemplate}
                  previewValues={{
                    amount: { valueInCents: 3000, currency: account.currency },
                    collectiveSlug: 'example-collective',
                    collectiveName: 'Example Collective',
                    OrderId: 76400,
                    accountDetails: values.accountDetails,
                  }}
                />
                {errors.referenceTemplate && touched.referenceTemplate && (
                  <p className="mt-1 text-sm text-red-600">{errors.referenceTemplate}</p>
                )}
              </div>

              <div className="mt-6">
                <Label className="mb-2 block text-sm font-bold">
                  <FormattedMessage
                    id="paymentMethods.manual.instructions.title"
                    defaultMessage="Define instructions"
                  />
                </Label>
                <p className="mb-2 text-xs text-gray-600">
                  <FormattedMessage
                    defaultMessage="Rich text instructions for contributors. Use the variables from the section above."
                    id="CustomPaymentMethod.Instructions.IntroAboveVariables"
                  />
                </p>
                <CustomPaymentMethodTemplateEditor
                  value={values.instructions}
                  onChange={value => setFieldValue('instructions', value)}
                  referenceTemplate={values.referenceTemplate}
                  data-cy="bank-transfer-instructions-editor"
                  values={{
                    amount: { valueInCents: 3000, currency: account.currency },
                    collectiveSlug: 'example-collective',
                    collectiveName: 'Example Collective',
                    OrderId: 76400,
                    accountDetails: values.accountDetails,
                  }}
                />
              </div>

              <DialogFooter className="mt-6">
                <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
                  <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || !dirty || Object.keys(errors).length > 0}
                  loading={isSubmitting}
                >
                  <FormattedMessage id="save" defaultMessage="Save" />
                </Button>
              </DialogFooter>
            </form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
};
