import React, { useState } from 'react';
import { useMutation } from '@apollo/client';
import { Lock } from '@styled-icons/material/Lock';
import { get } from 'lodash-es';
import type { NextRouter } from 'next/router';
import { withRouter } from 'next/router';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import type { OCError } from '../../lib/errors';
import { createError, ERROR, formatErrorMessage, getErrorFromGraphqlException } from '../../lib/errors';
import { formatFormErrorMessage } from '../../lib/form-utils';
import { gql } from '../../lib/graphql/helpers';
import type { CreateCommentMutation, CreateCommentMutationVariables } from '../../lib/graphql/types/v2/graphql';
import { CommentType } from '../../lib/graphql/types/v2/graphql';
import type LoggedInUser from '../../lib/LoggedInUser';

import Container from '../Container';
import ContainerOverlay from '../ContainerOverlay';
import { Box, Flex } from '../Grid';
import LoadingPlaceholder from '../LoadingPlaceholder';
import MessageBox from '../MessageBox';
import RichTextEditor from '../RichTextEditor';
import SignInOrJoinFree, { SignInOverlayBackground } from '../SignInOrJoinFree';
import StyledCheckbox from '../StyledCheckbox';
import { P } from '../Text';
import { Button } from '../ui/Button';
import { withUser } from '../UserProvider';

import { commentFieldsFragment } from './graphql';

const createCommentMutation = gql`
  mutation CreateComment($comment: CommentCreateInput!) {
    createComment(comment: $comment) {
      id
      ...CommentFields
    }
  }
  ${commentFieldsFragment}
`;

const messages = defineMessages({
  placeholder: {
    id: 'CommentForm.placeholder',
    defaultMessage: 'Type your message...',
  },
  postReply: {
    id: 'CommentForm.PostReply',
    defaultMessage: 'Post reply',
  },
  signInLabel: {
    id: 'CommentForm.SignIn',
    defaultMessage: 'Please sign in to comment:',
  },
  uploadingImage: {
    id: 'uploadImage.isUploading',
    defaultMessage: 'Uploading image...',
  },
});

const getRedirectUrl = (router: NextRouter, id?: string) => {
  const anchor = id ? `#${id}` : '';
  return `/create-account?next=${encodeURIComponent(router.asPath + anchor)}`;
};

const isAutoFocused = (id?: string) => {
  return id && typeof window !== 'undefined' && get(window, 'location.hash') === `#${id}`;
};

/** A small helper to make the form work with params from both API V1 & V2 */
type CommentParams = {
  html: string;
  type?: CommentType;
  ConversationId?: string;
  expense?: { id?: string; legacyId?: number };
  update?: { id?: string; legacyId?: number };
  hostApplication?: { id: string };
};

const prepareCommentParams = (
  html: string,
  conversationId?: string | null,
  expenseId?: string | number | null,
  updateId?: string | number | null,
  hostApplicationId?: string | null,
) => {
  const comment: CommentParams = { html };
  if (conversationId) {
    comment.ConversationId = conversationId;
  } else if (expenseId) {
    comment.expense = {};
    if (typeof expenseId === 'string') {
      comment.expense.id = expenseId;
    } else {
      comment.expense.legacyId = expenseId;
    }
  } else if (updateId) {
    comment.update = {};
    if (typeof updateId === 'string') {
      comment.update.id = updateId;
    } else {
      comment.update.legacyId = updateId;
    }
  } else if (hostApplicationId) {
    comment.hostApplication = { id: hostApplicationId };
  }
  return comment;
};

/**
 * Form for users to post comments on either expenses, conversations or updates.
 * If user is not logged in, the form will default to a sign in/up form.
 */
type CommentFormProps = {
  id?: string;
  ConversationId?: string | null;
  ExpenseId?: string | number | null;
  UpdateId?: string | number | null;
  HostApplicationId?: string | null;
  onSuccess?: (comment: NonNullable<CreateCommentMutation['createComment']>) => unknown;
  /** Injected by `withRouter` */
  router: NextRouter;
  /** Injected by `withUser` */
  loadingLoggedInUser?: boolean;
  /** Injected by `withUser` */
  LoggedInUser?: LoggedInUser | null;
  isDisabled?: boolean;
  canUsePrivateNote?: boolean;
  defaultType?: CommentType;
  replyingToComment?: { id?: string | null; html?: string | null } | null;
  minHeight?: number;
  submitButtonJustify?: React.ComponentProps<typeof Flex>['justifyContent'];
  submitButtonVariant?: React.ComponentProps<typeof Button>['variant'];
};

