import React, { useCallback, useEffect } from 'react';
import { useMutation } from '@apollo/client';
import { useFormik } from 'formik';
import { get, pick } from 'lodash-es';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import type { OCError } from '../../lib/errors';
import { createError, ERROR, i18nGraphqlException } from '../../lib/errors';
import FormPersister from '../../lib/form-persister';
import { formatFormErrorMessage } from '../../lib/form-utils';
import { gql } from '../../lib/graphql/helpers';
import type {
  CreateConversationMutation,
  CreateConversationMutationVariables,
} from '../../lib/graphql/types/v2/graphql';
import type LoggedInUser from '../../lib/LoggedInUser';

import EditTags from '../EditTags';
import CreateConversationFAQ from '../faqs/CreateConversationFAQ';
import { Box, Flex } from '../Grid';
import LoadingPlaceholder from '../LoadingPlaceholder';
import MessageBox from '../MessageBox';
import RichTextEditor from '../RichTextEditor';
import StyledButton from '../StyledButton';
import StyledInput from '../StyledInput';
import { H4, P } from '../Text';

const createConversationMutation = gql`
  mutation CreateConversation($title: String!, $html: String!, $account: AccountReferenceInput!, $tags: [String]) {
    createConversation(title: $title, html: $html, account: $account, tags: $tags) {
      id
      slug
      title
      summary
      tags
      createdAt
    }
  }
`;

const messages = defineMessages({
  titlePlaceholder: {
    id: 'CreateConversation.Title.Placeholder',
    defaultMessage: 'Start with a title for your conversation here',
  },
  bodyPlaceholder: {
    id: 'CreateConversation.Body.Placeholder',
    defaultMessage: 'You can add text, links, lists, code snipets, and more here.',
  },
});

type CreateConversationValues = {
  title: string;
  html: string;
  tags: string[];
};

const validate = (values: CreateConversationValues) => {
  const errors: Record<string, OCError> = {};
  const { title, html } = values;

  if (!title) {
    errors.title = createError(ERROR.FORM_FIELD_REQUIRED);
  } else if (title.length < 3) {
    errors.title = createError(ERROR.FORM_FIELD_MIN_LENGTH);
  } else if (title.length > 255) {
    errors.title = createError(ERROR.FORM_FIELD_MAX_LENGTH);
  }

  if (!html) {
    errors.html = createError(ERROR.FORM_FIELD_REQUIRED);
  }

  return errors;
};

/**
 * Form to create a new conversation. User must be authenticated.
 *
 * /!\ Can only be used with data from API V2.
 */
type CreateConversationFormProps = {
  collective: { id: string; slug: string };
  LoggedInUser?: LoggedInUser | null;
  suggestedTags?: string[] | null;
  onSuccess: (conversation: NonNullable<CreateConversationMutation['createConversation']>) => unknown;
  disabled?: boolean;
  loading?: boolean;
};

