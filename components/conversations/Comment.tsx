import React from 'react';

import { CommentType } from '../../lib/graphql/types/v2/graphql';

import Container from '../Container';
import { Box, Flex } from '../Grid';
import HTMLContent from '../HTMLContent';
import InlineEditField from '../InlineEditField';
import RichTextEditor from '../RichTextEditor';

import CommentActions from './CommentActions';
import { CommentMetadata } from './CommentMetadata';
import EmojiReactionPicker from './EmojiReactionPicker';
import CommentReactions from './EmojiReactions';
import { editCommentMutation } from './graphql';
import SmallComment from './SmallComment';
import type { CommentProps, CommentPropsWithVariant } from './types';
import { getCommentHighlightClassName, useCommentAnchor } from './useCommentAnchor';

/**
 * Render a comment.
 *
 * /!\ Can only be used with data from API V2.
 */
const Comment = ({
  comment,
  canEdit,
  canDelete,
  maxCommentHeight,
  isConversationRoot,
  onDelete,
  reactions,
  canReply,
  onReplyClick,
}: CommentProps) => {
  const [isEditing, setEditing] = React.useState(false);
  const hasActions = !isEditing;
  const { ref, anchorHash, isHighlighted } = useCommentAnchor(comment);
  const isPrivateNote = comment.type === CommentType.PRIVATE_NOTE;

  return (
    <Container
      ref={ref}
      width="100%"
      data-cy="comment"
      id={anchorHash}
      className={getCommentHighlightClassName(isHighlighted)}
    >
      <Flex mb={3} justifyContent="space-between">
        <CommentMetadata comment={comment} />
        {hasActions && (
          <CommentActions
            comment={comment}
            anchorHash={anchorHash}
            isConversationRoot={isConversationRoot}
            canEdit={canEdit}
            canDelete={canDelete}
            canReply={canReply}
            onDelete={onDelete}
            onEditClick={() => setEditing(true)}
            onReplyClick={() => {
              onReplyClick?.(comment);
            }}
          />
        )}
      </Flex>

      <Box
        {...({ position: 'relative' } as Record<string, unknown>)}
        maxHeight={maxCommentHeight}
        css={{ overflowY: 'auto' }}
      >
        <InlineEditField
          mutation={editCommentMutation}
          values={comment}
          field="html"
          canEdit={canEdit}
          canDelete={canDelete}
          isEditing={isEditing}
          showEditIcon={false}
          prepareVariables={(comment: { id: string }, html: string) => ({ comment: { id: comment.id, html } })}
          disableEditor={() => setEditing(false)}
          warnIfUnsavedChanges
          required
        >
          {({
            isEditing,
            setValue,
            setUploading,
          }: {
            isEditing: boolean;
            setValue: (draft: string) => void;
            setUploading?: (uploading: boolean) => void;
          }) =>
            !isEditing ? (
              <HTMLContent content={comment.html ?? undefined} fontSize="13px" data-cy="comment-body" />
            ) : (
              <RichTextEditor
                kind="COMMENT"
                defaultValue={comment.html ?? undefined}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value)}
                fontSize="13px"
                autoFocus
                setUploading={setUploading}
                toolbarBackgroundColor={isPrivateNote ? 'var(--color-amber-50)' : 'var(--color-white)'}
              />
            )
          }
        </InlineEditField>
        {(reactions || canReply) && (
          <Flex mt={3} flexWrap="wrap" data-cy="comment-reactions">
            {reactions && <CommentReactions reactions={reactions} />}
            {canReply && <EmojiReactionPicker comment={comment} />}
          </Flex>
        )}
      </Box>
    </Container>
  );
};

export default function CommentComponent(props: CommentPropsWithVariant) {
  if (props.variant === 'small') {
    return <SmallComment {...props} />;
  }

  return <Comment {...props} />;
}
