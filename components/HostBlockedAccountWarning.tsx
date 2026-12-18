import React from 'react';
import { useQuery } from '@apollo/client';
import { FormattedMessage } from 'react-intl';

import { gql } from '../lib/graphql/helpers';

import MessageBox from './MessageBox';

export const hostBlockedAccountWarningQuery = gql`
  query HostBlockedAccountWarning($slug: String!, $hostSlug: String!) {
    account(slug: $slug) {
      id
      name
      hostBlocks(host: { slug: $hostSlug }) {
        reason
      }
    }
  }
`;

/** For forms where host admins record a contribution: they can go on, but should know the account is blocked */
export const HostBlockedAccountWarning = ({
  hostSlug,
  accountSlug,
}: {
  hostSlug?: string | null;
  accountSlug?: string | null;
}) => {
  const { data } = useQuery(hostBlockedAccountWarningQuery, {
    variables: { slug: accountSlug, hostSlug },
    skip: !accountSlug || !hostSlug,
    // Blocks change often: show what is cached, but check
    fetchPolicy: 'cache-and-network',
  });
  const block = data?.account?.hostBlocks?.[0];

  if (!block) {
    return null;
  }

  return (
    <MessageBox type="warning" withIcon mt={3} data-cy="host-blocked-account-warning">
      <p className="font-medium">
        <FormattedMessage
          defaultMessage="{account} is blocked by your fiscal host"
          id="HostBlock.RecordingWarning"
          values={{ account: data.account.name }}
        />
      </p>
      <p className="break-words">{block.reason}</p>
      <p className="mt-1">
        <FormattedMessage defaultMessage="You can still record this contribution." id="HostBlock.RecordingAllowed" />
      </p>
    </MessageBox>
  );
};
