import type { Account, Expense, Host } from '../../../lib/graphql/types/v2/graphql';
import type LoggedInUser from '../../../lib/LoggedInUser';

import { shouldDisplayExpenseCategoryPill } from './accounting-categories';

const expense = {} as Expense;
const user = { isAdminOfCollective: () => true } as unknown as LoggedInUser;
const account = { slug: 'collective' } as Account;
const host = {
  slug: 'host',
  features: { CHART_OF_ACCOUNTS: 'ACTIVE' },
  accountingCategories: { nodes: [{ id: 'category' }] },
} as unknown as Host;

describe('shouldDisplayExpenseCategoryPill', () => {
  it('displays the pill to a host admin', () => {
    expect(shouldDisplayExpenseCategoryPill(user, expense, account, host)).toBe(true);
  });

  it('always displays the category when it is already set, even if the host is not loaded', () => {
    const categorized = { accountingCategory: { id: 'category' } } as Expense;
    expect(shouldDisplayExpenseCategoryPill(user, categorized, undefined, undefined)).toBe(true);
  });

  it('does not display the pill, nor crash, while the account or the host is not loaded', () => {
    expect(shouldDisplayExpenseCategoryPill(user, expense, undefined, host)).toBe(false);
    expect(shouldDisplayExpenseCategoryPill(user, expense, account, undefined)).toBe(false);
    expect(shouldDisplayExpenseCategoryPill(user, expense, null, null)).toBe(false);
  });
});
