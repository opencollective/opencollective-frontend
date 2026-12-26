import { gql } from '../../../lib/graphql/helpers';

import { accountingCategorySelectFieldsFragment } from '@/components/AccountingCategorySelect';

import { expensePageExpenseFieldsFragment, expenseValuesByRoleFragment } from './fragments';

export const editExpenseMutation = gql`
  mutation EditExpense($expense: ExpenseUpdateInput!, $draftKey: String, $isDraftEdit: Boolean) {
    editExpense(expense: $expense, draftKey: $draftKey, isDraftEdit: $isDraftEdit) {
      id
      ...ExpensePageExpenseFields
    }
  }

  ${expensePageExpenseFieldsFragment}
`;

export const editExpenseCategoryMutation = gql`
  mutation EditExpenseCategory(
    $expenseId: String!
    $category: AccountingCategoryReferenceInput
    $isDraftEdit: Boolean
  ) {
    editExpense(expense: { id: $expenseId, accountingCategory: $category }, isDraftEdit: $isDraftEdit) {
      id
      valuesByRole {
        id
        ...ExpenseValuesByRole
      }
      accountingCategory {
        id
        ...AccountingCategorySelectFields
      }
    }
  }
  ${accountingCategorySelectFieldsFragment}
  ${expenseValuesByRoleFragment}
`;

export const moveExpenseMutation = gql`
  mutation MoveExpense($expense: ExpenseReferenceInput!, $destinationAccount: AccountReferenceInput!) {
    moveExpense(expense: $expense, destinationAccount: $destinationAccount) {
      id
      ...ExpensePageExpenseFields
    }
  }

  ${expensePageExpenseFieldsFragment}
`;
