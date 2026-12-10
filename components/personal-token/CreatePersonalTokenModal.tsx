import React from 'react';
import { useMutation } from '@apollo/client';
import { Form, Formik } from 'formik';
import { AlertTriangle } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';

import { stripTime } from '../../lib/date-utils';
import { i18nGraphqlException } from '../../lib/errors';
import { gql } from '../../lib/graphql/helpers';
import type {
  CreatePersonalTokenMutation,
  CreatePersonalTokenMutationVariables,
  OAuthScope,
  PersonalTokensQuery,
} from '../../lib/graphql/types/v2/graphql';

import { Flex } from '../Grid';
import { getI18nLink } from '../I18nFormatters';
import StyledButton from '../StyledButton';
import StyledInput from '../StyledInput';
import StyledInputFormikField from '../StyledInputFormikField';
import StyledModal, { ModalBody, ModalFooter, ModalHeader } from '../StyledModal';
import StyledSelect from '../StyledSelect';
import { Checkbox } from '../ui/Checkbox';
import { useToast } from '../ui/useToast';

import { getScopesOptions, validatePersonalTokenValues } from './lib';

const createPersonalTokenMutation = gql`
  mutation CreatePersonalToken($personalToken: PersonalTokenCreateInput!) {
    createPersonalToken(personalToken: $personalToken) {
      id
      publicId
      name
      scope
      expiresAt
      preAuthorize2FA
    }
  }
`;

const LABEL_STYLES = { fontWeight: 700, fontSize: '14px', lineHeight: '17px' };

const INITIAL_VALUES = {
  name: '',
  scope: [] as Array<{ value: OAuthScope; label: string }>,
  expiresAt: '',
  preAuthorize2FA: false,
};

type CreatePersonalTokenModalProps = Omit<React.ComponentProps<typeof StyledModal>, 'onClose'> & {
  account: NonNullable<PersonalTokensQuery['individual']>;
  onSuccess: (
    personalToken: CreatePersonalTokenMutation['createPersonalToken'],
    account: NonNullable<PersonalTokensQuery['individual']>,
  ) => unknown;
  onClose: () => void;
  disabled?: boolean;
};

