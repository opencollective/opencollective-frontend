// @deprecated: Use `NewConfirmationModal` instead

import React from 'react';
import { defineMessages, useIntl } from 'react-intl';

import { Button } from './ui/Button';
import StyledModal, { ModalBody, ModalFooter, ModalHeader } from './StyledModal';
import { P } from './Text';

const messages = defineMessages({
  cancel: {
    id: 'actions.cancel',
    defaultMessage: 'Cancel',
  },
});

const confirmBtnMsgs = defineMessages({
  confirm: {
    id: 'confirm',
    defaultMessage: 'Confirm',
  },
  delete: {
    id: 'actions.delete',
    defaultMessage: 'Delete',
  },
  remove: {
    id: 'Remove',
    defaultMessage: 'Remove',
  },
});

/**
 * A special value to return from the `continueHandler` to terminate the modal. Its loading state
 * will therefore not be updated to false, which will prevent the "Warning: Can't perform a React state update on an unmounted component"
 * issue.
 */
export const CONFIRMATION_MODAL_TERMINATE = { __CONFIRMATION_MODAL_TERMINATE: true };

type ConfirmationModalProps = Omit<React.ComponentProps<typeof StyledModal>, 'children' | 'onClose' | 'type'> & {
  header?: React.ReactNode;
  body?: React.ReactNode;
  children?: React.ReactNode;
  onClose: () => void;
  /** Sets the default label of the continue button */
  type?: keyof typeof confirmBtnMsgs;
  isDanger?: boolean;
  isSuccess?: boolean;
  cancelLabel?: React.ReactNode;
  continueLabel?: React.ReactNode;
  /** Defaults to `onClose` */
  cancelHandler?: () => void;
  continueHandler: () => unknown;
  disableSubmit?: boolean;
};

/**
 * ConfirmationModal component. Uses `StyledModal` to create a reusable modal mainly for
 * confirmation purpose.
 * @deprecated: Use `NewConfirmationModal` instead
 */
const ConfirmationModal = ({
  header = undefined,
  body = undefined,
  children = undefined,
  onClose,
  type = 'confirm',
  isDanger = undefined,
  isSuccess = undefined,
  cancelLabel = undefined,
  continueLabel = undefined,
  cancelHandler = onClose,
  continueHandler,
  disableSubmit = undefined,
  ...props
}: ConfirmationModalProps) => {
  const [submitting, setSubmitting] = React.useState(false);
  const { formatMessage } = useIntl();

  return (
    <StyledModal role="alertdialog" className="flex flex-col gap-4" onClose={onClose} {...props}>
      <ModalHeader onClose={onClose}>{header}</ModalHeader>
      <ModalBody>{children || <P>{body}</P>}</ModalBody>
      <ModalFooter showDivider={false}>
        <div className="flex w-full justify-center gap-2 md:justify-end">
          <Button
            autoFocus
            onClick={cancelHandler}
            disabled={submitting}
            data-cy="confirmation-modal-cancel"
            variant="outline"
          >
            {cancelLabel || formatMessage(messages.cancel)}
          </Button>
          <Button
            data-cy="confirmation-modal-continue"
            loading={submitting}
            disabled={disableSubmit}
            variant={isDanger ? 'destructive' : isSuccess ? 'success' : 'default'}
            onClick={async () => {
              let result;
              try {
                setSubmitting(true);
                result = await continueHandler();
              } finally {
                if (result !== CONFIRMATION_MODAL_TERMINATE) {
                  setSubmitting(false);
                }
              }
            }}
          >
            {continueLabel || formatMessage(confirmBtnMsgs[type])}
          </Button>
        </div>
      </ModalFooter>
    </StyledModal>
  );
};

/** @component */
export default ConfirmationModal;
