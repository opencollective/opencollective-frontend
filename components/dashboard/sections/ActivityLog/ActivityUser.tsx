import React from 'react';
import { FormattedMessage } from 'react-intl';

import Avatar from '../../../Avatar';

import type { ActivityForDisplay } from './ActivityDescription';

const Username = ({ individual, avatarSize }: { individual: ActivityForDisplay['individual']; avatarSize: number }) => {
  return !individual ? (
    <span className="truncate">
      <FormattedMessage id="user.Unknown" defaultMessage="Unknown" />
    </span>
  ) : (
    <div className="flex items-center gap-2 truncate">
      <Avatar radius={avatarSize} collective={individual} />
      <span className="truncate"> {individual.name}</span>
    </div>
  );
};

export const ActivityUser = ({
  activity,
  showBy = false,
  avatarSize = 24,
}: {
  activity: Pick<ActivityForDisplay, 'isSystem' | 'individual'>;
  showBy?: boolean;
  avatarSize?: number;
}) => {
  return activity.isSystem ? (
    <span>
      <FormattedMessage defaultMessage="System Activity" id="95dooH" />
    </span>
  ) : showBy ? (
    <FormattedMessage
      id="ByUser"
      defaultMessage="By {userName}"
      values={{ userName: <Username individual={activity.individual} avatarSize={avatarSize} /> }}
    />
  ) : (
    <Username individual={activity.individual} avatarSize={avatarSize} />
  );
};
