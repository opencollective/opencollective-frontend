import React from 'react';
import { useQuery } from '@apollo/client';
import { useRouter } from 'next/router';
import { FormattedMessage } from 'react-intl';

import useQueryFilter from '../../../../lib/hooks/useQueryFilter';
import type {
  SubscriberFieldsFragment,
  SubscribersQuery,
  SubscribersQueryVariables,
} from '@/lib/graphql/types/v2/graphql';

import { Sheet, SheetContent } from '@/components/ui/Sheet';

import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import { DataTable } from '../../../table/DataTable';
import DashboardHeader from '../../DashboardHeader';
import { EmptyResults } from '../../EmptyResults';
import { DateFilterType, Period } from '../../filters/DateFilter/schema';
import { Filterbar } from '../../filters/Filterbar';
import { Pagination } from '../../filters/Pagination';

import { cols, filters, schema, toVariables } from './common';
import { subscribersQuery } from './queries';
import SubscriberDrawer from './SubscriberDrawer';
import SubscriberPlanModal from './SubscriberPlanModal';

const PAGE_ROUTE = '/dashboard/root-actions/subscribers';

const PlatformSubscribers = () => {
  const router = useRouter();
  const queryFilter = useQueryFilter<typeof schema, SubscribersQueryVariables>({
    filters,
    schema,
    toVariables,
    meta: { currency: 'USD' },
    defaultFilterValues: {
      lastTransactionDateFilter: { type: DateFilterType.IN_LAST_PERIOD, number: 12, period: Period.MONTHS },
    },
  });

  const { data, error, loading } = useQuery<SubscribersQuery, SubscribersQueryVariables>(subscribersQuery, {
    // `limit` and `offset` have schema defaults, so the filter variables always include them
    variables: { ...queryFilter.variables, isPlatformSubscriber: true } as SubscribersQueryVariables,
    fetchPolicy: 'network-only',
  });

  const [showPlanModal, setShowPlanModal] = React.useState<SubscriberFieldsFragment | null | undefined>(null);
  const subscriberDrawer = router.query?.subpath?.[0];
  const openDrawer = React.useCallback(
    (id: string) => {
      const qs = router.asPath.split('?')[1];
      router.push(`${PAGE_ROUTE}/${id}${qs ? `?${qs}` : ''}`, undefined, { shallow: true });
    },
    [router],
  );
  const closeDrawer = React.useCallback(() => {
    const qs = router.asPath.split('?')[1];
    router.push(`${PAGE_ROUTE}${qs ? `?${qs}` : ''}`, undefined, { shallow: true });
  }, [router]);

  return (
    <div className="flex flex-col gap-4">
      <DashboardHeader
        title={<FormattedMessage id="menu.platform-subscribers" defaultMessage="Platform Subscribers" />}
      />

      <Filterbar {...queryFilter} />
      {error ? (
        <MessageBoxGraphqlError error={error} />
      ) : !loading && !data!.accounts?.nodes?.length ? (
        <EmptyResults hasFilters={queryFilter.hasFilters} onResetFilters={() => queryFilter.resetFilters({})} />
      ) : (
        <React.Fragment>
          <DataTable
            innerClassName="text-muted-foreground"
            columns={[cols.collective, cols.team, cols.moneyManaged, cols.plan, cols.status, cols.actions]}
            // The API returns no `null` accounts
            data={(data?.accounts?.nodes || []) as SubscriberFieldsFragment[]}
            loading={loading}
            mobileTableView
            compact
            meta={{
              onClickEdit: setShowPlanModal,
            }}
            getRowDataCy={row => `account-${row.original.slug}`}
            onClickRow={row => openDrawer(row.original.id)}
          />
          <Pagination queryFilter={queryFilter} total={data?.accounts?.totalCount as number} />
        </React.Fragment>
      )}
      {!!showPlanModal && (
        <SubscriberPlanModal
          open
          setOpen={open => setShowPlanModal(open ? showPlanModal : null)}
          account={showPlanModal}
        />
      )}
      {subscriberDrawer && (
        <Sheet open onOpenChange={closeDrawer}>
          <SheetContent className="max-w-2xl">
            <SubscriberDrawer id={subscriberDrawer} openPlanModal={setShowPlanModal} />
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
};

export default PlatformSubscribers;
