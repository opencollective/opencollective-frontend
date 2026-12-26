import React from 'react';
import type { IntlShape } from 'react-intl';
import { FormattedMessage, useIntl } from 'react-intl';

import type { GetActions } from '../../../../lib/actions/types';
import type { Account, LegalDocumentFieldsFragment } from '../../../../lib/graphql/types/v2/graphql';
import formatCollectiveType from '../../../../lib/i18n/collective-type';

import { AccountHoverCard } from '../../../AccountHoverCard';
import Avatar from '../../../Avatar';
import DateTime from '../../../DateTime';
import StyledHr from '../../../StyledHr';
import StyledLinkButton from '../../../StyledLinkButton';
import { actionsColumn, DataTable } from '../../../table/DataTable';
import type { ColumnDef, TableMeta } from '../../../table/tableFeatures';
import { P } from '../../../Text';

import { LegalDocumentServiceBadge } from './LegalDocumentServiceBadge';
import { LegalDocumentStatusBadge } from './LegalDocumentStatusBadge';

interface LegalDocumentTableMeta extends TableMeta<LegalDocumentFieldsFragment> {
  onOpen: (document: LegalDocumentFieldsFragment) => void;
  intl: IntlShape;
  host: Account;
}

const columns: ColumnDef<LegalDocumentFieldsFragment>[] = [
  {
    accessorKey: 'account',
    header: () => <FormattedMessage defaultMessage="Account" id="TwyMau" />,
    meta: { className: 'w-40 sm:w-56' },
    cell: ({ cell }) => {
      const account = cell.getValue() as LegalDocumentFieldsFragment['account'];
      return (
        <AccountHoverCard
          // The card renders without the hover card fields this query does not select
          account={account as React.ComponentProps<typeof AccountHoverCard>['account']}
          trigger={
            <div className="flex items-center gap-2 truncate">
              <Avatar collective={account} radius={24} />
              <span className="truncate">{account.name}</span>
            </div>
          }
        />
      );
    },
  },
  {
    accessorKey: 'account.type',
    header: () => <FormattedMessage defaultMessage="Account Type" id="K1uUiB" />,
    meta: { className: 'w-32' },
    cell: ({ table, cell }) => {
      const { intl } = table.options.meta as LegalDocumentTableMeta;
      const accountType = cell.getValue() as LegalDocumentFieldsFragment['account']['type'];
      return formatCollectiveType(intl, accountType);
    },
  },
  {
    accessorKey: 'requestedAt',
    header: () => <FormattedMessage defaultMessage="Requested at" id="LegalDocument.RequestedAt" />,
    meta: { className: 'w-32' },
    cell: ({ cell }) => {
      const requestedAt = cell.getValue() as LegalDocumentFieldsFragment['requestedAt'];
      return requestedAt ? (
        <span className="truncate">
          <DateTime value={requestedAt} dateStyle="medium" />
        </span>
      ) : (
        <span className="text-slate-500 italic">
          <FormattedMessage defaultMessage="Never" id="du1laW" />
        </span>
      );
    },
  },
  {
    accessorKey: 'service',
    header: () => <FormattedMessage defaultMessage="Service" id="n7yYXG" />,
    meta: { className: 'w-40' },
    cell: ({ cell }) => {
      const service = cell.getValue() as LegalDocumentFieldsFragment['service'];
      return <LegalDocumentServiceBadge service={service} />;
    },
  },
  {
    accessorKey: 'status',
    header: () => <FormattedMessage defaultMessage="Status" id="LegalDocument.Status" />,
    meta: { className: 'w-32' },
    cell: ({ row }) => {
      const legalDocument = row.original;
      return <LegalDocumentStatusBadge status={legalDocument.status} />;
    },
  },
  actionsColumn,
];

type LegalDocumentsTableProps = {
  host?: Pick<Account, 'id' | 'slug'> | null;
  documents?: { nodes?: (LegalDocumentFieldsFragment | null)[] | null } | null;
  onOpen: (document: LegalDocumentFieldsFragment) => void;
  resetFilters?: () => void;
  loading?: boolean;
  nbPlaceholders?: number;
  refetch?: () => void;
  getActions: GetActions<LegalDocumentFieldsFragment>;
};

export default function LegalDocumentsTable({
  host,
  documents,
  onOpen,
  loading,
  nbPlaceholders,
  resetFilters,
  getActions,
}: Readonly<LegalDocumentsTableProps>) {
  const intl = useIntl();
  return (
    <DataTable
      data-cy="legal-documents-table"
      innerClassName="table-fixed"
      mobileTableView
      columns={columns}
      // Collection nodes are database rows, never `null`
      data={(documents?.nodes || []) as LegalDocumentFieldsFragment[]}
      meta={{ onOpen, intl, host } as LegalDocumentTableMeta}
      loading={loading}
      nbPlaceholders={nbPlaceholders}
      onClickRow={row => onOpen(row.original)}
      getActions={getActions}
      emptyMessage={() => (
        <div>
          <P fontSize="16px">
            <FormattedMessage defaultMessage="No legal documents" id="n4TOEl" />
          </P>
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
