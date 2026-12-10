import React from 'react';
import { clsx } from 'clsx';
import { LockIcon, NotepadText } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

import { CommentType } from '../../lib/graphql/types/v2/graphql';
import { cn } from '../../lib/utils';

import { AccountHoverCard } from '../AccountHoverCard';
import Avatar from '../Avatar';
import HTMLContent from '../HTMLContent';
import InlineEditField from '../InlineEditField';
import RichTextEditor from '../RichTextEditor';

import CommentActions from './CommentActions';
import { CommentMetadata } from './CommentMetadata';
import { editCommentMutation } from './graphql';
import type { CommentProps } from './types';
import { getCommentHighlightClassName, useCommentAnchor } from './useCommentAnchor';

export default function SmallComment(props: CommentProps) {
  const [isEditing, setEditing] = React.useState(false);
  const hasActions = !isEditing;
  const comment = props.comment;
  const { ref, anchorHash, isHighlighted } = useCommentAnchor(comment);
  const isPrivateNote = comment.type === CommentType.PRIVATE_NOTE;

  return (
    <div
      className={cn(
        'relative w-full border-slate-200 px-6 py-4 first:border-none [&:first-child_.timeline-indicator]:top-0 [&:last-child_.timeline-indicator]:-bottom-4 [&:last-child_.timeline-separator]:hidden',
        isPrivateNote ? 'bg-amber-50' : 'first:pt-0',
        getCommentHighlightClassName(isHighlighted),
      )}
      ref={ref}
      data-cy="comment"
      id={anchorHash}
    >
      <div className="timeline-separator absolute right-0 bottom-0 left-11 border-b" />
      <div className="flex justify-between">
        <div className="flex gap-4">
          <div className="relative">
            <div className={clsx('timeline-indicator absolute top-[-16px] bottom-[-16px] left-[20px] border-l')} />
            <AccountHoverCard
              // The hover card handles missing accounts
              account={comment.fromAccount as React.ComponentProps<typeof AccountHoverCard>['account']}
              trigger={
                <div className="relative">
                  <Avatar collective={comment.fromAccount} radius={40} />
                  {isPrivateNote && (
                    <div className="absolute right-[-4px] bottom-[-4px] flex h-[20px] w-[20px] items-center justify-center rounded-full bg-white shadow-sm">
                      <NotepadText className="text-amber-500" size={13} />
                    </div>
                  )}
                </div>
              }
            />
          </div>
          <div>
            <CommentMetadata comment={comment} withoutAvatar />
            <div className="mt-4">
              <InlineEditField
                mutation={editCommentMutation}
                values={comment}
                field="html"
                canEdit={props.canEdit}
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
                    <HTMLContent
                      fontSize="14px"
                      maxCollapsedHeight={400}
                      collapsable
                      collapsePadding={22}
                      content={comment.html ?? undefined}
                      data-cy="comment-body"
                      readMoreMessage={<FormattedMessage defaultMessage="Read more" id="ContributeCard.ReadMore" />}
                    />
                  ) : (
                    <RichTextEditor
                      kind="COMMENT"
                      defaultValue={comment.html ?? undefined}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value)}
                      fontSize="14px"
                      autoFocus
                      setUploading={setUploading}
                      toolbarBackgroundColor={isPrivateNote ? 'var(--color-amber-50)' : 'var(--color-white)'}
                    />
                  )
                }
              </InlineEditField>
            </div>
            {isPrivateNote && (
              <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                <LockIcon size={12} />
                <FormattedMessage
                  defaultMessage="Only visible to host admins"
                  id="Expense.Activity.PaymentError.PrivateNotice"
                />
              </div>
            )}
          </div>
        </div>
        {hasActions && (
          <CommentActions
            comment={comment}
            anchorHash={anchorHash}
            isConversationRoot={props.isConversationRoot}
            canEdit={props.canEdit}
            canDelete={props.canDelete}
            canReply={props.canReply}
            onDelete={props.onDelete}
            onEditClick={() => setEditing(true)}
            onReplyClick={() => {
              props.onReplyClick?.(comment);
            }}
          />
        )}
      </div>
    </div>
  );
}
