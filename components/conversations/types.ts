import type { AccountType, CommentFieldsFragment, CommentType } from '../../lib/graphql/types/v2/graphql';

import type { ThreadActivityData } from './ThreadActivity';

type CommentItem = CommentFieldsFragment;

type ThreadItem = CommentItem | (ThreadActivityData & { __typename?: 'Activity'; id: string });

export type ThreadProps = {
  variant?: undefined;
  items: ThreadItem[];
  onCommentDeleted?: (comment: CommentItem) => void;
  collective?: { slug: string; type: AccountType } | null;
  hasMore: boolean;
  loading?: boolean;
  fetchMore?: () => void;
  getClickedComment?: (comment: CommentItem) => void;
};

export type SmallThreadProps = Omit<ThreadProps, 'variant'> & {
  variant: 'small';
  CommentEntity?: { HostApplicationId?: string | null } | { ExpenseId?: string | null };
  onCommentCreated: (comment: CommentItem) => Promise<void> | void;
  canUsePrivateNote?: boolean;
  defaultType?: CommentType;
  canComment?: boolean;
};

export type ThreadPropsWithVariant = ThreadProps | SmallThreadProps;

export type CommentProps = {
  comment: CommentItem;
  reactions?: Record<string, number> | null;
  canEdit?: boolean | null;
  canDelete?: boolean | null;
  canReply?: boolean | null;
  isConversationRoot?: boolean;
  withoutActions?: boolean;
  maxCommentHeight?: number;
  onDelete?: (comment: CommentItem) => unknown;
  onReplyClick?: (comment: CommentItem) => void;
};

export type CommentPropsWithVariant = CommentProps & {
  variant?: 'small';
};
