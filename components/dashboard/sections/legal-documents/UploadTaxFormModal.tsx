import React from 'react';
import { gql, useMutation } from '@apollo/client';
import { FormattedMessage, useIntl } from 'react-intl';

import { i18nGraphqlException } from '../../../../lib/errors';
import type {
  Account,
  Host,
  LegalDocumentFieldsFragment,
  UploadTaxFormMutation,
  UploadTaxFormMutationVariables,
} from '../../../../lib/graphql/types/v2/graphql';
import { getMessageForRejectedDropzoneFiles } from '../../../../lib/hooks/useImageUploader';

import Dropzone, { DROPZONE_ACCEPT_PDF } from '../../../Dropzone';
import type { BaseModalProps } from '../../../ModalContext';
import { Button } from '../../../ui/Button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../../ui/Dialog';
import { useToast } from '../../../ui/useToast';

const uploadTaxFormMutation = gql`
  mutation UploadTaxForm($id: String!, $host: AccountReferenceInput!, $file: Upload!) {
    editLegalDocumentStatus(id: $id, status: RECEIVED, host: $host, file: $file) {
      id
      status
      documentLink
      year
      isExpired
    }
  }
`;

const MIN_SIZE = 10e2; // in bytes, =1kB
const MAX_SIZE = 10e6; // in bytes, =10MB

export const UploadTaxFormModal = ({
  legalDocument,
  host,
  onSuccess,
  ...props
}: {
  legalDocument: LegalDocumentFieldsFragment;
  host: Pick<Account | Host, 'id'>;
  onSuccess?: () => void;
} & BaseModalProps) => {
  const intl = useIntl();
  const [file, setFile] = React.useState<File | null>(null);
  const { toast } = useToast();
  const [uploadTaxForm, { loading }] = useMutation<UploadTaxFormMutation, UploadTaxFormMutationVariables>(
    uploadTaxFormMutation,
  );
  return (
    <Dialog {...props} onOpenChange={loading ? undefined : props.setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            <FormattedMessage defaultMessage="Upload Tax Form" id="bTvaZQ" />
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={async e => {
            e.preventDefault();
            try {
              await uploadTaxForm({
                variables: {
                  id: legalDocument.id,
                  host: { id: host.id },
                  file,
                },
              });
              props.setOpen(false);
              onSuccess?.();
              toast({
                variant: 'success',
                title: intl.formatMessage({ defaultMessage: 'Tax form submitted', id: 'pj+yxv' }),
              });
            } catch (e) {
              toast({
                variant: 'error',
                title: intl.formatMessage({ defaultMessage: 'Failed to submit the tax form', id: 'aip+9Q' }),
                message: i18nGraphqlException(intl, e),
              });
            }
          }}
        >
          <div className="mb-6 text-base">
            <p className="mb-3">
              <FormattedMessage
                defaultMessage="Use the box below to manually upload the {year} tax form for {account}."
                id="s2HV1E"
                values={{
                  year: legalDocument.year,
                  account: legalDocument.account.name,
                }}
              />
            </p>
            <Dropzone
              name="taxFormFileInput"
              accept={DROPZONE_ACCEPT_PDF}
              collectFilesOnly
              minSize={MIN_SIZE}
              maxSize={MAX_SIZE}
              isMulti={false}
              value={file}
              showInstructions
              showIcon
              showActions
              previewSize={56}
              className="p-4"
              onSuccess={(accepted, rejected) => {
                if (rejected.length) {
                  toast({
                    variant: 'error',
                    title: intl.formatMessage({ defaultMessage: 'Invalid file', id: 'L0xyX3' }),
                    message: getMessageForRejectedDropzoneFiles(intl, rejected, DROPZONE_ACCEPT_PDF, {
                      minSize: MIN_SIZE,
                      maxSize: MAX_SIZE,
                    }),
                  });
                } else {
                  setFile(accepted[0] || null);
                }
              }}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" type="button" onClick={() => props.setOpen(false)} disabled={loading}>
              <FormattedMessage defaultMessage="Cancel" id="actions.cancel" />
            </Button>
            <Button type="submit" loading={loading} disabled={!file}>
              <FormattedMessage defaultMessage="Upload Tax Form" id="bTvaZQ" />
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
