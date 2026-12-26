import { ExpenseStatusFilter } from '../../../lib/graphql/types/v2/graphql';

import { expenseStatusFilter, getExclusiveExpenseStatusSelection } from './ExpenseStatusFilter';

const { READY_TO_PAY, APPROVED, PAID, PENDING, UNVERIFIED } = ExpenseStatusFilter;

describe('getExclusiveExpenseStatusSelection', () => {
  it('keeps selections without READY_TO_PAY as they are', () => {
    expect(getExclusiveExpenseStatusSelection([APPROVED], [APPROVED, PAID])).toEqual([APPROVED, PAID]);
    expect(getExclusiveExpenseStatusSelection([APPROVED], undefined)).toBeUndefined();
    expect(getExclusiveExpenseStatusSelection([], [READY_TO_PAY])).toEqual([READY_TO_PAY]);
  });

  it('clears other statuses when READY_TO_PAY is selected', () => {
    expect(getExclusiveExpenseStatusSelection([APPROVED, PAID], [APPROVED, PAID, READY_TO_PAY])).toEqual([
      READY_TO_PAY,
    ]);
  });

  it('clears READY_TO_PAY when another status is selected', () => {
    expect(getExclusiveExpenseStatusSelection([READY_TO_PAY], [READY_TO_PAY, PAID])).toEqual([PAID]);
  });

  it('keeps the other statuses when deselecting one of them', () => {
    expect(getExclusiveExpenseStatusSelection([READY_TO_PAY, APPROVED, PAID], [READY_TO_PAY, PAID])).toEqual([PAID]);
  });
});

describe('expenseStatusFilter.toVariables', () => {
  it('never sends READY_TO_PAY together with other statuses', () => {
    expect(expenseStatusFilter.toVariables([APPROVED, READY_TO_PAY])).toEqual({ status: [READY_TO_PAY] });
  });

  it('adds UNVERIFIED when PENDING is selected', () => {
    expect(expenseStatusFilter.toVariables([PENDING])).toEqual({ status: [PENDING, UNVERIFIED] });
  });

  it('returns undefined for an empty selection', () => {
    expect(expenseStatusFilter.toVariables([])).toBeUndefined();
  });
});
