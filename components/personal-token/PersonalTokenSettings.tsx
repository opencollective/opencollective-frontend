import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Form, Formik } from 'formik';
import { pick } from 'lodash-es';
import { AlertTriangle, Check, Copy } from 'lucide-react';
import { useRouter } from 'next/router';
import { FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import { stripTime } from '../../lib/date-utils';
import { i18nGraphqlException } from '../../lib/errors';
import { gql } from '../../lib/graphql/helpers';
import type {
  PersonalTokenQuery,
  PersonalTokenQueryVariables,
  UpdatePersonalTokenMutation,
  UpdatePersonalTokenMutationVariables,
} from '../../lib/graphql/types/v2/graphql';
import useClipboard from '../../lib/hooks/useClipboard';

import { Flex } from '../Grid';
import { getI18nLink } from '../I18nFormatters';
import Link from '../Link';
import LoadingPlaceholder from '../LoadingPlaceholder';
import MessageBoxGraphqlError from '../MessageBoxGraphqlError';
import StyledButton from '../StyledButton';
import StyledCard from '../StyledCard';
import StyledHr from '../StyledHr';
import StyledInput from '../StyledInput';
import StyledInputFormikField from '../StyledInputFormikField';
import StyledLink from '../StyledLink';
import StyledSelect from '../StyledSelect';
import { H3, H4, P, Span } from '../Text';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { useToast } from '../ui/useToast';
import WarnIfUnsavedChanges from '../WarnIfUnsavedChanges';

import DeletePersonalTokenModal from './DeletePersonalTokenModal';
import { getScopesOptions, validatePersonalTokenValues } from './lib';

const personalTokenSettingsFragment = gql`
  fragment PersonalTokenSettings on PersonalToken {
    id
    name
    scope
    expiresAt
    preAuthorize2FA
    token
  }
`;

const personalTokenQuery = gql`
  query PersonalToken($id: String!) {
    personalToken(id: $id) {
      id
      ...PersonalTokenSettings
    }
  }
  ${personalTokenSettingsFragment}
`;

const updatePersonalTokenMutation = gql`
  mutation UpdatePersonalToken($personalToken: PersonalTokenUpdateInput!) {
    updatePersonalToken(personalToken: $personalToken) {
      id
      ...PersonalTokenSettings
    }
  }
  ${personalTokenSettingsFragment}
`;

const CodeContainer = styled(Span)`
  overflow-wrap: anywhere;
  user-select: all;
  margin-right: 8px;
`;

const ObfuscatedClientSecret = ({ secret }: { secret: string | null | undefined }) => {
  const [show, setShow] = React.useState(false);
  const { isCopied, copy } = useClipboard();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {show && <CodeContainer data-cy="unhidden-secret">{secret}</CodeContainer>}
      <StyledLink data-cy="show-secret-btn" as="button" color="blue.600" onClick={() => setShow(!show)}>
        {show ? (
          <FormattedMessage id="Hide" defaultMessage="Hide" />
        ) : (
          <FormattedMessage defaultMessage="Show" id="K7AkdL" />
        )}
      </StyledLink>
      <Button data-cy="copy-token-btn" size="xs" variant="outline" onClick={() => copy(secret)}>
        {isCopied ? <Check size={14} /> : <Copy size={14} />}
        {isCopied ? (
          <FormattedMessage id="Clipboard.Copied" defaultMessage="Copied!" />
        ) : (
          <FormattedMessage id="Clipboard.CopyShort" defaultMessage="Copy" />
        )}
      </Button>
    </div>
  );
};

const LABEL_STYLES = { fontWeight: 700, fontSize: '16px', lineHeight: '24px' };

