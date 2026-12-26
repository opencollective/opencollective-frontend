import React from 'react';

import type { Agreement } from '../../lib/graphql/types/v2/graphql';

import StyledModal, { ModalBody } from '../StyledModal';

import type { AgreementFormProps } from './AgreementForm';
import AgreementForm from './AgreementForm';

type AddAgreementModalProps = {
  account?: AgreementFormProps['account'];
  onClose: () => void;
  onCreate: (agreement: Agreement) => void;
  hostLegacyId: number;
};

export default function AddAgreementModal({
  onCreate,
  onClose,
  hostLegacyId,
  account,
  ...props
}: AddAgreementModalProps) {
  return (
    <StyledModal onClose={onClose} {...props}>
      <ModalBody>
        <AgreementForm
          account={account}
          hostLegacyId={hostLegacyId}
          onCreate={onCreate}
          onCancel={onClose}
          disableDrawerActions
        />
      </ModalBody>
    </StyledModal>
  );
}
