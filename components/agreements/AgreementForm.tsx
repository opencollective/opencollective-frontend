import React from 'react';
import { useMutation } from '@apollo/client';
import type { FormikProps } from 'formik';
import { Form, Formik } from 'formik';
import { cloneDeep, omit, pick } from 'lodash-es';
import { createPortal } from 'react-dom';
import { FormattedMessage, useIntl } from 'react-intl';

import { getAccountReferenceInput } from '../../lib/collective';
import { stripTime } from '../../lib/date-utils';
import { i18nGraphqlException } from '../../lib/errors';
import { requireFields } from '../../lib/form-utils';
import { gql } from '../../lib/graphql/helpers';
import type {
  Account,
  AddAgreementMutation,
  AddAgreementMutationVariables,
  Agreement,
  EditAgreementMutation,
  EditAgreementMutationVariables,
} from '../../lib/graphql/types/v2/graphql';

import AttachedFilesForm from '../attached-files/AttachedFilesForm';
import CollectivePickerAsync from '../CollectivePickerAsync';
import { useDrawerActionsContainer } from '../Drawer';
import { Flex } from '../Grid';
import StyledInput from '../StyledInput';
import StyledInputFormikField from '../StyledInputFormikField';
import StyledTextarea from '../StyledTextarea';
import { H4 } from '../Text';
import { Button } from '../ui/Button';
import { useToast } from '../ui/useToast';

import { agreementViewFieldsFragment } from './fragments';

const FIELD_LABEL_PROPS = { fontSize: 16, fontWeight: 700 };

const agreementMutationFieldsFragment = gql`
  fragment AgreementMutationFields on Agreement {
    id
    ...AgreementViewFields
    account {
      id
      ... on AccountWithHost {
        # Refetch account agreements count to update the cache
        hostAgreements {
          totalCount
        }
      }
    }
  }
  ${agreementViewFieldsFragment}
`;

const addAgreementMutation = gql`
  mutation AddAgreement(
    $host: AccountReferenceInput!
    $account: AccountReferenceInput!
    $attachment: Upload
    $title: NonEmptyString!
    $notes: String
    $expiresAt: DateTime
  ) {
    addAgreement(
      host: $host
      title: $title
      account: $account
      attachment: $attachment
      expiresAt: $expiresAt
      notes: $notes
    ) {
      id
      ...AgreementMutationFields
    }
  }
  ${agreementMutationFieldsFragment}
`;

const editAgreementMutation = gql`
  mutation EditAgreement(
    $agreement: AgreementReferenceInput!
    $title: NonEmptyString!
    $expiresAt: DateTime
    $notes: String
    $attachment: Upload
  ) {
    editAgreement(agreement: $agreement, title: $title, expiresAt: $expiresAt, notes: $notes, attachment: $attachment) {
      id
      ...AgreementMutationFields
    }
  }
  ${agreementMutationFieldsFragment}
`;

type AgreementFormValues = Partial<Omit<Agreement, 'account'>> & Pick<AgreementFormProps, 'account'>;

const ActionButtons = ({
  formik,
  onCancel,
  ...props
}: {
  formik: FormikProps<AgreementFormValues>;
  onCancel: () => void;
} & Omit<React.ComponentProps<typeof Flex>, 'onCancel'>) => (
  <Flex justifyContent="flex-end" width="100%" {...props}>
    <Button type="button" variant="outline" className="mr-2" onClick={onCancel}>
      <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
    </Button>
    <Button
      type="submit"
      loading={formik.isSubmitting}
      onClick={e => {
        e.preventDefault();
        formik.handleSubmit();
      }}
    >
      {formik.values.id ? (
        <FormattedMessage defaultMessage="Save Changes" id="SaveChanges" />
      ) : (
        <FormattedMessage defaultMessage="Create Agreement" id="LSsYSm" />
      )}
    </Button>
  </Flex>
);

const validateAgreement = (data: AgreementFormValues) => {
  return requireFields(data, ['account', 'title']);
};

export type AgreementFormProps = {
  hostLegacyId: number;
  onCreate: (agreement: Agreement) => void;
  onEdit?: (agreement: Agreement) => void;
  onCancel: () => void;
  agreement?: Agreement;
  account?: Pick<Account, 'id' | 'slug' | 'name' | 'imageUrl'>;
  openFileViewer?: (fileUrl: string) => void;
  disableDrawerActions?: boolean;
};