const PersonalTokenSettings = ({ backPath, id }: { backPath: string; id: string }) => {
  const intl = useIntl();
  const router = useRouter();
  const { toast } = useToast();
  const [showDeleteModal, setShowDeleteModal] = React.useState(false);
  const { data, loading, error } = useQuery<PersonalTokenQuery, PersonalTokenQueryVariables>(personalTokenQuery, {
    variables: { id },
  });
  // Only read in the branch rendered once the query succeeded
  const currentToken = data?.personalToken as NonNullable<PersonalTokenQuery['personalToken']>;
  const [updateToken] = useMutation<UpdatePersonalTokenMutation, UpdatePersonalTokenMutationVariables>(
    updatePersonalTokenMutation,
  );

  return (
    <div data-cy="personal-token-settings">
      <P mt={3} mb={4}>
        <StyledLink data-cy="go-back-link" as={Link} color="black.800" href={backPath}>
          &larr; <FormattedMessage defaultMessage="Go back to all your tokens" id="3Sl9Fc" />
        </StyledLink>
      </P>
      {loading ? (
        <LoadingPlaceholder height={300} />
      ) : error ? (
        <MessageBoxGraphqlError error={error} />
      ) : (
        <div>
          <Flex width="100%" alignItems="center">
            <H3 fontSize="18px" fontWeight="700">
              {currentToken.name}
            </H3>
            <StyledHr ml={2} flex="1" borderColor="black.400" />
          </Flex>
          <StyledCard maxWidth="600px" p={3} mt={4}>
            <H4 fontSize="16px" lineHeight="24px" fontWeight="700" color="black.800" mb="20px">
              <FormattedMessage defaultMessage="Personal token" id="AbUTPk" />
            </H4>
            <Flex flexWrap="wrap" justifyContent="space-between">
              <Flex flexDirection="column" width="100%" data-cy="personalToken-token">
                <ObfuscatedClientSecret secret={currentToken.token} />
              </Flex>
            </Flex>
          </StyledCard>
          <P mb={4} mt="10px" fontSize={12} color="black.700" letter-spacing="-0.4px">
            {intl.formatMessage(
              {
                id: 'QPInl0',
                defaultMessage:
                  'Pass this token as the Personal-Token HTTP header or the personalToken query parameter. <Link>More info</Link>.',
              },
              {
                Link: getI18nLink({
                  href: 'https://developers.opencollective.com/',
                  openInNewTab: true,
                }),
              },
            )}
          </P>
          <Formik
            initialValues={{
              ...currentToken,
              name: currentToken.name || '',
              expiresAt: currentToken.expiresAt ? stripTime(currentToken.expiresAt) : '',
              scope: (currentToken.scope || []).map(scope => ({ value: scope, label: scope })),
            }}
            validate={values => validatePersonalTokenValues(intl, values)}
            onSubmit={async (values, { resetForm }) => {
              try {
                const filteredValue = pick(values, ['name', 'scope', 'expiresAt', 'preAuthorize2FA']);
                const personalToken = {
                  ...filteredValue,
                  id,
                  scope: filteredValue.scope.map(s => s.value),
                  expiresAt: filteredValue.expiresAt ? filteredValue.expiresAt : null,
                };
                const result = await updateToken({ variables: { personalToken } });
                toast({
                  variant: 'success',
                  message: intl.formatMessage(
                    { defaultMessage: 'Personal token "{name}" updated', id: 'aS9iWV' },
                    { name: result.data!.updatePersonalToken.name },
                  ),
                });
                resetForm({
                  values: {
                    ...result.data!.updatePersonalToken,
                    // Validated to have at least 3 characters
                    name: result.data!.updatePersonalToken.name as string,
                    expiresAt: stripTime(result.data!.updatePersonalToken.expiresAt),
                    scope: (result.data!.updatePersonalToken.scope || []).map(scope => ({
                      value: scope,
                      label: scope,
                    })),
                  },
                });
              } catch (e) {
                toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
              }
            }}
          >
            {({ isSubmitting, dirty }) => (
              <Form>
                <WarnIfUnsavedChanges hasUnsavedChanges={dirty && !showDeleteModal} />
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
                          checked={field.value}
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
                <Flex gap="16px" justifyContent="space-between" mt={4}>
                  <StyledButton
                    type="submit"
                    buttonStyle="primary"
                    buttonSize="small"
                    loading={isSubmitting}
                    disabled={!dirty}
                    minWidth="125px"
                  >
                    <FormattedMessage defaultMessage="Update token" id="FoRCrl" />
                  </StyledButton>
                  <StyledButton
                    type="button"
                    buttonStyle="dangerSecondary"
                    buttonSize="small"
                    disabled={isSubmitting}
                    onClick={() => setShowDeleteModal(true)}
                    data-cy="personalToken-delete"
                  >
                    <FormattedMessage defaultMessage="Delete token" id="+5KHJy" />
                  </StyledButton>
                </Flex>
              </Form>
            )}
          </Formik>
          {showDeleteModal && (
            <DeletePersonalTokenModal
              personalToken={currentToken}
              onClose={() => setShowDeleteModal(false)}
              onDelete={() => router.push(backPath)}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default PersonalTokenSettings;
