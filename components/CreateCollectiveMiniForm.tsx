import React from 'react';
import { useMutation } from '@apollo/client';
import { Field, Form, Formik } from 'formik';
import { pick } from 'lodash-es';
import type { MessageDescriptor, MessageValue, NoMessageValues } from 'react-intl';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import { suggestSlug } from '../lib/collective';
import { CollectiveType } from '../lib/constants/collectives';
import { getErrorFromGraphqlException, i18nGraphqlException } from '../lib/errors';
import { isValidEmail } from '../lib/utils';

import { Button } from './ui/Button';
import { createVendorFromMiniFormMutation } from './vendors/queries';
import {
  createIndividualFromMiniFormMutation,
  createOrganizationFromMiniFormMutation,
} from './CreateCollectiveMiniFormMutations';
import InputTypeCountry from './InputTypeCountry';
import MessageBox from './MessageBox';
import StyledInput from './StyledInput';
import StyledInputField from './StyledInputField';
import StyledInputFormikField from './StyledInputFormikField';
import StyledTextarea from './StyledTextarea';
import { H5 } from './Text';
import { withUser } from './UserProvider';

const CreateNewMessages: Record<string, MessageDescriptor> = defineMessages({
  [CollectiveType.USER]: {
    id: 'User.InviteNew',
    defaultMessage: 'Invite new User',
  },
  [CollectiveType.ORGANIZATION]: {
    id: 'Organization.CreateNew',
    defaultMessage: 'Create new Organization',
  },
  [CollectiveType.VENDOR]: {
    id: 'Vendor.CreateNew',
    defaultMessage: 'Create new Vendor',
  },
});

const SaveButtonMessage: Record<string, MessageDescriptor> = defineMessages({
  [CollectiveType.USER]: {
    id: 'InviteUser',
    defaultMessage: 'Invite user',
  },
  [CollectiveType.ORGANIZATION]: {
    id: 'CreateOrganization',
    defaultMessage: 'Create organization',
  },
  [CollectiveType.VENDOR]: {
    defaultMessage: 'Create vendor',
    id: 'jrCJwo',
  },
});

const msg = defineMessages<{
  readonly emailTitle: NoMessageValues;
  readonly legalName: NoMessageValues;
  readonly displayName: NoMessageValues;
  readonly website: NoMessageValues;
  readonly contactName: NoMessageValues;
  readonly contactEmail: NoMessageValues;
  readonly cancel: NoMessageValues;
  readonly save: NoMessageValues;
  readonly invalidEmail: NoMessageValues;
  readonly invalidWebsite: NoMessageValues;
  readonly invalidName: NoMessageValues;
  readonly emailAlreadyExists: NoMessageValues;
  readonly examples: { readonly examples: MessageValue };
}>({
  emailTitle: {
    id: 'User.EmailAddress',
    defaultMessage: 'Email address',
  },
  legalName: {
    id: 'LegalName',
    defaultMessage: 'Legal Name',
  },
  displayName: {
    id: 'Fields.displayName',
    defaultMessage: 'Display name',
  },
  website: {
    id: 'Fields.website',
    defaultMessage: 'Website',
  },
  contactName: {
    id: 'ContactName',
    defaultMessage: 'Contact name',
  },
  contactEmail: {
    defaultMessage: "Contact's email",
    id: '9W4YHR',
  },
  cancel: {
    id: 'actions.cancel',
    defaultMessage: 'Cancel',
  },
  save: {
    id: 'save',
    defaultMessage: 'Save',
  },
  invalidEmail: {
    id: 'error.email.invalid',
    defaultMessage: 'Invalid email address',
  },
  invalidWebsite: {
    id: 'error.website.invalid',
    defaultMessage: 'Invalid website address',
  },
  invalidName: {
    id: 'error.name.invalid',
    defaultMessage: 'Name is required',
  },
  emailAlreadyExists: {
    id: 'CreateCollectiveMiniForm.EmailAlreadyExists',
    defaultMessage: 'An account already exists for this email: search for it instead.',
  },
  examples: {
    id: 'examples',
    defaultMessage: 'e.g., {examples}',
  },
});

const labels = defineMessages({
  'location.address': {
    id: 'collective.address.label',
    defaultMessage: 'Address',
  },
  'location.country': {
    id: 'collective.country.label',
    defaultMessage: 'Country',
  },
});

type MiniFormValues = {
  email: string;
  name: string;
  website: string;
  legalName?: string;
  vendorInfo?: { contact?: { name?: string; email?: string } };
  location?: { address?: string; country?: string };
};

const SLUG_USED_ERROR_CODE = 'SLUG_USED';

const getRandomSlugSuffix = () => Math.random().toString(36).slice(2, 6);

