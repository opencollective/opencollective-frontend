import React from 'react';
import { useLazyQuery, useMutation, useQuery } from '@apollo/client';
import { accountHasGST, accountHasVAT, TaxType } from '@opencollective/taxes';
import { InfoCircle } from '@styled-icons/boxicons-regular/InfoCircle';
import { Form, Formik, useFormikContext } from 'formik';
import { cloneDeep, debounce, groupBy, map, omit, pick } from 'lodash-es';
import type { IntlShape } from 'react-intl';
import { FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import { formatCurrency } from '../../../../lib/currency-utils';
import dayjs from '../../../../lib/dayjs';
import { requireFields, verifyEmailPattern } from '../../../../lib/form-utils';
import { gql } from '../../../../lib/graphql/helpers';
import type {
  CreatePendingContributionCollectiveQuery,
  CreatePendingContributionCollectiveQueryVariables,
  CreatePendingContributionModalQuery,
  CreatePendingContributionModalQueryVariables,
  CreatePendingContributionMutation,
  CreatePendingContributionMutationVariables,
  EditPendingContributionMutation,
  EditPendingContributionMutationVariables,
  OrderPageQuery,
} from '../../../../lib/graphql/types/v2/graphql';
import { AccountType } from '../../../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../../../lib/hooks/useLoggedInUser';
import formatCollectiveType from '../../../../lib/i18n/collective-type';
import { i18nPendingOrderPaymentMethodTypes } from '../../../../lib/i18n/pending-order-payment-method-type';
import { i18nTaxType } from '../../../../lib/i18n/taxes';
import { require2FAForAdmins } from '../../../../lib/policies';
import { omitDeep } from '../../../../lib/utils';
import { FEATURES, isFeatureEnabled } from '@/lib/allowed-features';

import AccountingCategorySelect from '../../../AccountingCategorySelect';
import CollectivePicker, { DefaultCollectiveLabel } from '../../../CollectivePicker';
import CollectivePickerAsync from '../../../CollectivePickerAsync';
import { confirmContributionFieldsFragment } from '../../../contributions/ConfirmContributionForm';
import FormattedMoneyAmount from '../../../FormattedMoneyAmount';
import { Box, Flex } from '../../../Grid';
import { HostBlockedAccountWarning } from '../../../HostBlockedAccountWarning';
import InputAmount from '../../../InputAmount';
import LoadingPlaceholder from '../../../LoadingPlaceholder';
import MessageBox from '../../../MessageBox';
import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import type { BaseModalProps } from '../../../ModalContext';
import StyledHr from '../../../StyledHr';
import StyledInput from '../../../StyledInput';
import StyledInputField from '../../../StyledInputField';
import StyledInputFormikField from '../../../StyledInputFormikField';
import StyledInputPercentage from '../../../StyledInputPercentage';
import StyledSelect from '../../../StyledSelect';
import StyledTextarea from '../../../StyledTextarea';
import StyledTooltip from '../../../StyledTooltip';
import { TaxesFormikFields } from '../../../taxes/TaxesFormikFields';
import { P, Span } from '../../../Text';
import { TwoFactorAuthRequiredMessage } from '../../../TwoFactorAuthRequiredMessage';
import { Button } from '../../../ui/Button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../ui/Dialog';
import { useToast } from '../../../ui/useToast';
import { vendorFieldsFragment } from '../../../vendors/queries';

const EDITABLE_FIELDS = [
  'amount',
  'platformTipAmount',
  'description',
  'expectedAt',
  'fromAccount',
  'fromAccountInfo',
  'hostFeePercent',
  'tier',
  'memo',
  'ponumber',
  'paymentMethod',
  'tax',
];

// Sentinel value for the "Pick a date" option of the expected date select
const CUSTOM_EXPECTED_AT = '__custom__';

const debouncedLazyQuery = debounce((searchFunc, variables) => {
  return searchFunc({ variables });
}, 750);

interface AmountDetailsLineProps {
  label?: React.ReactNode;
  currency: string;
  value?: number | null;
  isLargeAmount?: boolean;
}

const AmountDetailsLine = ({ label, value, currency, isLargeAmount }: AmountDetailsLineProps) => (
  <Flex justifyContent="space-between" alignItems="center">
    <Span fontSize="12px" lineHeight="18px" fontWeight="500">
      <FormattedMessage id="withColon" defaultMessage="{item}:" values={{ item: label }} />
    </Span>
    <Span fontSize={isLargeAmount ? '18px' : '12px'} lineHeight={isLargeAmount ? '27px' : '18px'} fontWeight="500">
      <FormattedMoneyAmount amount={value} currency={currency} />
    </Span>
  </Flex>
);

const createPendingContributionModalQuery = gql`
  query CreatePendingContributionModal($hostSlug: String!) {
    organization(slug: $hostSlug) {
      id
      legacyId
      type
      name
      slug
      currency
      settings
      host {
        hostFeePercent
      }
      features {
        CHARGE_HOSTING_FEES
      }

      orderAccountingCategories: accountingCategories(kind: [CONTRIBUTION, ADDED_FUNDS]) {
        nodes {
          id
          name
          friendlyName
          code
          kind
          appliesTo
        }
      }

      policies {
        id
        publicId
        REQUIRE_2FA_FOR_ADMINS
      }

      vendors {
        totalCount
        nodes {
          id
          ...VendorFields
        }
      }
    }
  }

  ${vendorFieldsFragment}
`;

const createPendingContributionModalCollectiveQuery = gql`
  query CreatePendingContributionCollective($hostSlug: String!) {
    account(slug: $hostSlug) {
      id
      legacyId
      type
      currency
      childrenAccounts {
        nodes {
          id
          type
          legacyId
          isHost
          name
          slug
          currency
          settings
          imageUrl
          ... on AccountWithContributions {
            tiers {
              nodes {
                id
                slug
                legacyId
                name
              }
            }
          }
        }
      }
      ... on AccountWithHost {
        bankTransfersHostFeePercent: hostFeePercent(paymentMethodType: MANUAL)
        host {
          id
          legacyId
          vendors(forAccount: { slug: $hostSlug }, limit: 5) {
            nodes {
              id
              slug
              name
              type
              description
              imageUrl(height: 64)
            }
          }
        }
      }
      ... on AccountWithContributions {
        tiers {
          nodes {
            id
            slug
            legacyId
            name
          }
        }
      }

      ... on AccountWithParent {
        parent {
          id
        }
      }
    }
  }
`;

const createPendingContributionMutation = gql`
  mutation CreatePendingContribution($order: PendingOrderCreateInput!) {
    createPendingOrder(order: $order) {
      legacyId
      id
      status
    }
  }
`;

const editPendingContributionMutation = gql`
  mutation EditPendingContribution($order: PendingOrderEditInput!) {
    editPendingOrder(order: $order) {
      legacyId
      id
      status
      ...ConfirmContributionFields
    }
  }
  ${confirmContributionFieldsFragment}
`;

const validate = (values: PendingOrderFormValues) => {
  const errors = requireFields(values, [
    'totalAmount.valueInCents',
    'fromAccount',
    'toAccount',
    'expectedAt',
    'fromAccountInfo.name',
    'fromAccountInfo.email',
  ]);

  verifyEmailPattern(errors, values, 'fromAccountInfo.email');
  return errors;
};

type EditedOrder = NonNullable<OrderPageQuery['order']>;

type ModalOrganization = NonNullable<CreatePendingContributionModalQuery['organization']>;

type CollectiveInfo = NonNullable<CreatePendingContributionCollectiveQuery['account']>;

type CollectiveInfoTiers = NonNullable<Extract<CollectiveInfo, { tiers?: unknown }>['tiers']>['nodes'];

// Build an account reference. Compatible with accounts from V1 and V2.
/** The edited order fields, plus the fields that only exist in the form */
type PendingOrderFormValues = Partial<Omit<EditedOrder, '__typename' | 'tax'>> &
  Partial<Omit<NonNullable<EditedOrder['pendingContributionData']>, '__typename'>> & {
    tax?:
      (Omit<NonNullable<EditedOrder['tax']>, 'id'> & { amount?: { valueInCents: number; currency: string } }) | null;
    childAccount?: EditedOrder['toAccount'];
    tier?: { id: string } | null;
    accountingCategory?: { id: string } | null;
  };

const buildAccountReference = (input: { id?: string | number }) => {
  return typeof input.id === 'string' ? { id: input.id } : { legacyId: input.id };
};

const getTiersOptions = (intl: IntlShape, tiers: CollectiveInfoTiers | undefined) => {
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
      label: `#${tier!.legacyId} - ${tier!.name}`,
    })),
  ];
};

