import React from 'react';
import { useQuery } from '@apollo/client';
import { FormattedMessage } from 'react-intl';
import { z } from 'zod';

import { getAccountReferenceInput } from '@/lib/collective';
import { integer } from '@/lib/filters/schemas';
import type {
  AccountReferenceInput,
  CommunityAccountActivitiesQuery,
  CommunityAccountActivitiesQueryVariables,
  CommunityAccountDetailActivityFieldsFragment,
  HostedAccountActivitiesQuery,
  HostedAccountActivitiesQueryVariables,
} from '@/lib/graphql/types/v2/graphql';
import useQueryFilter from '@/lib/hooks/useQueryFilter';

import { InfoTooltipIcon } from '@/components/InfoTooltipIcon';
import MessageBoxGraphqlError from '@/components/MessageBoxGraphqlError';

import type { DashboardContextType } from '../../../DashboardContext';
import { Pagination } from '../../../filters/Pagination';
import TimelineItem from '../../overview/TimelineItem';
import { isHostedAccountData } from '../common';
import { type AccountDetailData, communityAccountActivitiesQuery, hostedAccountActivitiesQuery } from '../queries';

type ActivitiesProps = {
  account?: AccountDetailData | null;
  host?: DashboardContextType['account'];
  setOpenExpenseId: (id: number) => void;
};

export function Activities({ account, host, setOpenExpenseId }: ActivitiesProps) {
  const pagination = useQueryFilter({
    schema: z.object({ limit: integer.default(15), offset: integer.default(0) }),
    filters: {},
    skipRouter: true,
  });

  const isHostedAccount = isHostedAccountData(account);
  const variables = {
    // Both queries are skipped without an account or a host
    accountId: account?.id as string,
    host: getAccountReferenceInput(host) as AccountReferenceInput,
    ...pagination.variables,
  };

  const communityQuery = useQuery<CommunityAccountActivitiesQuery, Partial<CommunityAccountActivitiesQueryVariables>>(
    communityAccountActivitiesQuery,
    {
      variables,
      skip: !account || !host || isHostedAccount,
    },
  );
  const hostedQuery = useQuery<HostedAccountActivitiesQuery, Partial<HostedAccountActivitiesQueryVariables>>(
    hostedAccountActivitiesQuery,
    {
      variables,
      skip: !account || !host || !isHostedAccount,
    },
  );

  const { loading, error } = isHostedAccount ? hostedQuery : communityQuery;
  if (error) {
    return <MessageBoxGraphqlError error={error} />;
  }

  // Both queries select the same fragment, and nodes are database rows
  const rawActivities = (
    isHostedAccount
      ? hostedQuery.data?.activities?.nodes || []
      : communityQuery.data?.account?.communityStats?.activities!.nodes || []
  ) as CommunityAccountDetailActivityFieldsFragment[];
  const activities = rawActivities.map(activity => ({
    ...activity,
    individual: activity.individual?.mainProfile ?? activity.individual,
    fromAccount: activity.fromAccount?.mainProfile ?? activity.fromAccount,
    account: activity.account?.mainProfile ?? activity.account,
  }));
  const total = isHostedAccount
    ? hostedQuery.data?.activities?.totalCount
    : // The API always returns the collection of a loaded account
      communityQuery.data?.account?.communityStats?.activities!.totalCount;
  return (
    <div className="flex flex-col gap-4">
      <h1 className="flex items-center font-medium">
        <FormattedMessage defaultMessage="Recent activities" id="RecentActivities" />
        <InfoTooltipIcon className="ml-2">
          <FormattedMessage
            defaultMessage="The activities listed here are contextual to your fiscal-host and do not necessarily represent all activities performed by this user on the platform."
            id="mTzyCH"
          />
        </InfoTooltipIcon>
      </h1>
      <div className="group flex flex-col gap-1 space-y-3 divide-y rounded-xl border p-4">
        {loading ? (
          <div className="text-center text-sm text-muted-foreground">
            <FormattedMessage defaultMessage="Loading activities..." id="LoadingActivities" />
          </div>
        ) : activities.length === 0 ? (
          <div className="text-center text-sm text-muted-foreground">
            <FormattedMessage defaultMessage="No recent activities" id="NoRecentActivities" />
          </div>
        ) : (
          activities.map(activity => (
            <TimelineItem
              key={activity.id}
              // Same activity fields as the timeline query, except that `isIncognito` is not selected here
              activity={activity as React.ComponentProps<typeof TimelineItem>['activity']}
              openExpense={id => setOpenExpenseId(id)}
            />
          ))
        )}
      </div>
      {/* `Pagination` handles an `undefined` total while loading */}
      <Pagination queryFilter={pagination} total={total as number} />
    </div>
  );
}
