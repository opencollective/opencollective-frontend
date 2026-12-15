import React, { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { accountHasGST, accountHasVAT, TaxType } from '@opencollective/taxes';
import { Form, Formik } from 'formik';
import { clamp, get, isEmpty, round } from 'lodash-es';
import { AlertTriangle, ArrowLeft, CircleAlert, Lock, Plus, Unlock } from 'lucide-react';
import type { IntlShape } from 'react-intl';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import { getLegacyIdForCollective } from '../../../../lib/collective';
import { getCurrentLocalDateStr } from '../../../../lib/date-utils';
import { i18nGraphqlException } from '../../../../lib/errors';
import { requireFields } from '../../../../lib/form-utils';
import { API_V1_CONTEXT, gql } from '../../../../lib/graphql/helpers';
import type {
  Account,
  AddFundsAccountQuery,
  AddFundsAccountQueryVariables,
  AddFundsMutation,
  AddFundsMutationVariables,
  Amount,
  EditAddedFundsMutation,
  EditAddedFundsMutationVariables,
  Order,
  Tier,
  TierReferenceInput,
  TransactionReferenceInput,
} from '../../../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../../../lib/hooks/useLoggedInUser';
import { i18nTaxType } from '../../../../lib/i18n/taxes';
import { require2FAForAdmins } from '../../../../lib/policies';
import { getCollectivePageRoute } from '../../../../lib/url-helpers';
import { cn } from '@/lib/utils';

import { FormField } from '@/components/FormField';
import { InfoTooltipIcon } from '@/components/InfoTooltipIcon';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Checkbox } from '@/components/ui/Checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/Dialog';
import { Input, InputGroup } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { Textarea } from '@/components/ui/Textarea';
import { quickCreateVendorCollectivePickerOptions } from '@/components/vendors/QuickCreateVendorCollectiveOption';
import { useQuickCreateVendor } from '@/components/vendors/useQuickCreateVendor';

import { AccountHoverCard, accountHoverCardFieldsFragment } from '../../../AccountHoverCard';
import {
  BalanceAccountingCategoryPicker,
  getBalanceAccountingCategoryOption,
  useBalanceAccountingCategories,
} from '../../../accounting/BalanceAccountingCategoryPicker';
import AccountingCategorySelect from '../../../AccountingCategorySelect';
import Avatar from '../../../Avatar';
import { collectivePageQuery, getCollectivePageQueryVariables } from '../../../collective-page/graphql/queries';
import { getBudgetSectionQuery, getBudgetSectionQueryVariables } from '../../../collective-page/sections/Budget';
import CollectivePicker, { CUSTOM_OPTIONS_POSITION, DefaultCollectiveLabel } from '../../../CollectivePicker';
import CollectivePickerAsync from '../../../CollectivePickerAsync';
import Container from '../../../Container';
import FormattedMoneyAmount from '../../../FormattedMoneyAmount';
import InputAmount from '../../../InputAmount';
import Link from '../../../Link';
import LinkCollective from '../../../LinkCollective';
import MessageBox from '../../../MessageBox';
import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import StyledLink from '../../../StyledLink';
import StyledSelect from '../../../StyledSelect';
import { TaxesFormikFields, validateTaxInput } from '../../../taxes/TaxesFormikFields';
import { Span } from '../../../Text';
import { TwoFactorAuthRequiredMessage } from '../../../TwoFactorAuthRequiredMessage';
import { Button } from '../../../ui/Button';
import { TransactionsImportRowDetails } from '../transactions-imports/TransactionsImportRowDetailsAccordion';

const addFundsOrderFieldsFragment = gql`
  fragment AddFundsOrderFields on Order {
    id
    description
    memo
    processedAt
    hostFeePercent
    totalAmount {
      valueInCents
    }
    paymentProcessorFee {
      valueInCents
    }
    taxAmount {
      valueInCents
    }
    transactions {
      id
      type
      kind
      amount {
        valueInCents
      }
    }
    fromAccount {
      id
      slug
      name
    }
    toAccount {
      id
      slug
      name
      stats {
        id
        balance {
          valueInCents
        }
      }
    }
    accountingCategory {
      id
      code
      name
      kind
    }
    balanceAccountingCategory {
      id
      code
      name
      kind
    }
    tier {
      id
      legacyId
      slug
      name
    }
  }
`;

const addFundsMutation = gql`
  mutation AddFunds(
    $fromAccount: AccountReferenceInput!
    $account: AccountReferenceInput!
    $tier: TierReferenceInput
    $amount: AmountInput!
    $paymentProcessorFee: AmountInput
    $description: String!
    $memo: String
    $processedAt: DateTime
    $hostFeePercent: Float!
    $invoiceTemplate: String
    $tax: TaxInput
    $accountingCategory: AccountingCategoryReferenceInput
    $balanceAccountingCategory: AccountingCategoryReferenceInput
    $transactionsImportRow: TransactionsImportRowReferenceInput
  ) {
    addFunds(
      account: $account
      fromAccount: $fromAccount
      amount: $amount
      paymentProcessorFee: $paymentProcessorFee
      description: $description
      memo: $memo
      processedAt: $processedAt
      hostFeePercent: $hostFeePercent
      tier: $tier
      invoiceTemplate: $invoiceTemplate
      tax: $tax
      accountingCategory: $accountingCategory
      balanceAccountingCategory: $balanceAccountingCategory
      transactionsImportRow: $transactionsImportRow
    ) {
      id
      ...AddFundsOrderFields
    }
  }
  ${addFundsOrderFieldsFragment}
`;

const editAddedFundsMutation = gql`
  mutation EditAddedFunds(
    $order: OrderReferenceInput!
    $fromAccount: AccountReferenceInput!
    $account: AccountReferenceInput!
    $tier: TierReferenceInput
    $amount: AmountInput!
    $paymentProcessorFee: AmountInput
    $description: String!
    $memo: String
    $processedAt: DateTime
    $hostFeePercent: Float!
    $invoiceTemplate: String
    $tax: TaxInput
    $accountingCategory: AccountingCategoryReferenceInput
    $balanceAccountingCategory: AccountingCategoryReferenceInput
  ) {
    editAddedFunds(
      order: $order
      account: $account
      fromAccount: $fromAccount
      amount: $amount
      paymentProcessorFee: $paymentProcessorFee
      description: $description
      memo: $memo
      processedAt: $processedAt
      hostFeePercent: $hostFeePercent
      tier: $tier
      invoiceTemplate: $invoiceTemplate
      tax: $tax
      accountingCategory: $accountingCategory
      balanceAccountingCategory: $balanceAccountingCategory
    ) {
      id
      ...AddFundsOrderFields
    }
  }
  ${addFundsOrderFieldsFragment}
`;

const addFundsTierFieldsFragment = gql`
  fragment AddFundsTierFields on Tier {
    id
    slug
    legacyId
    name
  }
`;

// `Event` has every field `AddFundsAccount` selects, the ones other account types don't have are `undefined`
type AddFundsQueryAccount = Extract<NonNullable<AddFundsAccountQuery['account']>, { __typename?: 'Event' }>;

const addFundsAccountQueryHostFieldsFragment = gql`
  fragment AddFundsAccountQueryHostFields on Host {
    id
    type
    legacyId
    slug
    name
    settings
    plan {
      id
      hostFees
    }
    policies {
      id
      REQUIRE_2FA_FOR_ADMINS
    }
    allowAddFundsFromAllAccounts
    vendors(forAccount: { slug: $slug }) {
      nodes {
        id
        slug
        name
        type
        description
        imageUrl(height: 64)
      }
    }
    orderAccountingCategories: accountingCategories(kind: [CONTRIBUTION, ADDED_FUNDS]) {
      nodes {
        id
        code
        name
        friendlyName
        kind
        appliesTo
      }
    }
  }
`;