const AgreementForm = ({
  hostLegacyId,
  agreement,
  account,
  onCreate,
  onEdit,
  onCancel,
  openFileViewer,
  disableDrawerActions,
}: AgreementFormProps) => {
  const intl = useIntl();
  const { toast } = useToast();
  const initialValues: AgreementFormValues = cloneDeep(agreement || { account });
  const drawerActionsContainer = useDrawerActionsContainer();
  const isEditing = Boolean(agreement);
  const mutation = isEditing ? editAgreementMutation : addAgreementMutation;
  const [submitAgreement] = useMutation<
    AddAgreementMutation | EditAgreementMutation,
    AddAgreementMutationVariables | EditAgreementMutationVariables
  >(mutation);
  return (
    <div>
      <H4 mb={32}>
        {isEditing ? (
          <FormattedMessage defaultMessage="Edit Agreement" id="ZhrlbS" />
        ) : (
          <FormattedMessage defaultMessage="Add Agreement" id="apnXKF" />
        )}
      </H4>
      <Formik
        initialValues={initialValues}
        validate={validateAgreement}
        onSubmit={async values => {
          try {
            if (isEditing) {
              const editableFields = ['title', 'expiresAt', 'notes', 'attachment'];
              const variables = { agreement: { id: agreement!.id }, ...pick(values, editableFields) };

              if (variables['attachment']?.id) {
                // If the attachment is not changed, we don't want to send it to the API
                delete variables['attachment'];
              }

              // The form values may hold more fields than the mutation variables, extra variables are ignored by the API
              const result = await submitAgreement({ variables: variables as EditAgreementMutationVariables });
              // The mutation is editAgreementMutation in this branch. The query data is used as an Agreement across the dashboard.
              onEdit?.((result.data as EditAgreementMutation).editAgreement as Agreement);
              toast({
                variant: 'success',
                message: intl.formatMessage({ defaultMessage: 'Agreement updated', id: 'Jy2H0R' }),
              });
            } else {
              const account = getAccountReferenceInput(values.account);
              const variables = { ...values, account, host: { legacyId: hostLegacyId } };
              const result = await submitAgreement({ variables: variables as AddAgreementMutationVariables });
              // The mutation is addAgreementMutation in this branch. The query data is used as an Agreement across the dashboard.
              onCreate?.((result.data as AddAgreementMutation).addAgreement as Agreement);
              toast({
                variant: 'success',
                message: intl.formatMessage({ defaultMessage: 'Agreement created', id: 'Q/kLys' }),
              });
            }
          } catch (e) {
            toast({
              variant: 'error',
              message: i18nGraphqlException(intl, e),
            });
          }
        }}
      >
        {formik => {
          return (
            <Form data-cy="agreement-form">
              <StyledInputFormikField
                name="account"
                label={intl.formatMessage({ defaultMessage: 'Account', id: 'TwyMau' })}
                labelProps={FIELD_LABEL_PROPS}
                mt={3}
              >
                {({ field }) => (
                  <CollectivePickerAsync
                    inputId={field.id}
                    isSearchable
                    error={field.error}
                    hostCollectiveIds={[hostLegacyId]}
                    collective={formik.values.account}
                    disabled={isEditing || account}
                    onChange={({ value }: { value?: AgreementFormValues['account'] | null }) => {
                      formik.setFieldValue('account', value);
                    }}
                  />
                )}
              </StyledInputFormikField>
              <StyledInputFormikField
                name="title"
                label={intl.formatMessage({ id: 'Title', defaultMessage: 'Title' })}
                labelProps={FIELD_LABEL_PROPS}
                mt={3}
              >
                {({ field }) => (
                  <StyledInput
                    {...field}
                    width="100%"
                    maxWidth={500}
                    maxLength={60}
                    onChange={e => formik.setFieldValue('title', e.target.value)}
                  />
                )}
              </StyledInputFormikField>
              <AttachedFilesForm
                title={<FormattedMessage defaultMessage="Agreement file" id="i22tK5" />}
                name="attachment"
                kind="AGREEMENT_ATTACHMENT"
                isMulti={false}
                onChange={file => formik.setFieldValue('attachment', file)}
                defaultValue={formik.values.attachment || undefined}
                openFileViewer={openFileViewer}
              />
              <StyledInputFormikField
                name="expiresAt"
                label={intl.formatMessage({ defaultMessage: 'Expiration date', id: 'CICBj0' })}
                labelProps={FIELD_LABEL_PROPS}
                mt={3}
                required={false}
              >
                {({ field }) => (
                  <StyledInput
                    {...omit(field, ['value', 'onChange', 'onBlur'])}
                    type="date"
                    width="100%"
                    maxLength={60}
                    defaultValue={stripTime(formik.values.expiresAt) ?? undefined}
                    onChange={e => {
                      // Consider date input as UTC
                      formik.setFieldValue('expiresAt', e.target.value ? `${e.target.value}T00:00:00.000Z` : null);
                    }}
                  />
                )}
              </StyledInputFormikField>
              <StyledInputFormikField
                mt={3}
                name="notes"
                required={false}
                label={intl.formatMessage({ id: 'expense.notes', defaultMessage: 'Notes' })}
                labelProps={FIELD_LABEL_PROPS}
                hint={intl.formatMessage({
                  defaultMessage: 'Private note for the host admins.',
                  id: 'drjPaq',
                })}
              >
                {({ field }) => <StyledTextarea {...field} width="100%" minHeight={125} maxLength={3000} showCount />}
              </StyledInputFormikField>
              {drawerActionsContainer && !disableDrawerActions ? (
                createPortal(<ActionButtons formik={formik} onCancel={onCancel} />, drawerActionsContainer)
              ) : (
                <ActionButtons formik={formik} onCancel={onCancel} mt={3} />
              )}
            </Form>
          );
        }}
      </Formik>
    </div>
  );
};

export default AgreementForm;
