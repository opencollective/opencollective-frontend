import React from 'react';
import { useMutation } from '@apollo/client';
import { Info } from '@styled-icons/feather/Info';
import { FormattedMessage, type MessageDescriptor, useIntl } from 'react-intl';

import { ActivityClasses, ActivityTypes } from '../../../../lib/constants/activities';
import { gql } from '../../../../lib/graphql/helpers';
import type {
  AccountActivitySubscriptionsFieldsFragment,
  ActivityAndClassesType,
  NotificationsSettingsRefetchQueryVariables,
  SetEmailNotificationMutation,
  SetEmailNotificationMutationVariables,
} from '../../../../lib/graphql/types/v2/graphql';
import { ActivityClassesI18N } from '../../../../lib/i18n/activities-classes';

import { Box, Flex } from '../../../Grid';
import StyledTooltip from '../../../StyledTooltip';
import { Switch } from '../../../ui/Switch';
import { useToast } from '../../../ui/useToast';

import { accountActivitySubscriptionsFieldsFragment } from './fragments';

const refetchEmailNotificationQuery = gql`
  query NotificationsSettingsRefetch($id: String!) {
    account(id: $id) {
      id
      ...AccountActivitySubscriptionsFields
    }
  }
  ${accountActivitySubscriptionsFieldsFragment}
`;

const setEmailNotificationMutation = gql`
  mutation SetEmailNotification($type: ActivityAndClassesType!, $account: AccountReferenceInput, $active: Boolean!) {
    setEmailNotification(type: $type, account: $account, active: $active) {
      id
    }
  }
`;

type ActivitySwitchType = keyof typeof ActivityClasses | 'ACTIVITY_ALL';

// `ACTIVITY_ALL` is not an activity class, its lookup is `undefined`
const activityClasses: Partial<Record<ActivitySwitchType, string>> = ActivityClasses;
const activityClassesMessages: Partial<Record<string, MessageDescriptor>> = ActivityClassesI18N;

const ActivitySwitch = ({
  account,
  activityType,
}: {
  account: AccountActivitySubscriptionsFieldsFragment;
  activityType: ActivitySwitchType;
}) => {
  const { toast } = useToast();
  const intl = useIntl();
  // The API returns subscription rows from the database, the list has no `null` entries
  const existingSetting = account.activitySubscriptions?.find(
    notification =>
      activityClasses[activityType] === notification!.type || notification!.type === ActivityTypes.ACTIVITY_ALL,
  );
  const isResetingSettings =
    activityType === 'ACTIVITY_ALL' &&
    account.activitySubscriptions
      ?.filter(notification => notification!.type !== ActivityTypes.ACTIVITY_ALL)
      .map(notification =>
        activityClassesMessages[`${notification!.type}.title`]
          ? intl.formatMessage(activityClassesMessages[`${notification!.type}.title`]!)
          : notification!.type,
      );
  const [isSubscribed, setSubscribed] = React.useState(existingSetting ? existingSetting.active : true);
  const isOverridedByAll = activityType !== 'ACTIVITY_ALL' && existingSetting?.type === ActivityTypes.ACTIVITY_ALL;

  const [setEmailNotification] = useMutation<SetEmailNotificationMutation, SetEmailNotificationMutationVariables>(
    setEmailNotificationMutation,
    {
      refetchQueries: [
        {
          query: refetchEmailNotificationQuery,
          variables: { id: account.id } satisfies NotificationsSettingsRefetchQueryVariables,
        },
      ],
    },
  );

  React.useEffect(() => {
    if (isOverridedByAll) {
      setSubscribed(false);
    } else {
      setSubscribed(existingSetting ? existingSetting.active : true);
    }
  }, [isOverridedByAll]);

  const handleToggle = async (variables: SetEmailNotificationMutationVariables) => {
    try {
      setSubscribed(variables.active);
      await setEmailNotification({ variables });
    } catch (e) {
      toast({
        variant: 'error',
        message: (
          <FormattedMessage
            id="NotificationsSettings.ToggleError"
            defaultMessage="Error updating activity {activity}: {error}"
            values={{
              activity: activityType,
              error: (e as Error).message,
            }}
          />
        ),
      });
    }
  };

  return (
    <Flex alignItems="center">
      {isResetingSettings && isResetingSettings.length > 0 ? (
        <StyledTooltip
          content={() => (
            <FormattedMessage
              id="NotificationsSettings.ToggleResetSettings"
              defaultMessage="By toggling this setting, you're also reseting previously set options for: {activities}"
              values={{ activities: isResetingSettings.join(', ') }}
            />
          )}
        >
          <Info size={16} />
        </StyledTooltip>
      ) : (
        <Box width="16px" />
      )}
      <Switch
        name={`${activityType}-switch`}
        checked={isSubscribed}
        disabled={isOverridedByAll}
        onCheckedChange={checked =>
          handleToggle({
            // The switch names are the enum values, except `REPORTS` which the API enum doesn't have
            type: activityType as ActivityAndClassesType,
            account: { id: account.id },
            active: checked,
          })
        }
      />
    </Flex>
  );
};

export default ActivitySwitch;