const addFundsAccountQuery = gql`
  query AddFundsAccount($slug: String!) {
    account(slug: $slug) {
      id
      legacyId
      type
      isHost
      name
      slug
      currency
      settings
      ...AccountHoverCardFields
      ... on Organization {
        tiers {
          nodes {
            id
            ...AddFundsTierFields
          }
        }
        host {
          ...AddFundsAccountQueryHostFields
        }
      }
      ... on AccountWithParent {
        parent {
          id
          slug
          name
          imageUrl
          type
          settings
          ...AccountHoverCardFields

          childrenAccounts {
            nodes {
              id
              slug
              name
              imageUrl
              type
            }
          }
        }
      }
      childrenAccounts {
        nodes {
          id
          slug
          name
          imageUrl
          type
        }
      }
      ... on Host {
        ...AddFundsAccountQueryHostFields
      }
      ... on AccountWithHost {
        addedFundsHostFeePercent: hostFeePercent(paymentMethodType: HOST)
        host {
          ...AddFundsAccountQueryHostFields
        }
      }
      ... on AccountWithContributions {
        tiers {
          nodes {
            id
            ...AddFundsTierFields
          }
        }
      }
    }
  }
  ${addFundsTierFieldsFragment}
  ${addFundsAccountQueryHostFieldsFragment}
  ${accountHoverCardFieldsFragment}
`;

type FundDetails = {
  showSuccessModal?: boolean;
  fundAmount?: number;
  taxAmount?: Amount | null;
  hostFeePercent?: number | null;
  paymentProcessorFee?: Amount;
  taxes?: any[];
  description?: string | null;
  memo?: string | null;
  processedAt?: string;
  source?: any;
  tier?: Tier | null;
};

type AddFundsFormValues = {
  amount: number;
  fromAccount: Account;
  description: string;
  processedAt: string;
  account?: Account;
  paymentProcessorFee?: number;
  hostFeePercent?: number;
  memo?: string;
  tier?: TierReferenceInput;
  tax?: any;
  transactionsImportRow?: TransactionReferenceInput | null;
  invoiceTemplate?: { value: string };
  accountingCategory?: { id: string };
  balanceAccountingCategory?: { value: string; label: string } | null;
  hasHostFee?: boolean;
  hasPaymentProcessorFee?: boolean;
};

/** The account picked in one of the pickers */
type PickedAccount = Pick<Account, 'slug' | 'name'>;

type ReceiptTemplateOption = { value: string; label: string };

// The required fields start empty (`null`) and are checked by `validate` before submitting
const getInitialValues = (values: Partial<AddFundsFormValues>) =>
  ({
    amount: null,
    paymentProcessorFee: null,
    hostFeePercent: null,
    description: '',
    memo: null,
    processedAt: getCurrentLocalDateStr(),
    fromAccount: null,
    tier: null,
    tax: null,
    hasHostFee: !!values.hostFeePercent,
    hasPaymentProcessorFee: !!values.paymentProcessorFee,
    ...values,
  }) as AddFundsFormValues;

// Each required field says what is missing, rather than a repeated "This field is required"
const requiredFieldMessages = defineMessages({
  fromAccount: { defaultMessage: 'Select the source of the funds.', id: 'AddFundsModal.error.fromAccount' },
  amount: { defaultMessage: 'Enter the amount received.', id: 'AddFundsModal.error.amount' },
  processedAt: { defaultMessage: 'Enter the effective date.', id: 'AddFundsModal.error.processedAt' },
  description: { defaultMessage: 'Enter a description.', id: 'AddFundsModal.error.description' },
  'add-funds-confirm-checkbox': {
    defaultMessage: 'Tick this box to continue.',
    id: 'AddFundsModal.error.confirm',
  },
});

/** Required fields in the order of the form, with the id of the control to focus when one is missing */
// Inputs alone on their row take one column of the two-column grids; label, hint and error keep the full row
const ONE_COLUMN_WIDTH = 'sm:w-[calc(50%-0.5rem)]';

const REQUIRED_FIELDS: Array<[keyof typeof requiredFieldMessages, string]> = [
  ['fromAccount', 'addFunds-fromAccount'],
  ['amount', 'addFunds-amount'],
  ['processedAt', 'addFunds-processedAt'],
  ['description', 'addFunds-description'],
  ['add-funds-confirm-checkbox', 'add-funds-confirm-checkbox'],
];

const validate = (intl: IntlShape, values: AddFundsFormValues) => {
  const errors: Record<string, unknown> = {};
  const missingFields = requireFields(values, ['amount', 'fromAccount', 'description', 'processedAt']);
  for (const [field] of REQUIRED_FIELDS) {
    if (missingFields[field] || (field === 'add-funds-confirm-checkbox' && !values[field])) {
      errors[field] = intl.formatMessage(requiredFieldMessages[field]);
    }
  }
  if (values.amount && values.paymentProcessorFee && values.paymentProcessorFee > values.amount) {
    errors['paymentProcessorFee'] = intl.formatMessage({
      defaultMessage: 'The fee cannot be higher than the amount received.',
      id: 'AddFundsModal.error.paymentProcessorFee',
    });
  }
  const taxErrors = validateTaxInput(intl, values.tax, { requireTaxIdNumber: false });
  if (!isEmpty(taxErrors)) {
    errors['tax'] = taxErrors;
  }

  return errors;
};

type TaxedAccount = Parameters<typeof accountHasVAT>[0] & { host?: Parameters<typeof accountHasVAT>[1] };

const getApplicableTaxType = (collective: TaxedAccount | undefined, host: Parameters<typeof accountHasVAT>[1]) => {
  if (!collective) {
    return null;
  } else if (accountHasVAT(collective, host || collective.host)) {
    return TaxType.VAT;
  } else if (accountHasGST(host || collective.host || collective)) {
    return TaxType.GST;
  }
};

// Build an account reference. Compatible with accounts from V1 and V2.
const buildAccountReference = (input: { id?: string | number }) => {
  return typeof input.id === 'string' ? { id: input.id } : { legacyId: input.id };
};

const getTiersOptions = (intl: IntlShape, tiers?: Pick<Tier, 'id' | 'legacyId' | 'name'>[]) => {
  if (!tiers) {
    return [];
  }

  return [
    {
      value: null,
      label: intl.formatMessage({ defaultMessage: 'No tier', id: 'ozkv/Y' }),
    },
    ...tiers.map(tier => ({
      value: tier,
      // The id only tells apart tiers with the same name
      label: tiers.filter(t => t.name === tier.name).length > 1 ? `${tier.name} (#${tier.legacyId})` : tier.name,
    })),
  ];
};

const checkCanAddHostFee = (account?: { id: string; host?: { id: string } | null; parent?: { id: string } | null }) => {
  // No host, or no account, no host fees
  if (!account?.host) {
    return false;
  }

  if (account.parent) {
    // No host fees for child of independent collective
    return account.host.id !== account.parent.id;
  }

  // No host fees for Host Organizations
  return account.host.id !== account.id;
};

