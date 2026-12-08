import React from 'react';
import { FormattedMessage } from 'react-intl';

import type {
  HostApplication,
  HostApplicationFieldsFragment,
  HostApplicationStatus,
} from '../../../../lib/graphql/types/v2/graphql';

import { AccountHoverCard } from '../../../AccountHoverCard';
import Avatar from '../../../Avatar';
import DateTime from '../../../DateTime';
import StyledHr from '../../../StyledHr';
import StyledLinkButton from '../../../StyledLinkButton';
import StyledTag from '../../../StyledTag';
import { DataTable } from '../../../table/DataTable';
import type { ColumnDef, TableMeta } from '../../../table/tableFeatures';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../../ui/DropdownMenu';
import { TableActionsButton } from '../../../ui/Table';

interface ApplicationMeta extends TableMeta<HostApplicationFieldsFragment> {
  openApplication: (agreement: HostApplicationFieldsFragment) => void;
}

const StatusTag = ({ status }: { status?: HostApplicationStatus | null }) => {
  const tagProps = { textTransform: 'uppercase', fontWeight: 700, fontSize: '12px' } as const;

  switch (status) {
    case 'PENDING':
      return (
        <StyledTag {...tagProps} type="warning">
          <FormattedMessage id="Pending" defaultMessage="Pending" />
        </StyledTag>
      );
    case 'APPROVED':
      return (
        <StyledTag {...tagProps} type="success">
          <FormattedMessage id="PendingApplication.Approved" defaultMessage="Approved" />
        </StyledTag>
      );
    case 'REJECTED':
      return (
        <StyledTag {...tagProps} type="error">
          <FormattedMessage id="PendingApplication.Rejected" defaultMessage="Rejected" />
        </StyledTag>
      );
    default:
      return null;
  }
};

const columns: ColumnDef<HostApplicationFieldsFragment>[] = [
  {
    accessorKey: 'account',
    header: () => <FormattedMessage defaultMessage="Account" id="TwyMau" />,
    meta: { className: 'w-56' },
    cell: ({ cell }) => {
      const account = cell.getValue() as HostApplicationFieldsFragment['account'];

      return (
        <AccountHoverCard
          account={account}
          trigger={
            <div className="flex items-center gap-2 truncate" id={`application-${account.legacyId}`}>
              <Avatar collective={account} radius={24} />
              <span className="truncate">{account.name}</span>
            </div>
          }
        />
      );
    },
  },
  {
    accessorKey: 'message',
    meta: { className: 'w-24 md:w-auto' },
    header: () => <FormattedMessage id="Contact.Message" defaultMessage="Message" />,
    cell: ({ cell }) => {
      const message = cell.getValue() as HostApplication['message'];
      return (
        <div className="truncate">
          <p className="truncate italic">{message}</p>
        </div>
      );
    },
  },
  {
    accessorKey: 'account.admins',
    meta: { className: 'w-24 px-3' },
    header: () => <FormattedMessage id="Admins" defaultMessage="Admins" />,
    cell: ({ cell }) => {
      const admins = cell.getValue() as HostApplicationFieldsFragment['account']['admins'];

      return (
        <div className="flex items-center -space-x-1">
          {/* The API always returns the nodes and count, members are database rows with an account */}
          {admins.nodes!.slice(0, 3).map(admin => (
            <AccountHoverCard
              key={admin!.id}
              // Selected with `AccountHoverCardFields`
              account={admin!.account as React.ComponentProps<typeof AccountHoverCard>['account']}
              trigger={
                <span>
                  <Avatar collective={admin!.account} radius={24} />
                </span>
              }
            />
          ))}
          {admins.totalCount! > 3 && <div className="pl-2 text-slate-600">+{admins.totalCount! - 3}</div>}
        </div>
      );
    },
  },
  {
    accessorKey: 'createdAt',
    meta: { className: 'w-32' },
    header: () => <FormattedMessage id="expense.incurredAt" defaultMessage="Date" />,
    cell: ({ cell }) => {
      const createdAt = cell.getValue() as HostApplication['createdAt'];

      return (
        <div className="whitespace-nowrap">
          <DateTime dateStyle="medium" value={createdAt} />
        </div>
      );
    },
  },
  {
    accessorKey: 'status',
    meta: { className: 'w-28' },
    header: () => <FormattedMessage defaultMessage="Status" id="tzMNF3" />,
    cell: ({ cell }) => {
      const status = cell.getValue() as HostApplication['status'];
      return (
        <div className="flex">
          <StatusTag status={status} />
        </div>
      );
    },
  },
  {
    accessorKey: 'actions',
    header: null,
    meta: { className: 'w-14' },
    cell: ({ table, row }) => {
      const { openApplication } = table.options.meta as ApplicationMeta;
      const application = row.original;

      return (
        // Stop propagation since the row is clickable
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
        <div onClick={e => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <TableActionsButton data-cy={`${application.account.slug}-table-actions`} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => openApplication(application)}
                data-cy={`${application.account.slug}-view-details`}
              >
                <FormattedMessage defaultMessage="View details" id="MnpUD7" />
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      );
    },
  },
];

type ApplicationsTableProps = {
  hostApplications: HostApplicationFieldsFragment[];
  openApplication: (application: HostApplicationFieldsFragment) => void;
  resetFilters?: () => void;
  loading?: boolean;
  nbPlaceholders?: number;
};

export default function HostApplicationsTable({
  hostApplications,
  openApplication,
  loading,
  nbPlaceholders,
  resetFilters,
}: ApplicationsTableProps) {
  return (
    <DataTable
      data-cy="host-applications-table"
      innerClassName="table-fixed"
      columns={columns}
      data={hostApplications}
      meta={{ openApplication } as ApplicationMeta}
      loading={loading}
      nbPlaceholders={nbPlaceholders}
      onClickRow={row => openApplication(row.original)}
      mobileTableView
      emptyMessage={() => (
        <div>
          <p className="text-base">
            <FormattedMessage defaultMessage="No applications" id="4ySgUp" />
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
