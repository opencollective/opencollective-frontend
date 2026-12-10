import React from 'react';
import { useMutation } from '@apollo/client';
import { Field, Form, Formik } from 'formik';
import { assign, cloneDeep, get, pick } from 'lodash-es';
import type { MessageDescriptor, MessageValue, NoMessageValues } from 'react-intl';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import { CollectiveType } from '../lib/constants/collectives';
import roles from '../lib/constants/roles';
import { getErrorFromGraphqlException, i18nGraphqlException } from '../lib/errors';
import { API_V1_CONTEXT, gqlV1 } from '../lib/graphql/helpers';
import { isValidEmail } from '../lib/utils';
import type LoggedInUser from '@/lib/LoggedInUser';

import { Button } from './ui/Button';
import { createVendorFromMiniFormMutation } from './vendors/queries';
import { createIndividualFromMiniFormMutation } from './CreateCollectiveMiniFormMutations';
import InputTypeCountry from './InputTypeCountry';
import MessageBox from './MessageBox';
import StyledInput from './StyledInput';
import StyledInputField from './StyledInputField';
import StyledInputFormikField from './StyledInputFormikField';
import StyledTextarea from './StyledTextarea';
import { H5 } from './Text';
import { withUser } from './UserProvider';

const CreateNewMessages: Record<string, MessageDescriptor> = defineMessages({
  [CollectiveType.COLLECTIVE]: {
    id: 'Collective.CreateNew',
    defaultMessage: 'Create new Collective',
  },
  [CollectiveType.USER]: {
    id: 'User.InviteNew',
    defaultMessage: 'Invite new User',
  },
  [CollectiveType.EVENT]: {
    id: 'Event.CreateNew',
    defaultMessage: 'Create new Event',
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
  [CollectiveType.COLLECTIVE]: {
    id: 'CreateCollective',
    defaultMessage: 'Create collective',
  },
  [CollectiveType.USER]: {
    id: 'InviteUser',
    defaultMessage: 'Invite user',
  },
  [CollectiveType.EVENT]: {
    id: 'CreateEvent',
    defaultMessage: 'Create event',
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
  readonly adminEmail: NoMessageValues;
  readonly adminName: NoMessageValues;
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
  adminEmail: {
    id: 'NewOrganization.Admin.Email',
    defaultMessage: 'Admin email address',
  },
  adminName: {
    id: 'NewOrganization.Admin.Name',
    defaultMessage: 'Admin name',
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

type MiniFormMember = { member: { email?: string; name?: string; id?: number }; role?: string };

type MiniFormValues = {
  members: MiniFormMember[];
  email: string;
  name: string;
  website: string;
  legalName?: string;
  vendorInfo?: { contact?: { name?: string; email?: string } };
};

type MiniFormCollective = Omit<MiniFormValues, 'email' | 'members'> & {
  email?: string;
  members?: MiniFormMember[];
  type: CreateCollectiveMiniFormProps['type'];
  location?: { address?: string; country?: string };
  ParentCollectiveId?: number;
};

/** Prepare mutation variables based on collective type */
const prepareMutationVariables = (collective: MiniFormCollective) => {
  const includeLocation = collective.location?.address || collective.location?.country;
  const locationFields = includeLocation ? ['location.address', 'location.country'] : [];

  if (collective.type === CollectiveType.USER) {
    return { individual: pick(collective, ['name', 'legalName', 'email']) };
  } else if (collective.type === CollectiveType.ORGANIZATION) {
    // Organizations always have their admin members
    collective.members!.forEach(member => (member.role = roles.ADMIN));
    return { collective: pick(collective, ['name', 'legalName', 'type', 'website', 'members', ...locationFields]) };
  } else if (collective.type === CollectiveType.VENDOR) {
    return {
      collective: pick(collective, ['name', 'legalName', 'type', 'website', 'ParentCollectiveId', 'vendorInfo']),
    };
  } else {
    return { collective: pick(collective, ['name', 'type', 'website', ...locationFields]) };
  }
};

const createCollectiveMutation = gqlV1 /* GraphQL */ `
  mutation CreateCollective($collective: CollectiveInputType!) {
    createCollective(collective: $collective) {
      id
      name
      legalName
      slug
      type
      imageUrl(height: 64)
      location {
        id
        address
        country
      }
      members {
        id
        role
        member {
          id
          slug
          name
        }
      }
    }
  }
`;

interface CreateCollectiveMiniFormProps {
  /** The collective type to create */
  type: (typeof CollectiveType)[keyof typeof CollectiveType];
  /** Called when cancel is clicked */
  onCancel(...args: unknown[]): unknown;
  /** Called with the collective created when the function succeed */
  onSuccess(...args: unknown[]): unknown;
  /** If true, the logged in user will be added as an admin of the collective */
  addLoggedInUserAsAdmin?: boolean;
  /** @ignore from withUser */
  LoggedInUser?: LoggedInUser | null;
  /** @ignore from withUser */
  refetchLoggedInUser?(...args: unknown[]): unknown;
  /** If true, this does not render the 'admin name' and 'admin email' for create org form */
  excludeAdminFields?: boolean;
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
  LoggedInUser,
  refetchLoggedInUser,
  excludeAdminFields,
  optionalFields,
  email = '',
  name = '',
  otherInitialValues = {},
  vendorVisibleToAccountIds,
}: CreateCollectiveMiniFormProps) => {
  const isUser = type === CollectiveType.USER;
  const isCollective = type === CollectiveType.COLLECTIVE;
  const isOrganization = type === CollectiveType.ORGANIZATION;
  const isVendor = type === CollectiveType.VENDOR;
  const noAdminFields = isOrganization && excludeAdminFields;
  const useV2VendorMutation = isVendor && Array.isArray(vendorVisibleToAccountIds);
  const mutation = useV2VendorMutation
    ? createVendorFromMiniFormMutation
    : isUser
      ? createIndividualFromMiniFormMutation
      : createCollectiveMutation;
  const [createCollective, { error: submitError }] = useMutation(mutation, {
    context: useV2VendorMutation || isUser ? undefined : API_V1_CONTEXT,
  });
  const intl = useIntl();
  const { formatMessage } = intl;

  const initialValues: MiniFormValues = {
    ...otherInitialValues,
    members: [{ member: { email, name } }],
    email,
    name,
    website: '',
  };

  const validate = (values: MiniFormValues) => {
    const errors: Record<string, unknown> = {};

    if (isOrganization && !excludeAdminFields) {
      if (!get(values, 'members[0].member.email') || !isValidEmail(get(values, 'members[0].member.email'))) {
        errors.members = [{ member: { email: formatMessage(msg.invalidEmail) } }];
      }
      if (!get(values, 'members[0].member.name')) {
        if (!errors.members) {
          errors.members = [{ member: { name: formatMessage(msg.invalidName) } }];
        } else {
          // `errors.members` is set above when the email is invalid
          (errors.members as MiniFormMember[])[0].member.name = formatMessage(msg.invalidName);
        }
      }
    } else if (isUser) {
      if (!values.email || !isValidEmail(values.email)) {
        errors.email = formatMessage(msg.invalidEmail);
      }
    }
    if (!values.name) {
      errors.name = formatMessage(msg.invalidName);
    }

    return errors;
  };

  const submit = (formValues: MiniFormValues) => {
    if (useV2VendorMutation) {
      const hostLegacyId = (otherInitialValues as { ParentCollectiveId?: number }).ParentCollectiveId;
      return createCollective({
        variables: {
          host: { legacyId: hostLegacyId },
          vendor: {
            name: formValues.name,
            legalName: formValues.legalName || undefined,
            canBeUsedWithAccounts: vendorVisibleToAccountIds.map(legacyId => ({ legacyId })),
          },
        },
      }).then(({ data }) => onSuccess(data.createVendor));
    }

    let values: MiniFormCollective;
    if (excludeAdminFields) {
      const clonedValues = cloneDeep({ ...formValues, type });
      const assignAdmin = pick(clonedValues, ['name', 'legalName', 'website', 'type']);
      // The logged in user is required to create a collective with `excludeAdminFields`
      values = assign(assignAdmin, { members: [{ member: { id: LoggedInUser!.CollectiveId } }] });
    } else {
      values = cloneDeep({ ...formValues, type });
      if (addLoggedInUserAsAdmin && LoggedInUser && values.members) {
        values.members.push({ member: { id: LoggedInUser.CollectiveId } });
      }
    }
    return createCollective({ variables: prepareMutationVariables(values) }).then(({ data }) => {
      if (addLoggedInUserAsAdmin) {
        // Injected by `withUser`
        refetchLoggedInUser!();
      }

      if (isUser) {
        // Pickers and their callers expect the v1 account shape: numeric `id` and type `USER`
        const { legacyId, ...individual } = data.createIndividual;
        return onSuccess({ ...individual, id: legacyId, type: CollectiveType.USER });
      }
      return onSuccess(data.createCollective);
    });
  };

  return (
    <Formik validate={validate} initialValues={initialValues} onSubmit={submit} validateOnChange={true}>
      {formik => {
        const { errors, touched, isSubmitting } = formik;

        return (
          <Form data-cy="create-collective-mini-form" className="flex h-full flex-col overflow-y-hidden">
            <H5 fontWeight={600}>{CreateNewMessages[type] ? formatMessage(CreateNewMessages[type]) : null}</H5>
            <div className="w-full grow overflow-y-auto pb-4">
              {(isUser || isOrganization) && !noAdminFields && (
                <StyledInputField
                  name={isOrganization ? 'members[0].member.email' : 'email'}
                  htmlFor={isOrganization ? 'members[0].member.email' : 'email'}
                  label={formatMessage(isOrganization ? msg.adminEmail : msg.emailTitle)}
                  error={
                    isOrganization
                      ? get(touched, 'members[0].member.email') && get(errors, 'members[0].member.email')
                      : touched.email && errors.email
                  }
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
              {isOrganization && !noAdminFields && (
                <StyledInputField
                  autoFocus
                  name="members[0].member.name"
                  htmlFor="members[0].member.name"
                  label={formatMessage(msg.adminName)}
                  error={get(touched, 'members[0].member.name') && get(errors, 'members[0].member.name')}
                  mt={3}
                >
                  {inputProps => (
                    <Field as={StyledInput} {...inputProps} width="100%" placeholder="e.g., Jane Doe, Frank Zappa" />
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
                    placeholder={
                      isUser
                        ? 'e.g., Jane Doe, Frank Zappa'
                        : isCollective
                          ? 'e.g., Webpack, Babel'
                          : 'e.g., AirBnb, TripleByte'
                    }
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
