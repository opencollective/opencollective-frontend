import React from 'react';
import { FormattedMessage } from 'react-intl';

import type { AccountActivityLogQuery } from '../../../../lib/graphql/types/v2/graphql';
import { BREAKPOINTS, useWindowResize } from '../../../../lib/hooks/useWindowResize';

import Avatar from '../../../Avatar';
import DateTime from '../../../DateTime';
import StyledHr from '../../../StyledHr';
import StyledLinkButton from '../../../StyledLinkButton';
import { DataTable } from '../../../table/DataTable';
import type { ColumnDef, TableMeta } from '../../../table/tableFeatures';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../../ui/DropdownMenu';
import { TableActionsButton } from '../../../ui/Table';

import ActivityDescription from './ActivityDescription';
import ActivityListItem from './ActivityListItem';
import { ActivityUser } from './ActivityUser';

export type ActivityLogActivity = NonNullable<NonNullable<AccountActivityLogQuery['activities']['nodes']>[number]>;

interface ActivityItemMeta extends TableMeta<ActivityLogActivity> {
  openActivity: (activity: ActivityLogActivity) => void;
}

const cardColumns: ColumnDef<ActivityLogActivity>[] = [
  {
    accessorKey: 'summary',
    cell: ({ row }) => {
      const activity = row.original;
      return <ActivityListItem activity={activity} />;
    },
  },
];

const tableColumns: ColumnDef<ActivityLogActivity>[] = [
  {
    accessorKey: 'createdAt',
    header: () => <FormattedMessage id="expense.incurredAt" defaultMessage="Date" />,
    meta: { className: 'w-32' },
    cell: ({ cell }) => {
      const createdAt = cell.getValue() as ActivityLogActivity['createdAt'];
      return (
        <div className="text-slate-700">
          <DateTime dateStyle="medium" value={createdAt} />
        </div>
      );
    },
  },
  {
    accessorKey: 'individual',
    header: () => <FormattedMessage id="Tags.USER" defaultMessage="User" />,
    meta: { className: 'w-40 xl:w-56' },
    cell: ({ cell }) => {
      const activity = cell.row.original;
      return (
        <div className="truncate text-slate-700">
          <span className="truncate">
            <ActivityUser activity={activity} showBy={false} avatarSize={20} />
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: 'description',
    header: () => <FormattedMessage id="Fields.description" defaultMessage="Description" />,
    cell: ({ cell }) => {
      const activity = cell.row.original;
      return (
        <div className="flex flex-wrap items-center gap-1 break-words">
          <ActivityDescription activity={activity} />
        </div>
      );
    },
  },
];

// Optional column showing which account the activity happened on
const accountColumn: ColumnDef<ActivityLogActivity> = {
  accessorKey: 'account',
  header: () => <FormattedMessage defaultMessage="Account" id="TwyMau" />,
  meta: { className: 'w-40 xl:w-56' },
  cell: ({ cell }) => {
    const account = cell.row.original.account;
    return (
      <div className="flex items-center gap-2 truncate text-slate-700">
        <Avatar collective={account} radius={20} />
        <span className="truncate">{account?.name}</span>
      </div>
    );
  },
};

const actionsColumn: ColumnDef<ActivityLogActivity>[] = [
  {
    accessorKey: 'actions',
    header: '',
    meta: { className: 'w-14' },
    cell: ({ cell, table }) => {
      const activity = cell.row.original;
      const meta = table.options.meta as ActivityItemMeta;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <TableActionsButton />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={e => {
                e.stopPropagation();
                meta.openActivity(activity);
              }}
            >
              <FormattedMessage defaultMessage="View details" id="MnpUD7" />
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

type ActivitiesTableProps = {
  activities: AccountActivityLogQuery['activities'];
  openActivity: (activity: ActivityLogActivity) => void;
  resetFilters?: () => void;
  loading?: boolean;
  nbPlaceholders?: number;
  showAccount?: boolean;
};

export default function ActivitiesTable({
  activities,
  openActivity,
  loading,
  nbPlaceholders,
  resetFilters,
  showAccount,
}: ActivitiesTableProps) {
  const [isTableView, setIsTableView] = React.useState(true);
  useWindowResize(() => setIsTableView(window.innerWidth > BREAKPOINTS.MEDIUM));
  const columns = isTableView
    ? [...tableColumns.slice(0, 2), ...(showAccount ? [accountColumn] : []), ...tableColumns.slice(2), ...actionsColumn]
    : cardColumns;
  return (
    <DataTable
      data-cy="activities-table"
      innerClassName="table-fixed"
      hideHeader={!isTableView}
      columns={columns}
      data={activities?.nodes || []}
      meta={{ openActivity } as ActivityItemMeta}
      loading={loading}
      nbPlaceholders={nbPlaceholders}
      onClickRow={row => openActivity(row.original)}
      emptyMessage={() => (
        <div>
          <p className="text-base">
            <FormattedMessage defaultMessage="No agreements" id="7eGjv6" />
          </p>
          {resetFilters && (
            <div>
              <StyledHr maxWidth={300} m="16px auto" borderColor="black.100" />
              <StyledLinkButton onClick={resetFilters}>
                <FormattedMessage defaultMessage="Reset filters" id="jZ0o74" />
              </StyledLinkButton>
            </div>
          )}
        </div>
      )}
    />
  );
}
