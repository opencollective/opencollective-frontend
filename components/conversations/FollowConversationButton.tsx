import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Bell } from '@styled-icons/feather/Bell';
import { BellOff } from '@styled-icons/feather/BellOff';
import { get } from 'lodash-es';
import Router from 'next/router';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import { gql } from '../../lib/graphql/helpers';
import type {
  FollowConversationMutation,
  FollowConversationMutationVariables,
  IsUserFollowingConversationQuery,
  IsUserFollowingConversationQueryVariables,
} from '../../lib/graphql/types/v2/graphql';
import type LoggedInUser from '../../lib/LoggedInUser';

import Link from '../Link';
import StyledButton from '../StyledButton';
import StyledTooltip from '../StyledTooltip';
import { Span } from '../Text';
import { withUser } from '../UserProvider';

import { isUserFollowingConversationQuery } from './graphql';

const followConversationMutation = gql`
  mutation FollowConversation($id: String!, $isActive: Boolean) {
    followConversation(id: $id, isActive: $isActive)
  }
`;

const ButtonLabel = styled(Span).attrs({
  display: ['none', 'inline'],
})`
  margin: 0 8px;
`;

/**
 * A button that checks if current user is subscribed to the conversation.
 * Because it fires a request, this button should **not** be used in lists.
 */
type FollowConversationButtonProps = {
  conversationId: string;
  onChange?: (
    isFollowing: boolean | null | undefined,
    loggedInAccount: IsUserFollowingConversationQuery['loggedInAccount'],
  ) => void;
  isCompact?: boolean | null;
  LoggedInUser?: LoggedInUser | null;
  loadingLoggedInUser?: boolean;
};

const FollowConversationButton = ({
  conversationId,
  onChange,
  isCompact,
  LoggedInUser,
  loadingLoggedInUser,
}: FollowConversationButtonProps) => {
  const [followConversation, { loading: submitting }] = useMutation<
    FollowConversationMutation,
    FollowConversationMutationVariables
  >(followConversationMutation);

  const { data, loading } = useQuery<IsUserFollowingConversationQuery, IsUserFollowingConversationQueryVariables>(
    isUserFollowingConversationQuery,
    {
      variables: { id: conversationId },
      skip: !LoggedInUser,
    },
  );

  // When user is logged out
  if (!loadingLoggedInUser && !LoggedInUser) {
    return (
      <StyledTooltip
        display="block"
        content={() => (
          <FormattedMessage
            id="mustBeLoggedInWithLink"
            defaultMessage="You must be <login-link>logged in</login-link>"
            values={{
              'login-link': msg => <Link href={{ pathname: '/signin', query: { next: Router.asPath } }}>{msg}</Link>,
            }}
          />
        )}
      >
        <StyledButton buttonStyle="secondary" minWidth={130} disabled width="100%">
          <FormattedMessage id="actions.follow" defaultMessage="Follow" />
        </StyledButton>
      </StyledTooltip>
    );
  }

  const loggedInAccount = get(data, 'loggedInAccount');
  const isFollowing = get(loggedInAccount, 'isFollowingConversation');
  return (
    <StyledButton
      width="100%"
      minWidth={130}
      buttonStyle={isFollowing ? 'standard' : 'secondary'}
      disabled={!LoggedInUser || loadingLoggedInUser || loading || submitting}
      onClick={() => {
        return followConversation({
          variables: { id: conversationId, isActive: !isFollowing },
          update: (client, { data }) => {
            const isFollowing = get(data, 'followConversation');
            const queryParams = { query: isUserFollowingConversationQuery, variables: { id: conversationId } };
            const cacheData = client.readQuery<IsUserFollowingConversationQuery>(queryParams);
            client.writeQuery<IsUserFollowingConversationQuery>({
              query: isUserFollowingConversationQuery,
              variables: { id: conversationId },
              data: {
                ...cacheData,
                // The query is read from the cache, as the button is disabled until it is loaded
                loggedInAccount: { ...cacheData!.loggedInAccount!, isFollowingConversation: isFollowing! },
              },
            });
          },
        }).then(result => onChange && onChange(result.data!.followConversation, loggedInAccount));
      }}
    >
      {isFollowing ? (
        <React.Fragment>
          <BellOff size="1.2em" />
          <ButtonLabel>
            {isCompact ? (
              <FormattedMessage id="actions.unfollow" defaultMessage="Unfollow" />
            ) : (
              <FormattedMessage id="conversation.unfollow" defaultMessage="Unfollow this Conversation" />
            )}
          </ButtonLabel>
        </React.Fragment>
      ) : (
        <React.Fragment>
          <Bell size="1.2em" />
          <ButtonLabel>
            {isCompact ? (
              <FormattedMessage id="actions.follow" defaultMessage="Follow" />
            ) : (
              <FormattedMessage id="conversation.follow" defaultMessage="Follow this Conversation" />
            )}
          </ButtonLabel>
        </React.Fragment>
      )}
    </StyledButton>
  );
};

export default withUser(FollowConversationButton);
