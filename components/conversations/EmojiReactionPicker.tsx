import React from 'react';
import { useMutation } from '@apollo/client';
import { Manager, Popper, Reference } from 'react-popper';
import styled, { css } from 'styled-components';

import { gql } from '../../lib/graphql/helpers';
import type {
  AddEmojiReactionMutation,
  AddEmojiReactionMutationVariables,
  RemoveEmojiReactionMutation,
  RemoveEmojiReactionMutationVariables,
} from '../../lib/graphql/types/v2/graphql';
import useGlobalBlur from '../../lib/hooks/useGlobalBlur';

import { Flex } from '../Grid';
import AddReactionIcon from '../icons/AddReactionIcon';
import StyledButton from '../StyledButton';
import StyledCard from '../StyledCard';
import StyledRoundButton from '../StyledRoundButton';

const addReactionMutation = gql`
  mutation AddEmojiReaction($emoji: String!, $update: UpdateReferenceInput, $comment: CommentReferenceInput) {
    addEmojiReaction(emoji: $emoji, update: $update, comment: $comment) {
      update {
        id
        reactions
        userReactions
      }
      comment {
        id
        reactions
        userReactions
      }
    }
  }
`;

const removeReactionMutation = gql`
  mutation RemoveEmojiReaction($emoji: String!, $update: UpdateReferenceInput, $comment: CommentReferenceInput) {
    removeEmojiReaction(emoji: $emoji, update: $update, comment: $comment) {
      update {
        id
        reactions
        userReactions
      }
      comment {
        id
        reactions
        userReactions
      }
    }
  }
`;

const Emoji = styled.div`
  font-size: 15px;
`;

const ReactionButton = styled(StyledRoundButton).attrs<{ isSelected?: boolean }>({
  isBorderless: true,
  buttonSize: 'small',
})<{ isSelected?: boolean }>`
  margin: 4px;
  background: ${props => props.theme.colors.white.full} !important;

  ${Emoji} {
    transition: transform 0.15s cubic-bezier(0.2, 0, 0.13, 2);
  }

  &:hover {
    ${Emoji} {
      transform: scale(1.3);
    }
  }

  ${props =>
    props.isSelected &&
    css`
      background: ${props.theme.colors.primary[200]} !important;
    `}
`;

type ReactionCounts = Record<string, number>;

type ReactionEntity =
  | { __typename: 'Update'; id: string; reactions?: ReactionCounts | null; userReactions?: Array<string | null> | null }
  | {
      __typename?: 'Comment';
      id?: string | null;
      reactions?: ReactionCounts | null;
      userReactions?: Array<string | null> | null;
    };

/** Splits the updated entity in the `update` and `comment` fields of the mutation response */
const getEntityResponse = (
  entity: ReactionEntity,
  reactions: ReactionCounts,
  userReactions: Array<string | null>,
): Pick<AddEmojiReactionMutation['addEmojiReaction'], 'update' | 'comment'> => {
  if (entity.__typename === 'Update') {
    return { update: { __typename: entity.__typename, id: entity.id, reactions, userReactions }, comment: null };
  } else {
    return { comment: { __typename: entity.__typename, id: entity.id, reactions, userReactions }, update: null };
  }
};

function getOptimisticResponse(entity: ReactionEntity, emoji: string, isAdding: true): AddEmojiReactionMutation;
function getOptimisticResponse(entity: ReactionEntity, emoji: string, isAdding: false): RemoveEmojiReactionMutation;
function getOptimisticResponse(
  entity: ReactionEntity,
  emoji: string,
  isAdding: boolean,
): AddEmojiReactionMutation | RemoveEmojiReactionMutation {
  const userReactions = entity.userReactions || [];
  if (isAdding) {
    const newCount = (entity.reactions?.[emoji] || 0) + 1;

    return {
      __typename: 'Mutation' as const,
      addEmojiReaction: {
        __typename: 'EmojiReactionResponse' as const,
        ...getEntityResponse(entity, { ...entity.reactions, [emoji]: newCount }, [...userReactions, emoji]),
      },
    };
  } else {
    const newCount = (entity.reactions?.[emoji] || 0) - 1;
    const reactions = { ...entity.reactions, [emoji]: newCount };

    if (!reactions[emoji]) {
      delete reactions[emoji];
    }

    return {
      __typename: 'Mutation' as const,
      removeEmojiReaction: {
        __typename: 'EmojiReactionResponse' as const,
        ...getEntityResponse(
          entity,
          reactions,
          userReactions.filter(userEmoji => userEmoji !== emoji),
        ),
      },
    };
  }
}

