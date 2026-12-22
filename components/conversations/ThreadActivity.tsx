import React from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import styled, { useTheme } from 'styled-components';

import type { Activity } from '../../lib/graphql/types/v2/graphql';

import type { AccountHoverCard } from '../AccountHoverCard';
import Avatar from '../Avatar';
import DateTime from '../DateTime';
import { Box as Container, Flex } from '../Grid';
import LinkCollective from '../LinkCollective';
import StyledLink from '../StyledLink';
import { Span } from '../Text';

import type { ActivityTransaction } from './activity-helpers';
import { ACTIVITIES_INFO, getActivityColors, getActivityMessage } from './activity-helpers';

const ActivityParagraph = styled(Container)<{ activityColor?: string }>`
  padding: 10px 12px;
  border-left: 4px solid ${props => props.activityColor};
  border-radius: 0;
`;

const ActivityMessage = styled.span`
  font-size: 10px;
  font-weight: 600;
  background: ${props => props.theme.colors.white.full};
  color: ${props => props.color};
`;

/** The activities queries select the hover card fields of the individual, and a few fields of the account */
export type ThreadActivityData = Omit<Partial<Activity>, 'account' | 'individual' | 'transaction'> & {
  transaction?: ActivityTransaction | null;
  individual?: React.ComponentProps<typeof AccountHoverCard>['account'];
  account?: { slug?: string; host?: { slug?: string | null } | null } | null;
};

const ThreadActivity = ({ activity }: { activity: ThreadActivityData }) => {
  const intl = useIntl();
  const theme = useTheme();
  const activityColors = getActivityColors(activity.type, theme);
  const message = getActivityMessage(activity);
  const activityInfo = activity.type ? ACTIVITIES_INFO[activity.type] : undefined;
  const details =
    activityInfo?.renderDetails?.(activity.data) || activity.data?.message || activity.data?.error?.message;
  const DataRenderer = activityInfo?.DataRenderer;

  return (
    <div>
      {activity.individual && (
        <Flex>
          <LinkCollective collective={activity.individual}>
            <Avatar radius={40} collective={activity.individual} />
          </LinkCollective>
          <Flex flexDirection="column" justifyContent="center" ml={3}>
            <div className="mb-1 text-sm text-muted-foreground">
              <FormattedMessage
                id="ByUser"
                defaultMessage="By {userName}"
                values={{
                  userName: (
                    <StyledLink
                      key="user-name"
                      as={LinkCollective}
                      color="black.800"
                      collective={activity.individual}
                      withHoverCard
                      hoverCardProps={{
                        hoverCardContentProps: { side: 'top' },
                        includeAdminMembership: {
                          accountSlug: activity.account?.slug,
                          hostSlug: activity.account?.host?.slug ?? undefined,
                        },
                      }}
                    />
                  ),
                }}
              />
            </div>
            <Span color="black.700" fontSize="12px">
              <FormattedMessage
                defaultMessage="on {date}"
                id="mzGohi"
                values={{ date: <DateTime key="date" value={activity.createdAt} /> }}
              />
            </Span>
          </Flex>
        </Flex>
      )}
      {message && (
        <ActivityParagraph
          activityColor={activityColors.border}
          my={1}
          fontSize="12px"
          {...({ whiteSpace: 'pre-line' } as Record<string, unknown>)}
        >
          <ActivityMessage color={activityColors.text}>
            {intl.formatMessage(message, {
              movedFromCollective: activity.data?.movedFromCollective?.name || 'collective',
            })}
          </ActivityMessage>
          {details && <div className="mt-2 text-xs">{details}</div>}
          {DataRenderer && <DataRenderer activity={activity} />}
        </ActivityParagraph>
      )}
    </div>
  );
};

export default ThreadActivity;
