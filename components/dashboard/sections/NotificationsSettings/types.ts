import type { ActivitySubscriptionsSettingsQuery } from '../../../../lib/graphql/types/v2/graphql';

type ActivitySubscriptionsAccount = NonNullable<ActivitySubscriptionsSettingsQuery['account']>;

export type NotificationsAccount =
  | NonNullable<NonNullable<NonNullable<ActivitySubscriptionsAccount['memberOf']['nodes']>[number]>['account']>
  | NonNullable<NonNullable<NonNullable<ActivitySubscriptionsAccount['backerOf']['nodes']>[number]>['account']>;