const AddFundsModalContentWithCollective = ({
  collective,
  fundDetails,
  setFundDetails,
  handleClose,
  onSelectOtherAccount,
  initialValues,
  onSuccess,
  editOrderId,
  transactionsImportRow,
}: {
  collective: Pick<Account, 'slug'>;
  fundDetails: FundDetails;
  setFundDetails: React.Dispatch<React.SetStateAction<FundDetails>>;
  handleClose: () => void;
  onSelectOtherAccount?: () => void;
  initialValues?: Partial<AddFundsFormValues> | null;
  onSuccess?: ((order: Order) => void) | null;
  editOrderId?: string;
  transactionsImportRow?: {
    institutionAccount?: {
      id: string;
      name: string;
      balanceAccountingCategory?: { id: string; code: string; name: string } | null;
    } | null;
  } | null;
}) => {
  const intl = useIntl();
  const [isAmountLocked, setIsAmountLocked] = React.useState(Boolean(initialValues?.amount));
  const [showMemo, setShowMemo] = React.useState(Boolean(initialValues?.memo));
  // Focus the memo only when it is opened from the link, not when it comes prefilled
  const [hasRevealedMemo, setHasRevealedMemo] = React.useState(false);
  // Nothing is flagged while the form is filled for the first time: validation starts with the first submit attempt
  const [hasTriedToSubmit, setHasTriedToSubmit] = React.useState(false);
  const {
    data,
    loading,
    error: fetchAccountError,
  } = useQuery<AddFundsAccountQuery, AddFundsAccountQueryVariables>(addFundsAccountQuery, {
    variables: { slug: collective.slug },
  });
  // The query throws on a missing account, so it is never `null`
  const account = data?.account as AddFundsQueryAccount | undefined;
  const currency = account?.currency;
  // An account that is its own host is selected with the same host fields
  const host = (account?.isHost && !account.host ? account : account?.host) as
    NonNullable<AddFundsQueryAccount['host']> | undefined;
  // The tax helpers read host fields selected by the query
  const applicableTax = getApplicableTaxType(account, host as Parameters<typeof getApplicableTaxType>[1]);
  const isEdit = Boolean(editOrderId);

  const { createVendorFromSearch, isCreatingVendor } = useQuickCreateVendor({
    // The hook reads host fields selected by the query
    host: host as Parameters<typeof useQuickCreateVendor>[0]['host'],
    canBeUsedWithAccounts: collective?.slug ? [{ slug: collective.slug }] : [],
  });

  const [submitAddFunds, { error: fundError, loading: isLoading, reset: resetSubmitError }] = useMutation<
    // One of the two mutations is used, depending on `isEdit`
    Partial<AddFundsMutation & EditAddedFundsMutation>,
    AddFundsMutationVariables | EditAddedFundsMutationVariables
  >(isEdit ? editAddedFundsMutation : addFundsMutation, {
    refetchQueries: [
      {
        query: getBudgetSectionQuery(true, false),
        variables: getBudgetSectionQueryVariables(
          collective.slug,
          false,
          host as Parameters<typeof getBudgetSectionQueryVariables>[2],
          account?.isHost,
        ),
      },
      {
        query: collectivePageQuery,
        context: API_V1_CONTEXT,
        variables: getCollectivePageQueryVariables(collective.slug),
      },
    ],
    awaitRefetchQueries: true,
  });

  // Tiers are database rows, never `null`
  const tiersNodes = get(data, 'account.tiers.nodes') as Pick<Tier, 'id' | 'legacyId' | 'name'>[] | undefined;
  const tiersOptions = React.useMemo(() => getTiersOptions(intl, tiersNodes), [intl, tiersNodes]);
  const balanceCategories = useBalanceAccountingCategories(host?.slug, { accountSlug: account?.slug });
  const matchedBankAccountCategory = transactionsImportRow?.institutionAccount?.balanceAccountingCategory;

  // From the Collective page we pass collective as API v1 objects
  // From the Host dashboard we pass collective as API v2 objects
  const canAddHostFee = checkCanAddHostFee(account);
  const hostFeePercent = account?.addedFundsHostFeePercent;
  // Accounts that can be charged have a host, and so the query returns their host fee
  const defaultHostFeePercent = canAddHostFee ? (hostFeePercent as number) : 0;
  const receiptTemplates = host?.settings?.invoice?.templates;

  const toCollective = account?.parent ? account.parent : account;
  const accountOptions = toCollective?.childrenAccounts?.nodes || [];

  const receiptTemplateTitles: ReceiptTemplateOption[] = [];
  if (receiptTemplates?.default?.title?.length > 0) {
    receiptTemplateTitles.push({
      value: 'default',
      label: receiptTemplates?.default?.title,
    });
  }
  if (receiptTemplates?.alternative?.title?.length > 0) {
    receiptTemplateTitles.push({ value: 'alternative', label: receiptTemplates?.alternative?.title });
  }

  if (loading) {
    return (
      <div className="space-y-8 px-10 py-8">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    );
  } else if (fetchAccountError) {
    return (
      <div className="px-10 pt-4 pb-6">
        <MessageBoxGraphqlError error={fetchAccountError} />
      </div>
    );
  }

  return (
    <Formik
      initialValues={getInitialValues({
        hostFeePercent: defaultHostFeePercent,
        // The form is typed with the schema `Account`, it reads fields selected by the query
        account: account as AddFundsQueryAccount & Account,
        ...(matchedBankAccountCategory
          ? { balanceAccountingCategory: getBalanceAccountingCategoryOption(matchedBankAccountCategory) }
          : {}),
        ...initialValues,
      })}
      enableReinitialize={true}
      validateOnChange={hasTriedToSubmit}
      validateOnBlur={hasTriedToSubmit}
      validate={values => validate(intl, values)}
      onSubmit={async (values, formik) => {
        if (!fundDetails.showSuccessModal) {
          const defaultInvoiceTemplate = receiptTemplateTitles.length > 0 ? receiptTemplateTitles[0].value : null;
          const result = await submitAddFunds({
            variables: {
              ...values,
              // An emptied field falls back to the default, as the summary shows
              hostFeePercent: isNaN(values.hostFeePercent as number) ? defaultHostFeePercent : values.hostFeePercent,
              amount: { valueInCents: values.amount, currency },
              paymentProcessorFee: values.paymentProcessorFee
                ? { valueInCents: values.paymentProcessorFee, currency }
                : null,
              platformTip: { valueInCents: 0 },
              fromAccount: buildAccountReference(values.fromAccount),
              account: buildAccountReference(values.account),
              tier: !values.tier ? null : { id: values.tier.id },
              invoiceTemplate: values.invoiceTemplate?.value || defaultInvoiceTemplate,
              processedAt: values.processedAt ? new Date(values.processedAt) : null,
              tax: values.tax,
              accountingCategory: values.accountingCategory ? { id: values.accountingCategory.id } : null,
              balanceAccountingCategory: values.balanceAccountingCategory
                ? { id: values.balanceAccountingCategory.value }
                : null,
              ...(isEdit && { order: { id: editOrderId } }),
              // All form values are spread, the API receives the variables the mutation declares
            } as AddFundsMutationVariables | EditAddedFundsMutationVariables,
          });

          // The consumers below are typed with the schema `Order`, the mutations select the fields they read
          const resultOrder = (result.data!.addFunds || result.data!.editAddedFunds) as NonNullable<
            AddFundsMutation['addFunds']
          > &
            Order;

          if (!isEdit) {
            setFundDetails({
              showSuccessModal: true,
              fundAmount: values.amount,
              taxAmount: resultOrder.taxAmount,
              hostFeePercent: resultOrder.hostFeePercent,
              paymentProcessorFee: resultOrder.transactions.find(
                // Transactions of an order are database rows, never `null`
                t => t!.kind === 'PAYMENT_PROCESSOR_FEE' && t!.type === 'DEBIT',
              )?.amount,
              taxes: values.tax ? [{ type: values.tax.type, percentage: round(values.tax.rate * 100, 2) }] : undefined,
              description: resultOrder.description,
              memo: resultOrder.memo,
              processedAt: resultOrder.processedAt,
              source: resultOrder.fromAccount,
              tier: resultOrder.tier,
            });
            /*
             * Since `enableReinitialize` is used in this form, during the second step (platform tip step)
             * the form values will be reset. The validate function in this form
             * requires `amount`, `fromAccount` and `description` so we should
             * set them as otherwise the form will not be submittable.
             */
            formik.setValues({
              amount: values.amount,
              // Added funds always have a source and a description, both required by this form
              fromAccount: resultOrder.fromAccount!,
              description: resultOrder.description!,
              processedAt: resultOrder.processedAt,
            });
          }
          onSuccess?.(resultOrder);
          if (isEdit) {
            handleClose();
          }
        } else {
          handleClose();
        }
      }}
    >
      {formik => {
        const { values, isSubmitting } = formik;
        const hostFeePercent = isNaN(values.hostFeePercent) ? defaultHostFeePercent : values.hostFeePercent;
        const taxAmount = !values.tax?.rate ? 0 : Math.round(values.amount - values.amount / (1 + values.tax.rate));
        const paymentProcessorFee = values.paymentProcessorFee || 0;
        const hostFee = Math.round((values.amount - taxAmount) * (hostFeePercent! / 100));
        const loading = isLoading || isSubmitting;
        const recipientName = values.account?.name || toCollective!.name;
        const netAmount = (values.amount || 0) - hostFee - taxAmount - paymentProcessorFee;
        // The tiers listed are those of the opened account, the API refuses them for another one
        const canPickTier = tiersOptions.length > 1 && (!values.account || values.account.slug === account?.slug);
        // What the summary under the net amount deducts from the gross amount
        const deductions = [
          {
            key: 'tax',
            amount: taxAmount,
            label: values.tax?.rate
              ? `${i18nTaxType(intl, values.tax.type, 'long')} (${round(values.tax.rate * 100, 2)}%)`
              : null,
          },
          {
            key: 'hostFee',
            amount: canAddHostFee ? hostFee : 0,
            // With a tax, the percentage applies to the amount without it
            label: taxAmount ? (
              <FormattedMessage
                id="AddFundsModal.hostFeeOfAmount"
                defaultMessage="Host fee ({percent}% of {amount})"
                values={{
                  percent: hostFeePercent || 0,
                  amount: <FormattedMoneyAmount amount={(values.amount || 0) - taxAmount} currency={currency} />,
                }}
              />
            ) : (
              `${intl.formatMessage({ id: 'HostFee', defaultMessage: 'Host fee' })} (${hostFeePercent || 0}%)`
            ),
          },
          {
            key: 'paymentProcessorFee',
            amount: paymentProcessorFee,
            label: intl.formatMessage({ id: 'contribution.paymentFee', defaultMessage: 'Payment processor fee' }),
          },
        ].filter(deduction => Boolean(deduction.amount));

        if (!fundDetails.showSuccessModal) {
          return (
            <Form
              data-cy="add-funds-form"
              className="flex flex-col"
              onChange={() => {
                // What the server refused is out of date once the form is edited
                if (fundError) {
                  resetSubmitError();
                }
              }}
              onSubmitCapture={() => {
                setHasTriedToSubmit(true);
                // Bring the first field to fix into view
                const errors = validate(intl, values);
                const firstMissing = REQUIRED_FIELDS.find(([field]) => errors[field]);
                const taxErrors = errors.tax as { rate?: string; idNumber?: string } | undefined;
                if (firstMissing) {
                  document.getElementById(firstMissing[1])?.focus();
                } else if (errors.paymentProcessorFee) {
                  document.getElementById('addFunds-paymentProcessorFee')?.focus();
                } else if (taxErrors && values.tax?.type) {
                  document.getElementById(`input-${values.tax.type}-${taxErrors.rate ? 'rate' : 'id-number'}`)?.focus();
                }
              }}
            >
              {onSelectOtherAccount && (
                <div className="flex px-10 pt-2">
                  <Button
                    type="button"
                    variant="link"
                    onClick={onSelectOtherAccount}
                    data-cy="add-funds-select-other-account"
                    className="p-0"
                  >
                    <ArrowLeft size={16} />
                    <FormattedMessage id="AddFundsModal.selectOtherAccount" defaultMessage="Select another account" />
                  </Button>
                </div>
              )}

              {/* Account names have no length limit: the row truncates. */}
              <div className="flex min-w-0 items-center gap-2 border-b px-10 pt-2 pb-5 text-sm">
                <span className="shrink-0 text-slate-600">
                  <FormattedMessage defaultMessage="To" id="To" />
                </span>
                <AccountHoverCard
                  // Rendered after loading, with the hover card fields selected by the query
                  account={toCollective as React.ComponentProps<typeof AccountHoverCard>['account']}
                  trigger={
                    <div className="flex min-w-0 items-center gap-2 font-semibold">
                      <Avatar collective={toCollective} radius={20} />
                      <span className="truncate" title={toCollective!.name ?? undefined}>
                        {toCollective!.name}
                      </span>
                    </div>
                  }
                />
              </div>

              <div className="w-full space-y-6 px-10 py-6">
                {(accountOptions.length > 0 || canPickTier) && (
                  <div
                    className={cn(
                      'grid grid-cols-1 gap-4',
                      accountOptions.length > 0 && canPickTier && 'sm:grid-cols-2',
                    )}
                  >
                    {accountOptions.length > 0 && (
                      <FormField
                        name="account"
                        htmlFor="addFunds-account"
                        label={<FormattedMessage defaultMessage="Account" id="TwyMau" />}
                      >
                        {({ form, field }) => (
                          <CollectivePicker
                            inputId={field.id}
                            data-cy="add-funds-recipient"
                            error={field.error}
                            onBlur={() => form.setFieldTouched(field.name, true)}
                            onChange={({ value }: { value: PickedAccount }) => {
                              form.setFieldValue(field.name, value);
                              if (value?.slug !== account?.slug) {
                                form.setFieldValue('tier', null);
                              }
                            }}
                            collective={values.account}
                            collectives={[toCollective, ...accountOptions]}
                            menuPortalTarget={null}
                            customOptionsPosition={CUSTOM_OPTIONS_POSITION.TOP}
                            formatOptionLabel={(
                              option: { value: PickedAccount },
                              context: Parameters<typeof DefaultCollectiveLabel>[1],
                            ) => {
                              if (option.value.slug === toCollective!.slug) {
                                return DefaultCollectiveLabel(
                                  {
                                    value: {
                                      ...option.value,
                                      name: intl.formatMessage({
                                        defaultMessage: 'Main account',
                                        id: 'AccountType.MainAccount',
                                      }),
                                    },
                                  },
                                  context,
                                );
                              }
                              return DefaultCollectiveLabel({ value: option.value }, context);
                            }}
                          />
                        )}
                      </FormField>
                    )}
                    {canPickTier && (
                      <FormField
                        name="tier"
                        htmlFor="addFunds-tier"
                        label={<FormattedMessage defaultMessage="Tier" id="b07w+D" />}
                        required={false}
                      >
                        {({ form, field }) => (
                          <StyledSelect
                            inputId={field.id}
                            data-cy="add-funds-tier"
                            error={field.error}
                            onBlur={() => form.setFieldTouched(field.name, true)}
                            onChange={({ value }) => form.setFieldValue(field.name, value)}
                            isLoading={loading}
                            options={tiersOptions}
                            isSearchable={tiersOptions.length > 10}
                            value={tiersOptions.find(option =>
                              !values.tier ? option.value === null : option.value?.id === values.tier.id,
                            )}
                          />
                        )}
                      </FormField>
                    )}
                  </div>
                )}
                <FormField
                  name="fromAccount"
                  htmlFor="addFunds-fromAccount"
                  label={<FormattedMessage defaultMessage="Received from" id="AddFundsModal.receivedFrom" />}
                  hint={
                    // Hosts that picked themselves as the source ended up with a negative balance
                    values.fromAccount && values.fromAccount.slug === host?.slug ? (
                      <span
                        role="status"
                        data-cy="add-funds-own-organization-warning"
                        className="flex items-center gap-1.5 text-yellow-800"
                      >
                        <AlertTriangle size={14} className="shrink-0" />
                        <FormattedMessage
                          defaultMessage="This is your own organization: these funds will be taken out of its balance."
                          id="AddFundsModal.fromAccount.ownOrganization"
                        />
                      </span>
                    ) : undefined
                  }
                >
                  {({ form, field }) => (
                    <div className={ONE_COLUMN_WIDTH}>
                      <CollectivePickerAsync
                        loading={isCreatingVendor}
                        inputId={field.id}
                        data-cy="add-funds-source"
                        types={host?.allowAddFundsFromAllAccounts ? ['VENDOR', 'ORGANIZATION'] : ['VENDOR']}
                        error={field.error}
                        onBlur={() => form.setFieldTouched(field.name, true)}
                        onChange={({ value }: { value: PickedAccount }) => {
                          form.setFieldValue(field.name, value);
                        }}
                        collective={values.fromAccount}
                        menuPortalTarget={null}
                        includeVendorsForHostId={host?.legacyId || undefined}
                        vendorVisibleToAccountIds={account?.legacyId ? [account.legacyId] : undefined}
                        creatable={['VENDOR']}
                        HostCollectiveId={host?.legacyId}
                        {...quickCreateVendorCollectivePickerOptions(createVendorFromSearch)}
                        formatOptionLabel={(
                          option: { value: PickedAccount },
                          context: Parameters<typeof DefaultCollectiveLabel>[1] & { context?: string },
                        ) => {
                          if (context.context === 'value') {
                            return (
                              <div className="flex items-center justify-between gap-2">
                                {DefaultCollectiveLabel(option, context)}
                                <Button
                                  type="button"
                                  variant="link"
                                  size="sm"
                                  className="p-0"
                                  onMouseDown={e => {
                                    e.stopPropagation();
                                    e.preventDefault();
                                    form.setFieldValue('fromAccount', null);
                                  }}
                                >
                                  <FormattedMessage defaultMessage="Remove" id="Remove" />
                                </Button>
                              </div>
                            );
                          }

                          return DefaultCollectiveLabel(option, context);
                        }}
                      />
                    </div>
                  )}
                </FormField>
                <FormField
                  name="amount"
                  htmlFor="addFunds-amount"
                  label={<FormattedMessage defaultMessage="Amount received" id="u6JRVj" />}
                  hint={
                    applicableTax ? (
                      <FormattedMessage
                        defaultMessage="Gross amount, {taxName} included, before fees are deducted."
                        id="AddFundsModal.amount.hintWithTax"
                        values={{ taxName: i18nTaxType(intl, applicableTax, 'short') }}
                      />
                    ) : (
                      <FormattedMessage
                        defaultMessage="Gross amount, before fees are deducted."
                        id="AddFundsModal.amount.hint"
                      />
                    )
                  }
                  required
                >
                  {({ form, field }) => (
                    <div>
                      <div className={cn('flex justify-between gap-2 [&>div]:w-full', ONE_COLUMN_WIDTH)}>
                        <InputAmount
                          id={field.id}
                          data-cy="add-funds-amount"
                          className="max-w-full"
                          currency={currency}
                          currencyDisplay="FULL"
                          error={field.error}
                          value={field.value}
                          onChange={value => form.setFieldValue(field.name, value)}
                          onBlur={() => form.setFieldTouched(field.name, true)}
                          disabled={isAmountLocked}
                        />
                        {initialValues?.amount ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-[38px]"
                            onClick={() => setIsAmountLocked(locked => !locked)}
                            disabled={initialValues.amount !== values.amount}
                            aria-label={isAmountLocked ? 'Unlock amount field' : 'Lock amount field'}
                          >
                            {isAmountLocked ? <Unlock size={18} /> : <Lock size={18} />}
                          </Button>
                        ) : null}
                      </div>
                      {initialValues?.amount ? (
                        isAmountLocked ? (
                          <span className="mt-1 text-sm text-muted-foreground">
                            <FormattedMessage defaultMessage="Unlock the field to edit the amount." id="hmdkRP" />
                          </span>
                        ) : (
                          initialValues.amount !== values.amount && (
                            <span className="mt-1 text-sm text-muted-foreground">
                              <FormattedMessage
                                defaultMessage="The initial amount was {amount}."
                                id="6hEUR9"
                                values={{
                                  amount: <FormattedMoneyAmount amount={initialValues.amount} currency={currency} />,
                                }}
                              />
                              {' - '}
                              <Button
                                variant="link"
                                size="xs"
                                className="p-0 text-sm"
                                onClick={() => {
                                  formik.setFieldValue('amount', initialValues.amount);
                                  setIsAmountLocked(true);
                                }}
                              >
                                <FormattedMessage defaultMessage="Revert" id="amT0Gh" />
                              </Button>
                            </span>
                          )
                        )
                      ) : null}
                    </div>
                  )}
                </FormField>

                <div className="divide-y rounded-lg border">
                  {canAddHostFee && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                      <Switch
                        id="hasHostFee"
                        name="hostHostFee"
                        checked={formik.values.hasHostFee}
                        onCheckedChange={checked => {
                          formik.setFieldValue('hasHostFee', checked);
                          if (!checked) {
                            formik.setFieldValue('hostFeePercent', 0);
                          } else {
                            formik.setFieldValue('hostFeePercent', defaultHostFeePercent);
                          }
                        }}
                      />
                      <label htmlFor="hasHostFee" className="min-w-40 flex-1">
                        <div className="flex items-center gap-2 text-sm font-medium">
                          <FormattedMessage defaultMessage="Host fee" id="HostFee" />
                          <InfoTooltipIcon size={14}>
                            <FormattedMessage
                              id="AddFundsModal.hostFee.tooltip"
                              defaultMessage="The default host fee percentage is set up in your host settings. The host fee is charged by the fiscal host to the collectives for the financial services provided."
                            />
                          </InfoTooltipIcon>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          <FormattedMessage
                            defaultMessage="Kept by {hostName}"
                            id="AddFundsModal.hostFee.keptBy"
                            values={{ hostName: host?.name }}
                          />
                        </div>
                      </label>
                      {formik.values.hasHostFee && (
                        <FormField name="hostFeePercent" htmlFor="addFunds-hostFeePercent" className="w-40">
                          {({ form, field }) => (
                            <InputGroup
                              id={field.id}
                              className="w-full"
                              aria-label={intl.formatMessage({ defaultMessage: 'Host fee', id: 'HostFee' })}
                              append="%"
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              placeholder={defaultHostFeePercent?.toString()}
                              value={isNaN(field.value ?? NaN) ? '' : field.value}
                              error={field.error}
                              onChange={e => form.setFieldValue(field.name, parseFloat(e.target.value))}
                              onWheel={e => {
                                // Scrolling the form must not change the value
                                e.currentTarget.blur();
                              }}
                              onBlur={e => {
                                const rounded = round(parseFloat(e.target.value), 2);
                                form.setFieldValue(field.name, isNaN(rounded) ? field.value : clamp(rounded, 0, 100));
                                form.setFieldTouched(field.name, true);
                              }}
                            />
                          )}
                        </FormField>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                    <Switch
                      id="hasPaymentProcessorFee"
                      name="hasPaymentProcessorFee"
                      checked={formik.values.hasPaymentProcessorFee}
                      onCheckedChange={checked => {
                        formik.setFieldValue('hasPaymentProcessorFee', checked);
                        if (!checked) {
                          formik.setFieldValue('paymentProcessorFee', 0);
                        }
                      }}
                    />
                    <label htmlFor="hasPaymentProcessorFee" className="min-w-40 flex-1">
                      <div className="text-sm font-medium">
                        <FormattedMessage defaultMessage="Payment processor fee" id="contribution.paymentFee" />
                      </div>
                      <div className="text-sm text-muted-foreground">
                        <FormattedMessage
                          defaultMessage="Already kept by the processor"
                          id="AddFundsModal.paymentProcessorFee.keptBy"
                        />
                      </div>
                    </label>
                    {formik.values.hasPaymentProcessorFee && (
                      <FormField
                        name="paymentProcessorFee"
                        htmlFor="addFunds-paymentProcessorFee"
                        className="w-40"
                        showError={false}
                      >
                        {({ form, field }) => (
                          <InputAmount
                            id={field.id}
                            data-cy="add-funds-paymentProcessorFee"
                            aria-label={intl.formatMessage({
                              id: 'contribution.paymentFee',
                              defaultMessage: 'Payment processor fee',
                            })}
                            currency={currency}
                            currencyDisplay="FULL"
                            error={field.error}
                            value={field.value}
                            onChange={value => form.setFieldValue(field.name, value)}
                            onBlur={() => form.setFieldTouched(field.name, true)}
                          />
                        )}
                      </FormField>
                    )}
                    {formik.values.hasPaymentProcessorFee && formik.errors.paymentProcessorFee && hasTriedToSubmit && (
                      <p role="alert" className="basis-full text-right text-sm text-red-600">
                        {formik.errors.paymentProcessorFee as string}
                      </p>
                    )}
                  </div>
                </div>

                {applicableTax && (
                  <TaxesFormikFields
                    taxType={applicableTax}
                    formik={formik}
                    formikValuePath="tax"
                    isOptional
                    dispatchDefaultValueOnMount={false}
                    labelProps={{ fontSize: '14px', fontWeight: '500' }}
                    idNumberLabelRenderer={shortTaxTypeLabel =>
                      intl.formatMessage(
                        { defaultMessage: "Source's {taxName} identifier", id: 'TNecsq' },
                        { taxName: shortTaxTypeLabel },
                      )
                    }
                  />
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField
                    name="processedAt"
                    htmlFor="addFunds-processedAt"
                    inputType="date"
                    label={
                      <span className="inline-flex items-center gap-1.5">
                        <FormattedMessage defaultMessage="Effective Date" id="Gh3Obs" />
                        <InfoTooltipIcon size={14}>
                          <FormattedMessage
                            defaultMessage="The date funds were cleared on your bank, Wise, PayPal, Stripe or any other external account holding these funds."
                            id="s3O6iq"
                          />
                        </InfoTooltipIcon>
                      </span>
                    }
                  >
                    {({ field }) => <Input data-cy="add-funds-processedAt" {...field} />}
                  </FormField>
                  {(account?.host?.orderAccountingCategories?.nodes?.length as number) > 0 && (
                    <FormField
                      name="accountingCategory"
                      htmlFor="addFunds-accountingCategory"
                      required={false}
                      label={
                        <FormattedMessage id="AddFundsModal.accountingCategory" defaultMessage="Accounting category" />
                      }
                    >
                      {({ form, field }) => (
                        <AccountingCategorySelect
                          id={field.id}
                          kind="CONTRIBUTION"
                          onChange={value => form.setFieldValue(field.name, value)}
                          // The select reads host and account fields selected by the query
                          host={host as React.ComponentProps<typeof AccountingCategorySelect>['host']}
                          account={account as React.ComponentProps<typeof AccountingCategorySelect>['account']}
                          selectedCategory={field.value}
                          allowNone={true}
                          showCode={true}
                          buttonClassName="max-w-[auto]"
                        />
                      )}
                    </FormField>
                  )}
                  {balanceCategories.hasPreview && (balanceCategories.enabled || matchedBankAccountCategory) && (
                    <FormField
                      name="balanceAccountingCategory"
                      htmlFor="addFunds-balanceAccountingCategory"
                      required={false}
                      label={<FormattedMessage defaultMessage="Received in" id="4Nv47+" />}
                    >
                      {({ form, field }) => (
                        <div data-cy="add-funds-balance-accounting-category">
                          {balanceCategories.enabled ? (
                            <BalanceAccountingCategoryPicker
                              // The picker is only enabled for an account with a host
                              hostSlug={host?.slug as string}
                              inputId={field.id}
                              value={field.value}
                              disabled={Boolean(matchedBankAccountCategory)}
                              context={{ accountSlug: form.values.account?.slug }}
                              menuPortalTarget={null}
                              onChange={value => form.setFieldValue(field.name, value)}
                            />
                          ) : (
                            matchedBankAccountCategory && (
                              <span className="rounded-lg bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-800">
                                {`${matchedBankAccountCategory.code} - ${matchedBankAccountCategory.name}`}
                              </span>
                            )
                          )}
                          {Boolean(matchedBankAccountCategory) && (
                            <p className="mt-1 text-sm text-muted-foreground">
                              <FormattedMessage
                                defaultMessage="This is set by the bank account of the matched transaction. You can change it in the bank connection settings."
                                id="blDEUf"
                              />
                            </p>
                          )}
                        </div>
                      )}
                    </FormField>
                  )}
                  {receiptTemplateTitles.length > 1 && (
                    <FormField
                      name="invoiceTemplate"
                      htmlFor="addFunds-invoiceTemplate"
                      label={<FormattedMessage defaultMessage="Choose receipt" id="cyMx/0" />}
                    >
                      {({ form, field }) => (
                        <StyledSelect
                          id={field.id}
                          options={receiptTemplateTitles}
                          defaultValue={receiptTemplateTitles[0]}
                          onChange={value => form.setFieldValue(field.name, value)}
                        />
                      )}
                    </FormField>
                  )}
                </div>
                <FormField
                  name="description"
                  htmlFor="addFunds-description"
                  label={<FormattedMessage id="Fields.description" defaultMessage="Description" />}
                  placeholder={intl.formatMessage({
                    defaultMessage: 'Shown on the public transaction',
                    id: 'AddFundsModal.description.placeholder',
                  })}
                >
                  {({ field }) => <Input data-cy="add-funds-description" {...field} />}
                </FormField>
                {showMemo || values.memo ? (
                  <FormField
                    name="memo"
                    htmlFor="addFunds-memo"
                    isPrivate
                    label={<FormattedMessage defaultMessage="Memo" id="D5NqQO" />}
                    required={false}
                  >
                    {({ field }) => (
                      <Textarea
                        data-cy="add-funds-memo"
                        autoFocus={hasRevealedMemo}
                        className="h-auto"
                        rows={2}
                        {...field}
                        placeholder={intl.formatMessage({
                          defaultMessage: 'Check number, bank reference: only host admins see this',
                          id: 'AddFundsModal.memo.placeholder',
                        })}
                        value={field.value ?? ''}
                      />
                    )}
                  </FormField>
                ) : (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="p-0"
                    data-cy="add-funds-add-memo"
                    onClick={() => {
                      setShowMemo(true);
                      setHasRevealedMemo(true);
                    }}
                  >
                    <Plus size={16} />
                    <FormattedMessage defaultMessage="Add a private memo" id="AddFundsModal.addMemo" />
                  </Button>
                )}
              </div>
              <div className="space-y-4 rounded-b-lg border-t bg-slate-50 px-10 py-5">
                {/* Reads like a receipt: what came in, each deduction, then what the account gets */}
                <div className="text-sm tabular-nums">
                  {deductions.length > 0 && (
                    <div className="mb-2 space-y-1 border-b border-slate-300 pb-2 text-muted-foreground">
                      <div className="flex justify-between gap-4">
                        <span>
                          <FormattedMessage defaultMessage="Amount received" id="u6JRVj" />
                        </span>
                        <span className="whitespace-nowrap">
                          <FormattedMoneyAmount amount={values.amount || 0} currency={currency} />
                        </span>
                      </div>
                      {deductions.map(deduction => (
                        <div key={deduction.key} className="flex justify-between gap-4">
                          <span>{deduction.label}</span>
                          <span className="whitespace-nowrap">
                            <FormattedMoneyAmount amount={-deduction.amount} currency={currency} />
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="min-w-0 truncate font-semibold">
                      <FormattedMessage
                        defaultMessage="{account} receives"
                        id="AddFundsModal.accountReceives"
                        values={{ account: recipientName }}
                      />
                    </span>
                    <span
                      className={cn(
                        'text-2xl font-bold tracking-tight whitespace-nowrap',
                        netAmount < 0 && 'text-red-600',
                      )}
                      data-cy="add-funds-net-amount"
                    >
                      <FormattedMoneyAmount amount={netAmount} currency={currency} />
                    </span>
                  </div>
                </div>
                {fundError && (
                  <Alert variant="destructive" className="bg-white" data-cy="add-funds-error">
                    <CircleAlert size={16} />
                    <AlertDescription>{i18nGraphqlException(intl, fundError)}</AlertDescription>
                  </Alert>
                )}
                <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-3">
                  <div className="min-w-0 flex-auto text-sm">
                    <FormField name="add-funds-confirm-checkbox" htmlFor="add-funds-confirm-checkbox" required>
                      {({ field }) => (
                        <div className="flex items-start gap-2">
                          <Checkbox
                            id={field.id}
                            checked={Boolean(field.value)}
                            onCheckedChange={checked => formik.setFieldValue(field.name, checked === true)}
                          />
                          <label htmlFor={field.id} className="cursor-pointer leading-snug select-none">
                            {isEdit ? (
                              <FormattedMessage
                                defaultMessage="I confirm that the existing transactions and fees will be reverted and replaced."
                                id="AddFundsModal.confirmEdit"
                              />
                            ) : (
                              <FormattedMessage
                                defaultMessage="I confirm that I am responsible for managing these funds."
                                id="AddFundsModal.confirm"
                              />
                            )}
                          </label>
                        </div>
                      )}
                    </FormField>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button onClick={handleClose} type="button" variant="outline">
                      <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
                    </Button>
                    <Button data-cy="add-funds-submit-btn" type="submit" loading={loading}>
                      {isEdit ? (
                        <FormattedMessage defaultMessage="Edit funds" id="Kbjd3f" />
                      ) : (
                        <FormattedMessage defaultMessage="Add funds" id="sx0aSl" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </Form>
          );
        } else {
          return (
            <Form className="px-10 pb-6">
              <div data-cy="funds-added" className="mt-2.5 mb-8">
                <Container>
                  <h3 className="mt-4 text-xl text-black">
                    <FormattedMessage id="AddFundsModal.FundsAdded" defaultMessage="Funds Added ✅" />
                  </h3>
                  <Container pb={2} mt={3}>
                    <FormattedMessage id="AddFundsModal.YouAdded" defaultMessage="You added:" />
                    <ul className="mt-2 list-inside list-disc pl-3 break-words">
                      <li>
                        <strong>
                          <FormattedMoneyAmount amount={fundDetails.fundAmount} currency={currency} />
                        </strong>
                      </li>
                      {fundDetails.taxAmount && (
                        <li>
                          <FormattedMessage
                            defaultMessage="Including {amount} {feeType} ({feeRate})"
                            id="9kR30C"
                            values={{
                              amount: (
                                <FormattedMoneyAmount amount={fundDetails.taxAmount.valueInCents} currency={currency} />
                              ),
                              feeType: i18nTaxType(intl, get(fundDetails.taxes, '0.type') || 'Tax', 'long'),
                              feeRate: `${get(fundDetails.taxes, '0.percentage')}%`,
                            }}
                          />
                        </li>
                      )}
                      {fundDetails.hostFeePercent ? (
                        <li>
                          <FormattedMessage
                            defaultMessage="Including {amount} {feeType} ({feeRate})"
                            id="9kR30C"
                            values={{
                              amount: (
                                <FormattedMoneyAmount
                                  currency={currency}
                                  amount={
                                    (fundDetails.fundAmount! - (fundDetails.taxAmount?.valueInCents || 0)) *
                                    (fundDetails.hostFeePercent / 100)
                                  }
                                />
                              ),
                              feeType: <FormattedMessage id="HostFee" defaultMessage="Host fee" />,
                              feeRate: `${fundDetails.hostFeePercent}%`,
                            }}
                          />
                        </li>
                      ) : null}
                      {fundDetails.paymentProcessorFee?.valueInCents ? (
                        <li>
                          <FormattedMessage
                            defaultMessage="Including {amount} {feeType}"
                            id="vK8Lti"
                            values={{
                              amount: (
                                <FormattedMoneyAmount
                                  currency={currency}
                                  amount={-fundDetails.paymentProcessorFee.valueInCents}
                                />
                              ),
                              feeType: (
                                <FormattedMessage id="contribution.paymentFee" defaultMessage="Payment processor fee" />
                              ),
                            }}
                          />
                        </li>
                      ) : null}
                      <li>
                        <FormattedMessage id="AddFundsModal.FromTheSource" defaultMessage="From the source" />{' '}
                        <strong>
                          <LinkCollective collective={fundDetails.source} />
                        </strong>
                      </li>
                      <li>
                        <FormattedMessage id="AddFundsModal.ForThePurpose" defaultMessage="For the purpose of" />{' '}
                        <strong>{fundDetails.description}</strong>
                      </li>
                      {fundDetails.processedAt && (
                        <li>
                          <Span textTransform="capitalize">
                            <FormattedMessage id="processedAt" defaultMessage="Fund received date" />
                          </Span>
                          {': '}
                          <strong>{intl.formatDate(fundDetails.processedAt, { timeZone: 'UTC' })}</strong>
                        </li>
                      )}
                      {fundDetails.tier && (
                        <li>
                          <FormattedMessage defaultMessage="For the tier" id="h+1vQB" />{' '}
                          <StyledLink
                            as={Link}
                            openInNewTab
                            href={`${getCollectivePageRoute(account)}/contribute/${fundDetails.tier.slug}-${
                              fundDetails.tier.legacyId
                            }`}
                          >
                            <strong>{fundDetails.tier.name}</strong>
                          </StyledLink>
                        </li>
                      )}
                      {fundDetails.memo && (
                        <li>
                          <FormattedMessage
                            id="withColon"
                            defaultMessage="{item}:"
                            values={{ item: <FormattedMessage defaultMessage="Memo" id="D5NqQO" /> }}
                          />
                          <p
                            className="text-black-600 border-black-200 mt-1 max-h-32 overflow-y-auto rounded border bg-neutral-50 p-2 text-xs break-words whitespace-pre-wrap"
                            data-cy="add-funds-memo"
                          >
                            {fundDetails.memo}
                          </p>
                        </li>
                      )}
                    </ul>
                  </Container>
                  <Container pb={2} mt={2}>
                    <FormattedMessage id="AddFundsModal.NeedHelp" defaultMessage="Need Help?" />{' '}
                    <StyledLink href="/support" buttonStyle="standard" buttonSize="tiny">
                      <FormattedMessage id="error.contactSupport" defaultMessage="Contact support" />
                    </StyledLink>
                  </Container>
                </Container>
              </div>
              <div className="flex justify-center gap-4">
                {!fundDetails.showSuccessModal && (
                  <Button onClick={handleClose} type="button">
                    <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
                  </Button>
                )}
                <Button type="button" onClick={handleClose} data-cy="add-platform-tip-btn" loading={loading}>
                  <FormattedMessage id="Finish" defaultMessage="Finish" />
                </Button>
              </div>
            </Form>
          );
        }
      }}
    </Formik>
  );
};

function getDefaultSelectedCollective<T>(collective: Array<T> | T): T | null {
  if (Array.isArray(collective)) {
    return collective.length === 1 ? collective[0] : null;
  } else {
    return collective;
  }
}

const AddFundsModal = ({
  collective = null,
  host = null,
  initialValues = null,
  onSuccess = null,
  transactionsImportRow = null,
  ...props
}: {
  collective: Pick<Account, 'slug' | 'name'> | Pick<Account, 'slug' | 'name'>[] | null;
  host?: Pick<Account, 'id' | 'legacyId' | 'slug' | 'policies'> | null;
  initialValues?: Partial<AddFundsFormValues> | null;
  onSuccess?: ((order: Order) => void) | null;
  transactionsImportRow?:
    | (TransactionReferenceInput &
        React.ComponentProps<typeof TransactionsImportRowDetails>['transactionsImportRow'] & {
          institutionAccount?: {
            id: string;
            name: string;
            balanceAccountingCategory?: { id: string; code: string; name: string } | null;
          } | null;
        })
    | null;
  editOrderId?: string;
  onClose: () => void;
}) => {
  const intl = useIntl();
  const { LoggedInUser } = useLoggedInUser();
  const [selectedCollective, setSelectedCollective] = useState(() => getDefaultSelectedCollective(collective));
  const [hasConfirmedCollective, setHasConfirmedCollective] = useState(Boolean(selectedCollective));
  const [fundDetails, setFundDetails] = useState<FundDetails>({});
  const handleClose = () => {
    setFundDetails({ showSuccessModal: false });
    props.onClose();
  };

  return (
    <Dialog
      open
      onOpenChange={open => {
        if (!open) {
          handleClose();
        }
      }}
    >
      <DialogContent
        className="gap-0 p-0 sm:max-w-[720px]"
        style={
          fundDetails.showSuccessModal
            ? {
                backgroundImage: "url('/static/images/platform-tip-background.png')",
                backgroundRepeat: 'no-repeat',
                backgroundSize: '100%',
                backgroundPosition: 'left 0 top 0',
              }
            : undefined
        }
      >
        <DialogHeader className="px-10 pt-7">
          <DialogTitle className="text-2xl">
            {props.editOrderId ? (
              <FormattedMessage defaultMessage="Edit funds" id="Kbjd3f" />
            ) : (
              <FormattedMessage defaultMessage="Add funds" id="sx0aSl" />
            )}
          </DialogTitle>
        </DialogHeader>

        {transactionsImportRow && (
          <TransactionsImportRowDetails transactionsImportRow={transactionsImportRow} className="mx-10 mt-4" />
        )}

        {!LoggedInUser ? (
          <div className="px-10 pt-4 pb-6">
            <MessageBox type="error" withIcon>
              <FormattedMessage defaultMessage="You need to be logged in to add funds" id="J37Qbv" />
            </MessageBox>
          </div>
        ) : require2FAForAdmins(host) && !LoggedInUser.hasTwoFactorAuth ? (
          <div className="px-10 pt-4 pb-6">
            <TwoFactorAuthRequiredMessage borderWidth={0} noTitle />
          </div>
        ) : hasConfirmedCollective ? (
          <AddFundsModalContentWithCollective
            // An account is always selected once confirmed
            collective={selectedCollective!}
            fundDetails={fundDetails}
            setFundDetails={setFundDetails}
            handleClose={handleClose}
            initialValues={initialValues}
            onSelectOtherAccount={!collective ? () => setHasConfirmedCollective(false) : undefined}
            onSuccess={onSuccess}
            transactionsImportRow={transactionsImportRow}
            {...props}
          />
        ) : !host ? (
          <div className="px-10 pt-4 pb-6">
            <MessageBox type="error" withIcon>
              <FormattedMessage defaultMessage="Host is required for adding funds" id="EGiXCI" />
            </MessageBox>
          </div>
        ) : (
          <div className="px-10 pt-4 pb-6">
            <label htmlFor="add-funds-collective-picker" className="text-sm font-medium">
              <FormattedMessage defaultMessage="Select an account to add funds to:" id="addFunds.selectCollective" />
            </label>
            {collective ? (
              <CollectivePicker
                inputId="add-funds-collective-picker"
                collectives={collective}
                collective={selectedCollective}
                mt={2}
                onChange={({ value }: { value: PickedAccount }) => {
                  setSelectedCollective(value);
                }}
              />
            ) : (
              <CollectivePickerAsync
                inputId="add-funds-collective-picker"
                customOptions={[
                  {
                    label: intl.formatMessage({ defaultMessage: 'Fiscal Host', id: 'Fiscalhost' }),
                    options: [{ value: host, label: <DefaultCollectiveLabel value={host} /> }],
                  },
                ]}
                mt={2}
                // `host` is set here, so it has an ID
                hostCollectiveIds={getLegacyIdForCollective(host) as number}
                types={['COLLECTIVE', 'PROJECT', 'EVENT', 'FUND']}
                getDefaultOptions={(buildOption: (account: PickedAccount | null) => unknown) =>
                  buildOption(selectedCollective)
                }
                onChange={({ value }: { value: PickedAccount }) => {
                  setSelectedCollective(value);
                }}
              />
            )}
            <div className="mt-8 flex justify-between gap-4">
              <Button onClick={handleClose} variant="outline" type="button">
                <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
              </Button>
              <Button onClick={() => setHasConfirmedCollective(true)} disabled={!selectedCollective}>
                <FormattedMessage defaultMessage="Continue" id="actions.continue" />
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default AddFundsModal;
