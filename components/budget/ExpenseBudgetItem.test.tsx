import React from 'react';
import { render } from '@testing-library/react';

import { withRequiredProviders } from '../../test/providers';

import ExpenseBudgetItem from './ExpenseBudgetItem';

describe('ExpenseBudgetItem', () => {
  it.each(['public', 'admin', 'submitter'] as const)('renders placeholders without an expense (%s view)', view => {
    expect(() => render(withRequiredProviders(<ExpenseBudgetItem isLoading view={view} />))).not.toThrow();
  });
});