const Field = styled(StyledInputFormikField).attrs({
  labelFontSize: '16px',
  labelFontWeight: '700',
})``;

const getApplicableTaxType = (
  collective: Parameters<typeof accountHasVAT>[0],
  host: Parameters<typeof accountHasVAT>[1],
) => {
  if (accountHasVAT(collective, host)) {
    return TaxType.VAT;
  } else if (accountHasGST(host || collective)) {
    return TaxType.GST;
  }
};

const getAmountsFromValues = (values: PendingOrderFormValues & { hostFeePercent?: number | null }) => {
  const total = values.totalAmount?.valueInCents || 0;
  const tip = values.platformTipAmount?.valueInCents || 0;
  const contribution = total ? Math.round(total - tip) : null;
  // Without a total, `contribution` is `null`, which counts as 0 below
  const gross = Math.round(contribution! / (1 + (values.tax?.rate || 0)));
  const tax = Math.round(contribution! - gross);
  const hostFee = Math.round(gross * (values.hostFeePercent! / 100));
  const valid = total > 0 && contribution! > 0;
  return { total, tip, contribution, tax, gross, hostFee, valid };
};

type CreatePendingContributionFormProps = {
  organization: ModalOrganization;
  edit?: Partial<EditedOrder>;
  onClose: () => void;
  onSuccess?: () => void;
  loading?: boolean;
  error?: any;
};

