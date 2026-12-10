import React from 'react';
import { Trash2 as IconTrash } from '@styled-icons/feather/Trash2';
import { FormattedMessage } from 'react-intl';

import { Span } from '../Text';
import { Button } from '../ui/Button';

import ExpenseConfirmDeletion from './ExpenseConfirmDeletionModal';

const DeleteExpenseButton = <T extends { id: string }>({
  expense,
  onDelete,
  buttonProps,
  isDisabled = undefined,
  onModalToggle,
}: {
  expense: T;
  onDelete?: (expense: T) => void | Promise<void>;
  buttonProps?: Omit<React.ComponentProps<typeof Button>, 'onClick'>;
  isDisabled?: boolean;
  onModalToggle?: (isOpen: boolean) => void;
}) => {
  const [hasDeleteConfirm, setDeleteConfirm] = React.useState(false);
  const showDeleteConfirm = (isOpen: boolean) => {
    setDeleteConfirm(isOpen);
    onModalToggle?.(isOpen);
  };

  return (
    <React.Fragment>
      <Button
        variant="outlineDestructive"
        data-cy="delete-expense-button"
        disabled={isDisabled}
        {...buttonProps}
        onClick={() => showDeleteConfirm(true)}
      >
        <IconTrash size="1em" />
        <Span ml="6px">
          <FormattedMessage id="actions.delete" defaultMessage="Delete" />
        </Span>
      </Button>
      {hasDeleteConfirm && (
        <ExpenseConfirmDeletion
          onDelete={onDelete}
          expense={expense}
          showDeleteConfirmMoreActions={showDeleteConfirm}
        />
      )}
    </React.Fragment>
  );
};

export default DeleteExpenseButton;
