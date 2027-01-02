import '@testing-library/jest-dom';

import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { IntlProvider } from 'react-intl';

import { DataTable } from './DataTable';
import type { ColumnDef } from './tableFeatures';

// Covers the state changes that must re-render the rows: sorting, row selection, column visibility and new data.
// Jest does not run the React Compiler, so these tests check the uncompiled DataTable only.

type Item = { id: string; name: string; amount: number };

const items: Item[] = [
  { id: '1', name: 'Banana', amount: 30 },
  { id: '2', name: 'Apple', amount: 10 },
  { id: '3', name: 'Cherry', amount: 20 },
];

const columns: ColumnDef<Item>[] = [
  {
    id: 'select',
    header: () => null,
    cell: ({ row }) => (
      <input
        type="checkbox"
        aria-label={`Select ${row.original.name}`}
        checked={row.getIsSelected()}
        onChange={e => row.toggleSelected(e.target.checked)}
      />
    ),
  },
  {
    accessorKey: 'name',
    sortFn: 'text',
    header: ({ column }) => (
      <button type="button" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
        Name
      </button>
    ),
    cell: ({ row }) => row.original.name,
  },
  {
    accessorKey: 'amount',
    header: () => 'Amount',
    cell: ({ row }) => row.original.amount,
  },
];

const renderTable = (props: Partial<React.ComponentProps<typeof DataTable<Item>>> = {}) => {
  const ui = (p: typeof props) => (
    <IntlProvider locale="en">
      <DataTable columns={columns} data={items} {...p} />
    </IntlProvider>
  );
  const result = render(ui(props));
  return { ...result, rerenderTable: (newProps: typeof props) => result.rerender(ui(newProps)) };
};

const getRows = () => Array.from(document.querySelectorAll<HTMLElement>('[data-cy^="datatable-row-"]'));
const getRow = (id: string) => document.querySelector(`[data-cy="datatable-row-${id}"]`);
const getRowNames = () => getRows().map(row => within(row).getAllByRole('cell')[1].textContent);

describe('DataTable', () => {
  it('re-renders the rows when sorting changes', () => {
    renderTable();
    expect(getRowNames()).toEqual(['Banana', 'Apple', 'Cherry']);

    fireEvent.click(screen.getByRole('button', { name: 'Name' }));
    expect(getRowNames()).toEqual(['Apple', 'Banana', 'Cherry']);

    fireEvent.click(screen.getByRole('button', { name: 'Name' }));
    expect(getRowNames()).toEqual(['Cherry', 'Banana', 'Apple']);
  });

  it('re-renders the rows when the internal row selection changes', () => {
    renderTable();
    const checkbox = screen.getByRole('checkbox', { name: 'Select Apple' });
    expect(checkbox).not.toBeChecked();

    fireEvent.click(checkbox);
    expect(screen.getByRole('checkbox', { name: 'Select Apple' })).toBeChecked();
    expect(getRow('2')).toHaveAttribute('data-state', 'selected');
    expect(getRow('1')).not.toHaveAttribute('data-state', 'selected');
  });

  it('re-renders the rows when the controlled row selection changes', () => {
    const { rerenderTable } = renderTable({ rowSelection: {}, setRowSelection: () => {} });
    expect(screen.getByRole('checkbox', { name: 'Select Cherry' })).not.toBeChecked();

    rerenderTable({ rowSelection: { '3': true }, setRowSelection: () => {} });
    expect(screen.getByRole('checkbox', { name: 'Select Cherry' })).toBeChecked();
    expect(getRow('3')).toHaveAttribute('data-state', 'selected');
  });

  it('hides columns when the column visibility changes', () => {
    const { rerenderTable } = renderTable({ columnVisibility: {} });
    expect(screen.getByText('Amount')).toBeInTheDocument();

    rerenderTable({ columnVisibility: { amount: false } });
    expect(screen.queryByText('Amount')).not.toBeInTheDocument();
    expect(screen.queryByText('30')).not.toBeInTheDocument();
  });

  it('renders new data, the loading state and the empty state', () => {
    const { rerenderTable } = renderTable();
    rerenderTable({ data: [{ id: '4', name: 'Date', amount: 40 }] });
    expect(getRowNames()).toEqual(['Date']);

    rerenderTable({ data: [], loading: true, nbPlaceholders: 2 });
    expect(getRows()).toHaveLength(0);
    expect(screen.getAllByRole('row')).toHaveLength(3); // header + 2 placeholders

    rerenderTable({ data: [] });
    expect(screen.getByText('No data')).toBeInTheDocument();
  });
});
