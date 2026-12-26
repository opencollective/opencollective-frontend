import React from 'react';
import { Check } from '@styled-icons/fa-solid/Check';
import { difference, has } from 'lodash-es';
import {
  AlertTriangle,
  ArrowRightLeft,
  Coins,
  CreditCard,
  Mail,
  MessagesSquare,
  Network,
  Newspaper,
  Receipt,
  Users,
  Webhook,
} from 'lucide-react';
import { useRouter } from 'next/router';
import { FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import { addAuthTokenToHeader } from '../../lib/api';
import { ERROR, formatErrorType } from '../../lib/errors';
import type { OAuthAuthorizationQuery } from '../../lib/graphql/types/v2/graphql';
import { useAsyncCall } from '../../lib/hooks/useAsyncCall';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';

import Avatar, { IncognitoAvatar } from '../Avatar';
import Container from '../Container';
import { Box, Flex } from '../Grid';
import Image from '../Image';
import LinkCollective from '../LinkCollective';
import Loading from '../Loading';
import MessageBox from '../MessageBox';
import StyledButton from '../StyledButton';
import StyledCard from '../StyledCard';
import StyledLinkButton from '../StyledLinkButton';
import { P } from '../Text';

const TopAvatarsContainer = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  position: absolute;
  top: -48px;
  left: 0;
  width: 100%;
  gap: 28px;
`;

const SCOPES_INFO = {
  email: {
    label: <FormattedMessage defaultMessage="Access your email address." id="bU8NRa" />,
    icon: <Mail size={16} />,
  },
  incognito: {
    label: <FormattedMessage defaultMessage="Access your incognito account." id="u1mbsP" />,
    icon: <IncognitoAvatar size={32} />,
  },
  account: {
    label: <FormattedMessage defaultMessage="Manage your account, collectives and organizations." id="kIXYNi" />,
    icon: <Users size={16} />,
  },
  expenses: {
    label: <FormattedMessage defaultMessage="Create and manage expenses and payout methods." id="o2F35h" />,
    icon: <Receipt size={16} />,
  },
  orders: {
    label: <FormattedMessage defaultMessage="Create and manage contributions and payment methods." id="1DP5IT" />,
    icon: <Coins size={16} />,
  },
  transactions: {
    label: <FormattedMessage defaultMessage="Refund and reject recorded transactions." id="zu5ckP" />,
    icon: <ArrowRightLeft size={16} />,
  },
  virtualCards: {
    label: <FormattedMessage defaultMessage="Create and manage virtual cards." id="n8EhFC" />,
    icon: <CreditCard size={16} />,
  },
  updates: {
    label: <FormattedMessage defaultMessage="Create and manage updates." id="USDg2A" />,
    icon: <Newspaper size={16} />,
  },
  conversations: {
    label: <FormattedMessage defaultMessage="Create and manage conversations." id="udDupO" />,
    icon: <MessagesSquare size={16} />,
  },
  webhooks: {
    label: <FormattedMessage defaultMessage="Create and manage webhooks." id="m2cP6g" />,
    icon: <Webhook size={16} />,
  },
  host: {
    label: <FormattedMessage defaultMessage="Manage fiscal hosts." id="rjCjIT" />,
    icon: <Network size={16} />,
  },
  exportRequests: {
    label: <FormattedMessage defaultMessage="Manage export requests." id="exportRequests" />,
    icon: <Receipt size={16} />,
  },
  /* We disable those scopes for now */
  /*
  applications: {
    label: <FormattedMessage defaultMessage="Create and manage OAuth applications." />,
  },
  connectedAccounts: {
    label: <FormattedMessage defaultMessage="Create and manage connected accounts." />,
  },
  root: {
    label: <FormattedMessage defaultMessage="Perform critical administrative operations. " />,
  },
  */
};

/**
 * Whether the page is displayed inside a frame. If the check fails for any reason, the page
 * is treated as framed.
 */
const isDisplayedInFrame = (): boolean => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
};

type OAuthApplication = NonNullable<OAuthAuthorizationQuery['application']>;

const fetchAuthorize = (
  application: OAuthApplication,
  redirectUri: string | null | undefined = null,
  state: string | null | undefined = null,
  scopes: string[] | null = null,
  codeChallenge: string | null | undefined = null,
  codeChallengeMethod: string | null | undefined = null,
  allowed = false,
  silent = false,
) => {
  const authorizeParams = new URLSearchParams({
    /* eslint-disable camelcase */
    response_type: 'code',
    client_id: String(application.clientId),
    redirect_uri: redirectUri || application.redirectUri,
    state: String(state), // URLSearchParams stringifies a missing state as "null" or "undefined"
    /* eslint-enable camelcase */
  });

  if (allowed === false) {
    authorizeParams.set('allowed', 'false');
  } else {
    if (codeChallenge || codeChallengeMethod) {
      authorizeParams.set('code_challenge', String(codeChallenge));
      authorizeParams.set('code_challenge_method', String(codeChallengeMethod));
    }

    if (scopes && scopes.length > 0) {
      // OAuth 2.0 specifies space-delimited scopes
      authorizeParams.set('scope', scopes.join(' '));
    }

    if (silent) {
      // From OpenID Connect: the API answers `consent_required` if the user has not authorized the application yet
      authorizeParams.set('prompt', 'none');
    }
  }

  return fetch(`/api/oauth/authorize?${authorizeParams.toString()}`, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      ...addAuthTokenToHeader(),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });
};

const prepareScopes = (scopes: string | undefined): (keyof typeof SCOPES_INFO)[] => {
  return (
    scopes
      // Accept whitespace (OAuth 2.0 compliance) or comma (retro-compatibility)
      ?.split(/[\s,]+/)
      .filter((scope): scope is keyof typeof SCOPES_INFO => has(SCOPES_INFO, scope))
      .sort() || []
  );
};

type ApplicationApproveScreenProps = {
  application: OAuthApplication;
  redirectUri?: string;
  autoApprove?: boolean | null;
  state?: string;
  codeChallenge?: string;
  codeChallengeMethod?: string;
  scope?: string;
};

export const ApplicationApproveScreen = ({
  application,
  redirectUri,
  autoApprove,
  state,
  codeChallenge,
  codeChallengeMethod,
  scope,
}: ApplicationApproveScreenProps) => {
  const { LoggedInUser, logout } = useLoggedInUser();
  const intl = useIntl();
  const router = useRouter();
  const [isRedirecting, setRedirecting] = React.useState(autoApprove);
  // Only known after mount (`window` is not available during SSR), actions stay disabled until then
  const [frameCheck, setFrameCheck] = React.useState<'pending' | 'framed' | 'ok'>('pending');
  const filteredScopes = prepareScopes(scope);
  const {
    call: callAuthorize,
    loading,
    error,
  } = useAsyncCall(async (allowed = true, silent = false) => {
    if (isDisplayedInFrame()) {
      setFrameCheck('framed');
      setRedirecting(false);
      return;
    }

    let response;
    try {
      response = await fetchAuthorize(
        application,
        redirectUri,
        state,
        filteredScopes,
        codeChallenge,
        codeChallengeMethod,
        allowed,
        silent,
      );
    } catch {
      setRedirecting(false); // To show errors with autoApprove
      throw formatErrorType(intl, ERROR.NETWORK);
    }

    const body = await response.json();
    if (response.ok) {
      setRedirecting(true);
      if (autoApprove) {
        setTimeout(() => {
          return router.push(body['redirect_uri']);
        }, 1000);
      } else {
        return router.push(body['redirect_uri']);
      }
    } else {
      setRedirecting(false); // To show errors with autoApprove
      if (body['error'] === 'consent_required') {
        return; // The user has to choose on this screen
      }
      throw new Error(body['error_description'] || body['error']);
    }
  });

  React.useEffect(() => {
    if (isDisplayedInFrame()) {
      setFrameCheck('framed');
      setRedirecting(false);
      return;
    }

    setFrameCheck('ok');
    if (autoApprove) {
      callAuthorize(true, true);
    }
  }, []);

  return (
    <Container position="relative" mt="48px" width="100%">
      <StyledCard maxWidth="520px" width="100%" px={24} py={32} m="0 auto">
        <TopAvatarsContainer>
          <Container flex="0 0 96px">
            <LinkCollective collective={application.account}>
              <Avatar size={96} collective={application.account} />
            </LinkCollective>
          </Container>
          <div className="flex h-[40px] w-[40px] flex-none items-center justify-center rounded-full bg-green-500">
            <Check size={18} className="text-white" />
          </div>
          <Container flex="0 0 96px">
            <Image src="/static/images/oc-oauth-connect-logo.png" height={96} width={96} alt="Open Collective" />
          </Container>
        </TopAvatarsContainer>
        <Box pt={56}>
          {isRedirecting ? (
            <Flex flexDirection="column" justifyContent="center" alignItems="center" pb={3}>
              <P fontSize="16px" fontWeight="500" mb={4}>
                <FormattedMessage defaultMessage="Redirecting…" id="ET/GW3" />
              </P>
              <Loading />
            </Flex>
          ) : (
            <React.Fragment>
              <P fontWeight="700" fontSize="24px" textAlign="center" color="black.900" mb={32}>
                <FormattedMessage
                  defaultMessage="{applicationName} wants permission to:"
                  id="kP5Eb7"
                  values={{ applicationName: application.name }}
                />
              </P>
              <Flex alignItems="center">
                <Avatar collective={LoggedInUser!.collective} size={32} />
                <P fontSize="16px" color="black.700" ml={3}>
                  <FormattedMessage
                    defaultMessage="Verify your identity on {service}"
                    id="+cR4M7"
                    values={{ service: 'Open Collective' }}
                  />{' '}
                  <br />
                  <p className="mt-1 text-sm">
                    <strong>
                      {LoggedInUser!.collective.name || LoggedInUser!.collective.legalName} (@
                      {LoggedInUser!.collective.slug})
                    </strong>
                    {'. '}
                    <FormattedMessage
                      defaultMessage="Not you? <SignOutLink>Sign out</SignOutLink> to switch profile."
                      id="/GQXtd"
                      values={{
                        SignOutLink: msg => (
                          <StyledLinkButton onClick={() => logout()} type="button">
                            {msg}
                          </StyledLinkButton>
                        ),
                      }}
                    />
                  </p>
                </P>
              </Flex>
              {Boolean(application.preAuthorize2FA) && (
                <Flex alignItems="center" mt={26}>
                  <div className="flex h-[32px] w-[32px] flex-none items-center justify-center rounded-full bg-neutral-100">
                    <AlertTriangle size={18} className="text-red-600" />
                  </div>
                  <P fontSize="16px" color="black.700" ml={3}>
                    <FormattedMessage
                      defaultMessage="Directly perform critical operations that would normally require 2FA."
                      id="jd6G18"
                    />
                  </P>
                </Flex>
              )}
              {filteredScopes.map(scope => (
                <Flex key={scope} alignItems="center" mt={26}>
                  {SCOPES_INFO[scope].icon ? (
                    <div className="flex h-[32px] w-[32px] flex-none items-center justify-center rounded-full bg-neutral-100">
                      {SCOPES_INFO[scope].icon}
                    </div>
                  ) : (
                    <Image src="/static/images/stars-exchange-rounded.png" width={32} height={32} alt="" />
                  )}
                  <P fontSize="16px" color="black.700" ml={3}>
                    {SCOPES_INFO[scope].label}
                  </P>
                </Flex>
              ))}
              {difference(filteredScopes, ['email']).length > 0 && (
                <MessageBox type="info" mt={40} fontSize="13px">
                  <FormattedMessage
                    defaultMessage="These permissions are granted to all the accounts you administer, including your personal profile."
                    id="PwFJzT"
                  />
                </MessageBox>
              )}
              {error && (
                <MessageBox type="error" withIcon mt={3}>
                  {error.toString()}
                </MessageBox>
              )}
            </React.Fragment>
          )}
        </Box>
      </StyledCard>
      {frameCheck === 'framed' ? (
        <MessageBox type="error" withIcon mt={24} maxWidth="520px" mx="auto">
          <FormattedMessage
            defaultMessage="This page cannot be displayed inside a frame. Please open it directly in your browser to continue."
            id="oauthAuthorize.framed"
          />
        </MessageBox>
      ) : (
        !isRedirecting && (
          <Flex mt={24} justifyContent="center" gap="24px" flexWrap="wrap">
            <StyledButton minWidth={175} disabled={loading || frameCheck !== 'ok'} onClick={() => callAuthorize(false)}>
              <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
            </StyledButton>
            <StyledButton
              minWidth={175}
              buttonStyle="primary"
              loading={loading}
              disabled={frameCheck !== 'ok'}
              onClick={() => callAuthorize()}
            >
              <FormattedMessage defaultMessage="Authorize" id="QwnGVY" />
            </StyledButton>
          </Flex>
        )
      )}
    </Container>
  );
};