const CreateConversationForm = ({
  collective,
  LoggedInUser,
  suggestedTags,
  onSuccess,
  disabled = false,
  loading,
}: CreateConversationFormProps) => {
  const intl = useIntl();
  const { slug: collectiveSlug } = collective;
  const { formatMessage } = useIntl();
  const [createConversation, { error: submitError }] = useMutation<
    CreateConversationMutation,
    CreateConversationMutationVariables
  >(createConversationMutation);
  const [formPersister] = React.useState(new FormPersister());
  const [uploading, setUploading] = React.useState(false);

  const { values, errors, getFieldProps, handleSubmit, setFieldValue, setValues, isSubmitting, touched } = useFormik({
    initialValues: {
      title: '',
      html: '',
      tags: [] as string[],
    },
    validate,
    onSubmit: async values => {
      const account = pick(collective, ['id']);
      const response = await createConversation({ variables: { ...values, account } });
      formPersister.clearValues();
      return onSuccess(response.data!.createConversation!);
    },
  });

  // Load values from localstorage
  useEffect(() => {
    if (!loading && LoggedInUser && !values.title && !values.html && !values.tags.length) {
      const id = `conversation-${collectiveSlug}-${LoggedInUser.id}`;
      formPersister.setFormId(id);
    }

    const formValues = formPersister.loadValues();
    if (formValues && !values.title && !values.html && !values.tags.length) {
      setValues(formValues);
    }
  }, [loading, LoggedInUser]);

  // Save values in localstorage
  useEffect(() => {
    if (values.title || values.html || values.tags.length || !formPersister.loadValues()) {
      formPersister.saveValues({ html: values.html, tags: values.tags, title: values.title });
    }
  }, [values.title, values.html, values.tags]);

  const onChangeTags = useCallback(
    (options: Array<{ label: string; value: string }>) =>
      setFieldValue(
        'tags',
        options.map(el => el.value),
      ),
    [setFieldValue],
  );

  return (
    <form onSubmit={handleSubmit}>
      <Flex flexWrap="wrap">
        <Box flex={['1 1 100%', null, null, '1 1']}>
          {loading ? (
            <LoadingPlaceholder height={36} />
          ) : (
            <StyledInput
              {...getFieldProps('title')}
              bare
              data-cy="conversation-title-input"
              error={Boolean(touched.title && errors.title)}
              withOutline
              width="100%"
              fontSize="24px"
              border="none"
              maxLength={255}
              px={0}
              py={0}
              placeholder={formatMessage(messages.titlePlaceholder)}
            />
          )}
          {errors.title && touched.title && (
            <P color="red.500" mt={3}>
              {formatFormErrorMessage(intl, errors.title)}
            </P>
          )}
          <Box my={3}>
            {loading ? (
              <LoadingPlaceholder height={228} />
            ) : (
              <RichTextEditor
                inputName="html"
                {...getFieldProps('html')}
                kind="COMMENT"
                withStickyToolbar
                toolbarOffsetY={0}
                placeholder={formatMessage(messages.bodyPlaceholder)}
                editorMinHeight={225}
                fontSize="13px"
                error={touched.html && errors.html}
                defaultValue={values.html}
                setUploading={setUploading}
              />
            )}
          </Box>
          {errors.html && touched.html && (
            <P color="red.500" mt={3}>
              {/* Formik's `errors` values are typed loosely although `validate` returns `OCError`s */}
              {touched.html && get(errors, 'html.type') === ERROR.FORM_FIELD_REQUIRED && (
                <FormattedMessage id="Error.FieldRequired" defaultMessage="This field is required" />
              )}
            </P>
          )}
        </Box>
        <Box flex="0 1 300px" ml={[null, null, null, 4]}>
          <Box mb={4}>
            <H4 fontWeight="normal" mb={2}>
              <FormattedMessage id="Tags" defaultMessage="Tags" />
            </H4>
            <Box>
              {loading ? (
                <LoadingPlaceholder height={38} />
              ) : (
                <EditTags
                  {...getFieldProps('tags')}
                  suggestedTags={suggestedTags ?? undefined}
                  onChange={onChangeTags}
                />
              )}
            </Box>
          </Box>
          <Box display={['none', null, null, 'block']}>
            <H4 fontWeight="normal" mb={2}>
              <FormattedMessage id="FAQ" defaultMessage="FAQ" />
            </H4>
            <CreateConversationFAQ title={null} withBorderLeft defaultOpen={undefined} />
          </Box>
        </Box>
      </Flex>
      {submitError && (
        <MessageBox type="error" mt={3}>
          {i18nGraphqlException(intl, submitError)}
        </MessageBox>
      )}
      <StyledButton
        type="submit"
        buttonStyle="primary"
        data-cy="submit-new-conversation-btn"
        disabled={disabled || loading || uploading}
        loading={isSubmitting}
        minWidth={200}
        mt={3}
      >
        {uploading ? (
          <FormattedMessage id="uploadImage.isUploading" defaultMessage="Uploading image..." />
        ) : (
          <FormattedMessage id="CreateConversationForm.Submit" defaultMessage="Create Conversation" />
        )}
      </StyledButton>
    </form>
  );
};

export default CreateConversationForm;
