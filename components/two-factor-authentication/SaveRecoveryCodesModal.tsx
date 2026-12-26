import React from 'react';
import { saveAs } from 'file-saver';
import { DownloadIcon } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

import { useModal } from '../ModalContext';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/Dialog';

type SaveRecoveryCodesModalProps = {
  recoveryCodes: string[];
  onClose: () => void;
};

export function SaveRecoveryCodesModal(props: SaveRecoveryCodesModalProps) {
  const { showConfirmationModal } = useModal();
  const finishButtonRef = React.useRef<HTMLButtonElement>(null);

  const downloadCodes = () =>
    saveAs(
      new Blob([props.recoveryCodes.join('\n')], { type: 'text/plain;charset=utf-8' }),
      'opencollective-recovery-codes.txt',
    );

  const confirmFinish = () =>
    showConfirmationModal({
      title: <FormattedMessage id="AreYouSure" defaultMessage="Are you sure?" />,
      description: (
        <FormattedMessage
          id="TwoFactorAuth.Setup.RecoveryCodes.ConfirmationModal.Body"
          defaultMessage="Once you click 'Confirm', you will no longer have access to your recovery codes."
        />
      ),
      variant: 'destructive',
      type: 'confirm',
      onConfirm: () => props.onClose(),
      // Return focus to the recovery codes dialog when the confirmation is cancelled
      onCloseFocusRef: finishButtonRef,
    });

  return (
    <Dialog open>
      <DialogContent hideCloseButton ignoreOutsideInteraction onEscapeKeyDown={e => e.preventDefault()}>
        <DialogHeader className="space-y-2">
          <DialogTitle>
            <FormattedMessage defaultMessage="Save your recovery codes" id="n0fdpg" />
          </DialogTitle>
          <DialogDescription className="leading-relaxed">
            <FormattedMessage
              id="TwoFactorAuth.Setup.RecoveryCodes.Info"
              defaultMessage="Recovery codes are used to access your account in case you can't access it with your authenticator app (for example, if you have lost your phone). Each code can only be used once. Save your 2FA recovery codes in a safe place, like a password manager app."
            />
          </DialogDescription>
        </DialogHeader>
        <ul
          className="grid grid-cols-1 gap-x-6 gap-y-3 rounded-lg border bg-muted/50 px-6 py-5 sm:grid-cols-2"
          data-cy="recovery-codes-container"
        >
          {props.recoveryCodes.map(code => (
            <li key={code} className="text-center font-mono text-sm font-medium tracking-wider whitespace-nowrap">
              {code}
            </li>
          ))}
        </ul>
        <DialogFooter className="gap-2 sm:space-x-0">
          <Button variant="outline" onClick={downloadCodes}>
            <DownloadIcon size={16} />
            <FormattedMessage defaultMessage="Download codes" id="TvWROv" />
          </Button>
          <Button
            ref={finishButtonRef}
            onClick={confirmFinish}
            data-cy="add-two-factor-auth-confirm-recovery-codes-button"
          >
            <FormattedMessage id="TwoFactorAuth.Setup.Form.FinishSetup" defaultMessage="Finish setup" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
