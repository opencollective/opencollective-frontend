import React from 'react';
import type { RowData } from '@tanstack/react-table';
import { clsx } from 'clsx';
import { RotateCcw, Settings2 } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';

import { Button } from '../ui/Button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/DropdownMenu';

import type { Table } from './tableFeatures';

export function ColumnToggleDropdown<TData extends RowData>({ table }: { table: Table<TData> }) {
  const { hasDefaultColumnVisibility, setColumnVisibility, defaultColumnVisibility } = table.options.meta!; // DataTable always sets the table meta
  const intl = useIntl();

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon-xs"
          variant="outline"
          className={clsx('transition-colors', !hasDefaultColumnVisibility && 'text-blue-600')}
        >
          <Settings2 size={18} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <FormattedMessage defaultMessage="Toggle columns" id="5PWP+M" />
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {table
          .getAllColumns()
          .filter(column => typeof column.accessorFn !== 'undefined' && column.getCanHide())
          .map(column => {
            const { labelMsg } = column.columnDef.meta || {};
            return (
              <DropdownMenuCheckboxItem
                key={column.id}
                className="capitalize"
                checked={column.getIsVisible()}
                onCheckedChange={value => column.toggleVisibility(!!value)}
                onSelect={event => event.preventDefault()}
              >
                {labelMsg ? intl.formatMessage(labelMsg) : column.id}
              </DropdownMenuCheckboxItem>
            );
          })}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className={'gap-2'}
          onSelect={e => {
            e.preventDefault();
            // The menu is only rendered when DataTable gets defaultColumnVisibility, and it always sets setColumnVisibility alongside
            setColumnVisibility!(defaultColumnVisibility!);
          }}
          disabled={hasDefaultColumnVisibility}
        >
          <RotateCcw size={16} className="text-muted-foreground" />
          <FormattedMessage defaultMessage="Restore default" id="qSnPFR" />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
