import React from 'react';
import { useQuery } from '@apollo/client';
import { omit } from 'lodash-es';
import { useRouter } from 'next/router';
import { defineMessage, FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentConfigs, FiltersToVariables, Views } from '../../../../lib/filters/filter-types';
import { isMulti, limit, offset } from '../../../../lib/filters/schemas';
import type {
  HostApplicationFieldsFragment,
  HostApplicationsMetadataQuery,
  HostApplicationsMetadataQueryVariables,
  HostApplicationsQuery,
  HostApplicationsQueryVariables,
} from '../../../../lib/graphql/types/v2/graphql';
import { HostApplicationStatus, LastCommentBy } from '../../../../lib/graphql/types/v2/graphql';
import useQueryFilter from '../../../../lib/hooks/useQueryFilter';
import i18nHostApplicationStatus from '../../../../lib/i18n/host-application-status';
import { LastCommentByFilterLabels } from '../../../../lib/i18n/last-comment-by-filter';
import { sortSelectOptions } from '../../../../lib/utils';

import NotFound from '@/components/NotFound';

import FeatureNotSupported from '../../../FeatureNotSupported';
import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import DashboardHeader from '../../DashboardHeader';
import { EmptyResults } from '../../EmptyResults';
import ComboSelectFilter from '../../filters/ComboSelectFilter';
import { Filterbar } from '../../filters/Filterbar';
import { orderByFilter } from '../../filters/OrderFilter';
import { Pagination } from '../../filters/Pagination';
import { searchFilter } from '../../filters/SearchFilter';
import type { DashboardSectionProps } from '../../types';

import HostApplicationDrawer from './HostApplicationDrawer';
import HostApplicationsTable from './HostApplicationsTable';
import { hostApplicationsMetadataQuery, hostApplicationsQuery } from './queries';

enum HostApplicationLastCommentBy {
  COLLECTIVE_ADMIN = LastCommentBy.COLLECTIVE_ADMIN,
  HOST_ADMIN = LastCommentBy.HOST_ADMIN,
}

const schema = z.object({
  limit,
  offset,
  searchTerm: searchFilter.schema,
  orderBy: orderByFilter.schema,
  status: z.nativeEnum(HostApplicationStatus).optional(),
  hostApplicationId: z.string().nullable().optional(),
  lastCommentBy: isMulti(z.nativeEnum(HostApplicationLastCommentBy)).optional(),
});

const toVariables: FiltersToVariables<z.infer<typeof schema>, HostApplicationsQueryVariables> = {
  orderBy: orderByFilter.toVariables,
};

const filters: FilterComponentConfigs<z.infer<typeof schema>> = {
  orderBy: orderByFilter.filter,
  searchTerm: searchFilter.filter,
  status: {
    labelMsg: defineMessage({ defaultMessage: 'Status', id: 'tzMNF3' }),
    Component: ({ intl, ...props }) => (
      <ComboSelectFilter
        options={Object.values(HostApplicationStatus)
          .map(value => ({ label: i18nHostApplicationStatus(intl, value), value }))
          .sort(sortSelectOptions)}
        {...props}
      />
    ),
    // All renderers pass `intl` and a selected value
    valueRenderer: ({ value, intl }) => i18nHostApplicationStatus(intl!, value!),
  },
  lastCommentBy: {
    labelMsg: defineMessage({ id: 'expenses.lastCommentByFilter', defaultMessage: 'Last Comment By' }),
    Component: ({ valueRenderer, intl, ...props }) => {
      const options = React.useMemo(
        () =>
          Object.values(HostApplicationLastCommentBy).map(value => ({
            value,
            // `valueRenderer` is the one of this filter, defined below
            label: valueRenderer!({ value, intl }),
          })),
        [valueRenderer, intl],
      );
      return <ComboSelectFilter options={options} isMulti {...props} />;
    },
    valueRenderer: ({ value, intl }) => intl!.formatMessage(LastCommentByFilterLabels[value!]),
  },
};

