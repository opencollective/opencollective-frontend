import React from 'react';
import { gql, useFragment, useMutation } from '@apollo/client';
import { Form, Formik } from 'formik';
import { uniqBy } from 'lodash-es';
import { Building, ChartCandlestick, ChartLine, CreditCard, HandCoins, Landmark, Wallet } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';

import { transactionsImportAssignmentFieldsFragment } from './lib/graphql';
import { DEFAULT_ASSIGNMENT_ACCOUNT_ID } from './lib/types';
import { FEATURES, isFeatureEnabled } from '@/lib/allowed-features';
import { getAccountReferenceInput } from '@/lib/collective';
import type { GraphQLV1Collective } from '@/lib/custom_typings/GraphQLV1';
import { i18nGraphqlException } from '@/lib/errors';
import type {
  Account,
  AccountReferenceInput,
  EditTransactionsImportAssignmentsMutation,
  EditTransactionsImportAssignmentsMutationVariables,
  SetBankAccountBalanceAccountingCategoryMutation,
  SetBankAccountBalanceAccountingCategoryMutationVariables,
  TransactionsImport,
  TransactionsImportAccount,
  TransactionsImportBalanceCategoriesFieldsFragment,
} from '@/lib/graphql/types/v2/graphql';
import type { PlaidDialogStatus } from '@/lib/hooks/usePlaidConnectDialog';

import {
  BalanceAccountingCategoryPicker,
  getBalanceAccountingCategoryOption,
  useHasBalanceCategoriesPreview,
} from '@/components/accounting/BalanceAccountingCategoryPicker';
import CollectivePickerAsync from '@/components/CollectivePickerAsync';
import { DashboardContext } from '@/components/dashboard/DashboardContext';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { useToast } from '@/components/ui/useToast';

const editTransactionsImportAssignmentsMutation = gql`
  mutation EditTransactionsImportAssignments(
    $id: NonEmptyString!
    $assignments: [TransactionsImportAssignmentInput!]!
  ) {
    editTransactionsImport(id: $id, assignments: $assignments) {
      id
      assignments {
        ...TransactionsImportAssignmentFields
      }
    }
  }
  ${transactionsImportAssignmentFieldsFragment}
`;

const setBankAccountBalanceCategoryMutation = gql`
  mutation SetBankAccountBalanceAccountingCategory(
    $transactionsImport: TransactionsImportReferenceInput!
    $importedAccountId: NonEmptyString!
    $accountingCategory: AccountingCategoryReferenceInput
  ) {
    setTransactionsImportAccountBalanceAccountingCategory(
      transactionsImport: $transactionsImport
      importedAccountId: $importedAccountId
      accountingCategory: $accountingCategory
    ) {
      id
      institutionAccounts {
        id
        balanceAccountingCategory {
          id
          code
          name
        }
      }
    }
  }
`;

const transactionsImportBalanceCategoriesFragment = gql`
  fragment TransactionsImportBalanceCategoriesFields on TransactionsImport {
    id
    institutionAccounts {
      id
      name
      type
      subtype
      mask
      balanceAccountingCategory {
        id
        code
        name
      }
    }
  }
`;

const CollectivePickerReactSelectStyles = {
  control: { borderRadius: '12px' },
  menu: { fontSize: '12px' },
};

const getPlaidAccountIcon = (type: string) => {
  switch (type) {
    case 'depository':
      return <Wallet size={16} className="text-blue-500" />;
    case 'credit':
      return <CreditCard size={16} className="text-purple-500" />;
    case 'investment':
      return <ChartLine size={16} className="text-green-500" />;
    case 'loan':
      return <HandCoins size={16} className="text-yellow-500" />;
    case 'brokerage':
      return <ChartCandlestick size={16} className="text-green-500" />;
    default:
      return <Building size={16} className="text-green-500" />;
  }
};

type AssignmentFormValues = Array<{
  importedAccountId: string;
  accounts: Array<Pick<GraphQLV1Collective, 'id'> | Pick<Account, 'id'>>;
}>;

type AccountOption = {
  label: string;
  value: GraphQLV1Collective;
};

const updateValues = (values: AssignmentFormValues, accountId: string, options: readonly AccountOption[] | null) => {
  const assignmentIdx = values.findIndex(assignment => assignment.importedAccountId === accountId);
  const accounts = uniqBy(options?.map(option => option.value) || [], 'id');
  if (assignmentIdx === -1) {
    return [...values, { importedAccountId: accountId, accounts }];
  } else {
    const newArray = [...values];
    newArray[assignmentIdx] = { importedAccountId: accountId, accounts };
    return newArray;
  }
};

