import '@testing-library/jest-dom';

import React from 'react';
import { render } from '@testing-library/react';

import { ExpenseType } from '../../../lib/graphql/types/v2/graphql';
import { withRequiredProviders } from '../../../test/providers';

import { expensePayeeFilter } from './ExpensePayeeFilter';

const search = jest.fn();

jest.mock('@apollo/client', () => {
  const actual = jest.requireActual('@apollo/client');
  return {
    ...actual,
    useLazyQuery: () => [search, { loading: false, data: undefined }],
  };
});

jest.mock('./ComboSelectFilter', () => ({ __esModule: true, default: () => null }));

const PayeeFilter = expensePayeeFilter.filter!.Component!;

describe('ExpensePayeeFilter', () => {
  beforeEach(() => {
    search.mockClear();
  });

  it('searches the payees of the expense types the page lists, like the main query', () => {
    render(
      withRequiredProviders(
        <PayeeFilter
          {...({
            meta: { accountSlug: 'collective', omitExpenseTypes: [ExpenseType.GRANT] },
            values: {},
          } as React.ComponentProps<typeof PayeeFilter>)}
        />,
      ),
    );

    const { variables } = search.mock.calls[0][0];
    expect(variables.types).toContain(ExpenseType.INVOICE);
    expect(variables.types).not.toContain(ExpenseType.GRANT);
  });

  it('does not restrict the expense types when the page lists them all', () => {
    render(
      withRequiredProviders(
        <PayeeFilter
          {...({ meta: { accountSlug: 'collective' }, values: {} } as React.ComponentProps<typeof PayeeFilter>)}
        />,
      ),
    );

    expect(search.mock.calls[0][0].variables.types).toBeUndefined();
  });
});