const HostApplications = ({ accountSlug: hostSlug }: DashboardSectionProps) => {
  const router = useRouter();
  const intl = useIntl();
  const { data: metadata, refetch: refetchMetadata } = useQuery<
    HostApplicationsMetadataQuery,
    HostApplicationsMetadataQueryVariables
  >(hostApplicationsMetadataQuery, {
    variables: { hostSlug },
    fetchPolicy: 'network-only',
  });

  const views: Views<z.infer<typeof schema>> = [
    {
      id: 'unreplied',
      label: intl.formatMessage({ defaultMessage: 'Unreplied', id: 'k9Y5So' }),
      filter: {
        lastCommentBy: [HostApplicationLastCommentBy.COLLECTIVE_ADMIN],
      },
      // The API always returns `totalCount`, it is only `undefined` while loading
      count: metadata?.host?.unreplied?.totalCount as number | undefined,
    },
    {
      id: 'pending',
      label: intl.formatMessage({ defaultMessage: 'Pending', id: 'eKEL/g' }),
      filter: {
        status: HostApplicationStatus.PENDING,
      },
      count: metadata?.host?.pending?.totalCount as number | undefined,
    },
    {
      id: 'approved',
      label: intl.formatMessage({ defaultMessage: 'Approved', id: '6XFO/C' }),
      filter: { status: HostApplicationStatus.APPROVED },
      count: metadata?.host?.approved?.totalCount as number | undefined,
    },
    {
      id: 'rejected',
      label: intl.formatMessage({ defaultMessage: 'Rejected', id: '5qaD7s' }),
      filter: { status: HostApplicationStatus.REJECTED },
      count: metadata?.host?.rejected?.totalCount as number | undefined,
    },
  ];
  const queryFilter = useQueryFilter<typeof schema, HostApplicationsQueryVariables>({
    schema,
    filters,
    toVariables,
    views,
  });

  const { data, error, loading } = useQuery<HostApplicationsQuery, HostApplicationsQueryVariables>(
    hostApplicationsQuery,
    {
      variables: { hostSlug, includeFiscalHostNote: true, ...omit(queryFilter.variables, 'hostApplicationId') },
      fetchPolicy: 'cache-and-network',

      onCompleted() {
        refetchMetadata();
      },
    },
  );

  // Open application account id, checking hash for backwards compatibility
  const accountId = Number(
    router.query.accountId || (typeof window !== 'undefined' ? window?.location.hash.split('application-')[1] : null),
  );

  const hostApplications = data?.host?.hostApplications;
  const drawerApplicationId = accountId
    ? // Collection nodes are database rows, never `null`
      hostApplications?.nodes?.find(a => a!.account.legacyId === accountId)?.id
    : queryFilter.values.hostApplicationId;

  const currentViewCount = views.find(v => v.id === queryFilter.activeViewId)?.count;
  // Comparing an `undefined` count is `false`, which falls back to the page size
  const nbPlaceholders =
    (currentViewCount as number) < queryFilter.values.limit ? currentViewCount : queryFilter.values.limit;

  if (!loading) {
    if (!data?.host) {
      return <NotFound />;
    } else if (
      data?.host?.features?.RECEIVE_HOST_APPLICATIONS === 'UNSUPPORTED' ||
      metadata?.host?.features?.RECEIVE_HOST_APPLICATIONS === 'UNSUPPORTED'
    ) {
      return <FeatureNotSupported />;
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <DashboardHeader title={<FormattedMessage id="Menu.HostApplications" defaultMessage="Host Applications" />} />

      <Filterbar {...queryFilter} />

      {error ? (
        <MessageBoxGraphqlError error={error} mb={2} />
      ) : !loading && !hostApplications?.nodes!.length ? (
        <EmptyResults
          hasFilters={queryFilter.hasFilters}
          entityType="HOST_APPLICATIONS"
          onResetFilters={() => queryFilter.resetFilters({})}
        />
      ) : (
        <React.Fragment>
          <HostApplicationsTable
            // Nodes are database rows, and only `undefined` while the table shows placeholders
            hostApplications={hostApplications?.nodes as HostApplicationFieldsFragment[]}
            nbPlaceholders={nbPlaceholders}
            loading={loading}
            openApplication={application => queryFilter.setFilter('hostApplicationId', application.publicId, false)}
          />
          {/* `Pagination` handles an `undefined` total while loading */}
          <Pagination queryFilter={queryFilter} total={hostApplications?.totalCount as number} />
        </React.Fragment>
      )}

      <HostApplicationDrawer
        open={!!drawerApplicationId}
        onClose={() => {
          queryFilter.setFilter('hostApplicationId', undefined, false);
        }}
        applicationId={drawerApplicationId}
        hostSlug={hostSlug}
      />
    </div>
  );
};

export default HostApplications;
