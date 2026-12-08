import React from 'react';
import { useQuery } from '@apollo/client';
import { FormattedMessage } from 'react-intl';

import useQueryFilter from '../../../../lib/hooks/useQueryFilter';
import type {
  SubscriberFieldsFragment,
  SubscribersQuery,
  SubscribersQueryVariables,
} from '@/lib/graphql/types/v2/graphql';

import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import { DataTable } from '../../../table/DataTable';
import DashboardHeader from '../../DashboardHeader';
import { EmptyResults } from '../../EmptyResults';
import { Filterbar } from '../../filters/Filterbar';
import { Pagination } from '../../filters/Pagination';

import { cols, filters, schema, toVariables } from './common';
import { subscribersQuery } from './queries';
import SubscriberPlanModal from './SubscriberPlanModal';

const LegacyPlatformSubscribers = () => {
  const queryFilter = useQueryFilter<typeof schema, SubscribersQueryVariables>({
    filters,
    schema,
    toVariables,
    meta: { currency: 'USD' },
  });

  const { data, error, loading } = useQuery<SubscribersQuery, SubscribersQueryVariables>(subscribersQuery, {
    // `limit` and `offset` have schema defaults, so the filter variables always include them
    variables: { ...queryFilter.variables, plan: ['LEGACY'] } as SubscribersQueryVariables,

    fetchPolicy: 'network-only',
  });

  const [showPlanModal, setShowPlanModal] = React.useState<SubscriberFieldsFragment | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <DashboardHeader title={<FormattedMessage id="menu.legacy-subscribers" defaultMessage="Legacy Subscribers" />} />

      <Filterbar {...queryFilter} />
      {error ? (
        <MessageBoxGraphqlError error={error} />
      ) : !loading && !data!.accounts?.nodes?.length ? (
        <EmptyResults hasFilters={queryFilter.hasFilters} onResetFilters={() => queryFilter.resetFilters({})} />
      ) : (
        <React.Fragment>
          <DataTable
            innerClassName="text-muted-foreground"
            columns={[
              cols.collective,
              cols.team,
              cols.moneyManaged,
              cols.legacyPlan,
              cols.lastTransactionAt,
              cols.actions,
            ]}
            // The API returns no `null` accounts
            data={(data?.accounts?.nodes || []) as SubscriberFieldsFragment[]}
            loading={loading}
            mobileTableView
            compact
            meta={{
              onClickEdit: setShowPlanModal,
            }}
            getRowDataCy={row => `account-${row.original.slug}`}
          />
          <Pagination queryFilter={queryFilter} total={data?.accounts?.totalCount as number} />
        </React.Fragment>
      )}
      {!!showPlanModal && (
        <SubscriberPlanModal
          open
          setOpen={open => setShowPlanModal(open ? showPlanModal : null)}
          account={showPlanModal}
          isLegacy
        />
      )}
    </div>
  );
};

export default LegacyPlatformSubscribers;