/**
 * A component to render the reaction picker on comments.
 */
const EmojiReactionPicker = ({
  comment = null,
  update = null,
}: {
  comment?: (ReactionEntity & { __typename?: 'Comment' }) | null;
  update?: (ReactionEntity & { __typename: 'Update' }) | null;
}) => {
  const emojiFirstRow = ['👍️', '👎', '😀', '🎉'];
  const emojiSecondRow = ['😕', '❤️', '🚀', '👀'];
  const [open, setOpen] = React.useState(false);
  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const [addReaction] = useMutation<AddEmojiReactionMutation, AddEmojiReactionMutationVariables>(addReactionMutation);
  const [removeReaction] = useMutation<RemoveEmojiReactionMutation, RemoveEmojiReactionMutationVariables>(
    removeReactionMutation,
  );

  useGlobalBlur(wrapperRef, outside => {
    if (outside) {
      setOpen(false);
    }
  });

  const getReactionBtnProps = (emoji: string) => {
    let isSelected: boolean | undefined;
    if (comment) {
      isSelected = comment.userReactions?.includes(emoji);
    } else if (update) {
      isSelected = update.userReactions?.includes(emoji);
    }
    return {
      children: <Emoji className="font-emoji">{emoji}</Emoji>,
      isSelected,
      onClick: () => {
        setOpen(false);
        const toggleReaction = (
          entity: ReactionEntity,
          reference: Pick<AddEmojiReactionMutationVariables, 'comment' | 'update'>,
        ) =>
          isSelected
            ? removeReaction({
                variables: { emoji, ...reference },
                optimisticResponse: getOptimisticResponse(entity, emoji, false),
              })
            : addReaction({
                variables: { emoji, ...reference },
                optimisticResponse: getOptimisticResponse(entity, emoji, true),
              });
        if (comment) {
          return toggleReaction(comment, { comment: { id: comment.id } });
        } else if (update) {
          return toggleReaction(update, { update: { id: update.id } });
        }
      },
    };
  };

  return (
    <Manager>
      <div ref={wrapperRef}>
        <Reference>
          {({ ref }) => (
            <StyledButton
              buttonSize="tiny"
              display="inline-block"
              whiteSpace="nowrap"
              onClick={() => setOpen(true)}
              ref={ref}
              margin="4px 8px 4px 0"
              data-cy="comment-reaction-picker-trigger"
            >
              <AddReactionIcon />
            </StyledButton>
          )}
        </Reference>
        {open && (
          <Popper placement="bottom">
            {({ placement, ref, style }) => (
              <StyledCard
                boxShadow="-2px -1px 3px 0px rgba(20, 20, 20, 0.1)"
                zIndex={9999}
                data-placement={placement}
                ref={ref}
                style={style}
                data-cy="comment-reaction-picker-popper"
              >
                <Flex>
                  {emojiFirstRow.map(emoji => (
                    <ReactionButton key={emoji} {...getReactionBtnProps(emoji)} />
                  ))}
                </Flex>
                <Flex>
                  {emojiSecondRow.map(emoji => (
                    <ReactionButton key={emoji} {...getReactionBtnProps(emoji)} />
                  ))}
                </Flex>
              </StyledCard>
            )}
          </Popper>
        )}
      </div>
    </Manager>
  );
};

export default EmojiReactionPicker;
