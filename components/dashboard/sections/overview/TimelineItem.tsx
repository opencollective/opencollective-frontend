import React from 'react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { capitalize } from 'lodash-es';
import { FormattedMessage, useIntl } from 'react-intl';

import { type TimelineQuery } from '../../../../lib/graphql/types/v2/graphql';
import { ActivityDescriptionI18n, ActivityTimelineMessageI18n } from '../../../../lib/i18n/activities';
import { getCollectivePageRoute } from '../../../../lib/url-helpers';

import { AvatarWithLink } from '../../../AvatarWithLink';
import DateTime from '../../../DateTime';
import { FiscalHostNoteBadge } from '../../../FiscalHostNoteBadge';
import HTMLContent from '../../../HTMLContent';
import Link from '../../../Link';
import StyledLink from '../../../StyledLink';
import { Skeleton } from '../../../ui/Skeleton';
import { getActivityVariables } from '../ActivityLog/ActivityDescription';
import { ADDRESS_PARTS, RequestedContributorInfoList } from '../community/contributor-info-fields';

dayjs.extend(relativeTime);

type TimelineActivity = NonNullable<NonNullable<NonNullable<TimelineQuery['account']>['feed']>[number]>;

type ActivityListItemProps = {
  activity?: TimelineActivity;
  isLast?: boolean;
  openExpense?: (legacyId: number) => void;
};

const ActivityContent = ({
  activity,
  contentKey,
}: {
  activity?: TimelineActivity;
  contentKey?: 'conversation' | 'update' | 'fiscalHostNote' | 'contributorInfoRequest' | 'hostBlock';
}) => {
  if (contentKey === 'contributorInfoRequest') {
    // Only manual requests from the host expose their details (`sanitizeActivityData`)
    const entry = (activity?.data?.hosts as { missingFields?: string[]; addressParts?: string[] }[])?.[0];
    const message = activity?.data?.message as string | undefined;
    if (!activity?.data?.isManual || !entry) {
      return null;
    }

    const addressParts = ADDRESS_PARTS.filter(part => entry.addressParts?.includes(part.key));
    return (
      <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
        <RequestedContributorInfoList
          legalName={Boolean(entry.missingFields?.includes('legalName'))}
          address={Boolean(entry.missingFields?.includes('address'))}
          addressParts={addressParts}
        />
        {message && <p className="whitespace-pre-line text-muted-foreground">{message}</p>}
      </div>
    );
  }
  if (contentKey === 'hostBlock') {
    // The reason is only returned to host admins
    const reason = activity?.data?.reason as string | undefined;
    return reason ? <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm">{reason}</div> : null;
  }
  if (contentKey === 'fiscalHostNote') {
    const note = activity?.data?.note as string | undefined;
    if (!note) {
      return null;
    }

    const noteType = (activity?.data?.noteType as 'WARNING' | 'INFO' | 'POSITIVE') || 'INFO';
    return (
      <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4">
        <div className="flex items-center gap-2 text-sm font-medium">
          <FiscalHostNoteBadge note={{ type: noteType, note }} />
          <FormattedMessage defaultMessage="Fiscal host note" id="FiscalHostNote.Title" />
        </div>
        <HTMLContent fontSize="14px" lineHeight="20px" content={note} />
      </div>
    );
  }
  if (!contentKey) {
    return null;
  }
  const content = activity?.[contentKey]?.summary;
  if (!content || !activity) {
    return null;
  }
  const title = activity[contentKey]?.title;
  const summary = activity[contentKey]?.summary;
  const href = `${getCollectivePageRoute(activity?.account)}/${activity.update ? 'updates' : 'conversations'}/${activity.update?.slug || `${activity.conversation?.slug}-${activity.conversation?.id}`}`;
  return (
    <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4">
      {title && <p className="text-base font-medium">{title}</p>}
      <HTMLContent fontSize="14px" lineHeight="20px" content={content} />
      {summary && (
        <div>
          <StyledLink
            as={Link}
            fontSize="14px"
            lineHeight="16px"
            href={href}
            className="font-medium text-slate-900! hover:underline"
          >
            <FormattedMessage id="ContributeCard.ReadMore" defaultMessage="Read more" />
          </StyledLink>
        </div>
      )}
    </div>
  );
};

const TimelineItem = ({ activity, openExpense }: ActivityListItemProps) => {
  const intl = useIntl();
  const isLoading = !activity;
  const isLastWeek = dayjs(activity?.createdAt).isAfter(dayjs().subtract(1, 'week'));

  const timelineMessage = ActivityTimelineMessageI18n[activity?.type as string]; // no message is found while loading
  // The descriptions have no `avatar` or `content`
  const i18nMsg = (timelineMessage ||
    ActivityDescriptionI18n[activity?.type as keyof typeof ActivityDescriptionI18n]) as
    typeof timelineMessage | undefined;
  const hasTimeLineMessage = Boolean(timelineMessage);
  // A message is only found with an activity
  const description = i18nMsg
    ? intl.formatMessage(i18nMsg, getActivityVariables(intl, activity!, { onClickExpense: openExpense }))
    : capitalize(activity?.type.replaceAll('_', ' '));

  // Pick which account to use as the avatar
  let avatar: 'individual' | 'fromAccount' | 'account' = 'individual';
  if (i18nMsg?.avatar) {
    avatar = i18nMsg.avatar;
  }

  // Pick which content card to use
  const contentKey = i18nMsg?.content;

  return (
    <div className="pb-3 text-sm">
      <div className="flex flex-1 items-start gap-3">
        {isLoading ? (
          <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
        ) : (
          hasTimeLineMessage && <AvatarWithLink size={32} account={activity[avatar]!} />
        )}
        {isLoading ? (
          <Skeleton className="h-4 w-80" />
        ) : (
          <div className="flex min-w-0 flex-1 flex-col justify-between sm:flex-row sm:gap-1.5 sm:pt-1">
            <div className="align-baseline leading-6 text-foreground *:align-bottom">{description}</div>
            <div className="flex items-center self-start leading-6 whitespace-nowrap text-muted-foreground">
              {isLastWeek ? (
                dayjs(activity.createdAt).fromNow()
              ) : (
                <DateTime dateStyle="medium" value={activity.createdAt} />
              )}
            </div>
          </div>
        )}
      </div>

      <ActivityContent activity={activity} contentKey={contentKey} />
    </div>
  );
};

export default TimelineItem;