const CreatePendingContributionForm = ({ organization, onClose, error, edit }: CreatePendingContributionFormProps) => {
  const formik = useFormikContext<any>();
  const { values, isSubmitting, setFieldValue } = formik;
  const intl = useIntl();
  const [isCustomExpectedAt, setIsCustomExpectedAt] = React.useState(false);
  const hostHasHostFee = isFeatureEnabled(organization, FEATURES.CHARGE_HOSTING_FEES);
  const canAddHostFee = hostHasHostFee && values.toAccount?.type !== AccountType.ORGANIZATION;
  const [getCollectiveInfo, { data, loading: collectiveLoading }] = useLazyQuery<
    CreatePendingContributionCollectiveQuery,
    CreatePendingContributionCollectiveQueryVariables
  >(createPendingContributionModalCollectiveQuery, {
    variables: { hostSlug: organization.slug },
  });

  React.useEffect(() => {
    // Remove or set default host fee when switching between accounts.
    // Examples:
    // - switching from host account to collective => set default host fee
    // - switching from collective to host account => remove host fee
    if (canAddHostFee) {
      setFieldValue('hostFeePercent', organization.host?.hostFeePercent || 0);
    } else {
      setFieldValue('hostFeePercent', 0);
    }
  }, [setFieldValue, canAddHostFee, organization.host?.hostFeePercent]);

  React.useEffect(() => {
    if (values.toAccount?.slug) {
      debouncedLazyQuery(getCollectiveInfo, { hostSlug: values.toAccount.slug });
    }
    setFieldValue('accountingCategory', null);
  }, [values.toAccount]);

  React.useEffect(() => {
    setFieldValue('amount.currency', data?.account?.currency || organization.currency);
    if (formik.touched.hostFeePercent !== true) {
      const bankTransfersHostFeePercent =
        data?.account && 'bankTransfersHostFeePercent' in data.account
          ? data.account.bankTransfersHostFeePercent
          : undefined;
      setFieldValue('hostFeePercent', bankTransfersHostFeePercent ?? organization.host?.hostFeePercent);
    }
  }, [data?.account]);

  // `fromAccountInfo` is an object field, so Formik tracks which of its keys were touched
  const touchedFromAccountInfo = () =>
    formik.touched.fromAccountInfo as { name?: boolean; email?: boolean } | undefined;

  React.useEffect(() => {
    if (values.fromAccount?.type === 'VENDOR') {
      const vendorInfo = organization?.vendors?.nodes?.find(
        vendor => vendor!.id === formik.values?.fromAccount?.id,
      )?.vendorInfo;
      if (vendorInfo?.contact) {
        if (touchedFromAccountInfo()?.name !== true) {
          setFieldValue('fromAccountInfo.name', vendorInfo.contact.name);
        }
        if (touchedFromAccountInfo()?.email !== true) {
          setFieldValue('fromAccountInfo.email', vendorInfo.contact.email);
        }
      }
    } else {
      if (touchedFromAccountInfo()?.name !== true && formik.values?.fromAccountInfo?.name) {
        setFieldValue('fromAccountInfo.name', '');
      }
      if (touchedFromAccountInfo()?.email !== true && formik.values?.fromAccountInfo?.email) {
        setFieldValue('fromAccountInfo.email', '');
      }
    }
  }, [values.fromAccount]);

  const collective = data?.account;
  const currency = collective?.currency || organization.currency;
  const childrenOptions = collective?.childrenAccounts?.nodes || [];
  const childAccount =
    values.childAccount?.id && childrenOptions.find(option => option!.id === values.childAccount?.id);

  const hostFeePercent = organization?.host?.hostFeePercent || 0;
  // The tax helpers only read a few account fields, and accept a missing account
  const applicableTax = getApplicableTaxType(
    collective as Parameters<typeof accountHasVAT>[0],
    organization as Parameters<typeof accountHasVAT>[1],
  );
  const collectiveHost = collective && 'host' in collective ? collective.host : undefined;
  const tiersOptions = childAccount
    ? getTiersOptions(intl, ('tiers' in childAccount && childAccount.tiers?.nodes) || [])
    : getTiersOptions(intl, (collective && 'tiers' in collective && collective.tiers?.nodes) || []);

  const recommendedVendors = collectiveHost?.vendors?.nodes || [];
  const defaultSources = [...recommendedVendors, organization];
  const defaultSourcesOptions = map(groupBy(defaultSources, 'type'), (accounts, type) => {
    return {
      label: formatCollectiveType(intl, type, accounts.length),
      options: accounts.map(account => ({
        value: account,
        // The label only reads fields that the queries select
        label: <DefaultCollectiveLabel value={account as Parameters<typeof DefaultCollectiveLabel>[0]['value']} />,
      })),
    };
  });

  // Options are memoized so that the selected option's value remains stable across re-renders
  const expectedAtOptions = React.useMemo(() => {
    const options: Array<{ value: dayjs.Dayjs | string; label: string }> = [
      {
        value: dayjs().add(1, 'month'),
        label: intl.formatMessage(
          { defaultMessage: 'Within {n} {n, plural, one {month} other {months}}', id: 'xjMZQI' },
          { n: 1 },
        ),
      },
      {
        value: dayjs().add(3, 'month'),
        label: intl.formatMessage(
          { defaultMessage: 'Within {n} {n, plural, one {month} other {months}}', id: 'xjMZQI' },
          { n: 3 },
        ),
      },
      {
        value: dayjs().add(6, 'month'),
        label: intl.formatMessage(
          { defaultMessage: 'Within {n} {n, plural, one {month} other {months}}', id: 'xjMZQI' },
          { n: 6 },
        ),
      },
      {
        value: dayjs().add(1, 'year'),
        label: intl.formatMessage(
          { defaultMessage: 'Within {n} {n, plural, one {year} other {years}}', id: 'bBxR0J' },
          { n: 1 },
        ),
      },
    ];
    if (edit?.pendingContributionData?.expectedAt) {
      options.push({
        value: dayjs(edit.pendingContributionData.expectedAt),
        label: intl.formatMessage(
          { defaultMessage: 'Around {date}', id: 'Fields.expectedAt.date' },
          { date: dayjs(edit.pendingContributionData.expectedAt).utc().format('MMMM D, YYYY') },
        ),
      });
    }
    options.push({
      value: CUSTOM_EXPECTED_AT,
      label: intl.formatMessage({ defaultMessage: 'Pick a date', id: 'Fields.expectedAt.customDate' }),
    });
    return options;
  }, [intl, edit?.pendingContributionData?.expectedAt]);

  const selectedExpectedAtOption =
    expectedAtOptions.find(option => values.expectedAt && dayjs(values.expectedAt).isSame(option.value)) ||
    (isCustomExpectedAt ? expectedAtOptions.find(option => option.value === CUSTOM_EXPECTED_AT) : undefined);
  const paymentMethodOptions = Object.keys(i18nPendingOrderPaymentMethodTypes).map(key => ({
    label: intl.formatMessage(
      i18nPendingOrderPaymentMethodTypes[key as keyof typeof i18nPendingOrderPaymentMethodTypes],
    ), // Keys of this object
    value: key,
  }));

  const amounts = getAmountsFromValues(values);
  return (
    <Form data-cy="create-pending-contribution-form" className="flex h-full flex-col overflow-y-hidden">
      <div className="w-full grow overflow-y-auto py-4">
        <Field
          name="toAccount"
          htmlFor="CreatePendingContribution-toAccount"
          label={<FormattedMessage defaultMessage="Create expected funds for:" id="S5zrpB" />}
          labelFontSize="16px"
          labelFontWeight="700"
        >
          {({ form, field }) => (
            <CollectivePickerAsync
              inputId={field.id}
              data-cy="create-pending-contribution-to"
              types={['COLLECTIVE', 'ORGANIZATION', 'FUND']}
              error={field.error}
              hostCollectiveIds={[organization.legacyId]}
              onBlur={() => form.setFieldTouched(field.name, true)}
              onChange={({ value }: { value: EditedOrder['toAccount'] }) => form.setFieldValue(field.name, value)}
              collective={field.value}
              disabled={Boolean(edit)}
              preload
            />
          )}
        </Field>
        {!edit && (
          <Field
            name="childAccount"
            htmlFor="CreatePendingContribution-childAccount"
            label={<FormattedMessage defaultMessage="Select event or project:" id="9IRZG8" />}
            labelFontSize="16px"
            labelFontWeight="700"
            mt={3}
            required={false}
          >
            {({ form, field }) => (
              <CollectivePicker
                inputId={field.id}
                data-cy="create-pending-contribution-child"
                error={field.error}
                onBlur={() => form.setFieldTouched(field.name, true)}
                onChange={({ value }: { value: { id: string } | null }) =>
                  form.setFieldValue(field.name, value ? { id: value?.id } : null)
                }
                isLoading={collectiveLoading}
                collectives={childrenOptions}
                customOptions={[
                  { value: null, label: intl.formatMessage({ id: 'Account.None', defaultMessage: 'None' }) },
                ]}
                isSearchable={childrenOptions.length > 10}
                collective={childAccount}
                disabled={!values.toAccount}
              />
            )}
          </Field>
        )}
        <Field
          name="tier"
          htmlFor="CreatePendingContribution-tier"
          label={<FormattedMessage defaultMessage="Tier" id="b07w+D" />}
          mt={3}
          required={false}
        >
          {({ form, field }) => (
            <StyledSelect
              inputId={field.id}
              data-cy="create-pending-contribution-tier"
              error={field.error}
              onBlur={() => form.setFieldTouched(field.name, true)}
              onChange={option => form.setFieldValue(field.name, option!.value)} // The select can't be cleared
              isLoading={collectiveLoading}
              options={tiersOptions}
              disabled={!values.toAccount}
              isSearchable={tiersOptions.length > 10}
              value={tiersOptions.find(option =>
                !values.tier ? option.value === null : option.value?.id === values.tier.id,
              )}
            />
          )}
        </Field>

        <Field
          name="fromAccount"
          htmlFor="CreatePendingContribution-fromAccount"
          label={<FormattedMessage defaultMessage="Who is this contribution from?" id="8XrwYZ" />}
          mt={3}
          required
        >
          {({ form, field }) => (
            <CollectivePickerAsync
              inputId={field.id}
              data-cy="create-pending-contribution-source"
              types={['USER', 'ORGANIZATION', 'VENDOR']}
              error={field.error}
              onBlur={() => form.setFieldTouched(field.name, true)}
              customOptions={defaultSourcesOptions}
              onChange={({ value }: { value: EditedOrder['fromAccount'] }) => form.setFieldValue(field.name, value)}
              collective={field.value}
              includeVendorsForHostId={collectiveHost?.legacyId}
              vendorVisibleToAccountIds={collective?.legacyId ? [collective.legacyId] : []}
              menuPortalTarget={null}
              creatable={['USER', 'VENDOR']}
              HostCollectiveId={organization?.legacyId}
            />
          )}
        </Field>
        <HostBlockedAccountWarning
          hostSlug={organization.slug}
          accountSlug={(values.fromAccount as { slug?: string } | undefined)?.slug}
        />
        <Field
          name="fromAccountInfo.name"
          htmlFor="CreatePendingContribution-fromAccountInfo-name"
          label={<FormattedMessage id="ContactName" defaultMessage="Contact name" />}
          mt={3}
          required
        >
          {({ field }) => <StyledInput data-cy="create-pending-contribution-contact-name" {...field} />}
        </Field>
        <Field
          name="fromAccountInfo.email"
          htmlFor="CreatePendingContribution-fromAccountInfo-email"
          label={<FormattedMessage id="Fields.fromAccountInfo.email" defaultMessage="Contact email" />}
          hint={
            <FormattedMessage
              id="Fields.fromAccountInfo.email.hint"
              defaultMessage="All communication email will be sent to this email address."
            />
          }
          mt={3}
          required
        >
          {({ field }) => (
            <StyledInput
              type="email"
              placeholder="e.g., yourname@yourhost.com"
              data-cy="create-pending-contribution-fromAccountInfo-email"
              {...field}
            />
          )}
        </Field>

        {/* Contribution */}
        {organization.orderAccountingCategories?.nodes?.length > 0 && (
          <Field
            name="accountingCategory"
            htmlFor="addFunds-accountingCategory"
            required={false}
            label={<FormattedMessage id="AddFundsModal.accountingCategory" defaultMessage="Accounting category" />}
            mt={3}
          >
            {({ form, field }) => (
              <AccountingCategorySelect
                showCode
                disabled={!collective}
                id={field.id}
                kind="CONTRIBUTION"
                onChange={value => form.setFieldValue(field.name, value)}
                host={organization}
                // `slug` is not queried: the select only uses it to predict expense categories.
                // Top-level accounts come with `parent: null`, which the select treats like a missing parent
                account={collective as typeof collective & { slug: string; parent?: { id: string } }}
                selectedCategory={field.value}
                allowNone={true}
              />
            )}
          </Field>
        )}

        <Field
          name="ponumber"
          htmlFor="CreatePendingContribution-ponumber"
          label={<FormattedMessage id="Fields.PONumber" defaultMessage="PO Number" />}
          mt={3}
          hint={
            <FormattedMessage
              defaultMessage="External reference code for this contribution. This is usually a reference number from the contributor accounting system."
              id="LqD2Po"
            />
          }
          required={false}
        >
          {({ field }) => <StyledInput type="text" data-cy="create-pending-contribution-ponumber" {...field} />}
        </Field>
        <Field
          name="memo"
          htmlFor="CreatePendingContribution-memo"
          label={<FormattedMessage id="Expense.PrivateNote" defaultMessage="Private note" />}
          mt={3}
          required={false}
        >
          {({ field }) => <StyledTextarea data-cy="create-pending-contribution-memo" {...field} />}
        </Field>
        <Flex mt={3} flexWrap="wrap">
          <Field
            name="totalAmount.valueInCents"
            htmlFor="CreatePendingContribution-amount"
            label={<FormattedMessage id="TotalAmount" defaultMessage="Total amount" />}
            required
            flex="1 1"
          >
            {({ form, field }) => (
              <InputAmount
                id={field.id}
                data-cy="create-pending-contribution-amount"
                className="max-w-full"
                currency={currency}
                error={field.error}
                value={field.value}
                onChange={value => form.setFieldValue(field.name, value)}
                onBlur={() => form.setFieldTouched(field.name, true)}
              />
            )}
          </Field>
          {/** Can only edit platform tip if already set on the contribution */}
          {Boolean(edit?.platformTipAmount?.valueInCents || edit?.platformTipEligible) && (
            <Box ml={2} flex="1 1">
              <Field
                name="platformTipAmount.valueInCents"
                htmlFor="CreatePendingContribution-tip"
                label={<FormattedMessage id="Transaction.kind.PLATFORM_TIP" defaultMessage="Platform tip" />}
                required
                flex="1 1"
              >
                {({ form, field }) => (
                  <InputAmount
                    id={field.id}
                    data-cy="create-pending-contribution-tip-amount"
                    className="max-w-full"
                    currency={currency}
                    error={field.error}
                    value={field.value}
                    onChange={value => form.setFieldValue(field.name, value)}
                    onBlur={() => form.setFieldTouched(field.name, true)}
                    min={field.value ? 0 : undefined}
                    max={amounts.total ? amounts.total : undefined}
                  />
                )}
              </Field>
            </Box>
          )}
          {canAddHostFee && (
            <Field
              name="hostFeePercent"
              htmlFor="CreatePendingContribution-hostFeePercent"
              label={
                <span>
                  <FormattedMessage defaultMessage="Host Fee" id="NJsELs" />
                  {` `}
                  <StyledTooltip
                    content={() => (
                      <FormattedMessage
                        id="AddFundsModal.hostFee.tooltip"
                        defaultMessage="The default host fee percentage is set up in your host settings. The host fee is charged by the fiscal host to the collectives for the financial services provided."
                      />
                    )}
                  >
                    <InfoCircle size={16} />
                  </StyledTooltip>
                </span>
              }
              ml="8px"
              required={false}
            >
              {({ form, field }) => (
                <StyledInputPercentage
                  id={field.id}
                  placeholder={String(hostFeePercent)}
                  value={field.value}
                  error={field.error}
                  onChange={value => form.setFieldValue(field.name, value)}
                  onBlur={() => form.setFieldTouched(field.name, true)}
                  maxWidth="100%"
                />
              )}
            </Field>
          )}
        </Flex>
        {applicableTax && (
          <Box mt={3}>
            <TaxesFormikFields
              taxType={applicableTax}
              formik={formik}
              formikValuePath="tax"
              isOptional
              dispatchDefaultValueOnMount={false}
              labelProps={{ fontSize: '16px', fontWeight: '700' }}
              idNumberLabelRenderer={shortTaxTypeLabel =>
                intl.formatMessage(
                  { defaultMessage: "Contributor's {taxName} identifier", id: 'qrc1oy' },
                  { taxName: shortTaxTypeLabel },
                )
              }
            />
          </Box>
        )}
        <Field
          name="expectedAt"
          htmlFor="CreatePendingContribution-expectedAt"
          mt={3}
          label={<FormattedMessage id="Fields.expectedAt" defaultMessage="When are these funds expected to arrive?" />}
          hint={
            values.expectedAt &&
            !isCustomExpectedAt && (
              <FormattedMessage
                id="Fields.expectedAt.date"
                defaultMessage="Around {date}"
                values={{ date: dayjs(values.expectedAt).utc().format('DD/MM/YYYY') }}
              />
            )
          }
          required
        >
          {({ form, field }) =>
            isCustomExpectedAt ? (
              <StyledInputField htmlFor="CreatePendingContribution-expectedAt">
                {inputProps => (
                  <StyledInput
                    {...inputProps}
                    type="date"
                    width="100%"
                    data-cy="create-pending-contribution-expectedAt-custom"
                    value={values.expectedAt ? dayjs(values.expectedAt).utc().format('YYYY-MM-DD') : ''}
                    onChange={e =>
                      // The expected date is a calendar day: store it at 12:00 UTC and format the input in UTC,
                      // so the picked day is preserved whatever the viewer's timezone is
                      setFieldValue(field.name, e.target.value ? `${e.target.value}T12:00:00.000Z` : null)
                    }
                    error={field.error}
                  />
                )}
              </StyledInputField>
            ) : (
              <StyledSelect
                inputId={field.id}
                data-cy="create-pending-contribution-expectedAt"
                error={field.error}
                onBlur={() => form.setFieldTouched(field.name, true)}
                onChange={option => {
                  // The select can't be cleared, so there is always an option
                  const isCustomDate = option!.value === CUSTOM_EXPECTED_AT;
                  setIsCustomExpectedAt(isCustomDate);
                  form.setFieldValue(field.name, isCustomDate ? null : option!.value);
                }}
                options={expectedAtOptions}
                value={selectedExpectedAtOption}
              />
            )
          }
        </Field>
        <Field
          name="paymentMethod"
          htmlFor="CreatePendingContribution-.paymentMethod"
          mt={3}
          label={<FormattedMessage id="Fields.paymentMethod" defaultMessage="Payment method" />}
          required={false}
        >
          {({ form, field }) => (
            <StyledSelect
              inputId={field.id}
              data-cy="create-pending-contribution-.paymentMethod"
              error={field.error}
              onBlur={() => form.setFieldTouched(field.name, true)}
              onChange={option => form.setFieldValue(field.name, option!.value)} // The select cannot be cleared
              options={paymentMethodOptions}
              value={paymentMethodOptions.find(option => option.value === values.paymentMethod)}
            />
          )}
        </Field>
        <Field
          name="description"
          htmlFor="CreatePendingContribution-description"
          label={<FormattedMessage id="Fields.description" defaultMessage="Description" />}
          mt={3}
          required={false}
        >
          {({ field }) => (
            <StyledInput
              data-cy="create-pending-contribution-description"
              {...field}
              placeholder={values.toAccount && `Financial contribution to ${values.toAccount.name}`}
            />
          )}
        </Field>
        <P fontSize="14px" lineHeight="17px" fontWeight="500" mt={4}>
          <FormattedMessage id="Details" defaultMessage="Details" />
        </P>
        <StyledHr my={2} borderColor="black.300" />
        <AmountDetailsLine
          value={amounts.total || 0}
          currency={currency}
          label={<FormattedMessage id="AddFundsModal.fundingAmount" defaultMessage="Funding amount" />}
        />
        {Boolean(amounts.tip) && (
          <AmountDetailsLine
            value={-amounts.tip || 0}
            currency={currency}
            label={
              <FormattedMessage
                defaultMessage="{service} platform tip"
                id="t6u2MU"
                values={{ service: 'Open Collective' }}
              />
            }
          />
        )}
        {Boolean(values.tax?.rate) && (
          <React.Fragment>
            <AmountDetailsLine
              value={-amounts.tax}
              currency={currency}
              label={`${i18nTaxType(intl, values.tax.type, 'long')} (${Math.round(values.tax.rate * 100)}%)`}
            />
            <StyledHr my={1} borderColor="black.200" />
          </React.Fragment>
        )}
        {Boolean(amounts.hostFee) && (
          <React.Fragment>
            <AmountDetailsLine
              value={-amounts.hostFee || 0}
              currency={currency}
              label={
                <FormattedMessage
                  id="AddFundsModal.hostFees"
                  defaultMessage="Host fee charged to collective ({hostFees})"
                  values={{ hostFees: `${values.hostFeePercent}%` }}
                />
              }
            />
            <StyledHr my={1} borderColor="black.200" />
          </React.Fragment>
        )}
        <AmountDetailsLine
          value={amounts.valid ? amounts.gross - amounts.hostFee : null}
          currency={currency}
          label={<FormattedMessage id="AddFundsModal.netAmount" defaultMessage="Net amount received by collective" />}
          isLargeAmount
        />

        {Boolean(amounts.tip && amounts.contribution && amounts.tip >= amounts.contribution) && (
          <MessageBox type="warning" mt={2}>
            <FormattedMessage
              id="Warning.TipAmountContributionWarning"
              defaultMessage="You are about to make a contribution of {contributionAmount} to {accountName} that includes a {tipAmount} tip to the Open Collective platform. The tip amount looks unusually high.{newLine}{newLine}Are you sure you want to do this?"
              values={{
                contributionAmount: formatCurrency(amounts.total, currency, { locale: intl.locale }),
                tipAmount: formatCurrency(amounts.tip, currency, { locale: intl.locale }),
                // The query does not select `name`, so this always shows the fallback
                accountName: (collective as { name?: string } | null | undefined)?.name || 'collective',
                newLine: ' ',
              }}
            />
          </MessageBox>
        )}

        {error && <MessageBoxGraphqlError error={error} mt={3} fontSize="13px" />}
      </div>
      <div className="flex justify-center gap-4 border-t border-t-1 border-solid border-t-slate-100 pt-4">
        <Button onClick={onClose} variant="outline" type="button">
          <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
        </Button>
        <Button type="submit" data-cy="create-pending-contribution-submit-btn" loading={isSubmitting}>
          {edit ? (
            <FormattedMessage defaultMessage="Edit expected funds" id="hQAJH9" />
          ) : (
            <FormattedMessage defaultMessage="Create expected funds" id="OKMbES" />
          )}
        </Button>
      </div>
    </Form>
  );
};

