import React from 'react';
import { useQuery } from '@apollo/client';
import { difference } from 'lodash-es';
import type { NextPageContext } from 'next';
import { useRouter } from 'next/router';
import { FormattedMessage } from 'react-intl';

import { gql } from '../../lib/graphql/helpers';
import type { OAuthAuthorizationQuery, OAuthAuthorizationQueryVariables } from '../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';

import EmbeddedPage from '../../components/EmbeddedPage';
import { Flex } from '../../components/Grid';
import Loading from '../../components/Loading';
import MessageBox from '../../components/MessageBox';
import MessageBoxGraphqlError from '../../components/MessageBoxGraphqlError';
import { ApplicationApproveScreen } from '../../components/oauth/ApplicationApproveScreen';
import SignInOrJoinFree from '../../components/SignInOrJoinFree';

const applicationQuery = gql`
  query OAuthAuthorization($clientId: String!) {
    application(clientId: $clientId) {
      id
      name
      clientId
      redirectUri
      preAuthorize2FA
      account {
        id
        name
        slug
        type
        imageUrl(height: 192)
      }
      oAuthAuthorization {
        id
        expiresAt
        scope
      }
    }
  }
`;

// See https://datatracker.ietf.org/doc/html/rfc6749#section-4.1.1
const REQUIRED_URL_PARAMS = ['response_type', 'client_id'];

const isValidAuthorization = (
  authorization: NonNullable<OAuthAuthorizationQuery['application']>['oAuthAuthorization'] | undefined,
  requestedScopes: string[],
) => {
  return (
    authorization &&
    new Date(authorization.expiresAt) > new Date() &&
    difference(requestedScopes, authorization.scope ?? []).length === 0
  );
};

const OAuthAuthorizePage = () => {
  const { query } = useRouter();
  const { loadingLoggedInUser, LoggedInUser } = useLoggedInUser();
  const missingParams = REQUIRED_URL_PARAMS.filter(key => !query[key]);
  const skipQuery = missingParams.length > 0;
  const queryVariables = { clientId: query['client_id'] as string };
  const queryParams = { skip: skipQuery, variables: queryVariables };
  const {
    data,
    error,
    loading: isLoadingAuthorization,
  } = useQuery<OAuthAuthorizationQuery, OAuthAuthorizationQueryVariables>(applicationQuery, queryParams);
  const isLoading = loadingLoggedInUser || isLoadingAuthorization;
  // Accept whitespace (OAuth 2.0 compliance) or comma (retro-compatibility)
  const requestedScopes = query.scope
    ? (query.scope as string)
        .split(/[\s,]+/)
        .map(s => s.trim())
        .filter(Boolean)
    : [];
  const hasExistingAuthorization = isValidAuthorization(data?.application?.oAuthAuthorization, requestedScopes);

  return (
    <EmbeddedPage title="Authorize application">
      <Flex justifyContent="center" alignItems="center" py={[90, null, null, 180]} px={2}>
        {isLoading ? (
          <Loading />
        ) : !LoggedInUser ? (
          <SignInOrJoinFree isOAuth oAuthApplication={data?.application} />
        ) : missingParams.length ? (
          <MessageBox withIcon type="error">
            <FormattedMessage
              defaultMessage="Missing parameters: {parameters}"
              id="evYyQx"
              values={{ parameters: missingParams.join(', ') }}
            />
          </MessageBox>
        ) : query['response_type'] !== 'code' ? (
          <MessageBox withIcon type="error">
            <FormattedMessage
              defaultMessage='{field} has invalid value "{value}". Expected: "{expected}"'
              id="mGSAXe"
              values={{ field: 'response_type', value: query['response_type'], expected: 'code' }}
            />
          </MessageBox>
        ) : query['code_challenge'] && query['code_challenge_method'] !== 'S256' ? (
          <MessageBox withIcon type="error">
            <FormattedMessage
              defaultMessage='{field} has invalid value "{value}". Expected: "{expected}"'
              id="mGSAXe"
              values={{ field: 'code_challenge_method', value: query['code_challenge_method'], expected: 'S256' }}
            />
          </MessageBox>
        ) : error ? (
          <MessageBoxGraphqlError error={error} />
        ) : (
          <ApplicationApproveScreen
            application={data!.application!} // The query has loaded without error
            // These URL params are plain strings (a repeated param, which would be an array, was never handled)
            redirectUri={query['redirect_uri'] as string | undefined}
            codeChallenge={query['code_challenge'] as string | undefined}
            codeChallengeMethod={query['code_challenge_method'] as string | undefined}
            autoApprove={hasExistingAuthorization}
            state={query['state'] as string | undefined}
            scope={query['scope'] as string | undefined}
          />
        )}
      </Flex>
    </EmbeddedPage>
  );
};

OAuthAuthorizePage.getInitialProps = ({ res }: NextPageContext) => {
  // The authorization screen must never be displayed inside a frame, not even on the same origin
  if (res) {
    res.setHeader('X-Frame-Options', 'DENY');
  }

  // Keep the default of pages without `getInitialProps` (see `_app`): data is loaded client-side
  return { skipDataFromTree: true };
};

// next.js export
// ts-unused-exports:disable-next-line
export default OAuthAuthorizePage;
