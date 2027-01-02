import React from 'react';
import type {
  ColumnVisibilityState,
  OnChangeFn,
  RowData,
  RowSelectionState,
  SortingState,
} from '@tanstack/react-table';
import { flexRender, useTable } from '@tanstack/react-table';
import { cva } from 'class-variance-authority';
import { clsx } from 'clsx';
import { isEqual, omitBy } from 'lodash-es';
import { FormattedMessage, useIntl } from 'react-intl';

import type { GetActions } from '../../lib/actions/types';
import type { useQueryFilterReturnType } from '../../lib/hooks/useQueryFilter';
import { cn } from '../../lib/utils';

import { Skeleton } from '../ui/Skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/Table';

import { ColumnToggleDropdown } from './ColumnToggleDropdown';
import { RowActionsMenu } from './RowActionsMenu';
import type {
  CellContext as TanCellContext,
  ColumnDef,
  Row,
  Table as DataTableInstance,
  TableMeta,
} from './tableFeatures';
import { dataTableFeatures } from './tableFeatures';

interface DataTableProps<TData extends RowData> {
  columns: ColumnDef<TData>[];
  data: TData[] | null | undefined; // Rendered as an empty table when missing
  loading?: boolean;
  meta?: TableMeta<TData>;
  hideHeader?: boolean;
  emptyMessage?: () => React.ReactNode;
  nbPlaceholders?: number;
  onClickRow?: (
    row: Row<TData>,
    actionsMenuTriggerRef?: React.RefObject<HTMLElement>,
    event?: React.MouseEvent,
  ) => void;
  openDrawer?: (row: Row<TData>, actionsMenuTriggerRef?: React.RefObject<HTMLElement>) => void;
  onHoverRow?: (row: Row<TData> | null) => void;
  rowHasIndicator?: (row: Row<TData>) => boolean;
  className?: string;
  innerClassName?: string;
  mobileTableView?: boolean;
  fullWidth?: boolean;
  footer?: React.ReactNode;
  tableRef?: React.Ref<HTMLTableElement>;
  compact?: boolean;
  initialSort?: SortingState;
  getRowDataCy?: (row: Row<TData>) => string;
  getRowClassName?: (row: Row<TData>) => string;
  getRowId?: (data: TData) => string;
  columnVisibility?: ColumnVisibilityState;
  setColumnVisibility?: OnChangeFn<ColumnVisibilityState>;
  defaultColumnVisibility?: ColumnVisibilityState;
  queryFilter?: useQueryFilterReturnType<any, any>;
  getActions?: GetActions<TData>;
  rowSelection?: RowSelectionState;
  setRowSelection?: OnChangeFn<RowSelectionState>;
  enableMultiRowSelection?: boolean;
  showQuickActions?: boolean;
}

const defaultGetRowId = (data: any) => data.id;