interface CreateCollectiveMiniFormProps {
  /** The type of account to create: USER, ORGANIZATION or VENDOR */
  type: (typeof CollectiveType)[keyof typeof CollectiveType];
  /** Called when cancel is clicked */
  onCancel(...args: unknown[]): unknown;
  /** Called with the collective created when the function succeed */
  onSuccess(...args: unknown[]): unknown;
  /** If true, the logged in user is refetched after creation (they become the admin of the new organization) */
  addLoggedInUserAsAdmin?: boolean;
  /** @ignore from withUser */
  refetchLoggedInUser?(...args: unknown[]): unknown;
  /** The collective email */
  email?: string;
  /** The collective name */
  name?: string;
  /** A list of optional fields to include in the form */
  optionalFields?: ('location.address' | 'location.country')[];
  /** Any other initial values to pass to the form */
  otherInitialValues?: object;
  vendorVisibleToAccountIds?: number[];
}

/**
 * A mini-form to create collectives/orgs/users. Meant to be embed in popups or
 * small component where we want to provide just the essential fields.
 */
const CreateCollectiveMiniForm = ({
  type,
  onCancel,
  onSuccess,
  addLoggedInUserAsAdmin,
  refetchLoggedInUser,
  optionalFields,
  email = '',
  name = '',
  otherInitialValues = {},
  vendorVisibleToAccountIds,
}: CreateCollectiveMiniFormProps) => {
  const isUser = type === CollectiveType.USER;
  const isOrganization = type === CollectiveType.ORGANIZATION;
  const isVendor = type === CollectiveType.VENDOR;
  const mutation = isVendor
    ? createVendorFromMiniFormMutation
    : isOrganization
      ? createOrganizationFromMiniFormMutation
      : createIndividualFromMiniFormMutation;
  const [createAccount, { error: submitError }] = useMutation(mutation);
  const intl = useIntl();
  const { formatMessage } = intl;

  const initialValues: MiniFormValues = {
    ...otherInitialValues,
    email,
    name,
    website: '',
  };

  const validate = (values: MiniFormValues) => {
    const errors: Record<string, unknown> = {};

    if (isUser) {
      if (!values.email || !isValidEmail(values.email)) {
        errors.email = formatMessage(msg.invalidEmail);
      }
    }
    if (!values.name) {
      errors.name = formatMessage(msg.invalidName);
    }

    return errors;
  };

  const createOrganization = async (formValues: MiniFormValues) => {
    const organization = {
      name: formValues.name,
      legalName: formValues.legalName || undefined,
      website: formValues.website || undefined,
      countryISO: formValues.location?.country || undefined,
      slug: suggestSlug(formValues.name) || `organization-${getRandomSlugSuffix()}`,
    };
    try {
      return await createAccount({ variables: { organization } });
    } catch (error) {
      if (getErrorFromGraphqlException(error).payload?.code !== SLUG_USED_ERROR_CODE) {
        throw error;
      }
      // The slug derived from the name is taken: retry once with a random suffix
      const slug = `${organization.slug.slice(0, 25)}-${getRandomSlugSuffix()}`;
      return await createAccount({ variables: { organization: { ...organization, slug } } });
    }
  };

  const submit = async (formValues: MiniFormValues) => {
    if (isVendor) {
      const hostLegacyId = (otherInitialValues as { ParentCollectiveId?: number }).ParentCollectiveId;
      const { data } = await createAccount({
        variables: {
          host: { legacyId: hostLegacyId },
          vendor: {
            name: formValues.name,
            legalName: formValues.legalName || undefined,
            vendorInfo: formValues.vendorInfo?.contact ? { contact: formValues.vendorInfo.contact } : undefined,
            canBeUsedWithAccounts: vendorVisibleToAccountIds?.map(legacyId => ({ legacyId })),
          },
        },
      });
      return onSuccess(data.createVendor);
    }

    if (isOrganization) {
      const { data } = await createOrganization(formValues);
      if (addLoggedInUserAsAdmin) {
        // Injected by `withUser`
        refetchLoggedInUser!();
      }
      // Pickers and their callers expect the v1 account shape: numeric `id`
      const { legacyId, ...organization } = data.createOrganization;
      return onSuccess({ ...organization, id: legacyId, type: CollectiveType.ORGANIZATION });
    }

    const { data } = await createAccount({
      variables: { individual: pick(formValues, ['name', 'legalName', 'email']) },
    });
    // Pickers and their callers expect the v1 account shape: numeric `id` and type `USER`
    const { legacyId, ...individual } = data.createIndividual;
    return onSuccess({ ...individual, id: legacyId, type: CollectiveType.USER });
  };

  return (
    <Formik validate={validate} initialValues={initialValues} onSubmit={submit} validateOnChange={true}>
      {formik => {
        const { errors, touched, isSubmitting } = formik;

        return (
          <Form data-cy="create-collective-mini-form" className="flex h-full flex-col overflow-y-hidden">
            <H5 fontWeight={600}>{CreateNewMessages[type] ? formatMessage(CreateNewMessages[type]) : null}</H5>
            <div className="w-full grow overflow-y-auto pb-4">
              {isUser && (
                <StyledInputField
                  name="email"
                  htmlFor="email"
                  label={formatMessage(msg.emailTitle)}
                  error={touched.email && errors.email}
                  mt={3}
                >
                  {inputProps => (
                    <Field
                      as={StyledInput}
                      {...inputProps}
                      type="email"
                      width="100%"
                      placeholder="e.g., jane-doe@youremail.com"
                      data-cy="mini-form-email-field"
                    />
                  )}
                </StyledInputField>
              )}
              <StyledInputField
                autoFocus
                name="name"
                htmlFor="name"
                label={formatMessage(msg.displayName)}
                error={touched.name && errors.name}
                mt={3}
              >
                {inputProps => (
                  <Field
                    as={StyledInput}
                    {...inputProps}
                    width="100%"
                    placeholder={isUser ? 'e.g., Jane Doe, Frank Zappa' : 'e.g., AirBnb, TripleByte'}
                    data-cy="mini-form-name-field"
                  />
                )}
              </StyledInputField>
              {(isUser || isOrganization || isVendor) && (
                <StyledInputField
                  name="legalName"
                  htmlFor="legalName"
                  required={false}
                  label={formatMessage(msg.legalName)}
                  mt={3}
                  isPrivate={isUser}
                  hint={
                    <FormattedMessage
                      id="editCollective.legalName.description"
                      defaultMessage="Legal names are private and used in receipts, tax forms, payment details on expenses, and other non-public contexts. Legal names are only visible to admins."
                    />
                  }
                >
                  {inputProps => (
                    <Field
                      as={StyledInput}
                      {...inputProps}
                      placeholder={intl.formatMessage(msg.examples, {
                        examples: isUser ? 'Jane Mary Doe, Frank Vincent Zappa' : 'Open Collective Inc.',
                      })}
                      width="100%"
                      data-cy="mini-form-legalName-field"
                    />
                  )}
                </StyledInputField>
              )}
              {isVendor && (
                <React.Fragment>
                  <StyledInputField
                    name="vendorInfo.contact.name"
                    htmlFor="vendorInfo.contact.name"
                    required={false}
                    label={formatMessage(msg.contactName)}
                    mt={3}
                  >
                    {inputProps => (
                      <Field
                        as={StyledInput}
                        {...inputProps}
                        placeholder={intl.formatMessage(msg.examples, {
                          examples: 'Jane Mary Doe, Frank Vincent Zappa',
                        })}
                        width="100%"
                      />
                    )}
                  </StyledInputField>
                  <StyledInputField
                    name="vendorInfo.contact.email"
                    htmlFor="vendorInfo.contact.email"
                    required={false}
                    label={formatMessage(msg.contactEmail)}
                    mt={3}
                  >
                    {inputProps => (
                      <Field
                        as={StyledInput}
                        {...inputProps}
                        placeholder={intl.formatMessage(msg.examples, {
                          examples: 'steve@apple.com',
                        })}
                        width="100%"
                      />
                    )}
                  </StyledInputField>
                </React.Fragment>
              )}
              {!(isUser || isVendor) && (
                <StyledInputField
                  name="website"
                  htmlFor="website"
                  label={formatMessage(msg.website)}
                  error={errors.website}
                  mt={3}
                >
                  {inputProps => (
                    <Field
                      as={StyledInput}
                      {...inputProps}
                      placeholder="e.g., opencollective.com"
                      width="100%"
                      data-cy="mini-form-website-field"
                    />
                  )}
                </StyledInputField>
              )}
              {optionalFields?.map(name => (
                <StyledInputFormikField
                  key={name}
                  name={name}
                  htmlFor={`createCollectiveMiniForm-${name}`}
                  label={formatMessage(labels[name])}
                  required={false}
                  mt={3}
                >
                  {({ field, form }) => {
                    switch (field.name) {
                      case 'location.address':
                        return <StyledTextarea {...field} />;
                      case 'location.country':
                        return (
                          <InputTypeCountry
                            {...field}
                            inputId="location.country"
                            onChange={(country: string) => form.setFieldValue(name, country)}
                            maxMenuHeight={95}
                          />
                        );
                      default:
                        return null;
                    }
                  }}
                </StyledInputFormikField>
              ))}
            </div>
            {submitError && (
              <MessageBox type="error" withIcon mt={2}>
                {isUser && getErrorFromGraphqlException(submitError).payload?.code === 'EMAIL_ALREADY_EXISTS'
                  ? formatMessage(msg.emailAlreadyExists)
                  : i18nGraphqlException(intl, submitError)}
              </MessageBox>
            )}
            <div className="flex w-full justify-stretch gap-4 pt-4">
              <Button type="submit" loading={isSubmitting} data-cy="mini-form-save-button" size="sm" className="flex-1">
                {formatMessage(SaveButtonMessage[type]) || formatMessage(msg.save)}
              </Button>
              <Button onClick={() => onCancel()} disabled={isSubmitting} variant="outline" size="sm" className="flex-1">
                {formatMessage(msg.cancel)}
              </Button>
            </div>
          </Form>
        );
      }}
    </Formik>
  );
};

export default withUser(CreateCollectiveMiniForm);