export const TransactionsImportAssignmentsForm = ({
  transactionsImport,
  plaidStatus,
  onOpenChange,
  showPlaidDialog,
  isDeleting,
}: {
  transactionsImport: Pick<TransactionsImport, 'id' | 'type' | 'institutionAccounts'> & {
    connectedAccount?: Pick<NonNullable<TransactionsImport['connectedAccount']>, 'id'> | null;
    account: Pick<TransactionsImport['account'], 'legacyId'>;
    assignments: Array<{
      importedAccountId: string;
      accounts: Pick<Account, 'id' | 'slug' | 'type'>[];
    }>;
  };
  plaidStatus: PlaidDialogStatus;
  onOpenChange: (isOpen: boolean) => void;
  showPlaidDialog: ({
    accountSelectionEnabled,
    transactionImportId,
  }: {
    accountSelectionEnabled?: boolean;
    transactionImportId: string;
  }) => void;
  isDeleting: boolean;
}) => {
  const intl = useIntl();
  const { toast } = useToast();
  const { account: dashboardAccount } = React.useContext(DashboardContext);
  const [editTransactionsImportAssignments] = useMutation<
    EditTransactionsImportAssignmentsMutation,
    EditTransactionsImportAssignmentsMutationVariables
  >(editTransactionsImportAssignmentsMutation);
  const [setBankAccountBalanceCategory] = useMutation<
    SetBankAccountBalanceAccountingCategoryMutation,
    SetBankAccountBalanceAccountingCategoryMutationVariables
  >(setBankAccountBalanceCategoryMutation);
  const [savingBalanceCategoryAccountId, setSavingBalanceCategoryAccountId] = React.useState<string | null>(null);
  const hasBalanceCategoriesPreview = useHasBalanceCategoriesPreview();
  const hasChartOfAccounts =
    hasBalanceCategoriesPreview && isFeatureEnabled(dashboardAccount, FEATURES.CHART_OF_ACCOUNTS);
  // Watch the cache: the modal only gets a snapshot of the import
  const watchedImport = useFragment<TransactionsImportBalanceCategoriesFieldsFragment>({
    fragment: transactionsImportBalanceCategoriesFragment,
    from: { __typename: 'TransactionsImport', id: transactionsImport.id },
  });
  // The API builds the list from the accounts stored on the import, it has no `null` entries
  const institutionAccounts = ((watchedImport.complete && watchedImport.data?.institutionAccounts) ||
    transactionsImport.institutionAccounts ||
    []) as TransactionsImportAccount[];
  const onBalanceCategoryChange = async (importedAccountId: string, option: { value: string } | null) => {
    setSavingBalanceCategoryAccountId(importedAccountId);
    try {
      await setBankAccountBalanceCategory({
        variables: {
          transactionsImport: { id: transactionsImport.id },
          importedAccountId,
          accountingCategory: option ? { id: option.value } : null,
        },
      });
      toast({ variant: 'success', message: intl.formatMessage({ id: 'saved', defaultMessage: 'Saved' }) });
    } catch (e) {
      toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
    } finally {
      setSavingBalanceCategoryAccountId(null);
    }
  };

  return (
    <Formik<AssignmentFormValues>
      initialValues={transactionsImport.assignments}
      onSubmit={async (values, { resetForm }) => {
        try {
          const result = await editTransactionsImportAssignments({
            variables: {
              id: transactionsImport.id,
              assignments: values.map(assignment => ({
                importedAccountId: assignment.importedAccountId,
                // There is a reference for each account, as none is empty
                accounts: assignment.accounts.map(getAccountReferenceInput) as AccountReferenceInput[],
              })),
            },
          });

          toast({
            variant: 'success',
            message: intl.formatMessage({ defaultMessage: 'Assignments updated', id: 'RdMtaz' }),
          });

          resetForm({ values: result.data?.editTransactionsImport.assignments });
        } catch (error) {
          toast({ variant: 'error', message: i18nGraphqlException(intl, error) });
        }
      }}
    >
      {({ dirty, isSubmitting, setValues, values }) => {
        const getAssignmentAccounts = (accountId: string) =>
          values.find(assignment => assignment.importedAccountId === accountId)?.accounts || [];
        return (
          <Form>
            {transactionsImport.type === 'PLAID' || transactionsImport.type === 'GOCARDLESS' ? (
              <div className="mt-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-medium">
                    <FormattedMessage defaultMessage="Connected sub-accounts" id="jMHLZq" />
                  </p>
                  {transactionsImport.connectedAccount && transactionsImport.type === 'PLAID' && (
                    <Button
                      variant="outline"
                      size="xs"
                      className="text-xs text-wrap"
                      loading={plaidStatus === 'loading' || plaidStatus === 'active'}
                      disabled={plaidStatus === 'disabled' || isDeleting || isSubmitting}
                      onClick={() =>
                        showPlaidDialog({
                          accountSelectionEnabled: true,
                          transactionImportId: transactionsImport.id,
                        })
                      }
                    >
                      <Landmark size={14} />
                      <FormattedMessage defaultMessage="Update selection" id="FyTcpa" />
                    </Button>
                  )}
                </div>
                <p className="mb-4 text-sm text-muted-foreground">
                  <FormattedMessage
                    defaultMessage="By default, imported transactions will be assigned to the account selected here."
                    id="Neyl6Y"
                  />{' '}
                  <FormattedMessage defaultMessage="You can override this assignment for each account." id="wckrmL" />
                </p>
                {!institutionAccounts.length ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    <FormattedMessage
                      defaultMessage="The accounts for this import are not available."
                      id="settings.accounts.noAccounts"
                    />
                  </p>
                ) : (
                  <div className="max-h-[calc(100vh-200px)] space-y-4 overflow-y-auto">
                    {institutionAccounts.map(account => (
                      <Card className="overflow-hidden p-0 shadow-xs" key={account.id}>
                        <CardContent className="p-3">
                          <div className="mb-2 flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              {account.type ? getPlaidAccountIcon(account.type) : <Landmark size={16} />}
                              <span className="text-sm font-medium text-gray-700">{account.name}</span>
                            </div>
                            {account.mask && (
                              <span className="text-xs font-medium text-gray-500">****{account.mask}</span>
                            )}
                          </div>
                          {account.type ? (
                            <div className="mb-2 flex items-center justify-between text-xs">
                              <span className="text-gray-500 capitalize">
                                {account.type} - {account.subtype}
                              </span>
                            </div>
                          ) : (
                            <div className="mb-2 flex items-center justify-between text-xs">
                              <span className="text-gray-500 capitalize">{account.id}</span>
                            </div>
                          )}
                          <CollectivePickerAsync
                            inputId={`institution-account-${account.id}`}
                            hostCollectiveIds={[transactionsImport.account.legacyId]}
                            isMulti
                            fontSize="12px"
                            collective={getAssignmentAccounts(account.id)}
                            styles={CollectivePickerReactSelectStyles}
                            placeholder={intl.formatMessage(
                              { defaultMessage: 'Assign {account} transactions to…', id: 'KJ1bsa' },
                              { account: account.name },
                            )}
                            disabled={isSubmitting}
                            onChange={(value: readonly AccountOption[] | null) => {
                              setValues(updateValues(values, account.id, value));
                            }}
                            truncationThreshold={30}
                          />
                          {hasChartOfAccounts && (
                            <div className="mt-2">
                              <label
                                className="mb-1 block text-xs font-medium text-gray-500"
                                htmlFor={`institution-account-balance-category-${account.id}`}
                              >
                                <FormattedMessage defaultMessage="Balance / clearing account" id="7XkFoL" />
                              </label>
                              <BalanceAccountingCategoryPicker
                                hostSlug={dashboardAccount?.slug}
                                inputId={`institution-account-balance-category-${account.id}`}
                                value={getBalanceAccountingCategoryOption(account.balanceAccountingCategory)}
                                fontSize="12px"
                                styles={CollectivePickerReactSelectStyles}
                                disabled={savingBalanceCategoryAccountId === account.id}
                                onChange={option => onBalanceCategoryChange(account.id, option)}
                              />
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4">
                <p className="mb-4 text-sm">
                  <FormattedMessage
                    defaultMessage="By default, imported transactions will be assigned to the account selected here."
                    id="Neyl6Y"
                  />
                </p>
                <CollectivePickerAsync
                  inputId={`transactions-import-default-account`}
                  hostCollectiveIds={[transactionsImport.account.legacyId]}
                  isMulti
                  fontSize="12px"
                  collective={getAssignmentAccounts(DEFAULT_ASSIGNMENT_ACCOUNT_ID)}
                  styles={CollectivePickerReactSelectStyles}
                  placeholder={intl.formatMessage({
                    defaultMessage: 'By default, assign transactions to…',
                    id: 'FGQ00F',
                  })}
                  disabled={isSubmitting}
                  onChange={(options: readonly AccountOption[] | null) => {
                    setValues(updateValues(values, DEFAULT_ASSIGNMENT_ACCOUNT_ID, options));
                  }}
                />
              </div>
            )}
            <div className="mt-8 flex justify-between space-x-2">
              <Button
                type="reset"
                variant="outline"
                className="flex-1"
                disabled={isSubmitting}
                onClick={() => onOpenChange(false)}
              >
                <FormattedMessage defaultMessage="Cancel" id="actions.cancel" />
              </Button>
              <Button type="submit" className="flex-1" loading={isSubmitting} disabled={!dirty}>
                <FormattedMessage id="save" defaultMessage="Save" />
              </Button>
            </div>
          </Form>
        );
      }}
    </Formik>
  );
};
