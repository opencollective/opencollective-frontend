import React from 'react';
import { useMutation } from '@apollo/client';
import { defineMessage, FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import { i18nGraphqlException } from '../lib/errors';
import { gql } from '../lib/graphql/helpers';
import type { SetTagsMutation, SetTagsMutationVariables } from '../lib/graphql/types/v2/graphql';

import { expenseTagsQuery, UNTAGGED_VALUE } from './dashboard/filters/ExpenseTagsFilter';
import { useToast } from './ui/useToast';
import EditTags, { AutocompleteEditTags } from './EditTags';
import { Flex } from './Grid';
import StyledTag from './StyledTag';

const setTagsMutation = gql`
  mutation SetTags($order: OrderReferenceInput, $expense: ExpenseReferenceInput, $tags: [String!]!) {
    setTags(expense: $expense, order: $order, tags: $tags) {
      order {
        id
        tags
      }
      expense {
        id
        tags
      }
    }
  }
`;

/**
 * Display expense tags, with the ability to edit them. Triggers a migration whenever a tag changes.
 */
const TagsForAdmins = ({ expense, order, suggestedTags }: Pick<TagsProps, 'expense' | 'order' | 'suggestedTags'>) => {
  const [setTags, { loading }] = useMutation<SetTagsMutation, SetTagsMutationVariables>(setTagsMutation);
  // Tags are never null in practice, the API types them as nullable list items
  const tagList = (expense?.tags || order?.tags) as string[] | null | undefined;
  const { toast } = useToast();
  const intl = useIntl();

  const onChange = React.useCallback(
    async (tags: Array<{ label: string; value: string }>) => {
      try {
        // Either an expense or an order is provided to edit the tags of
        const referencedObject = expense ? { expense: { id: expense.id } } : { order: { id: order!.id } };
        await setTags({ variables: { ...referencedObject, tags: tags.map(tag => tag.value) } });
      } catch (e) {
        toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
      }
    },
    [expense, order],
  );

  if (expense) {
    return (
      <AutocompleteEditTags
        disabled={loading}
        value={tagList ?? undefined}
        query={expenseTagsQuery}
        variables={{ account: { slug: expense?.account?.slug } }}
        onChange={onChange}
      />
    );
  }
  return <EditTags disabled={loading} value={tagList ?? undefined} suggestedTags={suggestedTags} onChange={onChange} />;
};

const Tag = styled(StyledTag).attrs({
  variant: 'rounded-right',
})``;

type TagsProps = {
  expense?: {
    id?: string;
    legacyId?: number;
    type?: string;
    tags?: (string | null)[];
    account?: { slug?: string } | null;
  } | null;
  order?: { id?: string; legacyId?: number; tags?: (string | null)[] } | null;
  limit?: number;
  getTagProps?: (tag: string) => Record<string, unknown>;
  children?: (props: {
    key: string;
    tag: string;
    renderedTag: React.ReactElement;
    props: Record<string, unknown>;
  }) => React.ReactNode;
  canEdit?: boolean;
  suggestedTags?: string[];
  showUntagged?: boolean;
};

const Tags = ({
  expense = null,
  order = null,
  limit = 4,
  getTagProps = undefined,
  children = undefined,
  canEdit = false,
  suggestedTags = undefined,
  showUntagged = false,
}: TagsProps) => {
  const intl = useIntl();
  // Tags are never null in practice, the API types them as nullable list items
  const tagList = (expense?.tags || order?.tags) as string[] | null | undefined;

  const renderTag = ({ tag, label }: { tag: string; label?: React.ReactNode }) => {
    const extraTagProps = getTagProps?.(tag) || {};

    const renderedTag = (
      <Tag key={tag} data-cy="expense-tag" {...extraTagProps}>
        {label ?? tag}
      </Tag>
    );

    return children ? children({ key: tag, tag, renderedTag, props: extraTagProps }) : renderedTag;
  };
  return (
    <Flex flexWrap="wrap" alignItems="flex-start" gap={2}>
      {canEdit ? (
        <TagsForAdmins expense={expense} order={order} suggestedTags={suggestedTags} />
      ) : (
        tagList && (
          <React.Fragment>
            {tagList.slice(0, limit).map(tag => renderTag({ tag }))}
            {showUntagged &&
              renderTag({
                tag: UNTAGGED_VALUE,
                label: intl.formatMessage(defineMessage({ defaultMessage: 'Untagged', id: '8/OT+O' })),
              })}

            {tagList.length > limit && (
              <Tag color="black.600" title={tagList.slice(limit).join(', ')}>
                <FormattedMessage
                  id="expenses.countMore"
                  defaultMessage="+ {count} more"
                  values={{ count: tagList.length - limit }}
                />
              </Tag>
            )}
          </React.Fragment>
        )
      )}
    </Flex>
  );
};

export default Tags;
