import React from 'react';
import { render } from '@testing-library/react';

import { withRequiredProviders } from '../../../../../test/providers';

import { BudgetPieChart } from '../BudgetCharts';

describe('BudgetPieChart', () => {
  it('renders without items, e.g. when the query failed', () => {
    expect(() => render(withRequiredProviders(<BudgetPieChart items={undefined} currency="USD" />))).not.toThrow();
  });
});
