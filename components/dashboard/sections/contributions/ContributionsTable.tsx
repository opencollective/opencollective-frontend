import React from 'react';
import type { ApolloError } from '@apollo/client';
import type { ColumnVisibilityState } from '@tanstack/react-table';
import { useRouter } from 'next/router';
import type { z } from 'zod';

import type {
  DashboardOrdersQueryVariables,
  ManagedOrderFieldsFragment,
} from '../../../../lib/graphql/types/v2/graphql';
import type { useQueryFilterReturnType } from '../../../../lib/hooks/useQueryFilter';

import { ContributionDrawer } from '../../../contributions/ContributionDrawer';
import type { EditOrderActions } from '../../../EditOrderModal';
import EditOrderModal from '../../../EditOrderModal';
import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import { DataTable } from '../../../table/DataTable';
import type { ColumnDef } from '../../../table/tableFeatures';
import { EmptyResults } from '../../EmptyResults';
import { Filterbar } from '../../filters/Filterbar';
import { Pagination } from '../../filters/Pagination';

import { useContributionActions } from './actions';
import { columns as defaultColumns } from './columns';
import type { FilterMeta } from './filters';

type ContributionsTableProps<FilterValues extends Record<string, unknown>, S extends z.ZodObject<z.ZodRawShape>> = {
  accountSlug: string;
  /** The sections extend the contributions filters schema */
  queryFilter: useQueryFilterReturnType<S, DashboardOrdersQueryVariables, FilterMeta>;
  views?: readonly { id: string; label: string; filter: Partial<FilterValues>; count?: number }[];
  orders: {
    nodes?: Array<ManagedOrderFieldsFragment | null> | null;
    totalCount?: number | null;
    totalCountIsCapped?: boolean;
  };
  loading?: boolean;
  nbPlaceholders?: number;
  error?: ApolloError;
  refetch?: () => void;
  onlyExpectedFunds?: boolean;
  hostSlug?: string;
  columns?: ColumnDef<ManagedOrderFieldsFragment>[];
  columnVisibility?: ColumnVisibilityState;
};

export const defaultVisibility: ColumnVisibilityState = {
  legacyId: false,
  expectedAt: false,
  createdAt: false,
  createdByAccount: false,
  accountingCategory: false,
};

export default function ContributionsTable<
  FilterValues extends Record<string, unknown>,
  S extends z.ZodObject<z.ZodRawShape>,
>({
  accountSlug,
  queryFilter,
  views,
  orders,
  loading,
  nbPlaceholders,
  error,
  refetch,
  hostSlug,
  columns = defaultColumns,
  columnVisibility = defaultVisibility,
}: ContributionsTableProps<FilterValues, S>) {
  const router = useRouter();
  // The queries select the nodes, and the API returns no `null` entries in this collection
  const nodes = orders.nodes as ManagedOrderFieldsFragment[];

  const selectedContributionId = router.query.orderId ? parseInt(router.query.orderId as string) : null;

  const onToggleOrderDrawer = React.useCallback(
    (orderId: number | null) => {
      const newUrl = new URL(router.asPath, window.location.origin);

      if (orderId) {
        newUrl.searchParams.set('orderId', String(orderId));
      } else {
        newUrl.searchParams.delete('orderId');
      }

      router.push(newUrl.toString(), undefined, { shallow: true });
    },
    [router],
  );

  const [editOrder, setEditOrder] = React.useState<{
    order?: { id: string | number } | null;
    action: EditOrderActions | null;
  }>({
    order: router.query.orderId ? { id: router.query.orderId as string } : null,
    action: (router.query.action as EditOrderActions) ?? null,
  });

  // If editOrderId is in URL, open it directly
  React.useEffect(() => {
    const rawResumeOrderId = router.query.resumeOrderId;
    const resumeOrderId = Array.isArray(rawResumeOrderId) ? rawResumeOrderId[0] : rawResumeOrderId;
    if (resumeOrderId) {
      const order = nodes.find(o => o.legacyId === parseInt(resumeOrderId));
      if (order) {
        setEditOrder({ order, action: 'editPaymentMethod' });
        const [url, rawQuery] = router.asPath.split('?');
        const queryParams = new URLSearchParams(rawQuery);
        queryParams.delete('resumeOrderId');
        const newUrl = `${url}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
        router.replace(newUrl, undefined, { shallow: true });
      }
    }
  }, [router, nodes]);

  const getActions = useContributionActions({
    accountSlug,
    hostSlug,
    refetchList: refetch,
  });

  return (
    <React.Fragment>
      <Filterbar {...queryFilter} {...(views && { views })} />

      {error ? (
        <MessageBoxGraphqlError error={error} />
      ) : !loading && nodes.length === 0 ? (
        <EmptyResults
          entityType="CONTRIBUTIONS"
          hasFilters={queryFilter.hasFilters}
          onResetFilters={() => queryFilter.resetFilters({})}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <DataTable<ManagedOrderFieldsFragment>
            loading={loading}
            columns={columns}
            data={nodes}
            mobileTableView
            nbPlaceholders={nbPlaceholders}
            onClickRow={row => onToggleOrderDrawer(row.original.legacyId)}
            getActions={getActions}
            columnVisibility={columnVisibility}
          />
        </div>
      )}

      <EditOrderModal
        accountSlug={accountSlug}
        order={editOrder.order}
        action={editOrder.action!} // Without an action, the modal renders nothing
        open={Boolean(editOrder.order)}
        setOpen={open => !open && setEditOrder({ order: null, action: null })}
        onSuccess={refetch}
      />

      <Pagination queryFilter={queryFilter} total={orders.totalCount!} isTotalCapped={orders.totalCountIsCapped} />

      <ContributionDrawer
        open={!!selectedContributionId}
        onClose={() => onToggleOrderDrawer(null)}
        orderId={selectedContributionId!} // The drawer doesn't query without an ID
        getActions={getActions}
      />
    </React.Fragment>
  );
}
