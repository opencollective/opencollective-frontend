import React from 'react';
import { gql, useQuery } from '@apollo/client';
import { Edit, Trash2 } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

import type {
  AccountingCategory,
  AccountingCategoryTableQuery,
  AccountingCategoryTableQueryVariables,
} from '../../../../lib/graphql/types/v2/graphql';

import Loading from '../../../Loading';
import { DataTable } from '../../../table/DataTable';
import type { ColumnDef } from '../../../table/tableFeatures';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../../ui/DropdownMenu';
import { TableActionsButton } from '../../../ui/Table';

import { AccountingCategoryDrawer } from './AccountingCategoryDrawer';
import type { EditableAccountingCategoryFields } from './AccountingCategoryForm';
import { AccountingCategoryAppliesToI18n, AccountingCategoryTypeLabel } from './AccountingCategoryForm';

type AccountingCategoriesTableMeta = {
  hasHosting?: boolean;
  disabled?: boolean;
  onDelete: (category: CategoryRow) => void;
  onRowEdit: (category: CategoryRow) => void;
};

type CategoryRow = Pick<AccountingCategory, 'id' | EditableAccountingCategoryFields>;

const columns: (ColumnDef<CategoryRow> & { accessorKey: string })[] = [
  {
    accessorKey: 'code',
    header: () => <FormattedMessage id="AccountingCategory.code" defaultMessage="Code" />,
    meta: { input: { required: true, maxLength: 255 } } as ColumnDef<CategoryRow>['meta'], // `input` is not part of the column meta type
    cell: ({ cell }) => {
      return (
        <div className="inline-block rounded-xl bg-slate-50 px-2 py-1 font-bold text-slate-800">
          {cell.getValue() as CategoryRow['code']}
        </div>
      );
    },
  },
  {
    accessorKey: 'name',
    header: () => <FormattedMessage defaultMessage="Name" id="Fields.name" />,
    meta: { input: { required: true, maxLength: 255 } } as ColumnDef<CategoryRow>['meta'], // `input` is not part of the column meta type
    cell: ({ cell, row }) => {
      return (
        <div className="flex flex-col">
          <span className="font-bold text-slate-800">{cell.getValue() as CategoryRow['name']}</span>
          {row.original.friendlyName && (
            <span className="text-xs text-muted-foreground italic">{row.original.friendlyName}</span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: 'hostOnly',
    header: ({ table }) =>
      (table.options.meta as AccountingCategoriesTableMeta).hasHosting ? (
        <FormattedMessage defaultMessage="Visible only to Host admins" id="JM47p6" />
      ) : (
        <FormattedMessage defaultMessage="Visible only to Organization admins" id="pWKR0F" />
      ),
    cell: ({ cell }) => {
      return cell.getValue() ? (
        <FormattedMessage defaultMessage="Yes" id="a5msuh" />
      ) : (
        <FormattedMessage defaultMessage="No" id="oUWADl" />
      );
    },
  },
  {
    id: 'type',
    accessorKey: 'kind',
    header: () => <FormattedMessage defaultMessage="Type" id="Type" />,
    cell: ({ row }) => (
      <AccountingCategoryTypeLabel
        kind={row.original.kind!}
        // The API returns no `null` expense types
        expensesTypes={
          row.original.expensesTypes as React.ComponentProps<typeof AccountingCategoryTypeLabel>['expensesTypes']
        }
      />
    ),
  },
  {
    accessorKey: 'appliesTo',
    header: () => <FormattedMessage defaultMessage="Applies to" id="6WqHWi" />,
    cell: ({ cell }) => {
      const value = cell.getValue() as CategoryRow['appliesTo'];
      return <FormattedMessage {...AccountingCategoryAppliesToI18n[value || 'ALL']} />;
    },
  },
  {
    accessorKey: 'actions',
    header: '',
    meta: { className: 'w-14' },
    cell: ({ table, row }) => {
      if ((table.options.meta as AccountingCategoriesTableMeta).disabled) {
        return null;
      }
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <TableActionsButton />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              className="cursor-pointer"
              onClick={e => {
                (table.options.meta as AccountingCategoriesTableMeta).onRowEdit(row.original);
                e.stopPropagation();
              }}
            >
              <Edit size={16} />
              <FormattedMessage id="Edit" defaultMessage="Edit" />
            </DropdownMenuItem>
            <DropdownMenuItem
              className="cursor-pointer text-red-500"
              onClick={e => {
                (table.options.meta as AccountingCategoriesTableMeta).onDelete(row.original);
                e.stopPropagation();
              }}
            >
              <Trash2 size={16} />
              <FormattedMessage id="actions.delete" defaultMessage="Delete" />
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

type AccountingCategoriesTableProps = {
  hostSlug: string;
  accountingCategories: CategoryRow[];
  loading?: boolean;
  isFiltered?: boolean;
  isAdmin?: boolean;
  onDelete: (category: CategoryRow) => void;
  onEdit: (category: CategoryRow) => void;
  hasHosting: boolean;
};

export function AccountingCategoriesTable(props: AccountingCategoriesTableProps) {
  const [selectedCategoryId, setSelectedCategoryId] = React.useState<string | null>(null);
  const [isInitiallyEditing, setIsInitiallyEditing] = React.useState(false);

  const selectedCategory = React.useMemo(
    () => selectedCategoryId && props.accountingCategories.find(c => c.id === selectedCategoryId),
    [selectedCategoryId, props.accountingCategories],
  );

  const query = useQuery<AccountingCategoryTableQuery, AccountingCategoryTableQueryVariables>(
    gql`
      query AccountingCategoryTable($hostSlug: String!) {
        host(slug: $hostSlug) {
          id
          type
        }
      }
    `,
    {
      variables: {
        hostSlug: props.hostSlug,
      },
    },
  );

  const visibleColumns = React.useMemo(
    () => (!props.hasHosting ? columns.filter(c => c.accessorKey !== 'appliesTo') : columns),
    [props.hasHosting],
  );

  if (query.loading) {
    return <Loading />;
  }

  return (
    <React.Fragment>
      <DataTable
        loading={props.loading}
        nbPlaceholders={10}
        columns={visibleColumns}
        data={props.accountingCategories}
        emptyMessage={
          props.isFiltered
            ? () => <FormattedMessage defaultMessage="No chart of accounts found" id="9DNi/v" />
            : () => <FormattedMessage defaultMessage="No chart of accounts" id="dSDEnR" />
        }
        meta={
          {
            hasHosting: props.hasHosting,
            disabled: !props.isAdmin,
            onDelete: props.onDelete,
            onRowEdit: category => {
              setSelectedCategoryId(category.id);
              setIsInitiallyEditing(true);
            },
          } as AccountingCategoriesTableMeta
        }
        onClickRow={row => setSelectedCategoryId(row.original.id)}
      />
      <AccountingCategoryDrawer
        hasHosting={props.hasHosting}
        open={!!selectedCategory}
        accountingCategory={selectedCategory || undefined}
        onClose={() => setSelectedCategoryId(null)}
        onEdit={props.onEdit}
        onDelete={props.onDelete}
        isInitiallyEditing={isInitiallyEditing}
      />
    </React.Fragment>
  );
}