type CreatePendingContributionModalProps = BaseModalProps & {
  hostSlug: string;
  edit?: Partial<EditedOrder>;
  onSuccess?: () => void;
};

const CreatePendingContributionModal = ({
  hostSlug,
  edit,
  open,
  setOpen,
  onCloseFocusRef,
  onSuccess,
}: CreatePendingContributionModalProps) => {
  const { LoggedInUser } = useLoggedInUser();
  const { toast } = useToast();

  const { data, loading } = useQuery<CreatePendingContributionModalQuery, CreatePendingContributionModalQueryVariables>(
    createPendingContributionModalQuery,
    { variables: { hostSlug } },
  );

  const organization = data?.organization;
  const [createPendingOrder, { error: createOrderError }] = useMutation<
    CreatePendingContributionMutation,
    CreatePendingContributionMutationVariables
  >(createPendingContributionMutation);
  const [editPendingOrder, { error: editOrderError }] = useMutation<
    EditPendingContributionMutation,
    EditPendingContributionMutationVariables
  >(editPendingContributionMutation);

  // No modal if logged-out
  if (!LoggedInUser) {
    return null;
  }

  const handleClose = () => {
    setOpen(false);
  };

  const handleSuccess = () => {
    setOpen(false);
    onSuccess?.();
  };

  const error = createOrderError || editOrderError;
  const initialValues: PendingOrderFormValues = edit
    ? {
        ...edit,
        fromAccountInfo: edit.pendingContributionData?.fromAccountInfo,
        expectedAt: edit.pendingContributionData?.expectedAt,
        ponumber: edit.pendingContributionData?.ponumber,
        memo: edit.pendingContributionData?.memo,
        paymentMethod: edit.pendingContributionData?.paymentMethod,
        tax: edit.tax && omit(edit.tax, ['id']),
      }
    : {};

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className="w-full max-w-[576px] overflow-y-hidden p-6 sm:max-h-[90vh]"
        onCloseAutoFocus={e => {
          if (onCloseFocusRef?.current) {
            e.preventDefault();
            onCloseFocusRef.current.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {edit ? (
              <FormattedMessage defaultMessage="Edit Expected Funds #{id}" id="/QMYYS" values={{ id: edit.legacyId }} />
            ) : (
              <FormattedMessage defaultMessage="Create Expected Funds" id="8zsN7i" />
            )}
          </DialogTitle>
        </DialogHeader>
        {loading ? (
          <LoadingPlaceholder mt={2} height={200} />
        ) : require2FAForAdmins(organization) && !LoggedInUser.hasTwoFactorAuth ? (
          <TwoFactorAuthRequiredMessage borderWidth={0} noTitle />
        ) : (
          <Formik
            initialValues={initialValues}
            enableReinitialize={true}
            validate={validate}
            onSubmit={async values => {
              const amounts = getAmountsFromValues(values);
              const tax = !values.tax ? null : cloneDeep(values.tax);
              if (tax) {
                // Populate amount so that API can double-check there's no rounding error
                tax.amount = { valueInCents: amounts.tax, currency: values.amount!.currency! };
              }

              if (edit) {
                const order = omitDeep(
                  {
                    id: edit.id,
                    ...pick(values, EDITABLE_FIELDS),
                    fromAccount: buildAccountReference(values.fromAccount!), // Required by `validate`
                    tier: !values.tier ? null : { id: values.tier.id },
                    expectedAt: values.expectedAt ? dayjs(values.expectedAt).format() : null,
                    amount: { ...values.amount, valueInCents: amounts.gross },
                    platformTipAmount: values.platformTipAmount?.valueInCents ? values.platformTipAmount : null,
                    tax,
                  },
                  ['__typename'],
                );

                const result = await editPendingOrder({
                  // Built from the form values, whose types come from the order query rather than the input
                  variables: { order: order as EditPendingContributionMutationVariables['order'] },
                });

                toast({
                  variant: 'success',
                  message: (
                    <FormattedMessage
                      defaultMessage="Expected Funds #{orderId} updated"
                      id="6mXKXi"
                      values={{ orderId: result.data!.editPendingOrder.legacyId }}
                    />
                  ),
                });
              } else {
                const order = {
                  ...omit(values, ['totalAmount']), // Total amount is transformed to amount when passed to the API
                  amount: { ...values.amount, valueInCents: amounts.gross },
                  fromAccount: buildAccountReference(values.fromAccount!), // Required by `validate`
                  toAccount: values.childAccount
                    ? buildAccountReference(values.childAccount)
                    : buildAccountReference(values.toAccount!), // Required by `validate`
                  childAccount: undefined,
                  tier: !values.tier ? null : { id: values.tier.id },
                  expectedAt: values.expectedAt ? dayjs(values.expectedAt).format() : null,
                  tax,
                  accountingCategory: values.accountingCategory && { id: values.accountingCategory.id },
                };

                const result = await createPendingOrder({
                  // Built from the form values, whose types come from the order query rather than the input
                  variables: { order: order as CreatePendingContributionMutationVariables['order'] },
                });

                toast({
                  variant: 'success',
                  message: (
                    <FormattedMessage
                      defaultMessage="Expected Funds created with reference #{orderId}"
                      id="k8izBg"
                      values={{ orderId: result.data!.createPendingOrder.legacyId }}
                    />
                  ),
                });
              }

              handleSuccess();
            }}
          >
            <CreatePendingContributionForm
              organization={organization!} // The host being managed, loaded once the query is done
              onClose={handleClose}
              loading={loading}
              error={error}
              edit={edit}
            />
          </Formik>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default CreatePendingContributionModal;
