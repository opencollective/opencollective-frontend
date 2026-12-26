import React from 'react';
import { Markup } from 'interweave';
import { size } from 'lodash-es';
import type { MessageValue } from 'react-intl';
import { defineMessages, FormattedDate, FormattedMessage, useIntl } from 'react-intl';

import type { ConversationListFragment } from '../../lib/graphql/types/v2/graphql';

import Avatar from '../Avatar';
import Container from '../Container';
import { Box, Flex } from '../Grid';
import CommentIcon from '../icons/CommentIcon';
import Link from '../Link';
import LinkCollective from '../LinkCollective';
import StyledCard from '../StyledCard';
import { H5, P } from '../Text';

import FollowersAvatars from './FollowersAvatars';

const messages = defineMessages<{ commentsCount: { n: MessageValue } }>({
  commentsCount: {
    id: 'comments.count',
    defaultMessage: '{n, plural, one {# comment} other {# comments}}',
  },
});

type ConversationItem = NonNullable<NonNullable<ConversationListFragment['nodes']>[number]>;

const ConversationListItem = ({
  conversation,
  collectiveSlug,
}: {
  conversation: ConversationItem;
  collectiveSlug: string;
}) => {
  const { formatMessage } = useIntl();
  const { id, slug, title, summary, createdAt, fromAccount, followers, stats } = conversation;
  const hasFollowers = followers && size(followers.nodes) > 0;
  const hasComments = stats && (stats.commentsCount ?? 0) > 0;
  return (
    <Flex>
      <Box mr={3}>
        <LinkCollective collective={fromAccount}>
          <Avatar collective={fromAccount} radius={40} />
        </LinkCollective>
      </Box>
      <div>
        <Link href={`/${collectiveSlug}/conversations/${slug}-${id}`}>
          <H5 wordBreak="break-word" mb={2}>
            {title}
          </H5>
        </Link>
        <P color="black.500" fontSize="12px">
          <FormattedMessage
            id="update.publishedAtBy"
            defaultMessage="Published on {date} by {author}"
            values={{
              date: <FormattedDate value={createdAt} day="numeric" month="long" year="numeric" />,
              author: <LinkCollective collective={fromAccount} />,
            }}
          />
        </P>
        <P color="black.700" mt={2} fontSize="13px" data-cy="conversation-preview">
          <Markup noWrap content={summary} />
        </P>
        {(hasFollowers || hasComments) && (
          <Flex mt={3} alignItems="center">
            {hasFollowers && (
              <Box mr={3}>
                <FollowersAvatars
                  // The API does not return null followers
                  followers={followers.nodes as React.ComponentProps<typeof FollowersAvatars>['followers']}
                  // `hasFollowers` guarantees the followers are fetched, the count is always selected with them
                  totalCount={followers.totalCount!}
                  maxNbDisplayed={3}
                  avatarRadius={24}
                />
              </Box>
            )}
            {hasComments && (
              <Container
                display="flex"
                alignItems="center"
                color="black.500"
                title={formatMessage(messages.commentsCount, { n: stats.commentsCount })}
                fontSize="12px"
                data-cy="replies-count"
              >
                <CommentIcon size="1em" color="#9D9FA3" />
                &nbsp;
                {stats.commentsCount}
              </Container>
            )}
          </Flex>
        )}
      </div>
    </Flex>
  );
};

/**
 * Displays a list of conversations
 */
const ConversationsList = ({
  collectiveSlug,
  conversations,
}: {
  collectiveSlug: string;
  conversations?: ConversationListFragment['nodes'];
}) => {
  if (!conversations || conversations.length === 0) {
    return null;
  }

  return (
    <StyledCard>
      {conversations.map((conversation, idx) => (
        // Nodes of the collection are never null
        <Container key={conversation!.id} borderTop={!idx ? undefined : '1px solid'} borderColor="black.300" p={3}>
          <ConversationListItem collectiveSlug={collectiveSlug} conversation={conversation!} />
        </Container>
      ))}
    </StyledCard>
  );
};

export default ConversationsList;
