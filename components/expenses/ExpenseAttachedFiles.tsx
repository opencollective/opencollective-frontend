import React from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { getDefaultFileName } from '../../lib/expenses';

import { Box, Flex } from '../Grid';
import LocalFilePreview from '../LocalFilePreview';
import StyledLinkButton from '../StyledLinkButton';
import UploadedFilePreview from '../UploadedFilePreview';

type ExpenseAttachedFilesProps = {
  /** Uploaded files have a `url`, the others are local ones */
  files?: Array<{ id?: string; url?: string; name?: string; info?: { size?: number } }>;
  onRemove?: (index: number) => void;
  openFileViewer?: (url: string) => void;
};

const ExpenseAttachedFiles = ({
  files,
  onRemove = undefined,
  openFileViewer = undefined,
}: ExpenseAttachedFilesProps) => {
  const intl = useIntl();

  return (
    <Flex flexWrap="wrap">
      {files?.map((file, idx) => {
        const isUploadedFile = !!file.url;

        const preview = isUploadedFile ? (
          <UploadedFilePreview
            size={88}
            url={file.url}
            fileName={file.name || getDefaultFileName(intl, idx, files.length, file.url)}
            fileSize={file.info?.size}
            showFileName
            openFileViewer={openFileViewer}
            data-cy="download-expense-invoice-btn"
          />
        ) : (
          // Without a `url`, it's a local file
          <LocalFilePreview size={88} file={file as typeof file & File} />
        );

        return (
          <Box key={file.id || file.url || file.name} mr={3} mb={3}>
            {preview}
            {onRemove && (
              <Box ml="4px" mt="2px">
                <StyledLinkButton variant="danger" fontSize="12px" onClick={() => onRemove(idx)}>
                  <FormattedMessage id="Remove" defaultMessage="Remove" />
                </StyledLinkButton>
              </Box>
            )}
          </Box>
        );
      })}
    </Flex>
  );
};

export default ExpenseAttachedFiles;
