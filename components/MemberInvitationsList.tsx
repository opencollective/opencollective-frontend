import React from 'react';
import { FormattedMessage } from 'react-intl';

import type { MemberInvitationsPageQuery } from '../lib/graphql/types/v2/graphql';

import { Box, Flex } from './Grid';
import MessageBox from './MessageBox';
import ReplyToMemberInvitationCard from './ReplyToMemberInvitationCard';

/**
 * Displays a `ReplyToMemberInvitationCard` list, scrolling to the given selected
 * element on mount.
 */
type MemberInvitationsListProps = {
  invitations: Array<NonNullable<NonNullable<MemberInvitationsPageQuery['memberInvitations']>[number]>>;
  selectedInvitationId?: number | string | null;
};

const MemberInvitationsList = ({ invitations, selectedInvitationId }: MemberInvitationsListProps) => {
  React.useEffect(() => {
    if (selectedInvitationId) {
      const elem = document.getElementById(`invitation-${selectedInvitationId}`);
      if (elem) {
        const elemTop = elem.getBoundingClientRect().top + window.scrollY;
        window.scroll({ top: elemTop - 100, behavior: 'smooth' });
      }
    }
  }, []);

  if (invitations.length === 0) {
    return (
      <MessageBox type="info" withIcon>
        <FormattedMessage id="MemberInvitations.none" defaultMessage="No pending invitations" />
      </MessageBox>
    );
  }

  return (
    <Flex flexDirection="column" alignItems="center">
      {invitations.map(invitation => (
        <Box key={invitation.id} mb={5}>
          <ReplyToMemberInvitationCard
            invitation={invitation}
            isSelected={invitation.id === selectedInvitationId}
            redirectOnAccept={invitations.length === 1}
          />
        </Box>
      ))}
    </Flex>
  );
};

export default MemberInvitationsList;
