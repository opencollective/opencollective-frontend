import React from 'react';
import type { ApolloCache, DefaultContext, MutationUpdaterFunction, Reference } from '@apollo/client';
import { Mutation } from '@apollo/client/react/components';
import { FormattedMessage, useIntl } from 'react-intl';

import { i18nGraphqlException } from '../../lib/errors';
import { gql } from '../../lib/graphql/helpers';
import type { DeleteExpenseMutation, DeleteExpenseMutationVariables } from '../../lib/graphql/types/v2/graphql';

import ConfirmationModal from '../ConfirmationModal';
import { useToast } from '../ui/useToast';

const deleteExpenseMutation = gql`
  mutation DeleteExpense($id: String!) {
    deleteExpense(expense: { id: $id }) {
      id
    }
  }
`;

const removeExpenseFromCache: MutationUpdaterFunction<
  DeleteExpenseMutation,
  DeleteExpenseMutationVariables,
  DefaultContext,
  ApolloCache<object>
> = (cache, { data }) => {
  // The mutation result is always set when the update runs
  const { deleteExpense } = data!;
  cache.modify({
    fields: {
      expenses(existingExpenses, { readField }) {
        if (!existingExpenses?.nodes) {
          return existingExpenses;
        } else {
          return {
            ...existingExpenses,
            totalCount: existingExpenses.totalCount - 1,
            nodes: existingExpenses.nodes.filter((expense: Reference) => deleteExpense.id !== readField('id', expense)),
          };
        }
      },
    },
  });
};

const ExpenseConfirmDeletion = <T extends { id: string }>({
  onDelete,
  showDeleteConfirmMoreActions,
  expense,
}: {
  onDelete?: (expense: T) => void | Promise<void>;
  showDeleteConfirmMoreActions: (show: boolean) => void;
  expense: T;
}) => {
  const { toast } = useToast();
  const intl = useIntl();
  return (
    <Mutation<DeleteExpenseMutation, DeleteExpenseMutationVariables>
      mutation={deleteExpenseMutation}
      update={removeExpenseFromCache}
    >
      {deleteExpense => (
        <ConfirmationModal
          isDanger
          type="delete"
          onClose={() => showDeleteConfirmMoreActions(false)}
          header={<FormattedMessage id="actions.delete" defaultMessage="Delete" />}
          continueHandler={async () => {
            try {
              await deleteExpense({ variables: { id: expense.id } });
              toast({
                variant: 'success',
                message: (
                  <FormattedMessage
                    id="delete.successMessage"
                    defaultMessage="'Expense has been deleted successfully'"
                  />
                ),
              });
            } catch (e) {
              toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
            }

            if (onDelete) {
              await onDelete(expense);
            }
            showDeleteConfirmMoreActions(false);
          }}
        >
          <FormattedMessage
            id="Expense.DeleteDetails"
            defaultMessage="This will permanently delete the expense and all attachments and comments."
          />
        </ConfirmationModal>
      )}
    </Mutation>
  );
};

export default ExpenseConfirmDeletion;