const CommentForm = ({
  id,
  ConversationId,
  ExpenseId,
  UpdateId,
  HostApplicationId,
  onSuccess,
  router,
  loadingLoggedInUser,
  LoggedInUser,
  isDisabled,
  canUsePrivateNote,
  defaultType = CommentType.COMMENT,
  replyingToComment,
  minHeight = 250,
  submitButtonJustify,
  submitButtonVariant,
}: CommentFormProps) => {
  const [createComment, { loading, error }] = useMutation<CreateCommentMutation, CreateCommentMutationVariables>(
    createCommentMutation,
  );
  const intl = useIntl();
  const [html, setHtml] = useState('');
  const [resetValue, setResetValue] = useState<number | string>();
  const [asPrivateNote, setPrivateNote] = useState(defaultType === CommentType.PRIVATE_NOTE);
  const [validationError, setValidationError] = useState<OCError | null>();
  const [uploading, setUploading] = useState(false);
  const { formatMessage } = intl;
  const isRichTextDisabled = isDisabled || !LoggedInUser || loading;

  const postComment = async (event: React.FormEvent) => {
    event.preventDefault();
    const type = asPrivateNote ? CommentType.PRIVATE_NOTE : CommentType.COMMENT;

    if (!html) {
      setValidationError(createError(ERROR.FORM_FIELD_REQUIRED));
    } else {
      const comment = prepareCommentParams(html, ConversationId, ExpenseId, UpdateId, HostApplicationId);
      if (type) {
        comment.type = type;
      }
      let response: Awaited<ReturnType<typeof createComment>>;
      try {
        response = await createComment({ variables: { comment } });
      } catch {
        return; // The error is displayed below the form through the mutation's `error`
      }

      // The API returns the created comment on success
      const createdComment = response.data!.createComment!;
      setResetValue(createdComment.id ?? undefined);
      if (onSuccess) {
        return onSuccess(createdComment);
      }
    }
  };

  const getDefaultValueWhenReplying = () => {
    let value = `<blockquote><div>${replyingToComment!.html}</div></blockquote>`;
    if (html) {
      value = `${value} ${html}`;
    }
    return value;
  };

  return (
    <Container id={id} position="relative">
      {!loadingLoggedInUser && !LoggedInUser && (
        <ContainerOverlay backgroundType="white">
          <SignInOverlayBackground>
            <SignInOrJoinFree
              routes={{ join: getRedirectUrl(router, id) }}
              signInLabel={formatMessage(messages.signInLabel)}
              hideFooter
              showSubHeading={false}
              showOCLogo={false}
              autoFocus={false}
              noSignInTitle
            />
          </SignInOverlayBackground>
        </ContainerOverlay>
      )}
      <form onSubmit={postComment} data-cy="comment-form">
        {loadingLoggedInUser ? (
          <LoadingPlaceholder height={minHeight} />
        ) : (
          //  When Key is updated the text editor default value will be updated too
          <div key={replyingToComment?.id}>
            <RichTextEditor
              defaultValue={replyingToComment?.id ? getDefaultValueWhenReplying() : undefined}
              kind="COMMENT"
              withBorders
              inputName="html"
              editorMinHeight={minHeight}
              placeholder={formatMessage(messages.placeholder)}
              autoFocus={Boolean(!isRichTextDisabled && isAutoFocused(id))}
              disabled={isRichTextDisabled}
              reset={resetValue}
              fontSize="13px"
              onChange={e => {
                setHtml(e.target.value);
                setValidationError(null);
              }}
              setUploading={setUploading}
            />
          </div>
        )}
        {validationError && (
          <P color="red.500" mt={3}>
            {formatFormErrorMessage(intl, validationError)}
          </P>
        )}
        {error && (
          <MessageBox type="error" withIcon mt={2}>
            {formatErrorMessage(intl, getErrorFromGraphqlException(error))}
          </MessageBox>
        )}
        {canUsePrivateNote && (
          <Box mt={3} alignItems="center" gap={12}>
            <StyledCheckbox
              name="privateNote"
              label={
                <React.Fragment>
                  <FormattedMessage
                    id="CommentForm.PrivateNoteCheckbox"
                    defaultMessage="Post as a private note for the host admins"
                  />{' '}
                  <Lock size="1em" />
                </React.Fragment>
              }
              checked={asPrivateNote}
              onChange={() => setPrivateNote(!asPrivateNote)}
            />
          </Box>
        )}
        <Flex mt={3} alignItems="center" justifyContent={submitButtonJustify} gap={12}>
          <Button
            {...({ minWidth: 150 } as Record<string, unknown>)}
            variant={submitButtonVariant}
            disabled={isDisabled || !LoggedInUser || uploading}
            loading={loading}
            data-cy="submit-comment-btn"
            type="submit"
            name="submit-comment"
          >
            {formatMessage(uploading ? messages.uploadingImage : messages.postReply)}
          </Button>
        </Flex>
      </form>
    </Container>
  );
};

export default withUser(withRouter(CommentForm));
