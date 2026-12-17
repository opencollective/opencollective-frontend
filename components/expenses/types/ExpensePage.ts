import type { ExpensePageQuery } from '../../../lib/graphql/types/v2/graphql';

/** The expense, as selected by the `ExpensePage` query (expense page, drawer and submitted expense) */
export type ExpensePageExpense = NonNullable<ExpensePageQuery['expense']>;

export type ExpensePageAccount = ExpensePageExpense['account'];
