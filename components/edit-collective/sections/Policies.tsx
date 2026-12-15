import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import type { FormikErrors } from 'formik';
import { useFormik } from 'formik';
import { cloneDeep, filter, get, isEqual, isNil, set, size } from 'lodash-es';
import type { MessageValue } from 'react-intl';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import { hasAccountMoneyManagement } from '../../../lib/collective';
import { MODERATION_CATEGORIES } from '../../../lib/constants/moderation-categories';
import { i18nGraphqlException } from '../../../lib/errors';
import { DEFAULT_SUPPORTED_EXPENSE_TYPES } from '../../../lib/expenses';
import { gql } from '../../../lib/graphql/helpers';
import { stripHTML } from '../../../lib/html';
import { omitDeep } from '../../../lib/utils';
import { FEATURES, isFeatureSupported, requiresUpgrade } from '@/lib/allowed-features';
import type {
  CollectiveSettingsEditQuery,
  CollectiveSettingsEditQueryVariables,
  EditAccountContributionPolicyMutation,
  EditAccountContributionPolicyMutationVariables,
  EditAccountSettingMutation,
  EditAccountSettingMutationVariables,
  PoliciesExpensePolicies,
  PoliciesInput,
  SetPoliciesMutation,
  SetPoliciesMutationVariables,
  UpdateFilterCategoriesMutation,
  UpdateFilterCategoriesMutationVariables,
} from '@/lib/graphql/types/v2/graphql';

import { DashboardContext } from '@/components/dashboard/DashboardContext';
import { UpgradePlanCTA } from '@/components/platform-subscriptions/UpgradePlanCTA';

import Container from '../../Container';
import { Flex } from '../../Grid';
import { getI18nLink } from '../../I18nFormatters';
import InputAmount from '../../InputAmount';
import Link from '../../Link';
import LoadingPlaceholder from '../../LoadingPlaceholder';
import MessageBox from '../../MessageBox';
import MessageBoxGraphqlError from '../../MessageBoxGraphqlError';
import RichTextEditor from '../../RichTextEditor';
import StyledCheckbox from '../../StyledCheckbox';
import StyledInputField from '../../StyledInputField';
import StyledSelect from '../../StyledSelect';
import { P } from '../../Text';
import { Button } from '../../ui/Button';
import { Collapsible, CollapsibleContent } from '../../ui/Collapsible';
import { Label } from '../../ui/Label';
import { RadioGroup, RadioGroupItem } from '../../ui/RadioGroup';
import { Switch } from '../../ui/Switch';
import { useToast } from '../../ui/useToast';
import { editAccountSettingsMutation } from '../mutations';

import { collectiveSettingsEditQuery } from './EditCollectivePage';
import SettingsSectionTitle from './SettingsSectionTitle';
const EXPENSE_POLICY_MAX_LENGTH = 16000; // max in database is ~15,500
const CONTRIBUTION_POLICY_MAX_LENGTH = 3000; // 600 words * 5 characters average length word

// Statutory US tax form threshold post-2026, used as the placeholder shown when no
// custom threshold is set. Mirrors US_TAX_FORM_THRESHOLD_POST_2026 in the API; when the
// policy is unset the API falls back to this value, so the UI only displays it as a hint
// and never persists it unless the host explicitly sets a threshold.
const DEFAULT_US_TAX_FORM_THRESHOLD_POST_2026 = 2000e2; // $2,000

const editContributionPolicyMutation = gql`
  mutation EditAccountContributionPolicy($account: AccountUpdateInput!) {
    editAccount(account: $account) {
      id
    }
  }
`;

const updateFilterCategoriesMutation = gql`
  mutation UpdateFilterCategories($account: AccountReferenceInput!, $key: AccountSettingsKey!, $value: JSON!) {
    editAccountSetting(account: $account, key: $key, value: $value) {
      id
      type
      isActive
      settings
    }
  }
`;

const setPoliciesMutation = gql`
  mutation SetPolicies($account: AccountReferenceInput!, $policies: PoliciesInput!) {
    setPolicies(account: $account, policies: $policies) {
      id
      policies {
        id
        EXPENSE_AUTHOR_CANNOT_APPROVE {
          enabled
          amountInCents
          appliesToHostedCollectives
          appliesToSingleAdminCollectives
        }
        REQUIRE_2FA_FOR_ADMINS
        COLLECTIVE_ADMINS_CAN_REFUND
        COLLECTIVE_MINIMUM_ADMINS {
          numberOfAdmins
          applies
          freeze
        }
        EXPENSE_CATEGORIZATION {
          requiredForExpenseSubmitters
          requiredForCollectiveAdmins
        }
        USE_VENDOR_POLICY
        TAX_FORM_THRESHOLDS {
          US
          NON_US
          includePayPalExpenses
        }
      }
    }
  }
`;

const messages = defineMessages({
  'rejectCategories.placeholder': {
    id: 'editCollective.rejectCategories.placeholder',
    defaultMessage: 'Choose categories',
  },
  'contributionPolicy.label': {
    id: 'collective.contributionPolicy.label',
    defaultMessage: 'Contribution Policy',
  },
  'contributionPolicy.placeholder': {
    id: 'collective.contributionPolicy.placeholder',
    defaultMessage: 'E.g. what types of contributions you will and will not accept.',
  },
  'contributionPolicy.error': {
    id: 'collective.contributionPolicy.error',
    defaultMessage: 'Contribution policy must contain less than {maxLength} characters',
  },
  'expensePolicy.label': {
    id: 'editCollective.menu.expenses',
    defaultMessage: 'Expenses Policy',
  },
  'expensePolicy.placeholder': {
    id: 'collective.expensePolicy.placeholder',
    defaultMessage: 'E.g. approval criteria, limitations, or required documentation.',
  },
  'expensePolicy.error': {
    id: 'collective.expensePolicy.error',
    defaultMessage: 'Expense policy must contain less than {maxLength} characters',
  },
  'invoiceExpensePolicy.label': {
    id: 'collective.invoiceExpensePolicy.label',
    defaultMessage: 'Invoice Expenses Policy',
  },
  'invoiceExpensePolicy.placeholder': {
    id: 'collective.expensePolicy.placeholder',
    defaultMessage: 'E.g. approval criteria, limitations, or required documentation.',
  },
  'invoiceExpensePolicy.error': {
    id: 'collective.expensePolicy.error',
    defaultMessage: 'Expense policy must contain less than {maxLength} characters',
  },
  'grantExpensePolicy.label': {
    id: 'collective.grantExpensePolicy.label',
    defaultMessage: 'Grant Expenses Policy',
  },
  'grantExpensePolicy.placeholder': {
    id: 'collective.expensePolicy.placeholder',
    defaultMessage: 'E.g. approval criteria, limitations, or required documentation.',
  },
  'grantExpensePolicy.error': {
    id: 'collective.grantExpensePolicy.error',
    defaultMessage: 'Grant policy must contain less than {maxLength} characters',
  },
  'receiptExpensePolicy.label': {
    id: 'collective.receiptExpensePolicy.label',
    defaultMessage: 'Reimbursement Expenses Policy',
  },
  'receiptExpensePolicy.placeholder': {
    id: 'collective.expensePolicy.placeholder',
    defaultMessage: 'E.g. approval criteria, limitations, or required documentation.',
  },
  'receiptExpensePolicy.error': {
    id: 'collective.expensePolicy.error',
    defaultMessage: 'Expense policy must contain less than {maxLength} characters',
  },
  'titleExpensePolicy.label': {
    id: 'collective.titleExpensePolicy.label',
    defaultMessage: 'Expenses Title Policy',
  },
  'titleExpensePolicy.placeholder': {
    id: 'collective.expensePolicy.placeholder',
    defaultMessage: 'E.g. approval criteria, limitations, or required documentation.',
  },
  'titleExpensePolicy.error': {
    id: 'collective.expensePolicy.error',
    defaultMessage: 'Expense policy must contain less than {maxLength} characters',
  },
  'expensePolicy.allowExpense': {
    id: 'collective.expensePolicy.allowExpense',
    defaultMessage:
      'Only allow expenses to be created by Team Members and Financial Contributors (they may invite expenses from other payees)',
  },
  'expensePolicy.RECEIPT': {
    id: 'collective.expensePolicy.hasReceipt',
    defaultMessage: 'Allow receipts',
  },
  'expensePolicy.GRANT': {
    id: 'collective.expensePolicy.hasGrant',
    defaultMessage: 'Allow grants',
  },
  'expensePolicy.INVOICE': {
    id: 'collective.expensePolicy.hasInvoice',
    defaultMessage: 'Allow invoices',
  },
  'requiredAdmins.numberOfAdmins': {
    defaultMessage: '{admins, plural, =0 {Do not enforce minimum number of admins} one {# Admin} other {# Admins} }',
    id: 'tGmvPD',
  },
});

