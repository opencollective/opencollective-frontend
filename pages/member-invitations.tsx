import React from 'react';
import { Query } from '@apollo/client/react/components';
import { FormattedMessage } from 'react-intl';

import { getErrorFromGraphqlException } from '../lib/errors';
import { gql } from '../lib/graphql/helpers';
import type { MemberInvitationsPageQuery, MemberInvitationsPageQueryVariables } from '../lib/graphql/types/v2/graphql';
import type LoggedInUser from '../lib/LoggedInUser';

import AuthenticatedPage from '../components/AuthenticatedPage';
import Container from '../components/Container';
import Loading from '../components/Loading';
import MemberInvitationsList from '../components/MemberInvitationsList';
import MessageBox from '../components/MessageBox';
import { H1 } from '../components/Text';

const memberInvitationsPageQuery = gql`
  query MemberInvitationsPage($memberAccount: AccountReferenceInput!) {
    memberInvitations(memberAccount: $memberAccount) {
      id
      inviter {
        id
        slug
        name
        type
      }
      createdAt
      role
      description
      account {
        id
        slug
        name
        type
        imageUrl
        isHost
        ... on AccountWithHost {
          host {
            id
            name
            termsUrl
          }
        }
      }
    }
  }
`;

/**
 * The main page to display collectives. Wrap route parameters and GraphQL query
 * to render `components/collective-page` with everything needed.
 */
class MemberInvitationsPage extends React.Component {
  getSelectedInvitationIdFromRoute() {
    try {
      const hash = window.location.hash;
      const regex = /invitation-(\d+)/;
      // Without a match this throws, and the `catch` below returns null
      const idStr = regex.exec(hash)![1];
      const idInt = parseInt(idStr);
      return idInt || null;
    } catch {
      return null;
    }
  }

  render() {
    return (
      <AuthenticatedPage title="Pending invitations" disableSignup>
        {(LoggedInUser: LoggedInUser) => (
          <Query<MemberInvitationsPageQuery, MemberInvitationsPageQueryVariables>
            query={memberInvitationsPageQuery}
            variables={{ memberAccount: { slug: LoggedInUser.collective.slug } }}
            fetchPolicy="network-only"
          >
            {({ data, error, loading }) => (
              <Container background="linear-gradient(180deg, #EBF4FF, #FFFFFF)" py={[4, 5, 6]} px={[2, 3, 4]}>
                {loading ? (
                  <Loading />
                ) : (
                  <div>
                    <H1 mb={5} textAlign="center">
                      <FormattedMessage id="MemberInvitations.title" defaultMessage="Pending invitations" />
                    </H1>
                    {!data || !data.memberInvitations || error ? (
                      <MessageBox type="error" withIcon>
                        {getErrorFromGraphqlException(error).message}
                      </MessageBox>
                    ) : (
                      <MemberInvitationsList
                        // The API returns no null invitations in the list
                        invitations={
                          data.memberInvitations as React.ComponentProps<typeof MemberInvitationsList>['invitations']
                        }
                        selectedInvitationId={this.getSelectedInvitationIdFromRoute()}
                      />
                    )}
                  </div>
                )}
              </Container>
            )}
          </Query>
        )}
      </AuthenticatedPage>
    );
  }
}

// next.js export
// ts-unused-exports:disable-next-line
export default MemberInvitationsPage;
