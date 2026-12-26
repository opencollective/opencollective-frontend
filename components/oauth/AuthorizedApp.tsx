import React from 'react';
import { useMutation } from '@apollo/client';
import { isEmpty, startCase } from 'lodash-es';
import { AlertTriangle } from 'lucide-react';
import { FormattedMessage, FormattedRelativeTime, useIntl } from 'react-intl';

import { isIndividualAccount } from '../../lib/collective';
import dayjs from '../../lib/dayjs';
import { i18nGraphqlException } from '../../lib/errors';
import { gql } from '../../lib/graphql/helpers';
import type {
  AuthorizedAppsQuery,
  RevokeAuthorizationMutation,
  RevokeAuthorizationMutationVariables,
} from '../../lib/graphql/types/v2/graphql';

import Avatar from '../Avatar';
import Container from '../Container';
import { generateDateTitle } from '../DateTime';
import { Box, Flex } from '../Grid';
import LinkCollective from '../LinkCollective';
import StyledButton from '../StyledButton';
import StyledLink from '../StyledLink';
import { P, Span } from '../Text';
import { Badge } from '../ui/Badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/Tooltip';
import { useToast } from '../ui/useToast';

const revokeAuthorizationMutation = gql`
  mutation RevokeAuthorization($id: String!) {
    revokeOAuthAuthorization(oAuthAuthorization: { id: $id }) {
      id
    }
  }
`;

type AuthorizedAppProps = {
  authorization: NonNullable<
    NonNullable<NonNullable<AuthorizedAppsQuery['loggedInAccount']>['oAuthAuthorizations']>['nodes']
  >[number];
  onRevoke: () => unknown;
};

export const AuthorizedApp = ({ authorization: authorizationOrNull, onRevoke }: AuthorizedAppProps) => {
  const authorization = authorizationOrNull!; // Callers only render apps from the loaded list
  const intl = useIntl();
  const { toast } = useToast();
  const [revokeAuthorization, { loading }] = useMutation<
    RevokeAuthorizationMutation,
    RevokeAuthorizationMutationVariables
  >(revokeAuthorizationMutation, {
    onCompleted: onRevoke,
  });

  return (
    <Flex
      data-cy="connected-oauth-app"
      alignItems="center"
      justifyContent="space-between"
      maxWidth={776}
      mb={3}
      flexWrap="wrap"
    >
      <Flex alignItems="center" flexBasis={[null, null, '80%']}>
        <Avatar collective={authorization.application.account} size={64} />
        <Box ml={24}>
          <div className="mb-2 flex items-center gap-2">
            <P fontWeight="800" fontSize="15px">
              {authorization.application.name}
            </P>
            {Boolean(authorization.preAuthorize2FA) && (
              <Tooltip>
                <TooltipTrigger>
                  <Badge type="warning" className="flex items-center gap-1 text-xs">
                    <AlertTriangle size={12} /> <FormattedMessage defaultMessage="Extended permissions" id="nLWNOi" />
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>
                  <FormattedMessage
                    defaultMessage="This application can directly perform critical operations that would normally require 2FA."
                    id="RRq5rD"
                  />
                </TooltipContent>
              </Tooltip>
            )}
          </div>
          <Container display="flex" alignItems="center" flexWrap="wrap" fontSize="12px" color="black.700">
            <time dateTime={authorization.createdAt} title={generateDateTitle(intl, new Date(authorization.createdAt))}>
              <FormattedMessage
                defaultMessage="Connected on {date, date, simple}"
                id="Zi4M6s"
                values={{ date: new Date(authorization.createdAt) }}
              />
            </time>
            <Span mr={1}>
              {authorization.lastUsedAt && (
                <React.Fragment>
                  &nbsp;•&nbsp;
                  <time
                    dateTime={authorization.lastUsedAt}
                    title={generateDateTitle(intl, new Date(authorization.lastUsedAt))}
                  >
                    <FormattedMessage
                      defaultMessage="Last used {timeElapsed}"
                      id="lihKZ1"
                      values={{
                        timeElapsed: (
                          <FormattedRelativeTime
                            value={dayjs(authorization.lastUsedAt).diff(dayjs(), 'second')}
                            unit="second"
                            updateIntervalInSeconds={60}
                          />
                        ),
                      }}
                    />
                  </time>
                </React.Fragment>
              )}
            </Span>
            {!isIndividualAccount(authorization.account) && (
              <Flex alignItems="center">
                <FormattedMessage
                  id="CreatedBy"
                  defaultMessage="by {name}"
                  values={{
                    name: (
                      <Flex alignItems="center" ml={2}>
                        <Avatar collective={authorization.account} size={24} mr={1} />
                        <StyledLink as={LinkCollective} collective={authorization.account} color="black.700" />
                      </Flex>
                    ),
                  }}
                />
              </Flex>
            )}
          </Container>
          {!isEmpty(authorization.scope) && (
            <p className="mt-1 text-xs font-normal text-neutral-600">
              <FormattedMessage
                id="withColon"
                defaultMessage="{item}:"
                values={{
                  item: (
                    <FormattedMessage
                      defaultMessage="{count,plural,one {Scope} other {Scopes}}"
                      id="WC8ZBR"
                      values={{ count: authorization.scope!.length }}
                    />
                  ),
                }}
              />{' '}
              {authorization.scope!.sort().map((scope, index) => (
                <React.Fragment key={scope}>
                  <code>{startCase(scope!)}</code>
                  {index !== authorization.scope!.length - 1 && ', '}
                </React.Fragment>
              ))}
            </p>
          )}
        </Box>
      </Flex>
      <Container ml={2} textAlign="center" mt={2}>
        <StyledButton
          data-cy="oauth-app-revoke-btn"
          buttonSize="small"
          buttonStyle="dangerSecondary"
          isBorderless
          loading={loading}
          onClick={async () => {
            try {
              await revokeAuthorization({ variables: { id: authorization.id! } });
              toast({
                variant: 'success',
                message: intl.formatMessage(
                  { defaultMessage: `Authorization for {appName} revoked`, id: 'hfh76h' },
                  { appName: authorization.application.name },
                ),
              });
            } catch (e) {
              toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
            }
          }}
        >
          <FormattedMessage defaultMessage="Revoke access" id="KUFMiM" />
        </StyledButton>
      </Container>
    </Flex>
  );
};