const valueMessages = defineMessages<{
  contributionPolicyError: { maxLength: MessageValue };
  expensePolicyError: { maxLength: MessageValue };
  requiredAdmins: { admins: MessageValue };
}>({
  contributionPolicyError: messages['contributionPolicy.error'],
  expensePolicyError: messages['expensePolicy.error'],
  requiredAdmins: messages['requiredAdmins.numberOfAdmins'],
});

type PoliciesFormValues = {
  contributionPolicy: string;
  disablePublicExpenseSubmission: boolean;
  expenseTypes: Record<string, boolean>;
  policies: PoliciesInput;
  expensePolicy?: string;
};

type PoliciesProps = {
  collective: {
    id: number;
    slug: string;
    name: string;
    type: string;
    currency?: string;
    contributionPolicy?: string;
    hasHosting?: boolean;
    members?: Array<{ role: string }>;
    settings?: Record<string, unknown>;
    features: Record<string, string>;
  };
};

const Policies = ({ collective }: PoliciesProps) => {
  const intl = useIntl();
  const { formatMessage } = intl;
  const [selected, setSelected] = React.useState<Array<{ value: unknown; label: unknown }>>([]);
  const hasLoadedCategories = React.useRef(false);
  const { toast } = useToast();
  const hasMoneyManagement = hasAccountMoneyManagement(collective);
  const hasHosting = collective.hasHosting;
  const { account } = React.useContext(DashboardContext);
  const isUpgradeRequiredForChartOfAccounts = requiresUpgrade(account, FEATURES.CHART_OF_ACCOUNTS);
  const isUpgradeRequiredForTaxForms = requiresUpgrade(account, FEATURES.TAX_FORMS);
  const isTaxFormsSupported = isFeatureSupported(account, FEATURES.TAX_FORMS);

  // GraphQL
  const { loading, data } = useQuery<CollectiveSettingsEditQuery, CollectiveSettingsEditQueryVariables>(
    collectiveSettingsEditQuery,
    {
      variables: { slug: collective.slug },
    },
  );
  const [updateCategories, { loading: isSubmittingCategories, error: categoriesError }] = useMutation<
    UpdateFilterCategoriesMutation,
    UpdateFilterCategoriesMutationVariables
  >(updateFilterCategoriesMutation);
  // The form reads `collective` from this v1 query: refetch it after each write, so that a retry after a partial save
  // compares with what is really saved
  const refetchCollective = { refetchQueries: ['EditCollectivePage'], awaitRefetchQueries: true };
  const [
    editContributionPolicy,
    { loading: isSubmittingContributionPolicy, error: contributionPolicyError, reset: resetContributionPolicyError },
  ] = useMutation<EditAccountContributionPolicyMutation, EditAccountContributionPolicyMutationVariables>(
    editContributionPolicyMutation,
    refetchCollective,
  );
  const [editSetting, { loading: isSubmittingSetting, error: settingError, reset: resetSettingError }] = useMutation<
    EditAccountSettingMutation,
    EditAccountSettingMutationVariables
  >(editAccountSettingsMutation, refetchCollective);
  const isSubmittingSettings = isSubmittingContributionPolicy || isSubmittingSetting;
  const [setPolicies, { loading: isSettingPolicies, error: policiesError }] = useMutation<
    SetPoliciesMutation,
    SetPoliciesMutationVariables
  >(setPoliciesMutation);
  const error = categoriesError || contributionPolicyError || settingError || policiesError;

  // Data and data handling
  const collectiveContributionFilteringCategories = get(data, 'account.settings.moderation.rejectedCategories', null);
  const collectiveContributionPolicy = get(collective, 'contributionPolicy', null);
  // `settings` is an untyped JSON column, these are the types of the values this form saves
  const collectiveDisableExpenseSubmission = get(
    collective,
    'settings.disablePublicExpenseSubmission',
    false,
  ) as boolean;
  const initialExpenseTypes = (get(collective, 'settings.expenseTypes') || DEFAULT_SUPPORTED_EXPENSE_TYPES) as Record<
    string,
    boolean
  >;
  const numberOfAdmins = size(filter(collective.members, m => m.role === 'ADMIN'));
  const policies = omitDeep(data?.account?.policies || {}, ['__typename']);

  const selectOptions = React.useMemo(() => {
    const optionsArray = Object.entries(MODERATION_CATEGORIES).map(([key, value], index) => ({
      id: index,
      value: key,
      label: value,
    }));
    return optionsArray;
  }, [MODERATION_CATEGORIES]);

  // Form
  const formik = useFormik<PoliciesFormValues>({
    initialValues: {
      contributionPolicy: collectiveContributionPolicy || '',
      disablePublicExpenseSubmission: collectiveDisableExpenseSubmission || false,
      expenseTypes: initialExpenseTypes,
      policies,
    },
    async onSubmit(values) {
      const { contributionPolicy, disablePublicExpenseSubmission, expenseTypes, policies } = values;
      // These mutations are skipped when nothing changed, which would leave the error of a previous submission
      resetContributionPolicyError();
      resetSettingError();

      // Only send what changed
      const writes: Array<() => Promise<unknown>> = [];
      if (contributionPolicy !== (collective.contributionPolicy || '')) {
        writes.push(() =>
          editContributionPolicy({ variables: { account: { legacyId: collective.id, contributionPolicy } } }),
        );
      }
      // Unset settings are compared with the defaults the form displays
      const settingsToSave: Record<string, [unknown, unknown]> = {
        disablePublicExpenseSubmission: [disablePublicExpenseSubmission, collectiveDisableExpenseSubmission],
      };
      if (hasMoneyManagement) {
        settingsToSave.expenseTypes = [expenseTypes, initialExpenseTypes];
      }
      for (const [key, [value, savedValue]] of Object.entries(settingsToSave)) {
        if (!isEqual(value, savedValue)) {
          writes.push(() => editSetting({ variables: { account: { legacyId: collective.id }, key, value } }));
        }
      }

      try {
        for (const write of writes) {
          await write();
        }
        const selectedRejectCategories = selected.map(option => option.value);
        await Promise.all([
          updateCategories({
            variables: {
              account: {
                legacyId: collective.id,
              },
              key: 'moderation',
              value: { rejectedCategories: selectedRejectCategories },
            },
          }),
          setPolicies({
            variables: {
              account: {
                legacyId: collective.id,
              },
              policies,
            },
          }),
        ]);

        toast({
          variant: 'success',
          message: formatMessage({ defaultMessage: 'Policies updated successfully', id: 'Owy3QB' }),
        });
      } catch (e) {
        toast({
          variant: 'error',
          message: i18nGraphqlException(intl, e),
        });
      }
    },
    validate(values: PoliciesFormValues) {
      const errors: Record<string, string> = {};
      const contributionPolicyText = stripHTML(values.contributionPolicy);
      // `sanitize-html` returns an empty string for an undefined policy
      const expensePolicyText = stripHTML(values.expensePolicy!);

      if (contributionPolicyText.length > CONTRIBUTION_POLICY_MAX_LENGTH) {
        errors.contributionPolicy = formatMessage(valueMessages.contributionPolicyError, {
          maxLength: CONTRIBUTION_POLICY_MAX_LENGTH,
        });
      }
      if (expensePolicyText.length > EXPENSE_POLICY_MAX_LENGTH) {
        errors.expensePolicy = formatMessage(valueMessages.expensePolicyError, {
          maxLength: EXPENSE_POLICY_MAX_LENGTH,
        });
      }
      return errors;
    },
  });

  React.useEffect(() => {
    // Only once: saving a setting updates `data`, which would bring back categories the user has just cleared
    if (collectiveContributionFilteringCategories && !hasLoadedCategories.current) {
      hasLoadedCategories.current = true;
      const alreadyPickedCategories = collectiveContributionFilteringCategories.map((category: string) => {
        return selectOptions.find(option => option.value === category);
      });
      setSelected(alreadyPickedCategories);
    }
  }, [loading, collectiveContributionFilteringCategories]);

  React.useEffect(() => {
    if (data) {
      formik.setFieldValue('policies', omitDeep(data?.account?.policies || {}, ['__typename', 'id']));
      if (typeof window !== 'undefined' && window.location.hash !== '') {
        document.querySelector(window.location.hash)?.scrollIntoView();
      }
    }
    // Not `data`: saving a setting also updates it, which would discard the policies being saved
  }, [data?.account?.policies]);

  // Formik types the errors of optional objects as strings, they have the shape of the values
  const expensePolicyErrors = formik.errors.policies?.EXPENSE_POLICIES as
    FormikErrors<PoliciesExpensePolicies> | undefined;

  const numberOfAdminsOptions = [0, 2, 3, 4, 5].map(n => ({
    value: n,
    label: formatMessage(valueMessages.requiredAdmins, { admins: n }),
  }));
  const minAdminsApplies = [
    { value: 'NEW_COLLECTIVES', label: <FormattedMessage defaultMessage="New Collectives Only" id="SeQW9/" /> },
    { value: 'ALL_COLLECTIVES', label: <FormattedMessage defaultMessage="All Collectives" id="uQguR/" /> },
  ];

  const hostAuthorCannotApproveExpensePolicy =
    data?.account && 'host' in data.account
      ? data.account.host?.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']
      : undefined;
  // A `null` setting leaves the checkbox unchecked and enabled, like `undefined`
  const authorCannotApproveExpenseEnforcedByHost = (hostAuthorCannotApproveExpensePolicy?.enabled &&
    hostAuthorCannotApproveExpensePolicy?.appliesToHostedCollectives) as boolean | undefined;

  return (
    <Flex flexDirection="column">
      {error && <MessageBoxGraphqlError error={error} />}
      <form onSubmit={formik.handleSubmit} className="space-y-12">
        <Container>
          {collective.features[FEATURES.RECEIVE_FINANCIAL_CONTRIBUTIONS] !== 'UNSUPPORTED' && (
            <Container mb={4}>
              <SettingsSectionTitle>
                <FormattedMessage defaultMessage="Contributions" id="Contributions" />
              </SettingsSectionTitle>
              <div className="mb-2 font-bold">{formatMessage(messages['contributionPolicy.label'])}</div>
              <StyledInputField
                name="contributionPolicy"
                htmlFor="contributionPolicy"
                error={formik.errors.contributionPolicy}
                disabled={isSubmittingSettings}
              >
                {inputProps => (
                  <RichTextEditor
                    withBorders
                    showCount
                    maxLength={CONTRIBUTION_POLICY_MAX_LENGTH}
                    error={formik.errors.contributionPolicy}
                    version="simplified"
                    editorMinHeight="12.5rem"
                    editorMaxHeight={500}
                    id={inputProps.id}
                    inputName={inputProps.name}
                    onChange={formik.handleChange}
                    placeholder={formatMessage(messages['contributionPolicy.placeholder'])}
                    defaultValue={formik.values.contributionPolicy || ''}
                    fontSize="14px"
                  />
                )}
              </StyledInputField>

              {/* Rejected categories: For everyone */}
              <Container mt={4}>
                <SettingsSectionTitle>
                  <FormattedMessage id="editCollective.rejectCategories.header" defaultMessage="Rejected categories" />
                </SettingsSectionTitle>
                <P mb={2}>
                  <FormattedMessage
                    id="editCollective.rejectCategories.description"
                    defaultMessage="Specify any categories of contributor that you do not wish to accept money from, to automatically prevent these types of contributions. (You can also reject contributions individually using the button on a specific unwanted transaction)"
                  />
                </P>
                <StyledSelect
                  inputId="policy-select"
                  isSearchable={false}
                  isLoading={loading}
                  placeholder={formatMessage(messages['rejectCategories.placeholder'])}
                  minWidth={300}
                  maxWidth={600}
                  options={selectOptions}
                  value={selected}
                  onChange={selectedOptions => setSelected([...selectedOptions])}
                  isMulti
                />
              </Container>

              {/* Allow collective admins to refund: For Host Organizations */}
              {hasHosting && (
                <Container mt={4}>
                  <SettingsSectionTitle>
                    <FormattedMessage defaultMessage="Refunds" id="pXQSzm" />
                  </SettingsSectionTitle>

                  <StyledCheckbox
                    name={`checkbox-COLLECTIVE_ADMINS_CAN_REFUND`}
                    label={
                      <FormattedMessage
                        defaultMessage="Allow collective admins to refund contributions for up to 30 days after the transaction date."
                        id="ctV8Cf"
                      />
                    }
                    checked={formik.values.policies?.COLLECTIVE_ADMINS_CAN_REFUND as boolean | undefined}
                    onChange={() =>
                      formik.setFieldValue('policies', {
                        ...formik.values.policies,
                        COLLECTIVE_ADMINS_CAN_REFUND: !formik.values.policies?.COLLECTIVE_ADMINS_CAN_REFUND,
                      })
                    }
                  />
                </Container>
              )}

              {/* Mandatory Information: For Organizations */}
              {hasMoneyManagement && (
                <div className="mt-6 flex flex-col gap-2">
                  <div className="font-bold">
                    <FormattedMessage defaultMessage="Mandatory Information" id="IuoUBR" />
                  </div>
                  <div className="mb-2 text-sm text-gray-500">
                    <FormattedMessage
                      defaultMessage="Activate the fields that you want as mandatory information. Once activated, you can set up the threshold for the individual fields."
                      id="erAK+p"
                    />
                  </div>
                  <div className="flex flex-col rounded-2xl border p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h1 className="text-sm/6 font-bold">
                        <FormattedMessage defaultMessage="Legal Name" id="LegalName" />
                      </h1>
                      <Switch
                        name={`checkbox-CONTRIBUTOR_INFO_THRESHOLDS-legalName`}
                        checked={!isNil(formik.values.policies?.CONTRIBUTOR_INFO_THRESHOLDS?.legalName)}
                        onCheckedChange={checked => {
                          const newPolicies = cloneDeep(formik.values.policies);
                          if (checked) {
                            set(newPolicies, 'CONTRIBUTOR_INFO_THRESHOLDS.legalName', 250e2);
                          } else if (!isNil(newPolicies.CONTRIBUTOR_INFO_THRESHOLDS?.legalName)) {
                            delete newPolicies.CONTRIBUTOR_INFO_THRESHOLDS?.legalName;
                          }
                          formik.setFieldValue('policies', newPolicies);
                        }}
                      />
                    </div>
                    <Collapsible open={!isNil(formik.values.policies?.CONTRIBUTOR_INFO_THRESHOLDS?.legalName)}>
                      <CollapsibleContent className="animate-none! pt-2">
                        <p className="text-sm">
                          <FormattedMessage
                            defaultMessage="Require the contributor to provide their legal name when they contribute more than:"
                            id="MKoNvi"
                          />
                        </p>
                        <InputAmount
                          className="mt-2 max-w-[11em] sm:max-w-1/3"
                          suffix={<FormattedMessage defaultMessage="/ fiscal year" id="fD5OMn" />}
                          disabled={isSettingPolicies}
                          currency={data?.account?.currency}
                          currencyDisplay="CODE"
                          value={formik.values.policies?.CONTRIBUTOR_INFO_THRESHOLDS?.legalName ?? 250e2}
                          onChange={value =>
                            Number.isFinite(value) &&
                            formik.setFieldValue('policies', {
                              ...formik.values.policies,
                              ['CONTRIBUTOR_INFO_THRESHOLDS']: {
                                ...formik.values.policies?.['CONTRIBUTOR_INFO_THRESHOLDS'],
                                legalName: value,
                              },
                            })
                          }
                        />
                      </CollapsibleContent>
                    </Collapsible>
                  </div>
                  <div className="flex flex-col rounded-2xl border p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h1 className="text-sm/6 font-bold">
                        <FormattedMessage defaultMessage="Physical Address" id="OQhu3R" />
                      </h1>

                      <Switch
                        name={`checkbox-CONTRIBUTOR_INFO_THRESHOLDS-address`}
                        checked={!isNil(formik.values.policies?.CONTRIBUTOR_INFO_THRESHOLDS?.address)}
                        onCheckedChange={checked => {
                          const newPolicies = cloneDeep(formik.values.policies);
                          if (checked) {
                            set(newPolicies, 'CONTRIBUTOR_INFO_THRESHOLDS.address', 500e2);
                          } else if (!isNil(newPolicies.CONTRIBUTOR_INFO_THRESHOLDS?.address)) {
                            delete newPolicies.CONTRIBUTOR_INFO_THRESHOLDS?.address;
                          }
                          formik.setFieldValue('policies', newPolicies);
                        }}
                      />
                    </div>

                    <Collapsible open={!isNil(formik.values.policies?.CONTRIBUTOR_INFO_THRESHOLDS?.address)}>
                      <CollapsibleContent className="animate-none! pt-2">
                        <p className="text-sm">
                          <FormattedMessage
                            defaultMessage="Require the contributor to provide their physical address when they contribute more than:"
                            id="pKF7TO"
                          />
                        </p>
                        <InputAmount
                          className="mt-2 max-w-[11em] sm:max-w-1/3"
                          suffix={<FormattedMessage defaultMessage="/ fiscal year" id="fD5OMn" />}
                          disabled={
                            isSettingPolicies || isNil(formik.values.policies?.CONTRIBUTOR_INFO_THRESHOLDS?.address)
                          }
                          currency={data?.account?.currency}
                          currencyDisplay="CODE"
                          value={formik.values.policies?.CONTRIBUTOR_INFO_THRESHOLDS?.address ?? 500e2}
                          onChange={value =>
                            Number.isFinite(value) &&
                            formik.setFieldValue('policies', {
                              ...formik.values.policies,
                              ['CONTRIBUTOR_INFO_THRESHOLDS']: {
                                ...formik.values.policies?.['CONTRIBUTOR_INFO_THRESHOLDS'],
                                address: value,
                              },
                            })
                          }
                        />
                      </CollapsibleContent>
                    </Collapsible>
                  </div>
                </div>
              )}
            </Container>
          )}

          <SettingsSectionTitle>{formatMessage(messages['expensePolicy.label'])}</SettingsSectionTitle>

          <StyledInputField
            name="policies.EXPENSE_POLICIES.invoicePolicy"
            htmlFor="policies.EXPENSE_POLICIES.invoicePolicy"
            error={expensePolicyErrors?.invoicePolicy}
            disabled={isSubmittingSettings}
            labelProps={{ mb: 2, pt: 2, lineHeight: '18px', fontWeight: 'bold' }}
            label={formatMessage(messages['invoiceExpensePolicy.label'])}
          >
            {inputProps =>
              loading ? (
                <LoadingPlaceholder height={50} width={1} />
              ) : (
                <RichTextEditor
                  key={data?.account?.policies?.EXPENSE_POLICIES?.invoicePolicy}
                  data-cy="invoice-expense-policy-input"
                  withBorders
                  showCount
                  maxLength={EXPENSE_POLICY_MAX_LENGTH}
                  error={expensePolicyErrors?.invoicePolicy}
                  version="simplified"
                  editorMinHeight="12.5rem"
                  editorMaxHeight={500}
                  id={inputProps.id}
                  inputName={inputProps.name}
                  onChange={formik.handleChange}
                  placeholder={formatMessage(messages['invoiceExpensePolicy.placeholder'])}
                  defaultValue={data?.account?.policies?.EXPENSE_POLICIES?.invoicePolicy || ''}
                  fontSize="14px"
                />
              )
            }
          </StyledInputField>
          <P fontSize="14px" lineHeight="18px" color="black.600" my={2}>
            <FormattedMessage
              id="collective.expensePolicy.description"
              defaultMessage="It can be daunting to file an expense if you're not sure what's allowed. Provide a clear policy to guide expense submitters."
            />
          </P>

          <StyledInputField
            name="policies.EXPENSE_POLICIES.receiptPolicy"
            htmlFor="policies.EXPENSE_POLICIES.receiptPolicy"
            error={expensePolicyErrors?.receiptPolicy}
            disabled={isSubmittingSettings}
            labelProps={{ mb: 2, pt: 2, lineHeight: '18px', fontWeight: 'bold' }}
            label={formatMessage(messages['receiptExpensePolicy.label'])}
          >
            {inputProps =>
              loading ? (
                <LoadingPlaceholder height={50} width={1} />
              ) : (
                <RichTextEditor
                  key={data?.account?.policies?.EXPENSE_POLICIES?.receiptPolicy}
                  data-cy="receipt-expense-policy-input"
                  withBorders
                  showCount
                  maxLength={EXPENSE_POLICY_MAX_LENGTH}
                  error={expensePolicyErrors?.receiptPolicy}
                  version="simplified"
                  editorMinHeight="12.5rem"
                  editorMaxHeight={500}
                  id={inputProps.id}
                  inputName={inputProps.name}
                  onChange={formik.handleChange}
                  placeholder={formatMessage(messages['receiptExpensePolicy.placeholder'])}
                  defaultValue={data?.account?.policies?.EXPENSE_POLICIES?.receiptPolicy || ''}
                  fontSize="14px"
                />
              )
            }
          </StyledInputField>
          <P fontSize="14px" lineHeight="18px" color="black.600" my={2}>
            <FormattedMessage
              id="collective.expensePolicy.description"
              defaultMessage="It can be daunting to file an expense if you're not sure what's allowed. Provide a clear policy to guide expense submitters."
            />
          </P>

          <StyledInputField
            name="policies.EXPENSE_POLICIES.grantPolicy"
            htmlFor="policies.EXPENSE_POLICIES.grantPolicy"
            error={expensePolicyErrors?.grantPolicy}
            disabled={isSubmittingSettings}
            labelProps={{ mb: 2, pt: 2, lineHeight: '18px', fontWeight: 'bold' }}
            label={formatMessage(messages['grantExpensePolicy.label'])}
          >
            {inputProps =>
              loading ? (
                <LoadingPlaceholder height={50} width={1} />
              ) : (
                <RichTextEditor
                  key={data?.account?.policies?.EXPENSE_POLICIES?.grantPolicy}
                  data-cy="grant-expense-policy-input"
                  withBorders
                  showCount
                  maxLength={EXPENSE_POLICY_MAX_LENGTH}
                  error={expensePolicyErrors?.grantPolicy}
                  version="simplified"
                  editorMinHeight="12.5rem"
                  editorMaxHeight={500}
                  id={inputProps.id}
                  inputName={inputProps.name}
                  onChange={e => formik.handleChange(e)}
                  placeholder={formatMessage(messages['grantExpensePolicy.placeholder'])}
                  defaultValue={data?.account?.policies?.EXPENSE_POLICIES?.grantPolicy || ''}
                  fontSize="14px"
                />
              )
            }
          </StyledInputField>
          <P fontSize="14px" lineHeight="18px" color="black.600" my={2}>
            <FormattedMessage
              id="collective.grantExpensePolicy.description"
              defaultMessage="It can be daunting to request a grant if you're not sure what's allowed. Provide a clear policy to guide grant requesters."
            />
          </P>

          <StyledInputField
            name="policies.EXPENSE_POLICIES.titlePolicy"
            htmlFor="policies.EXPENSE_POLICIES.titlePolicy"
            error={expensePolicyErrors?.titlePolicy}
            disabled={isSubmittingSettings}
            labelProps={{ mb: 2, pt: 2, lineHeight: '18px', fontWeight: 'bold' }}
            label={formatMessage(messages['titleExpensePolicy.label'])}
          >
            {inputProps =>
              loading ? (
                <LoadingPlaceholder height={50} width={1} />
              ) : (
                <RichTextEditor
                  key={data?.account?.policies?.EXPENSE_POLICIES?.titlePolicy}
                  data-cy="title-expense-policy-input"
                  withBorders
                  showCount
                  maxLength={EXPENSE_POLICY_MAX_LENGTH}
                  error={expensePolicyErrors?.titlePolicy}
                  version="simplified"
                  editorMinHeight="12.5rem"
                  editorMaxHeight={500}
                  id={inputProps.id}
                  inputName={inputProps.name}
                  onChange={formik.handleChange}
                  placeholder={formatMessage(messages['titleExpensePolicy.placeholder'])}
                  defaultValue={data?.account?.policies?.EXPENSE_POLICIES?.titlePolicy || ''}
                  fontSize="14px"
                />
              )
            }
          </StyledInputField>
          <P fontSize="14px" lineHeight="18px" color="black.600" my={2}>
            <FormattedMessage
              id="collective.expensePolicy.description"
              defaultMessage="It can be daunting to file an expense if you're not sure what's allowed. Provide a clear policy to guide expense submitters."
            />
          </P>
        </Container>

        {/* Expense Approvals: For everyone */}
        <Container>
          <SettingsSectionTitle>
            <FormattedMessage id="editCollective.expenseApprovalsPolicy.header" defaultMessage="Expense approvals" />
          </SettingsSectionTitle>
          <StyledCheckbox
            name="authorCannotApproveExpense"
            label={
              <FormattedMessage
                id="editCollective.expenseApprovalsPolicy.authorCannotApprove"
                defaultMessage="Admins cannot approve their own expenses. With this feature turned on, admins will need another admin to approve their expenses"
              />
            }
            onChange={() =>
              formik.setFieldValue('policies', {
                ...formik.values.policies,
                ['EXPENSE_AUTHOR_CANNOT_APPROVE']: {
                  ...formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE'],
                  enabled: !formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.enabled,
                  appliesToHostedCollectives: false,
                  appliesToSingleAdminCollectives: false,
                  amountInCents: 0,
                },
              })
            }
            checked={
              authorCannotApproveExpenseEnforcedByHost ||
              Boolean(formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.enabled)
            }
            disabled={
              isSettingPolicies ||
              (numberOfAdmins < 2 && Boolean(!formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.enabled)) ||
              authorCannotApproveExpenseEnforcedByHost
            }
          />
          <Flex
            ml="1.4rem"
            mt="0.65rem"
            alignItems="center"
            color={!formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.enabled ? 'black.600' : undefined}
          >
            <P mr="1.25rem">
              <FormattedMessage defaultMessage="Enforce for expenses above:" id="8bP95s" />
            </P>
            <InputAmount
              className="max-w-[11em]"
              disabled={
                isSettingPolicies ||
                authorCannotApproveExpenseEnforcedByHost ||
                !formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.enabled
              }
              currency={data?.account?.currency}
              currencyDisplay="CODE"
              placeholder="0"
              value={
                authorCannotApproveExpenseEnforcedByHost
                  ? hostAuthorCannotApproveExpensePolicy!.amountInCents
                  : formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.amountInCents
              }
              onChange={value =>
                formik.setFieldValue('policies', {
                  ...formik.values.policies,
                  ['EXPENSE_AUTHOR_CANNOT_APPROVE']: {
                    ...formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE'],
                    amountInCents: value,
                  },
                })
              }
            />
          </Flex>

          {hasHosting && (
            <React.Fragment>
              <Container
                ml="1.4rem"
                mt="0.65rem"
                color={!formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.enabled ? 'black.600' : undefined}
              >
                <StyledCheckbox
                  name="authorCannotApproveExpense.appliesToHostedCollectives"
                  label={
                    <FormattedMessage
                      id="editCollective.expenseApprovalsPolicy.authorCannotApprove.appliesToHostedCollectives"
                      defaultMessage="Enforce this policy on collectives hosted by you."
                    />
                  }
                  checked={
                    formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.appliesToHostedCollectives as
                      boolean | undefined
                  }
                  disabled={isSettingPolicies || !formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.enabled}
                  onChange={() =>
                    formik.setFieldValue('policies', {
                      ...formik.values.policies,
                      ['EXPENSE_AUTHOR_CANNOT_APPROVE']: {
                        ...formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE'],
                        appliesToHostedCollectives:
                          !formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.appliesToHostedCollectives,
                        appliesToSingleAdminCollectives: false,
                      },
                    })
                  }
                />
              </Container>
              <Container
                ml="1.4rem"
                mt="0.65rem"
                color={
                  !formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.appliesToHostedCollectives
                    ? 'black.600'
                    : undefined
                }
              >
                <StyledCheckbox
                  name="authorCannotApproveExpense.appliesToSingleAdminCollectives"
                  label={
                    <FormattedMessage
                      id="editCollective.expenseApprovalsPolicy.authorCannotApprove.appliesToSingleAdminCollectives"
                      defaultMessage="Enforce this policy on collectives with a single admin."
                    />
                  }
                  checked={
                    formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.appliesToSingleAdminCollectives as
                      boolean | undefined
                  }
                  disabled={
                    isSettingPolicies ||
                    !formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.appliesToHostedCollectives
                  }
                  onChange={() =>
                    formik.setFieldValue('policies', {
                      ...formik.values.policies,
                      ['EXPENSE_AUTHOR_CANNOT_APPROVE']: {
                        ...formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE'],
                        appliesToSingleAdminCollectives:
                          !formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.appliesToSingleAdminCollectives,
                      },
                    })
                  }
                />
              </Container>
            </React.Fragment>
          )}
          {numberOfAdmins < 2 && Boolean(!formik.values.policies?.['EXPENSE_AUTHOR_CANNOT_APPROVE']?.enabled) && (
            <P fontSize="14px" lineHeight="18px" color="black.600" ml="1.4rem">
              <FormattedMessage
                id="editCollective.expenseApprovalsPolicy.authorCannotApprove.minAdminRequired"
                defaultMessage="You need to have at least two admins to enable this policy."
              />
            </P>
          )}
        </Container>

        {/* Public Expense submission: For everyone */}
        <Container mt={3}>
          <StyledCheckbox
            name="allow-expense-submission"
            label={formatMessage(messages['expensePolicy.allowExpense'])}
            onChange={() =>
              formik.setFieldValue('disablePublicExpenseSubmission', !formik.values.disablePublicExpenseSubmission)
            }
            defaultChecked={Boolean(formik.values.disablePublicExpenseSubmission)}
          />
        </Container>

        {/* Expense Types: For Organizations */}
        {hasMoneyManagement && (
          <React.Fragment>
            <Container>
              <SettingsSectionTitle>
                <FormattedMessage defaultMessage="Expense types" id="7oAuzt" />
              </SettingsSectionTitle>
              <P mb={2}>
                {!hasHosting ? (
                  <FormattedMessage
                    defaultMessage="Specify the types of expenses allowed for {type, select, ORGANIZATION {your organization} COLLECTIVE {your collective} other {your account}}"
                    id="a9eYkM"
                    values={{ type: collective.type }}
                  />
                ) : (
                  <FormattedMessage
                    id="editCollective.expenseTypes.description"
                    defaultMessage="Specify the types of expenses allowed for all the collectives you're hosting. If you wish to customize these options for specific collectives, head to the <HostedCollectivesLink>Hosted Collectives</HostedCollectivesLink> section."
                    values={{
                      HostedCollectivesLink: getI18nLink({
                        as: Link,
                        href: `/dashboard/${collective.slug}/hosted-collectives`,
                      }),
                    }}
                  />
                )}
              </P>

              {(['RECEIPT', 'INVOICE', 'GRANT'] as const).map(type => (
                <StyledCheckbox
                  key={type}
                  name={`allow-${type}-submission`}
                  label={formatMessage(messages[`expensePolicy.${type}`])}
                  checked={Boolean(formik.values.expenseTypes[type])}
                  onChange={() =>
                    formik.setFieldValue('expenseTypes', {
                      ...formik.values.expenseTypes,
                      [type]: !formik.values.expenseTypes[type],
                    })
                  }
                />
              ))}
            </Container>
            <Container>
              <SettingsSectionTitle>
                <FormattedMessage defaultMessage="Expense categorization" id="apLY+L" />
              </SettingsSectionTitle>
              <P mb={3}>
                <FormattedMessage
                  defaultMessage="Involve expense submitters and collective admins in expense categorization, based on the categories you've set up in your <LinkAccountingCategories>chart of accounts</LinkAccountingCategories>."
                  id="QwktWn"
                  values={{
                    LinkAccountingCategories: getI18nLink({
                      as: Link,
                      href: `/dashboard/${collective.slug}/chart-of-accounts`,
                    }),
                  }}
                />
              </P>

              <div className="mb-1">
                <StyledCheckbox
                  name={`checkbox-EXPENSE_CATEGORIZATION-requiredForExpenseSubmitters`}
                  label={
                    <FormattedMessage
                      defaultMessage="Require expense submitters to select a category when submitting an expense"
                      id="CwU4gm"
                    />
                  }
                  disabled={isUpgradeRequiredForChartOfAccounts}
                  checked={
                    formik.values.policies?.EXPENSE_CATEGORIZATION?.requiredForExpenseSubmitters as boolean | undefined
                  }
                  onChange={({ checked }) => {
                    const newPolicies = cloneDeep(formik.values.policies);
                    set(newPolicies, 'EXPENSE_CATEGORIZATION.requiredForExpenseSubmitters', checked);
                    formik.setFieldValue('policies', newPolicies);
                  }}
                />
              </div>
              {hasHosting && (
                <div>
                  <StyledCheckbox
                    name={`checkbox-EXPENSE_CATEGORIZATION-requiredForCollectiveAdmins`}
                    label={
                      <FormattedMessage
                        defaultMessage="Require collective admins to verify expense categories when reviewing and approving expenses"
                        id="4cDrzh"
                      />
                    }
                    disabled={isUpgradeRequiredForChartOfAccounts}
                    checked={
                      formik.values.policies?.EXPENSE_CATEGORIZATION?.requiredForCollectiveAdmins as boolean | undefined
                    }
                    onChange={({ checked }) => {
                      const newPolicies = cloneDeep(formik.values.policies);
                      set(newPolicies, 'EXPENSE_CATEGORIZATION.requiredForCollectiveAdmins', checked);
                      formik.setFieldValue('policies', newPolicies);
                    }}
                  />
                </div>
              )}
              {isUpgradeRequiredForChartOfAccounts && (
                <UpgradePlanCTA className="mt-4" compact hideBenefits featureKey={FEATURES.CHART_OF_ACCOUNTS} />
              )}
            </Container>
          </React.Fragment>
        )}
        {/* Required Admins: For Host Organizations */}
        {hasHosting && (
          <Container>
            <SettingsSectionTitle>
              <FormattedMessage id="editCollective.admins.header" defaultMessage="Required Admins" />
            </SettingsSectionTitle>
            <P mb={2}>
              <FormattedMessage
                id="editCollective.admins.description"
                defaultMessage="Please specify the minimum number of admins a collective needs to have for being accepted by your fiscal host and to accept contributions."
              />
            </P>
            <Flex gap="12px 24px" mb={3} mt={2} flexDirection={['column', 'row']}>
              <StyledInputField
                disabled={isSubmittingSettings}
                labelFontSize="13px"
                labelFontWeight="700"
                label={<FormattedMessage defaultMessage="Minimum number of admins" id="s01/Qi" />}
                flexGrow={1}
              >
                <StyledSelect
                  inputId="numberOfAdmins"
                  isSearchable={false}
                  options={numberOfAdminsOptions}
                  onChange={option => {
                    // Neither of these selects is clearable, an option is always provided
                    if (option!.value === 0) {
                      formik.setFieldValue('policies', {
                        ...formik.values.policies,
                        COLLECTIVE_MINIMUM_ADMINS: null,
                      });
                    } else {
                      formik.setFieldValue('policies.COLLECTIVE_MINIMUM_ADMINS', {
                        ...formik.values.policies.COLLECTIVE_MINIMUM_ADMINS,
                        numberOfAdmins: option!.value,
                      });
                    }
                  }}
                  value={numberOfAdminsOptions.find(
                    option => option.value === (formik.values.policies?.COLLECTIVE_MINIMUM_ADMINS?.numberOfAdmins || 0),
                  )}
                />
              </StyledInputField>
              <StyledInputField
                disabled={isSubmittingSettings}
                labelFontSize="13px"
                labelFontWeight="700"
                label={<FormattedMessage defaultMessage="Whom does this apply to" id="8F65mn" />}
                flexGrow={1}
              >
                <StyledSelect
                  inputId="applies"
                  isSearchable={false}
                  options={minAdminsApplies}
                  onChange={option =>
                    formik.setFieldValue('policies.COLLECTIVE_MINIMUM_ADMINS', {
                      ...formik.values.policies.COLLECTIVE_MINIMUM_ADMINS,
                      applies: option!.value,
                    })
                  }
                  disabled
                  value={minAdminsApplies[0]}
                />
              </StyledInputField>
            </Flex>
            <StyledCheckbox
              name="minAdminsFreeze"
              label={
                <FormattedMessage
                  defaultMessage="Freeze collectives that don’t meet the minimum requirement"
                  id="FcYV6Y"
                />
              }
              onChange={({ checked }) => {
                formik.setFieldValue('policies.COLLECTIVE_MINIMUM_ADMINS', {
                  ...formik.values.policies.COLLECTIVE_MINIMUM_ADMINS,
                  freeze: checked,
                });
              }}
              checked={Boolean(formik.values.policies?.COLLECTIVE_MINIMUM_ADMINS?.freeze)}
            />
            <P fontSize="14px" lineHeight="18px" color="black.600" ml="1.4rem">
              <FormattedMessage
                defaultMessage="Freezing the collective will prevent them from accepting and distributing contributions till they meet the requirements. This is a security measure to make sure the admins are within their rights. Read More."
                id="mp9gR3"
              />
            </P>
            {formik.values.policies?.COLLECTIVE_MINIMUM_ADMINS?.applies === 'ALL_COLLECTIVES' &&
              formik.values.policies?.COLLECTIVE_MINIMUM_ADMINS?.freeze && (
                <MessageBox type="warning" mt={2} fontSize="13px">
                  <FormattedMessage
                    defaultMessage="Some collectives hosted by you may not fulfill the minimum admin requirements. If you choose to apply the setting to all Collectives, the ones that don't comply will be frozen until they meet the minimum requirements for admins."
                    id="amI2+/"
                  />
                </MessageBox>
              )}
          </Container>
        )}
        {/* Vendors: matches the Vendors menu item, which is gated by hasMoneyManagement */}
        {hasMoneyManagement && (
          <Container>
            <SettingsSectionTitle>
              <FormattedMessage defaultMessage="Vendors" id="RilevA" />
            </SettingsSectionTitle>
            <P mb={3}>
              <FormattedMessage defaultMessage="Who can attribute financial activities to vendors:" id="gQQN76" />
            </P>
            <RadioGroup
              className="mb-1"
              value={formik.values.policies?.USE_VENDOR_POLICY ?? 'HOST_AND_COLLECTIVE_ADMINS'}
              onValueChange={value => {
                const newPolicies = cloneDeep(formik.values.policies);
                set(newPolicies, 'USE_VENDOR_POLICY', value);
                formik.setFieldValue('policies', newPolicies);
              }}
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="HOST_ADMINS" id="USE_VENDOR_POLICY-HOST_ADMINS" />
                <Label htmlFor="USE_VENDOR_POLICY-HOST_ADMINS" className="font-normal">
                  <FormattedMessage
                    defaultMessage="Only Admins of {orgName}"
                    id="0x4xsj"
                    values={{ orgName: collective.name }}
                  />
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="HOST_AND_COLLECTIVE_ADMINS" id="USE_VENDOR_POLICY-HOST_AND_COLLECTIVE_ADMINS" />
                <Label htmlFor="USE_VENDOR_POLICY-HOST_AND_COLLECTIVE_ADMINS" className="font-normal">
                  <FormattedMessage
                    defaultMessage="{orgName} admins and collective admins"
                    id="IaKZQb"
                    values={{ orgName: collective.name }}
                  />
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="ALL_SUBMITTERS" id="USE_VENDOR_POLICY-ALL_SUBMITTERS" />
                <Label htmlFor="USE_VENDOR_POLICY-ALL_SUBMITTERS" className="font-normal">
                  <FormattedMessage defaultMessage="Anybody" id="d6b55T" />
                </Label>
              </div>
            </RadioGroup>
          </Container>
        )}
        {isTaxFormsSupported && (
          <Container>
            <SettingsSectionTitle>
              <FormattedMessage defaultMessage="Tax forms" id="TaxForms" />
            </SettingsSectionTitle>
            <P mb={3}>
              <FormattedMessage
                defaultMessage="Set thresholds for collecting US tax forms (W-9, W-8BEN, W-8BEN-E) from expense payees."
                id="98uNwe"
              />
            </P>

            <div className="flex flex-col gap-4">
              {/* US entities */}
              <div className="flex flex-col rounded-2xl border p-4">
                <div className="mb-2">
                  <h1 className="text-sm/6 font-bold">
                    <FormattedMessage defaultMessage="US registered entities & individuals" id="7o17/Z" />
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    <FormattedMessage
                      defaultMessage="US citizens, residents, green card holders, or US-incorporated entities (W-9 form)."
                      id="6iR6z+"
                    />
                  </p>
                </div>

                <RadioGroup
                  disabled={isUpgradeRequiredForTaxForms || isSettingPolicies}
                  value={
                    isNil(formik.values.policies?.TAX_FORM_THRESHOLDS?.US)
                      ? ''
                      : formik.values.policies.TAX_FORM_THRESHOLDS.US === 0
                        ? 'ALWAYS'
                        : 'THRESHOLD'
                  }
                  onValueChange={value => {
                    const newPolicies = cloneDeep(formik.values.policies);
                    if (value === 'ALWAYS') {
                      set(newPolicies, 'TAX_FORM_THRESHOLDS.US', 0);
                    } else {
                      set(newPolicies, 'TAX_FORM_THRESHOLDS.US', DEFAULT_US_TAX_FORM_THRESHOLD_POST_2026);
                    }
                    formik.setFieldValue('policies', newPolicies);
                  }}
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="ALWAYS" id="TAX_FORM_THRESHOLDS-US-ALWAYS" />
                    <Label htmlFor="TAX_FORM_THRESHOLDS-US-ALWAYS" className="font-normal">
                      <FormattedMessage defaultMessage="Always collect" id="w7uE5w" />
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="THRESHOLD" id="TAX_FORM_THRESHOLDS-US-THRESHOLD" />
                    <Label htmlFor="TAX_FORM_THRESHOLDS-US-THRESHOLD" className="font-normal">
                      <FormattedMessage defaultMessage="Collect over a threshold of total disbursements" id="07q1kL" />
                    </Label>
                  </div>
                </RadioGroup>

                {formik.values.policies?.TAX_FORM_THRESHOLDS?.US !== 0 && (
                  <div className="mt-3">
                    <InputAmount
                      className="max-w-[11em] sm:max-w-1/3"
                      suffix={<FormattedMessage defaultMessage="/ calendar year" id="3Pps87" />}
                      disabled={isUpgradeRequiredForTaxForms || isSettingPolicies}
                      currency={data?.account?.currency || collective.currency || 'USD'}
                      currencyDisplay="CODE"
                      placeholder={`${DEFAULT_US_TAX_FORM_THRESHOLD_POST_2026 / 100}.00`}
                      value={
                        isNil(formik.values.policies?.TAX_FORM_THRESHOLDS?.US)
                          ? undefined
                          : formik.values.policies.TAX_FORM_THRESHOLDS.US
                      }
                      onChange={value => {
                        const newPolicies = cloneDeep(formik.values.policies);
                        set(
                          newPolicies,
                          'TAX_FORM_THRESHOLDS.US',
                          !isNil(value) ? value : DEFAULT_US_TAX_FORM_THRESHOLD_POST_2026,
                        );
                        formik.setFieldValue('policies', newPolicies);
                      }}
                    />
                    {isNil(formik.values.policies?.TAX_FORM_THRESHOLDS?.US) && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        <FormattedMessage
                          defaultMessage="Showing the default statutory threshold. Set a custom amount to override it."
                          id="taxFormThresholds.defaultHint"
                        />
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Non-US entities */}
              <div className="flex flex-col rounded-2xl border p-4">
                <div className="mb-2">
                  <h1 className="text-sm/6 font-bold">
                    <FormattedMessage defaultMessage="Non-US registered entities & individuals" id="24sN51" />
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    <FormattedMessage
                      defaultMessage="Foreign individuals and entities (W-8BEN, W-8BEN-E forms)."
                      id="k0Wp0e"
                    />
                  </p>
                </div>

                <RadioGroup
                  disabled={isUpgradeRequiredForTaxForms || isSettingPolicies}
                  value={
                    isNil(formik.values.policies?.TAX_FORM_THRESHOLDS?.NON_US)
                      ? ''
                      : formik.values.policies.TAX_FORM_THRESHOLDS.NON_US === 0
                        ? 'ALWAYS'
                        : 'THRESHOLD'
                  }
                  onValueChange={value => {
                    const newPolicies = cloneDeep(formik.values.policies);
                    if (value === 'ALWAYS') {
                      set(newPolicies, 'TAX_FORM_THRESHOLDS.NON_US', 0);
                    } else {
                      set(newPolicies, 'TAX_FORM_THRESHOLDS.NON_US', DEFAULT_US_TAX_FORM_THRESHOLD_POST_2026);
                    }
                    formik.setFieldValue('policies', newPolicies);
                  }}
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="ALWAYS" id="TAX_FORM_THRESHOLDS-NON_US-ALWAYS" />
                    <Label htmlFor="TAX_FORM_THRESHOLDS-NON_US-ALWAYS" className="font-normal">
                      <FormattedMessage defaultMessage="Always collect" id="w7uE5w" />
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="THRESHOLD" id="TAX_FORM_THRESHOLDS-NON_US-THRESHOLD" />
                    <Label htmlFor="TAX_FORM_THRESHOLDS-NON_US-THRESHOLD" className="font-normal">
                      <FormattedMessage defaultMessage="Collect over a threshold of total disbursements" id="07q1kL" />
                    </Label>
                  </div>
                </RadioGroup>

                {formik.values.policies?.TAX_FORM_THRESHOLDS?.NON_US !== 0 && (
                  <div className="mt-3">
                    <InputAmount
                      className="max-w-[11em] sm:max-w-1/3"
                      suffix={<FormattedMessage defaultMessage="/ calendar year" id="3Pps87" />}
                      disabled={isUpgradeRequiredForTaxForms || isSettingPolicies}
                      currency={data?.account?.currency || collective.currency || 'USD'}
                      currencyDisplay="CODE"
                      placeholder={`${DEFAULT_US_TAX_FORM_THRESHOLD_POST_2026 / 100}.00`}
                      value={
                        isNil(formik.values.policies?.TAX_FORM_THRESHOLDS?.NON_US)
                          ? undefined
                          : formik.values.policies.TAX_FORM_THRESHOLDS.NON_US
                      }
                      onChange={value => {
                        const newPolicies = cloneDeep(formik.values.policies);
                        set(
                          newPolicies,
                          'TAX_FORM_THRESHOLDS.NON_US',
                          !isNil(value) ? value : DEFAULT_US_TAX_FORM_THRESHOLD_POST_2026,
                        );
                        formik.setFieldValue('policies', newPolicies);
                      }}
                    />
                    {isNil(formik.values.policies?.TAX_FORM_THRESHOLDS?.NON_US) && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        <FormattedMessage
                          defaultMessage="Showing the default statutory threshold. Set a custom amount to override it."
                          id="taxFormThresholds.defaultHint"
                        />
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Exclude PayPal expenses from threshold calculations */}
              <div className="flex flex-col rounded-2xl border p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col gap-1">
                    <h1 className="text-sm/6 font-bold">
                      <FormattedMessage
                        defaultMessage="Exclude PayPal expenses from threshold calculations"
                        id="taxFormThresholds.excludePayPalExpenses.label"
                      />
                    </h1>
                    <p className="text-sm text-muted-foreground">
                      <FormattedMessage
                        defaultMessage="PayPal already collects tax forms based on its own thresholds and is responsible for the tax reporting for payees paid through it. By default, PayPal expenses are excluded from your thresholds and will not appear on your 990 forms. Turn this off only if you intentionally want to include PayPal payouts in your fiscal host's reporting."
                        id="taxFormThresholds.excludePayPalExpenses.hint"
                      />
                    </p>
                  </div>
                  <Switch
                    name="checkbox-TAX_FORM_THRESHOLDS-includePayPalExpenses"
                    disabled={isUpgradeRequiredForTaxForms || isSettingPolicies}
                    // The switch is phrased as "exclude PayPal expenses", so ON = exclude = includePayPalExpenses: false.
                    checked={formik.values.policies?.TAX_FORM_THRESHOLDS?.includePayPalExpenses !== true}
                    onCheckedChange={checked => {
                      const newPolicies = cloneDeep(formik.values.policies);
                      set(newPolicies, 'TAX_FORM_THRESHOLDS.includePayPalExpenses', !checked);
                      formik.setFieldValue('policies', newPolicies);
                    }}
                  />
                </div>
              </div>
            </div>

            {isUpgradeRequiredForTaxForms && (
              <UpgradePlanCTA className="mt-4" compact hideBenefits featureKey={FEATURES.TAX_FORMS} />
            )}
          </Container>
        )}

        <div className="mt-10 flex w-full justify-stretch">
          <Button
            data-cy="submit-policy-btn"
            className="w-full"
            loading={isSubmittingSettings || isSubmittingCategories}
            type="submit"
          >
            <FormattedMessage id="save" defaultMessage="Save" />
          </Button>
        </div>
      </form>
    </Flex>
  );
};

export default Policies;