const CreatePersonalTokenModal = ({
  account,
  onSuccess,
  onClose,
  disabled,
  ...props
}: CreatePersonalTokenModalProps) => {
  const intl = useIntl();
  const { toast } = useToast();
  const [isWaitingForOnSuccess, setIsWaitingForOnSuccess] = React.useState(false);
  const [createPersonalToken] = useMutation<CreatePersonalTokenMutation, CreatePersonalTokenMutationVariables>(
    createPersonalTokenMutation,
    {
      update: cache => {
        const accountCacheId = cache.identify(account);
        cache.modify({ id: accountCacheId, fields: { personalTokens: (_, { DELETE }) => DELETE } });
      },
    },
  );

  return (
    <StyledModal onClose={onClose} data-cy="create-personal-token-modal" {...props}>
      <ModalHeader>
        <FormattedMessage defaultMessage="Create personal token" id="aZlmi3" />
      </ModalHeader>
      <Formik
        initialValues={INITIAL_VALUES}
        validate={values => validatePersonalTokenValues(intl, values)}
        onSubmit={async values => {
          try {
            const tokenInput = {
              ...values,
              account: { id: account.id },
              scope: values.scope.map(scope => scope.value),
              expiresAt: values.expiresAt ? values.expiresAt : null,
            };
            const result = await createPersonalToken({ variables: { personalToken: tokenInput } });
            toast({
              variant: 'success',
              message: intl.formatMessage(
                { defaultMessage: 'Personal token "{name}" created', id: 'aIdo8o' },
                { name: result.data!.createPersonalToken.name },
              ),
            });
            setIsWaitingForOnSuccess(true);
            await onSuccess(result.data!.createPersonalToken, account);
          } catch (e) {
            toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
          } finally {
            setIsWaitingForOnSuccess(false);
          }
        }}
      >
        {({ isSubmitting }) => (
          <Form>
            <ModalBody mt="36px">
              <StyledInputFormikField
                name="name"
                label={intl.formatMessage({ defaultMessage: 'Token name', id: 'xQXSru' })}
                labelProps={LABEL_STYLES}
                required
              >
                {({ field }) => (
                  <StyledInput
                    {...field}
                    placeholder={intl.formatMessage(
                      { id: 'examples', defaultMessage: 'e.g., {examples}' },
                      { examples: 'Back Your Stack' },
                    )}
                  />
                )}
              </StyledInputFormikField>
              <StyledInputFormikField
                name="scope"
                label={intl.formatMessage({ defaultMessage: 'Scopes', id: 'joDyyj' })}
                labelProps={LABEL_STYLES}
                mt={20}
                hint={intl.formatMessage(
                  {
                    defaultMessage: 'Scopes define what this token can access. <Link>More info</Link>.',
                    id: 'MVWXez',
                  },
                  {
                    Link: getI18nLink({
                      href: 'https://developers.opencollective.com/',
                      openInNewTab: true,
                    }),
                  },
                )}
              >
                {({ form, field }) => (
                  <StyledSelect
                    options={getScopesOptions()}
                    inputId={field.id}
                    error={field.error}
                    name={field.name}
                    defaultValue={field.value}
                    onBlur={() => form.setFieldTouched(field.name, true)}
                    onChange={value => form.setFieldValue(field.name, value)}
                    isMulti
                    data-cy="personal-token-scope"
                  />
                )}
              </StyledInputFormikField>

              <StyledInputFormikField
                name="preAuthorize2FA"
                mt={20}
                labelProps={LABEL_STYLES}
                label={
                  <div className="flex items-center">
                    <AlertTriangle className="mr-2 inline-block" size={16} />
                    <span>
                      {intl.formatMessage({ id: 'token.advancedPrivileges', defaultMessage: 'Advanced privileges' })}
                    </span>
                  </div>
                }
              >
                {({ form, field }) => {
                  return (
                    <div className="my-1 flex items-center">
                      <Checkbox
                        id="preAuthorize2FA-checkbox"
                        onCheckedChange={value => form.setFieldValue(field.name, value)}
                      />
                      <label htmlFor="preAuthorize2FA-checkbox" className="ml-2 text-xs leading-none font-normal">
                        <FormattedMessage
                          defaultMessage="Allow this token to directly use operations that would normally require 2FA"
                          id="JClbMN"
                        />
                      </label>
                    </div>
                  );
                }}
              </StyledInputFormikField>

              <StyledInputFormikField
                name="expiresAt"
                label={intl.formatMessage({ defaultMessage: 'Expiration date', id: 'CICBj0' })}
                labelProps={LABEL_STYLES}
                mt={20}
                hint={intl.formatMessage({
                  defaultMessage: 'Personal tokens can expire after a certain date.',
                  id: 'Slkvpr',
                })}
              >
                {({ field }) => {
                  return <StyledInput {...field} type="date" min={stripTime(new Date())!} />;
                }}
              </StyledInputFormikField>
            </ModalBody>
            <ModalFooter>
              <Flex gap="16px" justifyContent="center">
                <StyledButton
                  type="submit"
                  buttonStyle="primary"
                  buttonSize="small"
                  loading={isSubmitting || isWaitingForOnSuccess}
                  disabled={disabled}
                >
                  <FormattedMessage defaultMessage="Create token" id="c+swVk" />
                </StyledButton>
                <StyledButton
                  type="button"
                  buttonStyle="secondary"
                  buttonSize="small"
                  disabled={isSubmitting}
                  onClick={() => onClose()}
                >
                  <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
                </StyledButton>
              </Flex>
            </ModalFooter>
          </Form>
        )}
      </Formik>
    </StyledModal>
  );
};

export default CreatePersonalTokenModal;