export function DataTable<TData extends RowData>({
  columns,
  data,
  loading,
  emptyMessage,
  hideHeader,
  nbPlaceholders = 10,
  onClickRow,
  openDrawer = onClickRow,
  onHoverRow,
  rowHasIndicator,
  footer,
  tableRef,
  compact,
  initialSort,
  getRowDataCy,
  getRowClassName,
  getRowId = defaultGetRowId,
  columnVisibility,
  defaultColumnVisibility,
  setColumnVisibility,
  queryFilter,
  getActions,
  rowSelection: rowSelectionFromProps,
  setRowSelection: setRowSelectionFromProps,
  enableMultiRowSelection,
  showQuickActions,
  meta, // TODO: Possibly remove this prop once the getActions pattern is implemented fully
  fullWidth, // Not left in `tableProps`, a new object on every render, so the compiled rows don't depend on it
  ...tableProps
}: DataTableProps<TData>) {
  'use memo';
  const intl = useIntl();
  const [sorting, setSorting] = React.useState<SortingState>(initialSort ?? []);
  const [rowSelection, setRowSelection] = React.useState({});

  const hasDefaultColumnVisibility = isEqual(
    omitBy(columnVisibility, v => v),
    omitBy(defaultColumnVisibility, v => v),
  );

  // The compiled header and rows are cached on `table`. That is correct because useTable (TanStack v9, no
  // selector) returns a new wrapper on every option or state change. Keep it that way: no narrowing selector,
  // no in-place mutation of data/columns/meta, and re-check after a TanStack upgrade.
  const table = useTable({
    features: dataTableFeatures,
    data: data || [],
    columns,
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelectionFromProps ?? setRowSelection,
    enableMultiRowSelection,
    getRowId,
    onColumnVisibilityChange: setColumnVisibility,
    state: {
      sorting,
      rowSelection: rowSelectionFromProps ?? rowSelection,
      columnVisibility,
    },
    meta: {
      intl,
      openDrawer,
      queryFilter,
      getActions,
      hasDefaultColumnVisibility,
      setColumnVisibility,
      defaultColumnVisibility,
      showQuickActions,
      ...meta,
    },
  });

  return (
    <Table {...tableProps} fullWidth={fullWidth} ref={tableRef}>
      {!hideHeader && (
        <TableHeader className="relative">
          {table.getHeaderGroups().map(headerGroup => (
            <TableRow key={headerGroup.id} highlightOnHover={false}>
              {headerGroup.headers.map(header => {
                const { className, align } = header.column.columnDef.meta || {};
                return (
                  <TableHead
                    key={header.id}
                    className={clsx(align === 'right' && 'text-right', className)}
                    fullWidth={fullWidth}
                  >
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
      )}

      <TableBody>
        {loading ? (
          [...new Array(nbPlaceholders)].map((_, rowIdx) => (
            // eslint-disable-next-line react/no-array-index-key
            <TableRow key={rowIdx}>
              {table.getVisibleFlatColumns().map(column => {
                const { className, align } = column.columnDef.meta || {};
                const showSkeleton = column.id !== 'actions' && column.columnDef.header;

                return (
                  <TableCell
                    key={column.id}
                    fullWidth={fullWidth}
                    compact={compact}
                    className={clsx(align === 'right' && 'text-right', className)}
                  >
                    {showSkeleton && (
                      <div className="inline-block w-1/2">
                        <Skeleton className="h-4 rounded-lg" />
                      </div>
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          ))
        ) : table.getRowModel().rows?.length ? (
          table
            .getRowModel()
            .rows.map(row => (
              <DataTableRow
                key={row.id}
                row={row}
                onClickRow={onClickRow}
                getRowDataCy={getRowDataCy}
                rowHasIndicator={rowHasIndicator}
                fullWidth={fullWidth}
                compact={compact}
                onHoverRow={onHoverRow}
                getRowClassName={getRowClassName}
              />
            ))
        ) : (
          <TableRow highlightOnHover={false}>
            <TableCell colSpan={table.getVisibleFlatColumns().length} compact={compact}>
              <div className="p-4 text-center text-slate-500">
                {emptyMessage ? emptyMessage() : <FormattedMessage defaultMessage="No data" id="UG5qoS" />}
              </div>
            </TableCell>
          </TableRow>
        )}
      </TableBody>

      {footer && (
        <tfoot>
          <tr>
            <th colSpan={table.getVisibleFlatColumns().length}>{footer}</th>
          </tr>
        </tfoot>
      )}
    </Table>
  );
}

function DataTableRow<TData extends RowData>({
  row,
  getRowClassName,
  onClickRow,
  getRowDataCy,
  rowHasIndicator,
  fullWidth,
  compact,
  onHoverRow,
}: {
  row: Row<TData>;
  getRowClassName?: DataTableProps<TData>['getRowClassName'];
  onClickRow?: DataTableProps<TData>['onClickRow'];
  getRowDataCy?: DataTableProps<TData>['getRowDataCy'];
  rowHasIndicator?: DataTableProps<TData>['rowHasIndicator'];
  fullWidth?: boolean;
  compact?: boolean;
  onHoverRow?: DataTableProps<TData>['onHoverRow'];
}) {
  // Reference that can be picked up by the actions column, to enable returning focus when closing a drawer or modal opened from actions menu
  const actionsMenuTriggerRef = React.useRef<HTMLElement>(null);
  return (
    <TableRow
      data-cy={getRowDataCy?.(row) || `datatable-row-${row.id}`}
      data-state={row.getIsSelected() && 'selected'}
      className={cn(
        getRowClassName?.(row),
        onClickRow && 'cursor-pointer',
        rowHasIndicator?.(row) && 'overflow-hidden',
      )}
      {...(onClickRow && {
        // The ref is attached to the actions menu trigger before any row click can happen
        onClick: e => onClickRow(row, actionsMenuTriggerRef as React.RefObject<HTMLElement>, e),
      })}
      {...(onHoverRow && {
        onMouseEnter: () => onHoverRow(row),
        onMouseLeave: () => onHoverRow(null),
      })}
    >
      {row.getVisibleCells().map(cell => {
        const { className, align } = cell.column.columnDef.meta || {};
        return (
          <TableCell
            key={cell.id}
            className={clsx(align === 'right' && 'text-right', className)}
            fullWidth={fullWidth}
            compact={compact}
            {...(rowHasIndicator && {
              withIndicator: true,
              'data-state': rowHasIndicator(row) && 'indicated',
            })}
          >
            {flexRender(cell.column.columnDef.cell, {
              ...cell.getContext(),
              actionsMenuTriggerRef,
            })}
          </TableCell>
        );
      })}
    </TableRow>
  );
}

type CellContext<TData extends RowData, TValue> = TanCellContext<TData, TValue> & {
  actionsMenuTriggerRef?: React.MutableRefObject<any>;
};

export const stickyColumnVariants = cva(
  'sticky bg-background group-data-[state=selected]/row:bg-muted has-data-[state=open]:bg-muted group-hover/row:[&:is(td)]:bg-muted',
  {
    variants: {
      variant: {
        select:
          'left-0 z-1 w-10 max-w-10 min-w-10 [filter:drop-shadow(2px_0px_6px_rgba(0,0,0,var(--scroll-shadow-left,0)))] [clip-path:inset(0px_-20px_0px_0px)]',
        actions:
          'right-0 w-12 max-w-12 min-w-12 !pr-2 [filter:drop-shadow(-2px_0px_6px_rgba(0,0,0,var(--scroll-shadow-right,0)))]', // [clip-path:inset(0px_0px_0px_-20px)]
      },
    },
  },
);

// Sticky actions column
export const actionsColumn = {
  id: 'actions',
  header: (ctx: unknown) => {
    // Narrow cast: TanStack calls header with a header context, which always has the table
    const { table } = ctx as { table: DataTableInstance<RowData> };
    const { defaultColumnVisibility } = table.options.meta!; // DataTable always sets the table meta
    if (defaultColumnVisibility) {
      return (
        <div className="flex justify-end">
          <ColumnToggleDropdown table={table} />
        </div>
      );
    }
    return null;
  },
  meta: {
    className: stickyColumnVariants({ variant: 'actions' }),
  },
  enableHiding: false,
  cell: (ctx: unknown) => {
    const { table, row, actionsMenuTriggerRef } = ctx as CellContext<any, any>;
    return (
      // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
      <div onClick={e => e.stopPropagation()} className="flex items-center justify-end">
        <RowActionsMenu table={table} row={row} actionsMenuTriggerRef={actionsMenuTriggerRef} />
      </div>
    );
  },
};
